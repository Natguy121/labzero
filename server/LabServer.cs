// LabZero local server: serves the game files and stores player accounts.
// Compiled by serve.ps1 with the C# 5 compiler that ships with Windows, so nothing needs installing.
using System;
using System.Collections.Generic;
using System.IO;
using System.Net;
using System.Net.Sockets;
using System.Security.Cryptography;
using System.Text;
using System.Text.RegularExpressions;
using System.Threading;
using System.Web.Script.Serialization;

namespace LabZero
{
    public class Account
    {
        public string Name { get; set; }
        public string Salt { get; set; }
        public string Hash { get; set; }
        public int Iterations { get; set; }
        public string Created { get; set; }
        public int Rev { get; set; }      // goes up with every save, so two devices can't overwrite each other blindly
        public string Save { get; set; }  // JSON text
    }

    public class Session
    {
        public string User { get; set; }
        public long Expires { get; set; } // unix seconds
    }

    public class Database
    {
        public Dictionary<string, Account> Accounts { get; set; }
        public Dictionary<string, Session> Sessions { get; set; } // key = SHA-256 of the session token
        public Database() { Accounts = new Dictionary<string, Account>(); Sessions = new Dictionary<string, Session>(); }
    }

    class HttpError : Exception
    {
        public int Status;
        public HttpError(int status, string message) : base(message) { Status = status; }
    }

    class Request
    {
        public string Method, Path, Ip;
        public bool Local;
        public Dictionary<string, string> Headers = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);
        public string Body = "";
        public string Header(string k) { string v; return Headers.TryGetValue(k, out v) ? v : ""; }
    }

    class Response
    {
        public int Status = 200;
        public string Type = "application/json; charset=utf-8";
        public byte[] Body = new byte[0];
        public string Cookie;
        public void Text(string s) { Body = Encoding.UTF8.GetBytes(s); }
    }

    public class Server
    {
        const int Iterations = 210000;
        const int SessionDays = 30;
        const int MaxBody = 200 * 1024;
        const int MaxHeader = 16 * 1024;
        const int MaxAccounts = 500;
        const string CookieName = "labzero_session";

        static readonly Dictionary<string, string> Mime = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase) {
            {".html","text/html; charset=utf-8"}, {".js","text/javascript; charset=utf-8"}, {".mjs","text/javascript; charset=utf-8"},
            {".css","text/css; charset=utf-8"}, {".json","application/json; charset=utf-8"}, {".txt","text/plain; charset=utf-8"},
            {".png","image/png"}, {".jpg","image/jpeg"}, {".jpeg","image/jpeg"}, {".svg","image/svg+xml"}, {".ico","image/x-icon"},
            {".wav","audio/wav"}, {".mp3","audio/mpeg"}, {".ogg","audio/ogg"}, {".glb","model/gltf-binary"}, {".gltf","model/gltf+json"},
            {".wasm","application/wasm"} };

        readonly string root, file;
        readonly object gate = new object();
        readonly Database db;
        readonly Dictionary<string, List<long>> attempts = new Dictionary<string, List<long>>();
        readonly SemaphoreSlim slots = new SemaphoreSlim(96);
        readonly SemaphoreSlim hashing = new SemaphoreSlim(2);

        public Server(string rootDir, string dataDir)
        {
            root = Path.GetFullPath(rootDir).TrimEnd('\\') + "\\";
            Directory.CreateDirectory(dataDir);
            file = Path.Combine(dataDir, "accounts.json");
            // A damaged file stops the server here instead of being replaced by an empty one.
            db = File.Exists(file) ? Json(int.MaxValue).Deserialize<Database>(File.ReadAllText(file, Encoding.UTF8)) : new Database();
            if (db == null) throw new Exception("accounts.json is empty or damaged: " + file);
        }

        public void Start(int port, bool lan)
        {
            Listen(new TcpListener(lan ? IPAddress.Any : IPAddress.Loopback, port));
            // "localhost" can mean IPv6 too
            if (Socket.OSSupportsIPv6) try { Listen(new TcpListener(IPAddress.IPv6Loopback, port)); } catch (SocketException) { }
        }

        void Listen(TcpListener l)
        {
            l.ExclusiveAddressUse = true;
            l.Start();
            var t = new Thread(() =>
            {
                while (true)
                {
                    TcpClient c;
                    try { c = l.AcceptTcpClient(); } catch (SocketException) { continue; } catch (ObjectDisposedException) { return; }
                    slots.Wait();
                    var w = new Thread(() => { try { Serve(c); } catch (Exception) { } finally { c.Close(); slots.Release(); } });
                    w.IsBackground = true;
                    w.Start();
                }
            });
            t.IsBackground = true;
            t.Start();
        }

        // ------------------------------------------------------------ HTTP
        void Serve(TcpClient c)
        {
            c.ReceiveTimeout = 8000; c.SendTimeout = 20000; c.NoDelay = true;
            var s = c.GetStream();
            var res = new Response();
            Request req = null;
            try
            {
                req = Read(s);
                if (req == null) return;
                var ip = ((IPEndPoint)c.Client.RemoteEndPoint).Address;
                req.Ip = ip.ToString(); req.Local = IPAddress.IsLoopback(ip);
                if (req.Path.StartsWith("/api/", StringComparison.Ordinal)) Api(req, res); else Static(req, res);
            }
            catch (HttpError e) { res.Status = e.Status; res.Type = "application/json; charset=utf-8"; res.Text(Json(MaxBody).Serialize(new Dictionary<string, object> { { "error", e.Message } })); }
            catch (IOException) { return; }
            catch (Exception e) { Console.WriteLine("Server error: " + e); res.Status = 500; res.Text("{\"error\":\"The server had a problem. Try again.\"}"); }

            if (req != null && (req.Path.StartsWith("/api/") || res.Status >= 400)) Console.WriteLine(req.Method + " " + req.Path + " -> " + res.Status);
            var h = new StringBuilder();
            h.Append("HTTP/1.1 ").Append(res.Status).Append(res.Status < 400 ? " OK" : " Error").Append("\r\n");
            h.Append("Content-Type: ").Append(res.Type).Append("\r\nContent-Length: ").Append(res.Body.Length);
            h.Append("\r\nCache-Control: no-store\r\nX-Content-Type-Options: nosniff\r\nX-Frame-Options: SAMEORIGIN\r\nReferrer-Policy: no-referrer\r\nConnection: close\r\n");
            if (res.Cookie != null) h.Append("Set-Cookie: ").Append(res.Cookie).Append("\r\n");
            h.Append("\r\n");
            var head = Encoding.ASCII.GetBytes(h.ToString());
            s.Write(head, 0, head.Length);
            if (req == null || req.Method != "HEAD") s.Write(res.Body, 0, res.Body.Length);
            s.Flush();
            c.Client.Shutdown(SocketShutdown.Send);
        }

        static Request Read(Stream s)
        {
            var buf = new byte[8192];
            var data = new MemoryStream();
            int end = -1;
            while (end < 0)
            {
                int n = s.Read(buf, 0, buf.Length);
                if (n <= 0) return null;
                data.Write(buf, 0, n);
                end = FindEnd(data.GetBuffer(), (int)data.Length);
                if (end < 0 && data.Length > MaxHeader) throw new HttpError(431, "Request header too large.");
            }
            var all = data.ToArray();
            var lines = Encoding.ASCII.GetString(all, 0, end).Split(new[] { "\r\n" }, StringSplitOptions.None);
            var first = lines[0].Split(' ');
            if (first.Length != 3) throw new HttpError(400, "Bad request.");
            var r = new Request { Method = first[0], Path = first[1].Split('?')[0] };
            for (int i = 1; i < lines.Length; i++)
            {
                int k = lines[i].IndexOf(':');
                if (k > 0) r.Headers[lines[i].Substring(0, k).Trim()] = lines[i].Substring(k + 1).Trim();
            }
            if (r.Header("Transfer-Encoding") != "") throw new HttpError(411, "Length required.");
            int len = 0;
            var cl = r.Header("Content-Length");
            if (cl != "" && (!int.TryParse(cl, out len) || len < 0)) throw new HttpError(400, "Bad request.");
            if (len > MaxBody) throw new HttpError(413, "That is too much data.");
            var body = new byte[len];
            int have = Math.Min(len, all.Length - end - 4);
            Array.Copy(all, end + 4, body, 0, have);
            while (have < len)
            {
                int n = s.Read(body, have, len - have);
                if (n <= 0) return null;
                have += n;
            }
            r.Body = Encoding.UTF8.GetString(body);
            return r;
        }

        static int FindEnd(byte[] b, int len)
        {
            for (int i = 0; i + 3 < len; i++) if (b[i] == 13 && b[i + 1] == 10 && b[i + 2] == 13 && b[i + 3] == 10) return i;
            return -1;
        }

        // Only the game itself is served. Accounts, git history and scripts in this folder are never reachable.
        void Static(Request req, Response res)
        {
            if (req.Method != "GET" && req.Method != "HEAD") throw new HttpError(405, "Method not allowed.");
            var rel = Uri.UnescapeDataString(req.Path).TrimStart('/');
            if (rel == "") rel = "index.html";
            if (rel.IndexOfAny(new[] { '\\', ':', '\0' }) >= 0 || rel.Contains("..")) throw new HttpError(404, "Not found.");
            bool ok = rel == "index.html" || rel.StartsWith("src/", StringComparison.Ordinal) || (req.Local && rel.StartsWith(".devtest/", StringComparison.Ordinal));
            var full = ok ? Path.GetFullPath(Path.Combine(root, rel)) : "";
            if (!ok || !full.StartsWith(root, StringComparison.OrdinalIgnoreCase) || !File.Exists(full)) throw new HttpError(404, "Not found.");
            string type;
            res.Type = Mime.TryGetValue(Path.GetExtension(full), out type) ? type : "application/octet-stream";
            res.Body = File.ReadAllBytes(full);
        }

        // ------------------------------------------------------------ accounts
        void Api(Request req, Response res)
        {
            if (req.Method == "GET" && req.Path == "/api/me")
            {
                lock (gate) { var me = Who(req); res.Text(me == null ? "{\"user\":null}" : Describe(me)); }
                return;
            }
            if (req.Method != "POST") throw new HttpError(405, "Method not allowed.");
            // other websites can't send this content type without permission, which blocks forged requests
            if (!req.Header("Content-Type").StartsWith("application/json", StringComparison.OrdinalIgnoreCase)) throw new HttpError(415, "Expected JSON.");
            Dictionary<string, object> body;
            try { body = Json(MaxBody).DeserializeObject(req.Body) as Dictionary<string, object>; } catch (Exception) { body = null; }
            if (body == null) throw new HttpError(400, "That request could not be read.");

            switch (req.Path)
            {
                case "/api/register": Register(req, res, body); break;
                case "/api/login": Login(req, res, body); break;
                case "/api/logout":
                    lock (gate) { if (db.Sessions.Remove(Sha(Token(req)))) Store(); }
                    res.Cookie = CookieName + "=; Path=/; Max-Age=0; HttpOnly; SameSite=Strict";
                    res.Text("{\"user\":null}");
                    break;
                case "/api/save": SaveGame(req, res, body); break;
                default: throw new HttpError(404, "Not found.");
            }
        }

        void Register(Request req, Response res, Dictionary<string, object> body)
        {
            string name = Str(body, "name"), pass = Str(body, "password");
            if (!Regex.IsMatch(name, "\\A[A-Za-z0-9_-]{3,16}\\z")) throw new HttpError(400, "Names are 3 to 16 letters, numbers, - or _.");
            if (pass.Length < 8 || pass.Length > 128) throw new HttpError(400, "Use a password with at least 8 characters.");
            Limit("new|" + req.Ip, 10, 3600, "Too many new accounts. Try again later.");
            var key = name.ToLowerInvariant();
            lock (gate)
            {
                if (db.Accounts.ContainsKey(key)) throw new HttpError(409, "That name is taken.");
                if (db.Accounts.Count >= MaxAccounts) throw new HttpError(403, "This lab has no room for more accounts.");
            }
            var salt = Random(16);
            var a = new Account { Name = name, Salt = Convert.ToBase64String(salt), Iterations = Iterations, Created = DateTime.UtcNow.ToString("o"), Hash = Convert.ToBase64String(Hash(pass, salt, Iterations)) };
            lock (gate)
            {
                if (db.Accounts.ContainsKey(key)) throw new HttpError(409, "That name is taken.");
                db.Accounts[key] = a;
                SignIn(res, key);
                Store();
                res.Text(Describe(a));
            }
        }

        void Login(Request req, Response res, Dictionary<string, object> body)
        {
            string key = Str(body, "name").ToLowerInvariant(), pass = Str(body, "password");
            if (pass.Length > 128 || key.Length > 16) throw new HttpError(401, "Wrong name or password.");
            const string slow = "Too many tries. Wait a few minutes.";
            Limit("ip|" + req.Ip, 40, 300, slow);
            Limit("login|" + req.Ip + "|" + key, 8, 300, slow);
            Account a;
            lock (gate) db.Accounts.TryGetValue(key, out a);
            // unknown names cost the same time, so they can't be told apart from wrong passwords
            var salt = a == null ? new byte[16] : Convert.FromBase64String(a.Salt);
            var got = Hash(pass, salt, a == null ? Iterations : a.Iterations);
            if (a == null || !Same(got, Convert.FromBase64String(a.Hash))) throw new HttpError(401, "Wrong name or password.");
            lock (gate)
            {
                attempts.Remove("login|" + req.Ip + "|" + key);
                SignIn(res, key);
                Store();
                res.Text(Describe(a));
            }
        }

        void SaveGame(Request req, Response res, Dictionary<string, object> body)
        {
            object save, rev;
            if (!body.TryGetValue("save", out save) || !(save is Dictionary<string, object>) || !body.TryGetValue("rev", out rev) || !(rev is int)) throw new HttpError(400, "That save could not be read.");
            lock (gate)
            {
                var me = Who(req);
                if (me == null) throw new HttpError(401, "You are signed out.");
                // another device saved first: send its version back so the game can merge them
                if ((int)rev != me.Rev) { res.Status = 409; res.Text(Describe(me)); return; }
                me.Save = Json(MaxBody * 2).Serialize(save);
                me.Rev++;
                Store();
                res.Text("{\"rev\":" + me.Rev + "}");
            }
        }

        static string Describe(Account a)
        {
            return "{\"user\":" + Json(MaxBody).Serialize(a.Name) + ",\"rev\":" + a.Rev + ",\"save\":" + (a.Save ?? "null") + "}";
        }

        void SignIn(Response res, string key)
        {
            var token = Convert.ToBase64String(Random(32)).Replace('+', '-').Replace('/', '_').TrimEnd('=');
            var dead = new List<string>();
            foreach (var kv in db.Sessions) if (kv.Value.Expires < Now()) dead.Add(kv.Key);
            foreach (var k in dead) db.Sessions.Remove(k);
            db.Sessions[Sha(token)] = new Session { User = key, Expires = Now() + SessionDays * 86400L };
            res.Cookie = CookieName + "=" + token + "; Path=/; Max-Age=" + SessionDays * 86400 + "; HttpOnly; SameSite=Strict";
        }

        Account Who(Request req)
        {
            Session s; Account a;
            var t = Token(req);
            if (t == "" || !db.Sessions.TryGetValue(Sha(t), out s) || s.Expires < Now()) return null;
            return db.Accounts.TryGetValue(s.User, out a) ? a : null;
        }

        static string Token(Request req)
        {
            foreach (var part in req.Header("Cookie").Split(';'))
            {
                var p = part.Trim();
                if (p.StartsWith(CookieName + "=", StringComparison.Ordinal)) return p.Substring(CookieName.Length + 1);
            }
            return "";
        }

        void Limit(string key, int max, int seconds, string message)
        {
            lock (gate)
            {
                if (attempts.Count > 5000) attempts.Clear();
                List<long> l;
                if (!attempts.TryGetValue(key, out l)) attempts[key] = l = new List<long>();
                long now = Now();
                l.RemoveAll(t => t < now - seconds);
                if (l.Count >= max) throw new HttpError(429, message);
                l.Add(now);
            }
        }

        // written to a second file first, so a crash can't leave half a file behind
        void Store()
        {
            var tmp = file + ".tmp";
            File.WriteAllText(tmp, Json(int.MaxValue).Serialize(db), new UTF8Encoding(false));
            if (File.Exists(file)) File.Replace(tmp, file, file + ".bak"); else File.Move(tmp, file);
        }

        byte[] Hash(string pass, byte[] salt, int iterations)
        {
            hashing.Wait();
            try { using (var k = new Rfc2898DeriveBytes(pass, salt, iterations, HashAlgorithmName.SHA256)) return k.GetBytes(32); }
            finally { hashing.Release(); }
        }

        static bool Same(byte[] a, byte[] b)
        {
            int d = a.Length ^ b.Length;
            for (int i = 0; i < a.Length && i < b.Length; i++) d |= a[i] ^ b[i];
            return d == 0;
        }

        static byte[] Random(int n) { var b = new byte[n]; using (var r = new RNGCryptoServiceProvider()) r.GetBytes(b); return b; }
        static string Sha(string s) { using (var h = SHA256.Create()) return Convert.ToBase64String(h.ComputeHash(Encoding.UTF8.GetBytes(s))); }
        static string Str(Dictionary<string, object> d, string k) { object v; return d.TryGetValue(k, out v) && v is string ? (string)v : ""; }
        static long Now() { return (long)(DateTime.UtcNow - new DateTime(1970, 1, 1)).TotalSeconds; }
        static JavaScriptSerializer Json(int max) { return new JavaScriptSerializer { MaxJsonLength = max }; }
    }
}

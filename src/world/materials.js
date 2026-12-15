// Shared materials. Props and furniture reference these by key.
import * as THREE from 'three';
import { tex } from './textures.js';

export function createMaterials(cfg) {
  const std = (o) => new THREE.MeshStandardMaterial(o);
  const m = {
    labFloor: std({ map: tex.floorTiles(), color: 0xb8bcc2, roughness: 0.42, metalness: 0.0 }),
    labWall: std({ map: tex.labWall(), roughness: 0.75 }),
    labCeiling: std({ map: tex.ceiling(), roughness: 0.95 }),
    chamberWall: std({ map: tex.padded(), roughness: 0.95, color: 0xfff8ec }),
    chamberFloor: std({ map: tex.rubberFloor(), roughness: 0.85 }),
    concrete: std({ color: 0x7d8187, roughness: 0.9 }),
    steel: std({ color: 0x9aa3ad, metalness: 0.85, roughness: 0.32 }),
    darkSteel: std({ color: 0x3b424b, metalness: 0.7, roughness: 0.45 }),
    blackMetal: std({ color: 0x1b1f24, metalness: 0.5, roughness: 0.5 }),
    whitePlastic: std({ color: 0xeef1f4, roughness: 0.38 }),
    greyPlastic: std({ color: 0x8f98a2, roughness: 0.5 }),
    benchTop: std({ color: 0x23272d, roughness: 0.28, metalness: 0.05 }),
    hazard: std({ map: tex.hazard(), roughness: 0.6 }),
    red: std({ color: 0xd42020, roughness: 0.35 }),
    redGlow: std({ color: 0xff2020, emissive: 0xff1010, emissiveIntensity: 1.2, roughness: 0.3 }),
    greenGlow: std({ color: 0x40ff80, emissive: 0x20ff60, emissiveIntensity: 1.5 }),
    amberGlow: std({ color: 0xffb030, emissive: 0xff9a10, emissiveIntensity: 1.4 }),
    blueGlow: std({ color: 0x60c0ff, emissive: 0x3aa0ff, emissiveIntensity: 1.6 }),
    yellow: std({ color: 0xf2c200, roughness: 0.5 }),
    orange: std({ color: 0xff6a10, roughness: 0.5 }),
    wood: std({ color: 0xa87a4f, roughness: 0.7 }),
    cardboard: std({ color: 0xb48a5a, roughness: 0.95 }),
    tape: std({ color: 0xc9b089, roughness: 0.6 }),
    fabricBlue: std({ color: 0x5f7ea8, roughness: 1 }),
    fabricWhite: std({ color: 0xf1efe9, roughness: 1 }),
    mattress: std({ color: 0xe7e3da, roughness: 1 }),
    rubber: std({ color: 0x24272b, roughness: 0.9 }),
    mirror: std({ color: 0xffffff, metalness: 1, roughness: 0.03, envMapIntensity: 2.2 }),
    screenOff: std({ color: 0x0c1014, roughness: 0.15, metalness: 0.3 }),
    lightPanel: std({ color: 0xffffff, emissive: cfg.lighting.labColor, emissiveIntensity: 2.2 }),
    warmLightPanel: std({ color: 0xffffff, emissive: cfg.lighting.chamberColor, emissiveIntensity: 2.0 }),
    propGlass: new THREE.MeshPhysicalMaterial({
      color: 0xdff4ff, roughness: 0.05, metalness: 0, transparent: true, opacity: 0.28,
      clearcoat: 1, clearcoatRoughness: 0.05, depthWrite: false, envMapIntensity: 1.6,
    }),
  };

  if (cfg.render.glassTransmission) {
    m.wallGlass = new THREE.MeshPhysicalMaterial({
      color: 0xf4fbff, metalness: 0, roughness: 0.02, transmission: 1, thickness: 0.3, ior: 1.5,
      specularIntensity: 1, clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 1.4,
      attenuationColor: new THREE.Color(0xc8f0ea), attenuationDistance: 2.2,
    });
  } else {
    m.wallGlass = new THREE.MeshPhysicalMaterial({
      color: 0xd8f0f2, metalness: 0, roughness: 0.03, transparent: true, opacity: 0.16,
      clearcoat: 1, clearcoatRoughness: 0.03, depthWrite: false, envMapIntensity: 2,
    });
  }

  m.fingerprints = new THREE.MeshStandardMaterial({
    map: tex.fingerprints(), transparent: true, depthWrite: false, roughness: 1,
    color: 0xffffff, opacity: 0.9, polygonOffset: true, polygonOffsetFactor: -2,
  });

  // liquid materials are created per color and cached
  const liquidCache = new Map();
  m.liquid = (color, glow = 0.6) => {
    const key = `${color}:${glow}`;
    if (!liquidCache.has(key)) {
      liquidCache.set(key, new THREE.MeshStandardMaterial({
        color, emissive: color, emissiveIntensity: glow, roughness: 0.15,
      }));
    }
    return liquidCache.get(key);
  };
  const clearCache = new Map();
  m.clearLiquid = (color) => {
    if (!clearCache.has(color)) {
      clearCache.set(color, new THREE.MeshStandardMaterial({
        color, emissive: color, emissiveIntensity: 0.3, roughness: 0.1, transparent: true, opacity: 0.45, depthWrite: false,
      }));
    }
    return clearCache.get(color);
  };
  const colorCache = new Map();
  m.color = (color, opts = {}) => {
    const key = `${color}:${JSON.stringify(opts)}`;
    if (!colorCache.has(key)) colorCache.set(key, std({ color, roughness: 0.5, ...opts }));
    return colorCache.get(key);
  };
  return m;
}

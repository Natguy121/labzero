// Lighting rig with moods: normal (cold lab / warm chamber), alarm (red pulse), blackout.
import * as THREE from 'three';

export class LightingRig {
  constructor(scene, cfg, mats) {
    this.cfg = cfg.lighting;
    this.render = cfg.render;
    this.mats = mats;
    this.scene = scene;
    this.mode = 'normal';
    this.time = 0;
    const L = this.cfg;

    this.hemi = new THREE.HemisphereLight(0xdfe8f5, 0x3b3f46, L.hemiIntensity);
    scene.add(this.hemi);

    this.labLights = [
      this._spot(L.labColor, L.labSpotIntensity, [-3.6, 3.92, 4.6], true),
      this._spot(L.labColor, L.labSpotIntensity, [3.6, 3.92, 4.6], true),
      this._spot(L.labColor, L.labSpotIntensity * 0.85, [0, 3.92, 9.6], false),
    ];
    this.chamberLights = [
      this._spot(L.chamberColor, L.chamberSpotIntensity, [0, 3.92, -4.6], true, 1.25),
      this._point(L.chamberColor, L.chamberFillIntensity, [-5, 3.2, -6]),
      this._point(L.chamberColor, L.chamberFillIntensity, [5, 3.2, -6]),
    ];
    for (const l of [...this.labLights, ...this.chamberLights]) {
      l.userData.baseColor = l.color.clone();
      l.userData.baseIntensity = l.intensity;
    }
    this.hemi.userData.baseIntensity = this.hemi.intensity;
    this.panelBase = {
      lab: mats.lightPanel.emissive.clone(),
      chamber: mats.warmLightPanel.emissive.clone(),
    };
    this.alarmColor = new THREE.Color(L.alarmColor);
  }

  _spot(color, intensity, pos, shadow, angle = 1.15) {
    const s = new THREE.SpotLight(color, intensity, 0, angle, 0.75, 2);
    s.position.set(pos[0], pos[1], pos[2]);
    s.target.position.set(pos[0], 0, pos[2]);
    if (shadow && this.render.shadows) {
      s.castShadow = true;
      s.shadow.mapSize.set(this.render.shadowMapSize, this.render.shadowMapSize);
      s.shadow.bias = -0.0004;
      s.shadow.normalBias = 0.02;
      s.shadow.camera.near = 0.3;
      s.shadow.camera.far = 12;
    }
    this.scene.add(s, s.target);
    return s;
  }

  _point(color, intensity, pos) {
    const p = new THREE.PointLight(color, intensity, 0, 2);
    p.position.set(pos[0], pos[1], pos[2]);
    this.scene.add(p);
    return p;
  }

  setMode(mode) {
    this.mode = mode;
    const all = [...this.labLights, ...this.chamberLights];
    for (const l of all) { l.color.copy(l.userData.baseColor); l.intensity = l.userData.baseIntensity; }
    this.hemi.intensity = this.hemi.userData.baseIntensity;
    this.mats.lightPanel.emissive.copy(this.panelBase.lab);
    this.mats.warmLightPanel.emissive.copy(this.panelBase.chamber);
    this.mats.lightPanel.emissiveIntensity = 2.2;
    this.mats.warmLightPanel.emissiveIntensity = 2.0;
    if (mode === 'blackout') {
      for (const l of all) l.intensity = 0;
      this.hemi.intensity = 0.02;
      this.mats.lightPanel.emissiveIntensity = 0;
      this.mats.warmLightPanel.emissiveIntensity = 0;
    }
  }

  update(dt) {
    this.time += dt;
    if (this.mode !== 'alarm') return;
    const pulse = 0.5 + 0.5 * Math.sin(this.time * this.cfg.alarmPulseSpeed * Math.PI * 2);
    const k = 0.15 + 0.85 * pulse;
    for (const l of [...this.labLights, ...this.chamberLights]) {
      l.color.copy(this.alarmColor);
      l.intensity = l.userData.baseIntensity * k;
    }
    this.hemi.intensity = this.hemi.userData.baseIntensity * 0.25;
    this.mats.lightPanel.emissive.copy(this.alarmColor);
    this.mats.warmLightPanel.emissive.copy(this.alarmColor);
    this.mats.lightPanel.emissiveIntensity = 0.4 + 2 * pulse;
    this.mats.warmLightPanel.emissiveIntensity = 0.4 + 2 * pulse;
  }
}

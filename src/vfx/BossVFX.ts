import * as THREE from 'three';

function makeSoftGlowTexture(innerColor: string, midColor: string, outerColor: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(64, 64, 2, 64, 64, 62);
  g.addColorStop(0.0, innerColor);
  g.addColorStop(0.35, midColor);
  g.addColorStop(0.75, outerColor);
  g.addColorStop(1.0, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

function makeRuneRingTexture(colorStr: string, accentStr: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  const cx = 256;
  const cy = 256;

  ctx.clearRect(0, 0, 512, 512);
  ctx.strokeStyle = colorStr;
  ctx.lineWidth = 4;
  ctx.shadowColor = colorStr;
  ctx.shadowBlur = 12;

  for (const r of [228, 212, 174, 164]) {
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
  }

  const ticks = 36;
  for (let i = 0; i < ticks; i++) {
    const a = (i / ticks) * Math.PI * 2;
    const r0 = i % 3 === 0 ? 174 : 188;
    ctx.strokeStyle = i % 3 === 0 ? accentStr : colorStr;
    ctx.lineWidth = i % 3 === 0 ? 4 : 2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
    ctx.lineTo(cx + Math.cos(a) * 212, cy + Math.sin(a) * 212);
    ctx.stroke();
  }

  ctx.strokeStyle = accentStr;
  ctx.lineWidth = 2.5;
  for (let k = 0; k < 2; k++) {
    ctx.beginPath();
    for (let i = 0; i <= 4; i++) {
      const a = (i / 4) * Math.PI * 2 + (k * Math.PI) / 4;
      const x = cx + Math.cos(a) * 164;
      const y = cy + Math.sin(a) * 164;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

class ParticleSystem {
  count: number;
  positions: Float32Array;
  velocities: Float32Array;
  ages: Float32Array;
  lifetimes: Float32Array;
  colors: Float32Array;
  points: THREE.Points;

  constructor(count: number, size: number, texture: THREE.Texture, blending: THREE.Blending, opacity = 0.85) {
    this.count = count;
    this.positions = new Float32Array(count * 3);
    this.velocities = new Float32Array(count * 3);
    this.ages = new Float32Array(count);
    this.lifetimes = new Float32Array(count);
    this.colors = new Float32Array(count * 3);

    for (let i = 0; i < count; i++) {
      this.ages[i] = Math.random();
      this.lifetimes[i] = 0.6 + Math.random() * 1.2;
      this.positions[i * 3 + 1] = -999;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(this.colors, 3));

    const mat = new THREE.PointsMaterial({
      size,
      map: texture,
      vertexColors: true,
      transparent: true,
      opacity,
      blending,
      depthWrite: false,
      sizeAttenuation: true,
    });

    this.points = new THREE.Points(geo, mat);
    this.points.frustumCulled = false;
  }

  markDirty(): void {
    this.points.geometry.attributes.position.needsUpdate = true;
    this.points.geometry.attributes.color.needsUpdate = true;
  }
}

export interface DragonVFXState {
  powerLevel: number;
  fireIntensity: number;
  ultimateIntensity: number;
  shockwaveProgress: number;
  eyeIntensity: number;
}

export class BossVFX {
  group = new THREE.Group();
  bones: Record<string, THREE.Bone> = {};
  private eyeMeshes: THREE.Mesh[] = [];
  private eyeLights: THREE.PointLight[] = [];
  private fireBreath: ParticleSystem;
  private auraFlames: ParticleSystem;
  private darkSmoke: ParticleSystem;
  private blueEnergy: ParticleSystem;
  private mouthLight: THREE.PointLight;
  private auraLight: THREE.PointLight;
  private lightningBolts: THREE.Line[] = [];
  private ringsGroup = new THREE.Group();
  private energyRings: THREE.Mesh[] = [];
  private ultimateBeamGroup = new THREE.Group();
  private ultCoreBeam: THREE.Mesh;
  private ultOuterBeam: THREE.Mesh;
  private shockwave: THREE.Mesh;

  private _tmpVec = new THREE.Vector3();
  private _tmpDir = new THREE.Vector3();
  private _tmpQuat = new THREE.Quaternion();
  private _lightningTimer = 0;

  constructor(parent: THREE.Object3D, private worldScale = 1.0) {
    parent.add(this.group);

    const fireTex = makeSoftGlowTexture('rgba(255,245,190,1)', 'rgba(255,105,15,0.8)', 'rgba(180,20,0,0.15)');
    const smokeTex = makeSoftGlowTexture('rgba(18,14,24,0.7)', 'rgba(10,8,16,0.45)', 'rgba(5,5,10,0.0)');
    const blueTex = makeSoftGlowTexture('rgba(200,245,255,1)', 'rgba(40,165,255,0.85)', 'rgba(10,60,200,0.12)');
    const eyeFlareTex = makeSoftGlowTexture('rgba(255,210,210,1)', 'rgba(255,25,25,0.9)', 'rgba(140,0,0,0.15)');

    const eyeGeo = new THREE.SphereGeometry(0.012, 12, 12);
    for (let i = 0; i < 2; i++) {
      const eyeMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(3.5, 0.2, 0.12) });
      const orb = new THREE.Mesh(eyeGeo, eyeMat);
      const flare = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: eyeFlareTex,
          color: new THREE.Color(2.8, 0.18, 0.08),
          transparent: true,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      flare.scale.set(0.08, 0.04, 1);
      orb.add(flare);

      const light = new THREE.PointLight(0xff1e10, 0.4, 2.5);
      orb.add(light);
      this.eyeMeshes.push(orb);
      this.eyeLights.push(light);
    }

    this.fireBreath = new ParticleSystem(260, 0.35 * worldScale, fireTex, THREE.AdditiveBlending, 0.55);
    this.group.add(this.fireBreath.points);
    this.mouthLight = new THREE.PointLight(0xff5510, 0, 8.0);
    this.group.add(this.mouthLight);

    this.auraFlames = new ParticleSystem(150, 0.32 * worldScale, fireTex, THREE.AdditiveBlending, 0.46);
    this.group.add(this.auraFlames.points);

    this.darkSmoke = new ParticleSystem(120, 0.85 * worldScale, smokeTex, THREE.NormalBlending, 0.65);
    this.group.add(this.darkSmoke.points);

    this.blueEnergy = new ParticleSystem(140, 0.25 * worldScale, blueTex, THREE.AdditiveBlending, 0.52);
    this.group.add(this.blueEnergy.points);

    const lightningGroup = new THREE.Group();
    this.group.add(lightningGroup);
    for (let i = 0; i < 8; i++) {
      const pts = new Float32Array(12 * 3);
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(pts, 3));
      const mat = new THREE.LineBasicMaterial({
        color: new THREE.Color(0.3, 1.1, 2.4),
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
      });
      const line = new THREE.Line(geo, mat);
      line.frustumCulled = false;
      lightningGroup.add(line);
      this.lightningBolts.push(line);
    }

    this.group.add(this.ringsGroup);
    const blueRingTex = makeRuneRingTexture('rgba(56, 189, 248, 0.9)', 'rgba(186, 230, 253, 1)');
    const crimsonRingTex = makeRuneRingTexture('rgba(248, 60, 40, 0.9)', 'rgba(255, 190, 120, 1)');
    this.energyRings = [
      this._createRing(1.15 * worldScale, blueRingTex, new THREE.Euler(Math.PI * 0.42, 0.25, 0), new THREE.Color(0.25, 0.95, 2.0)),
      this._createRing(1.42 * worldScale, crimsonRingTex, new THREE.Euler(Math.PI * 0.56, -0.35, 0.2), new THREE.Color(1.8, 0.38, 0.16)),
      this._createRing(1.68 * worldScale, blueRingTex, new THREE.Euler(Math.PI * 0.48, 0.0, -0.3), new THREE.Color(0.32, 0.85, 1.9)),
    ];

    this.group.add(this.ultimateBeamGroup);
    const coreGeo = new THREE.CylinderGeometry(0.05 * worldScale, 0.11 * worldScale, 12 * worldScale, 20, 1, true);
    coreGeo.translate(0, 6 * worldScale, 0);
    coreGeo.rotateX(Math.PI / 2);
    this.ultCoreBeam = new THREE.Mesh(
      coreGeo,
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(0.35, 1.25, 2.35),
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      })
    );
    this.ultimateBeamGroup.add(this.ultCoreBeam);

    const outerGeo = new THREE.CylinderGeometry(0.11 * worldScale, 0.26 * worldScale, 12 * worldScale, 20, 1, true);
    outerGeo.translate(0, 6 * worldScale, 0);
    outerGeo.rotateX(Math.PI / 2);
    this.ultOuterBeam = new THREE.Mesh(
      outerGeo,
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(1.5, 0.3, 0.06),
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      })
    );
    this.ultimateBeamGroup.add(this.ultOuterBeam);

    const shockGeo = new THREE.RingGeometry(0.4 * worldScale, 0.65 * worldScale, 48);
    this.shockwave = new THREE.Mesh(
      shockGeo,
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(0.45, 1.4, 2.6),
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    this.shockwave.rotation.x = -Math.PI / 2;
    this.group.add(this.shockwave);

    this.auraLight = new THREE.PointLight(0x38bdf8, 0, 12.0);
    this.group.add(this.auraLight);
  }

  private _createRing(radius: number, texture: THREE.Texture, euler: THREE.Euler, color: THREE.Color): THREE.Mesh {
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(radius * 2, radius * 2),
      new THREE.MeshBasicMaterial({
        map: texture,
        color,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      })
    );
    mesh.rotation.copy(euler);
    this.ringsGroup.add(mesh);
    return mesh;
  }

  attachToSkeleton(skeleton: THREE.Skeleton): void {
    for (const b of skeleton.bones) this.bones[b.name] = b;
    this.bones.EyeSocket_L?.add(this.eyeMeshes[0]);
    this.bones.EyeSocket_R?.add(this.eyeMeshes[1]);
  }

  getMouthWorldPose(outPos: THREE.Vector3, outDir: THREE.Vector3): void {
    const m = this.bones.MouthSocket;
    if (!m) {
      outPos.set(0, 2.5, 0);
      outDir.set(0, -0.3, 1).normalize();
      return;
    }
    m.updateWorldMatrix(true, false);
    m.getWorldPosition(outPos);
    outDir.set(0, 1, 0).applyQuaternion(m.getWorldQuaternion(this._tmpQuat)).normalize();
  }

  private _getBodyCenter(outPos: THREE.Vector3): void {
    const b = this.bones.BodyCore || this.bones.Root;
    if (b) {
      b.updateWorldMatrix(true, false);
      b.getWorldPosition(outPos);
    } else {
      outPos.set(0, 1.5, 0);
    }
  }

  update(dt: number, elapsed: number, state: DragonVFXState): void {
    const { powerLevel, fireIntensity, ultimateIntensity, shockwaveProgress, eyeIntensity } = state;

    const eyeGlow = 0.65 + eyeIntensity * 2.8 + Math.sin(elapsed * 9) * 0.15 * eyeIntensity;
    for (let i = 0; i < 2; i++) {
      const orb = this.eyeMeshes[i];
      const sprite = orb.children[0] as THREE.Sprite;
      (orb.material as THREE.MeshBasicMaterial).color.setRGB(1.8 + eyeGlow * 1.8, 0.08, 0.05);
      sprite.material.opacity = 0.4 + eyeIntensity * 0.55;
      const sc = 0.055 + eyeIntensity * 0.075;
      sprite.scale.set(sc * 1.4, sc * 0.7, 1);
      this.eyeLights[i].intensity = 0.25 + eyeIntensity * 1.8;
    }

    const mouthPos = this._tmpVec;
    const mouthDir = this._tmpDir;
    this.getMouthWorldPose(mouthPos, mouthDir);

    this._updateFireBreath(dt, mouthPos, mouthDir, fireIntensity);
    this.mouthLight.position.copy(mouthPos).addScaledVector(mouthDir, 0.5 * this.worldScale);
    this.mouthLight.intensity = fireIntensity * 2.2 + ultimateIntensity * 3.2;
    this.mouthLight.color.setHex(ultimateIntensity > 0.3 ? 0x55ccff : 0xff5a14);

    const bodyPos = new THREE.Vector3();
    this._getBodyCenter(bodyPos);
    this.ringsGroup.position.lerp(bodyPos.clone().add(new THREE.Vector3(0, 0.2 * this.worldScale, 0)), 0.18);

    this._updateAuraParticles(dt, bodyPos, powerLevel, ultimateIntensity);
    this._updateLightning(dt, bodyPos, Math.max(powerLevel, ultimateIntensity));

    const ringAlpha = Math.max(0, powerLevel * 0.75);
    this.energyRings.forEach((ring, idx) => {
      const mat = ring.material as THREE.MeshBasicMaterial;
      mat.opacity = THREE.MathUtils.lerp(mat.opacity, ringAlpha, 0.12);
      const dir = idx % 2 === 0 ? 1 : -1;
      ring.rotation.z += dt * (1.2 + idx * 0.6) * (1 + powerLevel * 2) * dir;
      ring.rotation.y += dt * 0.35 * dir;
      const targetScale = 0.75 + powerLevel * 0.42 + ultimateIntensity * 0.3;
      ring.scale.setScalar(THREE.MathUtils.lerp(ring.scale.x, targetScale, 0.1));
    });

    this.auraLight.position.copy(bodyPos);
    this.auraLight.intensity = powerLevel * 1.6 + ultimateIntensity * 2.0;

    if (ultimateIntensity > 0.02) {
      this.ultimateBeamGroup.visible = true;
      this.ultimateBeamGroup.position.copy(mouthPos);
      this.ultimateBeamGroup.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), mouthDir);
      const pulse = 0.88 + 0.2 * Math.sin(elapsed * 45);
      (this.ultCoreBeam.material as THREE.MeshBasicMaterial).opacity = ultimateIntensity * 0.8;
      (this.ultOuterBeam.material as THREE.MeshBasicMaterial).opacity = ultimateIntensity * 0.45;
      this.ultCoreBeam.scale.set(pulse, pulse, 1);
      this.ultOuterBeam.scale.set(pulse * 1.15, pulse * 1.15, 1);
      this.ultOuterBeam.rotation.z += dt * 8.0;
    } else {
      this.ultimateBeamGroup.visible = false;
    }

    if (shockwaveProgress > 0.001 && shockwaveProgress < 1.0) {
      this.shockwave.visible = true;
      this.shockwave.position.set(bodyPos.x, bodyPos.y - 0.5 * this.worldScale, bodyPos.z);
      this.shockwave.scale.setScalar(0.5 + shockwaveProgress * 6.5);
      (this.shockwave.material as THREE.MeshBasicMaterial).opacity = (1.0 - shockwaveProgress) * 0.85;
    } else {
      this.shockwave.visible = false;
    }
  }

  private _updateFireBreath(dt: number, origin: THREE.Vector3, dir: THREE.Vector3, intensity: number): void {
    const sys = this.fireBreath;
    const pos = sys.positions;
    const vel = sys.velocities;
    const col = sys.colors;

    for (let i = 0; i < sys.count; i++) {
      sys.ages[i] += dt / sys.lifetimes[i];
      if (sys.ages[i] >= 1.0) {
        if (intensity > 0.05 && Math.random() < intensity) {
          sys.ages[i] = 0;
          sys.lifetimes[i] = 0.4 + Math.random() * 0.45;
          const spread = 0.18;
          pos[i * 3] = origin.x + (Math.random() - 0.5) * 0.08 * this.worldScale;
          pos[i * 3 + 1] = origin.y + (Math.random() - 0.5) * 0.08 * this.worldScale;
          pos[i * 3 + 2] = origin.z + (Math.random() - 0.5) * 0.08 * this.worldScale;
          const speed = (3.8 + Math.random() * 2.8) * this.worldScale;
          vel[i * 3] = (dir.x + (Math.random() - 0.5) * spread) * speed;
          vel[i * 3 + 1] = (dir.y + (Math.random() - 0.5) * spread) * speed;
          vel[i * 3 + 2] = (dir.z + (Math.random() - 0.5) * spread) * speed;
        } else {
          pos[i * 3 + 1] = -999;
          continue;
        }
      }
      if (pos[i * 3 + 1] < -500) continue;
      const a = sys.ages[i];
      pos[i * 3] += vel[i * 3] * dt;
      pos[i * 3 + 1] += vel[i * 3 + 1] * dt + 0.45 * this.worldScale * a * dt;
      pos[i * 3 + 2] += vel[i * 3 + 2] * dt;
      const fade = 1.0 - a;
      col[i * 3] = 1.35 * fade;
      col[i * 3 + 1] = 0.55 * (1 - a * 0.8) * fade;
      col[i * 3 + 2] = 0.12 * (1 - a * 0.95) * fade;
    }
    sys.markDirty();
  }

  private _updateAuraParticles(dt: number, center: THREE.Vector3, powerLevel: number, ultLevel: number): void {
    const active = Math.max(powerLevel, ultLevel);
    this._stepVortex(this.auraFlames, dt, center, active, 0.72 * this.worldScale, 1.2 * this.worldScale, (i, a, col) => {
      const fade = Math.sin(a * Math.PI);
      col[i * 3] = 1.25 * fade;
      col[i * 3 + 1] = 0.36 * (1 - a * 0.6) * fade;
      col[i * 3 + 2] = 0.05 * fade;
    });
    this._stepVortex(this.darkSmoke, dt, center, active * 0.95, 0.85 * this.worldScale, 0.7 * this.worldScale, (i, a, col) => {
      const fade = Math.sin(a * Math.PI) * active;
      col[i * 3] = 0.08 * fade;
      col[i * 3 + 1] = 0.06 * fade;
      col[i * 3 + 2] = 0.12 * fade;
    });
    this._stepVortex(this.blueEnergy, dt, center, active, 0.64 * this.worldScale, 1.5 * this.worldScale, (i, a, col) => {
      const fade = Math.sin(a * Math.PI);
      col[i * 3] = 0.14 * fade;
      col[i * 3 + 1] = 0.72 * fade;
      col[i * 3 + 2] = 1.45 * fade;
    });
  }

  private _stepVortex(
    sys: ParticleSystem,
    dt: number,
    center: THREE.Vector3,
    intensity: number,
    radiusBase: number,
    riseSpeed: number,
    colorFn: (i: number, a: number, col: Float32Array) => void
  ): void {
    const pos = sys.positions;
    const vel = sys.velocities;
    const col = sys.colors;
    for (let i = 0; i < sys.count; i++) {
      sys.ages[i] += dt / sys.lifetimes[i];
      if (sys.ages[i] >= 1.0) {
        if (intensity > 0.05 && Math.random() < intensity) {
          sys.ages[i] = 0;
          sys.lifetimes[i] = 0.7 + Math.random() * 1.1;
          const ang = Math.random() * Math.PI * 2;
          const r = radiusBase * (0.55 + Math.random() * 0.65);
          pos[i * 3] = center.x + Math.cos(ang) * r;
          pos[i * 3 + 1] = center.y - 0.35 * this.worldScale + Math.random() * 0.6 * this.worldScale;
          pos[i * 3 + 2] = center.z + Math.sin(ang) * r;
          vel[i * 3] = -Math.sin(ang) * (1.2 + Math.random()) * this.worldScale;
          vel[i * 3 + 1] = riseSpeed * (0.6 + Math.random() * 0.8);
          vel[i * 3 + 2] = Math.cos(ang) * (1.2 + Math.random()) * this.worldScale;
        } else {
          pos[i * 3 + 1] = -999;
          continue;
        }
      }
      if (pos[i * 3 + 1] < -500) continue;
      const dx = pos[i * 3] - center.x;
      const dz = pos[i * 3 + 2] - center.z;
      pos[i * 3] += (vel[i * 3] - dz * 1.5) * dt;
      pos[i * 3 + 1] += vel[i * 3 + 1] * dt;
      pos[i * 3 + 2] += (vel[i * 3 + 2] + dx * 1.5) * dt;
      colorFn(i, sys.ages[i], col);
    }
    sys.markDirty();
  }

  private _updateLightning(dt: number, center: THREE.Vector3, intensity: number): void {
    this._lightningTimer += dt;
    const regen = this._lightningTimer > 0.06;
    if (regen) this._lightningTimer = 0;

    for (const line of this.lightningBolts) {
      const mat = line.material as THREE.LineBasicMaterial;
      if (intensity < 0.08) {
        mat.opacity = 0;
        continue;
      }
      mat.opacity = intensity * (0.5 + 0.5 * Math.random());
      if (regen) {
        const attr = line.geometry.attributes.position as THREE.BufferAttribute;
        const arr = attr.array as Float32Array;
        let ang = Math.random() * Math.PI * 2;
        let y = center.y - 0.45 * this.worldScale + Math.random() * 0.3 * this.worldScale;
        const rBase = (0.55 + Math.random() * 0.45) * this.worldScale;
        for (let s = 0; s < 12; s++) {
          const jitter = 0.08 * this.worldScale;
          arr[s * 3] = center.x + Math.cos(ang) * rBase + (Math.random() - 0.5) * jitter;
          arr[s * 3 + 1] = y + (Math.random() - 0.5) * jitter;
          arr[s * 3 + 2] = center.z + Math.sin(ang) * rBase + (Math.random() - 0.5) * jitter;
          ang += 0.28 + (Math.random() - 0.5) * 0.2;
          y += 0.09 * this.worldScale;
        }
        attr.needsUpdate = true;
      }
    }
  }
}

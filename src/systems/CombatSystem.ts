import * as THREE from 'three';
import type { GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import type { ProgressionSystem } from './ProgressionSystem.ts';
import type { AudioManager } from '../audio/AudioManager.ts';
import { createDragonBossMaterial } from '../vfx/DragonScaleMaterial.ts';
import { BossVFX } from '../vfx/BossVFX.ts';
import { getSoftParticleTexture } from '../world/Environment.ts';

interface SlashArc {
  mesh: THREE.Mesh;
  age: number;
  maxAge: number;
}

interface MagicProjectile {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  age: number;
  damage: number;
}

interface SparkBurst {
  points: THREE.Points;
  vel: Float32Array;
  age: number;
}

export interface EnemyUnit {
  id: string;
  name: string;
  root: THREE.Object3D;
  mixer: THREE.AnimationMixer;
  actions: Record<string, THREE.AnimationAction>;
  position: THREE.Vector3;
  homePos: THREE.Vector3;
  hp: number;
  maxHp: number;
  alive: boolean;
  state: 'idle' | 'chase' | 'telegraph' | 'attack' | 'hit' | 'dead';
  timer: number;
  telegraphRing: THREE.Mesh;
  isDummy?: boolean;
  isStaticCrystal?: boolean;
  damage?: number;
  shardReward?: number;
  attackRange?: number;
  chaseSpeed?: number;
  onDefeated?: () => void;
}

export type RyuPhase = 'dormant' | 'idle_hover' | 'combat' | 'riddle_pause' | 'powerup_blessing' | 'ascending' | 'gone';

export class CombatSystem {
  private group = new THREE.Group();
  private slashArcs: SlashArc[] = [];
  private projectiles: MagicProjectile[] = [];
  private sparks: SparkBurst[] = [];
  enemies: EnemyUnit[] = [];

  // Ryu Dragon Boss state
  ryuRoot = new THREE.Group();
  ryuMixer: THREE.AnimationMixer | null = null;
  ryuActions: Record<string, THREE.AnimationAction> = {};
  ryuMat: THREE.MeshStandardMaterial | null = null;
  ryuVFX: BossVFX | null = null;
  ryuPhase: RyuPhase = 'dormant';
  ryuHp = 480;
  ryuMaxHp = 480;
  private ryuCurrentClip = '01_Idle_Menace';
  private ryuAttackTimer = 2.0;
  private ryuAttackIdx = 0;
  private ryuTelegraphRing: THREE.Mesh;
  private ryuShockwaveActive = false;
  private ryuShockwaveProgress = 0;
  private ryuDamageDealtThisAttack = false;
  private ryuAscendTime = 0;
  private ryuHoverAnchor = new THREE.Vector3(0, 10.5, -52);

  onPlayerDamaged?: (dmg: number, shake: number) => void;
  onBossRiddleTrigger?: () => void;
  onBossHpChange?: (hp: number, maxHp: number, active: boolean) => void;
  onFloatingText?: (worldPos: THREE.Vector3, text: string, color: string) => void;
  onDummyHit?: () => void;

  constructor(
    scene: THREE.Scene,
    private progression: ProgressionSystem,
    private audio: AudioManager
  ) {
    scene.add(this.group);

    this.ryuTelegraphRing = new THREE.Mesh(
      new THREE.RingGeometry(1.2, 4.4, 48),
      new THREE.MeshBasicMaterial({
        color: 0xff2211,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    this.ryuTelegraphRing.rotation.x = -Math.PI / 2;
    this.group.add(this.ryuTelegraphRing);
  }

  clear(): void {
    this.group.clear();
    this.group.add(this.ryuTelegraphRing);
    this.enemies = [];
    this.projectiles = [];
    this.slashArcs = [];
    this.sparks = [];
    this.ryuPhase = 'dormant';
    this.onBossHpChange?.(0, this.ryuMaxHp, false);
  }

  spawnTrainingDummy(pos: THREE.Vector3): void {
    const dummyGroup = new THREE.Group();
    dummyGroup.position.copy(pos);

    const post = new THREE.Mesh(
      new THREE.CylinderGeometry(0.12, 0.16, 1.8, 10),
      new THREE.MeshStandardMaterial({ color: 0x5c3c22, roughness: 0.85 })
    );
    post.position.y = 0.9;
    dummyGroup.add(post);

    const body = new THREE.Mesh(
      new THREE.CylinderGeometry(0.28, 0.24, 0.9, 12),
      new THREE.MeshStandardMaterial({ color: 0xb8935a, roughness: 0.9 })
    );
    body.position.y = 1.25;
    dummyGroup.add(body);

    const arms = new THREE.Mesh(
      new THREE.BoxGeometry(1.1, 0.14, 0.14),
      new THREE.MeshStandardMaterial({ color: 0x6b4528, roughness: 0.85 })
    );
    arms.position.y = 1.45;
    dummyGroup.add(arms);

    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.65, 0.8, 24),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0, side: THREE.DoubleSide })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.05;
    dummyGroup.add(ring);

    this.group.add(dummyGroup);
    const mixer = new THREE.AnimationMixer(dummyGroup);
    this.enemies.push({
      id: 'training_dummy',
      name: 'Training Dummy',
      root: dummyGroup,
      mixer,
      actions: {},
      position: pos.clone(),
      homePos: pos.clone(),
      hp: 9999,
      maxHp: 9999,
      alive: true,
      state: 'idle',
      timer: 0,
      telegraphRing: ring,
      isDummy: true,
    });
  }

  spawnVoidStalker(id: string, gltf: GLTF, pos: THREE.Vector3, onDefeated?: () => void): void {
    const model = SkeletonUtils.clone(gltf.scene);
    model.scale.setScalar(1.2);
    model.position.copy(pos);
    this.group.add(model);

    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.9, 1.35, 32),
      new THREE.MeshBasicMaterial({
        color: 0xff2a2a,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(pos.x, pos.y + 0.06, pos.z);
    this.group.add(ring);

    const mixer = new THREE.AnimationMixer(model);
    const actions: Record<string, THREE.AnimationAction> = {};
    for (const clip of gltf.animations) {
      const act = mixer.clipAction(clip);
      const isLoop = clip.name === 'Idle' || clip.name === 'Walk';
      act.setLoop(isLoop ? THREE.LoopRepeat : THREE.LoopOnce, isLoop ? Infinity : 1);
      act.clampWhenFinished = !isLoop;
      actions[clip.name] = act;
    }
    actions.Idle?.play();

    this.enemies.push({
      id,
      name: 'Void Stalker',
      root: model,
      mixer,
      actions,
      position: pos.clone(),
      homePos: pos.clone(),
      hp: 95,
      maxHp: 95,
      alive: true,
      state: 'idle',
      timer: 0,
      telegraphRing: ring,
      damage: 14,
      shardReward: 7,
      attackRange: 2.6,
      chaseSpeed: 2.8,
      onDefeated,
    });
  }

  spawnAbyssalDemon(id: string, gltf: GLTF, pos: THREE.Vector3, onDefeated?: () => void): void {
    const model = SkeletonUtils.clone(gltf.scene);
    model.scale.setScalar(1.22);
    model.position.copy(pos);
    this.group.add(model);

    const ring = new THREE.Mesh(
      new THREE.RingGeometry(1.3, 2.0, 32),
      new THREE.MeshBasicMaterial({
        color: 0xff4500,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(pos.x, pos.y + 0.06, pos.z);
    this.group.add(ring);

    const mixer = new THREE.AnimationMixer(model);
    const actions: Record<string, THREE.AnimationAction> = {};
    for (const clip of gltf.animations) {
      const act = mixer.clipAction(clip);
      const isLoop = clip.name === 'Idle' || clip.name === 'Walk';
      act.setLoop(isLoop ? THREE.LoopRepeat : THREE.LoopOnce, isLoop ? Infinity : 1);
      act.clampWhenFinished = !isLoop;
      actions[clip.name] = act;
    }
    actions.Idle?.play();

    this.enemies.push({
      id,
      name: 'Abyssal Oni Demon',
      root: model,
      mixer,
      actions,
      position: pos.clone(),
      homePos: pos.clone(),
      hp: 175,
      maxHp: 175,
      alive: true,
      state: 'idle',
      timer: 0,
      telegraphRing: ring,
      damage: 22,
      shardReward: 14,
      attackRange: 3.1,
      chaseSpeed: 2.35,
      onDefeated,
    });
  }

  spawnSiphonCrystal(id: string, pos: THREE.Vector3, onDestroyed?: () => void): void {
    const crystal = new THREE.Group();
    crystal.position.copy(pos);
    const spire = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.65, 0),
      new THREE.MeshStandardMaterial({
        color: 0x9333ea,
        emissive: 0xd946ef,
        emissiveIntensity: 1.9,
        roughness: 0.2,
      })
    );
    spire.position.y = 1.1;
    spire.scale.set(0.85, 1.6, 0.85);
    crystal.add(spire);
    this.group.add(crystal);

    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.8, 1.15, 24),
      new THREE.MeshBasicMaterial({ color: 0xc026d3, transparent: true, opacity: 0.5, side: THREE.DoubleSide })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.05;
    crystal.add(ring);

    this.enemies.push({
      id,
      name: 'Corrupted Siphon Crystal',
      root: crystal,
      mixer: new THREE.AnimationMixer(crystal),
      actions: {},
      position: pos.clone(),
      homePos: pos.clone(),
      hp: 55,
      maxHp: 55,
      alive: true,
      state: 'idle',
      timer: 0,
      telegraphRing: ring,
      isStaticCrystal: true,
      shardReward: 10,
      onDefeated: onDestroyed,
    });
  }

  spawnDashOrHealBurst(pos: THREE.Vector3, hex: number): void {
    this.spawnSparks(pos.clone().add(new THREE.Vector3(0, 1.0, 0)), hex);
  }

  setupRyuBoss(gltf: GLTF, summitAnchor: THREE.Vector3): void {
    this.ryuHoverAnchor.copy(summitAnchor);
    this.ryuRoot = new THREE.Group();
    this.ryuRoot.position.copy(summitAnchor);
    const model = gltf.scene;
    model.scale.setScalar(4.6); // Towering sovereign final-boss scale!
    // Face south (+Z) toward approaching player
    model.rotation.y = Math.PI * 0.25;
    this.ryuRoot.add(model);
    this.group.add(this.ryuRoot);

    this.ryuVFX = new BossVFX(this.group, 4.6);

    model.traverse((child) => {
      if ((child as THREE.SkinnedMesh).isSkinnedMesh) {
        const sm = child as THREE.SkinnedMesh;
        sm.frustumCulled = false;
        this.ryuMat = createDragonBossMaterial(sm.material as THREE.Material);
        sm.material = this.ryuMat;
        if (sm.skeleton) {
          this.ryuVFX?.attachToSkeleton(sm.skeleton);
        }
      }
    });

    this.ryuMixer = new THREE.AnimationMixer(model);
    this.ryuActions = {};
    for (const clip of gltf.animations) {
      const act = this.ryuMixer.clipAction(clip);
      const isIdle = clip.name.startsWith('01_') || clip.name.startsWith('02_');
      act.setLoop(isLoopClip(clip.name) ? THREE.LoopRepeat : THREE.LoopOnce, isLoopClip(clip.name) ? Infinity : 1);
      act.clampWhenFinished = !isIdle;
      this.ryuActions[clip.name] = act;
    }

    this.ryuMixer.addEventListener('finished', () => {
      if (this.ryuPhase === 'combat') {
        this.playRyuClip('01_Idle_Menace', 0.35);
      } else if (this.ryuPhase === 'powerup_blessing') {
        if (this.ryuCurrentClip === '06_PowerUp_Transform') {
          this.playRyuClip('07_Ultimate_Cataclysm', 0.28);
          this.audio.playDragonRoar();
          this.ryuShockwaveActive = true;
          this.ryuShockwaveProgress = 0.01;
        }
      }
    });

    this.ryuHp = this.ryuMaxHp;
    this.ryuPhase = 'idle_hover';
    this.playRyuClip('01_Idle_Menace', 0.05);
  }

  startRyuCombat(): void {
    this.ryuPhase = 'combat';
    this.ryuHp = this.ryuMaxHp;
    this.ryuAttackTimer = 1.6;
    this.onBossHpChange?.(this.ryuHp, this.ryuMaxHp, true);
    this.playRyuClip('03_Roar_Fury', 0.25);
    this.audio.playDragonRoar();
  }

  triggerRyuPowerUpAndBlessing(): void {
    this.ryuPhase = 'powerup_blessing';
    this.ryuTelegraphRing.visible = false;
    this.ryuShockwaveActive = true;
    this.ryuShockwaveProgress = 0.01;
    this.playRyuClip('06_PowerUp_Transform', 0.25);
    this.audio.playPowerUp();
  }

  startRyuAscension(): void {
    this.ryuPhase = 'ascending';
    this.ryuAscendTime = 0;
    this.playRyuClip('02_Aerial_Swirl', 0.35);
    this.onBossHpChange?.(0, this.ryuMaxHp, false);
  }

  private playRyuClip(name: string, fade = 0.3): void {
    const next = this.ryuActions[name];
    if (!next) return;
    const prev = this.ryuActions[this.ryuCurrentClip];
    this.ryuCurrentClip = name;
    next.reset();
    next.setEffectiveTimeScale(1);
    next.setEffectiveWeight(1);
    next.play();
    if (prev && prev !== next) {
      prev.crossFadeTo(next, fade, true);
    }
  }

  performPlayerSlash(playerPos: THREE.Vector3, playerYaw: number, combo: number): void {
    this.audio.playSwordSlash(combo);
    // Protagonist model faces +Z at yaw=0 -> world forward = (sin(yaw), 0, cos(yaw))
    const fwd = new THREE.Vector3(Math.sin(playerYaw), 0, Math.cos(playerYaw));

    // Spawn luminous crescent sword trail centered along fwd (+Z at yaw=0)
    const arcGeo = new THREE.RingGeometry(0.85, 1.55, 24, 1, Math.PI * 0.5 - Math.PI * 0.42, Math.PI * 0.84);
    const arcMat = new THREE.MeshBasicMaterial({
      color: this.progression.stats.blessed ? 0xffb830 : 0x38bdf8,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const arcMesh = new THREE.Mesh(arcGeo, arcMat);
    arcMesh.position.copy(playerPos).add(new THREE.Vector3(0, 1.15, 0)).addScaledVector(fwd, 0.35);
    arcMesh.rotation.order = 'YXZ';
    arcMesh.rotation.y = playerYaw;
    arcMesh.rotation.x = Math.PI / 2 + (combo === 1 ? 0.25 : -0.25);
    this.group.add(arcMesh);
    this.slashArcs.push({ mesh: arcMesh, age: 0, maxAge: 0.24 });

    const baseDmg = Math.round(14 + this.progression.stats.offence * 1.45 + (combo === 2 ? 6 : 0));

    // Hit enemies in arc
    for (const enemy of this.enemies) {
      if (!enemy.alive) continue;
      const toE = enemy.position.clone().sub(playerPos);
      toE.y = 0;
      const dist = toE.length();
      if (dist < 2.6) {
        const dirDot = dist < 0.2 ? 1 : toE.normalize().dot(fwd);
        if (dirDot > 0.15) {
          this.damageEnemy(enemy, baseDmg);
        }
      }
    }

    // Hit Ryu boss in summit arena
    if (this.ryuPhase === 'combat') {
      const toBoss = this.ryuHoverAnchor.clone().sub(playerPos);
      toBoss.y = 0;
      if (toBoss.length() < 5.2) {
        this.damageRyu(baseDmg, playerPos.clone().addScaledVector(fwd, 1.5).add(new THREE.Vector3(0, 1.5, 0)));
      }
    }
  }

  performPlayerMagic(playerPos: THREE.Vector3, playerYaw: number): void {
    if (!this.progression.spendMp(14)) {
      this.onFloatingText?.(playerPos.clone().add(new THREE.Vector3(0, 2.0, 0)), 'LOW MP', '#94a3b8');
      return;
    }
    this.audio.playMagicCast();
    const fwd = new THREE.Vector3(Math.sin(playerYaw), 0, Math.cos(playerYaw));
    const orb = new THREE.Mesh(
      new THREE.SphereGeometry(0.28, 16, 16),
      new THREE.MeshBasicMaterial({
        color: this.progression.stats.blessed ? new THREE.Color(2.2, 0.95, 0.2) : new THREE.Color(0.35, 1.4, 2.6),
        transparent: true,
        opacity: 0.95,
      })
    );
    orb.position.copy(playerPos).add(new THREE.Vector3(0, 1.25, 0)).addScaledVector(fwd, 0.8);
    this.group.add(orb);
    const dmg = Math.round(22 + this.progression.stats.magic * 1.9);
    this.projectiles.push({ mesh: orb, vel: fwd.multiplyScalar(15.5), age: 0, damage: dmg });
  }

  private damageEnemy(enemy: EnemyUnit, dmg: number): void {
    this.audio.playHitImpact();
    this.spawnSparks(enemy.position.clone().add(new THREE.Vector3(0, 1.1, 0)), 0x38bdf8);

    if (enemy.isDummy) {
      enemy.root.rotation.z = 0.22;
      this.onFloatingText?.(enemy.position.clone().add(new THREE.Vector3(0, 2.0, 0)), `${dmg}!`, '#38bdf8');
      this.onDummyHit?.();
      return;
    }

    enemy.hp = Math.max(0, enemy.hp - dmg);
    this.onFloatingText?.(enemy.position.clone().add(new THREE.Vector3(0, 1.8, 0)), `-${dmg}`, '#f97316');

    if (enemy.hp <= 0) {
      enemy.alive = false;
      enemy.state = 'dead';
      enemy.telegraphRing.visible = false;
      this.group.remove(enemy.root);
      this.spawnSparks(enemy.position.clone().add(new THREE.Vector3(0, 1.0, 0)), 0xff4433);
      const reward = enemy.shardReward ?? 6;
      this.progression.addShards(reward);
      this.onFloatingText?.(enemy.position.clone().add(new THREE.Vector3(0, 2.3, 0)), `+${reward} SHARDS`, '#c084fc');
      enemy.onDefeated?.();
    } else {
      enemy.state = 'hit';
      enemy.timer = 0.35;
      enemy.actions.Hit?.reset().play();
    }
  }

  private damageRyu(dmg: number, hitPos: THREE.Vector3): void {
    if (this.ryuPhase !== 'combat') return;
    this.audio.playHitImpact();
    this.spawnSparks(hitPos, 0xffaa33);
    this.ryuHp = Math.max(Math.round(this.ryuMaxHp * 0.30), this.ryuHp - dmg);
    this.onBossHpChange?.(this.ryuHp, this.ryuMaxHp, true);
    this.onFloatingText?.(hitPos, `-${dmg}`, '#fbbf24');

    if (this.ryuHp <= Math.round(this.ryuMaxHp * 0.32)) {
      this.ryuPhase = 'riddle_pause';
      this.ryuTelegraphRing.visible = false;
      this.playRyuClip('01_Idle_Menace', 0.4);
      this.onBossRiddleTrigger?.();
    }
  }

  private spawnSparks(pos: THREE.Vector3, hex: number): void {
    const count = 24;
    const positions = new Float32Array(count * 3);
    const vel = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = pos.x;
      positions[i * 3 + 1] = pos.y;
      positions[i * 3 + 2] = pos.z;
      vel[i * 3] = (Math.random() - 0.5) * 6;
      vel[i * 3 + 1] = Math.random() * 4.5 + 1;
      vel[i * 3 + 2] = (Math.random() - 0.5) * 6;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const points = new THREE.Points(
      geo,
      new THREE.PointsMaterial({
        color: hex,
        size: 0.22,
        map: getSoftParticleTexture(),
        transparent: true,
        opacity: 1,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    this.group.add(points);
    this.sparks.push({ points, vel, age: 0 });
  }

  update(
    dt: number,
    elapsed: number,
    playerPos: THREE.Vector3,
    playerGuarding: boolean,
    getGroundY: (x: number, z: number) => number
  ): void {
    // 1. Slash arcs
    for (let i = this.slashArcs.length - 1; i >= 0; i--) {
      const s = this.slashArcs[i];
      s.age += dt;
      const u = s.age / s.maxAge;
      s.mesh.scale.setScalar(1 + u * 0.35);
      (s.mesh.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 1 - u);
      if (u >= 1) {
        this.group.remove(s.mesh);
        this.slashArcs.splice(i, 1);
      }
    }

    // 2. Magic projectiles
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.age += dt;
      p.mesh.position.addScaledVector(p.vel, dt);
      let hit = false;

      for (const e of this.enemies) {
        if (!e.alive) continue;
        if (p.mesh.position.distanceTo(e.position.clone().add(new THREE.Vector3(0, 1.1, 0))) < 1.35) {
          this.damageEnemy(e, p.damage);
          hit = true;
          break;
        }
      }

      if (!hit && this.ryuPhase === 'combat') {
        const bossCenter = this.ryuHoverAnchor.clone().add(new THREE.Vector3(0, 2.0, 0));
        if (p.mesh.position.distanceTo(bossCenter) < 3.4) {
          this.damageRyu(p.damage, p.mesh.position.clone());
          hit = true;
        }
      }

      if (hit || p.age > 1.8) {
        this.group.remove(p.mesh);
        this.projectiles.splice(i, 1);
      }
    }

    // 3. Sparks
    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const sp = this.sparks[i];
      sp.age += dt;
      const attr = sp.points.geometry.attributes.position as THREE.BufferAttribute;
      const arr = attr.array as Float32Array;
      for (let j = 0; j < arr.length / 3; j++) {
        arr[j * 3] += sp.vel[j * 3] * dt;
        arr[j * 3 + 1] += sp.vel[j * 3 + 1] * dt;
        arr[j * 3 + 2] += sp.vel[j * 3 + 2] * dt;
        sp.vel[j * 3 + 1] -= 9.8 * dt;
      }
      attr.needsUpdate = true;
      (sp.points.material as THREE.PointsMaterial).opacity = Math.max(0, 1 - sp.age * 2.2);
      if (sp.age > 0.45) {
        this.group.remove(sp.points);
        this.sparks.splice(i, 1);
      }
    }

    // 4. Enemies AI
    for (const e of this.enemies) {
      e.mixer.update(dt);
      if (e.isDummy) {
        e.root.rotation.z *= Math.exp(-dt * 8);
        continue;
      }
      if (e.isStaticCrystal) {
        if (e.alive) e.root.rotation.y += dt * 1.4;
        continue;
      }
      if (!e.alive) continue;

      const dist = e.position.distanceTo(playerPos);
      const atkRange = e.attackRange ?? 2.6;
      const spd = e.chaseSpeed ?? 2.75;
      if (e.state === 'hit') {
        e.timer -= dt;
        if (e.timer <= 0) e.state = 'chase';
      } else if (e.state === 'idle') {
        if (dist < 13.5) {
          e.state = 'chase';
          e.actions.Walk?.reset().play();
        }
      } else if (e.state === 'chase') {
        if (dist > 18) {
          e.state = 'idle';
          e.actions.Idle?.reset().play();
        } else if (dist < atkRange - 0.3) {
          e.state = 'telegraph';
          e.timer = 0.85;
          e.actions.Telegraph?.reset().play();
          (e.telegraphRing.material as THREE.MeshBasicMaterial).opacity = 0.78;
        } else {
          const dir = playerPos.clone().sub(e.position);
          dir.y = 0;
          dir.normalize();
          e.position.addScaledVector(dir, spd * dt);
          e.position.y = getGroundY(e.position.x, e.position.z);
          e.root.position.copy(e.position);
          e.root.rotation.y = Math.atan2(dir.x, dir.z);
          e.telegraphRing.position.set(e.position.x, e.position.y + 0.06, e.position.z);
        }
      } else if (e.state === 'telegraph') {
        e.timer -= dt;
        const pulse = 0.55 + 0.35 * Math.sin(elapsed * 22);
        (e.telegraphRing.material as THREE.MeshBasicMaterial).opacity = pulse;
        if (e.timer <= 0) {
          e.state = 'attack';
          e.timer = 0.55;
          (e.telegraphRing.material as THREE.MeshBasicMaterial).opacity = 0;
          e.actions.Attack?.reset().play();
          if (e.position.distanceTo(playerPos) < atkRange + 0.35) {
            const dmg = this.progression.damagePlayer(e.damage ?? 14, playerGuarding);
            if (playerGuarding) this.audio.playGuardClang();
            else this.audio.playHitImpact();
            this.onPlayerDamaged?.(dmg, playerGuarding ? 0.08 : 0.25);
          }
        }
      } else if (e.state === 'attack') {
        e.timer -= dt;
        if (e.timer <= 0) {
          e.state = 'chase';
          e.actions.Walk?.reset().play();
        }
      }
    }

    // 5. Ryu Boss Update & VFX
    if (this.ryuPhase !== 'dormant' && this.ryuPhase !== 'gone' && this.ryuMixer) {
      this.ryuMixer.update(dt);

      let clipU = 0;
      const act = this.ryuActions[this.ryuCurrentClip];
      if (act) {
        const dur = act.getClip().duration || 1;
        clipU = (act.time % dur) / dur;
      }

      // Boss Combat Pattern
      if (this.ryuPhase === 'combat') {
        // Track player smoothly so Ryu's head & fire breath menace Max
        const toP = playerPos.clone().sub(this.ryuHoverAnchor);
        const targetBossYaw = Math.atan2(toP.x, toP.z) + Math.PI * 0.22;
        this.ryuRoot.rotation.y = THREE.MathUtils.lerp(this.ryuRoot.rotation.y, targetBossYaw, Math.min(1, dt * 1.8));
        if (this.ryuCurrentClip === '01_Idle_Menace') {
          this.ryuAttackTimer -= dt;
          (this.ryuTelegraphRing.material as THREE.MeshBasicMaterial).opacity = 0;
          if (this.ryuAttackTimer <= 0) {
            this.ryuAttackTimer = 3.2;
            this.ryuDamageDealtThisAttack = false;
            const seq = ['04_Fire_Breath', '05_Boss_Attack', '03_Roar_Fury'];
            const nextMove = seq[this.ryuAttackIdx % seq.length];
            this.ryuAttackIdx++;
            this.playRyuClip(nextMove, 0.28);
            if (nextMove === '04_Fire_Breath') this.audio.playFireBreath();
            else if (nextMove === '03_Roar_Fury') this.audio.playDragonRoar();
            else this.audio.playPowerUp();
          }
        } else {
          // Telegraph ring around summit during active attack windup
          const telegraphOn = clipU > 0.15 && clipU < 0.45;
          this.ryuTelegraphRing.position.set(this.ryuHoverAnchor.x, this.ryuHoverAnchor.y - 0.1, this.ryuHoverAnchor.z + 2.2);
          (this.ryuTelegraphRing.material as THREE.MeshBasicMaterial).opacity = telegraphOn ? 0.55 + 0.25 * Math.sin(elapsed * 20) : 0;

          if (!this.ryuDamageDealtThisAttack && clipU > 0.46) {
            this.ryuDamageDealtThisAttack = true;
            const dBoss = playerPos.distanceTo(this.ryuHoverAnchor);
            if (dBoss < 6.4) {
              const dmg = this.progression.damagePlayer(20, playerGuarding);
              if (playerGuarding) this.audio.playGuardClang();
              this.onPlayerDamaged?.(dmg, playerGuarding ? 0.12 : 0.38);
            }
          }
        }
      } else if (this.ryuPhase === 'ascending') {
        this.ryuAscendTime += dt;
        this.ryuRoot.position.y += dt * 4.8;
        this.ryuRoot.rotation.y += dt * 2.4;
        const fadeScale = Math.max(0.05, 1.0 - this.ryuAscendTime / 4.2);
        this.ryuRoot.scale.setScalar(fadeScale);
        if (this.ryuAscendTime >= 4.2) {
          this.ryuPhase = 'gone';
          this.ryuRoot.visible = false;
          if (this.ryuVFX) this.ryuVFX.group.visible = false;
        }
      }

      // Compute Ryu VFX & Scale Shader state
      let powerLevel = 0.22;
      let fireIntensity = 0.0;
      let ultimateIntensity = 0.0;
      let eyeIntensity = 0.45;
      let blueEnergy = 0.15;

      if (this.ryuCurrentClip === '02_Aerial_Swirl') {
        powerLevel = 0.65;
        blueEnergy = 0.65;
        eyeIntensity = 0.85;
      } else if (this.ryuCurrentClip === '03_Roar_Fury') {
        const envR = clipU > 0.24 && clipU < 0.85 ? Math.sin(((clipU - 0.24) / 0.61) * Math.PI) : 0;
        powerLevel = 0.25 + envR * 0.65;
        eyeIntensity = 0.5 + envR * 0.9;
      } else if (this.ryuCurrentClip === '04_Fire_Breath') {
        const envF = clipU > 0.28 && clipU < 0.88 ? Math.sin(((clipU - 0.28) / 0.60) * Math.PI) : 0;
        fireIntensity = envF;
        powerLevel = 0.25 + envF * 0.55;
        eyeIntensity = 0.5 + envF * 0.85;
      } else if (this.ryuCurrentClip === '06_PowerUp_Transform') {
        const envP = Math.min(1.0, clipU / 0.5);
        powerLevel = 0.4 + envP * 0.6;
        blueEnergy = 0.4 + envP * 0.6;
        eyeIntensity = 0.7 + envP * 0.8;
      } else if (this.ryuCurrentClip === '07_Ultimate_Cataclysm') {
        powerLevel = 1.0;
        blueEnergy = 1.0;
        eyeIntensity = 1.2;
        if (clipU > 0.52 && clipU < 0.94) {
          ultimateIntensity = Math.sin(((clipU - 0.52) / 0.42) * Math.PI);
          fireIntensity = ultimateIntensity * 0.85;
        }
      }

      if (this.ryuShockwaveActive) {
        this.ryuShockwaveProgress += dt * 0.9;
        if (this.ryuShockwaveProgress >= 1.0) {
          this.ryuShockwaveActive = false;
          this.ryuShockwaveProgress = 0;
        }
      }

      if (this.ryuMat && this.ryuMat.userData.bossUniforms) {
        const u = this.ryuMat.userData.bossUniforms;
        u.uTime.value = elapsed;
        u.uPowerGlow.value = THREE.MathUtils.lerp(u.uPowerGlow.value, powerLevel, 0.12);
        u.uBlueEnergy.value = THREE.MathUtils.lerp(u.uBlueEnergy.value, blueEnergy, 0.12);
      }

      this.ryuVFX?.update(dt, elapsed, {
        powerLevel,
        fireIntensity,
        ultimateIntensity,
        shockwaveProgress: this.ryuShockwaveProgress,
        eyeIntensity,
      });
    }
  }
}

function isLoopClip(name: string): boolean {
  return name.startsWith('01_') || name.startsWith('02_');
}

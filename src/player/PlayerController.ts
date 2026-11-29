import * as THREE from 'three';
import type { BoxCollider } from '../core/Types.ts';
import { AnimationController } from './AnimationController.ts';

export class PlayerController {
  root = new THREE.Group();
  position = new THREE.Vector3(0, 0, 0);
  velocityY = 0;
  facingYaw = Math.PI; // facing -Z initially
  grounded = true;
  guarding = false;
  frozen = false;

  private keys = new Set<string>();
  private anim: AnimationController;
  private comboStep = 1;
  private attackCooldown = 0;
  private magicCooldown = 0;
  private dashTimer = 0;
  private dashCooldown = 0;
  private footstepTimer = 0;
  private blessingRing: THREE.Mesh;

  onAttack?: (combo: number) => void;
  onMagic?: () => void;
  onUseElixir?: () => void;
  onDash?: () => void;
  onFootstep?: () => void;
  onInteract?: () => void;

  constructor(model: THREE.Object3D, clips: THREE.AnimationClip[]) {
    this.root.add(model);
    this.anim = new AnimationController(model, clips);

    // Subtle Dragon's Blessing aura ring at feet (unlocked after Ryu's blessing)
    this.blessingRing = new THREE.Mesh(
      new THREE.RingGeometry(0.45, 0.58, 32),
      new THREE.MeshBasicMaterial({
        color: 0xffb830,
        transparent: true,
        opacity: 0.75,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    this.blessingRing.rotation.x = -Math.PI / 2;
    this.blessingRing.position.y = 0.05;
    this.blessingRing.visible = false;
    this.root.add(this.blessingRing);

    window.addEventListener('keydown', (e) => {
      const k = e.key.toLowerCase();
      this.keys.add(k);
      if (this.frozen) return;
      if (k === 'e') this.onInteract?.();
      if (k === 'j') this.triggerAttack();
      if (k === 'k') this.triggerMagic();
      if (k === 'h') this.onUseElixir?.();
      if (k === 'c' && this.dashCooldown <= 0 && this.grounded) {
        this.dashTimer = 0.22;
        this.dashCooldown = 0.85;
        this.onDash?.();
      }
      if (e.code === 'Space' && this.grounded) {
        this.velocityY = 6.6;
        this.grounded = false;
        this.anim.play('Jump', 0.08, true);
      }
    });

    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.key.toLowerCase());
    });
  }

  setBlessed(blessed: boolean): void {
    this.blessingRing.visible = blessed;
  }

  setPosition(x: number, y: number, z: number, yaw = Math.PI): void {
    this.position.set(x, y, z);
    this.facingYaw = yaw;
    this.velocityY = 0;
    this.grounded = true;
    this.root.position.copy(this.position);
    this.root.rotation.y = this.facingYaw;
  }

  triggerAttack(): void {
    if (this.frozen || this.attackCooldown > 0 || !this.grounded) return;
    this.attackCooldown = 0.44;
    const clip = this.comboStep === 1 ? 'Attack_Slash1' : 'Attack_Slash2';
    this.anim.play(clip, 0.08, true);
    this.onAttack?.(this.comboStep);
    this.comboStep = this.comboStep === 1 ? 2 : 1;
  }

  triggerMagic(): void {
    if (this.frozen || this.magicCooldown > 0 || !this.grounded) return;
    this.magicCooldown = 1.0;
    this.anim.play('Magic_Cast', 0.10, true);
    this.onMagic?.();
  }

  playHit(): void {
    if (!this.guarding) {
      this.anim.play('Hit_Recoil', 0.06, true);
    }
  }

  isInvulnerable(): boolean {
    return this.dashTimer > 0;
  }

  update(
    dt: number,
    cameraYaw: number,
    colliders: BoxCollider[],
    bounds: { minX: number; maxX: number; minZ: number; maxZ: number },
    getGroundY: (x: number, z: number) => number
  ): void {
    this.attackCooldown = Math.max(0, this.attackCooldown - dt);
    this.magicCooldown = Math.max(0, this.magicCooldown - dt);
    this.dashTimer = Math.max(0, this.dashTimer - dt);
    this.dashCooldown = Math.max(0, this.dashCooldown - dt);
    this.anim.update(dt);

    if (this.blessingRing.visible) {
      this.blessingRing.rotation.z += dt * 1.8;
    }

    if (this.frozen) {
      this.guarding = false;
      this.anim.play('Idle', 0.18);
      this.root.position.copy(this.position);
      return;
    }

    this.guarding = this.keys.has('l');

    let moveX = 0;
    let moveZ = 0;
    if (this.keys.has('w') || this.keys.has('arrowup')) moveZ -= 1;
    if (this.keys.has('s') || this.keys.has('arrowdown')) moveZ += 1;
    if (this.keys.has('a') || this.keys.has('arrowleft')) moveX -= 1;
    if (this.keys.has('d') || this.keys.has('arrowright')) moveX += 1;

    const moving = moveX !== 0 || moveZ !== 0;
    const sprinting = this.keys.has('shift') && !this.guarding;
    const speed = this.dashTimer > 0 ? 12.5 : this.guarding ? 1.8 : sprinting ? 6.6 : 4.0;

    if (moving && !this.anim.isBusy()) {
      const len = Math.hypot(moveX, moveZ);
      moveX /= len;
      moveZ /= len;

      const sinY = Math.sin(cameraYaw);
      const cosY = Math.cos(cameraYaw);
      const worldX = moveX * cosY + moveZ * sinY;
      const worldZ = -moveX * sinY + moveZ * cosY;

      const targetYaw = Math.atan2(worldX, worldZ);
      let diff = targetYaw - this.facingYaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.facingYaw += diff * Math.min(1, dt * 12);

      const nextX = THREE.MathUtils.clamp(this.position.x + worldX * speed * dt, bounds.minX, bounds.maxX);
      const nextZ = THREE.MathUtils.clamp(this.position.z + worldZ * speed * dt, bounds.minZ, bounds.maxZ);

      // Slide-friendly axis-separated collision
      if (!this.collides(nextX, this.position.z, colliders)) this.position.x = nextX;
      if (!this.collides(this.position.x, nextZ, colliders)) this.position.z = nextZ;

      if (this.grounded) {
        this.anim.play(this.guarding ? 'Guard_Block' : sprinting ? 'Run' : 'Walk', 0.12);
        this.footstepTimer -= dt;
        if (this.footstepTimer <= 0) {
          this.footstepTimer = sprinting ? 0.28 : 0.44;
          this.onFootstep?.();
        }
      }
    } else if (!this.anim.isBusy() && this.grounded) {
      this.anim.play(this.guarding ? 'Guard_Block' : 'Idle', 0.16);
    }

    // Gravity & terrain height
    const groundY = getGroundY(this.position.x, this.position.z);
    if (!this.grounded || this.position.y > groundY + 0.02) {
      this.velocityY -= 18.0 * dt;
      this.position.y += this.velocityY * dt;
      if (this.position.y <= groundY) {
        this.position.y = groundY;
        this.velocityY = 0;
        this.grounded = true;
      }
    } else {
      this.position.y = groundY;
    }

    this.root.position.copy(this.position);
    this.root.rotation.y = this.facingYaw;
  }

  private collides(x: number, z: number, colliders: BoxCollider[]): boolean {
    const r = 0.42;
    for (const c of colliders) {
      if (x + r > c.minX && x - r < c.maxX && z + r > c.minZ && z - r < c.maxZ) {
        return true;
      }
    }
    return false;
  }
}

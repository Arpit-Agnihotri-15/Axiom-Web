import * as THREE from 'three';

export class CameraController {
  yaw = 0;
  pitch = 0.28;
  distance = 4.6;
  private currentPos = new THREE.Vector3(0, 3, 5);
  private currentTarget = new THREE.Vector3(0, 1.3, 0);
  private shakeAmount = 0;
  private dragging = false;
  private lastX = 0;
  private lastY = 0;
  private locked = false;

  // Cinematic override (used during dialogue / Ryu riddles / boss power-up)
  private cinematicTarget: THREE.Vector3 | null = null;
  private cinematicPos: THREE.Vector3 | null = null;

  constructor(private camera: THREE.PerspectiveCamera, private domElement: HTMLElement) {
    domElement.addEventListener('mousedown', (e) => {
      if (e.button === 0 || e.button === 2) {
        this.dragging = true;
        this.lastX = e.clientX;
        this.lastY = e.clientY;
      }
    });
    window.addEventListener('mouseup', () => {
      this.dragging = false;
    });
    window.addEventListener('mousemove', (e) => {
      if (this.locked) return;
      if (document.pointerLockElement === this.domElement) {
        this.yaw -= e.movementX * 0.0028;
        this.pitch = THREE.MathUtils.clamp(this.pitch + e.movementY * 0.0024, -0.15, 1.05);
      } else if (this.dragging) {
        const dx = e.clientX - this.lastX;
        const dy = e.clientY - this.lastY;
        this.lastX = e.clientX;
        this.lastY = e.clientY;
        this.yaw -= dx * 0.0055;
        this.pitch = THREE.MathUtils.clamp(this.pitch + dy * 0.0045, -0.15, 1.05);
      }
    });
    domElement.addEventListener(
      'wheel',
      (e) => {
        if (this.locked) return;
        this.distance = THREE.MathUtils.clamp(this.distance + e.deltaY * 0.003, 2.4, 8.5);
      },
      { passive: true }
    );
    domElement.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  setLocked(l: boolean): void {
    this.locked = l;
  }

  addShake(amount: number): void {
    this.shakeAmount = Math.max(this.shakeAmount, amount);
  }

  setCinematic(pos: THREE.Vector3 | null, target: THREE.Vector3 | null): void {
    this.cinematicPos = pos;
    this.cinematicTarget = target;
  }

  snapBehind(playerPos: THREE.Vector3, playerYaw: number): void {
    this.yaw = playerYaw;
    this.pitch = 0.28;
    const offX = Math.sin(this.yaw) * Math.cos(this.pitch) * this.distance;
    const offZ = Math.cos(this.yaw) * Math.cos(this.pitch) * this.distance;
    const offY = Math.sin(this.pitch) * this.distance + 1.35;
    this.currentTarget.set(playerPos.x, playerPos.y + 1.25, playerPos.z);
    this.currentPos.set(playerPos.x + offX, playerPos.y + offY, playerPos.z + offZ);
    this.camera.position.copy(this.currentPos);
    this.camera.lookAt(this.currentTarget);
  }

  update(
    dt: number,
    playerPos: THREE.Vector3,
    getGroundY: (x: number, z: number) => number,
    bounds?: { minX: number; maxX: number; minZ: number; maxZ: number }
  ): void {
    this.shakeAmount = Math.max(0, this.shakeAmount - dt * 1.9);

    const desiredTarget = new THREE.Vector3();
    const desiredPos = new THREE.Vector3();

    if (this.cinematicPos && this.cinematicTarget) {
      desiredPos.copy(this.cinematicPos);
      desiredTarget.copy(this.cinematicTarget);
    } else {
      desiredTarget.set(playerPos.x, playerPos.y + 1.28, playerPos.z);
      const horiz = Math.cos(this.pitch) * this.distance;
      desiredPos.set(
        playerPos.x + Math.sin(this.yaw) * horiz,
        playerPos.y + 1.35 + Math.sin(this.pitch) * this.distance,
        playerPos.z + Math.cos(this.yaw) * horiz
      );
      if (bounds) {
        desiredPos.x = THREE.MathUtils.clamp(desiredPos.x, bounds.minX + 0.35, bounds.maxX - 0.35);
        desiredPos.z = THREE.MathUtils.clamp(desiredPos.z, bounds.minZ + 0.35, bounds.maxZ - 0.35);
      }
      const minCamY = getGroundY(desiredPos.x, desiredPos.z) + 0.55;
      if (desiredPos.y < minCamY) desiredPos.y = minCamY;
    }

    const alpha = 1 - Math.exp(-dt * 8.5);
    this.currentTarget.lerp(desiredTarget, alpha);
    this.currentPos.lerp(desiredPos, alpha);

    this.camera.position.copy(this.currentPos);
    if (this.shakeAmount > 0.001) {
      this.camera.position.x += (Math.random() - 0.5) * this.shakeAmount;
      this.camera.position.y += (Math.random() - 0.5) * this.shakeAmount;
      this.camera.position.z += (Math.random() - 0.5) * this.shakeAmount;
    }
    this.camera.lookAt(this.currentTarget);
  }
}

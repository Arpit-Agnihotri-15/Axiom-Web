import * as THREE from 'three';
import type { BoxCollider, SceneId } from './Types.ts';
import { OrphanageWorld } from '../world/Orphanage.ts';
import { ShenlongPeakWorld } from '../world/ShenlongPeak.ts';
import { CombatSystem } from '../systems/CombatSystem.ts';
import { AudioManager } from '../audio/AudioManager.ts';

export class SceneManager {
  activeSceneId: SceneId = 'orphanage';
  private fadeOverlay = document.getElementById('scene-fade')!;
  private hemiLight: THREE.HemisphereLight;
  private sunLight: THREE.DirectionalLight;
  private rimLight: THREE.DirectionalLight;

  constructor(
    private scene: THREE.Scene,
    private orphanage: OrphanageWorld,
    private shenlong: ShenlongPeakWorld,
    private combat: CombatSystem,
    private audio: AudioManager
  ) {
    this.hemiLight = new THREE.HemisphereLight(0x8bb4ff, 0x3a2e28, 1.05);
    this.sunLight = new THREE.DirectionalLight(0xfff1d6, 2.2);
    this.sunLight.position.set(12, 24, 14);
    this.rimLight = new THREE.DirectionalLight(0x60a5fa, 0.9);
    this.rimLight.position.set(-14, 10, -16);
    scene.add(this.hemiLight, this.sunLight, this.rimLight);
  }

  async switchTo(
    id: SceneId,
    onSpawn: (pos: THREE.Vector3) => void,
    onChapterEnd: () => void,
    onBossCamera: (active: boolean) => void
  ): Promise<void> {
    this.fadeOverlay.classList.add('active');
    await new Promise((r) => setTimeout(r, 420));

    this.orphanage.clear();
    this.shenlong.clear();
    this.combat.clear();
    this.scene.remove(this.orphanage.group);
    this.scene.remove(this.shenlong.group);

    this.activeSceneId = id;
    let spawn = new THREE.Vector3();

    if (id === 'orphanage') {
      this.scene.background = new THREE.Color(0x1b2234);
      this.scene.fog = new THREE.FogExp2(0x1b2234, 0.022);
      this.hemiLight.color.setHex(0xffe5b8);
      this.hemiLight.groundColor.setHex(0x3a2c24);
      this.sunLight.color.setHex(0xffdfa8);
      this.sunLight.intensity = 2.0;
      this.audio.setAmbience('orphanage');
      this.scene.add(this.orphanage.group);
      spawn = this.orphanage.buildOrphanage(() => {
        this.switchTo('cathedral', onSpawn, onChapterEnd, onBossCamera);
      });
    } else if (id === 'cathedral') {
      this.scene.background = new THREE.Color(0x11101d);
      this.scene.fog = new THREE.FogExp2(0x11101d, 0.026);
      this.hemiLight.color.setHex(0xc4b5fd);
      this.hemiLight.groundColor.setHex(0x28181f);
      this.sunLight.color.setHex(0xfbbf24);
      this.sunLight.intensity = 1.9;
      this.audio.setAmbience('cathedral');
      this.scene.add(this.orphanage.group);
      spawn = this.orphanage.buildCathedral(() => {
        this.switchTo('shenlong', onSpawn, onChapterEnd, onBossCamera);
      });
    } else {
      this.scene.background = new THREE.Color(0x0b1020);
      this.scene.fog = new THREE.FogExp2(0x0b1020, 0.024);
      this.hemiLight.color.setHex(0x6488c4);
      this.hemiLight.groundColor.setHex(0x1b2320);
      this.sunLight.color.setHex(0xd8e8ff);
      this.sunLight.intensity = 2.2;
      this.rimLight.color.setHex(0xff5a2a);
      this.rimLight.intensity = 1.25;
      this.audio.setAmbience('shenlong');
      this.scene.add(this.shenlong.group);
      spawn = await this.shenlong.build(onChapterEnd, onBossCamera);
    }

    onSpawn(spawn);
    await new Promise((r) => setTimeout(r, 120));
    this.fadeOverlay.classList.remove('active');
  }

  getActiveColliders(): BoxCollider[] {
    return this.activeSceneId === 'shenlong' ? this.shenlong.colliders : this.orphanage.colliders;
  }

  getActiveBounds(): { minX: number; maxX: number; minZ: number; maxZ: number } {
    return this.activeSceneId === 'shenlong' ? this.shenlong.bounds : this.orphanage.bounds;
  }

  getGroundY(x: number, z: number): number {
    return this.activeSceneId === 'shenlong' ? this.shenlong.getGroundY(x, z) : 0;
  }

  update(dt: number, elapsed: number): void {
    if (this.activeSceneId === 'shenlong') {
      this.shenlong.update(dt, elapsed);
    } else {
      this.orphanage.update(dt, elapsed);
    }
  }
}

import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';

export class AssetManager {
  private loader: GLTFLoader;
  private cache = new Map<string, GLTF>();

  constructor() {
    this.loader = new GLTFLoader();
    const draco = new DRACOLoader();
    draco.setDecoderPath('./draco/');
    this.loader.setDRACOLoader(draco);
  }

  async loadGLTF(url: string, onProgress?: (pct: number) => void): Promise<GLTF> {
    const cached = this.cache.get(url);
    if (cached) return cached;

    return new Promise((resolve, reject) => {
      this.loader.load(
        url,
        (gltf) => {
          this.cache.set(url, gltf);
          resolve(gltf);
        },
        (xhr) => {
          if (onProgress && xhr.total > 0) {
            onProgress(Math.round((xhr.loaded / xhr.total) * 100));
          }
        },
        (err) => reject(err)
      );
    });
  }

  cloneScene(gltf: GLTF): THREE.Object3D {
    return SkeletonUtils.clone(gltf.scene);
  }

  async preloadCore(onStatus?: (msg: string, pct: number) => void): Promise<void> {
    const assets: Array<{ url: string; label: string }> = [
      { url: './assets/characters/protagonist.glb', label: 'Loading Max (Protagonist)...' },
      { url: './assets/characters/npc_character.glb', label: 'Loading Orphanage & Village NPCs...' },
    ];

    for (let i = 0; i < assets.length; i++) {
      const a = assets[i];
      onStatus?.(a.label, Math.round((i / assets.length) * 100));
      await this.loadGLTF(a.url, (p) => {
        const overall = Math.round(((i + p / 100) / assets.length) * 100);
        onStatus?.(a.label, overall);
      });
    }
    onStatus?.('Entering Axiom...', 100);

    // Warm up Shenlong Peak assets asynchronously in background
    void this.loadGLTF('./assets/characters/monster_stalker.glb');
    void this.loadGLTF('./assets/characters/demon_oni.glb');
    void this.loadGLTF('./assets/characters/ryu_dragon.glb');
  }
}

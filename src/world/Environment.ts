import * as THREE from 'three';
import type { GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';

export interface NPCVisualConfig {
  robeColor: number;
  trimColor: number;
  hairColor: number;
  scale?: number;
}

export interface SpawnedNPC {
  root: THREE.Object3D;
  mixer: THREE.AnimationMixer;
  marker: THREE.Mesh;
  talkAction?: THREE.AnimationAction;
  idleAction?: THREE.AnimationAction;
}

export function spawnStyledNPC(
  parent: THREE.Object3D,
  npcGltf: GLTF,
  pos: THREE.Vector3,
  rotY: number,
  cfg: NPCVisualConfig
): SpawnedNPC {
  const root = SkeletonUtils.clone(npcGltf.scene);
  root.position.copy(pos);
  root.rotation.y = rotY;
  root.scale.setScalar(cfg.scale ?? 1.0);

  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    const cloned = mats.map((m) => {
      const std = m.clone() as THREE.MeshStandardMaterial;
      if (std.name.includes('Robe')) std.color.setHex(cfg.robeColor);
      else if (std.name.includes('Trim')) std.color.setHex(cfg.trimColor);
      else if (std.name.includes('Hair')) std.color.setHex(cfg.hairColor);
      return std;
    });
    mesh.material = Array.isArray(mesh.material) ? cloned : cloned[0];
  });

  // Floating quest/interaction diamond above NPC
  const marker = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.14, 0),
    new THREE.MeshBasicMaterial({ color: 0xfbbf24, transparent: true, opacity: 0.9 })
  );
  marker.position.set(0, 2.25, 0);
  root.add(marker);

  parent.add(root);

  const mixer = new THREE.AnimationMixer(root);
  const idleClip = npcGltf.animations.find((c) => c.name === 'Idle');
  const talkClip = npcGltf.animations.find((c) => c.name === 'Talk');
  const idleAction = idleClip ? mixer.clipAction(idleClip) : undefined;
  const talkAction = talkClip ? mixer.clipAction(talkClip) : undefined;
  idleAction?.play();

  return { root, mixer, marker, idleAction, talkAction };
}

export function createLantern(pos: THREE.Vector3, glowHex = 0xffaa44): THREE.Group {
  const g = new THREE.Group();
  g.position.copy(pos);
  const post = new THREE.Mesh(
    new THREE.CylinderGeometry(0.11, 0.16, 1.35, 8),
    new THREE.MeshStandardMaterial({ color: 0x3b3d46, roughness: 0.85 })
  );
  post.position.y = 0.675;
  g.add(post);

  const box = new THREE.Mesh(
    new THREE.BoxGeometry(0.32, 0.36, 0.32),
    new THREE.MeshStandardMaterial({
      color: glowHex,
      emissive: glowHex,
      emissiveIntensity: 1.6,
      roughness: 0.3,
    })
  );
  box.position.y = 1.48;
  g.add(box);

  const cap = new THREE.Mesh(
    new THREE.ConeGeometry(0.34, 0.24, 4),
    new THREE.MeshStandardMaterial({ color: 0x2a2b32, roughness: 0.8 })
  );
  cap.position.y = 1.76;
  cap.rotation.y = Math.PI / 4;
  g.add(cap);
  return g;
}

export function createToriiGate(pos: THREE.Vector3, scale = 1.0): THREE.Group {
  const g = new THREE.Group();
  g.position.copy(pos);
  g.scale.setScalar(scale);
  const red = new THREE.MeshStandardMaterial({ color: 0x8f1d1d, roughness: 0.65 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x1a191f, roughness: 0.7 });

  for (const sx of [-1.7, 1.7]) {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 4.2, 12), red);
    col.position.set(sx, 2.1, 0);
    g.add(col);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.28, 0.45, 12), dark);
    base.position.set(sx, 0.22, 0);
    g.add(base);
  }
  const topBeam = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.32, 0.45), dark);
  topBeam.position.y = 4.15;
  g.add(topBeam);
  const midBeam = new THREE.Mesh(new THREE.BoxGeometry(4.0, 0.22, 0.26), red);
  midBeam.position.y = 3.45;
  g.add(midBeam);
  return g;
}

export function createPineTree(pos: THREE.Vector3, scale = 1.0): THREE.Group {
  const g = new THREE.Group();
  g.position.copy(pos);
  g.scale.setScalar(scale);
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.16, 0.24, 1.8, 8),
    new THREE.MeshStandardMaterial({ color: 0x3b281c, roughness: 0.9 })
  );
  trunk.position.y = 0.9;
  g.add(trunk);

  const foliageMat = new THREE.MeshStandardMaterial({ color: 0x16382b, roughness: 0.85 });
  for (let i = 0; i < 3; i++) {
    const cone = new THREE.Mesh(new THREE.ConeGeometry(1.25 - i * 0.26, 1.45, 8), foliageMat);
    cone.position.y = 1.8 + i * 0.95;
    g.add(cone);
  }
  return g;
}

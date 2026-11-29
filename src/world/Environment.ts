import * as THREE from 'three';
import type { GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';

let _cachedCircleTex: THREE.CanvasTexture | null = null;
export function getSoftParticleTexture(): THREE.CanvasTexture {
  if (_cachedCircleTex) return _cachedCircleTex;
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(32, 32, 1, 32, 32, 31);
  g.addColorStop(0.0, 'rgba(255,255,255,1)');
  g.addColorStop(0.45, 'rgba(255,255,255,0.65)');
  g.addColorStop(1.0, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  _cachedCircleTex = new THREE.CanvasTexture(c);
  _cachedCircleTex.needsUpdate = true;
  return _cachedCircleTex;
}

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

export function createSakuraTree(pos: THREE.Vector3, scale = 1.0): THREE.Group {
  const g = new THREE.Group();
  g.position.copy(pos);
  g.scale.setScalar(scale);

  const barkMat = new THREE.MeshStandardMaterial({ color: 0x3b2621, roughness: 0.9 });
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.28, 2.2, 8), barkMat);
  trunk.position.y = 1.1;
  trunk.rotation.z = 0.08;
  g.add(trunk);

  const blossomMat = new THREE.MeshStandardMaterial({
    color: 0xf472b6,
    emissive: 0x831843,
    emissiveIntensity: 0.25,
    roughness: 0.78,
  });
  const clusters: Array<[number, number, number, number]> = [
    [0, 2.7, 0, 1.15],
    [-0.85, 2.35, 0.45, 0.85],
    [0.85, 2.45, -0.35, 0.88],
    [0.2, 3.15, 0.55, 0.76],
    [-0.35, 2.9, -0.65, 0.74],
  ];
  for (const [cx, cy, cz, r] of clusters) {
    const c = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), blossomMat);
    c.position.set(cx, cy, cz);
    c.scale.y = 0.72;
    g.add(c);
  }
  return g;
}

export function createBambooCluster(pos: THREE.Vector3, scale = 1.0): THREE.Group {
  const g = new THREE.Group();
  g.position.copy(pos);
  g.scale.setScalar(scale);

  const stalkMat = new THREE.MeshStandardMaterial({ color: 0x2f7d47, roughness: 0.65 });
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x3fa35b, roughness: 0.8 });
  const offsets: Array<[number, number, number, number]> = [
    [0, 0, 3.8, 0.05],
    [0.24, 0.16, 3.2, -0.06],
    [-0.22, 0.18, 3.5, 0.08],
    [0.14, -0.24, 2.9, -0.04],
  ];
  for (const [ox, oz, h, tilt] of offsets) {
    const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.08, h, 7), stalkMat);
    stalk.position.set(ox, h / 2, oz);
    stalk.rotation.z = tilt;
    g.add(stalk);

    const tuft = new THREE.Mesh(new THREE.ConeGeometry(0.45, 0.9, 6), leafMat);
    tuft.position.set(ox - tilt * 0.8, h - 0.1, oz);
    g.add(tuft);
  }
  return g;
}

export function createBoulder(pos: THREE.Vector3, scale = 1.0): THREE.Mesh {
  const rock = new THREE.Mesh(
    new THREE.DodecahedronGeometry(0.75 * scale, 0),
    new THREE.MeshStandardMaterial({ color: 0x363b45, roughness: 0.92 })
  );
  rock.position.set(pos.x, pos.y + 0.35 * scale, pos.z);
  rock.rotation.set(Math.random(), Math.random(), Math.random());
  rock.scale.set(1.2, 0.78, 1.0);
  return rock;
}

export function createMarketStall(
  pos: THREE.Vector3,
  rotY: number,
  awningHex: number,
  kind: 'forge' | 'alchemy' | 'relic'
): THREE.Group {
  const g = new THREE.Group();
  g.position.copy(pos);
  g.rotation.y = rotY;

  const woodMat = new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.85 });
  const roofMat = new THREE.MeshStandardMaterial({ color: awningHex, roughness: 0.72 });

  // Counter & Crates
  const counter = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.95, 1.1), woodMat);
  counter.position.set(0, 0.475, 0);
  g.add(counter);

  // 4 Timber Posts
  for (const px of [-1.25, 1.25]) {
    for (const pz of [-0.5, 0.5]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 2.55, 8), woodMat);
      post.position.set(px, 1.275, pz);
      g.add(post);
    }
  }

  // Slanted Market Awning
  const awning = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.14, 1.85), roofMat);
  awning.position.set(0, 2.52, 0.1);
  awning.rotation.x = 0.22;
  g.add(awning);

  // Hanging Paper Lantern
  const lantern = new THREE.Mesh(
    new THREE.SphereGeometry(0.18, 10, 8),
    new THREE.MeshStandardMaterial({ color: 0xffb347, emissive: 0xff8c1a, emissiveIntensity: 1.9 })
  );
  lantern.position.set(0.95, 2.1, 0.75);
  g.add(lantern);

  // Goods on Counter
  if (kind === 'forge') {
    for (const bx of [-0.6, 0.0, 0.6]) {
      const blade = new THREE.Mesh(
        new THREE.BoxGeometry(0.08, 0.04, 0.78),
        new THREE.MeshStandardMaterial({ color: 0xd1d5db, metalness: 0.9, roughness: 0.2 })
      );
      blade.position.set(bx, 0.98, 0.05);
      blade.rotation.y = 0.2;
      g.add(blade);
    }
  } else if (kind === 'alchemy') {
    const potColors = [0xef4444, 0x38bdf8, 0x4ade80];
    potColors.forEach((c, idx) => {
      const bottle = new THREE.Mesh(
        new THREE.CylinderGeometry(0.09, 0.12, 0.28, 10),
        new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 1.2, roughness: 0.2 })
      );
      bottle.position.set(-0.6 + idx * 0.55, 1.09, 0.1);
      g.add(bottle);
    });
  } else {
    const orb = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.22, 0),
      new THREE.MeshStandardMaterial({ color: 0xa855f7, emissive: 0x9333ea, emissiveIntensity: 1.8 })
    );
    orb.position.set(0, 1.18, 0.1);
    g.add(orb);
  }

  return g;
}

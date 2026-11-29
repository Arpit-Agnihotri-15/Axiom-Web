import * as THREE from 'three';
import type { GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import type { BoxCollider, DeityId, Interactable } from '../core/Types.ts';
import { InteractionManager } from '../systems/InteractionManager.ts';
import { DialogueSystem } from '../systems/DialogueSystem.ts';
import { MissionManager } from '../systems/MissionManager.ts';
import { ProgressionSystem } from '../systems/ProgressionSystem.ts';
import { AudioManager } from '../audio/AudioManager.ts';
import {
  getScene1TheresaScript,
  getScene2WallyScript,
  getScene3BreakfastScript,
  getScene4DepartureScript,
  getScene5CeremonyScript,
} from '../systems/NarrativeScripts.ts';
import { getSoftParticleTexture, spawnStyledNPC, type SpawnedNPC } from './Environment.ts';

export class OrphanageWorld {
  group = new THREE.Group();
  colliders: BoxCollider[] = [];
  bounds = { minX: -9.5, maxX: 9.5, minZ: -15.0, maxZ: 11.0 };
  private npcs: SpawnedNPC[] = [];
  private steamPoints: THREE.Points | null = null;
  private altarRings: THREE.Mesh[] = [];
  private stage: 'theresa' | 'wally' | 'breakfast' | 'gate' | 'ceremony' = 'theresa';

  constructor(
    private npcGltf: GLTF,
    private interactions: InteractionManager,
    private dialogue: DialogueSystem,
    private missions: MissionManager,
    private progression: ProgressionSystem,
    private audio: AudioManager
  ) {}

  getGroundY = (_x: number, _z: number): number => 0;

  buildOrphanage(onGoToCathedral: () => void): THREE.Vector3 {
    this.clear();
    this.bounds = { minX: -9.5, maxX: 9.5, minZ: -14.8, maxZ: 10.8 };
    this.stage = 'theresa';

    // Warm morning floor & stone tiles
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(22, 28),
      new THREE.MeshStandardMaterial({ color: 0x3b3532, roughness: 0.88 })
    );
    floor.rotation.x = -Math.PI / 2;
    this.group.add(floor);

    // Carpet runner down main hall
    const carpet = new THREE.Mesh(
      new THREE.PlaneGeometry(2.6, 20),
      new THREE.MeshStandardMaterial({ color: 0x6b2028, roughness: 0.9 })
    );
    carpet.rotation.x = -Math.PI / 2;
    carpet.position.set(0, 0.01, -2);
    this.group.add(carpet);

    // Perimeter stone walls + stained-glass arched windows
    const wallMat = new THREE.MeshStandardMaterial({ color: 0x524c47, roughness: 0.9 });
    this.addWall(0, -15.4, 21, 5.2, 0.8, wallMat, false); // North (with gate opening visual)
    this.addWall(0, 13.8, 21, 5.2, 0.8, wallMat, true);
    this.addWall(-10.2, -1, 0.8, 5.2, 30, wallMat, true);
    this.addWall(10.2, -1, 0.8, 5.2, 30, wallMat, true);

    // Stained-glass morning light windows & sunbeams on west wall
    for (const wz of [6, 0, -6]) {
      const col = wz === 0 ? 0xfbbf24 : 0x60a5fa;
      const glass = new THREE.Mesh(
        new THREE.PlaneGeometry(1.8, 3.2),
        new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.82 })
      );
      glass.position.set(-9.75, 2.7, wz);
      glass.rotation.y = Math.PI / 2;
      this.group.add(glass);

      const shaft = new THREE.Mesh(
        new THREE.CylinderGeometry(0.4, 1.6, 5.8, 12, 1, true),
        new THREE.MeshBasicMaterial({
          color: col,
          transparent: true,
          opacity: 0.036,
          blending: THREE.AdditiveBlending,
          side: THREE.DoubleSide,
          depthWrite: false,
        })
      );
      shaft.position.set(-7.6, 1.45, wz);
      shaft.rotation.z = -Math.PI * 0.26;
      this.group.add(shaft);
    }

    // Warm hearth glow in common area
    const hearth = new THREE.PointLight(0xff7b29, 2.2, 9);
    hearth.position.set(-8.6, 1.1, -2.5);
    this.group.add(hearth);

    // Max's bed & desk at spawn (south-west corner)
    this.addPropBox(-7.4, 8.8, 2.2, 0.7, 1.3, 0x4b3324);
    this.addPropBox(-7.8, 6.2, 1.2, 0.9, 1.8, 0x5d3d28);

    // Common area benches
    this.addPropBox(-4.8, -1.5, 2.4, 0.55, 0.7, 0x593a24);
    this.addPropBox(-4.8, -4.2, 2.4, 0.55, 0.7, 0x593a24);

    // Mess Hall Tables & Steaming Porridge Cauldrons (East wing)
    this.addPropBox(6.0, -2.5, 1.8, 0.85, 5.5, 0x624029);
    const cauldronMat = new THREE.MeshStandardMaterial({ color: 0x1e2028, roughness: 0.45, metalness: 0.7 });
    for (const cz of [-6.8, -8.3]) {
      const cauldron = new THREE.Mesh(new THREE.SphereGeometry(0.55, 14, 10), cauldronMat);
      cauldron.position.set(7.4, 0.45, cz);
      this.group.add(cauldron);
      this.colliders.push({ minX: 6.7, maxX: 8.1, minZ: cz - 0.7, maxZ: cz + 0.7 });
    }

    // Rising porridge steam particles
    const sCount = 50;
    const sPos = new Float32Array(sCount * 3);
    for (let i = 0; i < sCount; i++) {
      sPos[i * 3] = 7.4 + (Math.random() - 0.5) * 0.6;
      sPos[i * 3 + 1] = 0.8 + Math.random() * 1.8;
      sPos[i * 3 + 2] = (i % 2 === 0 ? -6.8 : -8.3) + (Math.random() - 0.5) * 0.6;
    }
    const sGeo = new THREE.BufferGeometry();
    sGeo.setAttribute('position', new THREE.BufferAttribute(sPos, 3));
    this.steamPoints = new THREE.Points(
      sGeo,
      new THREE.PointsMaterial({
        color: 0xe2e8f0,
        size: 0.34,
        map: getSoftParticleTexture(),
        transparent: true,
        opacity: 0.45,
        depthWrite: false,
      })
    );
    this.group.add(this.steamPoints);

    // Departure Archway (North end)
    const archMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0ea5e9, emissiveIntensity: 1.4 });
    const gatePortal = new THREE.Mesh(new THREE.TorusGeometry(1.6, 0.16, 10, 28, Math.PI), archMat);
    gatePortal.position.set(0, 1.6, -14.7);
    this.group.add(gatePortal);

    // Spawn NPCs
    const theresa = spawnStyledNPC(this.group, this.npcGltf, new THREE.Vector3(1.5, 0, 5.0), -0.4, {
      robeColor: 0x1e293b,
      trimColor: 0xf8fafc,
      hairColor: 0x3b2618,
    });
    const wally = spawnStyledNPC(this.group, this.npcGltf, new THREE.Vector3(-1.8, 0, -1.5), 0.35, {
      robeColor: 0xb45309,
      trimColor: 0xfef08a,
      hairColor: 0xd97706,
      scale: 0.94,
    });
    const chef = spawnStyledNPC(this.group, this.npcGltf, new THREE.Vector3(6.2, 0, -6.5), -1.2, {
      robeColor: 0x065f46,
      trimColor: 0xfef3c7,
      hairColor: 0x475569,
    });
    const gateWally = spawnStyledNPC(this.group, this.npcGltf, new THREE.Vector3(0.0, 0, -13.2), 0.0, {
      robeColor: 0xb45309,
      trimColor: 0xfef08a,
      hairColor: 0xd97706,
      scale: 0.94,
    });
    gateWally.root.visible = false;
    this.npcs.push(theresa, wally, chef, gateWally);

    // Interactables sequentially unlocked
    const itTheresa: Interactable = {
      id: 'talk_theresa',
      label: 'Talk to Sister Theresa',
      position: new THREE.Vector3(1.5, 0, 5.0),
      radius: 2.6,
      enabled: true,
      onInteract: () => {
        theresa.talkAction?.reset().play();
        this.dialogue.start(
          getScene1TheresaScript(() => {
            theresa.idleAction?.reset().play();
            itTheresa.enabled = false;
            theresa.marker.visible = false;
            itWally.enabled = true;
            wally.marker.visible = true;
            this.stage = 'wally';
            this.missions.setMission(
              'orphanage_wally',
              'Find Wally in the Common Area',
              'Head north down the corridor to meet Wally in the common area.'
            );
          }),
          'theresa_1'
        );
      },
    };

    const itWally: Interactable = {
      id: 'talk_wally',
      label: 'Talk to Wally',
      position: new THREE.Vector3(-1.8, 0, -1.5),
      radius: 2.6,
      enabled: false,
      onInteract: () => {
        wally.talkAction?.reset().play();
        this.dialogue.start(
          getScene2WallyScript(() => {
            wally.idleAction?.reset().play();
            itWally.enabled = false;
            wally.marker.visible = false;
            itChef.enabled = true;
            chef.marker.visible = true;
            this.stage = 'breakfast';
            this.missions.setMission(
              'orphanage_breakfast',
              'Breakfast in the Mess Hall',
              'Head east to the Mess Hall and speak with the Head Chef Sister.'
            );
          }),
          'wally_1'
        );
      },
    };

    const itChef: Interactable = {
      id: 'talk_chef',
      label: 'Eat Breakfast & Speak with Head Chef Sister',
      position: new THREE.Vector3(6.2, 0, -6.5),
      radius: 2.8,
      enabled: false,
      onInteract: () => {
        chef.talkAction?.reset().play();
        this.dialogue.start(
          getScene3BreakfastScript(() => {
            chef.idleAction?.reset().play();
            itChef.enabled = false;
            chef.marker.visible = false;
            wally.root.visible = false;
            gateWally.root.visible = true;
            gateWally.marker.visible = true;
            itGate.enabled = true;
            this.stage = 'gate';
            this.audio.playMissionComplete();
            this.missions.setMission(
              'orphanage_gate',
              'Head to the Departure Gate',
              'Meet Wally at the north archway to depart for the Selection Ceremony at Axiom Church.'
            );
          }),
          'chef_1'
        );
      },
    };

    const itGate: Interactable = {
      id: 'departure_gate',
      label: 'Speak with Wally & Depart for Axiom Church',
      position: new THREE.Vector3(0.0, 0, -13.2),
      radius: 2.8,
      enabled: false,
      onInteract: () => {
        gateWally.talkAction?.reset().play();
        this.dialogue.start(
          getScene4DepartureScript(
            () => onGoToCathedral(),
            () => gateWally.idleAction?.reset().play()
          ),
          'gate_1'
        );
      },
    };

    wally.marker.visible = false;
    chef.marker.visible = false;
    gateWally.marker.visible = false;

    this.interactions.register(itTheresa);
    this.interactions.register(itWally);
    this.interactions.register(itChef);
    this.interactions.register(itGate);

    this.missions.setMission(
      'orphanage_theresa',
      'Waking Up at Axiom Orphanage',
      'Step out into the stone hallway and speak with Sister Theresa [E].'
    );

    return new THREE.Vector3(-3.6, 0, 6.2);
  }

  buildCathedral(onDepartShenlong: () => void): THREE.Vector3 {
    this.clear();
    this.bounds = { minX: -10.5, maxX: 10.5, minZ: -12.5, maxZ: 11.5 };
    this.stage = 'ceremony';

    // Polished marble nave
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(24, 28),
      new THREE.MeshStandardMaterial({ color: 0x1d202b, roughness: 0.25, metalness: 0.35 })
    );
    floor.rotation.x = -Math.PI / 2;
    this.group.add(floor);

    const runner = new THREE.Mesh(
      new THREE.PlaneGeometry(3.2, 22),
      new THREE.MeshStandardMaterial({ color: 0x7f1d1d, roughness: 0.8 })
    );
    runner.rotation.x = -Math.PI / 2;
    runner.position.y = 0.01;
    this.group.add(runner);

    // Towering cathedral pillars
    const pillarMat = new THREE.MeshStandardMaterial({ color: 0x3b4052, roughness: 0.65 });
    for (const px of [-6.5, 6.5]) {
      for (const pz of [6, 0, -6]) {
        const p = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.65, 8.5, 12), pillarMat);
        p.position.set(px, 4.25, pz);
        this.group.add(p);
        this.colliders.push({ minX: px - 0.75, maxX: px + 0.75, minZ: pz - 0.75, maxZ: pz + 0.75 });
      }
    }

    // Rose stained glass at far north
    const rose = new THREE.Mesh(
      new THREE.CircleGeometry(3.2, 24),
      new THREE.MeshBasicMaterial({ color: 0xf59e0b, transparent: true, opacity: 0.85 })
    );
    rose.position.set(0, 5.2, -12.8);
    this.group.add(rose);

    // Three Towering Elemental Deity Altars
    const altars: Array<{ id: DeityId; name: string; pos: THREE.Vector3; color: number }> = [
      { id: 'dragon', name: 'Dragon [Ryu]', pos: new THREE.Vector3(-4.6, 0, -5.8), color: 0xef4444 },
      { id: 'phoenix', name: 'Phoenix [Agnira]', pos: new THREE.Vector3(0, 0, -8.5), color: 0xf97316 },
      { id: 'griffin', name: 'Griffin [Aerion]', pos: new THREE.Vector3(4.6, 0, -5.8), color: 0x38bdf8 },
    ];

    for (const a of altars) {
      const ped = new THREE.Mesh(
        new THREE.CylinderGeometry(0.95, 1.15, 1.1, 12),
        new THREE.MeshStandardMaterial({ color: 0x262936, roughness: 0.4, metalness: 0.5 })
      );
      ped.position.set(a.pos.x, 0.55, a.pos.z);
      this.group.add(ped);

      const crystal = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.55, 0),
        new THREE.MeshStandardMaterial({
          color: a.color,
          emissive: a.color,
          emissiveIntensity: 1.8,
          roughness: 0.15,
        })
      );
      crystal.position.set(a.pos.x, 2.0, a.pos.z);
      this.group.add(crystal);

      const ring = new THREE.Mesh(
        new THREE.RingGeometry(1.15, 1.35, 32),
        new THREE.MeshBasicMaterial({ color: a.color, transparent: true, opacity: 0.7, side: THREE.DoubleSide })
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(a.pos.x, 0.04, a.pos.z);
      this.group.add(ring);
      this.altarRings.push(ring);

      this.colliders.push({ minX: a.pos.x - 1.0, maxX: a.pos.x + 1.0, minZ: a.pos.z - 1.0, maxZ: a.pos.z + 1.0 });
      const aLight = new THREE.PointLight(a.color, 2.4, 9);
      aLight.position.set(a.pos.x, 2.6, a.pos.z);
      this.group.add(aLight);
    }

    const priest = spawnStyledNPC(this.group, this.npcGltf, new THREE.Vector3(0, 0, -4.6), 0, {
      robeColor: 0x7c2d12,
      trimColor: 0xfbbf24,
      hairColor: 0xe2e8f0,
      scale: 1.08,
    });
    const wally = spawnStyledNPC(this.group, this.npcGltf, new THREE.Vector3(-2.3, 0, 2.0), 0.3, {
      robeColor: 0xb45309,
      trimColor: 0xfef08a,
      hairColor: 0xd97706,
      scale: 0.94,
    });
    wally.marker.visible = false;
    this.npcs.push(priest, wally);

    const startCeremony = () => {
      priest.talkAction?.reset().play();
      this.dialogue.start(
        getScene5CeremonyScript((deity) => {
          this.progression.chooseDeity(deity);
          this.audio.playMissionComplete();
        }),
        'priest_1',
        () => {
          onDepartShenlong();
        }
      );
    };

    this.interactions.register({
      id: 'priest_ceremony',
      label: 'Begin Selection Ceremony (High Priest)',
      position: new THREE.Vector3(0, 0, -4.6),
      radius: 3.2,
      enabled: true,
      onInteract: startCeremony,
    });

    for (const a of altars) {
      this.interactions.register({
        id: `altar_${a.id}`,
        label: `Touch ${a.name} Altar`,
        position: a.pos,
        radius: 2.6,
        enabled: true,
        onInteract: startCeremony,
      });
    }

    this.missions.setMission(
      'cathedral_ceremony',
      'The Selection Ceremony',
      'Approach the High Priest of Axiom at the center altar to choose your Deity path [E].'
    );

    return new THREE.Vector3(0, 0, 8.5);
  }

  private addWall(x: number, z: number, w: number, h: number, d: number, mat: THREE.Material, addCollider: boolean): void {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    mesh.position.set(x, h / 2, z);
    this.group.add(mesh);
    if (addCollider) {
      this.colliders.push({ minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2 });
    }
  }

  private addPropBox(x: number, z: number, w: number, h: number, d: number, color: number): void {
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(w, h, d),
      new THREE.MeshStandardMaterial({ color, roughness: 0.8 })
    );
    mesh.position.set(x, h / 2, z);
    this.group.add(mesh);
    this.colliders.push({ minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2 });
  }

  update(dt: number, elapsed: number): void {
    for (const n of this.npcs) {
      n.mixer.update(dt);
      if (n.marker.visible) {
        n.marker.rotation.y += dt * 2.2;
        n.marker.position.y = 2.25 + Math.sin(elapsed * 3.5) * 0.08;
      }
    }
    if (this.steamPoints) {
      const arr = this.steamPoints.geometry.attributes.position.array as Float32Array;
      for (let i = 0; i < arr.length / 3; i++) {
        arr[i * 3 + 1] += dt * 0.8;
        if (arr[i * 3 + 1] > 2.8) arr[i * 3 + 1] = 0.85;
      }
      this.steamPoints.geometry.attributes.position.needsUpdate = true;
    }
    for (const r of this.altarRings) {
      r.rotation.z += dt * 0.8;
    }
  }

  clear(): void {
    this.group.clear();
    this.colliders = [];
    this.npcs = [];
    this.altarRings = [];
    this.steamPoints = null;
    this.interactions.clear();
  }
}

import * as THREE from 'three';
import type { GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import type { BoxCollider, Interactable } from '../core/Types.ts';
import { InteractionManager } from '../systems/InteractionManager.ts';
import { DialogueSystem } from '../systems/DialogueSystem.ts';
import { MissionManager } from '../systems/MissionManager.ts';
import { ProgressionSystem } from '../systems/ProgressionSystem.ts';
import { CombatSystem } from '../systems/CombatSystem.ts';
import { TriggerManager } from './TriggerManager.ts';
import { AudioManager } from '../audio/AudioManager.ts';
import { getElderRyuScript, getRyuRiddleScript, getRyujinScript } from '../systems/NarrativeScripts.ts';
import { createLantern, createPineTree, createToriiGate, spawnStyledNPC, type SpawnedNPC } from './Environment.ts';

export class ShenlongPeakWorld {
  group = new THREE.Group();
  colliders: BoxCollider[] = [];
  bounds = { minX: -14.5, maxX: 14.5, minZ: -57.0, maxZ: 27.0 };

  private npcs: SpawnedNPC[] = [];
  private mistPoints: THREE.Points | null = null;
  private trainingDone = { offence: false, magic: false, defence: false };
  private stalkersDefeated = 0;
  private bossTriggered = false;
  private onChapterEnd?: () => void;
  private onBossCameraMode?: (active: boolean) => void;

  constructor(
    private npcGltf: GLTF,
    private monsterGltf: GLTF,
    private dragonGltf: GLTF,
    private interactions: InteractionManager,
    private triggers: TriggerManager,
    private dialogue: DialogueSystem,
    private missions: MissionManager,
    private progression: ProgressionSystem,
    private combat: CombatSystem,
    private audio: AudioManager
  ) {}

  getGroundY = (x: number, z: number): number => {
    // Smooth mountain path elevation profile
    if (z >= 12) {
      const t = THREE.MathUtils.clamp((26 - z) / 14, 0, 1);
      return t * t * (3 - 2 * t) * 3.0;
    }
    if (z >= -10) {
      return 3.0;
    }
    if (z >= -36) {
      const t = THREE.MathUtils.clamp((-10 - z) / 26, 0, 1);
      return 3.0 + t * t * (3 - 2 * t) * 6.0;
    }
    // Summit altar plateau
    return 9.0 + Math.sin(x * 0.1) * 0.02;
  };

  build(onChapterEnd: () => void, onBossCameraMode: (active: boolean) => void): THREE.Vector3 {
    this.clear();
    this.onChapterEnd = onChapterEnd;
    this.onBossCameraMode = onBossCameraMode;
    this.trainingDone = { offence: false, magic: false, defence: false };
    this.stalkersDefeated = 0;
    this.bossTriggered = false;

    // 1. Sculpted Mountain Terrain Mesh matching getGroundY(x, z)
    const segX = 48;
    const segZ = 96;
    const width = 36;
    const length = 92;
    const terrainGeo = new THREE.PlaneGeometry(width, length, segX, segZ);
    terrainGeo.rotateX(-Math.PI / 2);
    const posAttr = terrainGeo.attributes.position as THREE.BufferAttribute;
    const colors = new Float32Array(posAttr.count * 3);

    for (let i = 0; i < posAttr.count; i++) {
      const vx = posAttr.getX(i);
      const vz = posAttr.getZ(i) - 16; // center Z around -16 (range -62..+30)
      posAttr.setZ(i, vz);
      let vy = this.getGroundY(vx, vz);
      // Raise flanking mountain cliffs outside main path (|x| > 9.5)
      if (Math.abs(vx) > 9.5 && vz > -37) {
        vy += (Math.abs(vx) - 9.5) * 0.65;
      }
      posAttr.setY(i, vy);

      // Vertex tint: stone path in center, moss/rock on sides, dark obsidian at summit
      const onPath = Math.abs(vx) < 3.5;
      const isSummit = vz < -35;
      if (isSummit) {
        colors[i * 3] = 0.14; colors[i * 3 + 1] = 0.14; colors[i * 3 + 2] = 0.19;
      } else if (onPath) {
        colors[i * 3] = 0.34; colors[i * 3 + 1] = 0.32; colors[i * 3 + 2] = 0.36;
      } else {
        colors[i * 3] = 0.15; colors[i * 3 + 1] = 0.25; colors[i * 3 + 2] = 0.20;
      }
    }
    terrainGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    terrainGeo.computeVertexNormals();
    const terrain = new THREE.Mesh(
      terrainGeo,
      new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92 })
    );
    this.group.add(terrain);

    // 2. Torii Gates & Lanterns along mountain trail
    this.group.add(createToriiGate(new THREE.Vector3(0, this.getGroundY(0, 19), 19), 1.1));
    this.group.add(createToriiGate(new THREE.Vector3(0, this.getGroundY(0, -11), -11), 1.15));
    this.group.add(createToriiGate(new THREE.Vector3(0, this.getGroundY(0, -35.5), -35.5), 1.25));

    for (const lz of [22, 14, 6, -4, -15, -24, -32]) {
      for (const sx of [-3.6, 3.6]) {
        const y = this.getGroundY(sx, lz);
        this.group.add(createLantern(new THREE.Vector3(sx, y, lz), lz < -12 ? 0x38bdf8 : 0xffaa44));
      }
    }

    // Pine trees along flanks
    for (let z = -30; z <= 22; z += 7) {
      for (const sx of [-9.0, 9.0]) {
        const px = sx + (Math.random() - 0.5) * 1.5;
        this.group.add(createPineTree(new THREE.Vector3(px, this.getGroundY(px, z), z), 0.9 + Math.random() * 0.45));
      }
    }

    // 3. Shenlong Village Pagoda Shrines (East & West flanks of courtyard)
    this.buildPagoda(new THREE.Vector3(-8.2, 3.0, 2.5));
    this.buildPagoda(new THREE.Vector3(8.2, 3.0, 2.5));

    // Summit Arena Carved Platform & Monoliths (z = -48, y = 9.0)
    const summitDisc = new THREE.Mesh(
      new THREE.CylinderGeometry(11.5, 12.2, 0.45, 48),
      new THREE.MeshStandardMaterial({ color: 0x181a24, roughness: 0.45, metalness: 0.5 })
    );
    summitDisc.position.set(0, 8.85, -48);
    this.group.add(summitDisc);

    const summitRuneRing = new THREE.Mesh(
      new THREE.RingGeometry(6.8, 7.3, 48),
      new THREE.MeshBasicMaterial({ color: 0xef4444, transparent: true, opacity: 0.55, side: THREE.DoubleSide })
    );
    summitRuneRing.rotation.x = -Math.PI / 2;
    summitRuneRing.position.set(0, 9.10, -48);
    this.group.add(summitRuneRing);

    for (let i = 0; i < 8; i++) {
      const ang = (i / 8) * Math.PI * 2;
      if (Math.sin(ang) > 0.7) continue; // leave south entrance open!
      const mx = Math.cos(ang) * 10.6;
      const mz = -48 + Math.sin(ang) * 10.6;
      const mono = new THREE.Mesh(
        new THREE.BoxGeometry(0.9, 3.4, 0.9),
        new THREE.MeshStandardMaterial({ color: 0x242836, roughness: 0.7 })
      );
      mono.position.set(mx, 10.7, mz);
      this.group.add(mono);
      this.colliders.push({ minX: mx - 0.6, maxX: mx + 0.6, minZ: mz - 0.6, maxZ: mz + 0.6 });
    }

    // Floating Mountain Mist Particles
    const mCount = 180;
    const mPos = new Float32Array(mCount * 3);
    for (let i = 0; i < mCount; i++) {
      mPos[i * 3] = (Math.random() - 0.5) * 28;
      mPos[i * 3 + 1] = 2 + Math.random() * 11;
      mPos[i * 3 + 2] = -55 + Math.random() * 82;
    }
    const mGeo = new THREE.BufferGeometry();
    mGeo.setAttribute('position', new THREE.BufferAttribute(mPos, 3));
    this.mistPoints = new THREE.Points(
      mGeo,
      new THREE.PointsMaterial({ color: 0x94a3b8, size: 0.45, transparent: true, opacity: 0.25, depthWrite: false })
    );
    this.group.add(this.mistPoints);

    // 4. NPCs: Ryujin (Chief) & Village Elder Ryu
    const ryujin = spawnStyledNPC(this.group, this.npcGltf, new THREE.Vector3(0, 3.0, 2.0), 0, {
      robeColor: 0x991b1b,
      trimColor: 0xfbbf24,
      hairColor: 0x1e293b,
      scale: 1.08,
    });
    const elderRyu = spawnStyledNPC(this.group, this.npcGltf, new THREE.Vector3(-5.2, this.getGroundY(-5.2, -17), -17), 0.6, {
      robeColor: 0x1e3a8a,
      trimColor: 0x93c5fd,
      hairColor: 0xe2e8f0,
    });
    elderRyu.marker.visible = false;
    this.npcs.push(ryujin, elderRyu);

    // 5. Training Props (Dummy, Arcane Lantern, Ward Pillar)
    this.combat.spawnTrainingDummy(new THREE.Vector3(-4.4, 3.0, -2.6));

    const magicLantern = this.createShrineOrb(new THREE.Vector3(4.4, 3.0, -2.6), 0x38bdf8);
    const wardPillar = this.createShrineOrb(new THREE.Vector3(0, 3.0, -6.5), 0x4ade80);

    // 6. Clues (3 Hidden Stone Inscriptions)
    const clues: Array<{ id: string; title: string; pos: THREE.Vector3; text: string }> = [
      {
        id: 'clue_ledger',
        title: 'Inspect Broken Axiom Ledger',
        pos: new THREE.Vector3(5.8, this.getGroundY(5.8, -14), -14),
        text: '[CLUE 1/3 — BROKEN AXIOM LEDGER] "Harvest cycles match the monster surges. The Church\'s Soul Siphons are agitating the mountain beasts—not the Deities!"',
      },
      {
        id: 'clue_yggdrasil',
        title: 'Read Ash-Buried Inscription',
        pos: new THREE.Vector3(-5.8, this.getGroundY(-5.8, -25), -25),
        text: '[CLUE 2/3 — ANCIENT STONE TABLET] "Goddess Hella is no goddess at all... She is YGGDRASIL, the Parasitic World Tree feeding on the Three Deity Realms!"',
      },
      {
        id: 'clue_crest',
        title: 'Inspect Dragon Crest Relic',
        pos: new THREE.Vector3(4.8, this.getGroundY(4.8, -31), -31),
        text: '[CLUE 3/3 — ROYAL CREST CARVING] "Only the true Royal Heir bears the triple-element resonance—Dragon, Phoenix, and Griffin united. Why did the Orphanage hide Max\'s crest?"',
      },
    ];

    for (const c of clues) {
      this.createClueStone(c.pos);
      const item: Interactable = {
        id: c.id,
        label: c.title,
        position: c.pos,
        radius: 2.5,
        enabled: true,
        onInteract: () => {
          const isNew = this.progression.discoverClue(c.id);
          if (isNew) {
            this.progression.addAttributes(1, 2, 1);
            this.audio.playMissionComplete();
          }
          this.dialogue.start(
            [
              {
                id: 'clue_msg',
                speaker: 'ANCIENT INSCRIPTION',
                speakerColor: '#38bdf8',
                text: c.text,
                nextId: null,
              },
            ],
            'clue_msg'
          );
          item.enabled = false;
        },
      };
      this.interactions.register(item);
    }

    // 7. Void Stalkers on Shadow Ridge
    const stalkerSpots = [
      new THREE.Vector3(-2.4, this.getGroundY(-2.4, -16), -16),
      new THREE.Vector3(2.8, this.getGroundY(2.8, -22), -22),
      new THREE.Vector3(0.0, this.getGroundY(0, -29), -29),
    ];
    stalkerSpots.forEach((sp, idx) => {
      this.combat.spawnVoidStalker(`stalker_${idx}`, this.monsterGltf, sp, () => {
        this.stalkersDefeated++;
        this.progression.addAttributes(2, 1, 1);
        if (this.missions.current.id === 'shenlong_ridge') {
          this.missions.advance(1);
          if (this.stalkersDefeated >= 3) {
            this.audio.playMissionComplete();
            this.missions.setMission(
              'shenlong_summit',
              'Summit of the Sovereign',
              'Ascend past the final Torii Gate to the Dragon Summit Altar and face Ryu.'
            );
          }
        }
      });
    });

    // 8. Setup Ryu Dragon Boss at the Summit Altar!
    this.combat.setupRyuBoss(this.dragonGltf, new THREE.Vector3(0, 9.1, -50));

    // Combat Dummy Training Hook
    this.combat.onDummyHit = () => {
      if (!this.trainingDone.offence && this.missions.current.id === 'shenlong_training') {
        this.trainingDone.offence = true;
        this.progression.addAttributes(3, 0, 0);
        this.audio.playMissionComplete();
        this.checkTrainingComplete();
      }
    };

    // Interactables: Ryujin, Magic Lantern, Ward Pillar, Elder Ryu
    const itRyujin: Interactable = {
      id: 'talk_ryujin',
      label: 'Speak with Ryujin (Dragon Emperor)',
      position: new THREE.Vector3(0, 3.0, 2.0),
      radius: 2.8,
      enabled: true,
      onInteract: () => {
        ryujin.talkAction?.reset().play();
        this.dialogue.start(
          getRyujinScript(() => {
            ryujin.idleAction?.reset().play();
            itRyujin.enabled = false;
            ryujin.marker.visible = false;
            itMagic.enabled = true;
            itWard.enabled = true;
            this.missions.setMission(
              'shenlong_training',
              'Trial of Blade, Magic & Ward',
              'Strike the Dummy [J/Click], attune at the Blue Lantern [E], and channel the Ward Pillar [E].',
              3
            );
          }),
          'ryujin_1'
        );
      },
    };

    const itMagic: Interactable = {
      id: 'train_magic',
      label: 'Attune Arcane Dragon Lantern (+Magic)',
      position: new THREE.Vector3(4.4, 3.0, -2.6),
      radius: 2.6,
      enabled: false,
      onInteract: () => {
        if (this.trainingDone.magic) return;
        this.trainingDone.magic = true;
        itMagic.enabled = false;
        magicLantern.visible = false;
        this.progression.addAttributes(0, 3, 0);
        this.audio.playMagicCast();
        this.dialogue.start(
          [{ id: 'm1', speaker: 'RYUJIN', speakerColor: '#f59e0b', text: '"Feel the mountain pulse in your veins—press [K] in battle to unleash Arcane Burst! (+3 Magic)"', nextId: null }],
          'm1',
          () => this.checkTrainingComplete()
        );
      },
    };

    const itWard: Interactable = {
      id: 'train_ward',
      label: 'Channel Dragon Ward Pillar (+Defence)',
      position: new THREE.Vector3(0, 3.0, -6.5),
      radius: 2.6,
      enabled: false,
      onInteract: () => {
        if (this.trainingDone.defence) return;
        this.trainingDone.defence = true;
        itWard.enabled = false;
        wardPillar.visible = false;
        this.progression.addAttributes(0, 0, 3);
        this.audio.playGuardClang();
        this.dialogue.start(
          [{ id: 'w1', speaker: 'RYUJIN', speakerColor: '#f59e0b', text: '"Hold [L] to raise your Guard against enemy telegraphs. A dragon endures before it strikes! (+3 Defence)"', nextId: null }],
          'w1',
          () => this.checkTrainingComplete()
        );
      },
    };

    const itElder: Interactable = {
      id: 'talk_elder_ryu',
      label: 'Speak with Village Elder Ryu',
      position: new THREE.Vector3(-5.2, this.getGroundY(-5.2, -17), -17),
      radius: 2.8,
      enabled: true,
      onInteract: () => {
        elderRyu.talkAction?.reset().play();
        this.dialogue.start(
          getElderRyuScript(() => {
            elderRyu.idleAction?.reset().play();
            this.progression.discoverClue('elder_testimony');
            elderRyu.marker.visible = false;
          }),
          'elder_1'
        );
      },
    };

    this.interactions.register(itRyujin);
    this.interactions.register(itMagic);
    this.interactions.register(itWard);
    this.interactions.register(itElder);

    // Summit Boss Trigger Zone
    this.triggers.register({
      id: 'ryu_summit_trigger',
      position: new THREE.Vector3(0, 9.0, -40.5),
      radius: 5.5,
      once: true,
      triggered: false,
      enabled: true,
      onEnter: () => {
        if (this.bossTriggered) return;
        this.bossTriggered = true;
        this.audio.setAmbience('boss');
        this.onBossCameraMode?.(true);
        this.dialogue.start(
          [
            {
              id: 'ryu_intro',
              speaker: 'RYU — THE SOVEREIGN DRAGON',
              speakerColor: '#ef4444',
              text: '"SO ANOTHER PUPPET OF AXIOM CLIMBS MY PEAK. DRAW YOUR BLADE, BOY—SHOW ME IF YOUR HEART BELONGS TO THE CHURCH... OR TO TRUTH!"',
              nextId: null,
            },
          ],
          'ryu_intro',
          () => {
            this.combat.startRyuCombat();
            this.missions.setMission(
              'shenlong_ryu_boss',
              'Face Ryu, Sovereign Dragon',
              'Survive Ryu\'s fiery onslaught and strike with Slash [J/Click] & Magic [K]!'
            );
          }
        );
      },
    });

    // Boss Riddle Callback
    this.combat.onBossRiddleTrigger = () => {
      this.dialogue.start(
        getRyuRiddleScript(
          () => {
            this.combat.triggerRyuPowerUpAndBlessing();
            this.progression.grantBlessing();
            this.audio.playMissionComplete();
          },
          () => {
            this.combat.startRyuAscension();
            setTimeout(() => {
              this.onBossCameraMode?.(false);
              this.onChapterEnd?.();
            }, 3800);
          }
        ),
        'ryu_riddle_1'
      );
    };

    this.missions.setMission(
      'shenlong_ryujin',
      'Arrival at Shenlong Peak',
      'Climb the lantern-lit steps into Shenlong Village and speak with Ryujin [E].'
    );

    return new THREE.Vector3(0, 0, 24.5);
  }

  private checkTrainingComplete(): void {
    const doneCount =
      (this.trainingDone.offence ? 1 : 0) +
      (this.trainingDone.magic ? 1 : 0) +
      (this.trainingDone.defence ? 1 : 0);

    if (this.missions.current.id === 'shenlong_training') {
      this.missions.current.progress = doneCount;
      this.missions.onUpdate?.(this.missions.current, doneCount >= 3);
    }

    if (doneCount >= 3) {
      this.audio.playMissionComplete();
      this.npcs[1].marker.visible = true; // Elder Ryu marker turns on!
      this.missions.setMission(
        'shenlong_ridge',
        'Shadows on the Ridge',
        'Ascend north past the Torii Gate, defeat 3 Void Stalkers, speak with Elder Ryu, and inspect the stone clues.',
        3
      );
    }
  }

  private buildPagoda(pos: THREE.Vector3): void {
    const g = new THREE.Group();
    g.position.copy(pos);
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(3.4, 3.0, 3.4),
      new THREE.MeshStandardMaterial({ color: 0x3f2e24, roughness: 0.85 })
    );
    body.position.y = 1.5;
    g.add(body);

    const roofMat = new THREE.MeshStandardMaterial({ color: 0x8f1d1d, roughness: 0.65 });
    for (let i = 0; i < 2; i++) {
      const roof = new THREE.Mesh(new THREE.ConeGeometry(3.1 - i * 0.7, 1.3, 4), roofMat);
      roof.position.y = 3.55 + i * 1.4;
      roof.rotation.y = Math.PI / 4;
      g.add(roof);
    }
    this.group.add(g);
    this.colliders.push({ minX: pos.x - 1.9, maxX: pos.x + 1.9, minZ: pos.z - 1.9, maxZ: pos.z + 1.9 });
  }

  private createShrineOrb(pos: THREE.Vector3, hex: number): THREE.Mesh {
    const ped = new THREE.Mesh(
      new THREE.CylinderGeometry(0.45, 0.55, 0.9, 10),
      new THREE.MeshStandardMaterial({ color: 0x2c303c, roughness: 0.6 })
    );
    ped.position.set(pos.x, pos.y + 0.45, pos.z);
    this.group.add(ped);

    const orb = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.32, 0),
      new THREE.MeshStandardMaterial({ color: hex, emissive: hex, emissiveIntensity: 1.8 })
    );
    orb.position.set(pos.x, pos.y + 1.35, pos.z);
    this.group.add(orb);
    this.colliders.push({ minX: pos.x - 0.6, maxX: pos.x + 0.6, minZ: pos.z - 0.6, maxZ: pos.z + 0.6 });
    return orb;
  }

  private createClueStone(pos: THREE.Vector3): void {
    const stone = new THREE.Mesh(
      new THREE.BoxGeometry(0.65, 1.25, 0.25),
      new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.75 })
    );
    stone.position.set(pos.x, pos.y + 0.62, pos.z);
    this.group.add(stone);

    const rune = new THREE.Mesh(
      new THREE.PlaneGeometry(0.42, 0.72),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.85, side: THREE.DoubleSide })
    );
    rune.position.set(pos.x, pos.y + 0.72, pos.z + 0.14);
    this.group.add(rune);
  }

  update(dt: number, elapsed: number): void {
    for (const n of this.npcs) {
      n.mixer.update(dt);
      if (n.marker.visible) {
        n.marker.rotation.y += dt * 2.2;
        n.marker.position.y = 2.25 + Math.sin(elapsed * 3.5) * 0.08;
      }
    }
    if (this.mistPoints) {
      const arr = this.mistPoints.geometry.attributes.position.array as Float32Array;
      for (let i = 0; i < arr.length / 3; i++) {
        arr[i * 3] += dt * 0.35;
        if (arr[i * 3] > 14) arr[i * 3] = -14;
      }
      this.mistPoints.geometry.attributes.position.needsUpdate = true;
    }
  }

  clear(): void {
    this.group.clear();
    this.colliders = [];
    this.npcs = [];
    this.mistPoints = null;
    this.interactions.clear();
    this.triggers.clear();
  }
}

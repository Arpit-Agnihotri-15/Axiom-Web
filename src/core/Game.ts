import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';

import { AssetManager } from './AssetManager.ts';
import { SceneManager } from './SceneManager.ts';
import { PlayerController } from '../player/PlayerController.ts';
import { CameraController } from '../player/CameraController.ts';
import { InteractionManager } from '../systems/InteractionManager.ts';
import { DialogueSystem } from '../systems/DialogueSystem.ts';
import { MissionManager } from '../systems/MissionManager.ts';
import { ProgressionSystem } from '../systems/ProgressionSystem.ts';
import { CombatSystem } from '../systems/CombatSystem.ts';
import { TriggerManager } from '../world/TriggerManager.ts';
import { OrphanageWorld } from '../world/Orphanage.ts';
import { ShenlongPeakWorld } from '../world/ShenlongPeak.ts';
import { AudioManager } from '../audio/AudioManager.ts';
import { HUD } from '../ui/HUD.ts';
import { DialogueUI } from '../ui/DialogueUI.ts';
import { PauseMenu } from '../ui/PauseMenu.ts';
import { EndingScreen } from '../ui/EndingScreen.ts';
import type { SceneId } from './Types.ts';

export class Game {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera: THREE.PerspectiveCamera;
  private composer: EffectComposer;
  private clock = new THREE.Clock();

  private assets = new AssetManager();
  private audio = new AudioManager();
  private interactions = new InteractionManager();
  private triggers = new TriggerManager();
  private dialogue = new DialogueSystem();
  private missions = new MissionManager();
  private progression = new ProgressionSystem();
  private combat: CombatSystem;

  private hud = new HUD();
  private dialogueUI: DialogueUI;
  private pauseMenu: PauseMenu;
  private endingScreen: EndingScreen;

  private player!: PlayerController;
  private cameraCtrl: CameraController;
  private sceneMgr!: SceneManager;

  private started = false;
  private paused = false;
  private bossCameraActive = false;

  constructor(private container: HTMLElement) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    container.appendChild(this.renderer.domElement);

    this.camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.1, 160);
    this.cameraCtrl = new CameraController(this.camera, this.renderer.domElement);

    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.composer.addPass(
      new UnrealBloomPass(new THREE.Vector2(window.innerWidth, window.innerHeight), 0.42, 0.34, 0.96)
    );
    this.composer.addPass(new OutputPass());

    this.combat = new CombatSystem(this.scene, this.progression, this.audio);
    this.dialogueUI = new DialogueUI(this.dialogue);
    this.pauseMenu = new PauseMenu(this.audio);
    this.endingScreen = new EndingScreen(
      () => this.jumpToScene('orphanage'),
      () => {
        this.paused = false;
        this.player.frozen = false;
      }
    );

    this.wireCallbacks();

    window.addEventListener('resize', () => {
      this.camera.aspect = window.innerWidth / window.innerHeight;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(window.innerWidth, window.innerHeight);
      this.composer.setSize(window.innerWidth, window.innerHeight);
    });
  }

  private wireCallbacks(): void {
    this.progression.onChange = () => {
      this.hud.updateStats(this.progression.stats, this.progression.cluesFound.size);
      if (this.player) {
        this.player.setBlessed(this.progression.stats.blessed);
      }
    };

    this.missions.onUpdate = (step, completed) => {
      this.hud.updateMission(step);
      if (completed) this.hud.showToast(`Objective Complete: ${step.title}`);
    };

    this.interactions.onPromptChange = (item) => {
      this.hud.updatePrompt(item);
    };

    this.dialogue.onCue = () => this.audio.playDialogueCue();

    this.combat.onBossHpChange = (hp, maxHp, active) => {
      this.hud.updateBoss(hp, maxHp, active);
    };

    this.combat.onPlayerDamaged = (dmg, shake) => {
      this.cameraCtrl.addShake(shake);
      this.player.playHit();
      this.hud.spawnFloatingText(this.player.position.clone().add(new THREE.Vector3(0, 1.8, 0)), this.camera, `-${dmg}`, '#ef4444');
    };

    this.combat.onFloatingText = (pos, text, color) => {
      this.hud.spawnFloatingText(pos, this.camera, text, color);
    };

    this.pauseMenu.onToggle = (p) => {
      this.paused = p;
      this.cameraCtrl.setLocked(p);
    };

    this.pauseMenu.onChapterJump = (sceneId) => this.jumpToScene(sceneId);
    this.pauseMenu.onReturnTitle = () => {
      document.getElementById('title-screen')?.classList.remove('hidden');
      this.started = false;
    };
  }

  async init(onProgress: (msg: string, pct: number) => void): Promise<void> {
    await this.assets.preloadCore(onProgress);

    const heroGltf = await this.assets.loadGLTF('./assets/characters/protagonist.glb');
    const npcGltf = await this.assets.loadGLTF('./assets/characters/npc_character.glb');

    this.player = new PlayerController(heroGltf.scene, heroGltf.animations);
    this.scene.add(this.player.root);

    this.player.onInteract = () => {
      if (!this.dialogue.isActive() && !this.paused && this.started) {
        this.interactions.triggerActive();
      }
    };
    this.player.onAttack = (combo) => {
      if (!this.dialogue.isActive() && !this.paused && this.started) {
        this.combat.performPlayerSlash(this.player.position, this.player.facingYaw, combo);
      }
    };
    this.player.onMagic = () => {
      if (!this.dialogue.isActive() && !this.paused && this.started) {
        this.combat.performPlayerMagic(this.player.position, this.player.facingYaw);
      }
    };
    this.player.onUseElixir = () => {
      if (!this.dialogue.isActive() && !this.paused && this.started) {
        if (this.progression.useElixir()) {
          this.audio.playMagicCast();
          this.combat.spawnDashOrHealBurst(this.player.position, 0x4ade80);
          this.hud.spawnFloatingText(this.player.position.clone().add(new THREE.Vector3(0, 2.0, 0)), this.camera, '+75 HP', '#4ade80');
        } else {
          this.hud.showToast('No Elixirs left — visit Mei at Shenlong Market!');
        }
      }
    };
    this.player.onDash = () => {
      this.audio.playSwordSlash(1);
      this.combat.spawnDashOrHealBurst(this.player.position, 0x38bdf8);
    };
    this.player.onFootstep = () => this.audio.playFootstep();

    // Left-click attack when not dragging camera
    let downX = 0;
    let downY = 0;
    this.renderer.domElement.addEventListener('mousedown', (e) => {
      downX = e.clientX;
      downY = e.clientY;
    });
    this.renderer.domElement.addEventListener('mouseup', (e) => {
      if (e.button === 0 && Math.hypot(e.clientX - downX, e.clientY - downY) < 6) {
        if (this.started && !this.paused && !this.dialogue.isActive()) {
          this.player.triggerAttack();
        }
      }
    });

    const orphanage = new OrphanageWorld(
      npcGltf,
      this.interactions,
      this.dialogue,
      this.missions,
      this.progression,
      this.audio
    );
    const shenlong = new ShenlongPeakWorld(
      npcGltf,
      () => this.assets.loadGLTF('./assets/characters/monster_stalker.glb'),
      () => this.assets.loadGLTF('./assets/characters/demon_oni.glb'),
      () => this.assets.loadGLTF('./assets/characters/ryu_dragon.glb'),
      this.interactions,
      this.triggers,
      this.dialogue,
      this.missions,
      this.progression,
      this.combat,
      this.audio
    );

    this.sceneMgr = new SceneManager(this.scene, orphanage, shenlong, this.combat, this.audio);
    this.hud.updateStats(this.progression.stats, 0);

    // Start loop
    this.loop();
  }

  async startNewGame(): Promise<void> {
    this.audio.unlock();
    this.progression.stats = {
      offence: 10,
      magic: 10,
      defence: 10,
      level: 1,
      hp: 120,
      maxHp: 120,
      mp: 60,
      maxMp: 60,
      shards: 15,
      elixirs: 2,
      blessed: false,
    };
    this.progression.cluesFound.clear();
    this.progression.onChange?.();
    this.started = true;
    this.paused = false;
    await this.jumpToScene('orphanage');
  }

  async jumpToScene(id: SceneId): Promise<void> {
    this.bossCameraActive = false;
    this.cameraCtrl.setCinematic(null, null);
    this.progression.healFull();
    await this.sceneMgr.switchTo(
      id,
      (spawn) => {
        this.player.setPosition(spawn.x, spawn.y, spawn.z, Math.PI);
        this.cameraCtrl.snapBehind(spawn, 0);
        const bounds = this.sceneMgr.getActiveBounds();
        if (this.sceneMgr.activeSceneId !== 'shenlong') {
          this.camera.position.x = THREE.MathUtils.clamp(this.camera.position.x, bounds.minX + 0.4, bounds.maxX - 0.4);
          this.camera.position.z = THREE.MathUtils.clamp(this.camera.position.z, bounds.minZ + 0.4, bounds.maxZ - 0.4);
        }
      },
      () => {
        this.endingScreen.show(this.progression.stats, this.progression.cluesFound.size);
      },
      (bossCam) => {
        this.bossCameraActive = bossCam;
      }
    );
  }

  private loop = (): void => {
    requestAnimationFrame(this.loop);
    const dt = Math.min(this.clock.getDelta(), 0.05);
    const elapsed = this.clock.elapsedTime;

    if (!this.started || this.paused) {
      this.composer.render();
      return;
    }

    const inDialogue = this.dialogue.isActive();
    this.player.frozen = inDialogue;
    this.cameraCtrl.setLocked(inDialogue);

    this.player.update(
      dt,
      this.cameraCtrl.yaw,
      this.sceneMgr.getActiveColliders(),
      this.sceneMgr.getActiveBounds(),
      (x, z) => this.sceneMgr.getGroundY(x, z)
    );

    if (!inDialogue) {
      this.interactions.update(this.player.position);
      this.triggers.update(this.player.position);
    } else {
      this.hud.updatePrompt(null);
    }

    this.progression.regenMp(dt);
    this.sceneMgr.update(dt, elapsed);
    this.combat.update(
      dt,
      elapsed,
      this.player.position,
      this.player.guarding || this.player.isInvulnerable(),
      (x, z) => this.sceneMgr.getGroundY(x, z)
    );

    // Cinematic camera framing during Ryu's Power-Up / Blessing / Ascension!
    if (
      this.bossCameraActive &&
      (this.combat.ryuPhase === 'powerup_blessing' ||
        this.combat.ryuPhase === 'ascending' ||
        this.combat.ryuPhase === 'riddle_pause')
    ) {
      const orbAng = elapsed * 0.65;
      const center = new THREE.Vector3(0, 11.4, -49.5);
      const camPos = new THREE.Vector3(
        center.x + Math.sin(orbAng) * 9.5,
        center.y + 1.8 + Math.sin(elapsed * 0.9) * 0.6,
        center.z + Math.cos(orbAng) * 9.5
      );
      this.cameraCtrl.setCinematic(camPos, center);
      if (this.combat.ryuPhase === 'powerup_blessing') {
        this.cameraCtrl.addShake(0.08);
      }
    } else {
      this.cameraCtrl.setCinematic(null, null);
    }

    this.cameraCtrl.update(
      dt,
      this.player.position,
      (x, z) => this.sceneMgr.getGroundY(x, z),
      this.sceneMgr.activeSceneId === 'shenlong' ? undefined : this.sceneMgr.getActiveBounds()
    );
    this.composer.render();
  };
}

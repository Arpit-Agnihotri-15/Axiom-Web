import * as THREE from 'three';
import type { PlayerAnimState } from '../core/Types.ts';

export class AnimationController {
  private mixer: THREE.AnimationMixer;
  private actions = new Map<string, THREE.AnimationAction>();
  private currentName: PlayerAnimState = 'Idle';
  private oneShotPlaying = false;
  private onOneShotDone?: () => void;

  constructor(root: THREE.Object3D, clips: THREE.AnimationClip[]) {
    this.mixer = new THREE.AnimationMixer(root);
    for (const clip of clips) {
      const act = this.mixer.clipAction(clip);
      const isLoop = clip.name === 'Idle' || clip.name === 'Walk' || clip.name === 'Run' || clip.name === 'Guard_Block';
      act.setLoop(isLoop ? THREE.LoopRepeat : THREE.LoopOnce, isLoop ? Infinity : 1);
      act.clampWhenFinished = !isLoop;
      this.actions.set(clip.name, act);
    }

    this.mixer.addEventListener('finished', () => {
      if (this.oneShotPlaying) {
        this.oneShotPlaying = false;
        this.onOneShotDone?.();
        this.onOneShotDone = undefined;
        this.play('Idle', 0.16);
      }
    });

    this.play('Idle', 0.01);
  }

  isBusy(): boolean {
    return this.oneShotPlaying;
  }

  play(name: PlayerAnimState, fade = 0.14, forceOneShot = false, onDone?: () => void): void {
    const next = this.actions.get(name);
    if (!next) return;
    if (this.currentName === name && !forceOneShot) return;

    const prev = this.actions.get(this.currentName);
    this.currentName = name;

    const isOneShot =
      name === 'Jump' ||
      name === 'Attack_Slash1' ||
      name === 'Attack_Slash2' ||
      name === 'Magic_Cast' ||
      name === 'Hit_Recoil';

    this.oneShotPlaying = isOneShot;
    this.onOneShotDone = onDone;

    next.reset();
    next.setEffectiveTimeScale(1);
    next.setEffectiveWeight(1);
    next.play();
    if (prev && prev !== next) {
      prev.crossFadeTo(next, fade, true);
    }
  }

  update(dt: number): void {
    this.mixer.update(dt);
  }
}

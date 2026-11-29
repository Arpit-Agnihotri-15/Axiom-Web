import * as THREE from 'three';
import type { Attributes, Interactable, MissionStep } from '../core/Types.ts';

export class HUD {
  private hpFill = document.getElementById('hud-hp-fill')!;
  private hpText = document.getElementById('hud-hp-text')!;
  private mpFill = document.getElementById('hud-mp-fill')!;
  private mpText = document.getElementById('hud-mp-text')!;
  private statOff = document.getElementById('stat-offence')!;
  private statMag = document.getElementById('stat-magic')!;
  private statDef = document.getElementById('stat-defence')!;
  private statClues = document.getElementById('stat-clues')!;
  private statShards = document.getElementById('stat-shards')!;
  private statElixirs = document.getElementById('stat-elixirs')!;
  private blessedBadge = document.getElementById('blessed-badge')!;

  private missionTitle = document.getElementById('mission-title')!;
  private missionDesc = document.getElementById('mission-desc')!;
  private missionProg = document.getElementById('mission-progress')!;

  private promptBox = document.getElementById('interact-prompt')!;
  private promptLabel = document.getElementById('interact-label')!;

  private bossBarWrap = document.getElementById('boss-hud')!;
  private bossBarFill = document.getElementById('boss-hp-fill')!;
  private toastEl = document.getElementById('hud-toast')!;
  private floatLayer = document.getElementById('floating-numbers')!;
  private toastTimeout: number | null = null;

  updateStats(stats: Attributes, clueCount: number): void {
    this.hpFill.style.width = `${Math.max(0, Math.min(100, (stats.hp / stats.maxHp) * 100))}%`;
    this.hpText.textContent = `${Math.round(stats.hp)} / ${stats.maxHp}`;
    this.mpFill.style.width = `${Math.max(0, Math.min(100, (stats.mp / stats.maxMp) * 100))}%`;
    this.mpText.textContent = `${Math.round(stats.mp)} / ${stats.maxMp}`;
    this.statOff.textContent = String(stats.offence);
    this.statMag.textContent = String(stats.magic);
    this.statDef.textContent = String(stats.defence);
    this.statClues.textContent = `${clueCount}/4`;
    this.statShards.textContent = String(stats.shards);
    this.statElixirs.textContent = String(stats.elixirs);
    this.blessedBadge.classList.toggle('hidden', !stats.blessed);
  }

  updateMission(step: MissionStep): void {
    this.missionTitle.textContent = step.title;
    this.missionDesc.textContent = step.description;
    this.missionProg.textContent = step.target > 1 ? `${step.progress} / ${step.target}` : '';
  }

  updatePrompt(item: Interactable | null): void {
    if (!item) {
      this.promptBox.classList.add('hidden');
    } else {
      this.promptLabel.textContent = item.label;
      this.promptBox.classList.remove('hidden');
    }
  }

  updateBoss(hp: number, maxHp: number, active: boolean): void {
    this.bossBarWrap.classList.toggle('hidden', !active);
    if (active) {
      this.bossBarFill.style.width = `${Math.max(0, Math.min(100, (hp / maxHp) * 100))}%`;
    }
  }

  showToast(msg: string): void {
    this.toastEl.textContent = msg;
    this.toastEl.classList.add('visible');
    if (this.toastTimeout !== null) clearTimeout(this.toastTimeout);
    this.toastTimeout = window.setTimeout(() => {
      this.toastEl.classList.remove('visible');
    }, 2800);
  }

  spawnFloatingText(worldPos: THREE.Vector3, camera: THREE.Camera, text: string, color: string): void {
    const projected = worldPos.clone().project(camera);
    if (projected.z > 1) return;
    const x = (projected.x * 0.5 + 0.5) * window.innerWidth;
    const y = (-projected.y * 0.5 + 0.5) * window.innerHeight;
    const el = document.createElement('div');
    el.className = 'float-dmg';
    el.style.left = `${x}px`;
    el.style.top = `${y}px`;
    el.style.color = color;
    el.textContent = text;
    this.floatLayer.appendChild(el);
    setTimeout(() => el.remove(), 850);
  }
}

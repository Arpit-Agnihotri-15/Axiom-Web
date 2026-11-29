import * as THREE from 'three';
import type { Interactable } from '../core/Types.ts';

export class InteractionManager {
  private items: Interactable[] = [];
  private active: Interactable | null = null;
  onPromptChange?: (item: Interactable | null) => void;

  clear(): void {
    this.items = [];
    this.setActive(null);
  }

  register(item: Interactable): void {
    this.items.push(item);
  }

  getItems(): Interactable[] {
    return this.items;
  }

  update(playerPos: THREE.Vector3): void {
    let best: Interactable | null = null;
    let bestDist = Infinity;

    for (const item of this.items) {
      if (!item.enabled) continue;
      const d = playerPos.distanceTo(item.position);
      if (d <= item.radius && d < bestDist) {
        best = item;
        bestDist = d;
      }
    }

    if (best !== this.active) {
      this.setActive(best);
    }
  }

  triggerActive(): boolean {
    if (!this.active || !this.active.enabled) return false;
    this.active.onInteract();
    return true;
  }

  private setActive(item: Interactable | null): void {
    this.active = item;
    this.onPromptChange?.(item);
  }
}

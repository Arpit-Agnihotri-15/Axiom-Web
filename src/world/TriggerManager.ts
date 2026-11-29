import * as THREE from 'three';
import type { TriggerZone } from '../core/Types.ts';

export class TriggerManager {
  private zones: TriggerZone[] = [];

  clear(): void {
    this.zones = [];
  }

  register(zone: TriggerZone): void {
    this.zones.push(zone);
  }

  update(playerPos: THREE.Vector3): void {
    for (const z of this.zones) {
      if (!z.enabled) continue;
      if (z.once && z.triggered) continue;
      if (playerPos.distanceTo(z.position) <= z.radius) {
        z.triggered = true;
        z.onEnter();
      }
    }
  }
}

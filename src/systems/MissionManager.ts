import type { MissionStep } from '../core/Types.ts';

export class MissionManager {
  current: MissionStep = {
    id: 'orphanage_theresa',
    title: 'Morning at the Orphanage',
    description: 'Step into the hallway and speak with Sister Theresa.',
    progress: 0,
    target: 1,
    completed: false,
  };

  onUpdate?: (step: MissionStep, justCompleted?: boolean) => void;

  setMission(id: string, title: string, description: string, target = 1): void {
    this.current = { id, title, description, progress: 0, target, completed: false };
    this.onUpdate?.(this.current, false);
  }

  advance(amount = 1): void {
    if (this.current.completed) return;
    this.current.progress = Math.min(this.current.target, this.current.progress + amount);
    if (this.current.progress >= this.current.target) {
      this.current.completed = true;
      this.onUpdate?.(this.current, true);
    } else {
      this.onUpdate?.(this.current, false);
    }
  }
}

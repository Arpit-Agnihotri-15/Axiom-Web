import type { DialogueChoice, DialogueNode } from '../core/Types.ts';

export class DialogueSystem {
  private nodes = new Map<string, DialogueNode>();
  private current: DialogueNode | null = null;
  private onComplete?: () => void;

  onNodeChange?: (node: DialogueNode | null) => void;
  onCue?: () => void;

  isActive(): boolean {
    return this.current !== null;
  }

  start(script: DialogueNode[], startId: string, onComplete?: () => void): void {
    this.nodes.clear();
    for (const n of script) this.nodes.set(n.id, n);
    this.onComplete = onComplete;
    this.goTo(startId);
  }

  advance(): void {
    if (!this.current) return;
    if (this.current.choices && this.current.choices.length > 0) return;
    const nextId = this.current.nextId ?? null;
    this.current.onExit?.();
    this.goTo(nextId);
  }

  choose(index: number): void {
    if (!this.current?.choices) return;
    const choice: DialogueChoice | undefined = this.current.choices[index];
    if (!choice) return;
    this.current.onExit?.();
    choice.onSelect?.();
    this.goTo(choice.nextId);
  }

  private goTo(id: string | null): void {
    if (!id) {
      this.current = null;
      this.onNodeChange?.(null);
      const cb = this.onComplete;
      this.onComplete = undefined;
      cb?.();
      return;
    }
    const next = this.nodes.get(id) ?? null;
    this.current = next;
    if (next) {
      this.onCue?.();
      next.onEnter?.();
    }
    this.onNodeChange?.(next);
    if (!next) {
      const cb = this.onComplete;
      this.onComplete = undefined;
      cb?.();
    }
  }
}

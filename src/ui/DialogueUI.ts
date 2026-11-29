import type { DialogueNode } from '../core/Types.ts';
import { DialogueSystem } from '../systems/DialogueSystem.ts';

export class DialogueUI {
  private root = document.getElementById('dialogue-panel')!;
  private speakerEl = document.getElementById('dialogue-speaker')!;
  private textEl = document.getElementById('dialogue-text')!;
  private choicesEl = document.getElementById('dialogue-choices')!;
  private hintEl = document.getElementById('dialogue-hint')!;
  private currentNode: DialogueNode | null = null;

  constructor(private system: DialogueSystem) {
    this.system.onNodeChange = (node) => this.render(node);

    this.root.addEventListener('click', (e) => {
      if ((e.target as HTMLElement).closest('button')) return;
      if (this.currentNode && (!this.currentNode.choices || this.currentNode.choices.length === 0)) {
        this.system.advance();
      }
    });

    window.addEventListener('keydown', (e) => {
      if (!this.currentNode) return;
      if (this.currentNode.choices && this.currentNode.choices.length > 0) {
        if (e.key === '1') this.system.choose(0);
        if (e.key === '2') this.system.choose(1);
        if (e.key === '3') this.system.choose(2);
      } else if (e.code === 'Space' || e.key === 'Enter' || e.key.toLowerCase() === 'e') {
        e.preventDefault();
        this.system.advance();
      }
    });
  }

  private render(node: DialogueNode | null): void {
    this.currentNode = node;
    if (!node) {
      this.root.classList.add('hidden');
      this.choicesEl.innerHTML = '';
      return;
    }

    this.root.classList.remove('hidden');
    this.speakerEl.textContent = node.speaker;
    this.speakerEl.style.color = node.speakerColor ?? '#fbbf24';
    this.textEl.textContent = node.text;
    this.choicesEl.innerHTML = '';

    if (node.choices && node.choices.length > 0) {
      this.hintEl.classList.add('hidden');
      node.choices.forEach((c, idx) => {
        const btn = document.createElement('button');
        btn.className = 'dialogue-choice-btn';
        btn.textContent = `[${idx + 1}] ${c.label}`;
        btn.addEventListener('click', () => this.system.choose(idx));
        this.choicesEl.appendChild(btn);
      });
    } else {
      this.hintEl.classList.remove('hidden');
    }
  }
}

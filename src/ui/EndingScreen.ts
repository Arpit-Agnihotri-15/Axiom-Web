import type { Attributes } from '../core/Types.ts';

export class EndingScreen {
  private root = document.getElementById('ending-screen')!;
  private statsEl = document.getElementById('ending-stats')!;

  constructor(onReplay: () => void, onContinue: () => void) {
    document.getElementById('ending-replay-btn')?.addEventListener('click', () => {
      this.hide();
      onReplay();
    });
    document.getElementById('ending-explore-btn')?.addEventListener('click', () => {
      this.hide();
      onContinue();
    });
  }

  show(stats: Attributes, cluesCount: number): void {
    this.statsEl.innerHTML = `
      <div><span>LEVEL</span><strong>${stats.level}</strong></div>
      <div><span>OFFENCE</span><strong>${stats.offence}</strong></div>
      <div><span>MAGIC</span><strong>${stats.magic}</strong></div>
      <div><span>DEFENCE</span><strong>${stats.defence}</strong></div>
      <div><span>CLUES</span><strong>${cluesCount}/4</strong></div>
      <div><span>BLESSING</span><strong>${stats.blessed ? 'RYU EMBER' : 'NONE'}</strong></div>
    `;
    this.root.classList.remove('hidden');
  }

  hide(): void {
    this.root.classList.add('hidden');
  }
}

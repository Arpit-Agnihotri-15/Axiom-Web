import type { AudioManager } from '../audio/AudioManager.ts';
import type { SceneId } from '../core/Types.ts';

export class PauseMenu {
  private root = document.getElementById('pause-menu')!;
  private muteBtn = document.getElementById('pause-mute-btn')!;
  private volSlider = document.getElementById('pause-vol-slider') as HTMLInputElement;
  private open = false;

  onToggle?: (paused: boolean) => void;
  onChapterJump?: (scene: SceneId) => void;
  onReturnTitle?: () => void;

  constructor(private audio: AudioManager) {
    document.getElementById('pause-resume-btn')?.addEventListener('click', () => this.setOpen(false));
    document.getElementById('pause-title-btn')?.addEventListener('click', () => {
      this.setOpen(false);
      this.onReturnTitle?.();
    });

    this.muteBtn.addEventListener('click', () => {
      this.audio.setMuted(!this.audio.isMuted());
      this.muteBtn.textContent = this.audio.isMuted() ? 'Audio: MUTED' : 'Audio: ON';
    });

    this.volSlider.addEventListener('input', () => {
      this.audio.setVolume(Number(this.volSlider.value));
    });

    document.querySelectorAll<HTMLButtonElement>('[data-jump-scene]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const scene = btn.dataset.jumpScene as SceneId;
        this.setOpen(false);
        this.onChapterJump?.(scene);
      });
    });

    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        this.setOpen(!this.open);
      }
    });
  }

  isOpen(): boolean {
    return this.open;
  }

  setOpen(next: boolean): void {
    this.open = next;
    this.root.classList.toggle('hidden', !next);
    this.onToggle?.(next);
  }
}

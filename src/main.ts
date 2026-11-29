import './styles/main.css';
import { Game } from './core/Game.ts';

const container = document.getElementById('game-container')!;
const loadingOverlay = document.getElementById('loading-overlay')!;
const loadingStatus = document.getElementById('loading-status')!;
const loadingBar = document.getElementById('loading-bar-fill')!;
const titleScreen = document.getElementById('title-screen')!;
const playBtn = document.getElementById('btn-start-game')!;

const game = new Game(container);

game
  .init((msg, pct) => {
    loadingStatus.textContent = msg;
    loadingBar.style.width = `${pct}%`;
  })
  .then(() => {
    loadingOverlay.classList.add('hidden');
  })
  .catch((err) => {
    console.error('AXIOM initialization failed:', err);
    loadingStatus.textContent = `Load error: ${err instanceof Error ? err.message : String(err)}`;
  });

playBtn.addEventListener('click', async () => {
  titleScreen.classList.add('hidden');
  await game.startNewGame();
});

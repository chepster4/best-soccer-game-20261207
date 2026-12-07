// main.js — entry point for the soccer game.
// Boots the world, runs a fixed-step loop, and handles the deterministic
// screenshot mode (?shot=start|play|end&seed=N), which stages one scene,
// renders it once and stops.

import { CANVAS_WIDTH, CANVAS_HEIGHT, makeCrowdDots } from './pitch.js';
import { GameInput } from './input.js';
import { GameAudio } from './audio.js';
import { createWorld, startMatch, updateMatch } from './match.js';
import { updatePlayers } from './players.js';
import { drawGame } from './render.js';
import { applyShotScene } from './shots.js';
import { makeSeededRandom } from './random.js';

const FIXED_STEP = 1 / 60;

function readQuery() {
  const params = new URLSearchParams(window.location.search);
  return {
    shot: params.get('shot'),
    seed: Number(params.get('seed') || '1') || 1,
  };
}

function main() {
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const query = readQuery();
  const seed = query.seed;
  const world = createWorld(seed);
  world.audio = new GameAudio();
  const input = new GameInput(canvas);
  const crowdDots = makeCrowdDots(makeSeededRandom(seed));
  // Debug hook for local play-testing (read-only state inspection).
  window.__soccerWorld = world;

  // Deterministic screenshot mode: stage the scene, draw one frame, stop.
  if (query.shot) {
    applyShotScene(world, query.shot);
    drawGame(ctx, world, crowdDots);
    document.title = `Jepara United vs Bandengan FC — shot ${query.shot}`;
    return;
  }

  let lastTime = performance.now();
  let accumulator = 0;

  function frame(now) {
    const elapsed = Math.min(0.1, (now - lastTime) / 1000);
    lastTime = now;
    accumulator += elapsed;

    if (input.anyGesture) world.audio.unlock();

    // Menu and full-time buttons. Clicks are only consumed here on menu
    // screens; during play they belong to updateMatch (pass to a teammate).
    if (world.phase === 'menu' || world.phase === 'fulltime') {
      for (const click of input.takeClicks()) {
        const button = world.menuButton;
        if (button && click.x >= button.x && click.x <= button.x + button.width &&
            click.y >= button.y && click.y <= button.y + button.height) {
          world.audio.playClick();
          startMatch(world);
          input.endFrame();
          requestAnimationFrame(frame);
          return;
        }
      }
    }

    if (world.phase === 'menu' && input.startPressed()) {
      world.audio.playClick();
      startMatch(world);
    }
    if (world.phase === 'fulltime' && (input.restartPressed() || input.startPressed())) {
      startMatch(world);
    }
    if (world.phase === 'play' && input.restartPressed()) {
      startMatch(world);
    }

    while (accumulator >= FIXED_STEP) {
      if (world.phase === 'play') updatePlayers(world, FIXED_STEP, input);
      updateMatch(world, FIXED_STEP, input);
      accumulator -= FIXED_STEP;
    }
    input.endFrame();
    drawGame(ctx, world, crowdDots);
    requestAnimationFrame(frame);
  }

  requestAnimationFrame(frame);
}

main();

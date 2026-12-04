// Boot and the one loop: input is read every frame, the clock advances in fixed 1/60 s
// steps (several in a slow frame, none in a fast one), and the renderer paints what is
// there. The game moves between three screens: title, play and the final results.
//
// ?seed=N fixes the dealt words. ?shot=start|play|end (with &seed=N) stages that scene
// instead of running the loop, paints it twice and sets window.__shotReady for a
// screenshot.
import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createGame, eraseLetter, isDone, skipRound, submitGuess, tickGame, typeLetter, useHint } from './blend.js';
import { ACTION_HINT, ACTION_RESTART, ACTION_SKIP, ACTION_START, ACTION_SUBMIT, createInput } from './input.js';
import { SCREEN_END, SCREEN_PLAY, SCREEN_TITLE, createRenderer } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const game = createGame(createRandom(seed));
const renderer = createRenderer(canvas);

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function runShot(name) {
  let scene;
  try {
    scene = stageShot(name, game);
  } catch (err) {
    window.__shotError = String(err?.message ?? err);
    return;
  }
  let painted = 0;
  function paint() {
    try {
      renderer.draw(game, scene.screen, scene.best);
    } catch (err) {
      window.__shotError = String(err?.message ?? err);
      return;
    }
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  // Screen readers (and anyone watching the page's text) hear the screen changes.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    const fresh = createGame(createRandom(Math.floor(Math.random() * 4294967296)));
    Object.assign(game, fresh);
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce('Playing. Ten rounds, twenty seconds each.');
  }

  function endGame() {
    screen = SCREEN_END;
    if (game.score > best) {
      best = game.score;
      saveBest(best);
    }
    announce(`Finished. Score ${game.score}. Best ${best}.`);
  }

  function handleActions() {
    const actions = input.takeActions();
    if (screen === SCREEN_TITLE && (actions & ACTION_START)) {
      startGame();
      return;
    }
    if (screen === SCREEN_END && (actions & (ACTION_START | ACTION_RESTART))) {
      startGame();
      return;
    }
    if (screen !== SCREEN_PLAY) return;
    if (actions & ACTION_RESTART) startGame();
    else if (actions & ACTION_HINT) useHint(game);
    else if (actions & ACTION_SKIP) skipRound(game);
    else if (actions & ACTION_SUBMIT) submitGuess(game);
  }

  function handleTyped() {
    for (const letter of input.takeTyped()) {
      if (letter === '\b') eraseLetter(game);
      else if (screen === SCREEN_PLAY) typeLetter(game, letter);
    }
  }

  function step() {
    if (screen !== SCREEN_PLAY) return;
    tickGame(game, STEP);
    if (isDone(game)) endGame();
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    handleTyped();
    if (screen === SCREEN_PLAY) {
      while (accumulator >= STEP && screen === SCREEN_PLAY) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(game, screen, best);
  }

  // Leaving the tab pauses the clock rather than letting rounds run out unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) accumulator = 0;
  });

  announce('Blend Lab. Press Enter or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();

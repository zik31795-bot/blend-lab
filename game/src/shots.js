// The screenshot scenes behind ?shot=start|play|end. Each one plays the real rules forward
// from a fresh game, so the frame is what a short game really looks like, and the same seed
// always gives the same frame. The autopilot here is deliberately mixed: it gets some
// blends right, misses one and skips another, so the end screen shows a real spread.

import { SCREEN_END, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { currentWord, isDone, skipRound, submitGuess, tickGame, typeLetter } from './blend.js';

/** Seconds of reveal to step past after a round ends. */
const REVEAL_STEP = 2;
/** The clock the play scene shows, frozen mid-round. */
const PLAY_TIME_LEFT = 12.4;

/** Type a whole word into the answer, letter by letter. */
function typeWord(game, word) {
  for (const letter of word) typeLetter(game, letter);
}

/** The current blend, typed correctly. */
function answerCorrectly(game) {
  typeWord(game, currentWord(game).blend);
  submitGuess(game);
  tickGame(game, REVEAL_STEP);
}

/** One wrong guess (the blend rotated by one letter), then the right one. */
function missThenAnswer(game) {
  const blend = currentWord(game).blend;
  typeWord(game, blend.slice(1) + blend[0]);
  submitGuess(game);
  typeWord(game, blend);
  submitGuess(game);
  tickGame(game, REVEAL_STEP);
}

/** Let the clock run out on this round. */
function runOutOfTime(game) {
  tickGame(game, 25);
  tickGame(game, REVEAL_STEP);
}

/**
 * Set `game` to the named scene (start, play or end; any other name is start) and return
 * the screen to draw over it and the best score to show.
 */
export function stageShot(name, game) {
  if (name !== 'play' && name !== 'end') return { screen: SCREEN_TITLE, best: 0 };

  if (name === 'play') {
    answerCorrectly(game);
    // Round two, mid-retry: one wrong guess already marked, two letters of the next
    // try typed, clock half gone — the feedback is on screen, not just the question.
    const blend = currentWord(game).blend;
    typeWord(game, blend.slice(1) + blend[0]);
    submitGuess(game);
    typeWord(game, blend.slice(0, 2));
    game.timeLeft = PLAY_TIME_LEFT;
    return { screen: SCREEN_PLAY, best: game.score };
  }

  // End: a full game with a mix of right, wrong, skipped and timed-out rounds.
  answerCorrectly(game);
  missThenAnswer(game);
  skipRound(game);
  tickGame(game, REVEAL_STEP);
  answerCorrectly(game);
  runOutOfTime(game);
  answerCorrectly(game);
  missThenAnswer(game);
  answerCorrectly(game);
  skipRound(game);
  tickGame(game, REVEAL_STEP);
  answerCorrectly(game);
  if (!isDone(game)) {
    // A safety net: keep answering until the game ends, however the mix above lands.
    while (!isDone(game)) answerCorrectly(game);
  }
  return { screen: SCREEN_END, best: game.score };
}

// The rules of Blend Lab, with no drawing in it: dealing rounds, the clock, guesses and
// their per-letter feedback, hints, streaks and the score. The renderer only reads this
// state; it never decides a rule.

import { GRADE_CUT, ROUNDS, ROUND_SECONDS, SCORE } from './config.js';
import { dealWords } from './words.js';

/** How long the answer stays on screen after a round ends, in seconds. */
const REVEAL_SECONDS = 1.8;

/** A mark for one letter of a wrong guess, Wordle-style. */
export const MARK_RIGHT = 'right';
export const MARK_ELSEWHERE = 'elsewhere';
export const MARK_MISS = 'miss';

export function createGame(random) {
  const words = dealWords(random, ROUNDS);
  return {
    words,
    round: 0,
    score: 0,
    streak: 0,
    bestStreak: 0,
    correct: 0,
    phase: 'guess',
    revealTimer: 0,
    timeLeft: ROUND_SECONDS,
    typed: '',
    revealed: new Set(),
    hintsUsed: 0,
    lastGuess: null,
    message: '',
    roundPoints: 0,
    results: [],
  };
}

export function currentWord(game) {
  return game.words[game.round];
}

/** The letters on screen: hint-revealed letters locked in place, typed letters in their own places. */
export function displayLetters(game) {
  const word = currentWord(game);
  return word.blend.split('').map((letter, i) => (game.revealed.has(i) ? letter : (game.typed[i] ?? '')));
}

function markGuess(guess, answer) {
  const marks = new Array(guess.length).fill(MARK_MISS);
  const spare = {};
  for (let i = 0; i < answer.length; i += 1) {
    if (guess[i] === answer[i]) marks[i] = MARK_RIGHT;
    else spare[answer[i]] = (spare[answer[i]] ?? 0) + 1;
  }
  for (let i = 0; i < guess.length; i += 1) {
    if (marks[i] === MARK_RIGHT) continue;
    if (spare[guess[i]] > 0) {
      marks[i] = MARK_ELSEWHERE;
      spare[guess[i]] -= 1;
    }
  }
  return marks;
}

function finishRound(game, points, note) {
  const word = currentWord(game);
  game.results.push({ blend: word.blend, points, note });
  game.roundPoints = points;
  game.phase = 'reveal';
  game.revealTimer = REVEAL_SECONDS;
}

function nextRound(game) {
  game.round += 1;
  game.typed = '';
  game.revealed = new Set();
  game.hintsUsed = 0;
  game.lastGuess = null;
  game.message = '';
  game.roundPoints = 0;
  game.timeLeft = ROUND_SECONDS;
  game.phase = 'guess';
}

export function typeLetter(game, letter) {
  if (game.phase !== 'guess') return;
  if (game.typed.length < currentWord(game).blend.length) game.typed += letter;
}

export function eraseLetter(game) {
  if (game.phase !== 'guess') return;
  game.typed = game.typed.slice(0, -1);
}

export function submitGuess(game) {
  if (game.phase !== 'guess') return;
  const word = currentWord(game);
  if (game.typed.length < word.blend.length) {
    game.message = `Type the whole word — ${word.blend.length - game.typed.length} letter${word.blend.length - game.typed.length === 1 ? '' : 's'} to go.`;
    return;
  }
  // The guess is the typed word, with hint-revealed positions forced to their letters.
  const letters = word.blend.split('');
  for (let i = 0; i < letters.length; i += 1) if (!game.revealed.has(i)) letters[i] = game.typed[i];
  const guess = letters.join('');
  if (guess === word.blend) {
    const earned = SCORE.base + Math.round(game.timeLeft) * SCORE.perSecondLeft + game.streak * SCORE.perStreak;
    game.score += earned;
    game.streak += 1;
    game.bestStreak = Math.max(game.bestStreak, game.streak);
    game.correct += 1;
    game.message = '';
    finishRound(game, earned, `+${earned} — ${word.blend}!`);
    return;
  }
  game.lastGuess = { text: guess, marks: markGuess(guess, word.blend) };
  game.streak = 0;
  game.typed = '';
  const right = game.lastGuess.marks.filter((mark) => mark === MARK_RIGHT).length;
  game.message = right === 0
    ? 'Not quite — no letter in the right place yet.'
    : `Not quite — ${right} letter${right === 1 ? '' : 's'} in the right place.`;
}

export function useHint(game) {
  if (game.phase !== 'guess') return;
  const word = currentWord(game);
  if (game.hintsUsed >= SCORE.maxHintsPerRound) {
    game.message = 'No hints left this round.';
    return;
  }
  if (game.revealed.size >= word.blend.length - 2) {
    game.message = 'Almost there — no hint needed.';
    return;
  }
  for (let i = 0; i < word.blend.length; i += 1) {
    if (!game.revealed.has(i)) {
      game.revealed.add(i);
      break;
    }
  }
  game.hintsUsed += 1;
  game.score = Math.max(0, game.score - SCORE.hintCost);
  game.message = `Hint: −${SCORE.hintCost} points.`;
}

export function skipRound(game) {
  if (game.phase !== 'guess') return;
  game.streak = 0;
  finishRound(game, 0, 'Skipped — the answer was shown.');
}

export function tickGame(game, dt) {
  if (game.phase === 'reveal') {
    game.revealTimer -= dt;
    if (game.revealTimer <= 0) {
      if (game.round + 1 >= ROUNDS) game.phase = 'done';
      else nextRound(game);
    }
    return;
  }
  if (game.phase !== 'guess') return;
  game.timeLeft -= dt;
  if (game.timeLeft <= 0) {
    game.timeLeft = 0;
    game.streak = 0;
    finishRound(game, 0, 'Time ran out.');
  }
}

export function isDone(game) {
  return game.phase === 'done';
}

export function gradeFor(score) {
  if (score >= GRADE_CUT.S) return 'S';
  if (score >= GRADE_CUT.A) return 'A';
  if (score >= GRADE_CUT.B) return 'B';
  if (score >= GRADE_CUT.C) return 'C';
  return 'D';
}

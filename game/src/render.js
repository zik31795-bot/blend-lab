// Everything the player sees, drawn on one canvas: the title screen with the rules, the
// play screen with the two source words, the answer tiles and the feedback, and the final
// results. It only reads game state; it never changes it. It also owns the clickable
// buttons, so input can ask which button a click landed on.

import { FONT, PALETTE, ROUNDS, ROUND_SECONDS, SCORE, VIEW } from './config.js';
import { MARK_ELSEWHERE, MARK_RIGHT, currentWord, displayLetters, gradeFor } from './blend.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_END = 'end';

/** The buttons on screen right now, as { id, x, y, w, h } in logical pixels. */
let buttons = [];
export function currentButtons() {
  return buttons;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, value, x, y, size, color, weight = 600, align = 'center') {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(value, x, y);
}

function wrapText(ctx, value, x, y, maxWidth, size, color, lineHeight) {
  ctx.fillStyle = color;
  ctx.font = `500 ${size}px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const words = value.split(' ');
  const lines = [''];
  for (const word of words) {
    const trial = lines[lines.length - 1] ? `${lines[lines.length - 1]} ${word}` : word;
    if (ctx.measureText(trial).width > maxWidth && lines[lines.length - 1]) lines.push(word);
    else lines[lines.length - 1] = trial;
  }
  const startY = y - ((lines.length - 1) * lineHeight) / 2;
  lines.forEach((line, i) => ctx.fillText(line, x, startY + i * lineHeight));
}

function drawButton(ctx, id, label, x, y, w, h, fill, labelColor = PALETTE.buttonText) {
  roundRect(ctx, x, y, w, h, 14);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.stroke();
  text(ctx, label, x + w / 2, y + h / 2 + 1, 24, labelColor, 700);
  buttons.push({ id, x, y, w, h });
}

function drawBackdrop(ctx) {
  const gradient = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  gradient.addColorStop(0, PALETTE.backdrop);
  gradient.addColorStop(1, PALETTE.backdropDeep);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  // Faint giant letters drifting in the background, the game's own decoration.
  ctx.fillStyle = 'rgba(255,255,255,0.045)';
  ctx.font = `900 200px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('Aa', 36, 120);
  ctx.fillText('Zz', 1060, 700);
  ctx.fillText('?', 1150, 430);
}

function drawTile(ctx, x, y, size, letter, fill, edge, color = PALETTE.text) {
  roundRect(ctx, x, y, size, size, 10);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = edge;
  ctx.stroke();
  if (letter) text(ctx, letter, x + size / 2, y + size / 2 + 2, Math.round(size * 0.62), color, 800);
}

function drawTitle(ctx, game, best) {
  drawBackdrop(ctx);
  text(ctx, '🧪 BLEND LAB', 640, 108, 92, PALETTE.accent, 900);
  text(ctx, 'Two words walk into a blender. Guess what comes out.', 640, 178, 28, PALETTE.text, 600);

  // A worked example, so the twist is visible before the first round.
  const example = ['S', 'M', 'O', 'G'];
  const tile = 64;
  const total = example.length * tile + 3 * 10;
  let x = 640 - total / 2;
  text(ctx, 'SMOKE  +  FOG  =', 640, 248, 34, PALETTE.muted, 700);
  example.forEach((letter) => {
    drawTile(ctx, x, 278, tile, letter, PALETTE.good, PALETTE.good);
    x += tile + 10;
  });
  text(ctx, 'SMOG — hazy city air', 640, 372, 24, PALETTE.muted, 500);

  // The rules, the controls and the twist, all on this screen.
  roundRect(ctx, 190, 412, 900, 218, 20);
  ctx.fillStyle = PALETTE.panel;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.stroke();
  text(ctx, 'HOW TO PLAY', 640, 444, 26, PALETTE.accent, 800);
  const rules = [
    'Each round blends two words into one — read both clues, type the blend.',
    '10 rounds, 20 seconds each. Right answer: 100 points + time bonus + streak bonus.',
    'Wrong guess? Each letter is marked: green right place, amber in the word, grey not in it.',
    'H costs 15 points and reveals a letter. S skips the round. The twist: the blend is',
    'always hiding inside its two parents — spot the overlap and the word builds itself.',
  ];
  rules.forEach((line, i) => text(ctx, line, 640, 482 + i * 26, 19, PALETTE.text, 500));
  text(ctx, 'Type letters · Enter to submit · H hint · S skip · R restart', 640, 662, 22, PALETTE.muted, 600);

  buttons = [];
  drawButton(ctx, 'start', '▶  START BLENDING', 490, 686, 300, 64, PALETTE.button);
  if (best > 0) text(ctx, `Best score: ${best}`, 640, 772, 22, PALETTE.accent, 700);
}

function drawPlay(ctx, game) {
  drawBackdrop(ctx);
  const word = currentWord(game);
  const cx = 640;

  // Header: round, score, streak.
  text(ctx, `ROUND ${game.round + 1} / ${ROUNDS}`, 170, 44, 26, PALETTE.text, 800, 'left');
  text(ctx, `SCORE  ${game.score}`, 640, 44, 30, PALETTE.accent, 800);
  text(ctx, game.streak > 1 ? `🔥 STREAK ×${game.streak}` : `STREAK ×${game.streak}`, 1110, 44, 26, game.streak > 1 ? PALETTE.near : PALETTE.muted, 800, 'right');

  // Timer bar.
  const barW = 900;
  const fraction = Math.max(0, game.timeLeft / ROUND_SECONDS);
  roundRect(ctx, cx - barW / 2, 72, barW, 16, 8);
  ctx.fillStyle = PALETTE.slot;
  ctx.fill();
  roundRect(ctx, cx - barW / 2, 72, barW * fraction, 16, 8);
  ctx.fillStyle = fraction > 0.5 ? PALETTE.good : fraction > 0.25 ? PALETTE.near : PALETTE.bad;
  ctx.fill();
  text(ctx, `${Math.ceil(game.timeLeft)}s`, cx + barW / 2 + 44, 80, 24, PALETTE.text, 700, 'left');

  // The two source words, as cards, with a plus and an equals between them.
  const cardW = 430;
  const cardH = 150;
  const cardY = 118;
  roundRect(ctx, 90, cardY, cardW, cardH, 18);
  ctx.fillStyle = PALETTE.cardA;
  ctx.fill();
  text(ctx, word.a, 305, cardY + 48, 44, '#ffffff', 900);
  wrapText(ctx, word.aDef, 305, cardY + 108, cardW - 36, 20, '#ffe3ec', 26);
  roundRect(ctx, 760, cardY, cardW, cardH, 18);
  ctx.fillStyle = PALETTE.cardB;
  ctx.fill();
  text(ctx, word.b, 975, cardY + 48, 44, '#ffffff', 900);
  wrapText(ctx, word.bDef, 975, cardY + 108, cardW - 36, 20, '#e2fbff', 26);
  text(ctx, '+', 640, cardY + 75, 64, PALETTE.accent, 900);

  // The blend's own clue, the thing the player is really guessing.
  text(ctx, `Clue: ${word.clue}`, 640, 306, 26, PALETTE.text, 600);

  // Answer tiles: revealed letters locked in, typed letters filling the open slots.
  const letters = displayLetters(game);
  const tile = 66;
  const gap = 10;
  const total = letters.length * tile + (letters.length - 1) * gap;
  let x = cx - total / 2;
  const tileY = 340;
  letters.forEach((letter, i) => {
    const revealed = game.revealed.has(i);
    drawTile(ctx, x, tileY, tile, letter, revealed ? PALETTE.accent : PALETTE.slot, revealed ? PALETTE.accent : PALETTE.slotEdge, revealed ? '#3a2b00' : PALETTE.text);
    x += tile + gap;
  });
  text(ctx, `${letters.length} letters`, 640, tileY + tile + 26, 20, PALETTE.muted, 600);

  // The last wrong guess, with per-letter marks, or the round's message.
  const feedbackY = 486;
  if (game.phase === 'reveal') {
    text(ctx, game.roundPoints > 0 ? `✓ ${game.results[game.results.length - 1].note}` : `✗ ${currentWord(game).blend} — ${game.results[game.results.length - 1].note}`, 640, feedbackY, 34, game.roundPoints > 0 ? PALETTE.good : PALETTE.bad, 800);
    text(ctx, game.roundPoints > 0 ? 'Nice blending!' : `The blend was ${currentWord(game).blend}.`, 640, feedbackY + 44, 24, PALETTE.muted, 600);
  } else if (game.lastGuess) {
    const marks = game.lastGuess.marks;
    const small = 44;
    const w = marks.length * small + (marks.length - 1) * 8;
    let gx = cx - w / 2;
    marks.forEach((mark, i) => {
      const fill = mark === MARK_RIGHT ? PALETTE.good : mark === MARK_ELSEWHERE ? PALETTE.near : '#4a4468';
      drawTile(ctx, gx, feedbackY - small / 2, small, game.lastGuess.text[i], fill, fill, mark === MARK_ELSEWHERE ? '#3a2b00' : PALETTE.text);
      gx += small + 8;
    });
    text(ctx, game.message, 640, feedbackY + 52, 24, PALETTE.near, 600);
  } else if (game.message) {
    text(ctx, game.message, 640, feedbackY, 26, PALETTE.near, 600);
  } else {
    text(ctx, 'Type the blended word…', 640, feedbackY, 26, PALETTE.muted, 500);
  }

  // Buttons and the control line.
  buttons = [];
  drawButton(ctx, 'hint', `HINT  (−${SCORE.hintCost})`, 330, 580, 220, 56, PALETTE.panelEdge);
  drawButton(ctx, 'submit', 'SUBMIT  (Enter)', 560, 580, 220, 56, PALETTE.button);
  drawButton(ctx, 'skip', 'SKIP  (S)', 790, 580, 160, 56, PALETTE.panelEdge);
  text(ctx, `Hints used: ${game.hintsUsed}/${SCORE.maxHintsPerRound}   ·   Type letters · Enter submit · H hint · S skip`, 640, 668, 22, PALETTE.muted, 600);

  // Round dots.
  for (let i = 0; i < ROUNDS; i += 1) {
    ctx.beginPath();
    ctx.arc(640 - (ROUNDS - 1) * 16 + i * 32, 716, 8, 0, Math.PI * 2);
    ctx.fillStyle = i < game.round ? PALETTE.good : i === game.round ? PALETTE.accent : PALETTE.slotEdge;
    ctx.fill();
  }
}

function drawEnd(ctx, game, best) {
  drawBackdrop(ctx);
  const grade = gradeFor(game.score);
  text(ctx, 'BLEND COMPLETE!', 640, 96, 64, PALETTE.accent, 900);
  text(ctx, `You blended ${game.correct} of ${ROUNDS} words`, 640, 156, 28, PALETTE.text, 600);

  // The grade and the score, big enough to read at a glance.
  roundRect(ctx, 440, 196, 400, 190, 24);
  ctx.fillStyle = PALETTE.panel;
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.stroke();
  text(ctx, grade, 640, 268, 92, grade === 'S' ? PALETTE.accent : PALETTE.good, 900);
  text(ctx, `SCORE  ${game.score}`, 640, 348, 34, PALETTE.text, 800);
  text(ctx, `Best score: ${best}   ·   Best streak: ×${game.bestStreak}`, 640, 428, 24, PALETTE.muted, 600);

  // Every round, what it was and what it paid, in two columns of five.
  const rows = game.results;
  const columns = [
    { x: 300, rows: rows.slice(0, 5) },
    { x: 720, rows: rows.slice(5, 10) },
  ];
  columns.forEach((column) => {
    text(ctx, 'ROUND', column.x, 468, 20, PALETTE.muted, 700, 'left');
    text(ctx, 'BLEND', column.x + 90, 468, 20, PALETTE.muted, 700, 'left');
    text(ctx, 'POINTS', column.x + 300, 468, 20, PALETTE.muted, 700, 'left');
    column.rows.forEach((row, i) => {
      const y = 496 + i * 26;
      const color = row.points > 0 ? PALETTE.text : PALETTE.muted;
      text(ctx, `${rows.indexOf(row) + 1}`, column.x, y, 20, color, 600, 'left');
      text(ctx, row.blend, column.x + 90, y, 20, color, 700, 'left');
      text(ctx, row.points > 0 ? `+${row.points}` : '—', column.x + 300, y, 20, row.points > 0 ? PALETTE.good : PALETTE.muted, 700, 'left');
    });
  });

  buttons = [];
  drawButton(ctx, 'again', '↻  PLAY AGAIN  (R)', 490, 648, 300, 60, PALETTE.button);
  text(ctx, 'Press R or click Play Again for a fresh set of blends.', 640, 736, 20, PALETTE.muted, 500);
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  // Size the drawing buffer to the element, so the scene is painted at full resolution
  // instead of the canvas default of 300x150 stretched by CSS.
  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.max(1, Math.round(canvas.clientWidth * dpr));
    canvas.height = Math.max(1, Math.round(canvas.clientHeight * dpr));
  }
  resize();
  window.addEventListener('resize', resize);
  return {
    draw(game, screen, best) {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      const scale = Math.min(canvas.width / VIEW.width, canvas.height / VIEW.height);
      const offsetX = (canvas.width - VIEW.width * scale) / 2;
      const offsetY = (canvas.height - VIEW.height * scale) / 2;
      ctx.setTransform(scale, 0, 0, scale, offsetX, offsetY);
      if (screen === SCREEN_TITLE) drawTitle(ctx, game, best);
      else if (screen === SCREEN_END) drawEnd(ctx, game, best);
      else drawPlay(ctx, game);
    },
  };
}

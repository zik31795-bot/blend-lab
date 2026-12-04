// Every tuning number and colour in one place. The game draws on a fixed 1280x800 logical
// canvas; the renderer scales it to the window, so no rule below depends on the screen size.

export const VIEW = { width: 1280, height: 800 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** How many blends one game asks for, and how long each round lasts, in seconds. */
export const ROUNDS = 10;
export const ROUND_SECONDS = 20;

/** Scoring: a right answer pays a flat base, plus what is left on the clock, plus the streak. */
export const SCORE = {
  base: 100,
  perSecondLeft: 5,
  perStreak: 10,
  hintCost: 15,
  maxHintsPerRound: 3,
};

/** A wrong guess costs nothing but breaks the streak; a timed-out round pays nothing. */
export const GRADE_CUT = { S: 2200, A: 1700, B: 1200, C: 700 };

export const PALETTE = {
  backdrop: '#171233',
  backdropDeep: '#0f0b24',
  panel: '#241d4d',
  panelEdge: '#4a3f8f',
  cardA: '#ff5d8f',
  cardB: '#22c1c3',
  accent: '#ffc93c',
  good: '#3ddc84',
  near: '#ffb020',
  bad: '#ff5a5a',
  text: '#f6f2ff',
  muted: '#b9b0e6',
  slot: '#2e2560',
  slotEdge: '#6a5bc7',
  button: '#ff5d8f',
  buttonText: '#ffffff',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'blend-lab.best';

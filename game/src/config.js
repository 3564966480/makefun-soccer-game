// Sunset Strikers — every tuning number and colour in one place. The pitch
// is a fixed 1280x720 logical area; the renderer scales it to the window, so
// no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720 };

/** The pitch itself, inside the stands. Goals sit on its left and right edges. */
export const PITCH = { left: 96, top: 96, right: 1184, bottom: 624 };

/** The goal mouth, centred on the pitch's middle line. */
export const GOAL = { halfHeight: 62, depth: 30 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** A match lasts two minutes; the first team to three goals ends it early. */
export const MATCH_SECONDS = 120;
export const WIN_GOALS = 3;

/** Seconds the kickoff countdown and the goal celebration each last. */
export const KICKOFF_SECONDS = 1.2;
export const GOAL_SECONDS = 2.4;

export const BALL = {
  radius: 9,
  friction: 1.35,
  trapSpeed: 300,
  passSpeed: 560,
  shootSpeed: 820,
  shootLift: 210,
  gravity: 520,
};

export const PLAYER = {
  radius: 14,
  baseSpeed: 235,
  keeperSpeed: 215,
  strikerSpeed: 250,
  dribbleFactor: 0.92,
  sprintFactor: 1.35,
  sprintDrain: 30,
  staminaRegen: 14,
  tackleRadius: 19,
  tackleSeconds: 0.35,
  trapRadius: 17,
};

export const TEAMS = {
  home: {
    key: 'home',
    name: 'Amber Foxes',
    short: 'FOX',
    colour: '#f5a623',
    trim: '#7a4a00',
    attackX: 1,
  },
  away: {
    key: 'away',
    name: 'Teal Herons',
    short: 'HER',
    colour: '#2ec4b6',
    trim: '#0b3d39',
    attackX: -1,
  },
};

/** Shirt numbers and names, in formation order: keeper, two defenders, midfield, striker. */
export const SQUADS = {
  home: [
    { role: 'GK', number: 1, name: 'Rook' },
    { role: 'DF', number: 4, name: 'Bram' },
    { role: 'DF', number: 5, name: 'Sable' },
    { role: 'MF', number: 8, name: 'Wren' },
    { role: 'FW', number: 9, name: 'Ash' },
  ],
  away: [
    { role: 'GK', number: 1, name: 'Marlow' },
    { role: 'DF', number: 3, name: 'Pike' },
    { role: 'DF', number: 4, name: 'Reed' },
    { role: 'MF', number: 7, name: 'Fen' },
    { role: 'FW', number: 11, name: 'Skye' },
  ],
};

/** Formation spots as fractions across the pitch, from each team's own goal,
 * in squad order: keeper, defender high, defender low, midfield, striker. */
export const FORMATION = [
  { x: 0.045, y: 0.5 },
  { x: 0.24, y: 0.26 },
  { x: 0.24, y: 0.74 },
  { x: 0.47, y: 0.5 },
  { x: 0.66, y: 0.5 },
];

export const PALETTE = {
  backdrop: '#0d1f14',
  stand: '#14301d',
  grassA: '#3da33d',
  grassB: '#379637',
  line: 'rgba(255,255,255,0.9)',
  net: 'rgba(255,255,255,0.55)',
  post: '#f4f4f4',
  ball: '#f8f8f2',
  ballMark: '#22252a',
  text: '#f2f5ef',
  muted: '#b9c8b4',
  panel: 'rgba(10, 26, 14, 0.92)',
  gold: '#ffd166',
  crowdA: '#e8b4b8',
  crowdB: '#a8c8e8',
  crowdC: '#f2e2a8',
  crowdD: '#c8a8e8',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best result is kept between visits (this browser only). */
export const BEST_KEY = 'sunset-strikers.best';

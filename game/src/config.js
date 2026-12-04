// KESTREL DRIFT — tuning, palette and the seven worlds of the Ember Reach.
// Every number the game balances on lives here so a single read explains the rules.
export const STEP = 1 / 60;
export const WORLD_WIDTH = 3400;
export const WORLD_HEIGHT = 2400;
export const RETURN_WINDOW_SECONDS = 300;
export const BEST_KEY = 'kestrel-drift-best';

// Ship: a survey skiff that drifts, so every burn is a decision.
export const SHIP = {
  radius: 14,
  thrust: 320,
  maxSpeed: 300,
  drag: 0.32,
  fuelMax: 100,
  burnPerSecond: 1.6,
  hullMax: 100,
  surveyRange: 110,
  dockRange: 120,
};

// The asteroid belt: a wide band the chart route must cross to reach the Outer Dark.
export const BELT = { x0: 1480, x1: 1960, count: 48, hitDamage: 10, bounce: 190 };

// Scan pulse: reveals hidden worlds inside its ring.
export const SCAN = { radius: 950, cooldownSeconds: 6, crystalRadius: 2400 };

// Survey: standing close and holding the survey channel.
export const SURVEY = { channelSeconds: 1.4, baseCredits: 40 };

// Station trade at Harborlight.
export const TRADE = { fuelPerCredit: 2, hullPerCredit: 2, fuelPrice: 1, hullPrice: 1 };

// Palette: deep-space indigo, ember orange for the Reach, ice cyan for the far worlds.
export const PALETTE = {
  spaceTop: '#070b1e',
  spaceBottom: '#120a24',
  nebulaEmber: 'rgba(255, 110, 40, 0.10)',
  nebulaIce: 'rgba(80, 190, 255, 0.09)',
  nebulaViolet: 'rgba(150, 90, 255, 0.08)',
  hudPanel: 'rgba(8, 14, 34, 0.82)',
  hudBorder: '#3d5a8a',
  hudText: '#dfe9ff',
  hudDim: '#8fa3c8',
  hudGold: '#ffc857',
  hudDanger: '#ff5d5d',
  hudGood: '#6dff9e',
  ship: '#ffd9a0',
  shipTrim: '#ff7a3c',
};

// The seven worlds. Each one pays credits and changes the next move:
// cryo-ice refines into fuel, crystal doubles the scanner, the relic gives time back,
// Solenne's helium ring lets the skiff scoop fuel inside it.
export const WORLDS = [
  { id: 'veyl', name: 'Veyl', kind: 'cryo-ice', x: 620, y: 520, radius: 64, color: '#aee6ff', ring: false, hidden: false, bonus: 'Cryo-ice refined: +30 fuel', fuel: 30, credits: 40 },
  { id: 'kharis', name: 'Kharis', kind: 'resonant crystal', x: 1080, y: 1750, radius: 56, color: '#c9a7ff', ring: false, hidden: false, bonus: 'Resonant crystal: scanner doubled', credits: 45 },
  { id: 'aurel', name: 'Aurel', kind: "cartographer's relic", x: 2350, y: 560, radius: 58, color: '#ffd27a', ring: false, hidden: true, bonus: "Cartographer's Relic: +45s return window", time: 45, credits: 50 },
  { id: 'solenne', name: 'Solenne', kind: 'helium giant', x: 2890, y: 1560, radius: 96, color: '#ffb37a', ring: true, hidden: false, bonus: 'Helium ring: scoop fuel inside the ring', credits: 45 },
  { id: 'thess', name: 'Thess', kind: 'storm world', x: 2620, y: 2080, radius: 62, color: '#7fe0c3', ring: false, hidden: true, bonus: 'Storm data sold: +60 credits', extraCredits: 60, credits: 40 },
  { id: 'mirrow', name: 'Mirrow', kind: 'mirror desert', x: 3100, y: 420, radius: 52, color: '#f2f2f2', ring: false, hidden: false, bonus: 'Mirror desert mapped: +50 credits', extraCredits: 50, credits: 40 },
  { id: 'dusk', name: 'Duskfall', kind: 'ember world', x: 2050, y: 1150, radius: 70, color: '#ff6a4d', ring: false, hidden: false, bonus: 'Ember vents charted: +50 credits', extraCredits: 50, credits: 40 },
];

export const STATION = { name: 'Harborlight Station', x: 320, y: 1180, radius: 46 };
export const SHIP_START = { x: 320, y: 1290 };

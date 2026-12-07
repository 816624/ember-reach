// Every tuning number and colour for Ember Reach, in one place.
// The play area is a fixed 1280x720 logical screen; the world itself is much
// larger (WORLD) and the camera follows the ship, so no rule below depends on
// the browser window size.

export const VIEW = { width: 1280, height: 720 };

export const WORLD = { width: 5200, height: 3600 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** The expedition clock: 10 minutes to chart the Reach, recover the relic and come home. */
export const MISSION_SECONDS = 600;

/** How many chart targets finish the survey half of the mission. */
export const CHART_TARGET_COUNT = 5;

export const SHIP = {
  radius: 14,
  /** Thrust acceleration, world units per second squared. */
  thrust: 260,
  /** Top speed, world units per second. */
  maxSpeed: 360,
  /** Gentle drag so the ship settles instead of drifting forever. */
  drag: 0.03,
  /** Fuel burned per second of full thrust. */
  fuelPerSecond: 0.9,
  /** Fuel burned by the retro brake, per second. */
  brakeFuelPerSecond: 0.5,
  maxFuel: 100,
  maxHull: 100,
};

/** Fuel, hull and cargo the ship starts with. */
export const START = { fuel: 100, hull: 100, ore: 0, data: 0, credits: 0 };

export const SCAN = {
  /** Base scan reach, world units. The long-range scanner upgrade doubles it. */
  range: 420,
  /** Seconds a scan pulse takes to sweep out and answer. */
  sweepSeconds: 1.2,
  /** Data earned for charting a new world. */
  chartData: 12,
};

export const SURVEY = {
  /** How close the ship must be to land a survey team. */
  range: 150,
  /** Seconds a survey takes, holding F (or the button) near a world. */
  seconds: 3,
};

export const HAZARD = {
  /** Asteroids in the belt between Verdant and Glaciem. */
  count: 42,
  /** Hull lost on a hard asteroid hit (scaled down by a gentle graze). */
  hitDamage: 14,
  /** Seconds of grace after a hit before the next one can hurt. */
  hitGrace: 1.0,
};

export const PICKUP = {
  /** Fuel canisters drifting in the belt and near the station. */
  count: 6,
  fuel: 22,
  radius: 18,
};

/** Credits paid per unit when ore is sold at Solace Station. */
export const ORE_PRICE = 6;
/** Credits paid per unit when data is sold at Solace Station. */
export const DATA_PRICE = 9;

export const UPGRADES = {
  scanner: { name: 'Long-Range Scanner', effect: 'Scan reach doubled' },
  scoop: { name: 'Fuel Scoop', effect: 'Max fuel +40, slow refuel near the star' },
  hull: { name: 'Reinforced Hull', effect: 'Max hull +40, hull patched +40' },
};

export const PALETTE = {
  backdrop: '#04060f',
  nebulaA: '#1a1440',
  nebulaB: '#0d2b3a',
  nebulaC: '#3a0d2e',
  star: '#ffffff',
  panel: '#0a1226',
  panelEdge: '#2a3f66',
  text: '#e8eefc',
  muted: '#93a5c8',
  accent: '#ffb454',
  good: '#5be3a0',
  warn: '#ffb454',
  bad: '#ff6b6b',
  fuel: '#ffb454',
  hull: '#5be3a0',
  data: '#6ec6ff',
  ore: '#e0a458',
  credits: '#f2d06b',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best expedition is kept between visits (this browser only). */
export const BEST_KEY = 'ember-reach.best';

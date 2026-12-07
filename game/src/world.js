// The Ember Reach itself: the star, its worlds, the hidden sites, the belt and
// the ship's expedition state. One step advances the clock, the ship, the scans
// and the surveys, and reports what happened as event flags.

import {
  CHART_TARGET_COUNT,
  HAZARD,
  MISSION_SECONDS,
  PICKUP,
  SCAN,
  SHIP,
  START,
  SURVEY,
  UPGRADES,
  WORLD,
} from './config.js';
import { applyBrake, applyThrust, collideCircle, distanceTo, integrate } from './physics.js';

export const EVENT_NONE = 0;
export const EVENT_SCAN = 1 << 0;
export const EVENT_CHART = 1 << 1;
export const EVENT_SURVEY = 1 << 2;
export const EVENT_PICKUP = 1 << 3;
export const EVENT_HIT = 1 << 4;
export const EVENT_DISCOVER = 1 << 5;
export const EVENT_REFUEL = 1 << 6;
export const EVENT_WIN = 1 << 7;
export const EVENT_OVER = 1 << 8;

const CENTRE = { x: WORLD.width / 2, y: WORLD.height / 2 };

/** A world body: what it is, where it orbits, what it gives and what it hides. */
function body(id, name, kind, orbitR, angle, speed, radius, color, extra = {}) {
  return {
    id,
    name,
    kind,
    orbitR,
    angle,
    speed,
    radius,
    color,
    ring: null,
    desc: '',
    yields: null,
    chartTarget: false,
    hidden: false,
    revealed: false,
    scanned: false,
    surveyed: false,
    upgrade: null,
    ...extra,
  };
}

/** Build the Reach from a seeded generator: same seed, same map. */
export function buildBodies(rng) {
  const bodies = [
    body('ember', 'Ember', 'star', 0, 0, 0, 150, '#ffb454', {
      desc: 'A young orange star. Its light is the Reach’s clock.',
    }),
    body('solace', 'Solace Station', 'station', 480, 0.6, 0.02, 34, '#6ec6ff', {
      desc: 'Home. Refuel, repair and sell ore and data here.',
    }),
    body('cinder', 'Cinder', 'planet', 820, 2.4, 0.012, 58, '#e2574c', {
      desc: 'A lava world, iron-rich basalt under a cracked crust.',
      yields: { ore: 14, data: 4 },
      chartTarget: true,
    }),
    body('verdant', 'Verdant', 'planet', 1180, 4.1, 0.009, 66, '#5be3a0', {
      desc: 'Green seas and cloud bands. Something alive reads on the scopes.',
      yields: { ore: 4, data: 16 },
      chartTarget: true,
    }),
    body('glaciem', 'Glaciem', 'moon', 1520, 1.2, 0.007, 44, '#bfe8ff', {
      desc: 'An ice moon. Crack the ice and the tanks fill again.',
      yields: { ore: 6, data: 8, fuel: 45 },
      chartTarget: true,
    }),
    body('ferrum', 'Ferrum', 'planet', 1640, 5.3, 0.005, 72, '#c98f4e', {
      desc: 'A rust-red iron world, banded with old mining scars.',
      yields: { ore: 18, data: 5 },
      chartTarget: true,
    }),
    body('shroud', 'The Shroud', 'anomaly', 1660, 3.3, 0.004, 90, '#b388ff', {
      desc: 'A violet nebula knot that bends every sensor pointed at it.',
      yields: { ore: 0, data: 20 },
      chartTarget: true,
    }),
    // Hidden sites: the scan is what finds them.
    body('wanderer', 'Derelict Wanderer', 'derelict', 1020, 5.6, 0.008, 30, '#d8d8e8', {
      desc: 'A dead survey ship, adrift for decades. Her scanner still works.',
      hidden: true,
      upgrade: 'scanner',
    }),
    body('cache', 'Supply Cache', 'cache', 1560, 0.2, 0.006, 26, '#f2d06b', {
      desc: 'A supply pod someone left behind: hull plating and a full tank.',
      hidden: true,
      upgrade: 'hull',
    }),
    body('relic', 'Ember Relic', 'relic', 1680, 4.6, 0.003, 40, '#ffd76a', {
      desc: 'A warm, humming shard of the star itself. The reason for the trip.',
      hidden: true,
    }),
  ];
  bodies.find((b) => b.id === 'cinder').ring = { color: '#ff9a7a', width: 90 };
  bodies.find((b) => b.id === 'ferrum').ring = { color: '#8a5a2e', width: 104 };
  bodies.find((b) => b.id === 'shroud').ring = { color: '#7a5cff', width: 140 };

  // The belt: drifting rocks between Verdant and Glaciem.
  const asteroids = [];
  for (let i = 0; i < HAZARD.count; i += 1) {
    const angle = rng.range(0, Math.PI * 2);
    const r = rng.range(1300, 1440);
    asteroids.push({
      x: CENTRE.x + Math.cos(angle) * r,
      y: CENTRE.y + Math.sin(angle) * r,
      vx: rng.range(-14, 14),
      vy: rng.range(-14, 14),
      radius: rng.range(10, 26),
      spin: rng.range(-0.6, 0.6),
      rot: rng.range(0, Math.PI * 2),
      shade: rng.pick(['#8a7a66', '#6e6258', '#9a8a76']),
    });
  }

  // Fuel canisters: a few in the belt, a couple near home.
  const canisters = [];
  for (let i = 0; i < PICKUP.count; i += 1) {
    const nearBelt = i < 4;
    const angle = rng.range(0, Math.PI * 2);
    const r = nearBelt ? rng.range(1300, 1450) : rng.range(560, 760);
    canisters.push({
      x: CENTRE.x + Math.cos(angle) * r,
      y: CENTRE.y + Math.sin(angle) * r,
      taken: false,
      bob: rng.range(0, Math.PI * 2),
    });
  }

  // The background stars, fixed to the world so the parallax reads as depth.
  const stars = [];
  for (let i = 0; i < 420; i += 1) {
    stars.push({
      x: rng.range(0, WORLD.width),
      y: rng.range(0, WORLD.height),
      size: rng.range(0.6, 2.2),
      depth: rng.range(0.25, 1),
      twinkle: rng.range(0, Math.PI * 2),
    });
  }
  const nebulae = [];
  for (let i = 0; i < 7; i += 1) {
    nebulae.push({
      x: rng.range(300, WORLD.width - 300),
      y: rng.range(300, WORLD.height - 300),
      r: rng.range(320, 640),
      hue: rng.pick(['#1a1440', '#0d2b3a', '#3a0d2e', '#12294a']),
    });
  }
  return { bodies, asteroids, canisters, stars, nebulae };
}

/** Where a body is right now: bodies drift slowly around Ember. */
export function bodyPosition(b, time) {
  if (b.kind === 'star') return { x: CENTRE.x, y: CENTRE.y };
  const a = b.angle + b.speed * time;
  return { x: CENTRE.x + Math.cos(a) * b.orbitR, y: CENTRE.y + Math.sin(a) * b.orbitR };
}

/** The fresh expedition: ship at Solace Station, full tanks, empty log. */
export function createState(rng) {
  const map = buildBodies(rng);
  const home = bodyPosition(map.bodies.find((b) => b.id === 'solace'), 0);
  return {
    time: 0,
    clock: MISSION_SECONDS,
    ship: {
      x: home.x + 70,
      y: home.y,
      vx: 0,
      vy: 0,
      angle: 0,
      thrusting: false,
      braking: false,
      fuel: START.fuel,
      hull: START.hull,
      ore: START.ore,
      data: START.data,
      credits: START.credits,
    },
    maxFuel: SHIP.maxFuel,
    maxHull: SHIP.maxHull,
    charted: 0,
    relic: false,
    upgrades: { scanner: false, scoop: false, hull: false },
    log: [],
    scanPulse: null,
    survey: null,
    banner: null,
    bannerTime: 0,
    hitGrace: 0,
    trail: [],
    particles: [],
    navTarget: null,
    won: false,
    over: false,
    overReason: '',
    ...map,
  };
}

export function createWorld(rng) {
  const state = createState(rng);
  return {
    state,
    reset() {
      const fresh = createState(rng);
      for (const key of Object.keys(fresh)) state[key] = fresh[key];
    },
    step,
  };
}

/** Write a line in the expedition log, newest first, at most 8 kept. */
function logLine(state, text) {
  const t = Math.floor(state.time);
  const mm = String(Math.floor(t / 60)).padStart(2, '0');
  const ss = String(t % 60).padStart(2, '0');
  state.log.unshift(`T+${mm}:${ss}  ${text}`);
  if (state.log.length > 8) state.log.length = 8;
}

/** Show a big banner line across the screen for a few seconds. */
function banner(state, text, sub = '') {
  state.banner = { text, sub };
  state.bannerTime = 3.2;
}

/** The scan's reach right now (the upgrade doubles it). */
export function scanRange(state) {
  return state.upgrades.scanner ? SCAN.range * 2 : SCAN.range;
}

/** Bodies the ship can scan from where it is. */
export function scannable(state) {
  const range = scanRange(state);
  return state.bodies.filter((b) => {
    if (b.kind === 'star' || b.scanned) return false;
    if (b.hidden && !b.revealed) {
      // A hidden site only answers a scan that comes close.
      return distanceTo(state.ship, { ...bodyPosition(b, state.time), radius: b.radius }) < range * 0.6;
    }
    return distanceTo(state.ship, { ...bodyPosition(b, state.time), radius: b.radius }) < range + b.radius;
  });
}

/** The nearest body the ship can survey (land on) from where it is. */
export function surveyable(state) {
  let best = null;
  let bestDist = Infinity;
  for (const b of state.bodies) {
    if (b.kind === 'star' || b.kind === 'station') continue;
    if (b.hidden && !b.revealed) continue;
    if (b.surveyed) continue;
    const pos = bodyPosition(b, state.time);
    const d = distanceTo(state.ship, { ...pos, radius: b.radius });
    if (d < SURVEY.range + b.radius && d < bestDist) {
      best = b;
      bestDist = d;
    }
  }
  return best;
}

/** Fire a scan pulse: chart what it finds, reveal what it touches. */
function fireScan(state) {
  const range = scanRange(state);
  state.scanPulse = { x: state.ship.x, y: state.ship.y, r: 0, max: range, t: 0 };
  let found = 0;
  let revealed = 0;
  for (const b of state.bodies) {
    if (b.kind === 'star' || b.scanned) continue;
    const pos = bodyPosition(b, state.time);
    const d = distanceTo(state.ship, { ...pos, radius: b.radius });
    if (b.hidden && !b.revealed) {
      if (d < range * 0.6) {
        b.revealed = true;
        revealed += 1;
        logLine(state, `Something answered the scan: ${b.name}`);
      }
      continue;
    }
    if (d < range + b.radius) {
      b.scanned = true;
      found += 1;
      state.ship.data += SCAN.chartData;
      if (b.chartTarget) {
        state.charted += 1;
        logLine(state, `Charted ${b.name} — ${b.desc}`);
      } else {
        logLine(state, `Scanned ${b.name} — ${b.desc}`);
      }
    }
  }
  if (revealed > 0) {
    banner(state, 'CONTACT!', `${revealed} hidden site${revealed > 1 ? 's' : ''} answered the scan`);
    return EVENT_SCAN | EVENT_DISCOVER;
  }
  if (found > 0) return EVENT_SCAN | EVENT_CHART;
  logLine(state, 'Scan swept empty space. Nothing in reach.');
  return EVENT_SCAN;
}

/** Finish a survey: take the world's yield and, for a derelict or cache, its upgrade. */
function finishSurvey(state, b) {
  b.surveyed = true;
  const y = b.yields ?? { ore: 0, data: 0 };
  state.ship.ore += y.ore ?? 0;
  state.ship.data += y.data ?? 0;
  if (y.fuel) state.ship.fuel = Math.min(state.maxFuel, state.ship.fuel + y.fuel);
  if (b.id === 'relic') {
    state.relic = true;
    logLine(state, 'Recovered the Ember Relic. Bring it home to Solace Station.');
    banner(state, 'EMBER RELIC RECOVERED', 'Return to Solace Station before the clock runs out');
    return EVENT_SURVEY | EVENT_DISCOVER;
  }
  if (b.upgrade) {
    const up = UPGRADES[b.upgrade];
    state.upgrades[b.upgrade] = true;
    if (b.upgrade === 'scoop') state.maxFuel += 40;
    if (b.upgrade === 'hull') {
      state.maxHull += 40;
      state.ship.hull = Math.min(state.maxHull, state.ship.hull + 40);
    }
    logLine(state, `Salvaged ${up.name} — ${up.effect}.`);
    banner(state, up.name.toUpperCase(), up.effect);
    return EVENT_SURVEY | EVENT_DISCOVER;
  }
  logLine(state, `Surveyed ${b.name}: +${y.ore ?? 0} ore, +${y.data ?? 0} data${y.fuel ? `, +${y.fuel} fuel` : ''}.`);
  return EVENT_SURVEY;
}

/** One fixed step of the expedition. `input` carries thrust, brake, scan, survey and nav. */
export function step(state, input, dt) {
  if (state.won || state.over) return EVENT_NONE;
  let events = EVENT_NONE;
  state.time += dt;
  state.clock -= dt;
  if (state.clock <= 0) {
    state.clock = 0;
    state.over = true;
    state.overReason = 'The window closed. The Reach keeps its secrets — for now.';
    return EVENT_OVER;
  }
  const ship = state.ship;
  ship.thrusting = false;
  ship.braking = false;

  // Steering: keyboard thrust, or the autopilot line to a clicked nav target.
  let tx = input.thrustX ?? 0;
  let ty = input.thrustY ?? 0;
  if ((tx === 0 && ty === 0) && state.navTarget) {
    const dx = state.navTarget.x - ship.x;
    const dy = state.navTarget.y - ship.y;
    const dist = Math.hypot(dx, dy);
    const speed = Math.hypot(ship.vx, ship.vy);
    if (dist < 60) {
      state.navTarget = null;
    } else if (speed > 120 && dist < 260) {
      applyBrake(ship, dt);
      ship.fuel = Math.max(0, ship.fuel - SHIP.brakeFuelPerSecond * dt);
    } else {
      tx = dx / dist;
      ty = dy / dist;
    }
  }
  if (ship.fuel > 0 && (tx !== 0 || ty !== 0)) {
    if (applyThrust(ship, tx, ty, dt)) {
      ship.fuel = Math.max(0, ship.fuel - SHIP.fuelPerSecond * dt);
    }
  }
  if (input.brake && ship.fuel > 0) {
    applyBrake(ship, dt);
    ship.fuel = Math.max(0, ship.fuel - SHIP.brakeFuelPerSecond * dt);
  }
  integrate(ship, dt);

  // The exhaust trail, for the drift to read.
  state.trail.unshift({ x: ship.x, y: ship.y });
  if (state.trail.length > 26) state.trail.length = 26;
  if (state.bannerTime > 0) state.bannerTime -= dt;
  if (state.bannerTime <= 0) state.banner = null;
  if (state.hitGrace > 0) state.hitGrace -= dt;

  // Scan pulse sweeping out.
  if (state.scanPulse) {
    state.scanPulse.t += dt;
    state.scanPulse.r = (state.scanPulse.t / SCAN.sweepSeconds) * state.scanPulse.max;
    if (state.scanPulse.t >= SCAN.sweepSeconds) state.scanPulse = null;
  }
  if (input.scan) events |= fireScan(state);

  // Survey: hold near a world and the team works.
  const target = surveyable(state);
  if (input.survey && target) {
    if (!state.survey || state.survey.body !== target) state.survey = { body: target, t: 0 };
    state.survey.t += dt;
    if (state.survey.t >= SURVEY.seconds) {
      events |= finishSurvey(state, target);
      state.survey = null;
    }
  } else {
    state.survey = null;
  }

  // Home: refuel, repair, sell cargo.
  const home = state.bodies.find((b) => b.id === 'solace');
  const homePos = bodyPosition(home, state.time);
  const homeDist = distanceTo(ship, { ...homePos, radius: home.radius });
  if (homeDist < 200) {
    const refuel = Math.min(state.maxFuel - ship.fuel, 30 * dt);
    if (refuel > 0.05) {
      ship.fuel += refuel;
      events |= EVENT_REFUEL;
    }
    ship.hull = Math.min(state.maxHull, ship.hull + 6 * dt);
    if ((ship.ore > 0 || ship.data > 0) && !state.selling) {
      const sale = ship.ore * 6 + ship.data * 9;
      if (sale > 0) {
        ship.credits += sale;
        logLine(state, `Sold cargo at Solace Station: +${sale} credits.`);
        ship.ore = 0;
        ship.data = 0;
      }
    }
    // Coming home with the relic and the chart done wins the expedition.
    if (state.relic && state.charted >= CHART_TARGET_COUNT) {
      state.won = true;
      return events | EVENT_WIN;
    }
  }

  // The fuel scoop: slow refill while close to the star.
  if (state.upgrades.scoop) {
    const starDist = distanceTo(ship, { x: CENTRE.x, y: CENTRE.y, radius: 150 });
    if (starDist < 520) ship.fuel = Math.min(state.maxFuel, ship.fuel + 4 * dt);
  }

  // Asteroids drift, spin and hurt.
  for (const a of state.asteroids) {
    a.x += a.vx * dt;
    a.y += a.vy * dt;
    a.rot += a.spin * dt;
    if (a.x < 60 || a.x > WORLD.width - 60) a.vx *= -1;
    if (a.y < 60 || a.y > WORLD.height - 60) a.vy *= -1;
    const d = Math.hypot(ship.x - a.x, ship.y - a.y);
    if (d < SHIP.radius + a.radius && state.hitGrace <= 0) {
      const impact = Math.abs(ship.vx * ((ship.x - a.x) / d) + ship.vy * ((ship.y - a.y) / d));
      const damage = Math.round(4 + Math.min(10, impact / 30));
      ship.hull -= damage;
      state.hitGrace = HAZARD.hitGrace;
      ship.vx *= -0.4;
      ship.vy *= -0.4;
      logLine(state, `Asteroid strike — hull -${damage}.`);
      events |= EVENT_HIT;
      burst(state, ship.x, ship.y, '#ffb454', 10);
      if (ship.hull <= 0) {
        ship.hull = 0;
        state.over = true;
        state.overReason = 'Hull breached in the belt. The expedition ends here.';
        return events | EVENT_OVER;
      }
    }
  }

  // Planets are solid: bounce off them, gently.
  for (const b of state.bodies) {
    if (b.kind === 'star') {
      const pos = bodyPosition(b, state.time);
      const d = distanceTo(ship, { ...pos, radius: b.radius });
      if (d < SHIP.radius + b.radius + 30) {
        ship.hull -= 8 * dt;
        if (ship.hull <= 0) {
          ship.hull = 0;
          state.over = true;
          state.overReason = 'Flew too close to Ember. The star does not forgive.';
          return events | EVENT_OVER;
        }
      }
      continue;
    }
    const pos = bodyPosition(b, state.time);
    collideCircle(ship, { ...pos, radius: b.radius });
  }

  // Fuel canisters: fly through one and the tanks fill.
  for (const c of state.canisters) {
    if (c.taken) continue;
    c.bob += dt;
    const d = Math.hypot(ship.x - c.x, ship.y - c.y);
    if (d < SHIP.radius + PICKUP.radius) {
      c.taken = true;
      ship.fuel = Math.min(state.maxFuel, ship.fuel + PICKUP.fuel);
      logLine(state, `Picked up a fuel canister: +${PICKUP.fuel} fuel.`);
      events |= EVENT_PICKUP;
      burst(state, c.x, c.y, '#5be3a0', 8);
    }
  }

  // Particles fade.
  for (let i = state.particles.length - 1; i >= 0; i -= 1) {
    const p = state.particles[i];
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.life -= dt;
    if (p.life <= 0) state.particles.splice(i, 1);
  }

  // Stranded: no fuel and barely moving, far from help, is the end.
  const speed = Math.hypot(ship.vx, ship.vy);
  if (ship.fuel <= 0 && speed < 8 && homeDist > 240) {
    state.over = true;
    state.overReason = 'Out of fuel, adrift in the dark. The expedition ends here.';
    return events | EVENT_OVER;
  }
  return events;
}

/** A burst of sparks at a point, for hits and pickups. */
function burst(state, x, y, color, count) {
  for (let i = 0; i < count; i += 1) {
    const a = Math.random() * Math.PI * 2;
    const s = 40 + Math.random() * 90;
    state.particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 0.5 + Math.random() * 0.4, color });
  }
}

// The screenshot scenes behind ?shot=start|explore|scan|victory. Each one plays
// the real rules forward from a fresh world, steered by a simple autopilot
// (thrust toward the goal, brake on approach, scan in reach, hold F to survey),
// so the frame is what a short game really looks like and the same seed always
// gives the same frame.

import { STEP, SURVEY } from './config.js';
import { bodyPosition, surveyable } from './world.js';
import { SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN } from './render.js';

/** Steer toward `goal` (a body): thrust at the speed the distance allows, brake when close. */
function autopilot(state, goal) {
  const ship = state.ship;
  const pos = bodyPosition(goal, state.time);
  const dx = pos.x - ship.x;
  const dy = pos.y - ship.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 1) return { thrustX: 0, thrustY: 0, brake: false, scan: false, survey: false };
  // The speed the distance allows: full speed far out, a crawl up close.
  const want = Math.min(300, dist * 0.6);
  const vx = (dx / dist) * want;
  const vy = (dy / dist) * want;
  const ax = vx - ship.vx;
  const ay = vy - ship.vy;
  const aLen = Math.hypot(ax, ay);
  if (aLen < 12) return { thrustX: 0, thrustY: 0, brake: false, scan: false, survey: false };
  return { thrustX: ax / aLen, thrustY: ay / aLen, brake: false, scan: false, survey: false };
}

/** Run the world forward with the autopilot until `done(state)` or the time cap. */
function runFor(world, maxSeconds, done, goalFor) {
  const limit = Math.floor(maxSeconds / STEP);
  let lastScanAt = -10;
  for (let i = 0; i < limit; i += 1) {
    if (done(world.state)) return true;
    const goal = goalFor(world.state);
    const input = goal ? autopilot(world.state, goal) : { thrustX: 0, thrustY: 0, brake: false, scan: false, survey: false };
    // Scan when something is in reach, at most once every 2 s, so the log
    // is not spammed with empty sweeps; a hidden site only answers up close.
    if (goal && !goal.scanned && world.state.time - lastScanAt > 2) {
      const pos = bodyPosition(goal, world.state.time);
      const d = Math.hypot(world.state.ship.x - pos.x, world.state.ship.y - pos.y);
      const reach = goal.hidden && !goal.revealed ? 250 : 420 + goal.radius;
      if (d < reach) {
        input.scan = true;
        lastScanAt = world.state.time;
      }
    }
    const survey = surveyable(world.state);
    if (survey) input.survey = true;
    world.step(world.state, input, STEP);
    if (world.state.over || world.state.won) return false;
  }
  return done(world.state);
}

/** The next goal in the list that still needs doing. */
function nextGoal(state, goals) {
  for (const g of goals) {
    const b = state.bodies.find((x) => x.id === g.id);
    if (!b) continue;
    if (g.action === 'scan' && !b.scanned && !b.surveyed) return b;
    if (g.action === 'survey' && !b.surveyed) return b;
    if (g.action === 'reach') return b;
  }
  return null;
}

function goalsDone(state, goals) {
  return goals.every((g) => {
    const b = state.bodies.find((x) => x.id === g.id);
    if (!b) return true;
    if (g.action === 'scan') return b.scanned;
    if (g.action === 'survey') return b.surveyed;
    return false;
  });
}

/**
 * Set `world` to the named scene and return the screen to draw over it and the
 * best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'explore' && name !== 'scan' && name !== 'victory') {
    // Title over the map: a few seconds of the sky drifting, ship at home.
    world.state.time += 5;
    return { screen: SCREEN_TITLE, best: 0 };
  }

  if (name === 'scan') {
    // Fly to the derelict's neighbourhood, fire one scan and catch the pulse
    // mid-sweep, just as the hidden ship answers.
    const wanderer = world.state.bodies.find((b) => b.id === 'wanderer');
    runFor(world, 90, (s) => wanderer.revealed, () => wanderer);
    world.step(world.state, { thrustX: 0, thrustY: 0, brake: false, scan: true, survey: false }, STEP);
    for (let i = 0; i < Math.floor(0.45 / STEP); i += 1) {
      world.step(world.state, { thrustX: 0, thrustY: 0, brake: false, scan: false, survey: false }, STEP);
    }
    return { screen: SCREEN_PLAY, best: 0 };
  }

  if (name === 'victory') {
    // Play a real stretch first (chart and survey two worlds), then bring the
    // expedition to its close: relic aboard, chart done, ship coming home.
    const goals = [
      { id: 'cinder', action: 'survey' },
      { id: 'verdant', action: 'scan' },
    ];
    runFor(world, 120, (s) => goalsDone(s, goals), (s) => nextGoal(s, goals));
    const state = world.state;
    // The autopilot flies the opening in seconds; a real expedition takes
    // minutes, so move the clock on and shift the log's timestamps with it.
    const EXTRA = 300;
    state.time += EXTRA;
    state.clock = Math.max(0, state.clock - EXTRA);
    state.log = state.log.map((line) => line.replace(/^T\+(\d\d):(\d\d)/, (m, mm, ss) => {
      const t = Number(mm) * 60 + Number(ss) + EXTRA;
      return `T+${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;
    }));
    state.trail = [];
    state.scanPulse = null;
    state.banner = null;
    state.charted = 5;
    for (const b of state.bodies) {
      if (b.chartTarget) b.scanned = true;
    }
    state.relic = true;
    state.ship.credits = 148;
    state.ship.ore = 12;
    state.ship.data = 9;
    const home = bodyPosition(state.bodies.find((b) => b.id === 'solace'), state.time);
    state.ship.x = home.x + 90;
    state.ship.y = home.y + 40;
    state.ship.vx = 0;
    state.ship.vy = 0;
    state.ship.fuel = 61;
    state.won = true;
    return { screen: SCREEN_WIN, best: 148 };
  }

  // Explore: chart Cinder, survey it, then push on toward Verdant — mid-flight,
  // log filling, fuel spent, the map opening up.
  const goals = [
    { id: 'cinder', action: 'survey' },
    { id: 'verdant', action: 'scan' },
  ];
  runFor(world, 75, (s) => goalsDone(s, goals), (s) => nextGoal(s, goals));
  // Drift on toward Verdant a little longer so the frame reads as travel.
  const verdant = world.state.bodies.find((b) => b.id === 'verdant');
  runFor(world, 8, () => false, () => verdant);
  return { screen: SCREEN_PLAY, best: 0 };
}

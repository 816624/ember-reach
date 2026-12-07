// The ship's motion: thrust, drift and the bumps. Nothing here knows about
// the mission; it only moves circles around and answers what they hit.

import { SHIP, WORLD } from './config.js';

/** Steer the ship for one step: `thrustX/thrustY` is a unit direction (0,0 for none). */
export function applyThrust(ship, thrustX, thrustY, dt) {
  const len = Math.hypot(thrustX, thrustY);
  if (len < 0.01) return false;
  const nx = thrustX / len;
  const ny = thrustY / len;
  ship.vx += nx * SHIP.thrust * dt;
  ship.vy += ny * SHIP.thrust * dt;
  ship.angle = Math.atan2(ny, nx);
  ship.thrusting = true;
  return true;
}

/** The retro brake: kills velocity fast, for a little fuel. */
export function applyBrake(ship, dt) {
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed < 1) {
    ship.vx = 0;
    ship.vy = 0;
    return;
  }
  const kill = Math.min(speed, SHIP.thrust * 1.6 * dt);
  ship.vx -= (ship.vx / speed) * kill;
  ship.vy -= (ship.vy / speed) * kill;
  ship.braking = true;
}

/** Move the ship one step: drag, speed cap, then the world's edge bounces it back. */
export function integrate(ship, dt) {
  const drag = Math.max(0, 1 - SHIP.drag * dt);
  ship.vx *= drag;
  ship.vy *= drag;
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > SHIP.maxSpeed) {
    ship.vx = (ship.vx / speed) * SHIP.maxSpeed;
    ship.vy = (ship.vy / speed) * SHIP.maxSpeed;
  }
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  if (ship.x < SHIP.radius) {
    ship.x = SHIP.radius;
    ship.vx = Math.abs(ship.vx) * 0.5;
  } else if (ship.x > WORLD.width - SHIP.radius) {
    ship.x = WORLD.width - SHIP.radius;
    ship.vx = -Math.abs(ship.vx) * 0.5;
  }
  if (ship.y < SHIP.radius) {
    ship.y = SHIP.radius;
    ship.vy = Math.abs(ship.vy) * 0.5;
  } else if (ship.y > WORLD.height - SHIP.radius) {
    ship.y = WORLD.height - SHIP.radius;
    ship.vy = -Math.abs(ship.vy) * 0.5;
  }
}

/**
 * Circle-versus-circle: push `ship` out of `body` and bounce it off.
 * Returns the impact speed (0 when they do not touch).
 */
export function collideCircle(ship, body) {
  const dx = ship.x - body.x;
  const dy = ship.y - body.y;
  const dist = Math.hypot(dx, dy);
  const min = SHIP.radius + body.radius;
  if (dist >= min || dist === 0) return 0;
  const nx = dx / dist;
  const ny = dy / dist;
  const impact = Math.abs(ship.vx * nx + ship.vy * ny);
  ship.x = body.x + nx * min;
  ship.y = body.y + ny * min;
  const dot = ship.vx * nx + ship.vy * ny;
  if (dot < 0) {
    ship.vx -= 2 * dot * nx;
    ship.vy -= 2 * dot * ny;
    ship.vx *= 0.6;
    ship.vy *= 0.6;
  }
  return impact;
}

/** Distance between the ship and a body, centre to centre. */
export function distanceTo(ship, body) {
  return Math.hypot(ship.x - body.x, ship.y - body.y);
}

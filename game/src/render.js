// All drawing: the star map, the ship, the HUD and the screens. The renderer
// paints a fixed 1280x720 logical view and scales it to the window, so the
// game looks the same on any desktop browser.

import { PALETTE, FONT, VIEW, WORLD, MISSION_SECONDS, CHART_TARGET_COUNT, SURVEY } from './config.js';
import { bodyPosition, scanRange, scannable, surveyable } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';
export const SCREEN_WIN = 'win';

/** A stable little hash, so each world's craters sit in the same places. */
function hashSeed(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function mulberry(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  function fit() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = canvas.clientWidth || window.innerWidth;
    const h = canvas.clientHeight || window.innerHeight;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    const scale = Math.min(canvas.width / VIEW.width, canvas.height / VIEW.height);
    ctx.setTransform(scale, 0, 0, scale, (canvas.width - VIEW.width * scale) / 2, (canvas.height - VIEW.height * scale) / 2);
  }

  function camera(state) {
    const ship = state.ship;
    const x = Math.max(VIEW.width / 2, Math.min(WORLD.width - VIEW.width / 2, ship.x));
    const y = Math.max(VIEW.height / 2, Math.min(WORLD.height - VIEW.height / 2, ship.y));
    return { x: x - VIEW.width / 2, y: y - VIEW.height / 2 };
  }

  function drawBackground(state, cam) {
    ctx.fillStyle = PALETTE.backdrop;
    ctx.fillRect(cam.x - 20, cam.y - 20, VIEW.width + 40, VIEW.height + 40);
    // Nebulae, big soft colour washes.
    for (const n of state.nebulae) {
      const sx = n.x - cam.x;
      const sy = n.y - cam.y;
      if (sx < -n.r || sx > VIEW.width + n.r || sy < -n.r || sy > VIEW.height + n.r) continue;
      const g = ctx.createRadialGradient(sx, sy, 0, sx, sy, n.r);
      g.addColorStop(0, n.hue);
      g.addColorStop(1, 'rgba(4,6,15,0)');
      ctx.fillStyle = g;
      ctx.fillRect(sx - n.r, sy - n.r, n.r * 2, n.r * 2);
    }
    // Stars, twinkling a little, nearer ones brighter.
    for (const s of state.stars) {
      const sx = s.x - cam.x * s.depth - 200 * (1 - s.depth);
      const sy = s.y - cam.y * s.depth - 100 * (1 - s.depth);
      const wrapX = ((sx % (VIEW.width + 40)) + VIEW.width + 40) % (VIEW.width + 40) - 20;
      const wrapY = ((sy % (VIEW.height + 40)) + VIEW.height + 40) % (VIEW.height + 40) - 20;
      const tw = 0.55 + 0.45 * Math.sin(state.time * 1.7 + s.twinkle);
      ctx.globalAlpha = tw * s.depth;
      ctx.fillStyle = PALETTE.star;
      ctx.fillRect(wrapX, wrapY, s.size, s.size);
    }
    ctx.globalAlpha = 1;
  }

  function drawOrbitRings(state, cam) {
    ctx.strokeStyle = 'rgba(147,165,200,0.16)';
    ctx.lineWidth = 1;
    for (const b of state.bodies) {
      if (b.kind === 'star' || b.orbitR === 0) continue;
      if (b.hidden && !b.revealed) continue;
      ctx.beginPath();
      ctx.ellipse(WORLD.width / 2 - cam.x, WORLD.height / 2 - cam.y, b.orbitR, b.orbitR, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  function drawBody(state, b, cam) {
    if (b.hidden && !b.revealed) return;
    const pos = bodyPosition(b, state.time);
    const x = pos.x - cam.x;
    const y = pos.y - cam.y;
    if (x < -220 || x > VIEW.width + 220 || y < -220 || y > VIEW.height + 220) return;
    const r = b.radius;

    if (b.kind === 'star') {
      const glow = ctx.createRadialGradient(x, y, 0, x, y, r * 3.2);
      glow.addColorStop(0, 'rgba(255,180,84,0.55)');
      glow.addColorStop(0.4, 'rgba(255,140,60,0.18)');
      glow.addColorStop(1, 'rgba(255,140,60,0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(x, y, r * 3.2, 0, Math.PI * 2);
      ctx.fill();
      const core = ctx.createRadialGradient(x - r * 0.25, y - r * 0.25, r * 0.1, x, y, r);
      core.addColorStop(0, '#fff3c4');
      core.addColorStop(0.55, '#ffb454');
      core.addColorStop(1, '#e2571e');
      ctx.fillStyle = core;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    } else {
      if (b.ring) {
        ctx.strokeStyle = b.ring.color;
        ctx.globalAlpha = 0.55;
        ctx.lineWidth = 7;
        ctx.beginPath();
        ctx.ellipse(x, y, b.ring.width, b.ring.width * 0.28, -0.35, 0, Math.PI * 2);
        ctx.stroke();
        ctx.globalAlpha = 1;
      }
      const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.35, r * 0.1, x, y, r);
      g.addColorStop(0, lighten(b.color, 0.55));
      g.addColorStop(0.6, b.color);
      g.addColorStop(1, darken(b.color, 0.45));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
      // Craters and patches, fixed per world.
      const rnd = mulberry(hashSeed(b.id));
      ctx.fillStyle = 'rgba(0,0,0,0.18)';
      for (let i = 0; i < 7; i += 1) {
        const a = rnd() * Math.PI * 2;
        const d = rnd() * r * 0.55;
        const cr = r * (0.08 + rnd() * 0.16);
        ctx.beginPath();
        ctx.arc(x + Math.cos(a) * d, y + Math.sin(a) * d, cr, 0, Math.PI * 2);
        ctx.fill();
      }
      if (b.kind === 'station') {
        // The station: a hub with two docking arms and a blinking beacon.
        ctx.strokeStyle = '#dfe9ff';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(x - r - 16, y);
        ctx.lineTo(x + r + 16, y);
        ctx.moveTo(x, y - r - 12);
        ctx.lineTo(x, y + r + 12);
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(x, y, 7, 0, Math.PI * 2);
        ctx.fill();
        const blink = 0.5 + 0.5 * Math.sin(state.time * 4);
        ctx.fillStyle = `rgba(255,80,80,${blink})`;
        ctx.beginPath();
        ctx.arc(x, y - r - 12, 4, 0, Math.PI * 2);
        ctx.fill();
      }
      if (b.kind === 'relic') {
        const pulse = 0.5 + 0.5 * Math.sin(state.time * 3);
        ctx.strokeStyle = `rgba(255,215,106,${0.4 + 0.5 * pulse})`;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(x, y, r + 12 + pulse * 8, 0, Math.PI * 2);
        ctx.stroke();
      }
      // A dashed ring marks a world that is in scan reach.
      if (b.kind !== 'station' && !b.scanned) {
        const near = scannable(state).includes(b);
        if (near) {
          ctx.strokeStyle = 'rgba(110,198,255,0.8)';
          ctx.setLineDash([8, 8]);
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(x, y, r + 16, 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);
        }
      }
    }

    // The label: name, and what is known about it.
    ctx.font = `600 15px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(4,6,15,0.65)';
    const labelY = y - r - 14;
    const tag = b.scanned ? ' ✓' : b.chartTarget ? '' : '';
    const label = b.name + tag;
    const w = ctx.measureText(label).width + 12;
    ctx.fillRect(x - w / 2, labelY - 17, w, 22);
    ctx.fillStyle = b.scanned ? PALETTE.good : PALETTE.text;
    ctx.fillText(label, x, labelY - 1);
    if (b.chartTarget && !b.scanned) {
      ctx.font = `11px ${FONT}`;
      ctx.fillStyle = PALETTE.muted;
      ctx.fillText('CHART TARGET', x, labelY + 16);
    }
  }

  function drawAsteroids(state, cam) {
    for (const a of state.asteroids) {
      const x = a.x - cam.x;
      const y = a.y - cam.y;
      if (x < -40 || x > VIEW.width + 40 || y < -40 || y > VIEW.height + 40) continue;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(a.rot);
      ctx.fillStyle = a.shade;
      ctx.beginPath();
      const points = 7;
      for (let i = 0; i < points; i += 1) {
        const ang = (i / points) * Math.PI * 2;
        const rr = a.radius * (0.75 + 0.25 * Math.sin(i * 2.7 + a.radius));
        if (i === 0) ctx.moveTo(Math.cos(ang) * rr, Math.sin(ang) * rr);
        else ctx.lineTo(Math.cos(ang) * rr, Math.sin(ang) * rr);
      }
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.35)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawCanisters(state, cam) {
    for (const c of state.canisters) {
      if (c.taken) continue;
      const x = c.x - cam.x;
      const y = c.y - cam.y + Math.sin(c.bob) * 4;
      if (x < -30 || x > VIEW.width + 30 || y < -30 || y > VIEW.height + 30) continue;
      const pulse = 0.5 + 0.5 * Math.sin(state.time * 3 + c.bob);
      ctx.strokeStyle = `rgba(91,227,160,${0.5 + 0.4 * pulse})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x, y, 20 + pulse * 4, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#1d5c3a';
      ctx.fillRect(x - 7, y - 10, 14, 20);
      ctx.fillStyle = PALETTE.good;
      ctx.font = `bold 11px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText('FUEL', x, y + 4);
    }
  }

  function drawShip(state, cam) {
    const ship = state.ship;
    // The exhaust trail, so the drift reads.
    if (state.trail.length > 1) {
      for (let i = 1; i < state.trail.length; i += 1) {
        const a = 1 - i / state.trail.length;
        ctx.strokeStyle = `rgba(255,180,84,${a * 0.5})`;
        ctx.lineWidth = 1 + a * 3;
        ctx.beginPath();
        ctx.moveTo(state.trail[i - 1].x - cam.x, state.trail[i - 1].y - cam.y);
        ctx.lineTo(state.trail[i].x - cam.x, state.trail[i].y - cam.y);
        ctx.stroke();
      }
    }
    const x = ship.x - cam.x;
    const y = ship.y - cam.y;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(ship.angle);
    // Thruster flame.
    if (ship.thrusting) {
      const flick = 14 + Math.random() * 12;
      const g = ctx.createLinearGradient(-12, 0, -12 - flick, 0);
      g.addColorStop(0, 'rgba(255,220,120,0.95)');
      g.addColorStop(1, 'rgba(255,90,40,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(-12, -6);
      ctx.lineTo(-12 - flick, 0);
      ctx.lineTo(-12, 6);
      ctx.closePath();
      ctx.fill();
    }
    // The hull: a dart the player can read at a glance.
    ctx.fillStyle = '#e8eefc';
    ctx.strokeStyle = '#2a3f66';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(18, 0);
    ctx.lineTo(-12, -11);
    ctx.lineTo(-6, 0);
    ctx.lineTo(-12, 11);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffb454';
    ctx.beginPath();
    ctx.arc(6, 0, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // The nav line to a clicked target.
    if (state.navTarget) {
      ctx.strokeStyle = 'rgba(110,198,255,0.7)';
      ctx.setLineDash([6, 8]);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(state.navTarget.x - cam.x, state.navTarget.y - cam.y);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.strokeStyle = 'rgba(110,198,255,0.9)';
      ctx.beginPath();
      ctx.arc(state.navTarget.x - cam.x, state.navTarget.y - cam.y, 10, 0, Math.PI * 2);
      ctx.stroke();
    }

    // The scan pulse sweeping out.
    if (state.scanPulse) {
      const p = state.scanPulse;
      const px = p.x - cam.x;
      const py = p.y - cam.y;
      const alpha = Math.max(0, 1 - p.t / 1.2);
      ctx.strokeStyle = `rgba(110,198,255,${alpha})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(px, py, p.r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = `rgba(110,198,255,${alpha * 0.08})`;
      ctx.beginPath();
      ctx.arc(px, py, p.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Survey progress ring over the ship.
    if (state.survey) {
      const frac = state.survey.t / SURVEY.seconds;
      ctx.strokeStyle = 'rgba(91,227,160,0.9)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(x, y, 30, -Math.PI / 2, -Math.PI / 2 + frac * Math.PI * 2);
      ctx.stroke();
      ctx.font = `600 13px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillStyle = PALETTE.good;
      ctx.fillText('SURVEYING…', x, y - 38);
    }

    // Sparks.
    for (const p of state.particles) {
      ctx.globalAlpha = Math.max(0, p.life * 1.6);
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - cam.x - 2, p.y - cam.y - 2, 4, 4);
    }
    ctx.globalAlpha = 1;
  }

  function bar(x, y, w, h, frac, color, label, value) {
    ctx.fillStyle = 'rgba(4,6,15,0.7)';
    ctx.fillRect(x - 1, y - 1, w + 2, h + 2);
    ctx.fillStyle = '#1a2440';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = color;
    ctx.fillRect(x, y, Math.max(0, Math.min(1, frac)) * w, h);
    ctx.font = `600 12px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillStyle = PALETTE.text;
    ctx.fillText(label, x, y - 5);
    ctx.textAlign = 'right';
    ctx.fillText(value, x + w, y - 5);
  }

  function drawHud(state) {
    const ship = state.ship;
    const clockLeft = Math.max(0, state.clock);
    const mm = String(Math.floor(clockLeft / 60)).padStart(2, '0');
    const ss = String(Math.floor(clockLeft % 60)).padStart(2, '0');
    // Top-left: fuel and hull.
    bar(16, 34, 220, 12, ship.fuel / state.maxFuel, PALETTE.fuel, 'FUEL', `${Math.ceil(ship.fuel)} / ${state.maxFuel}`);
    bar(16, 66, 220, 12, ship.hull / state.maxHull, PALETTE.hull, 'HULL', `${Math.ceil(ship.hull)} / ${state.maxHull}`);
    // Top-centre: the mission clock and the chart.
    ctx.textAlign = 'center';
    ctx.font = `700 26px ${FONT}`;
    ctx.fillStyle = clockLeft < 60 ? PALETTE.bad : PALETTE.text;
    ctx.fillText(`T-${mm}:${ss}`, VIEW.width / 2, 34);
    ctx.font = `600 14px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText(
      `CHARTED ${state.charted}/${CHART_TARGET_COUNT}   •   ${state.relic ? 'RELIC ABOARD ✓' : 'RELIC: NOT FOUND'}`,
      VIEW.width / 2,
      56,
    );
    // Top-right: the cargo figures.
    ctx.textAlign = 'right';
    ctx.font = `600 15px ${FONT}`;
    ctx.fillStyle = PALETTE.ore;
    ctx.fillText(`ORE ${ship.ore}`, VIEW.width - 16, 30);
    ctx.fillStyle = PALETTE.data;
    ctx.fillText(`DATA ${ship.data}`, VIEW.width - 16, 52);
    ctx.fillStyle = PALETTE.credits;
    ctx.fillText(`CREDITS ${ship.credits}`, VIEW.width - 16, 74);

    // The expedition log, right side.
    const logX = VIEW.width - 292;
    const logY = 96;
    ctx.fillStyle = 'rgba(10,18,38,0.82)';
    ctx.fillRect(logX, logY, 276, 196);
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 1;
    ctx.strokeRect(logX, logY, 276, 196);
    ctx.textAlign = 'left';
    ctx.font = `700 13px ${FONT}`;
    ctx.fillStyle = PALETTE.accent;
    ctx.fillText('EXPEDITION LOG', logX + 12, logY + 20);
    ctx.font = `12px ${FONT}`;
    ctx.fillStyle = PALETTE.text;
    state.log.forEach((line, i) => {
      ctx.globalAlpha = 1 - i * 0.09;
      ctx.fillText(line.slice(0, 40), logX + 12, logY + 42 + i * 20);
    });
    ctx.globalAlpha = 1;
    if (state.log.length === 0) {
      ctx.fillStyle = PALETTE.muted;
      ctx.fillText('Nothing found yet. Scan a world (E).', logX + 12, logY + 42);
    }

    // Hints along the bottom.
    const near = scannable(state);
    const survey = surveyable(state);
    ctx.textAlign = 'center';
    ctx.font = `600 14px ${FONT}`;
    let hint = 'WASD / arrows — thrust    •    SPACE — brake    •    CLICK map — set course';
    if (near.length > 0) hint = 'E — SCAN  •  something is in scan reach';
    if (survey) hint = 'Hold F — SURVEY ' + survey.name + '    •    E — SCAN';
    if (state.ship.fuel < 25) hint = 'LOW FUEL — return to Solace Station or find a canister!';
    ctx.fillStyle = 'rgba(4,6,15,0.7)';
    const hw = ctx.measureText(hint).width + 24;
    ctx.fillRect(VIEW.width / 2 - hw / 2, VIEW.height - 34, hw, 26);
    ctx.fillStyle = state.ship.fuel < 25 ? PALETTE.bad : PALETTE.text;
    ctx.fillText(hint, VIEW.width / 2, VIEW.height - 16);

    drawMinimap(state);

    // The banner: a discovery that lands.
    if (state.banner) {
      ctx.textAlign = 'center';
      ctx.globalAlpha = Math.min(1, state.bannerTime);
      ctx.font = `800 40px ${FONT}`;
      ctx.fillStyle = PALETTE.accent;
      ctx.fillText(state.banner.text, VIEW.width / 2, 150);
      if (state.banner.sub) {
        ctx.font = `600 17px ${FONT}`;
        ctx.fillStyle = PALETTE.text;
        ctx.fillText(state.banner.sub, VIEW.width / 2, 180);
      }
      ctx.globalAlpha = 1;
    }
  }

  function drawMinimap(state) {
    const mw = 220;
    const mh = 152;
    const mx = VIEW.width - mw - 16;
    const my = VIEW.height - mh - 16;
    const sx = mw / WORLD.width;
    const sy = mh / WORLD.height;
    ctx.fillStyle = 'rgba(10,18,38,0.85)';
    ctx.fillRect(mx, my, mw, mh);
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.strokeRect(mx, my, mw, mh);
    ctx.fillStyle = '#ffb454';
    ctx.beginPath();
    ctx.arc(mx + (WORLD.width / 2) * sx, my + (WORLD.height / 2) * sy, 5, 0, Math.PI * 2);
    ctx.fill();
    for (const b of state.bodies) {
      if (b.hidden && !b.revealed) continue;
      const pos = bodyPosition(b, state.time);
      ctx.fillStyle = b.color;
      ctx.beginPath();
      ctx.arc(mx + pos.x * sx, my + pos.y * sy, b.kind === 'planet' ? 5 : 4, 0, Math.PI * 2);
      ctx.fill();
      if (b.kind === 'station') {
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(mx + pos.x * sx, my + pos.y * sy, 6, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
    // The ship, and the camera's view box.
    const cam = camera(state);
    ctx.strokeStyle = 'rgba(232,238,252,0.5)';
    ctx.strokeRect(mx + cam.x * sx, my + cam.y * sy, VIEW.width * sx, VIEW.height * sy);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(mx + state.ship.x * sx, my + state.ship.y * sy, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.font = `700 11px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText('THE EMBER REACH', mx + 6, my + 14);
  }

  function overlay(title, lines, accent) {
    ctx.fillStyle = 'rgba(4,6,15,0.78)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.textAlign = 'center';
    ctx.font = `800 54px ${FONT}`;
    ctx.fillStyle = accent || PALETTE.text;
    ctx.fillText(title, VIEW.width / 2, 190);
    ctx.font = `17px ${FONT}`;
    ctx.fillStyle = PALETTE.text;
    lines.forEach((line, i) => {
      ctx.fillText(line, VIEW.width / 2, 250 + i * 30);
    });
  }

  function drawTitle(state, best) {
    overlay('EMBER REACH', [
      'A survey expedition across a newborn star system.',
      'Chart 5 worlds, recover the Ember Relic, and bring it home',
      'to Solace Station before the 10-minute window closes.',
      '',
      'WASD / arrows — thrust    •    SPACE — brake    •    E — scan    •    F — survey',
      'CLICK the map — set a course    •    P — pause    •    H — help    •    M — mute',
      '',
      'Fuel is the real enemy: thrust burns it, the station refills it.',
    ]);
    ctx.font = `700 22px ${FONT}`;
    ctx.fillStyle = Math.floor(state.time * 2) % 2 === 0 ? PALETTE.accent : PALETTE.text;
    ctx.fillText('PRESS ENTER OR CLICK TO LAUNCH', VIEW.width / 2, 560);
    if (best > 0) {
      ctx.font = `600 15px ${FONT}`;
      ctx.fillStyle = PALETTE.muted;
      ctx.fillText(`Best expedition: ${best} credits`, VIEW.width / 2, 600);
    }
  }

  function drawHelp() {
    ctx.fillStyle = 'rgba(4,6,15,0.88)';
    ctx.fillRect(240, 120, 800, 480);
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.strokeRect(240, 120, 800, 480);
    ctx.textAlign = 'left';
    ctx.font = `800 26px ${FONT}`;
    ctx.fillStyle = PALETTE.accent;
    ctx.fillText('HOW TO EXPLORE', 280, 170);
    const rows = [
      ['Thrust', 'WASD or arrow keys — the ship drifts, so plan your burns.'],
      ['Brake', 'SPACE — retro thrusters kill your speed (costs fuel).'],
      ['Set a course', 'Click anywhere on the map — the autopilot flies there.'],
      ['Scan (E)', 'Reveals what a world is, charts it, and finds hidden sites.'],
      ['Survey (hold F)', 'Land a team on a nearby world to take ore and data.'],
      ['Refuel', 'Solace Station refills fuel and patches hull; sell cargo there.'],
      ['Win', 'Chart 5 worlds, recover the Ember Relic, return to Solace Station.'],
      ['Lose', 'Hull at 0, stranded with no fuel, or the 10-minute clock runs out.'],
      ['Upgrades', 'The derelict hides a scanner; the cache hides hull plating.'],
    ];
    ctx.font = `16px ${FONT}`;
    rows.forEach(([head, text], i) => {
      const y = 215 + i * 40;
      ctx.fillStyle = PALETTE.accent;
      ctx.fillText(head, 280, y);
      ctx.fillStyle = PALETTE.text;
      ctx.fillText(text, 430, y);
    });
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText('Press H to close', VIEW.width / 2, 575);
  }

  function statsLines(state) {
    const used = MISSION_SECONDS - Math.max(0, state.clock);
    const mm = String(Math.floor(used / 60)).padStart(2, '0');
    const ss = String(Math.floor(used % 60)).padStart(2, '0');
    return [
      `Time flown: ${mm}:${ss}    •    Charted: ${state.charted}/${CHART_TARGET_COUNT}`,
      `Relic: ${state.relic ? 'recovered ✓' : 'not found'}    •    Credits earned: ${state.ship.credits}`,
      `Ore aboard: ${state.ship.ore}    •    Data aboard: ${state.ship.data}`,
      '',
      'Press R to fly again.',
    ];
  }

  return {
    fit,
    draw(state, screen, best, showHelp) {
      fit();
      const cam = camera(state);
      drawBackground(state, cam);
      drawOrbitRings(state, cam);
      for (const b of state.bodies) drawBody(state, b, cam);
      drawAsteroids(state, cam);
      drawCanisters(state, cam);
      drawShip(state, cam);
      if (screen === SCREEN_TITLE) {
        drawTitle(state, best);
      } else {
        drawHud(state);
        if (screen === SCREEN_PAUSED) {
          overlay('PAUSED', ['The Reach waits. Press P to keep flying.'], PALETTE.accent);
        } else if (screen === SCREEN_WIN) {
          overlay('EXPEDITION COMPLETE', ['The Relic is home. The Reach is charted — every world, every secret.', '', ...statsLines(state)], PALETTE.good);
        } else if (screen === SCREEN_OVER) {
          overlay('EXPEDITION LOST', [state.overReason, '', ...statsLines(state)], PALETTE.bad);
        }
        if (showHelp) drawHelp();
      }
    },
  };
}

function lighten(hex, amount) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.min(255, ((n >> 16) & 255) + 255 * amount);
  const g = Math.min(255, ((n >> 8) & 255) + 255 * amount);
  const b = Math.min(255, (n & 255) + 255 * amount);
  return `rgb(${Math.round(r)},${Math.round(g)},${Math.round(b)})`;
}

function darken(hex, amount) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.max(0, ((n >> 16) & 255) * (1 - amount));
  const g = Math.max(0, ((n >> 8) & 255) * (1 - amount));
  const b = Math.max(0, (n & 255) * (1 - amount));
  return `rgb(${Math.round(r)},${Math.round(g)},${Math.round(b)})`;
}

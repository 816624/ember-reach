// Boot and the one loop: input is read every frame, the world advances in
// fixed 1/60 s steps (several in a slow frame, none in a fast one), and the
// renderer paints what is there. The game moves between five screens: title,
// play, paused, game over and win.
//
// ?seed=N fixes the star map. ?shot=start|explore|scan|victory (with &seed=N)
// stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.

import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_DISCOVER, EVENT_HIT, EVENT_OVER, EVENT_PICKUP, EVENT_SURVEY, EVENT_WIN } from './world.js';
import { ACTION_BRAKE, ACTION_CONFIRM, ACTION_HELP, ACTION_MUTE, ACTION_PAUSE, ACTION_RESTART, ACTION_SCAN, ACTION_SURVEY, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN } from './render.js';
import { createAudio } from './audio.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best, false);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  let screen = SCREEN_TITLE;
  let best = readBest();
  let showHelp = false;
  let accumulator = 0;
  let last = performance.now();

  // Clicking the map sets a course; clicking the title launches.
  const input = createInput(canvas, (px, py) => {
    audio.unlock();
    if (screen === SCREEN_TITLE) {
      startGame();
      return;
    }
    if (screen !== SCREEN_PLAY) return;
    const scale = Math.min(canvas.width / 1280, canvas.height / 720);
    const ox = (canvas.width - 1280 * scale) / 2;
    const oy = (canvas.height - 720 * scale) / 2;
    const vx = (px * (window.devicePixelRatio || 1) - ox) / scale;
    const vy = (py * (window.devicePixelRatio || 1) - oy) / scale;
    // Turn the click into world coordinates through the camera.
    const camX = Math.max(640, Math.min(5200 - 640, world.state.ship.x)) - 640;
    const camY = Math.max(360, Math.min(3600 - 360, world.state.ship.y)) - 360;
    world.state.navTarget = { x: vx + camX, y: vy + camY };
  });

  // Screen readers (and anyone watching the page's text) hear the screen changes and each find.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    accumulator = 0;
    showHelp = false;
    screen = SCREEN_PLAY;
    announce('Expedition launched. Chart 5 worlds, recover the Ember Relic, return to Solace Station.');
  }

  function endGame(won) {
    screen = won ? SCREEN_WIN : SCREEN_OVER;
    if (world.state.ship.credits > best) {
      best = world.state.ship.credits;
      saveBest(best);
    }
    announce(won
      ? `Expedition complete. ${world.state.ship.credits} credits. Best ${best}.`
      : `Expedition lost. ${world.state.overReason} ${world.state.ship.credits} credits.`);
  }

  function frame(now) {
    const elapsed = Math.min(MAX_FRAME, (now - last) / 1000);
    last = now;
    audio.unlock();

    if (input.tapped(ACTION_MUTE)) {
      const muted = input.toggleMute();
      audio.setMuted(muted);
    }
    if (input.tapped(ACTION_HELP) && screen === SCREEN_PLAY) showHelp = !showHelp;
    if (input.tapped(ACTION_RESTART) && (screen === SCREEN_OVER || screen === SCREEN_WIN)) startGame();

    if (screen === SCREEN_TITLE) {
      // The title idles: only the clock of the sky moves, never the mission clock.
      world.state.time += STEP;
      if (input.tapped(ACTION_CONFIRM)) startGame();
    } else if (screen === SCREEN_PLAY) {
      if (input.tapped(ACTION_PAUSE)) {
        screen = SCREEN_PAUSED;
        announce('Paused.');
      } else {
        const t = input.thrust();
        const scanOnce = input.scanTapped();
        accumulator += elapsed;
        let firstStep = true;
        while (accumulator >= STEP) {
          const events = world.step(world.state, {
            thrustX: t.x,
            thrustY: t.y,
            brake: input.held(ACTION_BRAKE),
            scan: scanOnce && firstStep,
            survey: input.held(ACTION_SURVEY),
          }, STEP);
          accumulator -= STEP;
          firstStep = false;
          if (events & EVENT_HIT) audio.hit();
          if (events & EVENT_PICKUP) audio.pickup();
          if (events & EVENT_SURVEY) audio.survey();
          if (events & EVENT_DISCOVER) audio.discover();
          if (events & EVENT_WIN) {
            audio.win();
            endGame(true);
            break;
          }
          if (events & EVENT_OVER) {
            audio.lose();
            endGame(false);
            break;
          }
        }
      }
    } else if (screen === SCREEN_PAUSED) {
      if (input.tapped(ACTION_PAUSE)) {
        screen = SCREEN_PLAY;
        announce('Flying again.');
      }
    }

    renderer.draw(world.state, screen, best, showHelp);
    input.endFrame();
    requestAnimationFrame(frame);
  }

  // A read-only handle for playtests and debugging: the live expedition state.
  window.__ember = { get state() { return world.state; } };

  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();

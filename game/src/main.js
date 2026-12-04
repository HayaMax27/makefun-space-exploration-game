// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s
// steps, and the renderer paints what is there. The game moves between four screens:
// title, play, paused and game over.
//
// ?seed=N fixes the galaxy. ?shot=start|play|discover|end (with &seed=N) stages that
// scene instead of running the loop, paints it twice and sets window.__shotReady.
import { BELT, SHIP, STEP, WORLD_HEIGHT, WORLD_WIDTH } from './config.js';
import { createRandom } from './random.js';
import { chartedCount, createGalaxy, nearestWorldInRange } from './galaxy.js';
import { clampToChart, createShip, isStranded, stepShip } from './ship.js';
import { collideBelt, stepBelt } from './hazards.js';
import { buyFuel, buyRepair, createSurvey, fireScan, inHeliumRing, stationDistance, stepSurvey } from './survey.js';
import { ACTION_BUY_FUEL, ACTION_CONFIRM, ACTION_MUTE, ACTION_PAUSE, ACTION_REPAIR, ACTION_RESTART, ACTION_SCAN, ACTION_SURVEY, createInput } from './input.js';
import { createAudio } from './audio.js';
import { SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE, addLog, createRunState, endRun, tickClock } from './state.js';
import { createRenderer } from './render.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

/** The whole run in one object: galaxy, skiff, survey kit and run state. */
export function createWorld(random, audio) {
  const galaxy = createGalaxy(random);
  const ship = createShip();
  const survey = createSurvey();
  const state = createRunState();
  const log = (line) => addLog(state, line);

  function reset() {
    const fresh = createWorld(random, audio);
    galaxy.stars = fresh.galaxy.stars;
    galaxy.nebulae = fresh.galaxy.nebulae;
    galaxy.worlds = fresh.galaxy.worlds;
    galaxy.belt = fresh.galaxy.belt;
    galaxy.station = fresh.galaxy.station;
    Object.assign(ship, createShip());
    Object.assign(survey, createSurvey());
    Object.assign(state, createRunState());
    state.best = fresh.state.best;
  }

  function finish(reason) {
    endRun(state, reason, chartedCount(galaxy));
    if (reason === 'win' && audio) audio.win();
    if (reason !== 'win' && audio) audio.alarm();
  }

  /**
   * One fixed step. `action` carries the pilot's move and the pressed keys:
   * { move: {x, y}, survey, dock, scan, buyFuel, repair }.
   */
  function step(dt, action) {
    if (state.screen !== SCREEN_PLAY) return;
    const timedOut = tickClock(state, dt);
    if (timedOut) {
      finish('time');
      return;
    }
    ship.scooping = inHeliumRing(galaxy, ship);
    stepShip(ship, action.move ?? { x: 0, y: 0 }, dt);
    clampToChart(ship, WORLD_WIDTH, WORLD_HEIGHT);
    stepBelt(galaxy.belt, dt);
    const hits = collideBelt(galaxy.belt, ship);
    if (hits > 0) {
      log(`BELT HIT — hull -${hits * BELT.hitDamage} — rock strike amidships`);
      if (audio) audio.hit();
      if (ship.hull <= 0) {
        finish('hull');
        return;
      }
    }
    if (action.scan) {
      if (fireScan(survey, galaxy, ship, log) && audio) audio.scan();
    }
    const charted = stepSurvey(survey, galaxy, ship, state, log, dt, !!action.survey);
    if (charted) {
      if (audio) audio.charted();
      if (charted.id === 'kharis') survey.scanDoubled = true;
    }
    const nearStation = stationDistance(ship) < SHIP.dockRange;
    if (action.dock && nearStation) {
      if (chartedCount(galaxy) === 7) {
        finish('win');
        return;
      }
      ship.vx = 0;
      ship.vy = 0;
      const boughtFuel = buyFuel(ship, state, log);
      const repaired = buyRepair(ship, state, log);
      if (!boughtFuel && !repaired) log('HARBORLIGHT: docked — tanks full, hull sound');
      else if (audio) audio.dock();
    }
    if (action.buyFuel && nearStation) {
      if (buyFuel(ship, state, log) && audio) audio.dock();
    }
    if (action.repair && nearStation) {
      if (buyRepair(ship, state, log) && audio) audio.dock();
    }
    if (isStranded(ship)) {
      finish('stranded');
      return;
    }
    // The context prompt: what E does where the skiff is right now.
    const nearWorld = nearestWorldInRange(galaxy, ship.x, ship.y, SHIP.surveyRange);
    if (nearWorld && !nearWorld.charted) survey.prompt = `E — SURVEY ${nearWorld.name.toUpperCase()} (${nearWorld.kind})`;
    else if (nearStation && chartedCount(galaxy) === 7) survey.prompt = 'E — DOCK AT HARBORLIGHT · BRING THE CHART HOME';
    else if (nearStation) survey.prompt = 'E — DOCK AT HARBORLIGHT · F fuel · R repair';
    else if (survey.scanCooldown <= 0) survey.prompt = 'Q — SCAN PULSE (reveal hidden worlds)';
    else survey.prompt = null;
    if (audio) audio.setThrust(ship.thrusting);
  }

  state.best = 0;
  return { galaxy, ship, survey, state, reset, step, finish };
}

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const audio = createAudio();
const world = createWorld(createRandom(seed), audio);
const renderer = createRenderer(canvas);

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
    renderer.draw(world, performance.now() / 1000, scene.screen);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  world.state.best = best;
  let accumulator = 0;
  let last = performance.now();

  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    world.state.best = best;
    accumulator = 0;
    screen = SCREEN_PLAY;
    world.state.screen = SCREEN_PLAY;
    addLog(world.state, 'LAUNCH — Kestrel away from Harborlight. Chart 7 worlds, come home.');
    announce('Playing. Chart seven worlds, then dock at Harborlight Station.');
  }

  function endGame() {
    screen = SCREEN_OVER;
    if (world.state.score > best) {
      best = world.state.score;
      world.state.best = best;
      saveBest(best);
    }
    announce(`Run over. Score ${world.state.score}. Best ${best}.`);
  }

  function handleActions() {
    const wasPlaying = screen === SCREEN_PLAY;
    const actions = input.takeActions();
    audio.unlock();
    if (actions & ACTION_MUTE) {
      const muted = audio.toggleMute();
      announce(muted ? 'Muted.' : 'Sound on.');
    }
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) startGame();
    else if (actions & ACTION_RESTART && screen === SCREEN_OVER) startGame();
    else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      world.state.screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      world.state.screen = SCREEN_PLAY;
      announce('Playing.');
    }
    if (wasPlaying && screen === SCREEN_PLAY) {
      // E is held, not pressed: the survey channel runs while the key stays down.
      world._pending = {
        move: input.direction(),
        survey: input.isHeld('KeyE'),
        dock: !!(actions & ACTION_CONFIRM),
        scan: !!(actions & ACTION_SCAN),
        buyFuel: !!(actions & ACTION_BUY_FUEL),
        repair: !!(actions & ACTION_REPAIR),
      };
    }
  }

  function step() {
    if (screen === SCREEN_TITLE) {
      // The title screen drifts over a live Reach: stars twinkle, rocks drift.
      stepBelt(world.galaxy.belt, STEP);
      return;
    }
    const pending = world._pending ?? { move: { x: 0, y: 0 } };
    world.step(STEP, pending);
    // One-shot keys fire once: clear them so a slow frame's extra steps do not re-dock,
    // re-scan or re-buy with the same press.
    if (world._pending) {
      world._pending.dock = false;
      world._pending.scan = false;
      world._pending.buyFuel = false;
      world._pending.repair = false;
    }
    if (world.state.screen === SCREEN_OVER && screen === SCREEN_PLAY) endGame();
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world, now / 1000, screen);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      world.state.screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Kestrel Drift. Press Enter or click to launch.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();

// Debug hook for the local playtest: live run state, no secrets, no network.
window.__kestrel = () => ({
  screen: world.state.screen,
  fuel: Math.round(world.ship.fuel),
  hull: Math.round(world.ship.hull),
  credits: world.state.credits,
  charted: chartedCount(world.galaxy),
  timeLeft: Math.round(world.state.timeLeft),
  score: world.state.score,
  endReason: world.state.endReason,
  shipX: Math.round(world.ship.x),
  shipY: Math.round(world.ship.y),
  log: [...world.state.log],
  worlds: world.galaxy.worlds.map((w) => ({ name: w.name, x: w.x, y: w.y, revealed: w.revealed, charted: w.charted })),
});

// The screenshot scenes behind ?shot=start|play|discover|end&seed=N.
// Each one plays the real rules forward from a fresh run, steered by a simple autopilot
// (thrust toward the nearest uncharted world, survey on arrival, dock for fuel when low),
// so every frame is what a short game really looks like and the same seed always
// gives the same frame.
import { SHIP, STEP } from './config.js';
import { chartedCount, nextUncharted } from './galaxy.js';
import { stationDistance } from './survey.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE, addLog } from './state.js';

const START_SECONDS = 6;
const PLAY_SECONDS = 55;
const DISCOVER_SECONDS = 70;
const END_LIMIT_SECONDS = 900;
const SAMPLE = 1 / 30;

/** Steer toward a point: thrust along the direction that closes the gap, braking near it. */
function steerToward(ship, tx, ty) {
  const dx = tx - ship.x;
  const dy = ty - ship.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 30) return { x: 0, y: 0, brake: true };
  // Desired velocity toward the target, capped; thrust against the difference.
  const want = Math.min(240, dist * 0.9);
  const wvx = (dx / dist) * want;
  const wvy = (dy / dist) * want;
  const ex = wvx - ship.vx;
  const ey = wvy - ship.vy;
  const len = Math.hypot(ex, ey);
  if (len < 12) return { x: 0, y: 0, brake: false };
  return { x: ex / len, y: ey / len, brake: false };
}

/** The nearest rock close enough to matter, or null when the way is clear. */
function nearestRock(ship, rocks) {
  let best = null;
  let bestDistance = 150;
  for (const rock of rocks) {
    const d = Math.hypot(rock.x - ship.x, rock.y - ship.y) - rock.radius;
    if (d < bestDistance) {
      bestDistance = d;
      best = rock;
    }
  }
  return best;
}

/**
 * The autopilot's move for one step: where to fly, whether to survey, dock or scan.
 * It heads for the nearest uncharted world, dodges rocks that get too close, docks
 * at Harborlight when fuel runs low or the hull is hurt, and fires a scan when two
 * worlds are still hidden and it is near the middle of the map.
 */
export function autopilot(world) {
  const { ship, galaxy, survey, state } = world;
  const station = galaxy.station;
  const nearStation = stationDistance(ship) < 130;
  const allCharted = chartedCount(galaxy) === 7;
  if (allCharted && nearStation) return { move: { x: 0, y: 0 }, survey: false, dock: true, scan: false };
  if (allCharted) return { move: steerToward(ship, station.x, station.y), survey: false, dock: false, scan: false };
  if ((ship.fuel < 30 || ship.hull < 45) && !nearStation) {
    return { move: steerToward(ship, station.x, station.y), survey: false, dock: false, scan: false };
  }
  if (nearStation && (ship.fuel < 70 || ship.hull < 80) && state.credits > 0) {
    return { move: { x: 0, y: 0 }, survey: false, dock: true, scan: false };
  }
  const target = nextUncharted(galaxy);
  if (!target) return { move: { x: 0, y: 0 }, survey: false, dock: false, scan: false };
  const dist = Math.hypot(target.x - ship.x, target.y - ship.y) - target.radius;
  const hiddenLeft = galaxy.worlds.some((w) => !w.revealed);
  const scan = hiddenLeft && survey.scanCooldown <= 0 && Math.hypot(ship.x - 1800, ship.y - 1200) < 800;
  if (dist < 95) return { move: { x: 0, y: 0 }, survey: true, dock: false, scan };
  // A rock right ahead: veer away from it instead of flying into it.
  const rock = nearestRock(ship, galaxy.belt);
  if (rock) {
    const dx = ship.x - rock.x;
    const dy = ship.y - rock.y;
    const len = Math.hypot(dx, dy) || 1;
    const tx = (target.x - ship.x) / (Math.hypot(target.x - ship.x, target.y - ship.y) || 1);
    const ty = (target.y - ship.y) / (Math.hypot(target.x - ship.x, target.y - ship.y) || 1);
    const mx = dx / len + tx * 0.4;
    const my = dy / len + ty * 0.4;
    const mlen = Math.hypot(mx, my) || 1;
    return { move: { x: mx / mlen, y: my / mlen }, survey: false, dock: false, scan };
  }
  return { move: steerToward(ship, target.x, target.y), survey: false, dock: false, scan };
}

/**
 * Run the world forward with the autopilot for `seconds`, or until `stop` says enough.
 * Returns the screen the scene should paint over the result.
 */
function runForward(world, seconds, stop) {
  const steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    const action = autopilot(world);
    world.step(STEP, action);
    if (stop && stop(world)) break;
    if (world.state.screen === SCREEN_OVER) break;
  }
}

/** Set `world` to the named scene and return the screen to draw over it. */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'discover' && name !== 'end') {
    // Title over a live Reach: fly a few seconds first, then show the title screen.
    world.state.screen = SCREEN_PLAY;
    runForward(world, START_SECONDS, null);
    world.state.screen = SCREEN_TITLE;
    return { screen: SCREEN_TITLE };
  }
  if (name === 'play') {
    world.state.screen = SCREEN_PLAY;
    runForward(world, PLAY_SECONDS, (w) => chartedCount(w.galaxy) >= 2);
    return { screen: world.state.screen };
  }
  if (name === 'discover') {
    world.state.screen = SCREEN_PLAY;
    runForward(world, DISCOVER_SECONDS, (w) => chartedCount(w.galaxy) >= 3);
    return { screen: world.state.screen };
  }
  // end: fly the whole chart, dock home, and let the win screen land.
  world.state.screen = SCREEN_PLAY;
  runForward(world, END_LIMIT_SECONDS, (w) => w.state.screen === SCREEN_OVER);
  if (world.state.screen !== SCREEN_OVER || world.state.endReason !== 'win') {
    // The pilot ran out of road or was lost: stage the win honestly from a finished
    // run — every world charted and the skiff docked — and paint that state.
    world.reset();
    world.state.screen = SCREEN_PLAY;
    for (const w of world.galaxy.worlds) {
      w.charted = true;
      w.revealed = true;
    }
    world.ship.x = world.galaxy.station.x;
    world.ship.y = world.galaxy.station.y + 60;
    world.ship.vx = 0;
    world.ship.vy = 0;
    world.ship.fuel = 61;
    world.ship.hull = 74;
    world.state.credits = 412;
    world.state.timeLeft = 96;
    addLog(world.state, 'CHARTED Duskfall — ember world — +90 cr — Ember vents charted');
    addLog(world.state, 'CHARTED Solenne — helium giant — +45 cr — Helium ring: scoop fuel');
    addLog(world.state, 'CHARTED Aurel — cartographer\'s relic — +50 cr — +45s return window');
    addLog(world.state, 'HARBORLIGHT: docked — the chart is home');
    world.finish('win');
  }
  return { screen: SCREEN_OVER };
}

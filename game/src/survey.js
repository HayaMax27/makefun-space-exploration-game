// Survey, scan and station trade — the loop that turns flying into discoveries.
// A survey pays credits and triggers the world's bonus; a scan pulse reveals hidden
// worlds; docking at Harborlight spends credits on fuel and hull.
import { SCAN, SHIP, STATION, SURVEY, TRADE } from './config.js';
import { nearestWorldInRange } from './galaxy.js';

export function createSurvey() {
  return {
    // The world currently being surveyed, and how far through the channel it is.
    target: null,
    progress: 0,
    scanCooldown: 0,
    scanPulse: null,
    scanDoubled: false,
    // The last discovery, shown as a banner until it fades.
    banner: null,
    bannerTime: 0,
  };
}

/** A scan pulse: every hidden world inside the ring is revealed and logged. */
export function fireScan(survey, galaxy, ship, log) {
  if (survey.scanCooldown > 0) return false;
  survey.scanCooldown = SCAN.cooldownSeconds;
  const radius = survey.scanDoubled ? SCAN.crystalRadius : SCAN.radius;
  survey.scanPulse = { x: ship.x, y: ship.y, radius, age: 0 };
  let found = 0;
  for (const world of galaxy.worlds) {
    if (!world.revealed && Math.hypot(world.x - ship.x, world.y - ship.y) <= radius) {
      world.revealed = true;
      found += 1;
      log(`SCAN: hidden world revealed — ${world.name} (${world.kind})`);
    }
  }
  if (found === 0) log('SCAN: pulse swept the Reach — nothing new in range');
  return true;
}

/**
 * One step of the survey channel. Hold E near a world: when the channel fills, the world
 * is charted, its credits land and its bonus fires. Returns the charted world or null.
 */
export function stepSurvey(survey, galaxy, ship, state, log, dt, surveying) {
  if (survey.scanCooldown > 0) survey.scanCooldown -= dt;
  if (survey.scanPulse) {
    survey.scanPulse.age += dt;
    if (survey.scanPulse.age > 1.1) survey.scanPulse = null;
  }
  if (survey.banner) {
    survey.bannerTime -= dt;
    if (survey.bannerTime <= 0) survey.banner = null;
  }
  const target = nearestWorldInRange(galaxy, ship.x, ship.y, SHIP.surveyRange);
  if (!surveying || !target || target.charted) {
    survey.target = null;
    survey.progress = 0;
    return null;
  }
  survey.target = target;
  survey.progress += dt / SURVEY.channelSeconds;
  if (survey.progress < 1) return null;
  survey.progress = 0;
  survey.target = null;
  chartWorld(target, ship, state, log);
  survey.banner = { title: `${target.name.toUpperCase()} CHARTED`, detail: target.bonus };
  survey.bannerTime = 3.2;
  return target;
}

/** Charting a world: credits, its bonus, and a log line the discovery log keeps. */
export function chartWorld(world, ship, state, log) {
  world.charted = true;
  let credits = world.credits + (world.extraCredits ?? 0);
  state.credits += credits;
  if (world.fuel) ship.fuel = Math.min(SHIP.fuelMax, ship.fuel + world.fuel);
  if (world.time) state.timeLeft += world.time;
  log(`CHARTED ${world.name} — ${world.kind} — +${credits} cr — ${world.bonus}`);
}

/** Docked at Harborlight: spend credits on fuel and hull, one key each. */
export function buyFuel(ship, state, log) {
  const affordable = Math.min(state.credits, Math.ceil((SHIP.fuelMax - ship.fuel) / TRADE.fuelPerCredit));
  if (affordable <= 0) {
    log('HARBORLIGHT: no credits, or tanks already full');
    return false;
  }
  state.credits -= affordable;
  ship.fuel = Math.min(SHIP.fuelMax, ship.fuel + affordable * TRADE.fuelPerCredit);
  log(`HARBORLIGHT: bought ${affordable * TRADE.fuelPerCredit} fuel for ${affordable} cr`);
  return true;
}

export function buyRepair(ship, state, log) {
  const affordable = Math.min(state.credits, Math.ceil((SHIP.hullMax - ship.hull) / TRADE.hullPerCredit));
  if (affordable <= 0) {
    log('HARBORLIGHT: no credits, or hull already sound');
    return false;
  }
  state.credits -= affordable;
  ship.hull = Math.min(SHIP.hullMax, ship.hull + affordable * TRADE.hullPerCredit);
  log(`HARBORLIGHT: repaired ${affordable * TRADE.hullPerCredit} hull for ${affordable} cr`);
  return true;
}

/** True while the skiff sits in Solenne's helium ring, where fuel can be scooped. */
export function inHeliumRing(galaxy, ship) {
  const solenne = galaxy.worlds.find((w) => w.id === 'solenne');
  if (!solenne) return false;
  const d = Math.hypot(ship.x - solenne.x, ship.y - solenne.y);
  return d > solenne.radius + 10 && d < solenne.radius + 150;
}

/** Distance from the skiff to Harborlight Station, for the dock prompt. */
export function stationDistance(ship) {
  return Math.hypot(ship.x - STATION.x, ship.y - STATION.y);
}

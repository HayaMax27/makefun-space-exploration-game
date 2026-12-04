// The survey skiff "Kestrel": thrust, drift, fuel and hull.
// It never stops on its own — thrust adds velocity, drag only slows it — so every burn
// is a route decision and every coast is free.
import { SHIP, SHIP_START } from './config.js';

export function createShip() {
  return {
    x: SHIP_START.x,
    y: SHIP_START.y,
    vx: 0,
    vy: 0,
    angle: -Math.PI / 2,
    fuel: SHIP.fuelMax,
    hull: SHIP.hullMax,
    thrusting: false,
    // True while the skiff is inside Solenne's helium ring, scooping fuel.
    scooping: false,
  };
}

/** One fixed step of flight: thrust burns fuel, drag bleeds speed, the skiff drifts on. */
export function stepShip(ship, input, dt) {
  const ax = (input.x ?? 0) * SHIP.thrust;
  const ay = (input.y ?? 0) * SHIP.thrust;
  ship.thrusting = (ax !== 0 || ay !== 0) && ship.fuel > 0;
  if (ship.thrusting) {
    ship.vx += ax * dt;
    ship.vy += ay * dt;
    ship.fuel = Math.max(0, ship.fuel - SHIP.burnPerSecond * dt);
    if (ax !== 0 || ay !== 0) ship.angle = Math.atan2(ay, ax);
  }
  if (ship.scooping) ship.fuel = Math.min(SHIP.fuelMax, ship.fuel + 6 * dt);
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
}

/** True when the skiff has no fuel and has drifted to a stop: stranded, run over. */
export function isStranded(ship) {
  return ship.fuel <= 0 && Math.hypot(ship.vx, ship.vy) < 4;
}

/** Keep the skiff inside the chart; the Reach has an edge, and it pushes back softly. */
export function clampToChart(ship, width, height) {
  if (ship.x < 20) { ship.x = 20; ship.vx = Math.abs(ship.vx) * 0.4; }
  if (ship.x > width - 20) { ship.x = width - 20; ship.vx = -Math.abs(ship.vx) * 0.4; }
  if (ship.y < 20) { ship.y = 20; ship.vy = Math.abs(ship.vy) * 0.4; }
  if (ship.y > height - 20) { ship.y = height - 20; ship.vy = -Math.abs(ship.vy) * 0.4; }
}

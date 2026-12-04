// The galaxy: stars, nebulae, Harborlight Station, the seven worlds and the belt.
// Built once per seed; the worlds themselves come from config, the decoration is seeded.
import { BELT, STATION, WORLD_HEIGHT, WORLD_WIDTH, WORLDS } from './config.js';

/** A starfield and nebula blobs that cover the whole chart, seeded so shots repeat. */
export function createGalaxy(random) {
  const stars = [];
  for (let i = 0; i < 520; i += 1) {
    stars.push({
      x: random.range(0, WORLD_WIDTH),
      y: random.range(0, WORLD_HEIGHT),
      size: random.range(0.6, 2.4),
      twinkle: random.range(0, Math.PI * 2),
      warm: random.next() < 0.22,
    });
  }
  const nebulae = [
    { x: 700, y: 600, r: 620, kind: 'ember' },
    { x: 2700, y: 1700, r: 700, kind: 'ice' },
    { x: 1800, y: 1100, r: 800, kind: 'violet' },
    { x: 3200, y: 400, r: 480, kind: 'ember' },
  ];
  const worlds = WORLDS.map((w) => ({ ...w, charted: false, revealed: !w.hidden }));
  return {
    stars,
    nebulae,
    station: { ...STATION },
    worlds,
    belt: createBelt(random),
  };
}

/** The asteroid belt: rocks scattered through the band, each with its own slow drift. */
export function createBelt(random) {
  const rocks = [];
  for (let i = 0; i < BELT.count; i += 1) {
    rocks.push({
      x: random.range(BELT.x0, BELT.x1),
      y: random.range(60, WORLD_HEIGHT - 60),
      radius: random.range(9, 30),
      vx: random.range(-14, 14),
      vy: random.range(-10, 10),
      spin: random.range(-0.6, 0.6),
      angle: random.range(0, Math.PI * 2),
      shade: random.range(0.35, 0.75),
    });
  }
  return rocks;
}

/** The nearest world inside survey range, or null when the skiff is in open space. */
export function nearestWorldInRange(galaxy, x, y, range) {
  let best = null;
  let bestDistance = range;
  for (const world of galaxy.worlds) {
    if (!world.revealed) continue;
    const d = Math.hypot(world.x - x, world.y - y) - world.radius;
    if (d < bestDistance) {
      bestDistance = d;
      best = world;
    }
  }
  return best;
}

/** How many worlds are charted, and which one is still out there. */
export function chartedCount(galaxy) {
  return galaxy.worlds.filter((w) => w.charted).length;
}

export function nextUncharted(galaxy) {
  return galaxy.worlds.find((w) => w.revealed && !w.charted) ?? null;
}

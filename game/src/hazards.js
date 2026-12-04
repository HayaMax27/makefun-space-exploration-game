// The asteroid belt: rocks drift through the band between the inner worlds and the
// Outer Dark, and a hit costs hull and knocks the skiff off course.
import { BELT, WORLD_HEIGHT } from './config.js';

/** Drift every rock one step; rocks wrap around the band so the belt never empties. */
export function stepBelt(rocks, dt) {
  for (const rock of rocks) {
    rock.x += rock.vx * dt;
    rock.y += rock.vy * dt;
    rock.angle += rock.spin * dt;
    if (rock.x < BELT.x0 - 40) rock.x = BELT.x1 + 30;
    if (rock.x > BELT.x1 + 40) rock.x = BELT.x0 - 30;
    if (rock.y < 20) rock.y = WORLD_HEIGHT - 30;
    if (rock.y > WORLD_HEIGHT - 20) rock.y = 30;
  }
}

/**
 * Test the skiff against every rock. On a hit the rock is shoved aside, the skiff bounces
 * away and loses hull; returns the number of hits this step (usually 0 or 1).
 */
export function collideBelt(rocks, ship) {
  let hits = 0;
  for (const rock of rocks) {
    const dx = ship.x - rock.x;
    const dy = ship.y - rock.y;
    const dist = Math.hypot(dx, dy);
    const min = rock.radius + 14;
    if (dist < min && dist > 0.01) {
      const nx = dx / dist;
      const ny = dy / dist;
      ship.x = rock.x + nx * min;
      ship.y = rock.y + ny * min;
      const push = BELT.bounce;
      ship.vx = nx * push + ship.vx * 0.2;
      ship.vy = ny * push + ship.vy * 0.2;
      rock.x -= nx * 6;
      rock.y -= ny * 6;
      ship.hull = Math.max(0, ship.hull - BELT.hitDamage);
      hits += 1;
    }
  }
  return hits;
}

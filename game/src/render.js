// The renderer: canvas, camera, the Reach itself, and every screen.
// The HUD never leaves the frame — fuel, hull, credits, the return window, the minimap
// and the discovery log are drawn on top of the game, whatever the camera shows.
import { PALETTE, SHIP, WORLD_HEIGHT, WORLD_WIDTH } from './config.js';
import { SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE, endHeadline } from './state.js';
import { chartedCount } from './galaxy.js';

export { SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE };

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  let width = 0;
  let height = 0;
  let dpr = 1;

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
  }
  resize();
  window.addEventListener('resize', resize);

  /** Camera: centred on the skiff, clamped so it never shows past the chart's edge. */
  function cameraFor(ship) {
    const cx = Math.max(width / 2, Math.min(WORLD_WIDTH - width / 2, ship.x));
    const cy = Math.max(height / 2, Math.min(WORLD_HEIGHT - height / 2, ship.y));
    return { x: cx - width / 2, y: cy - height / 2 };
  }

  function drawBackground(cam, time) {
    const g = ctx.createLinearGradient(0, 0, 0, height);
    g.addColorStop(0, PALETTE.spaceTop);
    g.addColorStop(1, PALETTE.spaceBottom);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, width, height);
  }

  function drawNebulae(galaxy, cam) {
    const kinds = { ember: PALETTE.nebulaEmber, ice: PALETTE.nebulaIce, violet: PALETTE.nebulaViolet };
    for (const n of galaxy.nebulae) {
      const sx = n.x - cam.x;
      const sy = n.y - cam.y;
      if (sx < -n.r || sx > width + n.r || sy < -n.r || sy > height + n.r) continue;
      const g = ctx.createRadialGradient(sx, sy, 0, sx, sy, n.r);
      g.addColorStop(0, kinds[n.kind]);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(sx, sy, n.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawStars(galaxy, cam, time) {
    for (const s of galaxy.stars) {
      const sx = s.x - cam.x;
      const sy = s.y - cam.y;
      if (sx < 0 || sx > width || sy < 0 || sy > height) continue;
      const tw = 0.55 + 0.45 * Math.sin(time * 1.4 + s.twinkle);
      ctx.globalAlpha = tw;
      ctx.fillStyle = s.warm ? '#ffd9a8' : '#cfe4ff';
      ctx.fillRect(sx, sy, s.size, s.size);
    }
    ctx.globalAlpha = 1;
  }

  function drawWorld(world, cam, time) {
    const sx = world.x - cam.x;
    const sy = world.y - cam.y;
    if (sx < -220 || sx > width + 220 || sy < -220 || sy > height + 220) return;
    const r = world.radius;
    // Atmosphere glow, then the body, then the markings that make it a place.
    const glow = ctx.createRadialGradient(sx, sy, r * 0.4, sx, sy, r * 1.9);
    glow.addColorStop(0, world.color + '44');
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(sx, sy, r * 1.9, 0, Math.PI * 2);
    ctx.fill();
    if (world.ring) {
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(-0.35);
      ctx.strokeStyle = 'rgba(255, 200, 140, 0.75)';
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 1.9, r * 0.5, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    const body = ctx.createRadialGradient(sx - r * 0.35, sy - r * 0.4, r * 0.1, sx, sy, r);
    body.addColorStop(0, '#ffffff');
    body.addColorStop(0.25, world.color);
    body.addColorStop(1, '#1a1430');
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.arc(sx, sy, r, 0, Math.PI * 2);
    ctx.fill();
    // Surface markings per kind: bands, craters, crystal spikes, storm swirls.
    ctx.fillStyle = 'rgba(10, 8, 30, 0.28)';
    if (world.kind === 'helium giant') {
      for (let i = -2; i <= 2; i += 1) {
        ctx.fillRect(sx - r, sy + i * r * 0.32, r * 2, r * 0.14);
      }
    } else if (world.kind === 'resonant crystal') {
      ctx.strokeStyle = 'rgba(255,255,255,0.7)';
      ctx.lineWidth = 2;
      for (let i = 0; i < 5; i += 1) {
        const a = (i / 5) * Math.PI * 2 + time * 0.1;
        ctx.beginPath();
        ctx.moveTo(sx + Math.cos(a) * r * 0.3, sy + Math.sin(a) * r * 0.3);
        ctx.lineTo(sx + Math.cos(a) * r * 0.85, sy + Math.sin(a) * r * 0.85);
        ctx.stroke();
      }
    } else {
      for (let i = 0; i < 4; i += 1) {
        const a = i * 1.7 + 0.4;
        ctx.beginPath();
        ctx.arc(sx + Math.cos(a) * r * 0.45, sy + Math.sin(a) * r * 0.4, r * 0.16, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    // Label: name above, state below — charted worlds wear a gold tick.
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(world.name.toUpperCase(), sx, sy - r - 26);
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillStyle = world.charted ? PALETTE.hudGold : PALETTE.hudDim;
    ctx.fillText(world.charted ? '✓ CHARTED' : world.kind.toUpperCase(), sx, sy - r - 10);
    if (world.hidden && !world.revealed) return;
  }

  function drawStation(station, cam, time) {
    const sx = station.x - cam.x;
    const sy = station.y - cam.y;
    if (sx < -160 || sx > width + 160 || sy < -160 || sy > height + 160) return;
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(Math.sin(time * 0.4) * 0.06);
    ctx.fillStyle = '#9fb6dd';
    ctx.fillRect(-34, -10, 68, 20);
    ctx.fillStyle = '#5a739e';
    ctx.fillRect(-10, -26, 20, 52);
    ctx.fillStyle = PALETTE.hudGold;
    ctx.beginPath();
    ctx.arc(0, 0, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#3d5a8a';
    ctx.fillRect(-46, -4, 12, 8);
    ctx.fillRect(34, -4, 12, 8);
    ctx.restore();
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.fillText('HARBORLIGHT STATION', sx, sy - 58);
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillStyle = PALETTE.hudGold;
    ctx.fillText('DOCK · FUEL · REPAIR', sx, sy - 42);
  }

  function drawBelt(rocks, cam) {
    for (const rock of rocks) {
      const sx = rock.x - cam.x;
      const sy = rock.y - cam.y;
      if (sx < -40 || sx > width + 40 || sy < -40 || sy > height + 40) continue;
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(rock.angle);
      ctx.fillStyle = `rgba(${Math.round(150 * rock.shade)}, ${Math.round(140 * rock.shade)}, ${Math.round(130 * rock.shade)}, 1)`;
      ctx.beginPath();
      ctx.moveTo(-rock.radius, -rock.radius * 0.5);
      ctx.lineTo(-rock.radius * 0.3, -rock.radius);
      ctx.lineTo(rock.radius * 0.8, -rock.radius * 0.4);
      ctx.lineTo(rock.radius, rock.radius * 0.5);
      ctx.lineTo(rock.radius * 0.2, rock.radius);
      ctx.lineTo(-rock.radius * 0.7, rock.radius * 0.6);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }

  function drawShip(ship, cam, time) {
    const sx = ship.x - cam.x;
    const sy = ship.y - cam.y;
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(ship.angle + Math.PI / 2);
    if (ship.thrusting) {
      const flick = 14 + Math.sin(time * 40) * 5;
      const flame = ctx.createLinearGradient(0, 12, 0, 12 + flick + 12);
      flame.addColorStop(0, '#fff3c4');
      flame.addColorStop(0.5, '#ff9a3c');
      flame.addColorStop(1, 'rgba(255, 90, 40, 0)');
      ctx.fillStyle = flame;
      ctx.beginPath();
      ctx.moveTo(-6, 12);
      ctx.lineTo(0, 12 + flick + 12);
      ctx.lineTo(6, 12);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = PALETTE.ship;
    ctx.beginPath();
    ctx.moveTo(0, -18);
    ctx.lineTo(11, 12);
    ctx.lineTo(4, 8);
    ctx.lineTo(-4, 8);
    ctx.lineTo(-11, 12);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = PALETTE.shipTrim;
    ctx.fillRect(-2, -8, 4, 12);
    ctx.fillStyle = '#7fd4ff';
    ctx.beginPath();
    ctx.arc(0, -6, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    // Survey channel ring around the skiff.
    if (ship.surveyTarget) {
      ctx.strokeStyle = PALETTE.hudGold;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(sx, sy, 30, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * ship.surveyProgress);
      ctx.stroke();
    }
  }

  function drawScanPulse(pulse, cam) {
    if (!pulse) return;
    const sx = pulse.x - cam.x;
    const sy = pulse.y - cam.y;
    const t = pulse.age / 1.1;
    ctx.strokeStyle = `rgba(127, 212, 255, ${0.9 * (1 - t)})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(sx, sy, pulse.radius * t, 0, Math.PI * 2);
    ctx.stroke();
  }

  function bar(x, y, w, h, frac, color, label, value) {
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w * Math.max(0, Math.min(1, frac)), h);
    ctx.strokeStyle = PALETTE.hudBorder;
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 0.5, y + 0.5, w, h);
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(label, x, y - 6);
    ctx.textAlign = 'right';
    ctx.fillText(value, x + w, y - 6);
  }

  function fmtTime(seconds) {
    const s = Math.max(0, Math.ceil(seconds));
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  }

  function drawHud(state, ship, galaxy, survey, screen) {
    // Top bar: fuel, hull, credits, return window, charted count.
    ctx.fillStyle = PALETTE.hudPanel;
    ctx.fillRect(0, 0, width, 64);
    ctx.strokeStyle = PALETTE.hudBorder;
    ctx.beginPath();
    ctx.moveTo(0, 64.5);
    ctx.lineTo(width, 64.5);
    ctx.stroke();
    const fuelColor = ship.fuel < 20 ? PALETTE.hudDanger : '#ff9a3c';
    const hullColor = ship.hull < 30 ? PALETTE.hudDanger : PALETTE.hudGood;
    bar(16, 40, 180, 12, ship.fuel / 100, fuelColor, 'FUEL', `${Math.round(ship.fuel)}`);
    bar(216, 40, 180, 12, ship.hull / 100, hullColor, 'HULL', `${Math.round(ship.hull)}`);
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillStyle = PALETTE.hudGold;
    ctx.fillText(`◈ ${state.credits} CREDITS`, 420, 50);
    const timeColor = state.timeLeft < 45 ? PALETTE.hudDanger : PALETTE.hudText;
    ctx.fillStyle = timeColor;
    ctx.fillText(`⏱ RETURN ${fmtTime(state.timeLeft)}`, 580, 50);
    ctx.fillStyle = PALETTE.hudText;
    ctx.fillText(`✦ CHARTED ${chartedCount(galaxy)}/7`, 780, 50);
    ctx.textAlign = 'right';
    ctx.fillStyle = PALETTE.hudDim;
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.fillText('KESTREL DRIFT — CHART OF THE EMBER REACH', width - 16, 50);

    // Discovery log, right side: the newest finds, always visible.
    const logW = 300;
    const logX = width - logW - 16;
    const logY = 80;
    ctx.fillStyle = PALETTE.hudPanel;
    ctx.fillRect(logX, logY, logW, 26 + state.log.length * 20 + 8);
    ctx.strokeStyle = PALETTE.hudBorder;
    ctx.strokeRect(logX + 0.5, logY + 0.5, logW, 26 + state.log.length * 20 + 8);
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillStyle = PALETTE.hudGold;
    ctx.fillText('📖 DISCOVERY LOG', logX + 10, logY + 18);
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillStyle = PALETTE.hudText;
    state.log.forEach((line, i) => {
      ctx.fillText(line.slice(0, 38), logX + 10, logY + 40 + i * 20);
    });
    if (state.log.length === 0) {
      ctx.fillStyle = PALETTE.hudDim;
      ctx.fillText('No discoveries yet — fly to a world, press E.', logX + 10, logY + 40);
    }

    // Minimap, bottom right: the whole Reach, the skiff, the belt, the worlds.
    const mapW = 220;
    const mapH = Math.round((mapW * WORLD_HEIGHT) / WORLD_WIDTH);
    const mapX = width - mapW - 16;
    const mapY = height - mapH - 38;
    ctx.fillStyle = PALETTE.hudPanel;
    ctx.fillRect(mapX - 6, mapY - 6, mapW + 12, mapH + 26);
    ctx.strokeStyle = PALETTE.hudBorder;
    ctx.strokeRect(mapX - 5.5, mapY - 5.5, mapW + 12, mapH + 26);
    ctx.fillStyle = 'rgba(255, 110, 40, 0.18)';
    ctx.fillRect(mapX + (1480 / WORLD_WIDTH) * mapW, mapY, ((1960 - 1480) / WORLD_WIDTH) * mapW, mapH);
    for (const world of galaxy.worlds) {
      if (!world.revealed) continue;
      ctx.fillStyle = world.charted ? PALETTE.hudGold : world.color;
      ctx.beginPath();
      ctx.arc(mapX + (world.x / WORLD_WIDTH) * mapW, mapY + (world.y / WORLD_HEIGHT) * mapH, world.charted ? 4 : 3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(mapX + (galaxy.station.x / WORLD_WIDTH) * mapW, mapY + (galaxy.station.y / WORLD_HEIGHT) * mapH, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.shipTrim;
    ctx.beginPath();
    ctx.arc(mapX + (ship.x / WORLD_WIDTH) * mapW, mapY + (ship.y / WORLD_HEIGHT) * mapH, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.fillStyle = PALETTE.hudDim;
    ctx.textAlign = 'left';
    ctx.fillText('EMBER REACH — MINIMAP', mapX, mapY + mapH + 16);

    // Controls hint, bottom left.
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillStyle = PALETTE.hudDim;
    ctx.fillText('WASD / arrows thrust · E survey / dock · Q scan · F fuel · R repair · P pause · M mute', 16, height - 16);

    // Context prompt, centred above the hint: what E does right now.
    if (screen === SCREEN_PLAY && survey.prompt) {
      ctx.font = 'bold 16px system-ui, sans-serif';
      ctx.textAlign = 'center';
      const pw = ctx.measureText(survey.prompt).width + 28;
      ctx.fillStyle = PALETTE.hudPanel;
      ctx.fillRect(width / 2 - pw / 2, height - 64, pw, 30);
      ctx.strokeStyle = PALETTE.hudGold;
      ctx.strokeRect(width / 2 - pw / 2 + 0.5, height - 63.5, pw, 30);
      ctx.fillStyle = PALETTE.hudGold;
      ctx.fillText(survey.prompt, width / 2, height - 43);
    }

    // Discovery banner, top centre: the find that just landed.
    if (survey.banner) {
      ctx.font = 'bold 26px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = PALETTE.hudGold;
      ctx.fillText(survey.banner.title, width / 2, 116);
      ctx.font = '16px system-ui, sans-serif';
      ctx.fillStyle = '#ffffff';
      ctx.fillText(survey.banner.detail, width / 2, 142);
    }
  }

  function drawTitle(state, galaxy, time) {
    ctx.fillStyle = 'rgba(4, 6, 18, 0.72)';
    ctx.fillRect(0, 0, width, height);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.hudGold;
    ctx.font = 'bold 58px system-ui, sans-serif';
    ctx.fillText('KESTREL DRIFT', width / 2, height * 0.3);
    ctx.fillStyle = '#ffffff';
    ctx.font = '22px system-ui, sans-serif';
    ctx.fillText('Chart of the Ember Reach', width / 2, height * 0.3 + 38);
    ctx.fillStyle = PALETTE.hudDim;
    ctx.font = '16px system-ui, sans-serif';
    ctx.fillText('Seven worlds wait in the Ember Reach. Chart them all, then dock at Harborlight', width / 2, height * 0.3 + 78);
    ctx.fillText('Station before the return window closes. Fuel is a decision — every burn costs.', width / 2, height * 0.3 + 102);
    ctx.fillStyle = PALETTE.hudText;
    ctx.font = 'bold 17px system-ui, sans-serif';
    ctx.fillText('WASD / arrows — thrust    E — survey / dock    Q — scan pulse', width / 2, height * 0.3 + 150);
    ctx.fillText('F — buy fuel    R — repair hull    P — pause    M — mute', width / 2, height * 0.3 + 178);
    ctx.fillStyle = PALETTE.hudGold;
    ctx.font = 'bold 20px system-ui, sans-serif';
    const blink = 0.6 + 0.4 * Math.sin(time * 3);
    ctx.globalAlpha = blink;
    ctx.fillText('— PRESS ENTER OR CLICK TO LAUNCH —', width / 2, height * 0.3 + 232);
    ctx.globalAlpha = 1;
    if (state.best > 0) {
      ctx.fillStyle = PALETTE.hudDim;
      ctx.font = '15px system-ui, sans-serif';
      ctx.fillText(`Best score: ${state.best}`, width / 2, height * 0.3 + 264);
    }
  }

  function drawPaused() {
    ctx.fillStyle = 'rgba(4, 6, 18, 0.66)';
    ctx.fillRect(0, 0, width, height);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 44px system-ui, sans-serif';
    ctx.fillText('PAUSED', width / 2, height / 2 - 10);
    ctx.fillStyle = PALETTE.hudDim;
    ctx.font = '17px system-ui, sans-serif';
    ctx.fillText('Press P or Enter to keep flying', width / 2, height / 2 + 28);
  }

  function drawOver(state, galaxy) {
    ctx.fillStyle = 'rgba(4, 6, 18, 0.78)';
    ctx.fillRect(0, 0, width, height);
    ctx.textAlign = 'center';
    const win = state.endReason === 'win';
    ctx.fillStyle = win ? PALETTE.hudGold : PALETTE.hudDanger;
    ctx.font = 'bold 34px system-ui, sans-serif';
    ctx.fillText(endHeadline(state.endReason), width / 2, height * 0.32);
    ctx.fillStyle = '#ffffff';
    ctx.font = '20px system-ui, sans-serif';
    ctx.fillText(`Worlds charted: ${chartedCount(galaxy)} / 7      Credits: ${state.credits}      Score: ${state.score}`, width / 2, height * 0.32 + 44);
    if (win) {
      ctx.fillStyle = PALETTE.hudGood;
      ctx.font = '17px system-ui, sans-serif';
      ctx.fillText('The Kestrel is home. The Ember Reach is mapped — every world, every find, on the chart.', width / 2, height * 0.32 + 76);
    } else {
      ctx.fillStyle = PALETTE.hudDim;
      ctx.font = '17px system-ui, sans-serif';
      ctx.fillText('The Reach keeps its secrets this time. Press R to fly again.', width / 2, height * 0.32 + 76);
    }
    ctx.fillStyle = PALETTE.hudGold;
    ctx.font = 'bold 19px system-ui, sans-serif';
    ctx.fillText('— PRESS R OR ENTER TO FLY AGAIN —', width / 2, height * 0.32 + 122);
  }

  /** Paint one frame: the world through the camera, then the HUD, then the screen over it. */
  function draw(view, time) {
    const { galaxy, ship, survey, state } = view;
    const screen = state.screen;
    const cam = cameraFor(ship);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    drawBackground(cam, time);
    drawNebulae(galaxy, cam);
    drawStars(galaxy, cam, time);
    drawBelt(galaxy.belt, cam);
    for (const world of galaxy.worlds) {
      if (world.revealed) drawWorld(world, cam, time);
    }
    drawStation(galaxy.station, cam, time);
    drawScanPulse(survey.scanPulse, cam);
    ship.surveyTarget = survey.target;
    ship.surveyProgress = survey.progress;
    drawShip(ship, cam, time);
    drawHud(state, ship, galaxy, survey, screen);
    if (screen === SCREEN_TITLE) drawTitle(state, galaxy, time);
    else if (screen === SCREEN_PAUSED) drawPaused();
    else if (screen === SCREEN_OVER) drawOver(state, galaxy);
  }

  return { draw, resize };
}

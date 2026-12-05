// Canvas rendering: the whole look of the game — parallax starfield,
// the ember star, planets with rings and night sides, the survey ship
// with its thrust flame, scan pulses, and the minimap. All art is drawn
// in code; there are no image assets.

import { PALETTE } from './config.js';

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const nebula = buildNebulaLayer();
  return { canvas, ctx, nebula, particles: [], popups: [], shake: 0 };
}

function buildNebulaLayer() {
  // Pre-rendered once: soft nebula clouds on an offscreen canvas.
  const c = document.createElement('canvas');
  c.width = 1800;
  c.height = 1200;
  const g = c.getContext('2d');
  const blobs = [
    [300, 300, 420, 'rgba(56, 89, 199, 0.20)'],
    [900, 200, 380, 'rgba(124, 58, 237, 0.16)'],
    [1500, 700, 460, 'rgba(14, 165, 164, 0.14)'],
    [500, 950, 400, 'rgba(190, 60, 90, 0.12)'],
    [1300, 1000, 360, 'rgba(56, 89, 199, 0.14)'],
  ];
  for (const [x, y, r, color] of blobs) {
    const grad = g.createRadialGradient(x, y, 0, x, y, r);
    grad.addColorStop(0, color);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grad;
    g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  return c;
}

export function addParticles(renderer, x, y, count, color, speed) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const v = (0.3 + Math.random() * 0.7) * speed;
    renderer.particles.push({
      x, y,
      vx: Math.cos(a) * v,
      vy: Math.sin(a) * v,
      life: 0.5 + Math.random() * 0.5,
      maxLife: 1,
      size: 1 + Math.random() * 2.5,
      color,
    });
  }
  if (renderer.particles.length > 400) renderer.particles.splice(0, renderer.particles.length - 400);
}

export function addPopup(renderer, x, y, text, color) {
  renderer.popups.push({ x, y, text, color: color || '#5eead4', life: 2.2 });
}

function drawShip(ctx, ship, time) {
  ctx.save();
  ctx.translate(ship.x, ship.y);
  ctx.rotate(ship.angle);
  ctx.scale(1.35, 1.35); // read clearly at a glance, even shrunk
  // Engine flame: flickers while thrusting, longer when braking is off.
  if (ship.thrusting) {
    const flick = 14 + Math.sin(time * 40) * 5 + Math.random() * 4;
    const grad = ctx.createLinearGradient(0, 8, 0, 8 + flick + 16);
    grad.addColorStop(0, 'rgba(255, 214, 120, 0.95)');
    grad.addColorStop(0.5, 'rgba(251, 146, 60, 0.8)');
    grad.addColorStop(1, 'rgba(251, 146, 60, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(-6, 8);
    ctx.lineTo(0, 8 + flick + 14);
    ctx.lineTo(6, 8);
    ctx.closePath();
    ctx.fill();
  }
  // Hull: a swept surveyor silhouette, teal with an amber stripe.
  ctx.fillStyle = '#cbd5e1';
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(0, -18);
  ctx.lineTo(11, 10);
  ctx.lineTo(5, 6);
  ctx.lineTo(0, 10);
  ctx.lineTo(-5, 6);
  ctx.lineTo(-11, 10);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#f59e0b';
  ctx.fillRect(-2.5, -8, 5, 10);
  ctx.fillStyle = '#5eead4';
  ctx.beginPath();
  ctx.arc(0, -9, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawPlanet(ctx, p, time) {
  ctx.save();
  ctx.translate(p.x, p.y);
  // Atmosphere glow.
  const glow = ctx.createRadialGradient(0, 0, p.radius * 0.6, 0, 0, p.radius * 1.6);
  glow.addColorStop(0, hexAlpha(p.color, 0.22));
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, 0, p.radius * 1.6, 0, Math.PI * 2);
  ctx.fill();
  // Rings first, behind the body.
  if (p.rings) {
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.55)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(0, 0, p.radius * 1.9, p.radius * 0.5, -0.35, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.25)';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.ellipse(0, 0, p.radius * 2.15, p.radius * 0.62, -0.35, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Body with a terminator: lit on the star side, dark on the far side.
  const body = ctx.createRadialGradient(-p.radius * 0.4, -p.radius * 0.4, p.radius * 0.1, 0, 0, p.radius);
  body.addColorStop(0, lighten(p.color));
  body.addColorStop(0.55, p.color);
  body.addColorStop(1, '#0b1020');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(0, 0, p.radius, 0, Math.PI * 2);
  ctx.fill();
  // Surface bands for gas giants, craters for rock.
  ctx.strokeStyle = 'rgba(255,255,255,0.18)';
  ctx.lineWidth = 2;
  if (p.kind.includes('gas')) {
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.ellipse(0, i * p.radius * 0.35, p.radius * 0.92, p.radius * 0.16, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  } else {
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.arc(-p.radius * 0.3, p.radius * 0.2, p.radius * 0.16, 0, Math.PI * 2);
    ctx.arc(p.radius * 0.35, -p.radius * 0.25, p.radius * 0.11, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  // Surveyed marker: a small teal ring and check.
  if (p.scanned) {
    ctx.save();
    ctx.strokeStyle = '#5eead4';
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 5]);
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.radius + 10, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }
  drawLabel(ctx, p.x, p.y + p.radius + 18, p.name, p.scanned ? '#5eead4' : '#e2e8f0');
}

function drawSite(ctx, s, time) {
  const pulse = 1 + Math.sin(time * 2 + s.pulse) * 0.12;
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.scale(pulse, pulse);
  const colors = {
    anomaly: '#c084fc',
    derelict: '#fbbf24',
    ruins: '#34d399',
    comet: '#7dd3fc',
    nebula: '#f472b6',
    artifact: '#facc15',
  };
  const color = colors[s.kind] || '#e2e8f0';
  const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, 34);
  glow.addColorStop(0, hexAlpha(color, 0.5));
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, 0, 34, 0, Math.PI * 2);
  ctx.fill();
  // Diamond marker, the surveyor's "worth reaching" beacon.
  ctx.strokeStyle = color;
  ctx.fillStyle = hexAlpha(color, 0.25);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, -12);
  ctx.lineTo(9, 0);
  ctx.lineTo(0, 12);
  ctx.lineTo(-9, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(0, 0, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  if (s.scanned) {
    ctx.save();
    ctx.strokeStyle = '#5eead4';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(s.x, s.y, 22, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
  drawLabel(ctx, s.x, s.y + 32, s.label, s.scanned ? '#5eead4' : '#fde68a');
}

function drawLabel(ctx, x, y, text, color) {
  ctx.font = '600 12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(3, 7, 18, 0.65)';
  const w = ctx.measureText(text).width + 10;
  ctx.fillRect(x - w / 2, y - 10, w, 16);
  ctx.fillStyle = color;
  ctx.fillText(text, x, y + 2);
}

function drawDepot(ctx, d, time) {
  ctx.save();
  ctx.translate(d.x, d.y);
  ctx.rotate(Math.sin(time * 0.5) * 0.05);
  ctx.fillStyle = '#1e293b';
  ctx.strokeStyle = '#fbbf24';
  ctx.lineWidth = 2;
  ctx.fillRect(-26, -10, 52, 20);
  ctx.strokeRect(-26, -10, 52, 20);
  ctx.fillStyle = '#fbbf24';
  ctx.fillRect(-8, -18, 16, 8);
  ctx.fillStyle = '#5eead4';
  ctx.font = '700 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('FUEL', 0, 4);
  ctx.restore();
  drawLabel(ctx, d.x, d.y + 34, d.name + ' — refuel', '#fbbf24');
}

function drawMinimap(ctx, sector, ship, view) {
  const w = 190;
  const h = 126;
  const x0 = view.width - w - 14;
  const y0 = view.height - h - 14;
  const sx = w / 3600;
  const sy = h / 2400;
  ctx.save();
  ctx.fillStyle = 'rgba(8, 18, 38, 0.85)';
  ctx.strokeStyle = 'rgba(94, 234, 212, 0.4)';
  ctx.lineWidth = 1;
  ctx.fillRect(x0, y0, w, h);
  ctx.strokeRect(x0, y0, w, h);
  // Star.
  ctx.fillStyle = '#ffb347';
  ctx.beginPath();
  ctx.arc(x0 + sector.star.x * sx, y0 + sector.star.y * sy, 4, 0, Math.PI * 2);
  ctx.fill();
  // Planets: teal once surveyed, pale before.
  for (const p of sector.planets) {
    ctx.fillStyle = p.scanned ? '#5eead4' : '#cbd5e1';
    ctx.beginPath();
    ctx.arc(x0 + p.x * sx, y0 + p.y * sy, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }
  // Sites: amber diamonds, hidden ones stay off the map.
  for (const s of sector.sites) {
    if (s.hidden) continue;
    ctx.fillStyle = s.scanned ? '#5eead4' : '#fbbf24';
    const px = x0 + s.x * sx;
    const py = y0 + s.y * sy;
    ctx.beginPath();
    ctx.moveTo(px, py - 3);
    ctx.lineTo(px + 3, py);
    ctx.lineTo(px, py + 3);
    ctx.lineTo(px - 3, py);
    ctx.closePath();
    ctx.fill();
  }
  // Ship.
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(x0 + ship.x * sx, y0 + ship.y * sy, 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.6)';
  ctx.beginPath();
  ctx.arc(x0 + ship.x * sx, y0 + ship.y * sy, 6, 0, Math.PI * 2);
  ctx.stroke();
  // Viewport rectangle.
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.strokeRect(x0 + view.x * sx, y0 + view.y * sy, view.width * sx, view.height * sy);
  ctx.fillStyle = '#8fb8b2';
  ctx.font = '600 10px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('SECTOR MAP', x0 + 4, y0 + 11);
  ctx.restore();
}

export function render(renderer, game, dt) {
  const { ctx, canvas } = renderer;
  const { sector, ship, survey, camera, time } = game;
  const w = canvas.width;
  const h = canvas.height;

  // Shake on damage, decaying fast.
  renderer.shake = Math.max(0, renderer.shake - dt * 30);
  const shx = (Math.random() - 0.5) * renderer.shake;
  const shy = (Math.random() - 0.5) * renderer.shake;

  // Space backdrop.
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, PALETTE.spaceTop);
  bg.addColorStop(1, PALETTE.spaceBottom);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(renderer.nebula, -camera.x * 0.1 - 100, -camera.y * 0.1 - 100, 1800, 1200);

  ctx.save();
  ctx.translate(-camera.x + shx, -camera.y + shy);

  // Parallax starfield: three layers drift at different rates.
  for (const s of sector.starfield) {
    const depth = 0.25 + s.layer * 0.25;
    const sx = (s.x - camera.x * depth) % 3600;
    const sy = (s.y - camera.y * depth) % 2400;
    const px = sx < 0 ? sx + 3600 : sx;
    const py = sy < 0 ? sy + 2400 : sy;
    const alpha = 0.4 + 0.6 * Math.abs(Math.sin(time * 0.8 + s.twinkle));
    ctx.fillStyle = `rgba(226, 232, 240, ${alpha * (0.5 + s.layer * 0.25)})`;
    ctx.fillRect(px, py, s.size, s.size);
  }

  // The ember star, with a heat-warning ring.
  const star = sector.star;
  const starGlow = ctx.createRadialGradient(star.x, star.y, star.radius * 0.4, star.x, star.y, star.radius * 3.2);
  starGlow.addColorStop(0, 'rgba(255, 179, 71, 0.55)');
  starGlow.addColorStop(0.4, 'rgba(249, 115, 22, 0.18)');
  starGlow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = starGlow;
  ctx.beginPath();
  ctx.arc(star.x, star.y, star.radius * 3.2, 0, Math.PI * 2);
  ctx.fill();
  const starBody = ctx.createRadialGradient(star.x - 20, star.y - 20, 10, star.x, star.y, star.radius);
  starBody.addColorStop(0, '#fff7cc');
  starBody.addColorStop(0.5, '#ffb347');
  starBody.addColorStop(1, '#ea580c');
  ctx.fillStyle = starBody;
  ctx.beginPath();
  ctx.arc(star.x, star.y, star.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(251, 113, 133, 0.5)';
  ctx.setLineDash([8, 8]);
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(star.x, star.y, 260, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  drawLabel(ctx, star.x, star.y + star.radius + 22, 'Ember Prime — scoop fuel, mind the heat', '#fdba74');

  // Home base.
  ctx.save();
  ctx.translate(sector.home.x, sector.home.y);
  ctx.fillStyle = '#1e293b';
  ctx.strokeStyle = '#5eead4';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, 30, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#5eead4';
  ctx.font = '700 10px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('PORT', 0, 3);
  ctx.restore();
  drawLabel(ctx, sector.home.x, sector.home.y + 48, 'Port Meridian — home base', '#5eead4');

  for (const d of sector.depots) drawDepot(ctx, d, time);
  for (const p of sector.planets) drawPlanet(ctx, p, time);
  for (const s of sector.sites) {
    if (!s.hidden) drawSite(ctx, s, time);
  }

  // Asteroids.
  for (const a of sector.asteroids) {
    ctx.save();
    ctx.translate(a.x, a.y);
    ctx.rotate(a.angle);
    ctx.fillStyle = '#78716c';
    ctx.strokeStyle = '#44403c';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-a.radius, -a.radius * 0.4);
    ctx.lineTo(-a.radius * 0.3, -a.radius);
    ctx.lineTo(a.radius * 0.7, -a.radius * 0.5);
    ctx.lineTo(a.radius, a.radius * 0.4);
    ctx.lineTo(a.radius * 0.2, a.radius);
    ctx.lineTo(-a.radius * 0.7, a.radius * 0.6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // Autopilot waypoint marker.
  if (game.input.waypoint) {
    const wp = game.input.waypoint;
    ctx.save();
    ctx.strokeStyle = 'rgba(94, 234, 212, 0.8)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(wp.x, wp.y, 10 + Math.sin(time * 5) * 3, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(wp.x - 16, wp.y);
    ctx.lineTo(wp.x + 16, wp.y);
    ctx.moveTo(wp.x, wp.y - 16);
    ctx.lineTo(wp.x, wp.y + 16);
    ctx.stroke();
    ctx.restore();
  }

  // Scan pulse: an expanding ring that answers the scan.
  if (survey.scan) {
    const body = survey.scan.body;
    const r = 20 + survey.scan.progress * 190;
    ctx.save();
    ctx.strokeStyle = `rgba(94, 234, 212, ${1 - survey.scan.progress})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(body.x, body.y, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(94, 234, 212, 0.9)';
    ctx.beginPath();
    ctx.arc(body.x, body.y, (body.radius || 26) + 12, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    drawLabel(ctx, body.x, body.y - (body.radius || 26) - 22,
      `SCANNING… ${Math.floor(survey.scan.progress * 100)}%`, '#5eead4');
  }

  // Scan-range hint ring around the ship when a body is in range.
  const near = game.nearestScannable;
  if (near && !survey.scan) {
    ctx.save();
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.7)';
    ctx.setLineDash([4, 6]);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(ship.x, ship.y, 170, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

  // Thrust particles behind the ship.
  if (ship.thrusting) {
    const bx = ship.x - Math.sin(ship.angle) * 14;
    const by = ship.y + Math.cos(ship.angle) * 14;
    addParticles(renderer, bx, by, 2, '#fb923c', 60);
  }

  drawShip(ctx, ship, time);

  // Particles and popups.
  for (const p of renderer.particles) {
    ctx.fillStyle = p.color;
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillRect(p.x, p.y, p.size, p.size);
  }
  ctx.globalAlpha = 1;
  ctx.font = '700 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  for (const pop of renderer.popups) {
    ctx.globalAlpha = Math.min(1, pop.life / 1.2);
    ctx.fillStyle = pop.color;
    ctx.fillText(pop.text, pop.x, pop.y);
  }
  ctx.globalAlpha = 1;

  ctx.restore();

  // Heat vignette when the star is cooking the hull.
  if (ship.heat > 40) {
    const v = ctx.createRadialGradient(w / 2, h / 2, h * 0.3, w / 2, h / 2, h * 0.75);
    v.addColorStop(0, 'rgba(239, 68, 68, 0)');
    v.addColorStop(1, `rgba(239, 68, 68, ${Math.min(0.45, (ship.heat - 40) / 120)})`);
    ctx.fillStyle = v;
    ctx.fillRect(0, 0, w, h);
  }

  drawMinimap(ctx, sector, ship, { x: camera.x, y: camera.y, width: w, height: h });
}

// Helpers for colour maths on hex strings.
function hexAlpha(hex, alpha) {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function lighten(hex) {
  const r = Math.min(255, parseInt(hex.slice(1, 3), 16) + 70);
  const g = Math.min(255, parseInt(hex.slice(3, 5), 16) + 70);
  const b = Math.min(255, parseInt(hex.slice(5, 7), 16) + 70);
  return `rgb(${r}, ${g}, ${b})`;
}

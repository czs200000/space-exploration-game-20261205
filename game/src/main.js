// FARLIGHT — Deep Survey: the game loop and state machine.
// Title → playing → debrief (mission complete, ship lost, or stranded).
// Owns the clock, collisions, depots, solar flares and the camera.

import { SECTOR, MISSION, SHIP, ECONOMY, HAZARDS } from './config.js';
import { buildSector, scannableBodies, totalSurveyValue } from './sector.js';
import { createShip, updateShip, updateStarEffects, rescueShip, refuelAtDepot } from './ship.js';
import { createSurvey, missionClock, logEntry, tryStartScan, updateScan, nearestScannable } from './scan.js';
import { createInput, bindInput } from './input.js';
import { bindHud, updateHud, showBanner, showScreen } from './hud.js';
import { createRenderer, render, addParticles, addPopup } from './render.js';
import { applyDemoPreset } from './demo.js';

const canvas = document.getElementById('game-canvas');
const renderer = createRenderer(canvas);

const game = {
  state: 'title', // title | playing | paused | debrief
  sector: buildSector(),
  ship: null,
  survey: null,
  input: createInput(),
  camera: { x: 0, y: 0 },
  time: 0,
  elapsed: 0, // real seconds of mission time
  clock: { sol: 1, hour: 0 },
  nearestScannable: null,
  totalBodies: 0,
  flare: null, // { at, warned } solar flare schedule
  endReason: null,
  endStats: null,
};

game.ship = createShip(game.sector.home);
game.survey = createSurvey();
game.totalBodies = scannableBodies(game.sector).length + 3; // +3 hidden sites

const hud = bindHud();
bindInput(game.input, canvas, (px, py) => ({
  x: px + game.camera.x,
  y: py + game.camera.y,
}));

function fitCanvas() {
  const wrap = document.getElementById('stage');
  canvas.width = wrap.clientWidth;
  canvas.height = wrap.clientHeight;
}
window.addEventListener('resize', fitCanvas);
fitCanvas();

function startMission() {
  game.sector = buildSector();
  game.ship = createShip(game.sector.home);
  game.survey = createSurvey();
  game.elapsed = 0;
  game.time = 0;
  game.clock = { sol: 1, hour: 0 };
  game.flare = scheduleFlare(90);
  game.state = 'playing';
  game.endReason = null;
  showScreen('stage');
  logEntry(game.survey, 'Charter accepted: survey the Ember sector in 10 sols.', 'info', game.clock);
  logEntry(game.survey, 'Port Meridian: fuel is full. The deep field pays best.', 'info', game.clock);
  showBanner(hud, 'Survey the sector — scan planets and sites, watch fuel and the clock.', '');
}

// A solar flare erupts on a schedule: a warning, then heat damage
// everywhere for a few seconds. The dangerous hours are worth planning around.
function scheduleFlare(afterSeconds) {
  return { at: game.elapsed + afterSeconds, warned: false, activeUntil: 0 };
}

function updateFlare(dt) {
  const flare = game.flare;
  if (!flare) return;
  if (!flare.warned && game.elapsed >= flare.at - HAZARDS.flareWarningSeconds) {
    flare.warned = true;
    showBanner(hud, 'SOLAR FLARE INCOMING — heat rising across the sector!', 'warn');
    logEntry(game.survey, 'Solar flare warning: heat rising across the sector.', 'warn', game.clock);
  }
  if (game.elapsed >= flare.at && flare.activeUntil === 0) {
    flare.activeUntil = game.elapsed + 6;
    showBanner(hud, 'SOLAR FLARE — hull taking heat damage!', 'danger');
    renderer.shake = 8;
  }
  if (flare.activeUntil > 0) {
    game.ship.hull = Math.max(0, game.ship.hull - 3 * dt);
    if (game.elapsed >= flare.activeUntil) {
      game.flare = scheduleFlare(75 + Math.random() * 60);
      logEntry(game.survey, 'Flare passed. Hull held.', 'info', game.clock);
    }
  }
}

function updateCamera(dt) {
  const targetX = game.ship.x - canvas.width / 2;
  const targetY = game.ship.y - canvas.height / 2;
  const k = 1 - Math.pow(0.001, dt); // smooth follow, framerate-independent
  game.camera.x += (targetX - game.camera.x) * k;
  game.camera.y += (targetY - game.camera.y) * k;
  game.camera.x = Math.max(0, Math.min(SECTOR.width - canvas.width, game.camera.x));
  game.camera.y = Math.max(0, Math.min(SECTOR.height - canvas.height, game.camera.y));
}

function updateAsteroids(dt) {
  for (const a of game.sector.asteroids) {
    a.x += a.vx * dt;
    a.y += a.vy * dt;
    a.angle += a.spin * dt;
    if (a.x < 60 || a.x > SECTOR.width - 60) a.vx *= -1;
    if (a.y < 60 || a.y > SECTOR.height - 60) a.vy *= -1;
    // A hit costs hull and knocks the ship, with a short grace period.
    const d = Math.hypot(game.ship.x - a.x, game.ship.y - a.y);
    if (d < a.radius + 14 && game.time > game.ship.invulnerableUntil) {
      game.ship.hull = Math.max(0, game.ship.hull - HAZARDS.asteroidDamage);
      game.ship.invulnerableUntil = game.time + 1.2;
      game.ship.vx += (game.ship.x - a.x) / d * 120;
      game.ship.vy += (game.ship.y - a.y) / d * 120;
      renderer.shake = 10;
      addParticles(renderer, game.ship.x, game.ship.y, 14, '#fb7185', 120);
      logEntry(game.survey, `Asteroid strike! Hull −${HAZARDS.asteroidDamage}.`, 'warn', game.clock);
      showBanner(hud, 'Asteroid strike! Hull damaged.', 'danger');
    }
  }
}

function updateDepots() {
  const ship = game.ship;
  for (const depot of game.sector.depots) {
    const d = Math.hypot(ship.x - depot.x, ship.y - depot.y);
    if (d < 90 && ship.fuel < SHIP.maxFuel) {
      const { units, cost } = refuelAtDepot(ship, game.survey.credits, 100);
      if (units > 0) {
        game.survey.credits = Math.round((game.survey.credits - cost) * 100) / 100;
        logEntry(game.survey, `${depot.name}: pumped ${units} fuel for ${cost} cr.`, 'info', game.clock);
        showBanner(hud, `${depot.name}: refuelled ${units} units for ${cost} cr.`, '');
        addPopup(renderer, ship.x, ship.y - 30, `+${units} FUEL`, '#fbbf24');
      }
    }
  }
}

function endMission(reason) {
  game.state = 'debrief';
  game.endReason = reason;
  const value = totalSurveyValue(game.sector);
  const rating = rateMission(game.survey, reason);
  game.endStats = {
    credits: game.survey.credits,
    scanned: game.survey.scannedCount,
    total: game.totalBodies,
    hull: Math.floor(game.ship.hull),
    fuel: Math.floor(game.ship.fuel),
    rating,
    target: MISSION.targetCredits,
    sectorValue: value,
  };
  fillDebrief(game.endStats, reason);
  showScreen('debrief-screen');
}

function rateMission(survey, reason) {
  if (reason === 'lost') return 'SHIP LOST — the Charter mourns the Farlight.';
  if (survey.credits >= MISSION.targetCredits) return 'CHARTER COMPLETE — a sector fully opened.';
  if (survey.credits >= 900) return 'SEASONED SURVEYOR — the Charter renews your contract.';
  if (survey.credits >= 400) return 'JOURNEYMAN — solid finds, further to go.';
  return 'GREENHORN — the deep field is still waiting.';
}

function fillDebrief(stats, reason) {
  const titles = {
    complete: 'MISSION COMPLETE',
    lost: 'SHIP LOST',
    stranded: 'STRANDED — the mission ends adrift',
  };
  document.getElementById('debrief-title').textContent = titles[reason] || titles.complete;
  document.getElementById('debrief-rating').textContent = stats.rating;
  document.getElementById('debrief-stats').innerHTML =
    `<div>Survey credits: <b>${stats.credits} cr</b> (charter target ${stats.target} cr)</div>` +
    `<div>Bodies surveyed: <b>${stats.scanned} / ${stats.total}</b></div>` +
    `<div>Hull: <b>${stats.hull}%</b> · Fuel: <b>${stats.fuel}%</b></div>` +
    `<div>Sector total value: <b>${stats.sectorValue} cr</b></div>`;
  const list = document.getElementById('debrief-discoveries');
  list.innerHTML = '';
  for (const d of game.survey.discoveries) {
    const li = document.createElement('li');
    li.textContent = `${d.name} (${d.kind}) — +${d.value} cr`;
    list.appendChild(li);
  }
  if (game.survey.discoveries.length === 0) {
    const li = document.createElement('li');
    li.textContent = 'Nothing surveyed. The sector keeps its secrets.';
    list.appendChild(li);
  }
}

function tick(now) {
  requestAnimationFrame(tick);
  const dt = Math.min(0.05, (now - (tick._last || now)) / 1000);
  tick._last = now;
  game.time += dt;

  if (game.state === 'title') {
    // The title screen shows the sector drifting behind the panel.
    game.camera.x = (Math.sin(game.time * 0.02) * 0.5 + 0.5) * (SECTOR.width - canvas.width);
    game.camera.y = (Math.cos(game.time * 0.013) * 0.5 + 0.5) * (SECTOR.height - canvas.height);
    render(renderer, game, dt);
    return;
  }

  if (game.state === 'paused') {
    render(renderer, game, 0);
    return;
  }

  if (game.state !== 'playing') {
    updateHud(hud, game); // keep the bars, clock and log live on pause/debrief
    render(renderer, game, 0);
    return;
  }

  // --- playing ---
  game.elapsed += dt;
  game.clock = missionClock(game.elapsed);

  if (game.input.pausePressed) {
    game.input.pausePressed = false;
    game.state = 'paused';
    showScreen('pause-screen');
    return;
  }

  // Planets drift on their orbits.
  for (const p of game.sector.planets) {
    p.angle += p.orbitSpeed * dt;
    p.x = SECTOR.width / 2 + Math.cos(p.angle) * p.orbit;
    p.y = SECTOR.height / 2 + Math.sin(p.angle) * p.orbit * 0.72;
  }

  const shipEvents = updateShip(game.ship, game.input, dt, game.time);
  for (const e of shipEvents) {
    if (e.type === 'stranded') {
      showBanner(hud, 'FUEL EMPTY — you are adrift. Call a rescue (R) if you can afford it.', 'danger');
      logEntry(game.survey, 'Fuel empty — adrift. A rescue tug costs 150 cr and 1 sol.', 'warn', game.clock);
    }
  }

  const starEvents = updateStarEffects(game.ship, game.sector.star, dt, game.time);
  for (const e of starEvents) {
    if (e.type === 'scoop' && Math.random() < dt * 2) {
      addParticles(renderer, game.ship.x, game.ship.y, 1, '#ffb347', 40);
    }
  }

  updateAsteroids(dt);
  updateDepots();
  updateFlare(dt);

  // Scanning: E key or the SCAN button.
  if (game.input.scanPressed) {
    game.input.scanPressed = false;
    const res = tryStartScan(game.survey, game.ship, scannableBodies(game.sector), game.clock);
    if (res && !res.ok) showBanner(hud, res.reason, 'warn');
  }
  const scanEvents = updateScan(game.survey, game.ship, game.sector, dt, game.clock);
  for (const e of scanEvents) {
    if (e.type === 'discovered') {
      const body = e.body;
      addParticles(renderer, body.x, body.y, 26, '#5eead4', 130);
      addPopup(renderer, body.x, body.y - (body.radius || 26) - 24, `+${e.value} cr`, '#5eead4');
      for (const extra of e.extra || []) {
        if (extra.type === 'salvage-fuel') {
          game.ship.fuel = Math.min(SHIP.maxFuel, game.ship.fuel + extra.amount);
        }
      }
    }
  }

  // Demo attract mode (?demo=cover|deep): keep the showcase scan pulsing so
  // a screenshot always catches the scan answering, instead of the scan
  // finishing and the ring going quiet. The loop never banks the discovery.
  if (game.demoAutoScan) {
    const body = game.demoAutoScan;
    const d = Math.hypot(game.ship.x - body.x, game.ship.y - body.y) - (body.radius || 26);
    if (!game.survey.scan && d < 170 && !body.scanned) {
      game.survey.scan = { body, progress: 0.15 };
    } else if (game.survey.scan && game.survey.scan.progress >= 0.9) {
      game.survey.scan.progress = 0.15;
    }
  }

  game.nearestScannable = nearestScannable(game.ship, scannableBodies(game.sector));

  // Stranded: R calls the rescue tug while the ship still drifts.
  if (game.ship.fuel <= 0 && game.input.restartPressed) {
    game.input.restartPressed = false;
    const res = rescueShip(game.ship, game.sector.home, game.survey.credits);
    if (res.ok) {
      game.survey.credits -= res.cost;
      game.elapsed += 60; // the rescue eats a sol
      logEntry(game.survey, `Rescue tug towed you home: −${res.cost} cr, −1 sol.`, 'warn', game.clock);
      showBanner(hud, 'Rescued — towed back to Port Meridian.', 'warn');
    } else {
      showBanner(hud, `Rescue costs ${res.cost} cr — you cannot afford it. Mission over.`, 'danger');
      endMission('stranded');
      return;
    }
  }
  game.input.restartPressed = false;

  // Particles age.
  for (const p of renderer.particles) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.life -= dt;
  }
  renderer.particles = renderer.particles.filter((p) => p.life > 0);
  for (const pop of renderer.popups) {
    pop.y -= 18 * dt;
    pop.life -= dt;
  }
  renderer.popups = renderer.popups.filter((p) => p.life > 0);

  updateCamera(dt);
  updateHud(hud, game);

  // End conditions.
  if (game.ship.hull <= 0) {
    endMission('lost');
    return;
  }
  if (game.elapsed >= MISSION.sols * MISSION.secondsPerSol) {
    endMission('complete');
    return;
  }

  render(renderer, game, dt);
}

// --- wiring: title, pause, debrief and scan buttons ---
document.getElementById('start-button').addEventListener('click', startMission);
document.getElementById('resume-button').addEventListener('click', () => {
  game.state = 'playing';
  showScreen('stage');
});
document.getElementById('restart-button').addEventListener('click', startMission);
document.getElementById('scan-button').addEventListener('click', () => {
  game.input.scanPressed = true;
});
document.getElementById('debrief-again').addEventListener('click', () => {
  startMission();
});
document.getElementById('pause-quit').addEventListener('click', () => {
  game.state = 'title';
  showScreen('title-screen');
});

// Debug handle for automated play-testing (screenshots, state checks).
window.__farlight = game;

// Demo presets (?demo=cover etc.) set up a rich scene for screenshots.
applyDemoPreset(game, { startMission, endMission, logEntry });

requestAnimationFrame(tick);

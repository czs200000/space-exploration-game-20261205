// Demo presets (?demo=cover|deep|depot|end): set up a rich, mid-mission
// scene so screenshots show the game at its best. These are the game's
// own attract mode — the same code path a player reaches by playing.

import { logEntry } from './scan.js';

function markSurveyed(game, body, value, clock, helpers) {
  body.scanned = true;
  body.discovered = true;
  game.survey.credits += value;
  game.survey.scannedCount += 1;
  game.survey.discoveries.push({ name: body.name || body.label, kind: body.kind, value });
  logEntry(game.survey, `Surveyed ${body.name || body.label} (${body.kind}) +${value} cr`, 'find', clock);
}

export function applyDemoPreset(game, helpers) {
  const params = new URLSearchParams(window.location.search);
  const demo = params.get('demo');
  if (!demo) return;
  const { startMission } = helpers;
  startMission();

  let clock = game.clock;
  const ship = game.ship;
  const sector = game.sector;

  // Keep the next solar flare away from the screenshot: a flare scheduled
  // before the preset's clock would fire the moment the scene opens.
  const calmSkies = () => {
    game.flare = { at: game.elapsed + 50, warned: false, activeUntil: 0 };
  };

  if (demo === 'cover') {
    // Mid-mission near the ringed gas giant, a scan running, log full.
    game.elapsed = 2 * 60 + 14; // Sol 3, 14:00
    game.clock = { sol: 3, hour: 14 };
    clock = game.clock;
    const giant = sector.planets.find((p) => p.kind === 'ringed gas giant');
    const ocean = sector.planets.find((p) => p.kind === 'ocean');
    const rock = sector.planets.find((p) => p.kind === 'barren rock');
    const comet = sector.sites.find((s) => s.kind === 'comet' && !s.hidden);
    markSurveyed(game, ocean, 120, clock, helpers);
    markSurveyed(game, rock, 60, clock, helpers);
    if (comet) markSurveyed(game, comet, 90, clock, helpers);
    ship.x = giant.x + giant.radius + 130;
    ship.y = giant.y - 40;
    ship.vx = 0;
    ship.vy = 0;
    ship.fuel = 78;
    game.demoAutoScan = giant; // main loop keeps a scan running on this body
    game.survey.scan = { body: giant, progress: 0.45 };
    calmSkies();
  }

  if (demo === 'deep') {
    // Out in the deep field beside an anomaly, scan pulse answering.
    game.elapsed = 5 * 60 + 41;
    game.clock = { sol: 6, hour: 41 };
    clock = game.clock;
    const anomaly = sector.sites.find((s) => s.kind === 'anomaly' && !s.hidden);
    const ruins = sector.sites.find((s) => s.kind === 'ruins' && !s.hidden);
    const garden = sector.planets.find((p) => p.kind === 'garden world');
    if (garden) markSurveyed(game, garden, 390, clock, helpers);
    if (ruins) markSurveyed(game, ruins, 320, clock, helpers);
    logEntry(game.survey, 'Anomaly readings reveal 2 hidden sites in the deep field.', 'info', clock);
    const target = anomaly || ruins;
    if (target) {
      ship.x = target.x + 110;
      ship.y = target.y + 60;
      ship.fuel = 52;
      game.demoAutoScan = target;
      game.survey.scan = { body: target, progress: 0.6 };
    }
    calmSkies();
  }

  if (demo === 'depot') {
    // Docked at the far depot, asteroids drifting past, fuel topping up.
    game.elapsed = 7 * 60 + 22;
    game.clock = { sol: 8, hour: 22 };
    clock = game.clock;
    const depot = sector.depots[1];
    const ice = sector.planets.find((p) => p.kind === 'ice world');
    const volcanic = sector.planets.find((p) => p.kind === 'volcanic');
    if (ice) markSurveyed(game, ice, 110, clock, helpers);
    if (volcanic) markSurveyed(game, volcanic, 130, clock, helpers);
    logEntry(game.survey, 'Depot Farlight: pumped 48 fuel for 19.2 cr.', 'info', clock);
    logEntry(game.survey, 'Asteroid strike! Hull −12.', 'warn', clock);
    ship.x = depot.x - 120;
    ship.y = depot.y + 40;
    ship.fuel = 64;
    ship.hull = 88;
    calmSkies();
  }

  if (demo === 'end') {
    // The debrief after a full 10-sol charter.
    game.elapsed = 9 * 60 + 58;
    game.clock = { sol: 10, hour: 58 };
    clock = game.clock;
    const garden = sector.planets.find((p) => p.kind === 'garden world');
    const giant = sector.planets.find((p) => p.kind === 'ringed gas giant');
    const artifact = sector.sites.find((s) => s.kind === 'artifact' && !s.hidden);
    const anomaly = sector.sites.find((s) => s.kind === 'anomaly' && !s.hidden);
    if (garden) markSurveyed(game, garden, 390, clock, helpers);
    if (giant) markSurveyed(game, giant, 300, clock, helpers);
    if (artifact) markSurveyed(game, artifact, 600, clock, helpers);
    if (anomaly) markSurveyed(game, anomaly, 270, clock, helpers);
    logEntry(game.survey, 'Anomaly readings reveal 2 hidden sites in the deep field.', 'info', clock);
    ship.fuel = 31;
    ship.hull = 76;
    helpers.endMission('complete');
  }
}

// Scanning and discoveries: what the surveyor finds, what it pays, and
// how a find changes the next move. The survey log is the mission's memory.

import { SCAN, ECONOMY } from './config.js';
import { deepFieldBonus } from './sector.js';

export function createSurvey() {
  return {
    credits: 0,
    scannedCount: 0,
    log: [], // { sol, hour, text, kind } newest first, capped in hud.js
    scan: null, // { body, progress } while a scan is running
    discoveries: [], // bodies fully surveyed, for the debrief
  };
}

export function missionClock(elapsedSeconds) {
  const totalHours = Math.floor(elapsedSeconds);
  const sol = Math.min(10, Math.floor(totalHours / 60) + 1);
  const hour = totalHours % 60;
  return { sol, hour };
}

export function logEntry(survey, text, kind, clock) {
  survey.log.unshift({
    sol: clock.sol,
    hour: clock.hour,
    text,
    kind: kind || 'info',
  });
  if (survey.log.length > 40) survey.log.length = 40;
}

// Begin a scan when the ship is close enough to an unscanned body.
// Returns a message for the player, or null when nothing can start.
export function tryStartScan(survey, ship, bodies, clock) {
  if (survey.scan) return null;
  let best = null;
  let bestDist = Infinity;
  for (const body of bodies) {
    if (body.scanned) continue;
    const d = Math.hypot(ship.x - body.x, ship.y - body.y) - (body.radius || 26);
    if (d < SCAN.range && d < bestDist) {
      best = body;
      bestDist = d;
    }
  }
  if (!best) return { ok: false, reason: 'No unscanned body in scan range. Fly closer.' };
  survey.scan = { body: best, progress: 0 };
  return { ok: true, body: best };
}

// Advance an active scan. Returns completed discovery events.
export function updateScan(survey, ship, sector, dt, clock) {
  const events = [];
  const scan = survey.scan;
  if (!scan) return events;
  const body = scan.body;
  const d = Math.hypot(ship.x - body.x, ship.y - body.y) - (body.radius || 26);
  if (d > SCAN.range + 60) {
    // Drifted out of range: the scan aborts, the find waits for another pass.
    survey.scan = null;
    logEntry(survey, `Scan of ${body.name || body.label} aborted — out of range.`, 'warn', clock);
    events.push({ type: 'scan-aborted', body });
    return events;
  }
  scan.progress += dt / SCAN.seconds;
  if (scan.progress >= 1) {
    survey.scan = null;
    events.push(completeDiscovery(survey, sector, body, clock));
  }
  return events;
}

function completeDiscovery(survey, sector, body, clock) {
  body.scanned = true;
  body.discovered = true;
  const bonus = deepFieldBonus(sector, body);
  const value = Math.round(body.value * bonus);
  survey.credits += value;
  survey.scannedCount += 1;
  survey.discoveries.push({ name: body.name || body.label, kind: body.kind, value });
  const far = bonus > 1 ? ' — deep-field bonus!' : '';
  logEntry(survey, `Surveyed ${body.name || body.label} (${body.kind}) +${value} cr${far}`, 'find', clock);

  // Discoveries that change the next move.
  const extra = [];
  if (body.kind === 'anomaly') {
    // An anomaly's readings expose hidden deep-field sites on the map.
    let revealed = 0;
    for (const site of sector.sites) {
      if (site.hidden) {
        site.hidden = false;
        revealed++;
        if (revealed >= 2) break;
      }
    }
    if (revealed > 0) {
      logEntry(survey, `Anomaly readings reveal ${revealed} hidden site${revealed > 1 ? 's' : ''} in the deep field.`, 'info', clock);
      extra.push({ type: 'revealed', count: revealed });
    }
  }
  if (body.kind === 'derelict') {
    logEntry(survey, `Salvaged ${ECONOMY.derelictFuelBonus} fuel from the derelict.`, 'info', clock);
    extra.push({ type: 'salvage-fuel', amount: ECONOMY.derelictFuelBonus });
  }
  if (body.kind === 'ruins' || body.kind === 'artifact') {
    logEntry(survey, `The find is logged with the Charter — surveyors will follow your beacon.`, 'info', clock);
    extra.push({ type: 'charter' });
  }
  return { type: 'discovered', body, value, extra };
}

// Nearest unscanned body in range, for the SCAN button's label.
export function nearestScannable(ship, bodies) {
  let best = null;
  let bestDist = Infinity;
  for (const body of bodies) {
    if (body.scanned) continue;
    const d = Math.hypot(ship.x - body.x, ship.y - body.y) - (body.radius || 26);
    if (d < SCAN.range && d < bestDist) {
      best = body;
      bestDist = d;
    }
  }
  return best;
}

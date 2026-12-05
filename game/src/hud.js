// HUD and survey log: the DOM panels around the canvas — fuel, hull,
// credits, the mission clock, the scan button and the log of what was
// found. Updated from game state; the log keeps the newest entry on top.

export function bindHud() {
  return {
    fuelBar: document.getElementById('fuel-bar'),
    fuelText: document.getElementById('fuel-text'),
    hullBar: document.getElementById('hull-bar'),
    hullText: document.getElementById('hull-text'),
    creditsText: document.getElementById('credits-text'),
    clockText: document.getElementById('clock-text'),
    scannedText: document.getElementById('scanned-text'),
    scanButton: document.getElementById('scan-button'),
    logList: document.getElementById('log-list'),
    banner: document.getElementById('banner'),
    _lastLogLength: 0,
  };
}

export function updateHud(hud, game) {
  const { ship, survey, clock, nearestScannable } = game;
  hud.fuelBar.style.width = `${ship.fuel}%`;
  hud.fuelBar.className = 'bar-fill' + (ship.fuel < 25 ? ' low' : '');
  hud.fuelText.textContent = `${Math.floor(ship.fuel)} / 100`;
  hud.hullBar.style.width = `${ship.hull}%`;
  hud.hullBar.className = 'bar-fill hull' + (ship.hull < 30 ? ' low' : '');
  hud.hullText.textContent = `${Math.floor(ship.hull)} / 100`;
  hud.creditsText.textContent = `${survey.credits} cr`;
  hud.clockText.textContent = `Sol ${clock.sol} — ${String(clock.hour).padStart(2, '0')}:00`;
  hud.scannedText.textContent = `${survey.scannedCount} / ${game.totalBodies} surveyed`;

  // The scan button names what is in range, or says why it cannot fire.
  if (survey.scan) {
    hud.scanButton.textContent = `SCANNING… ${Math.floor(survey.scan.progress * 100)}%`;
    hud.scanButton.disabled = true;
  } else if (nearestScannable) {
    const name = nearestScannable.name || nearestScannable.label;
    hud.scanButton.textContent = `SCAN ${name.toUpperCase()}`;
    hud.scanButton.disabled = false;
  } else {
    hud.scanButton.textContent = 'SCAN — FLY TO A BODY';
    hud.scanButton.disabled = true;
  }

  // The log: re-render only when it grew, newest first.
  if (survey.log.length !== hud._lastLogLength) {
    hud._lastLogLength = survey.log.length;
    hud.logList.innerHTML = '';
    for (const entry of survey.log.slice(0, 14)) {
      const li = document.createElement('li');
      li.className = `log-${entry.kind}`;
      li.textContent = `Sol ${entry.sol} ${String(entry.hour).padStart(2, '0')}:00 — ${entry.text}`;
      hud.logList.appendChild(li);
    }
  }
}

// A one-line banner under the top bar: warnings, rescues, discoveries.
export function showBanner(hud, text, tone) {
  hud.banner.textContent = text;
  hud.banner.className = `banner ${tone || ''}`;
  clearTimeout(hud._bannerTimer);
  hud._bannerTimer = setTimeout(() => {
    hud.banner.textContent = '';
    hud.banner.className = 'banner';
  }, 5000);
}

export function showScreen(id) {
  for (const el of document.querySelectorAll('.screen')) el.classList.add('hidden');
  const target = document.getElementById(id);
  if (target) target.classList.remove('hidden');
}

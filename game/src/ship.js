// Ship physics: Newtonian thrust and drift, fuel burn, hull damage,
// star scooping and the rescue that saves a stranded surveyor.

import { SHIP, HAZARDS, ECONOMY } from './config.js';

export function createShip(home) {
  return {
    x: home.x,
    y: home.y + 60,
    vx: 0,
    vy: 0,
    angle: -Math.PI / 2, // nose up
    fuel: SHIP.startFuel,
    hull: SHIP.startHull,
    thrusting: false,
    braking: false,
    heat: 0, // builds near the star; cools off in open space
    invulnerableUntil: 0,
  };
}

// Steer the ship for one frame. `input` carries the held keys and an
// optional autopilot waypoint (mouse click). Returns events for the log.
export function updateShip(ship, input, dt, now) {
  const events = [];
  let ax = 0;
  let ay = 0;
  let burning = false;

  if (input.up) { ay -= 1; burning = true; }
  if (input.down) { ay += 1; burning = true; }
  if (input.left) { ax -= 1; burning = true; }
  if (input.right) { ax += 1; burning = true; }

  // Autopilot: click a point on the map and the ship burns toward it.
  if (input.waypoint && !burning) {
    const dx = input.waypoint.x - ship.x;
    const dy = input.waypoint.y - ship.y;
    const dist = Math.hypot(dx, dy);
    if (dist > 24) {
      ax = dx / dist;
      ay = dy / dist;
      burning = true;
      if (dist < 90) {
        // Ease off as we arrive so the ship does not overshoot and circle.
        ax *= dist / 90;
        ay *= dist / 90;
      }
    } else {
      input.waypoint = null;
    }
  }

  const mag = Math.hypot(ax, ay);
  if (mag > 0 && ship.fuel > 0) {
    ax = (ax / mag) * SHIP.thrust;
    ay = (ay / mag) * SHIP.thrust;
    ship.vx += ax * dt;
    ship.vy += ay * dt;
    ship.fuel = Math.max(0, ship.fuel - SHIP.thrustFuelPerSecond * dt * Math.min(1, mag));
    ship.thrusting = true;
    const targetAngle = Math.atan2(ay, ax) + Math.PI / 2;
    ship.angle = turnToward(ship.angle, targetAngle, dt * 6);
  } else {
    ship.thrusting = false;
  }

  // Space brake: kills velocity fast, at a small fuel cost.
  if (input.brake && ship.fuel > 0) {
    const speed = Math.hypot(ship.vx, ship.vy);
    if (speed > 1) {
      const factor = Math.max(0, 1 - 2.6 * dt);
      ship.vx *= factor;
      ship.vy *= factor;
      ship.fuel = Math.max(0, ship.fuel - SHIP.brakeFuelPerSecond * dt);
      ship.braking = true;
    }
  } else {
    ship.braking = false;
  }

  // Drag and speed cap: the drift you can see, never a runaway.
  const damp = Math.max(0, 1 - SHIP.drag * dt);
  ship.vx *= damp;
  ship.vy *= damp;
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > SHIP.maxSpeed) {
    ship.vx = (ship.vx / speed) * SHIP.maxSpeed;
    ship.vy = (ship.vy / speed) * SHIP.maxSpeed;
  }

  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;

  // The sector has an edge: bounce softly off it, it costs hull.
  const m = 40;
  if (ship.x < m) { ship.x = m; ship.vx = Math.abs(ship.vx) * 0.5; }
  if (ship.x > 3600 - m) { ship.x = 3600 - m; ship.vx = -Math.abs(ship.vx) * 0.5; }
  if (ship.y < m) { ship.y = m; ship.vy = Math.abs(ship.vy) * 0.5; }
  if (ship.y > 2400 - m) { ship.y = 2400 - m; ship.vy = -Math.abs(ship.vy) * 0.5; }

  if (ship.fuel <= 0 && !ship.strandedNoted) {
    ship.strandedNoted = true;
    events.push({ type: 'stranded' });
  }
  if (ship.fuel > 1) ship.strandedNoted = false;
  return events;
}

// Heat near the star and fuel scooping: the star gives and takes.
export function updateStarEffects(ship, star, dt, now) {
  const events = [];
  const d = Math.hypot(ship.x - star.x, ship.y - star.y);
  if (d < HAZARDS.starHeatRadius) {
    ship.heat = Math.min(100, ship.heat + 26 * dt);
    if (ship.heat > 60 && now > ship.invulnerableUntil) {
      ship.hull = Math.max(0, ship.hull - HAZARDS.starHeatPerSecond * dt);
      ship.invulnerableUntil = now + 0.5;
      events.push({ type: 'heat' });
    }
  } else {
    ship.heat = Math.max(0, ship.heat - 18 * dt);
  }
  if (d < HAZARDS.scoopRadius && d > star.radius + 30 && ship.fuel < SHIP.maxFuel) {
    const gained = HAZARDS.scoopFuelPerSecond * dt;
    ship.fuel = Math.min(SHIP.maxFuel, ship.fuel + gained);
    events.push({ type: 'scoop', amount: gained });
  }
  return events;
}

// A rescue tug tows a stranded ship home: credits and a sol for the ride.
export function rescueShip(ship, home, credits) {
  if (credits < ECONOMY.rescueCost) return { ok: false, cost: ECONOMY.rescueCost };
  ship.x = home.x;
  ship.y = home.y + 60;
  ship.vx = 0;
  ship.vy = 0;
  ship.fuel = 40;
  ship.heat = 0;
  return { ok: true, cost: ECONOMY.rescueCost };
}

// Buy fuel at a depot. Returns how much was actually pumped.
export function refuelAtDepot(ship, credits, wantUnits) {
  const room = SHIP.maxFuel - ship.fuel;
  const affordable = Math.floor(credits / ECONOMY.refuelCostPerUnit);
  const units = Math.max(0, Math.min(room, affordable, wantUnits));
  if (units <= 0) return { units: 0, cost: 0 };
  ship.fuel += units;
  return { units, cost: Math.round(units * ECONOMY.refuelCostPerUnit * 100) / 100 };
}

export function turnToward(angle, target, maxStep) {
  let diff = target - angle;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  if (Math.abs(diff) <= maxStep) return target;
  return angle + Math.sign(diff) * maxStep;
}

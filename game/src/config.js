// FARLIGHT — Deep Survey: tuning constants and shared types.
// One file, one job: every number the game balances on lives here.

export const SECTOR = {
  width: 3600,
  height: 2400,
  seed: 20261205,
};

export const MISSION = {
  sols: 10, // the survey window: 10 sols, then the debrief
  secondsPerSol: 60, // 1 real second = 1 mission hour, 1 sol = 60 s
  targetCredits: 1500, // reach this to earn the "Charter Complete" rating
};

export const SHIP = {
  maxFuel: 100,
  maxHull: 100,
  thrust: 260, // px/s^2
  maxSpeed: 320, // px/s
  drag: 0.55, // velocity damping per second
  thrustFuelPerSecond: 3.2,
  brakeFuelPerSecond: 1.0,
  startFuel: 100,
  startHull: 100,
};

export const SCAN = {
  range: 170, // px: how close you must be to scan a site
  seconds: 2.5, // how long a scan takes
};

export const ECONOMY = {
  refuelCostPerUnit: 0.4, // credits per unit of fuel at a depot
  rescueCost: 150, // credits a rescue tug charges when you run dry
  rescueTimeSols: 1, // sols the rescue costs you
  derelictFuelBonus: 30, // fuel salvaged from a derelict
};

export const HAZARDS = {
  asteroidDamage: 12,
  starHeatRadius: 260, // px from the star's centre: heat damage zone
  starHeatPerSecond: 9,
  scoopRadius: 300, // px: inside this you scoop fuel from the star
  scoopFuelPerSecond: 14,
  flareWarningSeconds: 4,
};

// Colour palette for the fiction: deep-space blues, ember orange star,
// teal survey UI. All art is drawn in code; no image assets.
export const PALETTE = {
  spaceTop: '#050914',
  spaceBottom: '#0a1230',
  hudPanel: 'rgba(8, 18, 38, 0.82)',
  hudBorder: 'rgba(94, 234, 212, 0.35)',
  hudText: '#d7f3ee',
  hudDim: '#8fb8b2',
  accent: '#5eead4',
  amber: '#fbbf24',
  danger: '#fb7185',
  star: '#ffb347',
};

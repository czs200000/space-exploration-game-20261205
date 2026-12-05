// Sector generation: one star, eight planets, survey sites, depots and
// asteroid belts, all placed by the seeded RNG so the map never changes.
// Sites further from home base pay more: the map rewards going further.

import { SECTOR } from './config.js';
import { makeRng, pick, range, rangeInt } from './random.js';

// Original names for this fiction: no borrowed planets, ships or factions.
const PLANET_DEFS = [
  { name: 'Thalassa', kind: 'ocean', color: '#38bdf8', radius: 46, value: 120 },
  { name: 'Vermilion Reach', kind: 'ringed gas giant', color: '#f59e0b', radius: 72, value: 200, rings: true },
  { name: 'Kestrel Rock', kind: 'barren rock', color: '#a8a29e', radius: 30, value: 60 },
  { name: 'Iceline', kind: 'ice world', color: '#bae6fd', radius: 38, value: 110 },
  { name: 'Cinder', kind: 'volcanic', color: '#f97316', radius: 34, value: 130 },
  { name: 'Verdant Hollow', kind: 'garden world', color: '#4ade80', radius: 50, value: 260 },
  { name: 'Duskmere', kind: 'desert world', color: '#d6a35c', radius: 40, value: 140 },
  { name: 'The Pale Sister', kind: 'frozen dwarf', color: '#cbd5e1', radius: 24, value: 90 },
];

const SITE_DEFS = [
  { kind: 'anomaly', label: 'Uncharted Anomaly', value: 180 },
  { kind: 'derelict', label: 'Derelict Freighter', value: 150 },
  { kind: 'ruins', label: 'Precursor Ruins', value: 320 },
  { kind: 'comet', label: 'Comet Tail', value: 90 },
  { kind: 'nebula', label: 'Nebula Pocket', value: 100 },
  { kind: 'artifact', label: 'Alien Artifact', value: 400 },
];

export function buildSector() {
  const rng = makeRng(SECTOR.seed);
  const cx = SECTOR.width / 2;
  const cy = SECTOR.height / 2;

  // Home base sits near the star, on the inner edge of the sector.
  const home = { x: cx - 420, y: cy + 150, name: 'Port Meridian', kind: 'home' };

  const star = { x: cx, y: cy, radius: 110, name: 'Ember Prime', kind: 'star' };

  // Planets on widening orbits: the further out, the richer the survey.
  const planets = PLANET_DEFS.map((def, i) => {
    const orbit = 260 + i * 165 + range(rng, -30, 30);
    const angle = range(rng, 0, Math.PI * 2);
    return {
      ...def,
      x: cx + Math.cos(angle) * orbit,
      y: cy + Math.sin(angle) * orbit * 0.72,
      orbit,
      angle,
      orbitSpeed: (0.02 + rng() * 0.02) * (i % 2 === 0 ? 1 : -1),
      scanned: false,
      discovered: false,
    };
  });

  // Survey sites scattered across the sector, weighted outward.
  const sites = [];
  for (let i = 0; i < 12; i++) {
    const def = pick(rng, SITE_DEFS);
    const angle = range(rng, 0, Math.PI * 2);
    const dist = range(rng, 320, 1650);
    const x = Math.min(Math.max(cx + Math.cos(angle) * dist, 120), SECTOR.width - 120);
    const y = Math.min(Math.max(cy + Math.sin(angle) * dist * 0.72, 120), SECTOR.height - 120);
    sites.push({
      id: `site-${i}`,
      ...def,
      x,
      y,
      radius: 26,
      scanned: false,
      hidden: i >= 9, // three deep-field sites start hidden; anomalies reveal them
      pulse: range(rng, 0, Math.PI * 2),
    });
  }

  // Two fuel depots: one near home, one out in the deep field.
  const depots = [
    { x: home.x + 180, y: home.y - 120, name: 'Depot Kestrel', kind: 'depot' },
    { x: cx + 1150, y: cy - 700, name: 'Depot Farlight', kind: 'depot' },
  ];

  // Asteroid belts: drifting hazards between the inner planets and the deep field.
  const asteroids = [];
  for (let i = 0; i < 46; i++) {
    const angle = range(rng, 0, Math.PI * 2);
    const dist = range(rng, 700, 1500);
    asteroids.push({
      x: cx + Math.cos(angle) * dist,
      y: cy + Math.sin(angle) * dist * 0.72,
      radius: range(rng, 8, 22),
      spin: range(rng, -0.6, 0.6),
      angle: range(rng, 0, Math.PI * 2),
      vx: range(rng, -6, 6),
      vy: range(rng, -6, 6),
    });
  }

  // Background stars for the parallax starfield, three depth layers.
  const starfield = [];
  for (let layer = 0; layer < 3; layer++) {
    for (let i = 0; i < 90 - layer * 20; i++) {
      starfield.push({
        x: range(rng, 0, SECTOR.width),
        y: range(rng, 0, SECTOR.height),
        layer,
        size: range(rng, 0.6, 1.6 + layer * 0.5),
        twinkle: range(rng, 0, Math.PI * 2),
      });
    }
  }

  return { home, star, planets, sites, depots, asteroids, starfield, rng };
}

// Distance from home base: the map's risk/reward gradient.
export function distanceFromHome(sector, x, y) {
  const dx = x - sector.home.x;
  const dy = y - sector.home.y;
  return Math.hypot(dx, dy);
}

// Every scannable body in the sector, planets and sites together.
export function scannableBodies(sector) {
  return [...sector.planets, ...sector.sites.filter((s) => !s.hidden)];
}

// A body counts as "deep field" once it is far from home: worth more.
export function deepFieldBonus(sector, body) {
  return distanceFromHome(sector, body.x, body.y) > 1100 ? 1.5 : 1;
}

export function totalSurveyValue(sector) {
  const bodies = [...sector.planets, ...sector.sites];
  return bodies.reduce((sum, b) => sum + Math.round(b.value * deepFieldBonus(sector, b)), 0);
}

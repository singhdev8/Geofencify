// Builds a made-up city on a street grid. The same seed always gives the same city.
import { createZones } from "./zones.js";

export const BLOCK = 90;
export const STREET = 15;
export const REACH = 8; // blocks in each direction

function randomizer(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function buildCity(seed = 11) {
  const random = randomizer(seed);
  const buildings = [];
  const trees = [];
  const parks = [];
  const landmarks = new Set(createZones().map(({ x, y }) => `${Math.floor(x / BLOCK)},${Math.floor(y / BLOCK)}`));

  const add = (x, y, w, d, h) => {
    const windows = [];
    const floors = Math.floor(h / 7);
    for (let i = 0; i < floors * 2.2; i++) {
      windows.push({ side: Math.floor(random() * 4), along: 0.12 + random() * 0.7, floor: 3 + Math.floor(random() * floors) * 7 });
    }
    buildings.push({ x, y, w, d, h, windows, tint: null });
  };

  for (let i = -REACH; i < REACH; i++) {
    for (let j = -REACH; j < REACH; j++) {
      const x = i * BLOCK + STREET / 2 + 4;
      const y = j * BLOCK + STREET / 2 + 4;
      const size = BLOCK - STREET - 8;
      if (landmarks.has(`${i},${j}`)) {
        add(x + 8, y + 8, size - 16, size - 16, 20);
        add(x + 18, y + 18, size - 36, size - 36, 34);
      } else if (random() < 0.11) {
        parks.push({ x, y, size });
        for (let n = 0; n < 11; n++) {
          trees.push({ x: x + 5 + random() * (size - 10), y: y + 5 + random() * (size - 10), r: 3.5 + random() * 3 });
        }
      } else {
        const columns = random() < 0.45 ? 1 : 2;
        const rows = random() < 0.35 ? 1 : 2;
        const w = size / columns;
        const d = size / rows;
        const tall = Math.hypot(i + 0.5, j + 0.5) < 5 ? 1 : 0.7;
        for (let c = 0; c < columns; c++) {
          for (let r = 0; r < rows; r++) {
            add(x + c * w + 2, y + r * d + 2, w - 4, d - 4, (9 + random() ** 2.4 * 62) * tall);
          }
        }
      }
    }
  }
  return { buildings, trees, parks };
}

/** The closest point on a street. */
export function snapToStreet({ x, y }) {
  const streetX = Math.round(x / BLOCK) * BLOCK;
  const streetY = Math.round(y / BLOCK) * BLOCK;
  return Math.abs(x - streetX) < Math.abs(y - streetY) ? { x: streetX, y } : { x, y: streetY };
}

function corners({ x, y }) {
  if (x % BLOCK === 0) return [Math.floor(y / BLOCK), Math.ceil(y / BLOCK)].map((n) => ({ x, y: n * BLOCK }));
  return [Math.floor(x / BLOCK), Math.ceil(x / BLOCK)].map((n) => ({ x: n * BLOCK, y }));
}

/** Points to walk through, along the streets, to get from one place to another. */
export function findRoute(from, to) {
  const start = snapToStreet(from);
  const end = snapToStreet(to);
  if ((start.x === end.x && start.x % BLOCK === 0) || (start.y === end.y && start.y % BLOCK === 0)) {
    return [start, end];
  }
  let best = null;
  for (const a of corners(start)) {
    for (const b of corners(end)) {
      const route = [start, a, { x: b.x, y: a.y }, b, end];
      let length = 0;
      for (let i = 1; i < route.length; i++) {
        length += Math.abs(route[i].x - route[i - 1].x) + Math.abs(route[i].y - route[i - 1].y);
      }
      if (!best || length < best.length) best = { route, length };
    }
  }
  return best.route;
}

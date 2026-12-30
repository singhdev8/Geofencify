// Zone rules. Uses the same distance check as the main app.
import { distance } from "../src/utils/distance.js";

export const RULES = ["silent", "camera", "mic"];

// The city is made up. It is measured in metres east and south of this point.
const ORIGIN = { lat: 30.9, lng: 75.85 };
const METRES_PER_DEGREE = (6371000 * Math.PI) / 180;
const METRES_PER_DEGREE_LNG = METRES_PER_DEGREE * Math.cos((ORIGIN.lat * Math.PI) / 180);

export function toLatLng({ x, y }) {
  return { lat: ORIGIN.lat - y / METRES_PER_DEGREE, lng: ORIGIN.lng + x / METRES_PER_DEGREE_LNG };
}

/** Metres from a point to the edge of a zone. Negative when the point is inside. */
export function edgeDistance(point, zone) {
  return distance(toLatLng(point), toLatLng(zone)) - zone.radius;
}

export function createZones() {
  return [
    { id: 1, name: "Library", x: -225, y: -45, radius: 64, silent: true, camera: false, mic: false },
    { id: 2, name: "Cinema", x: 45, y: -135, radius: 62, silent: true, camera: true, mic: false },
    { id: 3, name: "Exam hall", x: 225, y: 45, radius: 70, silent: true, camera: true, mic: true },
    { id: 4, name: "Server room", x: -45, y: 135, radius: 60, silent: false, camera: true, mic: true },
  ];
}

/** Remembers which zones the phone is in and reports every crossing. */
export class ZoneTracker {
  constructor() {
    this.inside = new Set();
  }

  update(point, zones) {
    const events = [];
    const ids = new Set(zones.map((zone) => zone.id));
    for (const id of this.inside) if (!ids.has(id)) this.inside.delete(id);
    for (const zone of zones) {
      const inside = edgeDistance(point, zone) <= 0;
      if (inside === this.inside.has(zone.id)) continue;
      if (inside) this.inside.add(zone.id);
      else this.inside.delete(zone.id);
      events.push({ zone, type: inside ? "enter" : "exit" });
    }
    return events;
  }

  /** For each rule, the name of a zone that enforces it here, or null. */
  limits(zones) {
    const here = zones.filter((zone) => this.inside.has(zone.id));
    return Object.fromEntries(
      RULES.map((rule) => [rule, here.find((zone) => zone[rule])?.name ?? null])
    );
  }
}

export function nearest(point, zones) {
  let best = null;
  for (const zone of zones) {
    const edge = edgeDistance(point, zone);
    if (!best || Math.abs(edge) < Math.abs(best.edge)) best = { zone, edge };
  }
  return best;
}

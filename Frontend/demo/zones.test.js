// Run with: npm test
import assert from "node:assert/strict";
import test from "node:test";
import { BLOCK, findRoute } from "./city.js";
import { createZones, edgeDistance, ZoneTracker } from "./zones.js";

const [library, cinema, examHall] = createZones();

test("the edge distance matches the map in metres", () => {
  assert.ok(Math.abs(edgeDistance({ x: library.x + 100, y: library.y }, library) - 36) < 0.05);
  assert.ok(Math.abs(edgeDistance({ x: library.x, y: library.y - 20 }, library) + 44) < 0.05);
});

test("each crossing is reported once", () => {
  const tracker = new ZoneTracker();
  const types = [200, 100, 50, 0, -50, -100, -200].flatMap((x) =>
    tracker.update({ x: cinema.x + x, y: cinema.y }, [cinema]).map((event) => event.type)
  );
  assert.deepEqual(types, ["enter", "exit"]);
});

test("overlapping zones combine, and leaving one keeps the other's rules", () => {
  const tracker = new ZoneTracker();
  const near = { ...library, x: cinema.x + 80, y: cinema.y };
  const zones = [cinema, near];
  tracker.update({ x: cinema.x + 40, y: cinema.y }, zones);
  assert.deepEqual(tracker.limits(zones), { silent: "Cinema", camera: "Cinema", mic: null });
  tracker.update({ x: cinema.x + 100, y: cinema.y }, zones);
  assert.deepEqual(tracker.limits(zones), { silent: "Library", camera: null, mic: null });
});

test("deleting the zone you are in lifts its rules", () => {
  const tracker = new ZoneTracker();
  tracker.update(examHall, [examHall]);
  assert.equal(tracker.limits([examHall]).mic, "Exam hall");
  tracker.update(examHall, []);
  assert.deepEqual(tracker.limits([]), { silent: null, camera: null, mic: null });
});

test("routes stay on the streets", () => {
  let seed = 7;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 500; i++) {
    const spot = () => ({ x: random() * 800 - 400, y: random() * 800 - 400 });
    const route = findRoute(spot(), spot());
    for (let j = 1; j < route.length; j++) {
      const [a, b] = [route[j - 1], route[j]];
      const onStreet = (a.x === b.x && a.x % BLOCK === 0) || (a.y === b.y && a.y % BLOCK === 0) || (a.x === b.x && a.y === b.y);
      assert.ok(onStreet, JSON.stringify([a, b]));
    }
  }
});

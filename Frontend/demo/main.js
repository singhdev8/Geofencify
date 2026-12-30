import { BLOCK, buildCity, findRoute, REACH, snapToStreet } from "./city.js";
import { Phone } from "./phone.js";
import { Scene, zoneColor } from "./scene.js";
import { createZones, nearest, RULES, toLatLng, ZoneTracker } from "./zones.js";

const $ = (id) => document.getElementById(id);
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;

const WALK_SPEED = 46; // metres per second, sped up for the demo
const EDGE = (REACH - 3) * BLOCK;
const START = { x: -90, y: 0 };
const TRAIL_STEP = 9;
const LABEL_LIFT = 52; // pixels, so a label never covers the phone below it

const city = buildCity();
const scene = new Scene($("map"), city);
const finder = new Scene($("viewfinder"), city, { tilt: 0.3, span: 150, horizon: 0.72 });
const tracker = new ZoneTracker();
const phone = new Phone({ onLog: log, soundOn: () => $("sound").checked });

let zones = createZones();
let nextId = zones.length + 1;
let walker = { ...START };
let route = [];
let trail = [];
let selected = null;
let adding = false;
let auto = !calm;
let stop = 0; // the zone the automatic walk goes to next
let rest = 0.5;
let handsOff = true; // the demo only uses the phone until the visitor does
let time = 0;

/* Zones */

function describe(limits) {
  const blocked = [limits.camera && "camera", limits.mic && "microphone"].filter(Boolean).join(" and ");
  const parts = [];
  if (limits.silent) parts.push("ringer silent");
  if (blocked) parts.push(`${blocked} blocked`);
  const text = parts.join(", ");
  return text ? text[0].toUpperCase() + text.slice(1) : "Everything is allowed";
}

function applyZones() {
  for (const { zone, type } of tracker.update(walker, zones)) {
    const entered = type === "enter";
    log(`${entered ? "Entered" : "Left"} ${zone.name}`, entered ? "enter" : "exit");
    phone.notify(`${entered ? "Entered" : "Left"} ${zone.name}`, describe(entered ? zone : tracker.limits(zones)),
      entered && RULES.some((rule) => zone[rule]));
    if (!calm) scene.wave(walker.x, walker.y, zoneColor(zone));
    if (handsOff && auto) actInZone(zone, entered);
  }
  phone.setLimits(tracker.limits(zones));
  const here = zones.find((zone) => tracker.inside.has(zone.id));
  $("place").textContent = here ? here.name : "On the street";
}

// Shows what the rules do while nobody is touching the page.
function actInZone(zone, entered) {
  if (entered && zone.silent && !zone.camera) setTimeout(() => handsOff && phone.ring(false), 600);
  if (!entered) {
    const next = zones[stop % zones.length];
    if (next?.camera) setTimeout(() => handsOff && phone.openCamera(), 700);
  }
  if (entered && zone.camera) setTimeout(() => handsOff && phone.screen === "camera" && phone.show("home"), 2600);
}

function zonesChanged() {
  scene.setZones(zones);
  finder.setZones(zones);
  renderLabels();
  applyZones();
}

const labels = new Map();
function renderLabels() {
  const ids = new Set(zones.map((zone) => zone.id));
  for (const [id, label] of labels) {
    if (ids.has(id)) continue;
    label.remove();
    labels.delete(id);
  }
  for (const zone of zones) {
    let label = labels.get(zone.id);
    if (!label) {
      label = document.createElement("button");
      label.type = "button";
      label.className = "zone-label";
      label.addEventListener("click", () => select(zone.id));
      label.addEventListener("keydown", (event) => moveWithKeys(event, zone));
      makeDraggable(label, zone);
      $("labels").append(label);
      labels.set(zone.id, label);
    }
    label.textContent = zone.name || "Unnamed zone";
    label.style.setProperty("--zone", `rgb(${zoneColor(zone).join(" ")})`);
    label.setAttribute("aria-pressed", String(selected === zone.id));
  }
}

function placeLabels() {
  for (const zone of zones) {
    const p = scene.project(zone.x, zone.y, 46);
    labels.get(zone.id).style.transform = `translate(${p.x}px, ${p.y - LABEL_LIFT}px) translate(-50%, -50%)`;
  }
}

function select(id) {
  selected = selected === id ? null : id;
  const zone = zones.find((z) => z.id === selected);
  $("editor").hidden = !zone;
  if (zone) {
    $("zone-name").value = zone.name;
    $("zone-radius").value = zone.radius;
    $("zone-radius-value").textContent = `${zone.radius} m`;
    for (const rule of RULES) $(`zone-${rule}`).checked = zone[rule];
  }
  renderLabels();
}

function editZone(change) {
  const zone = zones.find((z) => z.id === selected);
  if (!zone) return;
  Object.assign(zone, change);
  zonesChanged();
}

function addZone({ x, y }) {
  const zone = { id: nextId++, name: `Zone ${nextId - 1}`, ...limitToCity({ x, y }), radius: 60, silent: true, camera: true, mic: false };
  zones.push(zone);
  setAdding(false);
  selected = null;
  zonesChanged();
  select(zone.id);
}

function setAdding(on) {
  adding = on;
  $("add").textContent = on ? "Cancel" : "Add a zone";
  $("stage").classList.toggle("adding", on);
  $("hint").textContent = on
    ? "Click the map where the zone should go."
    : "Click a street to walk there. Drag the phone or a zone to move it. Drag the ground to turn the city.";
}

/* Moving */

const limitToCity = ({ x, y }) => ({
  x: Math.max(-EDGE, Math.min(EDGE, x)),
  y: Math.max(-EDGE, Math.min(EDGE, y)),
});

function setAuto(on) {
  // A paused walk picks up the same zone again later.
  if (auto && !on && route.length) stop = (stop + zones.length - 1) % Math.max(1, zones.length);
  auto = on;
  route = [];
  $("walk").textContent = on ? "Pause the walk" : "Walk by itself";
}

function walkTo(point) {
  setAuto(false);
  route = findRoute(walker, limitToCity(point));
}

function moveAlongRoute(dt) {
  let left = WALK_SPEED * dt;
  while (left > 0 && route.length) {
    const dx = route[0].x - walker.x;
    const dy = route[0].y - walker.y;
    const gap = Math.hypot(dx, dy);
    if (gap <= left) {
      walker = { ...route.shift() };
      left -= gap;
    } else {
      walker = { x: walker.x + (dx / gap) * left, y: walker.y + (dy / gap) * left };
      left = 0;
    }
  }
}

function planWalk(dt) {
  if (!auto || route.length || !zones.length) return;
  rest -= dt;
  if (rest > 0) return;
  route = findRoute(walker, snapToStreet(zones[stop % zones.length]));
  stop = (stop + 1) % zones.length;
  rest = 2.4;
}

function leaveTrail() {
  const last = trail.at(-1);
  if (last && Math.hypot(last.x - walker.x, last.y - walker.y) < TRAIL_STEP) return;
  const zone = zones.find((z) => tracker.inside.has(z.id));
  trail.push({ ...walker, color: zone && zoneColor(zone) });
  if (trail.length > 45) trail.shift();
}

/* Pointer and keyboard */

function locate(event) {
  const box = $("map").getBoundingClientRect();
  return { x: event.clientX - box.left, y: event.clientY - box.top };
}

let drag = null;
$("map").addEventListener("pointerdown", (event) => {
  if (event.button !== 0) return;
  const at = locate(event);
  const pin = scene.project(walker.x, walker.y);
  const onWalker = !adding && Math.abs(at.x - pin.x) < 24 && at.y > pin.y - 66 && at.y < pin.y + 18;
  drag = { kind: onWalker ? "walker" : "ground", start: at, angle: scene.angle, moved: false };
  // The pin is picked up where it was grabbed, not at its base.
  drag.offset = { x: pin.x - at.x, y: pin.y - at.y };
  $("map").setPointerCapture(event.pointerId);
  if (onWalker) {
    setAuto(false);
  }
});
$("map").addEventListener("pointermove", (event) => {
  const at = locate(event);
  if (!drag) return;
  if (Math.hypot(at.x - drag.start.x, at.y - drag.start.y) > 5) drag.moved = true;
  if (drag.kind === "walker") {
    walker = limitToCity(scene.unproject(at.x + drag.offset.x, at.y + drag.offset.y));
    applyZones();
  } else if (drag.moved && !adding) {
    scene.angle = drag.angle - ((at.x - drag.start.x) / scene.width) * 2.4;
  }
});
$("map").addEventListener("pointerup", (event) => {
  if (drag?.kind === "ground" && !drag.moved) {
    const at = locate(event);
    const point = scene.unproject(at.x, at.y);
    if (adding) addZone(point);
    else walkTo(point);
  }
  drag = null;
});
$("map").addEventListener("pointercancel", () => (drag = null));

function makeDraggable(label, zone) {
  let grab = null;
  label.addEventListener("pointerdown", (event) => {
    const at = locate(event);
    const center = scene.project(zone.x, zone.y);
    grab = { at, offset: { x: center.x - at.x, y: center.y - at.y }, moved: false };
    label.setPointerCapture(event.pointerId);
  });
  label.addEventListener("pointermove", (event) => {
    if (!grab) return;
    const at = locate(event);
    if (!grab.moved && Math.hypot(at.x - grab.at.x, at.y - grab.at.y) < 5) return;
    grab.moved = true;
    Object.assign(zone, limitToCity(scene.unproject(at.x + grab.offset.x, at.y + grab.offset.y)));
    zonesChanged();
  });
  const drop = () => {
    // Swallow the click that follows a drag, so it doesn't open the editor.
    if (grab?.moved) label.addEventListener("click", (event) => event.stopImmediatePropagation(), { once: true, capture: true });
    grab = null;
  };
  label.addEventListener("pointerup", drop);
  label.addEventListener("pointercancel", () => (grab = null));
}

const ARROWS = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
function moveWithKeys(event, thing) {
  const arrow = ARROWS[event.key];
  if (!arrow) return false;
  event.preventDefault();
  event.stopPropagation();
  // Move in the direction the arrow points on screen.
  const p = scene.project(thing.x, thing.y);
  const goal = scene.unproject(p.x + arrow[0] * 8 * scene.scale, p.y + arrow[1] * 8 * scene.scale * scene.tilt);
  Object.assign(thing, limitToCity(goal));
  zonesChanged();
  return true;
}
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") {
    if (adding) setAdding(false);
    else if (selected) select(selected);
  }
  if (event.target !== document.body && event.target !== $("map")) return;
  if (moveWithKeys(event, walker)) {
    setAuto(false);
  }
});

/* Controls */

$("walk").addEventListener("click", () => setAuto(!auto));
$("add").addEventListener("click", () => setAdding(!adding));
$("reset").addEventListener("click", () => {
  zones = createZones();
  for (const label of labels.values()) label.remove();
  labels.clear();
  walker = { ...START };
  route = [];
  trail = [];
  stop = 0;
  scene.resetAngle();
  selected = null;
  $("editor").hidden = true;
  $("log").replaceChildren();
  setAdding(false);
  phone.endCall();
  phone.show("home");
  zonesChanged();
  setAuto(!calm);
});
$("call").addEventListener("click", () => phone.ring(true));
$("zone-name").addEventListener("input", (event) => editZone({ name: event.target.value }));
$("zone-radius").addEventListener("input", (event) => {
  const radius = Number(event.target.value);
  $("zone-radius-value").textContent = `${radius} m`;
  editZone({ radius });
});
for (const rule of RULES) {
  $(`zone-${rule}`).addEventListener("change", (event) => editZone({ [rule]: event.target.checked }));
}
$("delete").addEventListener("click", () => {
  zones = zones.filter((zone) => zone.id !== selected);
  select(selected);
  zonesChanged();
});
$("close-editor").addEventListener("click", () => select(selected));
for (const id of ["phone", "call"]) $(id).addEventListener("pointerdown", () => (handsOff = false));
for (const id of ["phone", "call"]) $(id).addEventListener("keydown", () => (handsOff = false));

function log(message, kind) {
  const item = document.createElement("li");
  if (kind) item.className = kind;
  const when = document.createElement("time");
  when.textContent = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false });
  item.append(message, when);
  $("log").prepend(item);
  while ($("log").children.length > 30) $("log").lastChild.remove();
}

/* Drawing */

let last = performance.now();
let lastReadings = 0;

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
  last = now;
  if (!calm) time += dt;

  if (drag?.kind !== "walker") {
    planWalk(dt);
    if (route.length) {
      moveAlongRoute(dt);
      applyZones();
    }
  }
  leaveTrail();

  const link = nearest(walker, zones);
  scene.draw(dt, { walker, trail, inside: tracker.inside, selected, link, time });
  placeLabels();
  if (phone.screen === "camera" && !phone.stream && !phone.limits.camera) {
    finder.focus = walker;
    finder.angle = scene.angle + 0.35;
    finder.draw(0, { time });
  }

  if (now - lastReadings > 100) {
    lastReadings = now;
    const { lat, lng } = toLatLng(walker);
    $("position").textContent = `${lat.toFixed(5)}, ${lng.toFixed(5)}`;
    $("edge").textContent = link
      ? `${Math.round(Math.abs(link.edge))} m ${link.edge <= 0 ? "inside" : "from"} ${link.zone.name}`
      : "No zones";
    $("clock").textContent = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", hour12: false });
  }
}

setAdding(false);
setAuto(auto);
zonesChanged();
requestAnimationFrame(frame);

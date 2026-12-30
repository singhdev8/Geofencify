// Draws the city, the zones and the phone's position.
import { BLOCK, REACH, STREET } from "./city.js";

const GROUND = "#0c3444";
const COLORS = {
  top: [47, 116, 133],
  light: [31, 88, 105],
  dark: [19, 63, 80],
};
const WAVE_SPEED = 260;
const WAVE_LIFE = 1.5;
const WALL = 34; // height of a zone's wall in metres

export const zoneColor = (zone) =>
  zone.camera || zone.mic ? [255, 116, 92] : zone.silent ? [116, 232, 205] : [198, 220, 226];
const rgba = ([r, g, b], alpha = 1) => `rgba(${r | 0},${g | 0},${b | 0},${alpha})`;
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

export class Scene {
  constructor(canvas, city, view = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.city = city;
    this.focus = { x: 0, y: 0 };
    this.tilt = 0.56;
    this.waves = [];
    Object.assign(this, view);
    this.resize();
    this.resetAngle();
    new ResizeObserver(() => this.resize()).observe(canvas);
  }

  resize() {
    const { clientWidth: width, clientHeight: height } = this.canvas;
    this.density = Math.min(2, window.devicePixelRatio || 1);
    this.width = Math.max(1, width);
    this.height = Math.max(1, height);
    this.canvas.width = Math.round(this.width * this.density);
    this.canvas.height = Math.round(this.height * this.density);
    // How many metres fit across the map. Narrow maps are turned so the zones run down the screen.
    this.narrow = this.width < 560;
    this.scale = this.span ? this.width / this.span : Math.min(this.width / (this.narrow ? 440 : 640), this.height / 430);
  }

  resetAngle() {
    this.angle = this.narrow ? -1.15 : -0.45;
  }

  project(x, y, z = 0) {
    const dx = x - this.focus.x;
    const dy = y - this.focus.y;
    const cos = Math.cos(this.angle);
    const sin = Math.sin(this.angle);
    return {
      x: this.width / 2 + (dx * cos - dy * sin) * this.scale,
      y: this.height * (this.horizon ?? 0.53) +
        (dx * sin + dy * cos) * this.scale * this.tilt - z * this.scale * Math.sqrt(1 - this.tilt ** 2),
    };
  }

  /** Turn a point on the canvas into a point on the ground. */
  unproject(px, py) {
    const u = (px - this.width / 2) / this.scale;
    const v = (py - this.height * (this.horizon ?? 0.53)) / (this.scale * this.tilt);
    const cos = Math.cos(this.angle);
    const sin = Math.sin(this.angle);
    return { x: this.focus.x + u * cos + v * sin, y: this.focus.y - u * sin + v * cos };
  }

  /** Buildings take on the color of the zone they stand in. */
  setZones(zones) {
    this.zones = zones;
    for (const building of this.city.buildings) {
      const middle = { x: building.x + building.w / 2, y: building.y + building.d / 2 };
      const zone = zones.find((z) => Math.hypot(z.x - middle.x, z.y - middle.y) < z.radius);
      building.tint = zone ? zoneColor(zone) : null;
    }
  }

  wave(x, y, color) {
    this.waves.push({ x, y, color, age: 0 });
  }

  draw(dt, { walker, trail = [], inside = new Set(), selected, link, time = 0 }) {
    const { ctx } = this;
    ctx.setTransform(this.density, 0, 0, this.density, 0, 0);
    ctx.fillStyle = GROUND;
    ctx.fillRect(0, 0, this.width, this.height);
    for (const wave of this.waves) wave.age += dt;
    this.waves = this.waves.filter((wave) => wave.age < WAVE_LIFE);

    this.drawGround();
    for (const zone of this.zones) this.drawZone(zone, inside.has(zone.id), selected === zone.id, time, false);
    this.drawTrail(trail);
    this.drawBuildings();
    for (const zone of this.zones) this.drawZone(zone, inside.has(zone.id), selected === zone.id, time, true);
    if (link && walker) this.drawLink(walker, link);
    const here = this.zones.find((zone) => inside.has(zone.id));
    if (walker) this.drawWalker(walker, here && zoneColor(here), time);
  }

  path(points) {
    this.ctx.beginPath();
    points.forEach((p, i) => (i ? this.ctx.lineTo(p.x, p.y) : this.ctx.moveTo(p.x, p.y)));
  }

  drawGround() {
    const { ctx } = this;
    const edge = REACH * BLOCK;
    ctx.fillStyle = "#124c50";
    for (const { x, y, size } of this.city.parks) {
      this.path([this.project(x, y), this.project(x + size, y), this.project(x + size, y + size), this.project(x, y + size)]);
      ctx.fill();
    }
    ctx.strokeStyle = "#174f62";
    ctx.lineWidth = STREET * this.scale * 0.72;
    for (let n = -REACH; n <= REACH; n++) {
      this.path([this.project(n * BLOCK, -edge), this.project(n * BLOCK, edge)]);
      ctx.stroke();
      this.path([this.project(-edge, n * BLOCK), this.project(edge, n * BLOCK)]);
      ctx.stroke();
    }
    ctx.strokeStyle = "rgba(170, 220, 225, 0.22)";
    ctx.lineWidth = 1;
    ctx.setLineDash([6 * this.scale, 8 * this.scale]);
    for (let n = -REACH; n <= REACH; n++) {
      this.path([this.project(n * BLOCK, -edge), this.project(n * BLOCK, edge)]);
      ctx.stroke();
      this.path([this.project(-edge, n * BLOCK), this.project(edge, n * BLOCK)]);
      ctx.stroke();
    }
    ctx.setLineDash([]);
  }

  /** How strongly the crossing waves light up a point, and in which color. */
  glowAt(x, y) {
    let strength = 0;
    let color = null;
    for (const wave of this.waves) {
      const off = Math.abs(Math.hypot(x - wave.x, y - wave.y) - wave.age * WAVE_SPEED);
      if (off > 55) continue;
      const power = (1 - off / 55) * (1 - wave.age / WAVE_LIFE);
      if (power > strength) {
        strength = power;
        color = wave.color;
      }
    }
    return { strength, color };
  }

  drawBuildings() {
    const { ctx } = this;
    const cos = Math.cos(this.angle);
    const sin = Math.sin(this.angle);
    const margin = 90 * this.scale;
    const items = [];
    for (const b of this.city.buildings) {
      const cx = b.x + b.w / 2;
      const cy = b.y + b.d / 2;
      const at = this.project(cx, cy);
      if (at.x < -margin || at.x > this.width + margin || at.y < -margin || at.y > this.height + margin) continue;
      items.push({ depth: at.y + b.h * 0.001, b, cx, cy });
    }
    for (const t of this.city.trees) items.push({ depth: this.project(t.x, t.y).y, tree: t });
    items.sort((a, b) => a.depth - b.depth);

    // Which walls face the viewer depends on the angle.
    const walls = [
      { faces: -cos > 0, lit: sin },
      { faces: sin > 0, lit: cos },
      { faces: cos > 0, lit: -sin },
      { faces: -sin > 0, lit: -cos },
    ];

    for (const { b, tree, cx, cy } of items) {
      if (tree) {
        const p = this.project(tree.x, tree.y, tree.r);
        ctx.fillStyle = "#1f7468";
        ctx.beginPath();
        ctx.arc(p.x, p.y, tree.r * this.scale, 0, Math.PI * 2);
        ctx.fill();
        continue;
      }
      const { strength, color } = this.waves.length ? this.glowAt(cx, cy) : { strength: 0 };
      const paint = (base) => {
        let result = b.tint ? mix(base, b.tint, 0.3) : base;
        if (strength) result = mix(result, color, strength * 0.8);
        return rgba(result);
      };
      const h = b.h + strength * 7;
      const ground = [[b.x, b.y], [b.x + b.w, b.y], [b.x + b.w, b.y + b.d], [b.x, b.y + b.d]];
      const low = ground.map(([x, y]) => this.project(x, y));
      const high = ground.map(([x, y]) => this.project(x, y, h));

      walls.forEach((wall, i) => {
        if (!wall.faces) return;
        const next = (i + 1) % 4;
        this.path([low[i], low[next], high[next], high[i]]);
        ctx.fillStyle = paint(mix(COLORS.dark, COLORS.light, (wall.lit + 1) / 2));
        ctx.fill();
      });
      this.path(high);
      ctx.fillStyle = paint(COLORS.top);
      ctx.fill();
      ctx.strokeStyle = b.tint ? rgba(b.tint, 0.4) : "rgba(158, 222, 228, 0.22)";
      ctx.lineWidth = 0.8;
      ctx.closePath();
      ctx.stroke();

      ctx.fillStyle = b.tint ? rgba(mix(b.tint, [255, 255, 255], 0.5), 0.75) : "rgba(255, 226, 158, 0.62)";
      const size = 1.5 * this.scale;
      for (const w of b.windows) {
        if (!walls[w.side].faces) continue;
        const a = ground[w.side];
        const z = ground[(w.side + 1) % 4];
        const p = this.project(a[0] + (z[0] - a[0]) * w.along, a[1] + (z[1] - a[1]) * w.along, w.floor);
        ctx.fillRect(p.x - size / 2, p.y - size, size, size * 1.5);
      }
    }
  }

  drawZone(zone, active, selected, time, front) {
    const { ctx } = this;
    const center = this.project(zone.x, zone.y);
    const rx = zone.radius * this.scale;
    const ry = rx * this.tilt;
    const wall = WALL * this.scale * Math.sqrt(1 - this.tilt ** 2);
    const color = zoneColor(zone);

    if (!front) {
      ctx.beginPath();
      ctx.ellipse(center.x, center.y, rx, ry, 0, 0, Math.PI * 2);
      ctx.fillStyle = rgba(color, active ? 0.34 : 0.17);
      ctx.fill();
    }
    // The back half of the wall goes behind the buildings, the front half over them.
    const [from, to] = front ? [0, Math.PI] : [Math.PI, Math.PI * 2];
    const shade = ctx.createLinearGradient(0, center.y + (front ? ry : 0), 0, center.y - wall + (front ? 0 : -ry));
    shade.addColorStop(0, rgba(color, active ? 0.4 : 0.22));
    shade.addColorStop(1, rgba(color, 0));
    ctx.beginPath();
    ctx.ellipse(center.x, center.y, rx, ry, 0, from, to);
    ctx.ellipse(center.x, center.y - wall, rx, ry, 0, to, from, true);
    ctx.closePath();
    ctx.fillStyle = shade;
    ctx.fill();

    ctx.beginPath();
    ctx.ellipse(center.x, center.y, rx, ry, 0, from, to);
    ctx.lineWidth = active || selected ? 3 : 1.8;
    ctx.strokeStyle = rgba(color, 0.95);
    ctx.stroke();
    if (active || selected) {
      const rise = selected ? 1 : (time * 0.6) % 1;
      ctx.beginPath();
      ctx.ellipse(center.x, center.y - wall * rise, rx, ry, 0, from, to);
      ctx.lineWidth = 1.2;
      ctx.strokeStyle = rgba(color, selected ? 0.8 : 1 - rise);
      ctx.stroke();
    }
  }

  drawTrail(trail) {
    const { ctx } = this;
    trail.forEach((point, i) => {
      const p = this.project(point.x, point.y);
      ctx.fillStyle = rgba(point.color ?? [255, 240, 200], (i / trail.length) * 0.9);
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, 2.2 * this.scale, 2.2 * this.scale * this.tilt, 0, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  // The line the app measures: from the phone to the closest zone edge.
  drawLink(walker, { zone, edge }) {
    const { ctx } = this;
    const length = Math.hypot(walker.x - zone.x, walker.y - zone.y) || 1;
    const end = {
      x: zone.x + ((walker.x - zone.x) / length) * zone.radius,
      y: zone.y + ((walker.y - zone.y) / length) * zone.radius,
    };
    const a = this.project(walker.x, walker.y);
    const b = this.project(end.x, end.y);
    ctx.strokeStyle = rgba(zoneColor(zone), 0.95);
    ctx.lineWidth = 1.6;
    ctx.setLineDash([4, 4]);
    this.path([a, b]);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.font = "600 14px Saira, sans-serif";
    ctx.textAlign = "center";
    ctx.lineWidth = 4;
    ctx.lineJoin = "round";
    ctx.strokeStyle = "#07222e";
    const text = `${Math.round(Math.abs(edge))} m`;
    const x = (a.x + b.x) / 2;
    const y = (a.y + b.y) / 2 + 20;
    ctx.strokeText(text, x, y);
    ctx.fillStyle = "#f2fbf8";
    ctx.fillText(text, x, y);
  }

  drawWalker(walker, color, time) {
    const { ctx } = this;
    const base = this.project(walker.x, walker.y);
    for (let i = 0; i < 2; i++) {
      const t = (time * 0.55 + i / 2) % 1;
      const r = (6 + t * 30) * this.scale;
      ctx.beginPath();
      ctx.ellipse(base.x, base.y, r, r * this.tilt, 0, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(255, 243, 209, ${(1 - t) * 0.8})`;
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
    const top = base.y - 46;
    ctx.strokeStyle = "#fff3d1";
    ctx.lineWidth = 2;
    this.path([base, { x: base.x, y: top + 22 }]);
    ctx.stroke();
    ctx.fillStyle = "#fff3d1";
    ctx.beginPath();
    ctx.ellipse(base.x, base.y, 5, 5 * this.tilt, 0, 0, Math.PI * 2);
    ctx.fill();
    // A small phone on top of the pin
    ctx.beginPath();
    ctx.roundRect(base.x - 9, top - 8, 18, 31, 4);
    ctx.fill();
    ctx.fillStyle = color ? rgba(mix(color, [0, 0, 0], 0.25)) : GROUND;
    ctx.beginPath();
    ctx.roundRect(base.x - 6.5, top - 5, 13, 24, 2);
    ctx.fill();
  }
}


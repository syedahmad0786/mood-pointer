export const MOODS = [
  "anxious",
  "tender",
  "nocturnal",
  "feral",
  "corporate",
  "rainy",
] as const;

export type ResolvedMood = (typeof MOODS)[number];
export type Mood = ResolvedMood | "auto";
export type MoodSource = "auto" | "manual";

export interface PointerStats {
  mood: Mood;
  resolved: ResolvedMood;
  source: MoodSource;
  keysPerSec: number;
  idleMs: number;
  hour: number;
}

export interface PointerHandle {
  setMood: (mood: Mood) => void;
  getMood: () => Mood;
  getResolved: () => ResolvedMood;
  getStats: () => PointerStats;
  destroy: () => void;
}

export interface MountOptions {
  mood?: Mood;
  reducedMotion?: boolean;
  hideCursorClass?: string;
  onChange?: (stats: PointerStats) => void;
}

type Kind = "dot" | "heart" | "spark" | "drip" | "ember" | "slash";

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  kind: Kind;
  size: number;
  hue: number;
}

interface TrailPt {
  x: number;
  y: number;
  speed: number;
}

interface Engine {
  x: number;
  y: number;
  vx: number;
  vy: number;
  seen: boolean;
  particles: Particle[];
  trail: TrailPt[];
  capX: number;
  capY: number;
  keys: number[];
  lastAct: number;
  last: number;
}

const NIGHT_START = 21;
const NIGHT_END = 6;
const IDLE_MS = 4000;
const TRAIL_MAX = 52;
const PARTICLE_MAX = 240;

export function isMood(value: string): value is Mood {
  return value === "auto" || (MOODS as readonly string[]).includes(value);
}

export function parseMoodFromUrl(search = location.search): Mood {
  const raw = new URLSearchParams(search).get("mood") ?? "";
  return isMood(raw) ? raw : "auto";
}

export function isNightHour(hour: number): boolean {
  return hour >= NIGHT_START || hour < NIGHT_END;
}

export function resolveAutoMood(
  keysPerSec: number,
  idleMs: number,
  hour: number,
): ResolvedMood {
  if (keysPerSec >= 12) return "feral";
  if (keysPerSec >= 6) return "anxious";
  if (keysPerSec >= 1.2) return "tender";
  if (idleMs >= IDLE_MS) return isNightHour(hour) ? "nocturnal" : "rainy";
  if (isNightHour(hour)) return "nocturnal";
  return "corporate";
}

export function prefersReducedMotion(): boolean {
  return matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function rand(min: number, max: number): number {
  return min + Math.random() * (max - min);
}

function rate(keys: number[], now: number): number {
  while (keys.length && now - keys[0] > 1000) keys.shift();
  return keys.length;
}

function fitCanvas(canvas: HTMLCanvasElement): CanvasRenderingContext2D | null {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = window.innerWidth;
  const h = window.innerHeight;
  canvas.width = Math.floor(w * dpr);
  canvas.height = Math.floor(h * dpr);
  canvas.style.width = `${w}px`;
  canvas.style.height = `${h}px`;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return ctx;
}

function jitter(now: number): { x: number; y: number } {
  const t = now / 1000;
  const mag = 2 + 2 * (0.5 + 0.5 * Math.sin(t * 9.3));
  const x = Math.sin(t * 31.2) * mag + Math.sin(t * 7.1) * 2;
  const y = Math.cos(t * 27.4) * mag + Math.cos(t * 5.9) * 2;
  const m = Math.hypot(x, y);
  if (m <= 6) return { x, y };
  return { x: (x / m) * 6, y: (y / m) * 6 };
}

function pushTrail(trail: TrailPt[], x: number, y: number, speed: number): void {
  trail.push({ x, y, speed });
  if (trail.length > TRAIL_MAX) trail.shift();
}

function capParticles(list: Particle[]): void {
  if (list.length > PARTICLE_MAX) list.splice(0, list.length - PARTICLE_MAX);
}

function spawnDot(x: number, y: number): Particle {
  return {
    x: x + rand(-4, 2),
    y: y + rand(-4, 2),
    vx: rand(-14, 14),
    vy: rand(-14, 14),
    life: 0.4,
    max: 0.4,
    kind: "dot",
    size: rand(1.1, 2.2),
    hue: 0,
  };
}

function spawnHeart(x: number, y: number): Particle {
  return {
    x: x + rand(-6, 10),
    y: y + rand(-4, 8),
    vx: rand(-18, 18),
    vy: rand(-50, -18),
    life: 0.9,
    max: 0.9,
    kind: "heart",
    size: rand(0.45, 0.8),
    hue: 340,
  };
}

function spawnSpark(x: number, y: number, vx: number, vy: number, speed: number): Particle {
  const ang = Math.atan2(vy, vx) + Math.PI + rand(-0.7, 0.7);
  const mag = 90 + speed * 10 + rand(0, 140);
  const slash = Math.random() > 0.62;
  return {
    x,
    y,
    vx: Math.cos(ang) * mag,
    vy: Math.sin(ang) * mag,
    life: slash ? 0.18 : rand(0.22, 0.48),
    max: 0.5,
    kind: slash ? "slash" : "spark",
    size: rand(1.2, 3.6),
    hue: rand(10, 42),
  };
}

function spawnDrip(x: number, y: number): Particle {
  return {
    x: x + rand(-3, 8),
    y: y + rand(4, 10),
    vx: rand(-12, 12),
    vy: rand(40, 90),
    life: rand(0.55, 1.1),
    max: 1.1,
    kind: "drip",
    size: rand(1.4, 2.6),
    hue: 210,
  };
}

function spawnMote(x: number, y: number): Particle {
  return {
    x: x + rand(-10, 10),
    y: y + rand(-6, 14),
    vx: rand(-12, 12),
    vy: rand(-20, 8),
    life: 0.7,
    max: 0.7,
    kind: "ember",
    size: rand(1.2, 2.4),
    hue: 190,
  };
}

function emit(engine: Engine, mood: ResolvedMood, reduced: boolean, dt: number): void {
  if (reduced) return;
  const { x, y, vx, vy } = engine;
  const speed = Math.hypot(vx, vy);
  if (mood === "anxious" && Math.random() < 0.55 + Math.min(speed * 0.02, 0.4)) {
    engine.particles.push(spawnDot(x, y));
  }
  if (mood === "tender" && Math.random() < 0.08 + Math.min(speed * 0.01, 0.2)) {
    engine.particles.push(spawnHeart(x, y));
  }
  if (mood === "nocturnal" && Math.random() < 0.12) {
    engine.particles.push(spawnMote(x, y));
  }
  if (mood === "feral") {
    const n =
      speed < 1.4
        ? Math.random() < 0.1
          ? 1
          : 0
        : Math.min(10, 1 + Math.floor(speed / 6));
    for (let i = 0; i < n; i++) engine.particles.push(spawnSpark(x, y, vx, vy, speed));
  }
  if (mood === "rainy") {
    const n = speed > 2 ? 2 : Math.random() < 0.35 * dt * 60 ? 1 : 0;
    for (let i = 0; i < n; i++) engine.particles.push(spawnDrip(x, y));
  }
  capParticles(engine.particles);
}

function stepParticles(list: Particle[], dt: number): void {
  for (const p of list) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.life -= dt;
    if (p.kind === "drip") p.vy += 780 * dt;
    if (p.kind === "heart") {
      p.vy -= 36 * dt;
      p.vx *= 0.98;
    }
    if (p.kind === "spark" || p.kind === "slash") p.vy += 240 * dt;
    if (p.kind === "ember") p.vx *= 0.96;
  }
  for (let i = list.length - 1; i >= 0; i--) {
    if (list[i].life <= 0) list.splice(i, 1);
  }
}

function drawHeart(ctx: CanvasRenderingContext2D, x: number, y: number, s: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  ctx.beginPath();
  ctx.moveTo(0, 4);
  ctx.bezierCurveTo(-7, -4, -11, 5, 0, 13);
  ctx.bezierCurveTo(11, 5, 7, -4, 0, 4);
  ctx.fillStyle = "#ff8fab";
  ctx.fill();
  ctx.restore();
}

function drawDrip(ctx: CanvasRenderingContext2D, x: number, y: number, s: number): void {
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.bezierCurveTo(x + s, y + s * 1.4, x + s, y + s * 3, x, y + s * 4);
  ctx.bezierCurveTo(x - s, y + s * 3, x - s, y + s * 1.4, x, y);
  ctx.fillStyle = "#6eb5ff";
  ctx.fill();
}

function drawSpark(ctx: CanvasRenderingContext2D, p: Particle): void {
  ctx.save();
  ctx.shadowColor = `hsl(${p.hue} 100% 60%)`;
  ctx.shadowBlur = 12;
  ctx.fillStyle = p.kind === "ember" ? "#9ef6ff" : "#ffe7c2";
  ctx.beginPath();
  ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawSlash(ctx: CanvasRenderingContext2D, p: Particle): void {
  const ang = Math.atan2(p.vy, p.vx);
  const len = 10 + p.size * 4;
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(ang);
  ctx.strokeStyle = "#ffb347";
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-len, 0);
  ctx.lineTo(len, 0);
  ctx.stroke();
  ctx.restore();
}

function drawParticle(ctx: CanvasRenderingContext2D, p: Particle): void {
  ctx.globalAlpha = Math.max(0, p.life / p.max);
  if (p.kind === "heart") drawHeart(ctx, p.x, p.y, p.size);
  else if (p.kind === "drip") drawDrip(ctx, p.x, p.y, p.size);
  else if (p.kind === "slash") drawSlash(ctx, p);
  else if (p.kind === "spark" || p.kind === "ember") drawSpark(ctx, p);
  else {
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.strokeStyle = "#d5ddd0";
    ctx.lineWidth = 1.1;
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

function drawArrow(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  fill: string,
  stroke: string,
  scale = 1,
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(0, 17);
  ctx.lineTo(4.2, 13.2);
  ctx.lineTo(7.4, 21);
  ctx.lineTo(9.8, 19.8);
  ctx.lineTo(6.4, 12.1);
  ctx.lineTo(12.8, 12.1);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 1.15;
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawTeardrop(ctx: CanvasRenderingContext2D, x: number, y: number, glow: boolean): void {
  ctx.save();
  ctx.translate(x, y);
  if (glow) {
    ctx.shadowColor = "#5ce1ff";
    ctx.shadowBlur = 22;
  }
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.bezierCurveTo(9, 7, 10, 16, 0, 22);
  ctx.bezierCurveTo(-10, 16, -9, 7, 0, 0);
  ctx.fillStyle = "#7af0ff";
  ctx.fill();
  ctx.fillStyle = "#e7ffff";
  ctx.beginPath();
  ctx.ellipse(-2, 8, 2.2, 3.4, -0.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawShard(ctx: CanvasRenderingContext2D, x: number, y: number, ang: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(4, 9);
  ctx.lineTo(0.5, 7);
  ctx.lineTo(-5, 20);
  ctx.lineTo(-1.2, 8);
  ctx.lineTo(-10, 6);
  ctx.closePath();
  ctx.fillStyle = "#ff3b12";
  ctx.strokeStyle = "#ffd7a8";
  ctx.lineWidth = 1.1;
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawDottedTrail(ctx: CanvasRenderingContext2D, trail: TrailPt[]): void {
  for (let i = 0; i < trail.length; i += 2) {
    const p = trail[i];
    const a = 0.12 + (i / trail.length) * 0.55;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 1.7, 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(214, 222, 210, ${a})`;
    ctx.lineWidth = 1.15;
    ctx.stroke();
  }
}

function drawFeralTrail(ctx: CanvasRenderingContext2D, trail: TrailPt[]): void {
  if (trail.length < 2) return;
  ctx.save();
  ctx.lineJoin = "miter";
  ctx.miterLimit = 7;
  ctx.lineCap = "butt";
  ctx.beginPath();
  ctx.moveTo(trail[0].x, trail[0].y);
  for (let i = 1; i < trail.length; i++) {
    const j = (i % 2 === 0 ? 1 : -1) * Math.min(trail[i].speed * 0.12, 7);
    ctx.lineTo(trail[i].x + j, trail[i].y - j * 0.35);
  }
  ctx.strokeStyle = "rgba(255, 64, 18, 0.62)";
  ctx.lineWidth = 4.2;
  ctx.stroke();
  ctx.strokeStyle = "rgba(255, 214, 140, 0.9)";
  ctx.lineWidth = 1.15;
  ctx.stroke();
  ctx.restore();
}

function drawVignette(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
): void {
  const g = ctx.createRadialGradient(x, y, 28, x, y, Math.max(w, h) * 0.72);
  g.addColorStop(0, "rgba(0, 18, 28, 0)");
  g.addColorStop(0.45, "rgba(4, 10, 18, 0.18)");
  g.addColorStop(1, "rgba(2, 6, 12, 0.62)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
}

function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawSynergy(ctx: CanvasRenderingContext2D, x: number, y: number): void {
  ctx.save();
  ctx.font = "500 10px 'IBM Plex Mono', ui-monospace, monospace";
  const label = "synergy";
  const tw = ctx.measureText(label).width;
  const bx = x + 16;
  const by = y + 6;
  roundRectPath(ctx, bx, by, tw + 12, 16, 4);
  ctx.fillStyle = "#0c0e14";
  ctx.strokeStyle = "#c5c8d0";
  ctx.lineWidth = 1;
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#c5c8d0";
  ctx.fillText(label, bx + 6, by + 12);
  ctx.restore();
}

function drawCursor(
  ctx: CanvasRenderingContext2D,
  mood: ResolvedMood,
  x: number,
  y: number,
  vx: number,
  vy: number,
  now: number,
  reduced: boolean,
): void {
  const speed = Math.hypot(vx, vy);
  if (mood === "anxious") {
    const j = reduced ? { x: 0, y: 0 } : jitter(now);
    drawArrow(ctx, x + j.x, y + j.y, "#d9ddd4", "#9aa394", 0.96);
    return;
  }
  if (mood === "tender") {
    drawHeart(ctx, x + 7, y + 8, 1.05);
    ctx.fillStyle = "#ffd6e0";
    ctx.beginPath();
    ctx.arc(x, y, 2.2, 0, Math.PI * 2);
    ctx.fill();
    return;
  }
  if (mood === "nocturnal") {
    drawTeardrop(ctx, x, y, !reduced);
    return;
  }
  if (mood === "feral") {
    const ang = speed > 0.8 ? Math.atan2(vy, vx) + 0.9 : 0.35;
    if (!reduced && speed > 18) {
      ctx.save();
      ctx.globalCompositeOperation = "screen";
      drawShard(ctx, x + 2.2, y, ang);
      drawShard(ctx, x - 2.2, y, ang);
      ctx.restore();
    }
    drawShard(ctx, x, y, ang);
    return;
  }
  if (mood === "rainy") {
    drawDrip(ctx, x, y, 2.1);
    ctx.fillStyle = "#cfe8ff";
    ctx.beginPath();
    ctx.arc(x, y, 1.8, 0, Math.PI * 2);
    ctx.fill();
    return;
  }
  drawArrow(ctx, x, y, "#2f7df6", "#f4f7ff", 1);
}

function paintFrame(
  ctx: CanvasRenderingContext2D,
  engine: Engine,
  mood: ResolvedMood,
  reduced: boolean,
  now: number,
): void {
  const w = window.innerWidth;
  const h = window.innerHeight;
  ctx.clearRect(0, 0, w, h);
  if (!engine.seen) return;
  const { x, y } = engine;
  if (mood === "nocturnal" && !reduced) drawVignette(ctx, x, y, w, h);
  if (!reduced && mood === "anxious") drawDottedTrail(ctx, engine.trail);
  if (!reduced && mood === "feral") drawFeralTrail(ctx, engine.trail);
  if (!reduced) {
    for (const p of engine.particles) drawParticle(ctx, p);
  }
  drawCursor(ctx, mood, x, y, engine.vx, engine.vy, now, reduced);
  if (mood === "corporate") {
    engine.capX += (x + 18 - engine.capX) * 0.18;
    engine.capY += (y + 4 - engine.capY) * 0.18;
    drawSynergy(ctx, engine.capX, engine.capY);
  }
}

export function mountMoodPointer(
  canvas: HTMLCanvasElement,
  options: MountOptions = {},
): PointerHandle {
  const hideClass = options.hideCursorClass ?? "mood-pointer-on";
  let chosen: Mood = options.mood ?? "auto";
  let manual = chosen !== "auto";
  let resolved: ResolvedMood = manual && chosen !== "auto" ? chosen : "corporate";
  let reduced = options.reducedMotion ?? prefersReducedMotion();
  let raf = 0;
  let ctx = fitCanvas(canvas);

  const engine: Engine = {
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    seen: false,
    particles: [],
    trail: [],
    capX: 0,
    capY: 0,
    keys: [],
    lastAct: performance.now(),
    last: performance.now(),
  };

  const stats = (): PointerStats => ({
    mood: chosen,
    resolved,
    source: manual ? "manual" : "auto",
    keysPerSec: rate([...engine.keys], performance.now()),
    idleMs: performance.now() - engine.lastAct,
    hour: new Date().getHours(),
  });

  const notify = (): void => options.onChange?.(stats());

  const hide = (): void => {
    document.documentElement.classList.add(hideClass);
    document.body?.classList.add(hideClass);
  };

  const show = (): void => {
    document.documentElement.classList.remove(hideClass);
    document.body?.classList.remove(hideClass);
  };

  const onMove = (ev: PointerEvent): void => {
    engine.vx = ev.clientX - engine.x;
    engine.vy = ev.clientY - engine.y;
    engine.x = ev.clientX;
    engine.y = ev.clientY;
    engine.lastAct = performance.now();
    if (!engine.seen) {
      engine.seen = true;
      engine.capX = engine.x;
      engine.capY = engine.y;
      hide();
    }
  };

  const onKey = (): void => {
    const now = performance.now();
    engine.keys.push(now);
    engine.lastAct = now;
  };

  const onAct = (): void => {
    engine.lastAct = performance.now();
  };

  const onResize = (): void => {
    ctx = fitCanvas(canvas);
  };

  const onMotion = (ev: MediaQueryListEvent): void => {
    reduced = ev.matches;
    if (reduced) {
      engine.particles.length = 0;
      engine.trail.length = 0;
    }
  };

  const media = matchMedia("(prefers-reduced-motion: reduce)");

  const tick = (now: number): void => {
    const dt = Math.min(0.033, (now - engine.last) / 1000 || 0.016);
    engine.last = now;
    const speed = Math.hypot(engine.vx, engine.vy);
    if (!manual) {
      const next = resolveAutoMood(
        rate(engine.keys, now),
        now - engine.lastAct,
        new Date().getHours(),
      );
      if (next !== resolved) {
        resolved = next;
        notify();
      }
    } else if (chosen !== "auto") {
      resolved = chosen;
    }
    if (engine.seen && !reduced) {
      pushTrail(engine.trail, engine.x, engine.y, speed);
      if (speed < 0.35 && engine.trail.length) engine.trail.shift();
      emit(engine, resolved, reduced, dt);
      stepParticles(engine.particles, dt);
    }
    engine.vx *= 0.72;
    engine.vy *= 0.72;
    if (ctx) paintFrame(ctx, engine, resolved, reduced, now);
    raf = requestAnimationFrame(tick);
  };

  window.addEventListener("pointermove", onMove, { passive: true });
  window.addEventListener("keydown", onKey, { passive: true });
  window.addEventListener("pointerdown", onAct, { passive: true });
  window.addEventListener("resize", onResize);
  media.addEventListener("change", onMotion);
  raf = requestAnimationFrame(tick);
  notify();

  return {
    setMood(mood: Mood) {
      chosen = mood;
      manual = mood !== "auto";
      if (mood !== "auto") resolved = mood;
      notify();
    },
    getMood: () => chosen,
    getResolved: () => resolved,
    getStats: () => stats(),
    destroy() {
      cancelAnimationFrame(raf);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("pointerdown", onAct);
      window.removeEventListener("resize", onResize);
      media.removeEventListener("change", onMotion);
      show();
    },
  };
}

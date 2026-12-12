"use strict";

/* =========================================================================
   ASCII Animals New Tab
   Animals are procedural shapes sampled onto a coarse cell grid. Solid parts
   become tinted square cells, wispy parts (tentacles, antennae, legs, trails)
   become monospace glyphs. Each animal has its own backdrop scene.
   ========================================================================= */

// ---------- small math helpers ----------

const TAU = Math.PI * 2;
const sq = (x) => x * x;
const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
const lerp = (a, b, t) => a + (b - a) * t;
const rand = (a = 0, b = 1) => a + Math.random() * (b - a);
const pick = (arr) => arr[(Math.random() * arr.length) | 0];
const ell = (u, v, cu, cv, ru, rv) => sq((u - cu) / ru) + sq((v - cv) / rv);
const smoothstep = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
const cycle = (phase) => (((phase / TAU) % 1) + 1) % 1; // 0..1 position in the current cycle
const angleDiff = (a, b) => {
  let d = (a - b) % TAU;
  if (d > Math.PI) d -= TAU;
  if (d < -Math.PI) d += TAU;
  return d;
};

function hash2(i, j, s) {
  let h = (Math.imul(i, 374761393) + Math.imul(j, 668265263) + Math.imul(s, 1442695041)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

function vnoise(x, y, s) {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;
  const sx = xf * xf * (3 - 2 * xf);
  const sy = yf * yf * (3 - 2 * yf);
  const a = hash2(xi, yi, s);
  const b = hash2(xi + 1, yi, s);
  const c = hash2(xi, yi + 1, s);
  const d = hash2(xi + 1, yi + 1, s);
  return lerp(lerp(a, b, sx), lerp(c, d, sx), sy);
}

// squared distance from a point to a segment (compare against width²)
function segDist2(px, py, ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  const t = clamp(((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy || 1), 0, 1);
  return sq(px - (ax + dx * t)) + sq(py - (ay + dy * t));
}

// the line glyph closest to a direction on screen (canvas y points down)
function slash(a) {
  const x = ((a % Math.PI) + Math.PI) % Math.PI;
  return "-\\|/"[Math.round(x / (Math.PI / 4)) % 4];
}

// Cells are sampled at their centres, so a part thinner than about one cell
// flickers in and out as the animal moves. `e.k` is sprite units -> cells.
const thick = (e, w) => Math.max(w, 0.55 / e.k);

// ---------- sampler output (reused to avoid allocations) ----------

const out = { r: 0, g: 0, b: 0, a: 1, ch: null, shine: 0 };

function hit(c, a = 1, shine = 0, k = 1) {
  out.r = c[0] * k;
  out.g = c[1] * k;
  out.b = c[2] * k;
  out.a = a;
  out.ch = null;
  out.shine = shine;
  return true;
}

function hitRGB(r, g, b, a = 1, shine = 0) {
  out.r = r;
  out.g = g;
  out.b = b;
  out.a = a;
  out.ch = null;
  out.shine = shine;
  return true;
}

function glyph(chars, c, a = 1, k = 1) {
  out.r = c[0] * k;
  out.g = c[1] * k;
  out.b = c[2] * k;
  out.a = a;
  out.ch = chars;
  out.shine = 0;
  return true;
}

const mix = (c1, c2, t) => [lerp(c1[0], c2[0], t), lerp(c1[1], c2[1], t), lerp(c1[2], c2[2], t)];
const WHITE = [240, 244, 255];
const INK = [16, 18, 22];

// fixed colours used inside samplers (kept here so no arrays are made per cell)
const BF_HEAD = [116, 130, 182];
const BF_THORAX = [76, 90, 138];
const BF_ABDOMEN = [60, 72, 116];
const BF_ANTENNA = [176, 200, 250];
const DF_STIGMA = [70, 84, 98];
const DF_VEIN = [92, 120, 140];
const CR_BEAK = [206, 194, 140];
const CR_LEG = [140, 140, 148];
const FF_HALO = [210, 240, 120];
const HB_BEAK = [132, 128, 120]; // dark in life, but it has to show on a night-dark page
const HB_TAIL = [44, 50, 58];
const JF_GLOW = [70, 214, 255];
const CRAB_SAND = [196, 168, 122];
const CRAB_SAND_DARK = [150, 124, 88];
const CRAB_SAND_WET = [112, 88, 60];
const CRAB_EYE = [236, 232, 220];
const JF_CORE = [200, 250, 255];

// shared state set by the simulation (read by some animals)
const mood = { night: 0, dawn: 0, dusk: 0 }; // 0..1 time-of-day weights
const flock = { v: null }; // cranes: the V formation a click sets up
const school = { ball: null }; // minnows: the bait ball a click sets up

/* =========================================================================
   Animals
   Each sampler works in sprite units: +u points the way the animal faces,
   v is lateral. `prep` runs once per frame per animal (simulation);
   `frame` runs just before drawing, with e.ang (screen angle) and e.k set.
   ========================================================================= */

// hover in place, then dart off in a straight line (dragonflies, hummingbirds)
function hoverDart(e, t, hover, dart, dartSpeed) {
  if (t >= (e.stateEnd || 0)) {
    e.darting = !e.darting;
    e.stateStart = t;
    e.stateEnd = t + (e.darting ? rand(dart[0], dart[1]) : rand(hover[0], hover[1]));
    if (!e.darting) e.retargetAt = t; // choose the next heading while hovering
  }
  if (e.darting) {
    const p = (t - e.stateStart) / (e.stateEnd - e.stateStart);
    e.speedMod = dartSpeed * (1 - 0.65 * p);
    e.turnMod = 0.3;
  } else {
    e.speedMod = 0.05;
    e.turnMod = 2.5;
  }
}

// a turtle flipper: a paddle hinged at (pu, pv), pointing along angle (c, s)
function flipper(u, av, pu, pv, c, s, len, wid, P, e) {
  const du = u - pu;
  const dv = av - pv;
  const along = du * c + dv * s;
  if (along < 0 || along > len) return false;
  const across = -du * s + dv * c;
  const w = thick(e, wid * Math.sin(Math.PI * Math.pow(along / len, 0.7)));
  if (Math.abs(across) > w) return false;
  if (vnoise(u * 0.9, av * 0.9 + 3, e.seed) > 0.64) return hit(P.spot);
  return hit(P.skin, 1, 0.1, 0.92);
}

const ANIMALS = [
  {
    id: "butterflies",
    label: "Butterfly",
    swatch: [50, 135, 255],
    radius: 11.5,
    count: 14,
    speed: 5.2,
    turn: 3.2,
    phaseRate: 9,
    mode: "flow",
    hoverShy: true,
    scene: "meadow",
    hint: "Click to plant flowers for the butterflies",
    tapHelp: "Plants a few flowers. The nearest butterflies fly over and land on them for a while. They shy away from the pointer.",
    onTap(x, y, A) {
      const s = R.cell * settings.size;
      const free = livingOf(A).filter((e) => !e.perch);
      for (const [ou, ov] of [[0, 0], [-19, 6], [19, 9]]) {
        const f = addFlower(clamp(x + ou * s, 3 * R.cell, R.W - 3 * R.cell), clamp(y + ov * s, 4 * R.cell, R.H - 8 * R.cell));
        // the nearest butterfly without a flower comes to this one
        let best = null;
        let bestD = Infinity;
        for (const e of free) {
          if (e.perch) continue;
          const d = Math.hypot(e.x - f.x, e.y - f.y);
          if (d < bestD) {
            bestD = d;
            best = e;
          }
        }
        if (best) {
          best.perch = { f, state: "fly", t0: simTime, ang: -Math.PI / 2 + rand(-0.6, 0.6) };
          f.seat = best;
        }
      }
      addRipple(x, y, { dur: 0.7, maxR: 3, chars: "*", color: [250, 220, 120], alpha: 0.7 });
    },
    behave(e, t, dt, k) {
      const p = e.perch;
      if (!p) return null;
      const f = p.f;
      // the flower is gone or wilting, or it took too long to get there
      if (!props.includes(f) || f.age > f.life - 2.5 || (p.state === "fly" && t - p.t0 > 15)) {
        e.perch = null;
        if (f.seat === e) f.seat = null;
        return null;
      }
      if (p.state === "fly") {
        const dx = f.x - e.x;
        const dy = f.y - e.y;
        const d = Math.hypot(dx, dy) || 1;
        // about a second and a half to cross most distances
        if (d > 3 * R.cell) return { dx: dx / d, dy: dy / d, boost: boostFor(e, k, clamp(d / R.cell / 1.5, 4, 16) / 0.85), turnMul: 4 };
        Object.assign(p, { state: "sit", st: t, sx: e.x, sy: e.y, until: t + rand(3, 6) });
      }
      if (t > p.until) {
        e.perch = null;
        f.seat = null;
        return null;
      }
      // settle onto the flower, then sit with the wings slowly opening and closing
      // the thorax over the middle of the flower
      const m = smoothstep(0, 0.6, t - p.st);
      e.x = lerp(p.sx, f.x - Math.cos(e.heading) * 2.4 * k * R.cell, m);
      e.y = lerp(p.sy, f.y - Math.sin(e.heading) * 2.4 * k * R.cell, m);
      e.heading += angleDiff(p.ang, e.heading) * Math.min(1, dt * 4);
      e.angVel = 0;
      return "placed";
    },
    direction: 30,
    spread: 0.3,
    trail: { chars: ".'`·", color: [90, 150, 255], life: 1.1, at: [[-4, 0]] },
    variants: [
      { wing: [50, 135, 255], inner: [24, 64, 170], edge: [26, 44, 110] },
      { wing: [92, 176, 255], inner: [38, 92, 200], edge: [30, 52, 122] },
      { wing: [42, 96, 236], inner: [20, 46, 140], edge: [22, 34, 100] },
      { wing: [252, 146, 34], inner: [214, 92, 20], edge: [66, 38, 26] }, // monarch
    ],
    prep(e) {
      const c = 0.5 + 0.5 * Math.cos(e.phase);
      e.f = 0.14 + 0.86 * Math.pow(c, 0.75);
      // each downstroke gives a little lurch forward
      e.speedMod = 0.6 + 0.8 * Math.max(0, Math.sin(e.phase));
      // sitting on a flower: wings held up (closed, seen from above), opened now and then
      if (e.perch && e.perch.state === "sit") {
        e.phaseMod = 0.3;
        e.f = 0.1 + 0.9 * Math.pow(c, 9);
      }
    },
    wobble(e, t) {
      return 0.55 * Math.sin(t * 1.7 + e.seed * 5) + 0.25 * Math.sin(t * 3.3 + e.seed) + 0.2 * Math.sin(t * 7.1 + e.seed * 3);
    },
    frame(e) {
      e.antA = slash(e.ang + 0.46);
      e.antB = slash(e.ang - 0.46);
    },
    sample(u, v, e) {
      const av = Math.abs(v);
      const P = e.pal;
      if (ell(u, v, 5.0, 0, 1.1, 0.95) < 1) return hit(BF_HEAD);
      if (ell(u, v, 2.4, 0, 2.1, 0.95) < 1) return hit(BF_THORAX, 1, 0.15);
      if (u > -5.6 && u < 1 && av < thick(e, 0.62 - Math.max(0, -u - 3.6) * 0.15)) return hit(((u * 1.3) | 0) & 1 ? BF_ABDOMEN : BF_THORAX);
      if (u > 5.8 && u < 9.3) {
        const cv = 0.45 + (u - 5.8) * 0.5;
        if (Math.abs(av - cv) < 0.5) return glyph(u > 8.4 ? "o" : v > 0 ? e.antA : e.antB, BF_ANTENNA, 1);
      }
      if (av < 0.6) return false;
      const w = (av - 0.6) / e.f;
      const d1 = sq((u - 0.8 - 0.42 * w) / 3.7) + sq((w - 4.4) / 4.7);
      const d2 = sq((u + 3.1 + 0.15 * w) / 3.1) + sq((w - 3.3) / 3.7);
      const d = Math.min(d1, d2);
      if (d >= 1) return false;
      const shade = 0.58 + 0.42 * e.f;
      if (d > 0.7) {
        if (vnoise(u * 1.1 + 3, w * 1.1, e.seed) > 0.7) return hit(WHITE, 1, 0, shade);
        return hit(P.edge, 1, 0, shade);
      }
      if (w < 1.3) return hit(P.inner, 1, 0.35, shade);
      const m = clamp((w - 1.3) / 2.4, 0, 1);
      return hitRGB(lerp(P.inner[0], P.wing[0], m) * shade, lerp(P.inner[1], P.wing[1], m) * shade, lerp(P.inner[2], P.wing[2], m) * shade, 1, 0.35);
    },
  },
  {
    id: "koi",
    label: "Koi",
    swatch: [244, 196, 44],
    radius: 15,
    count: 12,
    speed: 4.4,
    turn: 1.1,
    phaseRate: 5,
    mode: "wander",
    feeds: true,
    gaitLock: true,
    scene: "pond",
    hint: "Click the water to feed the koi",
    tapHelp: "Drops food pellets. Nearby koi rush over to eat them.",
    onTap(x, y) {
      const n = 6 + ((Math.random() * 4) | 0);
      for (let i = 0; i < n; i++) {
        const a = rand(0, TAU);
        const r = Math.sqrt(Math.random()) * 2.6 * R.cell;
        const sp = rand(0.3, 1.2) * R.cell;
        foods.push({ x: x + Math.cos(a) * r, y: y + Math.sin(a) * r, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, age: 0, life: rand(14, 18), tint: rand(0.85, 1.12) });
      }
      while (foods.length > 80) foods.shift();
      addRipple(x, y, { dur: 1.4, maxR: 8, chars: "~", color: [170, 205, 235] });
      addRipple(x, y, { dur: 0.5, maxR: 2.5, chars: "°", color: [220, 235, 250] }); // the splash
    },
    retarget: [2.5, 6],
    direction: 0,
    spread: 0.9,
    trail: { chars: "~-~=", color: [150, 175, 210], life: 1.8, at: [[-10, -2.5], [-10, 2.5]] },
    variants: [
      { base: [236, 232, 226], patch: [214, 48, 36], thr: 0.5 },
      { base: [236, 232, 226], patch: [205, 45, 35], thr: 0.55, dark: [30, 30, 34] },
      { base: [244, 196, 44], patch: [250, 150, 30], thr: 0.72 },
      { base: [240, 118, 38], patch: [255, 172, 72], thr: 0.68 },
      { base: [214, 220, 228], patch: [176, 186, 202], thr: 0.6 },
    ],
    prep(e, sway) {
      // the tail beats faster when the fish speeds up for food
      const b = Math.sqrt(e.boost || 1);
      e.phaseMod = b;
      e.amp = 1.3 * (0.35 + sway) * (0.85 + 0.15 * b);
      // the body curves into a turn
      e.bend = clamp(e.angVel || 0, -3, 3) * 0.0035;
      if (!e.pal.fin) e.pal.fin = mix(e.pal.base, WHITE, 0.25);
    },
    sample(u, v, e) {
      if (u < -12.6 || u > 8.4) return false;
      const P = e.pal;
      const tw = clamp((8 - u) / 20, 0, 1);
      const back = Math.min(0, u - 4);
      const vv = v - e.amp * Math.sin(e.phase - u * 0.34) * tw * tw * 1.6 - e.bend * back * back;
      const av = Math.abs(vv);
      let hw = 0;
      if (u > 3.6) hw = 3.0 * Math.sqrt(Math.max(0, 1 - sq((u - 3.6) / 4.7)));
      else if (u > -8) hw = 0.75 + 2.25 * Math.pow((u + 8) / 11.6, 1.25);
      if (av < hw) {
        if (u > 5.5 && u < 6.9 && av > hw - 1.15 && av < hw - 0.2) return hit(INK);
        const n = vnoise(u * 0.3 + e.seed * 7, vv * 0.42, e.seed);
        let c = n > P.thr ? P.patch : P.base;
        if (P.dark && vnoise(u * 0.45, vv * 0.5 + 9, e.seed + 3) > 0.68) c = P.dark;
        const k = hw - av < 0.65 ? 0.78 : av < 0.5 ? 1.05 : 1;
        return hit(c, 1, 0.2, k);
      }
      // pectoral fins paddle gently
      const fc = hw + 1.1 + 0.4 * Math.sin(e.phase * 1.5);
      if (u > 0.2 && u < 3.4 && ell(u + (av - hw) * 0.45, av, 1.6, fc, 1.3, 1.3) < 1) return hit(P.fin, 0.55);
      if (u <= -7.4) {
        const t = -7.4 - u;
        const fw = 0.55 + t * 0.72;
        if (av < fw && !(t > 3.7 && av < (t - 3.7) * 1.1)) return hit(P.fin, 0.62);
      }
      return false;
    },
  },
  {
    id: "jellyfish",
    label: "Jellyfish",
    swatch: [232, 56, 182],
    scale: 1.35,
    radius: 17,
    count: 9,
    speed: 3.2,
    turn: 0.6,
    phaseRate: 2.6,
    mode: "flow",
    scene: "deep",
    hint: "Click to send a wave of light through the jellyfish",
    tapHelp: "A ring of light spreads from the click; each jellyfish glows and pulses as it passes.",
    onTap(x, y, A) {
      const maxR = Math.hypot(R.W, R.H) * 0.75;
      const dur = 2.6;
      addRipple(x, y, { dur, maxR: maxR / R.cell, chars: "o·", color: [150, 240, 255] });
      addRipple(x, y, { dur: dur * 0.9, maxR: (maxR / R.cell) * 0.82, chars: "·", color: JF_GLOW, alpha: 0.5, sparse: 2 });
      for (const e of livingOf(A)) {
        // when the ring (which slows as it spreads) reaches this jellyfish
        const d = Math.min(1, Math.hypot(e.x - x, e.y - y) / maxR);
        e.glowIn = (1 - Math.pow(1 - d, 1 / 2.2)) * dur;
      }
    },
    direction: 0,
    spread: 0.12,
    trail: { chars: "°.o", color: [220, 120, 210], life: 1.4, at: [[-15, -2], [-15, 2]] },
    variants: [
      { bell: [232, 56, 182], core: [255, 172, 230], arm: [240, 112, 202] },
      { bell: [168, 78, 240], core: [226, 182, 255], arm: [190, 122, 250] },
      { bell: [255, 96, 142], core: [255, 192, 208], arm: [255, 132, 172] },
      { bell: [130, 176, 255], core: [218, 232, 255], arm: [160, 196, 255] }, // moon jelly
    ],
    prep(e, sway, t, dt) {
      // a quick squeeze, a slow release, then a short rest
      const p = cycle(e.phase);
      const c = p < 0.2 ? smoothstep(0, 0.2, p) : 1 - smoothstep(0.2, 0.8, p);
      e.c = c;
      e.Rw = 5.4 * (1 - 0.2 * c);
      e.H = 4.6 * (1 + 0.18 * c);
      // the push lags behind the squeeze
      e.thrust = (e.thrust || 0) + (c - (e.thrust || 0)) * (1 - Math.exp(-3 * dt));
      e.speedMod = 0.3 + 1.6 * e.thrust;
      // the wave of light: a quick flare that lingers, and a fresh pulse
      if (e.glowIn != null) {
        e.glowIn -= dt;
        if (e.glowIn <= 0) {
          e.glowIn = null;
          e.glowAge = 0;
          if (c < 0.15) e.phase = Math.ceil(e.phase / TAU) * TAU + 0.01;
        }
      }
      let lum = 0;
      if (e.glowAge != null) {
        e.glowAge += dt;
        lum = e.glowAge < 0.15 ? e.glowAge / 0.15 : Math.exp(-(e.glowAge - 0.15) / 1.1);
        if (e.glowAge > 6) e.glowAge = null;
      }
      e.lum = lum;
      const P = e.pal;
      if (lum > 0.01) {
        e.gBell = mix(P.bell, JF_GLOW, lum * 0.85);
        e.gCore = mix(P.core, JF_CORE, lum * 0.85);
        e.gArm = mix(P.arm, JF_GLOW, lum * 0.9);
      } else {
        e.gBell = P.bell;
        e.gCore = P.core;
        e.gArm = P.arm;
      }
    },
    wobble(e, t) {
      return 0.18 * Math.sin(t * 0.4 + e.seed * 3);
    },
    sample(u, v, e) {
      const av = Math.abs(v);
      const lum = e.lum || 0;
      if (u >= -0.5) {
        const d = sq(Math.max(u, 0) / e.H) + sq(v / e.Rw);
        if (d < 1) {
          if (u < 0 && (Math.floor((v + 40) * 0.8) & 1) === 1) return false;
          const glow = 1 + 0.35 * e.c + 0.4 * lum;
          // see-through bell with a bright rim and core
          if (d < 0.3) return hit(e.gCore, 0.92, 0.2, glow);
          if (d > 0.8) return hit(e.gBell, 0.9, 0.1, 1.1 * glow);
          return hit(e.gBell, Math.min(1, 0.58 + 0.3 * lum), 0.15, glow);
        }
        return false;
      }
      const depth = -u;
      if (depth > 16) return false;
      const armW = 1.5 + 0.5 * Math.sin(e.phase * 0.8 + depth * 0.6);
      if (depth < 8.5 && av < armW * (1 - depth / 12)) return glyph(")}({~", e.gArm, Math.min(1, (0.95 - depth * 0.05) * (1 + 0.5 * lum)));
      const pull = 1 - 0.12 * e.c;
      const sway = depth / 12;
      const half = thick(e, 0.6);
      for (let k = -4.3; k <= 4.4; k += 2.15) {
        if (Math.abs(k) < 1) continue;
        const ph = e.phase * 0.7 + depth * 0.42 + k;
        const cx = k * pull + 0.9 * Math.sin(ph) * sway;
        if (Math.abs(v - cx) < half) {
          const a = Math.min(1, 0.85 * (1 - depth / 16) * (1 + 0.6 * lum));
          // pulses of ":" travel down each tentacle; elsewhere the glyph follows its slope
          const flow = (((depth * 0.7 - e.phase * 0.8) % 3) + 3) % 3;
          if (flow < 0.5) return glyph(":", e.gArm, a, 0.8);
          const slope = 0.9 * (Math.cos(ph) * 0.42 * sway + Math.sin(ph) / 12);
          return glyph(slash(e.ang - Math.atan(slope)), e.gArm, a, 0.8);
        }
      }
      return false;
    },
  },
  {
    id: "dragonflies",
    label: "Dragonfly",
    swatch: [40, 200, 220],
    radius: 13,
    count: 11,
    speed: 8,
    turn: 6,
    turnResp: 16,
    phaseRate: 38,
    mode: "wander",
    scene: "reeds",
    hint: "Click to call a dragonfly over",
    tapHelp: "The nearest dragonfly comes over and hovers beside your pointer, following it for a while.",
    onTap(x, y, A) {
      const live = livingOf(A);
      const following = live.filter((e) => e.follow).sort((a, b) => a.follow.until - b.follow.until);
      // two visitors at most: the one that came first goes back to its business
      if (following.length >= 2) following.shift().follow = null;
      let best = null;
      let bestD = Infinity;
      for (const e of live) {
        if (e.follow) continue;
        const d = Math.hypot(e.x - x, e.y - y);
        if (d < bestD) {
          bestD = d;
          best = e;
        }
      }
      if (best) {
        const side = following.length ? -following[0].follow.side : best.x < x ? -1 : 1;
        best.follow = { until: simTime + 9, side, x, y, jx: 0, jy: 0, next: 0 };
      }
      addRipple(x, y, { dur: 0.6, maxR: 2.5, chars: "·", color: [140, 230, 230], alpha: 0.7 });
    },
    behave(e, t, dt, k) {
      const f = e.follow;
      if (!f) return null;
      if (t > f.until) {
        e.follow = null;
        return null;
      }
      if (pointer.active) {
        f.x = pointer.x;
        f.y = pointer.y;
      }
      // keeps shifting its spot a little, the way dragonflies do
      if (t >= f.next) {
        f.jx = rand(-2, 2);
        f.jy = rand(-2.5, 1.5);
        f.next = t + rand(0.8, 1.8);
      }
      const tx = f.x + (f.side * 9 + f.jx) * k * R.cell;
      const ty = f.y + (-3 + f.jy) * k * R.cell;
      const dx = tx - e.x;
      const dy = ty - e.y;
      const d = Math.hypot(dx, dy) || 1;
      e.turnMod = 2.5;
      if (d > 2 * R.cell) {
        // a quick dart to catch up: about half a second for most distances
        e.darting = true;
        e.speedMod = 1;
        return { dx: dx / d, dy: dy / d, boost: boostFor(e, k, clamp(d / R.cell / 0.5, 6, 50)), turnMul: 4 };
      }
      // hovering beside the pointer, looking at it
      e.darting = false;
      e.speedMod = 0.04;
      return { dx: f.x - e.x, dy: f.y - e.y, boost: 1, turnMul: 2 };
    },
    retarget: [0.8, 2.6],
    direction: 60,
    spread: 0.55,
    trail: { chars: ".·", color: [120, 220, 220], life: 0.9, at: [[-12, 0]], when: (e) => e.darting },
    variants: [
      { body: [40, 200, 220], band: [20, 92, 116], eye: [30, 140, 176] },
      { body: [50, 220, 120], band: [24, 118, 90], eye: [30, 150, 110] },
      { body: [236, 72, 56], band: [130, 30, 26], eye: [180, 52, 40] }, // red darter
    ],
    prep(e, sway, t) {
      hoverDart(e, t, [0.6, 2], [0.25, 0.5], 3.5);
      // wings blur: a flicker of brightness rather than a change of length
      e.wingA = (0.32 + 0.22 * (0.5 + 0.5 * Math.sin(e.phase))) * (1.25 - 0.25 * e.z);
    },
    sample(u, v, e) {
      const av = Math.abs(v);
      const P = e.pal;
      if (ell(u, v, 2.6, 0, 1.0, 1.5) < 1) return av > 0.5 ? hit(P.eye) : hit(P.body, 1, 0, 0.8);
      if (ell(u, v, 0.4, 0, 1.9, 1.15) < 1) return hit(P.body, 1, 0.2, 0.9);
      if (u < -1 && u > -12.5 && av < thick(e, u > -3 ? 0.62 : 0.5)) {
        return hit(((-u * 0.75) | 0) & 1 ? P.band : P.body, 1, 0.15);
      }
      if (av > 0.6) {
        const w = av - 0.6;
        for (let k = 0; k < 2; k++) {
          const base = k ? -0.3 : 1.1;
          const tilt = k ? -0.12 : 0.22;
          const len = k ? 5.8 : 6.4;
          const perp = u - base - tilt * w;
          const d = sq((w - len * 0.5 - 0.2) / (len * 0.55)) + sq(perp / 1.15);
          if (d < 1) {
            if (w > len * 0.86 && Math.abs(perp) < 0.6) return hit(DF_STIGMA, 0.9);
            if (perp > 0.72) return hit(DF_VEIN, 0.75);
            // a faint blue-green shimmer that shifts along the wing
            const s = 0.5 + 0.5 * Math.sin(w * 0.9 + e.phase * 0.02 + k * 2);
            return hitRGB(lerp(176, 206, s), lerp(250, 226, s), lerp(226, 255, s), d > 0.6 ? e.wingA + 0.12 : e.wingA);
          }
        }
      }
      return false;
    },
  },
  {
    id: "frogs",
    label: "Frog",
    swatch: [104, 184, 76],
    radius: 12.5,
    count: 10,
    speed: 6,
    turn: 2,
    phaseRate: 2.6,
    mode: "wander",
    gaitLock: true,
    scene: "lilies",
    hint: "Click to give the frogs a fly to catch",
    tapHelp: "A fly buzzes where you click. The nearest frog turns, hops closer and catches it with its tongue.",
    onTap(x, y, A) {
      const flies = props.filter((p) => p.type === "fly" && !p.caught);
      if (flies.length >= 3) removeProp(flies[0]);
      const fly = { type: "fly", x, y, ax: x, ay: y, age: 0, life: 16, seed: rand(0, 100), caught: false, frozen: false, frog: null };
      props.push(fly);
      let best = null;
      let bestD = Infinity;
      for (const e of livingOf(A)) {
        if (e.hunt) continue;
        const d = Math.hypot(e.x - x, e.y - y);
        if (d < bestD) {
          bestD = d;
          best = e;
        }
      }
      if (best) {
        best.hunt = { fly, state: "stalk", close: false };
        fly.frog = best;
      }
    },
    behave(e, t, dt, k) {
      const h = e.hunt;
      if (!h) return null;
      const f = h.fly;
      if (!props.includes(f)) {
        e.hunt = null;
        e.tongue = 0;
        return null;
      }
      const mouth = 5.2 * k * R.cell;
      const mx = e.x + Math.cos(e.heading) * mouth;
      const my = e.y + Math.sin(e.heading) * mouth;
      if (h.state === "tongue") {
        // out fast, a moment stuck to the fly, then back in
        const s = (t - h.t0) / 0.42;
        e.speedMod = 0;
        e.tongue = s < 0.4 ? s / 0.4 : s < 0.5 ? 1 : Math.max(0, 1 - (s - 0.5) / 0.5);
        if (s >= 0.4) f.caught = true;
        if (f.caught) {
          f.x = lerp(mx, h.tx, e.tongue);
          f.y = lerp(my, h.ty, e.tongue);
        }
        if (s >= 1) {
          f.frog = null;
          removeProp(f);
          e.hunt = null;
          e.tongue = 0;
          e.gulpAt = t;
        }
        return { dx: Math.cos(e.heading), dy: Math.sin(e.heading), boost: 0, turnMul: 0 };
      }
      const want = Math.atan2(f.y - e.y, f.x - e.x);
      h.close = Math.hypot(f.x - mx, f.y - my) < 11 * k * R.cell;
      if (h.close && !e.airborne && Math.abs(angleDiff(want, e.heading)) < 0.2) {
        Object.assign(h, { state: "tongue", t0: t, tx: f.x, ty: f.y });
        f.frozen = true;
      }
      // bigger leaps while the fly is far away
      const far = Math.hypot(f.x - e.x, f.y - e.y) / (14 * k * R.cell);
      return { dx: Math.cos(want), dy: Math.sin(want), boost: h.close ? 1 : clamp(far, 1, 2.4), turnMul: 3 };
    },
    retarget: [2, 5],
    direction: 0,
    spread: 1,
    trail: { chars: "o°.", color: [120, 190, 150], life: 1.5, at: [[-6, 0]], when: (e) => e.airborne },
    variants: [
      { skin: [104, 184, 76], spot: [52, 110, 40], eye: [206, 230, 112], stripe: [176, 218, 132] },
      { skin: [150, 170, 70], spot: [82, 96, 36], eye: [224, 220, 120], stripe: [204, 212, 140] },
      { skin: [72, 170, 130], spot: [30, 100, 80], eye: [176, 232, 160], stripe: [150, 214, 182] },
      { skin: [86, 196, 92], spot: [40, 118, 150], eye: [238, 66, 42], stripe: [190, 232, 150] }, // red-eyed tree frog
    ],
    prep(e, sway, t) {
      const L = 0.3; // share of each cycle spent in the air
      const q = cycle(e.phase);
      const was = e.airborne;
      e.airborne = q < L;
      const s = e.airborne ? q / L : 0;
      // legs kick straight back, then fold again before landing
      e.ext = e.airborne ? smoothstep(0, 0.35, s) * (1 - smoothstep(0.6, 1, s)) : 0;
      e.speedMod = e.airborne ? 10 * sq(Math.sin(Math.PI * s)) : 0;
      e.turnMod = e.airborne ? 0 : 3; // no steering mid-air; a quick pivot between hops
      e.hop = e.airborne ? 0.14 * Math.sin(Math.PI * s) : 0;
      if (was && !e.airborne && !e.bokeh && e.fade > 0.5) addRipple(e.x, e.y, { dur: 0.6, maxR: 2.4, chars: "°", color: [150, 205, 190], alpha: 0.45 });
      // hunting: hop more often to get there, sit still once the fly is in reach
      if (e.hunt) {
        if (e.hunt.close || e.hunt.state === "tongue") {
          if (!e.airborne) e.phaseMod = 0;
        } else e.phaseMod = 1.8;
      }
      e.gulp = e.gulpAt ? clamp(1 - (t - e.gulpAt) / 0.7, 0, 1) : 0;
    },
    sample(u, v, e) {
      const av = Math.abs(v);
      const P = e.pal;
      // eyes bulge out past the head
      if (ell(u, av, 2.9, 2.3, 1.05, 1.05) < 1) {
        const pr = thick(e, 0.48);
        if (ell(u, av, 3.1, 2.45, pr, pr) < 1) return hit(INK);
        return hit(P.eye, 1, 0.3);
      }
      // swallowing: the throat puffs out
      if (e.gulp > 0.05 && ell(u, v, 3.2, 0, 1.3, 2.0 + 1.8 * Math.sin(Math.PI * e.gulp)) < 1) return hit(P.stripe, 1, 0.3);
      const rv = 3.0 * (1 - 0.4 * Math.max(0, (u - 0.4) / 4.6));
      if (ell(u, v, 0.4, 0, 4.6, rv) < 1) {
        if (av < 0.45 && u < 2.6 && u > -3.6) return hit(P.stripe, 1, 0.1);
        if (vnoise(u * 0.55 + 4, v * 0.55, e.seed) > 0.68) return hit(P.spot);
        return hit(P.skin, 1, 0.15);
      }
      // hind legs: folded in a Z at rest, kicked straight back in a leap
      const x = e.ext;
      const lw = thick(e, 0.6);
      const kx = lerp(-0.6, -5.4, x);
      const ky = lerp(4.6, 3.2, x);
      const ax = lerp(-4.0, -9.6, x);
      const ay = lerp(4.4, 2.6, x);
      if (segDist2(u, av, -2.4, 2.0, kx, ky) < sq(lw + 0.25) || segDist2(u, av, kx, ky, ax, ay) < sq(lw)) return hit(P.skin, 1, 0, 0.84);
      // webbed foot points back from the ankle
      if (ell(u, av, ax - 1.1, ay + 0.2, 1.4, 0.9) < 1) return hit(P.skin, 0.9, 0, 0.72);
      const hx = lerp(3.9, 3.2, x);
      const hy = lerp(4.0, 4.4, x);
      if (segDist2(u, av, 1.8, 2.3, hx, hy) < sq(thick(e, 0.5))) return hit(P.skin, 1, 0, 0.84);
      return false;
    },
  },
  {
    id: "cranes",
    label: "Crane",
    swatch: [214, 220, 238],
    scale: 1.15,
    radius: 15,
    count: 8,
    speed: 5.5,
    turn: 0.5,
    phaseRate: 3.4,
    mode: "flow",
    scene: "sky",
    hint: "Click to gather the cranes into a V",
    tapHelp: "The crane nearest the click takes the lead and the rest of the flock forms a V behind it for a while.",
    onTap(x, y, A) {
      const live = livingOf(A);
      addRipple(x, y, { dur: 0.9, maxR: 4, chars: "'`", color: [200, 210, 235], alpha: 0.7 });
      if (live.length < 2) return;
      // the crane nearest the click leads, out across the open sky towards the middle
      let lead = live[0];
      for (const e of live) if (Math.hypot(e.x - x, e.y - y) < Math.hypot(lead.x - x, lead.y - y)) lead = e;
      const toMid = Math.hypot(R.W / 2 - lead.x, R.H / 2 - lead.y);
      const h = toMid < Math.min(R.W, R.H) * 0.15 ? lead.heading : Math.atan2(R.H / 2 - lead.y, R.W / 2 - lead.x);
      const fx = Math.cos(h);
      const fy = Math.sin(h);
      // the others fill the arm on their own side, nearest first, keeping the arms even
      const rest = live.filter((e) => e !== lead).sort((a, b) => Math.hypot(a.x - lead.x, a.y - lead.y) - Math.hypot(b.x - lead.x, b.y - lead.y));
      const count = { "-1": 0, 1: 0 };
      lead.slot = null;
      for (const e of rest) {
        let side = (e.x - lead.x) * -fy + (e.y - lead.y) * fx >= 0 ? 1 : -1;
        if (count[side] > count[-side]) side = -side;
        e.slot = { rank: ++count[side], side };
      }
      flock.v = { until: simTime + 14, heading: h, leader: lead, t0: simTime };
    },
    behave(e, t, dt, k) {
      const V = flock.v;
      if (!V) return null;
      const L = V.leader;
      if (t > V.until || L.leaving || !entities.includes(L)) {
        flock.v = null;
        return null;
      }
      if (e === L) {
        // near an edge the leader swings the V back round towards the middle
        const edge = 16 * R.cell;
        if (L.x < edge || L.x > R.W - edge || L.y < edge || L.y > R.H - edge) {
          const back = Math.atan2(R.H / 2 - L.y, R.W / 2 - L.x);
          V.heading += clamp(angleDiff(back, V.heading), -0.45 * dt, 0.45 * dt);
        }
        // and eases off while the others catch up
        return { dx: Math.cos(V.heading), dy: Math.sin(V.heading), boost: lerp(0.55, 1, clamp((t - V.t0) / 5, 0, 1)), turnMul: 3 };
      }
      if (!e.slot) return null;
      const fx = Math.cos(V.heading);
      const fy = Math.sin(V.heading);
      // flying as one flock: the same height as the leader, so the same size
      if (e.z0 == null) e.z0 = e.z;
      e.z += (L.z - e.z) * Math.min(1, dt * 0.8);
      const gap = 11 * scaleFor(L) * R.cell;
      const r = e.slot.rank;
      // places that fall off screen stay just inside the edge, so no crane wraps away
      const m = e.A.radius * k * R.cell * 0.5;
      const sx = clamp(L.x - fx * gap * 0.8 * r - fy * gap * r * e.slot.side, -m, R.W + m);
      const sy = clamp(L.y - fy * gap * 0.8 * r + fx * gap * r * e.slot.side, -m, R.H + m);
      const ex = sx - e.x;
      const ey = sy - e.y;
      const d = Math.hypot(ex, ey) || 1;
      const g = d / gap;
      // far off: straight to its place; close: fly alongside, nudging into it
      const along = 0.8 * clamp(1.5 - g, 0, 1);
      const pull = Math.min(1, g * 2);
      // match the leader's speed on screen, faster when behind its place, slower when ahead
      const behind = (ex * fx + ey * fy) / gap;
      const leaderCells = (L.boost || 1) / boostFor(L, scaleFor(L), 1);
      const want = leaderCells * (1 + clamp(behind * 0.9, -0.5, 1.5)) + Math.min(4, g) * 6;
      return { dx: fx * along + (ex / d) * pull, dy: fy * along + (ey / d) * pull, boost: clamp(boostFor(e, k, want), 0.3, 12), turnMul: 5 };
    },
    direction: 315,
    spread: 0.12,
    trail: { chars: "'`.", color: [190, 200, 225], life: 1.0, at: [[-9, 0]] },
    variants: [
      { white: [226, 230, 240], black: [64, 68, 80], feather: [86, 90, 104], crown: [222, 42, 42] },
      { white: [214, 220, 238], black: [70, 74, 86], feather: [92, 96, 110], crown: [210, 52, 52] },
      { white: [178, 186, 202], black: [74, 78, 90], feather: [100, 106, 122], crown: [200, 56, 56] },
    ],
    prep(e, sway, t, dt) {
      // now and then a crane holds its wings out and glides; catching up means flapping harder
      const hurry = (e.boost || 1) > 1.2;
      // back to its own height once the V breaks up
      if (e.z0 != null && (!flock.v || !e.slot)) {
        e.z += (e.z0 - e.z) * Math.min(1, dt * 0.3);
        if (Math.abs(e.z0 - e.z) < 0.01) e.z0 = null;
      }
      e.gliding = !hurry && vnoise(t * 0.12, 0, e.seed) > 0.62;
      if (e.gliding) {
        e.phaseMod = 0;
        e.phase += angleDiff(Math.round(e.phase / TAU) * TAU, e.phase) * Math.min(1, dt * 2.5);
      } else if (hurry) e.phaseMod = 1 + (e.boost - 1) * 0.45;
      e.f = 0.55 + 0.45 * Math.cos(e.phase);
      e.span = 3.5 + 9.5 * e.f;
    },
    wobble(e, t) {
      return 0.08 * Math.sin(t * 0.5 + e.seed * 2);
    },
    frame(e) {
      e.line = slash(e.ang);
    },
    sample(u, v, e) {
      const av = Math.abs(v);
      const P = e.pal;
      if (u > 9.3 && u < 11.4 && av < 0.5) return glyph(e.line, CR_BEAK, 1);
      if (ell(u, v, 8.4, 0, 1.15, 0.95) < 1) return u > 8.3 && av < 0.45 ? hit(P.crown) : hit(P.black);
      if (u > 2.3 && u <= 8.3 && av < thick(e, 0.55)) return hit(u > 4.6 ? P.black : P.white);
      if (ell(u, v, -1, 0, 3.8, 1.45) < 1) return hit(P.white, 1, 0.1);
      if (u < -4.4 && u > -6.0 && av < 0.9) return hit(P.black);
      // legs trail out behind
      if (u <= -5.6 && u > -10.5 && Math.abs(av - 0.45) < 0.4) return glyph(e.line, CR_LEG, 0.85);
      if (av >= 1.1 && av < 1.1 + e.span) {
        const w = av - 1.1;
        const s = w / e.span;
        const uf = 1.5 - 1.7 * s - (s > 0.82 ? sq((s - 0.82) * 9) * 0.5 : 0);
        const ub = -2.5 - 1.0 * s + (s > 0.74 ? sq((s - 0.74) * 6.5) : 0);
        if (u < uf && u > ub) {
          if (u - ub < 0.55 && ((w * 1.4) | 0) & 1) return false;
          const shade = 0.72 + 0.28 * e.f;
          if (s > 0.84 || (s < 0.74 && u - ub < (uf - ub) * 0.4)) return hit(P.feather, 1, 0, shade);
          return hit(P.white, 1, 0.1, shade);
        }
      }
      return false;
    },
  },
  {
    id: "crabs",
    label: "Crab",
    swatch: [204, 82, 52],
    scale: 1.2,
    radius: 12.5,
    count: 10,
    speed: 2.8,
    turn: 2,
    phaseRate: 14,
    mode: "wander",
    hoverShy: true,
    sideways: true,
    gaitLock: true,
    scene: "sand",
    hint: "Click near the crabs to make them dig in",
    tapHelp: "Crabs near the click dig into the sand, eyes peeking out, then pop back up. They scuttle away from the pointer.",
    onTap(x, y, A) {
      const reach = tapReach();
      for (const e of livingOf(A)) {
        if (Math.hypot(e.x - x, e.y - y) > reach + A.radius * scaleFor(e) * R.cell) continue;
        if (!e.digAt || simTime > e.digUntil) e.digAt = simTime + rand(0, 0.25);
        e.digUntil = simTime + rand(3.2, 5);
      }
      addRipple(x, y, { dur: 0.8, maxR: Math.max(4, (reach / R.cell) * 0.5), chars: ":.", color: [214, 184, 140], alpha: 0.7 });
    },
    retarget: [2, 6],
    direction: 90,
    spread: 1,
    trail: { chars: ":.;", color: [200, 160, 120], life: 1.6, at: [[0, -5], [0, 5]], when: (e) => e.walk > 0.2 },
    variants: [
      { shell: [204, 82, 52], dark: [120, 40, 26], claw: [226, 110, 70] },
      { shell: [226, 124, 48], dark: [140, 64, 26], claw: [240, 150, 80] },
      { shell: [170, 56, 50], dark: [96, 28, 26], claw: [200, 84, 70] },
      { shell: [78, 104, 150], dark: [40, 54, 86], claw: [244, 196, 90], fiddler: true }, // fiddler crab
    ],
    prep(e, sway, t) {
      // a pointer close by: claws up and off sideways
      const wary = pointer.active && !e.bokeh && Math.hypot(e.x - pointer.x, e.y - pointer.y) < e.A.radius * scaleFor(e) * R.cell + 70 * R.dpr;
      const w = 0.5 + 0.5 * Math.sin(t * 0.7 + e.seed * 11);
      e.walk = wary ? 1 : smoothstep(0.2, 0.45, w) * w;
      e.speedMod = 1.3 * e.walk;
      e.phaseMod = e.walk;
      e.turnMod = e.walk > 0.1 ? 1 : 0; // only turn while walking
      // claws open and close; held wide open when wary
      e.open = wary ? 1 : 0.5 + 0.5 * Math.sin(t * 1.7 + e.seed * 4);
      if (!e.pal.rim) e.pal.rim = mix(e.pal.shell, e.pal.dark, 0.45);
      // digging in: down in half a second, a few seconds under, up in a third of one
      let dig = 0;
      if (e.digAt && t >= e.digAt) {
        if (t < e.digUntil) dig = smoothstep(0, 0.55, t - e.digAt);
        else {
          const b = t - e.digUntil;
          dig = 1 - smoothstep(0, 0.35, b);
          if (!e.puffed && !e.bokeh) addRipple(e.x, e.y, { dur: 0.6, maxR: 3.5, chars: ".:'", color: [214, 184, 140], alpha: 0.6 });
          e.puffed = true;
          if (b > 0.35) {
            e.digAt = 0;
            e.puffed = false;
          }
        }
      }
      e.dig = dig;
      if (dig > 0) {
        e.walk = 0;
        e.speedMod = 0;
        e.turnMod = 0;
        e.open = 0;
        e.phaseMod = dig < 0.95 ? 3 : 0; // legs scrabble while it digs
        // freshly dug sand is damp, so darker than the beach around it on paper
        e.sandA = light ? CRAB_SAND_DARK : CRAB_SAND;
        e.sandB = light ? CRAB_SAND_WET : CRAB_SAND_DARK;
      }
    },
    frame(e) {
      // leg joints for this frame: [base u, base v, knee u, knee v, tip u, tip v] per leg
      if (!e.leg) {
        e.leg = new Float32Array(48);
        e.legCh = new Array(8);
      }
      for (let i = 0; i < 8; i++) {
        const side = i < 4 ? 1 : -1;
        const n = i & 3;
        // alternate legs step together; the two sides are a quarter cycle apart
        const ph = e.phase + n * Math.PI + (side > 0 ? 0 : Math.PI / 2);
        const ub = 1.1 - n * 1.45;
        const o = i * 6;
        e.leg[o] = ub;
        e.leg[o + 1] = 4.4 - Math.abs(n - 1.5) * 0.2;
        e.leg[o + 2] = ub * 1.25 + 0.3 + 0.25 * Math.cos(ph);
        e.leg[o + 3] = 7.0 + 0.4 * Math.sin(ph);
        e.leg[o + 4] = ub * 1.6 - 0.8 + 0.4 * Math.cos(ph);
        e.leg[o + 5] = 9.6 + 0.8 * Math.sin(ph);
        e.legCh[i] = slash(e.ang + Math.atan2(side * (e.leg[o + 5] - e.leg[o + 3]), e.leg[o + 4] - e.leg[o + 2]));
      }
    },
    sample(u, v, e) {
      const av = Math.abs(v);
      const P = e.pal;
      const dig = e.dig || 0;
      // eyes on stalks at the front edge of the shell (they stay up out of the sand, and catch the light)
      if (u >= 2.8 && u < 4.5 && Math.abs(av - 1.3) < 0.42) {
        if (dig > 0.45) return u > 3.8 ? hit(CRAB_EYE, 1, 0.4, 1.2) : hit(P.shell);
        return u > 3.8 ? hit(INK) : hit(P.dark);
      }
      if (dig > 0.05) {
        const md = ell(u, v, 0, 0, 0.6 + 3.4 * dig, 0.8 + 5.2 * dig);
        if (md < 1) {
          // a heap of sand, speckled, lit from the top
          const n = vnoise(u * 1.4, v * 1.4, e.seed + 9);
          if (n > 0.72) return glyph(".:", light ? CRAB_SAND_WET : CRAB_SAND_DARK, 0.9);
          return hit(n > 0.45 ? e.sandA : e.sandB, 1, 0.12, 1.15 - 0.3 * md + 0.06 * u);
        }
        if (dig > 0.45) return false; // legs and claws are under the sand
      }
      const d = ell(u, v, 0, 0, 3.0, 5.0);
      if (d < 1 && u < 3.0) {
        if (vnoise(u * 0.7, v * 0.7 + 5, e.seed) > 0.72) return hit(P.dark);
        if (d > 0.75) return hit(P.rim);
        return hit(P.shell, 1, 0.15, u > 1 && av < 2 ? 1.15 : 1);
      }
      // claws (a fiddler has one huge claw)
      const big = P.fiddler ? (v > 0 ? 1.5 : 0.7) : 1;
      const cu = 4.2 + 1.4 * big;
      if (segDist2(u, av, 2.2, 3.0, cu - 1.3 * big, 3.7) < sq(thick(e, 0.62 * Math.min(big, 1.2)))) return hit(P.claw, 1, 0, 0.9);
      if (ell(u, av, cu, 4.1, 1.9 * big, 1.5 * big) < 1) {
        // the pincer: a V-shaped gap that opens towards the tip
        if (u > cu - 0.4 * big && Math.abs(av - 4.1) < (u - cu + 0.4 * big) * 0.6 * e.open) return false;
        if (u > cu + 1.1 * big) return hit(P.dark, 1, 0.1, 1.2);
        return hit(P.claw, 1, 0.2);
      }
      // legs: a solid upper segment, a line glyph for the thin lower one
      const L = e.leg;
      const base = v > 0 ? 0 : 4;
      const uw = sq(thick(e, 0.42));
      const lw = sq(thick(e, 0.5));
      for (let n = 0; n < 4; n++) {
        const o = (base + n) * 6;
        if (segDist2(u, av, L[o], L[o + 1], L[o + 2], L[o + 3]) < uw) return hit(P.shell, 1, 0, 0.85);
        if (segDist2(u, av, L[o + 2], L[o + 3], L[o + 4], L[o + 5]) < lw) return glyph(e.legCh[base + n], P.claw, 1, 0.95);
      }
      return false;
    },
  },
  {
    id: "fireflies",
    label: "Firefly",
    swatch: [214, 236, 80],
    radius: 4.6,
    scale: 1.5,
    count: 26,
    speed: 1.8,
    turn: 1.6,
    phaseRate: 1.4,
    mode: "wander",
    scene: "dusk",
    hint: "Click to make the fireflies flash together",
    tapHelp: "Every firefly flashes at once, then they drift out of step again.",
    onTap(x, y, A) {
      // every firefly flashes now; their own rhythms pull them apart again
      // (they start just short of the brightest point, so the answer to a click is instant)
      for (const e of entities) if (e.A === A && !e.leaving) e.phase = Math.ceil(e.phase / TAU) * TAU + rand(0.3, 0.45);
      addRipple(x, y, { dur: 1, maxR: 6, chars: "·", color: FF_HALO });
    },
    retarget: [1.2, 3.5],
    direction: 0,
    spread: 1,
    trail: { chars: "·.", color: [200, 230, 110], life: 0.9, at: [[-1.6, 0]], when: (e) => e.glow > 0.45 },
    variants: [
      { glow: [226, 255, 110], body: [74, 70, 52] },
      { glow: [255, 236, 110], body: [80, 66, 46] },
      { glow: [186, 255, 140], body: [64, 72, 54] },
    ],
    prep(e, sway, t) {
      // a short flash, then a long dark spell; each firefly keeps its own rhythm
      const q = cycle(e.phase);
      const flash = q < 0.22 ? Math.sin((Math.PI * q) / 0.22) : 0;
      e.glow = Math.min(1.2, (0.1 + 0.9 * flash) * (1 + 0.3 * mood.night));
      e.speedMod = 0.6 + 0.6 * vnoise(t * 0.6, 0, e.seed);
    },
    sample(u, v, e) {
      const P = e.pal;
      const g = e.glow;
      // the lantern at the tip of the abdomen
      if (ell(u, v, -1.3, 0, 0.8, 0.72) < 1) return hit(P.glow, 1, 0.3, 0.3 + 0.7 * Math.min(1, g));
      if (ell(u, v, 0.5, 0, 1.3, thick(e, 0.6)) < 1) return hit(P.body);
      if (g > 0.3) {
        const d = Math.hypot(u + 1.3, v);
        if (d > 1.2 && d < 3.4) return glyph("·", FF_HALO, (g - 0.3) * (1 - (d - 1.2) / 2.2) * 1.2);
      }
      return false;
    },
  },
  {
    id: "minnows",
    label: "Minnow",
    swatch: [150, 176, 204],
    radius: 5.5,
    count: 44,
    speed: 7,
    turn: 3.2,
    turnResp: 10,
    phaseRate: 11,
    mode: "school",
    hoverShy: true,
    zRange: [0.5, 1],
    scene: "stream",
    hint: "Click to make the school swirl into a ball",
    tapHelp: "The school swirls into a tight ball around the click, then streams off again. Minnows shy away from the pointer.",
    onTap(x, y, A) {
      school.ball = { x, y, until: simTime + 6.5, dir: Math.random() < 0.5 ? -1 : 1, range: Math.max(tapReach() * 3, Math.hypot(R.W, R.H) * 0.32) };
      for (const e of livingOf(A)) e.ballR = rand(0.25, 1);
      addRipple(x, y, { dur: 1.2, maxR: 6, chars: "~", color: [170, 200, 230], alpha: 0.6 });
    },
    behave(e, t, dt, k) {
      const B = school.ball;
      if (!B) return null;
      if (t > B.until) {
        school.ball = null;
        return null;
      }
      const rx = e.x - B.x;
      const ry = e.y - B.y;
      const d = Math.hypot(rx, ry) || 1;
      if (d > B.range) return null;
      // circle the spot, each fish on its own orbit, so the ball fills in
      const orbit = (3 + 9 * (e.ballR || 0.6)) * R.cell * settings.size;
      const ux = rx / d;
      const uy = ry / d;
      const pull = clamp((d - orbit) / orbit, -1, 3);
      // rush in from afar (about a second), then circle fast
      const cells = d > orbit * 2 ? clamp(d / R.cell / 1.1, 10, 40) : 11;
      return { dx: -uy * B.dir - ux * pull * 1.4, dy: ux * B.dir - uy * pull * 1.4, boost: boostFor(e, k, cells), turnMul: 3.5, crowd: 0.6 };
    },
    direction: 20,
    spread: 0.6,
    trail: { chars: "·", color: [150, 180, 210], life: 0.6, at: [[-4, 0]] },
    variants: [
      { back: [96, 122, 156], side: [198, 212, 228] },
      { back: [116, 116, 92], side: [228, 214, 160] },
      { back: [56, 112, 172], side: [156, 212, 250] },
    ],
    prep(e, sway) {
      e.amp = 0.35 * (0.4 + sway);
      // turning fish catch the light
      e.glint = Math.min(1, Math.abs(e.angVel || 0) * 0.45);
    },
    frame(e) {
      // the "><>" tail: the fork opens away from the body
      const c = Math.cos(e.ang);
      const s = Math.sin(e.ang);
      e.tail = Math.abs(c) >= Math.abs(s) ? (c > 0 ? ">" : "<") : s > 0 ? "v" : "^";
    },
    sample(u, v, e) {
      if (u > 3.2 || u < -4.8) return false;
      const P = e.pal;
      const vv = v - e.amp * Math.sin(e.phase - u * 0.7) * clamp((1 - u) / 4, 0, 1);
      const av = Math.abs(vv);
      if (u > -3) {
        const hw = Math.max(0.85 * Math.sqrt(Math.max(0, 1 - sq((u + 0.2) / 3.2))), u > -2.6 ? 0.5 / e.k : 0);
        if (av >= hw) return false;
        return hit(av < hw * 0.45 && u < 1.6 ? P.back : P.side, 1, 0.25, 1 + 0.35 * e.glint);
      }
      if (av < 1.2) return glyph(e.tail, P.side, 0.85);
      return false;
    },
  },
  {
    id: "turtles",
    label: "Turtle",
    swatch: [56, 168, 130],
    scale: 1.25,
    radius: 13,
    count: 6,
    speed: 2.6,
    turn: 0.5,
    phaseRate: 1.9,
    mode: "flow",
    gaitLock: true,
    scene: "reef",
    hint: "Click to call a turtle up close",
    tapHelp: "The nearest turtle swims up towards you, growing as it rises, glides past, then dives back down.",
    onTap(x, y, A) {
      let best = null;
      let bestD = Infinity;
      for (const e of livingOf(A)) {
        if (e.rise) continue;
        const d = Math.hypot(e.x - x, e.y - y);
        if (d < bestD) {
          bestD = d;
          best = e;
        }
      }
      if (best) best.rise = { t0: simTime, x, y };
      addRipple(x, y, { dur: 1.2, maxR: 5, chars: "°o", color: [150, 200, 220], alpha: 0.7 });
    },
    behave(e, t, dt, k) {
      const r = e.rise;
      if (!r) return null;
      const a = t - r.t0;
      // rises over 3 s, stays close for 2.5 s, sinks back over 3.5 s
      e.lift = a < 3 ? 0.9 * smoothstep(0, 3, a) : a < 5.5 ? 0.9 : 0.9 * (1 - smoothstep(5.5, 9, a));
      if (a > 9) {
        e.rise = null;
        e.lift = 0;
        return null;
      }
      if (a > 5.5) return null; // swims on as it sinks
      if (a > 3) e.tuck = Math.max(e.tuck || 0, 0.5); // glides past with its flippers in
      const dx = r.x - e.x;
      const dy = r.y - e.y;
      const d = Math.hypot(dx, dy) || 1;
      // gets there in about the three seconds it takes to rise
      return { dx: dx / d, dy: dy / d, boost: boostFor(e, k, clamp(d / R.cell / 2.5, 1.2, 14)), turnMul: 4 };
    },
    direction: 20,
    spread: 0.35,
    trail: { chars: "°o.", color: [150, 200, 220], life: 1.6, at: [[-7, 0]] },
    variants: [
      { shell: [104, 118, 64], plate: [138, 148, 82], seam: [56, 64, 38], skin: [130, 148, 110], spot: [88, 102, 74] }, // green
      { shell: [150, 98, 46], plate: [192, 138, 68], seam: [72, 44, 24], skin: [152, 142, 114], spot: [98, 88, 66] }, // hawksbill
      { shell: [146, 84, 56], plate: [178, 112, 72], seam: [76, 40, 28], skin: [174, 142, 112], spot: [122, 94, 72] }, // loggerhead
    ],
    prep(e, sway, t, dt) {
      e.tuck = Math.max(0, (e.tuck || 0) - dt / 2.8);
      const tk = smoothstep(0, 0.3, e.tuck);
      // both front flippers sweep from forward to back together; tucked flat when gliding
      e.fa = lerp(1.25 + 0.75 * Math.sin(e.phase), 2.75, tk);
      e.ra = lerp(2.3 + 0.25 * Math.sin(e.phase + Math.PI), 2.9, tk);
      e.phaseMod = 1 - tk;
      e.speedMod = lerp(0.5 + 0.7 * Math.max(0, Math.cos(e.phase)), 0.6 + 1.4 * e.tuck, tk);
      e.bob = 0.35 * Math.sin(e.phase * 0.5 + e.seed);
      e.fc = Math.cos(e.fa);
      e.fs = Math.sin(e.fa);
      e.rc = Math.cos(e.ra);
      e.rs = Math.sin(e.ra);
    },
    wobble(e, t) {
      return 0.25 * Math.sin(t * 0.21 + e.seed * 2);
    },
    sample(u, v, e) {
      const P = e.pal;
      const av = Math.abs(v);
      // head and neck, nodding a little
      const hv = v - e.bob;
      if (ell(u, hv, 7.0, 0, 1.9, 1.45) < 1) {
        if (u > 7.4 && u < 8.3 && Math.abs(Math.abs(hv) - 0.85) < 0.38) return hit(INK);
        return hit(P.skin, 1, 0.15);
      }
      if (u > 4.4 && u < 6 && Math.abs(hv) < 1.1) return hit(P.skin, 1, 0, 0.9);
      // shell: rows of plates with dark seams, offset like bricks
      const d = sq(u / 5.8) + sq(v / 4.7);
      if (d < 1) {
        if (d > 0.84) return hit(P.seam, 1, 0.1, 1.25);
        const x = u * 0.5 + (av < 1.7 ? 0 : 0.5);
        const fx = x - Math.round(x);
        if (Math.abs(fx) < 0.11 || Math.abs(av - 1.7) < 0.22) return hit(P.seam);
        return hit(vnoise(u * 0.8, v * 0.8, e.seed) > 0.6 ? P.plate : P.shell, 1, 0.2, 1.05 - Math.abs(fx) * 0.3);
      }
      return flipper(u, av, 2.6, 3.6, e.fc, e.fs, 6.4, 1.25, P, e) || flipper(u, av, -4.0, 2.8, e.rc, e.rs, 2.8, 0.85, P, e);
    },
  },
  {
    id: "hummingbirds",
    label: "Hummingbird",
    swatch: [150, 100, 250],
    radius: 9,
    scale: 1.3,
    count: 7,
    speed: 10,
    turn: 6,
    turnResp: 18,
    phaseRate: 60,
    mode: "wander",
    hoverShy: true,
    scene: "garden",
    hint: "Click to make a hummingbird dive",
    tapHelp: "A hummingbird climbs above the spot and swoops down through it in a big U. They shy away from the pointer.",
    onTap(x, y, A) {
      let best = null;
      let bestD = Infinity;
      for (const e of livingOf(A)) {
        if (e.dive) continue;
        const d = Math.hypot(e.x - x, e.y - y);
        if (d < bestD) {
          bestD = d;
          best = e;
        }
      }
      addRipple(x, y, { dur: 0.6, maxR: 2, chars: "·", color: [200, 180, 255], alpha: 0.6 });
      if (!best) return;
      const s = R.cell * settings.size;
      // a U as wide as it is deep; shallower near the top of the page
      const H = clamp(y - 3 * R.cell, 6 * R.cell, 22 * s);
      best.dive = { state: "climb", c0: simTime, x, y, W: 30 * s, H, side: best.x < x ? -1 : 1, sparkled: false };
    },
    behave(e, t) {
      const D = e.dive;
      if (!D) return null;
      if (D.state === "climb") {
        const dx = D.x + (D.side * D.W) / 2 - e.x;
        const dy = D.y - D.H - e.y;
        const d = Math.hypot(dx, dy) || 1;
        if (d > 1.5 * R.cell && t - D.c0 < 6) {
          e.darting = true;
          e.speedMod = clamp(d / (5 * R.cell), 0.8, 4);
          e.turnMod = 1.5;
          return { dx: dx / d, dy: dy / d, boost: 1, turnMul: 3 };
        }
        Object.assign(D, { state: "dive", t0: t, fx: e.x, fy: e.y });
      }
      // fastest at the bottom, like a pendulum
      const tau = clamp((t - D.t0) / 1.5, 0, 1);
      const s = 0.5 - 0.5 * Math.cos(Math.PI * tau);
      let px = D.x + D.side * (0.5 - s) * D.W;
      let py = D.y - D.H * (1 - Math.sin(Math.PI * s));
      // ease in from wherever the climb ended
      const join = smoothstep(0, 0.2, tau);
      px = lerp(D.fx, px, join);
      py = lerp(D.fy, py, join);
      const vx = px - e.x;
      const vy = py - e.y;
      if (vx * vx + vy * vy > 0.01) e.heading = Math.atan2(vy, vx);
      e.x = px;
      e.y = py;
      e.angVel = 0;
      e.darting = true;
      if (!D.sparkled && s > 0.5) {
        D.sparkled = true;
        addRipple(D.x, D.y, { dur: 0.8, maxR: 3.5, chars: "·'*", color: [230, 200, 255] });
      }
      if (tau >= 1) {
        e.dive = null;
        e.darting = false;
        e.stateEnd = t + 0.8; // hovers a moment before going on
      }
      return "placed";
    },
    retarget: [0.8, 2],
    direction: 0,
    spread: 1,
    trail: { chars: "·'", color: [190, 170, 250], life: 0.7, at: [[-5, 0]], when: (e) => e.darting },
    variants: [
      { back: [48, 186, 120], throat: [226, 40, 84], belly: [206, 214, 206], wing: [172, 192, 204] }, // ruby-throated
      { back: [132, 88, 238], throat: [72, 200, 240], belly: [196, 186, 226], wing: [182, 172, 222] }, // violet
      { back: [224, 122, 54], throat: [252, 82, 52], belly: [238, 212, 182], wing: [204, 184, 162] }, // rufous
    ],
    prep(e, sway, t) {
      hoverDart(e, t, [0.8, 2.4], [0.18, 0.4], 4);
      e.hop = e.darting ? 0 : 0.04 * Math.sin(t * 5 + e.seed); // a gentle bob while hovering
    },
    frame(e) {
      e.line = slash(e.ang);
    },
    sample(u, v, e) {
      const P = e.pal;
      const av = Math.abs(v);
      if (u > 3.7 && u < 7.6 && av < 0.5) return glyph(e.line, HB_BEAK, 1);
      if (ell(u, v, 2.7, 0, 1.2, 1.05) < 1) return u > 2.9 || av > 0.6 ? hit(P.throat, 1, 0.4) : hit(P.back, 1, 0.3);
      if (ell(u, v, -0.2, 0, 2.6, 1.15) < 1) return hit(av > 0.75 ? P.belly : P.back, 1, 0.5);
      if (u < -2.5 && u > -4.9 && av < 0.5 + (-2.5 - u) * 0.38) return u < -4.3 ? hit(P.belly, 0.9) : hit(HB_TAIL);
      // wings beat too fast to see: a blur of glyphs fanned out either side
      const wu = u - 0.6;
      const wv = av - 0.6;
      const r = Math.hypot(wu, wv);
      if (r > 0.8 && r < 5.6 && Math.abs(Math.atan2(wu, wv)) < 0.75) return glyph("~-=~", P.wing, 0.55 - r * 0.05);
      return false;
    },
  },
];

const ANIMAL_BY_ID = Object.fromEntries(ANIMALS.map((a) => [a.id, a]));

/* =========================================================================
   Settings
   ========================================================================= */

const STORAGE_KEY = "asciiNewtab.v1";

function defaultTune() {
  return Object.fromEntries(ANIMALS.map((a) => [a.id, { direction: a.direction, spread: a.spread }]));
}

// does this locale write times as 13:40 rather than 1:40 PM?
function localeUses24h() {
  try {
    const cycle = new Intl.DateTimeFormat(undefined, { hour: "numeric" }).resolvedOptions().hourCycle;
    return cycle === "h23" || cycle === "h24";
  } catch {
    return false;
  }
}

const DEFAULTS = {
  animal: "butterflies",
  name: "",
  clock24: localeUses24h(),
  shortcuts: true,
  sites: "top", // "top": most visited, "mine": the list below
  mySites: [], // [{ url, title }]
  theme: "auto", // "auto" follows the system appearance
  fps: 60, // 0 = as fast as the display refreshes
  batterySaver: true,
  idle: 3, // minutes without input before the animation pauses; 0 = never
  still: false, // animation paused by hand (P key)
  scenery: true,
  timeOfDay: true,
  density: 1,
  speed: 1,
  size: 1,
  depth: 0.6,
  sway: 0.5,
  cell: 9,
  trails: true,
  bokeh: true,
  random: false,
  reach: 220,
  tune: defaultTune(),
};

let settings = structuredClone(DEFAULTS);

const hasChromeStorage = typeof chrome !== "undefined" && chrome.storage && chrome.storage.sync;

async function loadSettings() {
  let saved = null;
  try {
    if (hasChromeStorage) {
      const res = await chrome.storage.sync.get(STORAGE_KEY);
      // a copy is kept locally when sync refuses to save (quota, sync off)
      saved = res[STORAGE_KEY] || (await chrome.storage.local.get(STORAGE_KEY))[STORAGE_KEY] || null;
    } else {
      saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
    }
  } catch {
    saved = null;
  }
  settings = sanitizeSettings(saved);
}

// Stored settings can come from older versions, another device or a corrupted
// sync entry, so every field is type-checked and clamped before use.
function sanitizeSettings(raw) {
  const s = structuredClone(DEFAULTS);
  if (!raw || typeof raw !== "object") return s;
  const ranges = Object.fromEntries(CONTROLS.filter((c) => c.type === "range").map((c) => [c.key, c]));
  const choices = Object.fromEntries(CONTROLS.filter((c) => c.type === "choice").map((c) => [c.key, c.options.map((o) => o.value)]));
  const num = (v, c, fallback) => (typeof v === "number" && Number.isFinite(v) ? clamp(v, c.min, c.max) : fallback);

  for (const key of Object.keys(DEFAULTS)) {
    if (key === "tune" || !(key in raw)) continue;
    const v = raw[key];
    const def = DEFAULTS[key];
    if (choices[key]) s[key] = choices[key].includes(v) ? v : def;
    else if (typeof def === "boolean") s[key] = typeof v === "boolean" ? v : def;
    else if (typeof def === "number") s[key] = ranges[key] ? num(v, ranges[key], def) : typeof v === "number" && Number.isFinite(v) ? v : def;
    else if (typeof def === "string") s[key] = typeof v === "string" ? v : def;
  }
  s.name = s.name.slice(0, 40);
  if (!ANIMAL_BY_ID[s.animal]) s.animal = DEFAULTS.animal;

  if (Array.isArray(raw.mySites)) {
    for (const site of raw.mySites) {
      if (s.mySites.length >= MAX_SITES) break;
      if (!site || typeof site !== "object" || typeof site.url !== "string") continue;
      const url = siteUrl(site.url);
      if (!url) continue;
      s.mySites.push({ url, title: typeof site.title === "string" ? site.title.trim().slice(0, 40) : "" });
    }
  }

  const tune = raw.tune && typeof raw.tune === "object" ? raw.tune : {};
  for (const A of ANIMALS) {
    const t = tune[A.id] && typeof tune[A.id] === "object" ? tune[A.id] : {};
    s.tune[A.id] = {
      direction: num(t.direction, ranges.direction, A.direction),
      spread: num(t.spread, ranges.spread, A.spread),
    };
  }
  return s;
}

let saveTimer = 0;
function saveSettings() {
  writeBootCache();
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    try {
      if (hasChromeStorage) {
        const copy = structuredClone(settings);
        chrome.storage.sync.set({ [STORAGE_KEY]: copy }).catch(() => chrome.storage.local.set({ [STORAGE_KEY]: copy }));
      }
      else localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
    } catch {
      /* storage is best effort */
    }
  }, 250);
}

/* =========================================================================
   Theme
   Dark: animals glow on a near-black ground. Light: the same animals in
   their natural colours on paper, a touch deeper so pale ones still read,
   with a soft shadow down and to the right. Thin glyph strokes use darker
   ink on paper so they stay legible.
   ========================================================================= */

const $ = (id) => document.getElementById(id);

const THEME_KEY = "asciiNewtab.theme";
const darkQuery = window.matchMedia("(prefers-color-scheme: dark)");
// theme-init.js has already set data-theme from the last-used theme
let light = document.documentElement.dataset.theme === "light";

const BG_DARK = [13, 16, 22];
const BG_LIGHT = [234, 237, 243];
const theme = (dark, lightC) => (light ? lightC : dark);

// keeps the hue, adds a little saturation and scales the lightness by k
const lit = [0, 0, 0];
function natural(r, g, b, k) {
  const m = (r + g + b) / 3;
  lit[0] = clamp((m + (r - m) * 1.12) * k, 0, 255) | 0;
  lit[1] = clamp((m + (g - m) * 1.12) * k, 0, 255) | 0;
  lit[2] = clamp((m + (b - m) * 1.12) * k, 0, 255) | 0;
  return lit;
}

// Glyph fill styles, cached: colours are rounded to steps of 8 and alpha to
// 1/16, so a frame reuses a few dozen strings instead of building thousands.
const styleCache = new Map();
function ink(r, g, b, a) {
  if (light) {
    natural(r, g, b, 0.62);
    r = lit[0];
    g = lit[1];
    b = lit[2];
  } else {
    r = clamp(r, 0, 255) | 0;
    g = clamp(g, 0, 255) | 0;
    b = clamp(b, 0, 255) | 0;
  }
  const aq = clamp(Math.round(a * 16), 0, 16);
  const key = ((r >> 3) << 15) | ((g >> 3) << 10) | ((b >> 3) << 5) | aq;
  let s = styleCache.get(key);
  if (s === undefined) {
    s = `rgba(${(r >> 3) << 3},${(g >> 3) << 3},${(b >> 3) << 3},${aq / 16})`;
    styleCache.set(key, s);
  }
  return s;
}

function resolveTheme(pref) {
  if (pref === "light" || pref === "dark") return pref;
  return darkQuery.matches ? "dark" : "light";
}

function setThemeAttr(t) {
  light = t === "light";
  document.documentElement.dataset.theme = t;
}

function applyTheme() {
  const wasLight = light;
  setThemeAttr(resolveTheme(settings.theme));
  try {
    localStorage.setItem(THEME_KEY, settings.theme);
  } catch {
    /* best effort */
  }
  if (light !== wasLight && R.W) {
    buildScene(false);
    drawOverlay();
    redraw();
  }
}

/* =========================================================================
   Renderer
   ========================================================================= */

const world = $("world");
const bokehCanvas = $("bokeh");
const ctx = world.getContext("2d", { alpha: false });
const bctx = bokehCanvas.getContext("2d");

const pack = (r, g, b) => (255 << 24) | ((clamp(b, 0, 255) | 0) << 16) | ((clamp(g, 0, 255) | 0) << 8) | (clamp(r, 0, 255) | 0);

// an opaque canvas starts out black: paint the background until the first frame
function clearWorld() {
  ctx.fillStyle = `rgb(${theme(BG_DARK, BG_LIGHT)})`;
  ctx.fillRect(0, 0, world.width, world.height);
}
clearWorld();

const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

const R = {
  dpr: 1,
  W: 0,
  H: 0,
  cell: 9,
  cols: 0,
  rows: 0,
  line: 1,
  lo: document.createElement("canvas"),
  loCtx: null,
  img: null,
  buf: null,
  blo: document.createElement("canvas"),
  bloCtx: null,
  bimg: null,
  bbuf: null,
  overlay: document.createElement("canvas"),
  occ: null, // per cell: draw order of the animal covering it, or -1
  shadow: null, // per cell: how strongly it casts a shadow (light theme)
  zone: null, // per cell: 1, or less behind the clock and search box
  zoneRect: null,
  tLife: null,
  tChar: null,
  tCol: null,
  font: "",
  // scene
  sceneBuf: null,
  scenePrev: null,
  sceneMix: 1,
  sceneGlyphs: [],
  over: [], // cells drawn above the animals (lily pads over the koi)
  particles: [],
  clouds: [],
};
R.loCtx = R.lo.getContext("2d");
R.bloCtx = R.blo.getContext("2d");

function resize() {
  const oldW = R.W;
  const oldH = R.H;
  R.dpr = window.devicePixelRatio || 1;
  R.W = Math.round(window.innerWidth * R.dpr);
  R.H = Math.round(window.innerHeight * R.dpr);
  R.cell = Math.max(4, Math.round(settings.cell * R.dpr));
  R.line = Math.max(1, Math.round(R.dpr));
  R.cols = Math.ceil(R.W / R.cell) + 1;
  R.rows = Math.ceil(R.H / R.cell) + 1;

  // Spread the animals over the new area. A tab can open at zero size
  // (prerendered or minimised); without this they would all start bunched
  // in one corner, and a window that grows would leave the new part empty.
  if ((oldW !== R.W || oldH !== R.H) && R.W && R.H) {
    for (const e of entities.concat(bokehs)) {
      if (!oldW || !oldH) {
        e.x = rand(0, R.W);
        e.y = rand(0, R.H);
      } else {
        e.x *= R.W / oldW;
        e.y *= R.H / oldH;
      }
    }
  }

  for (const c of [world, bokehCanvas]) {
    c.width = R.W;
    c.height = R.H;
  }
  clearWorld();

  R.lo.width = R.blo.width = R.cols;
  R.lo.height = R.blo.height = R.rows;
  R.img = R.loCtx.createImageData(R.cols, R.rows);
  R.buf = new Uint32Array(R.img.data.buffer);
  R.bimg = R.bloCtx.createImageData(R.cols, R.rows);
  R.bbuf = new Uint32Array(R.bimg.data.buffer);

  const n = R.cols * R.rows;
  R.occ = new Int16Array(n);
  R.shadow = new Float32Array(n);
  R.zone = new Float32Array(n);
  R.tLife = new Float32Array(n);
  R.tChar = new Uint8Array(n);
  R.tCol = new Uint8Array(n * 3);
  R.sceneBuf = new Uint32Array(n);
  R.scenePrev = new Uint32Array(n);
  R.sceneMix = 1;

  R.font = `600 ${Math.round(R.cell * 1.02)}px "Geist Mono", ui-monospace, monospace`;
  updateZone(false);
  buildScene(false);
  drawOverlay();
}

// Cells behind the clock, greeting and search box draw their animals fainter,
// so the text stays readable whatever swims past.
const ZONE_MIN = 0.5;
function updateZone(redrawOverlay = true) {
  const z = R.zone;
  if (!z) return;
  z.fill(1);
  R.zoneRect = null;
  const a = document.querySelector(".masthead")?.getBoundingClientRect();
  const b = $("composer")?.getBoundingClientRect();
  if (!a || !b || !b.width) return;
  const x0 = Math.min(a.left, b.left);
  const x1 = Math.max(a.right, b.right);
  const k = R.dpr / R.cell;
  const cx = ((x0 + x1) / 2) * k;
  const cy = ((a.top + b.bottom) / 2) * k;
  const rx = ((x1 - x0) / 2 + 60) * k;
  const ry = ((b.bottom - a.top) / 2 + 40) * k;
  R.zoneRect = { cx, cy, rx, ry };
  const i0 = Math.max(0, Math.floor(cx - rx * 1.3));
  const i1 = Math.min(R.cols - 1, Math.ceil(cx + rx * 1.3));
  const j0 = Math.max(0, Math.floor(cy - ry * 1.3));
  const j1 = Math.min(R.rows - 1, Math.ceil(cy + ry * 1.3));
  for (let j = j0; j <= j1; j++) {
    for (let i = i0; i <= i1; i++) {
      const d = sq((i + 0.5 - cx) / rx) + sq((j + 0.5 - cy) / ry);
      z[j * R.cols + i] = lerp(ZONE_MIN, 1, smoothstep(0.45, 1.6, d));
    }
  }
  if (redrawOverlay) drawOverlay();
}

function inZone(i, j, pad = 1.15) {
  const z = R.zoneRect;
  return z && sq((i - z.cx) / z.rx) + sq((j - z.cy) / z.ry) < pad;
}

function drawOverlay() {
  const o = R.overlay;
  o.width = R.W;
  o.height = R.H;
  const g = o.getContext("2d");
  g.clearRect(0, 0, R.W, R.H);
  // the gaps between cells: darker than the ground at night, lighter on paper
  g.fillStyle = light ? "rgba(250,251,253,0.8)" : "rgba(5,6,9,0.94)";
  for (let i = 0; i <= R.cols; i++) g.fillRect(i * R.cell, 0, R.line, R.H);
  for (let j = 0; j <= R.rows; j++) g.fillRect(0, j * R.cell, R.W, R.line);
  const rg = g.createRadialGradient(R.W / 2, R.H * 0.45, Math.min(R.W, R.H) * 0.2, R.W / 2, R.H * 0.5, Math.hypot(R.W, R.H) * 0.62);
  rg.addColorStop(0, "rgba(0,0,0,0)");
  rg.addColorStop(1, light ? "rgba(40,50,70,0.12)" : "rgba(0,0,0,0.55)");
  g.fillStyle = rg;
  g.fillRect(0, 0, R.W, R.H);
  // a soft scrim behind the text
  const z = R.zoneRect;
  if (z) {
    const rx = z.rx * R.cell;
    g.save();
    g.translate(z.cx * R.cell, z.cy * R.cell);
    g.scale(1, z.ry / z.rx);
    const sg = g.createRadialGradient(0, 0, 0, 0, 0, rx);
    const c = light ? "240,242,247" : "8,10,14";
    sg.addColorStop(0, `rgba(${c},${light ? 0.42 : 0.4})`);
    sg.addColorStop(0.6, `rgba(${c},${light ? 0.24 : 0.22})`);
    sg.addColorStop(1, `rgba(${c},0)`);
    g.fillStyle = sg;
    g.fillRect(-rx, -rx, rx * 2, rx * 2);
    g.restore();
  }
}

// draws a still frame when the loop isn't running (paused, or after a resize)
function redraw() {
  if (rafId || !R.W || !R.H) return;
  settle();
  render(0);
}

// Fades and cross-fades only advance while the loop runs. With it stopped,
// jump straight to where they would end up, so a change made while paused
// (another animal, the scenery, the density) shows at once.
function settle() {
  entities = entities.filter((e) => !e.leaving);
  bokehs = bokehs.filter((e) => !e.leaving);
  for (const e of entities.concat(bokehs)) {
    e.fade = 1;
    // a newcomer has not been through step() yet: give it a pose to draw
    if (!e.posed) {
      e.A.prep(e, settings.sway, simTime, 0);
      e.posed = true;
    }
  }
  R.sceneMix = 1;
}

/* =========================================================================
   Scenes
   Each animal has a backdrop. It is rebuilt only when the window, theme,
   animal or time of day changes: solid parts go into R.sceneBuf, which is
   copied under every frame; a few glyphs and drifting particles are drawn
   on top of it, behind the animals.
   ========================================================================= */

// a seeded random stream, so a scene looks the same each time it is rebuilt
let sSeed = 1;
function srand(a = 0, b = 1) {
  sSeed = (sSeed * 16807) % 2147483647;
  return a + ((sSeed - 1) / 2147483646) * (b - a);
}
const spick = (arr) => arr[(srand() * arr.length) | 0];

function sBlend(i, j, c, a) {
  if (i < 0 || j < 0 || i >= R.cols || j >= R.rows || a <= 0) return;
  const idx = j * R.cols + i;
  const p = R.sceneBuf[idx];
  R.sceneBuf[idx] = pack(lerp(p & 255, c[0], a), lerp((p >>> 8) & 255, c[1], a), lerp((p >>> 16) & 255, c[2], a));
}

// a scene glyph; `move` is "sway" (reeds lean back and forth), "wave"
// (seagrass) or "twinkle" (stars)
function sGlyph(i, j, ch, c, a, move = null) {
  if (i < 0 || j < 0 || i >= R.cols || j >= R.rows) return;
  R.sceneGlyphs.push({ i, j, ch, c, a, move, ph: srand(0, TAU) });
}

function sDisc(ci, cj, r, c, a, soft = 0.3) {
  for (let j = Math.floor(cj - r); j <= Math.ceil(cj + r); j++) {
    for (let i = Math.floor(ci - r); i <= Math.ceil(ci + r); i++) {
      const d = Math.hypot(i + 0.5 - ci, j + 0.5 - cj) / r;
      if (d < 1) sBlend(i, j, c, a * (1 - smoothstep(1 - soft, 1, d)));
    }
  }
}

// scale for decor so it keeps roughly the same size whatever the cell size
const decorScale = () => clamp(9 / settings.cell, 0.6, 1.4);

const DECOR = {
  grass(maxH, col, tip, a) {
    for (let i = 0; i < R.cols; i++) {
      const h = Math.round(vnoise(i * 0.18, 3, 5) * maxH * 1.4 * srand(0.6, 1));
      for (let d = 0; d < h; d++) sBlend(i, R.rows - 1 - d, col, a * (1 - d / (h + 1)));
      if (h > 0 && srand() < 0.5) sGlyph(i, R.rows - 1 - h, srand() < 0.5 ? "'" : ",", tip, Math.min(1, a + 0.25));
    }
  },
  flowers(n) {
    const cols = [[230, 110, 160], [240, 210, 80], [232, 234, 242], [176, 124, 244]];
    for (let q = 0; q < n; q++) {
      const i = Math.floor(srand(0, R.cols));
      const j = Math.floor(srand(R.rows * 0.45, R.rows - 2));
      if (inZone(i, j)) continue;
      sBlend(i, j, spick(cols), theme(0.4, 0.55));
      sBlend(i, j + 1, theme([50, 110, 60], [110, 170, 110]), 0.3);
    }
  },
  blossoms(n) {
    const cols = [[226, 52, 88], [246, 120, 170], [250, 150, 50], [168, 96, 236], [240, 80, 60]];
    const s = decorScale();
    for (let q = 0; q < n; q++) {
      const side = srand() < 0.5;
      const i = Math.floor(side ? srand(0, R.cols) : srand() < 0.5 ? srand(0, R.cols * 0.18) : srand(R.cols * 0.82, R.cols));
      const j = Math.floor(side ? srand(R.rows * 0.66, R.rows - 3) : srand(R.rows * 0.3, R.rows - 3));
      if (inZone(i, j, 1.4)) continue;
      // stem down to the ground, a leaf or two, then the flower head
      const stem = theme([46, 100, 58], [100, 160, 100]);
      for (let y = j + 1; y < R.rows; y++) sBlend(i, y, stem, 0.35);
      sBlend(i + 1, Math.floor(lerp(j, R.rows, 0.5)), stem, 0.4);
      sBlend(i - 1, Math.floor(lerp(j, R.rows, 0.7)), stem, 0.4);
      const c = spick(cols);
      const r = 1.6 * s;
      sDisc(i + 0.5, j + 0.5, r, c, theme(0.5, 0.65), 0.2);
      sBlend(i, j, [250, 214, 90], 0.75);
    }
  },
  pads(n, above) {
    const s = decorScale();
    const pad = theme([30, 72, 44], [132, 182, 120]);
    const vein = theme([22, 54, 34], [108, 160, 100]);
    const rim = theme([44, 92, 56], [156, 200, 140]);
    for (let q = 0; q < n * 3 && n > 0; q++) {
      const ci = srand(0, R.cols);
      const cj = srand(0, R.rows);
      const r = srand(2.4, 4.4) * s;
      if (inZone(ci, cj, 1.6)) continue;
      n--;
      const notch = srand(0, TAU);
      const lotus = srand() < 0.35;
      for (let j = Math.floor(cj - r); j <= Math.ceil(cj + r); j++) {
        for (let i = Math.floor(ci - r); i <= Math.ceil(ci + r); i++) {
          if (i < 0 || j < 0 || i >= R.cols || j >= R.rows) continue;
          const dx = i + 0.5 - ci;
          const dy = j + 0.5 - cj;
          const d = Math.hypot(dx, dy) / r;
          if (d >= 1) continue;
          const ang = Math.atan2(dy, dx);
          if (d > 0.15 && Math.abs(angleDiff(ang, notch)) < 0.3) continue; // the notch
          let c = d > 0.78 ? rim : pad;
          if (d > 0.2 && Math.abs(angleDiff(ang * 4.5, 0)) < 0.25) c = vein;
          if (lotus && d < 0.35) c = d < 0.15 ? [250, 220, 120] : [240, 150, 190];
          if (above) R.over.push(j * R.cols + i, pack(c[0], c[1], c[2]));
          else sBlend(i, j, c, 0.9);
        }
      }
    }
  },
  reeds(n, x0, x1, hMin, hMax) {
    const stem = theme([70, 110, 70], [90, 130, 84]);
    const head = theme([96, 62, 40], [128, 86, 56]);
    for (let q = 0; q < n; q++) {
      const i = Math.floor(srand(x0, x1) * R.cols);
      const h = Math.floor(srand(hMin, hMax) * R.rows);
      for (let d = 1; d <= h; d++) sGlyph(i, R.rows - d, "|", stem, 0.55, d > h - 4 ? "sway" : null);
      if (srand() < 0.6) for (let d = 0; d < 3; d++) sBlend(i, R.rows - h + 1 + d, head, 0.85);
    }
  },
  waterline(f) {
    const top = Math.floor(R.rows * f);
    const water = theme([14, 38, 50], [192, 218, 228]);
    for (let j = top; j < R.rows; j++) for (let i = 0; i < R.cols; i++) sBlend(i, j, water, 0.55);
    for (let i = 0; i < R.cols; i++) if (srand() < 0.4) sGlyph(i, top, "~", [150, 200, 220], 0.35);
  },
  mountains() {
    const far = theme([20, 25, 40], [208, 216, 232]);
    const near = theme([15, 18, 28], [190, 200, 218]);
    for (let i = 0; i < R.cols; i++) {
      const h1 = R.rows * (0.16 + 0.1 * vnoise(i * 0.035, 0, 9) + 0.03 * vnoise(i * 0.15, 0, 4));
      const h2 = R.rows * (0.08 + 0.07 * vnoise(i * 0.05 + 30, 0, 3) + 0.02 * vnoise(i * 0.2, 1, 4));
      for (let j = R.rows - Math.floor(h1); j < R.rows; j++) sBlend(i, j, far, 0.75);
      for (let j = R.rows - Math.floor(h2); j < R.rows; j++) sBlend(i, j, near, 0.85);
    }
  },
  treeline() {
    const c = theme([5, 8, 9], [160, 172, 168]);
    for (let i = 0; i < R.cols; i++) {
      const hill = 0.06 + 0.05 * vnoise(i * 0.04, 0, 8);
      const crown = 0.08 * Math.max(0, Math.sin(i * 0.22 + vnoise(i * 0.1, 0, 2) * 4)) * vnoise(i * 0.07, 2, 6);
      const h = Math.floor(R.rows * (hill + crown));
      for (let j = R.rows - h; j < R.rows; j++) sBlend(i, j, c, theme(0.92, 0.5));
    }
  },
  speckle(amount) {
    for (let j = 0; j < R.rows; j++) {
      for (let i = 0; i < R.cols; i++) {
        const h = hash2(i, j, 17);
        if (h < amount) sBlend(i, j, theme([40, 34, 28], [210, 196, 170]), 0.5);
        else if (h > 1 - amount) sBlend(i, j, theme([34, 30, 26], [250, 244, 230]), 0.6);
        // faint ripple marks left by the tide
        if (Math.sin(j * 0.9 + vnoise(i * 0.06, j * 0.06, 3) * 7) > 0.94) sBlend(i, j, theme([8, 6, 5], [214, 200, 176]), 0.35);
      }
    }
  },
  pebbles(n, small) {
    const cols = theme(
      [[40, 38, 36], [48, 42, 34], [34, 38, 42], [52, 48, 44]],
      [[196, 190, 180], [206, 196, 178], [184, 190, 196], [214, 208, 196]],
    );
    const s = decorScale();
    for (let q = 0; q < n; q++) {
      const i = srand(0, R.cols);
      const j = srand(0, R.rows);
      if (!small && inZone(i, j, 1.3)) continue;
      sDisc(i, j, srand(0.6, small ? 1.6 : 1.4) * s, spick(cols), small ? srand(0.25, 0.5) : 0.7, 0.4);
    }
  },
  shells(n) {
    for (let q = 0; q < n; q++) {
      const i = Math.floor(srand(0, R.cols));
      const j = Math.floor(srand(0, R.rows));
      if (inZone(i, j, 1.3)) continue;
      sGlyph(i, j, spick(["@", "o", "°", "%"]), [228, 206, 184], 0.45);
    }
  },
  caustics(a) {
    for (let j = 0; j < R.rows; j++) {
      for (let i = 0; i < R.cols; i++) {
        const v = Math.abs(vnoise(i * 0.09, j * 0.09, 21) - vnoise(i * 0.05 + 7, j * 0.05, 22));
        if (v < 0.035) sBlend(i, j, theme([60, 120, 130], [250, 255, 255]), a);
      }
    }
  },
  rays(a) {
    for (let j = 0; j < R.rows; j++) {
      const fade = 1 - j / R.rows;
      for (let i = 0; i < R.cols; i++) {
        const s = Math.sin((i + j * 0.55) * 0.1 + vnoise(i * 0.02, 0, 5) * 3);
        if (s > 0.6) sBlend(i, j, theme([90, 150, 190], [255, 255, 255]), a * fade * (s - 0.6) * 2.5);
      }
    }
  },
  corals(n) {
    const cols = [[232, 110, 120], [240, 150, 80], [170, 110, 220], [236, 196, 90]];
    for (let q = 0; q < n; q++) {
      const ci = srand(0, R.cols);
      const cj = R.rows - srand(1, R.rows * 0.12);
      const c = spick(cols);
      for (let b = 0; b < 4; b++) sDisc(ci + srand(-2.5, 2.5), cj - srand(0, 3), srand(1, 2.4) * decorScale(), c, theme(0.32, 0.45), 0.4);
    }
  },
  seagrass(n) {
    const c = theme([80, 150, 110], [70, 130, 96]);
    for (let q = 0; q < n; q++) {
      const i = Math.floor(srand(0, R.cols));
      const h = Math.floor(srand(3, 8));
      for (let d = 1; d <= h; d++) sGlyph(i, R.rows - d, ")", c, 0.5, "wave");
    }
  },
  stars(n) {
    for (let q = 0; q < n; q++) {
      const i = Math.floor(srand(0, R.cols));
      const j = Math.floor(srand(0, R.rows * 0.55));
      if (inZone(i, j, 1.2)) continue;
      const big = srand() < 0.08;
      sGlyph(i, j, big ? "+" : srand() < 0.5 ? "." : "·", [214, 224, 255], big ? 0.8 : srand(0.35, 0.7), "twinkle");
    }
  },
};

// Grounds go from `top` to `bottom`; `tex` adds a little cell-to-cell grain.
// `water` scenes take the time of day more gently.
const SCENES = {
  meadow: {
    ground: { dark: [[12, 16, 26], [14, 22, 20]], light: [[234, 240, 248], [224, 236, 220]] },
    tex: 3,
    sky: true,
    particles: { pollen: 14 },
    decor(D) {
      D.flowers(70);
      D.grass(5, theme([34, 80, 46], [110, 170, 106]), [120, 200, 110], 0.4);
    },
  },
  pond: {
    ground: { dark: [[9, 21, 28], [8, 16, 22]], light: [[214, 232, 236], [202, 224, 230]] },
    tex: 4,
    water: true,
    particles: { glint: 10 },
    decor(D) {
      D.caustics(0.12);
      D.pads(7, true);
    },
  },
  deep: {
    ground: { dark: [[12, 28, 48], [4, 7, 14]], light: [[210, 230, 244], [178, 202, 226]] },
    tex: 2,
    water: true,
    particles: { snow: 34, bubble: 9 },
    decor(D) {
      D.rays(0.07);
    },
  },
  reeds: {
    ground: { dark: [[11, 16, 24], [10, 20, 24]], light: [[234, 240, 246], [212, 230, 232]] },
    tex: 3,
    sky: true,
    particles: { glint: 8 },
    decor(D) {
      D.waterline(0.74);
      D.reeds(16, 0, 1, 0.12, 0.3);
    },
  },
  lilies: {
    ground: { dark: [[10, 20, 18], [9, 17, 16]], light: [[214, 230, 220], [204, 224, 214]] },
    tex: 4,
    water: true,
    particles: { glint: 8 },
    decor(D) {
      D.caustics(0.08);
      D.pads(9, false);
      D.reeds(8, 0, 0.1, 0.15, 0.45);
      D.reeds(8, 0.9, 1, 0.15, 0.45);
    },
  },
  sky: {
    ground: { dark: [[13, 19, 34], [20, 23, 33]], light: [[204, 222, 244], [236, 239, 246]] },
    tex: 1,
    sky: true,
    clouds: 6,
    decor(D) {
      D.mountains();
    },
  },
  sand: {
    ground: { dark: [[25, 21, 17], [21, 18, 15]], light: [[240, 231, 212], [232, 221, 199]] },
    tex: 4,
    particles: { grain: 5 },
    decor(D) {
      D.speckle(0.05);
      D.pebbles(26, false);
      D.shells(12);
    },
  },
  dusk: {
    ground: { dark: [[8, 10, 20], [10, 15, 13]], light: [[222, 224, 236], [212, 222, 210]] },
    tex: 2,
    sky: true,
    decor(D) {
      D.treeline();
      D.grass(3, theme([6, 12, 10], [150, 170, 150]), [60, 90, 60], 0.6);
    },
  },
  stream: {
    ground: { dark: [[10, 22, 26], [9, 19, 22]], light: [[216, 232, 234], [206, 224, 226]] },
    tex: 3,
    water: true,
    particles: { glint: 14 },
    decor(D) {
      D.pebbles(160, true);
      D.caustics(0.1);
    },
  },
  reef: {
    ground: { dark: [[8, 28, 42], [6, 14, 24]], light: [[206, 230, 240], [186, 212, 228]] },
    tex: 3,
    water: true,
    particles: { bubble: 8, plankton: 16 },
    decor(D) {
      D.rays(0.06);
      D.corals(9);
      D.seagrass(20);
    },
  },
  garden: {
    ground: { dark: [[12, 16, 22], [14, 20, 18]], light: [[238, 240, 246], [226, 236, 224]] },
    tex: 3,
    sky: true,
    particles: { pollen: 10 },
    decor(D) {
      D.blossoms(12);
      D.grass(3, theme([30, 70, 40], [116, 172, 110]), [110, 190, 100], 0.35);
    },
  },
};

const PLAIN = { ground: { dark: [BG_DARK, BG_DARK], light: [BG_LIGHT, BG_LIGHT] }, tex: 0 };

function currentScene() {
  return settings.scenery ? SCENES[ANIMAL_BY_ID[current].scene] || PLAIN : PLAIN;
}

/* ---------- time of day ---------- */

// 0..1 weights from the local clock: dawn 5-8, dusk 17-20, night 20-5,
// each blending into the next over half an hour
function updateMood(date = new Date()) {
  const h = date.getHours() + date.getMinutes() / 60;
  const win = (a, b) => smoothstep(a - 0.25, a + 0.25, h) * (1 - smoothstep(b - 0.25, b + 0.25, h));
  const on = settings.timeOfDay;
  const night = h >= 12 ? smoothstep(19.75, 20.25, h) : 1 - smoothstep(4.75, 5.25, h);
  const next = { night: on ? night : 0, dawn: on ? win(5, 8) : 0, dusk: on ? win(17, 20) : 0 };
  const changed = Math.abs(next.night - mood.night) + Math.abs(next.dawn - mood.dawn) + Math.abs(next.dusk - mood.dusk) > 0.02;
  Object.assign(mood, next);
  return changed;
}

// mood colours: [top, bottom, strength] for each theme
const TINTS = {
  dawn: { dark: [[64, 38, 48], [40, 26, 30], 0.35], light: [[255, 206, 186], [255, 228, 208], 0.32] },
  dusk: { dark: [[56, 30, 72], [72, 40, 22], 0.38], light: [[214, 188, 234], [255, 204, 166], 0.34] },
};

function tintScene(S) {
  const buf = R.sceneBuf;
  const k = S.water ? 0.5 : 1;
  const night = mood.night * k;
  const tints = [];
  for (const name of ["dawn", "dusk"]) if (mood[name] > 0.01) tints.push([TINTS[name][light ? "light" : "dark"], mood[name] * k]);
  if (night < 0.01 && !tints.length) return;
  for (let j = 0; j < R.rows; j++) {
    const y = j / R.rows;
    for (let i = 0; i < R.cols; i++) {
      const idx = j * R.cols + i;
      const p = buf[idx];
      let r = p & 255;
      let g = (p >>> 8) & 255;
      let b = (p >>> 16) & 255;
      for (const [[top, bottom, s], w] of tints) {
        const a = s * w * (S.sky ? 1 - y * 0.5 : 1);
        r = lerp(r, lerp(top[0], bottom[0], y), a);
        g = lerp(g, lerp(top[1], bottom[1], y), a);
        b = lerp(b, lerp(top[2], bottom[2], y), a);
      }
      if (night > 0) {
        // night: dimmer and bluer
        if (light) {
          r = lerp(r, 178, 0.3 * night);
          g = lerp(g, 188, 0.3 * night);
          b = lerp(b, 214, 0.3 * night);
        } else {
          r = lerp(r, r * 0.7, night);
          g = lerp(g, g * 0.74 + 2, night);
          b = lerp(b, b * 0.82 + 8, night);
        }
      }
      buf[idx] = pack(r, g, b);
    }
  }
}

// rebuilds the backdrop; `fade` cross-fades from the previous one
function buildScene(fade) {
  if (!R.sceneBuf || !R.cols) return;
  if (fade) {
    R.scenePrev.set(R.sceneBuf);
    R.sceneMix = 0;
  }
  const S = currentScene();
  const [top, bottom] = S.ground[light ? "light" : "dark"];
  const tex = S.tex || 0;
  for (let j = 0; j < R.rows; j++) {
    const y = j / Math.max(1, R.rows - 1);
    const r0 = lerp(top[0], bottom[0], y);
    const g0 = lerp(top[1], bottom[1], y);
    const b0 = lerp(top[2], bottom[2], y);
    for (let i = 0; i < R.cols; i++) {
      const n = tex ? (vnoise(i * 0.08, j * 0.08, 31) - 0.5) * tex * 2 + (hash2(i, j, 5) - 0.5) * tex : 0;
      R.sceneBuf[j * R.cols + i] = pack(r0 + n, g0 + n, b0 + n);
    }
  }
  R.sceneGlyphs = [];
  R.over = [];
  sSeed = 1 + ANIMALS.findIndex((a) => a.id === current) * 7919;
  if (S.decor) S.decor(DECOR);
  if (S.sky && !light && mood.night > 0.2) DECOR.stars(Math.round(70 * mood.night));
  tintScene(S);
  R.clouds = [];
  for (let q = 0; q < (S.clouds || 0); q++) R.clouds.push(makeCloud(true));
  if (fade) R.particles = [];
}

/* ---------- drifting particles and clouds ---------- */

const PARTICLES = {
  pollen(p) {
    const glow = mood.night > 0.5;
    p.x = rand(0, R.cols);
    p.y = rand(R.rows * 0.25, R.rows);
    p.vx = rand(0.2, 0.7);
    p.vy = rand(-0.35, 0.1);
    p.life = rand(6, 12);
    p.ch = pick(".·");
    p.c = glow ? [196, 255, 150] : [236, 222, 150];
    p.a = glow ? 0.75 : 0.4;
  },
  glint(p) {
    p.x = rand(0, R.cols);
    p.y = rand(0, R.rows);
    p.vx = p.vy = 0;
    p.life = rand(0.8, 2);
    p.ch = pick("~-");
    p.c = [210, 235, 255];
    p.a = 0.42;
  },
  bubble(p) {
    p.x = rand(0, R.cols);
    p.y = R.rows + rand(0, 3);
    p.vx = 0;
    p.vy = -rand(1.2, 2.8);
    p.life = (R.rows + 6) / -p.vy;
    p.ch = pick("o°.");
    p.c = [170, 212, 240];
    p.a = 0.45;
    p.wob = rand(0, TAU);
  },
  snow(p) {
    p.x = rand(0, R.cols);
    p.y = rand(-2, R.rows * 0.8);
    p.vx = rand(-0.1, 0.1);
    p.vy = rand(0.15, 0.4);
    p.life = rand(10, 20);
    p.ch = ".";
    p.c = [196, 208, 232];
    p.a = 0.32;
  },
  plankton(p) {
    p.x = rand(0, R.cols);
    p.y = rand(0, R.rows);
    p.vx = rand(-0.25, 0.25);
    p.vy = rand(-0.15, 0.15);
    p.life = rand(8, 16);
    p.ch = "·";
    p.c = [200, 232, 214];
    p.a = 0.35;
  },
  grain(p) {
    p.x = -1;
    p.y = rand(0, R.rows);
    p.vx = rand(4, 8);
    p.vy = rand(-0.2, 0.2);
    p.life = (R.cols + 2) / p.vx;
    p.ch = ".";
    p.c = [226, 206, 164];
    p.a = 0.35;
  },
};

function makeCloud(anywhere) {
  const s = decorScale();
  const w = Math.round(rand(14, 30) * s);
  const h = Math.round(rand(4, 8) * s);
  const mask = new Float32Array(w * h);
  const seed = (Math.random() * 1e6) | 0;
  for (let j = 0; j < h; j++) {
    for (let i = 0; i < w; i++) {
      const d = sq((i - w / 2) / (w / 2)) + sq((j - h * 0.6) / (h * 0.6));
      const n = vnoise(i * 0.25, j * 0.35, seed);
      mask[j * w + i] = clamp((1 - d) * 1.6 + (n - 0.5) * 1.2, 0, 1);
    }
  }
  const dir = ((settings.tune.cranes.direction - 90) * Math.PI) / 180;
  const speed = rand(0.25, 0.5);
  return {
    x: anywhere ? rand(-w, R.cols) : Math.cos(dir) > 0 ? R.cols : -w,
    y: rand(-h * 0.5, R.rows * 0.7),
    w,
    h,
    mask,
    // drift against the flight direction, so the flock seems to fly past them
    vx: -Math.cos(dir) * speed,
    vy: -Math.sin(dir) * speed * 0.3,
  };
}

function stepScene(dt) {
  const S = currentScene();
  const want = S.particles && !savingPower() ? S.particles : null;
  // top up each kind of particle; new ones start part-way through their life
  if (want) {
    for (const kind in want) {
      let have = 0;
      for (const p of R.particles) if (p.kind === kind) have++;
      for (; have < want[kind]; have++) {
        const p = { kind, age: 0 };
        PARTICLES[kind](p);
        if (R.particles.length < 120) R.particles.push(p);
        if (Math.random() < 0.5) {
          p.age = rand(0, p.life * 0.7);
          p.x += p.vx * p.age;
          p.y += p.vy * p.age;
        }
      }
    }
  }
  for (const p of R.particles) {
    p.age += dt;
    p.x += p.vx * dt + (p.wob !== undefined ? Math.sin(p.age * 2.5 + p.wob) * 0.4 * dt : 0);
    p.y += p.vy * dt;
  }
  R.particles = R.particles.filter((p) => p.age < p.life && want && want[p.kind]);
  for (const c of R.clouds) {
    c.x += c.vx * dt;
    c.y += c.vy * dt;
  }
  if (S.clouds) R.clouds = R.clouds.map((c) => (c.x < -c.w - 2 || c.x > R.cols + 2 || c.y < -c.h - 2 || c.y > R.rows ? makeCloud(false) : c));
}

function drawClouds(buf) {
  if (!R.clouds.length) return;
  const c = theme([150, 166, 198], [255, 255, 255]);
  const strength = theme(0.09, 0.55) * (1 - mood.night * 0.5) * R.sceneMix;
  for (const cl of R.clouds) {
    const x0 = Math.round(cl.x);
    const y0 = Math.round(cl.y);
    for (let j = 0; j < cl.h; j++) {
      const y = y0 + j;
      if (y < 0 || y >= R.rows) continue;
      for (let i = 0; i < cl.w; i++) {
        const x = x0 + i;
        if (x < 0 || x >= R.cols) continue;
        const a = cl.mask[j * cl.w + i] * strength;
        if (a <= 0.004) continue;
        const idx = y * R.cols + x;
        const p = buf[idx];
        buf[idx] = pack(lerp(p & 255, c[0], a), lerp((p >>> 8) & 255, c[1], a), lerp((p >>> 16) & 255, c[2], a));
      }
    }
  }
}

let lastStyle = "";
function setStyle(s) {
  if (s !== lastStyle) {
    ctx.fillStyle = s;
    lastStyle = s;
  }
}

function drawSceneGlyphs(half, t) {
  const occ = R.occ;
  const cols = R.cols;
  const mixA = R.sceneMix;
  const still = savingPower() || reducedMotion.matches;
  for (const g of R.sceneGlyphs) {
    if (occ[g.j * cols + g.i] >= 0) continue;
    let ch = g.ch;
    let a = g.a * mixA;
    if (g.move === "sway") ch = still ? "|" : slash(-Math.PI / 2 + Math.sin(t * 0.9 + g.i * 0.35) * 0.55);
    else if (g.move === "wave") ch = Math.sin(t * 1.3 - g.j * 0.6 + g.i) > 0 ? ")" : "(";
    else if (g.move === "twinkle" && !still) a *= 0.55 + 0.45 * Math.sin(t * 1.7 + g.ph);
    setStyle(ink(g.c[0], g.c[1], g.c[2], a));
    ctx.fillText(ch, g.i * R.cell + half, g.j * R.cell + half);
  }
  for (const p of R.particles) {
    const i = Math.floor(p.x);
    const j = Math.floor(p.y);
    if (i < 0 || j < 0 || i >= cols || j >= R.rows || occ[j * cols + i] >= 0) continue;
    const u = p.age / p.life;
    const a = p.a * Math.min(1, u * 6, (1 - u) * 6) * mixA;
    if (a <= 0.02) continue;
    setStyle(ink(p.c[0], p.c[1], p.c[2], a));
    ctx.fillText(p.ch, i * R.cell + half, j * R.cell + half);
  }
}

/* ---------- entities ---------- */

let entities = [];
let bokehs = [];
let seedCounter = 1;
let simTime = 0;
let current = DEFAULTS.animal; // the animal shown in this tab (can differ from the saved pick in random mode)
// `clear`: the pointer rests on the scene itself, not on a button or a panel
const pointer = { x: -1e9, y: -1e9, active: false, clear: false };
const foods = []; // koi pellets: { x, y, vx, vy, age, life, tint }
const ripples = []; // tap feedback: { x, y, age, dur, maxR, chars, color, alpha, sparse }
const props = []; // what a click leaves behind: flowers (butterflies), flies (frogs)

function livingOf(A) {
  return entities.filter((e) => e.A === A && !e.bokeh && !e.leaving);
}

// the boost that makes an animal cover `cells` per second, whatever its depth and size
function boostFor(e, k, cells) {
  const base = e.A.speed * e.speedMul * Math.max(0.1, settings.speed) * (0.55 + 0.45 * e.z) * k * 0.6;
  return cells / base;
}

function removeProp(p) {
  const i = props.indexOf(p);
  if (i >= 0) props.splice(i, 1);
  if (p.seat) p.seat.perch = null;
  if (p.frog) {
    p.frog.hunt = null;
    p.frog.tongue = 0;
  }
}

const FLOWER_COLS = [
  [236, 84, 120],
  [250, 196, 64],
  [176, 118, 250],
  [246, 246, 240],
  [255, 136, 64],
];
function addFlower(x, y) {
  const flowers = props.filter((p) => p.type === "flower");
  if (flowers.length >= 9) removeProp(flowers[0]);
  const f = { type: "flower", x, y, age: 0, life: rand(18, 24), col: pick(FLOWER_COLS), turn: rand(0, TAU), side: Math.random() < 0.5 ? -1 : 1, seat: null };
  props.push(f);
  return f;
}

function scaleFor(e) {
  const far = 1 - settings.depth * 0.62;
  // e.lift: a turtle swimming up towards you
  return settings.size * (e.A.scale || 1) * lerp(far, 1.12, e.z) * (e.bokeh ? 1.7 : 1) * (1 + 0.75 * (e.lift || 0));
}

function makeEntity(A, opts = {}) {
  const tune = settings.tune[A.id];
  const dirRad = ((tune.direction - 90) * Math.PI) / 180;
  const zr = A.zRange || [0, 1];
  const e = {
    A,
    x: opts.x ?? rand(0, R.W),
    y: opts.y ?? rand(0, R.H),
    z: opts.z ?? lerp(zr[0], zr[1], Math.pow(Math.random(), 0.85)),
    seed: (seedCounter++ * 2654435761) >>> 16,
    pal: pick(A.variants),
    phase: rand(0, TAU),
    rateMul: rand(0.85, 1.15),
    speedMul: A.mode === "school" ? rand(0.92, 1.08) : rand(0.75, 1.25),
    baseOff: rand(-1, 1),
    heading: 0,
    target: 0,
    angVel: 0,
    retargetAt: 0,
    fade: opts.fade ?? 0,
    leaving: false,
    bokeh: !!opts.bokeh,
    speedMod: 1,
    phaseMod: 1,
    turnMod: 1,
    boost: 1,
    hop: 0,
    lastTrail: -1,
    trailFlip: 0,
    k: 1,
    ang: 0,
  };
  e.heading = e.target = dirRad + (A.mode === "flow" ? e.baseOff * Math.PI * tune.spread * 0.35 : rand(-1, 1) * Math.PI * tune.spread);
  if (A.sideways) e.body = e.heading + Math.PI / 2;
  return e;
}

function desiredCount(A) {
  const area = (window.innerWidth * window.innerHeight) / (1440 * 900);
  // bigger cells or a bigger size make every animal larger on screen: show fewer
  const room = clamp(sq(9 / settings.cell) / settings.size, 0.45, 1.6);
  return Math.max(1, Math.round(A.count * settings.density * clamp(area, 0.35, 2.2) * room));
}

function syncPopulation(initial = false) {
  const A = ANIMAL_BY_ID[current];
  const live = entities.filter((e) => !e.leaving && e.A === A);
  const want = desiredCount(A);
  // newcomers fade in at slightly different moments rather than all at once
  const arrive = () => (initial ? 1 : -rand(0, 0.8));
  if (live.length < want) {
    for (let i = live.length; i < want; i++) entities.push(makeEntity(A, { fade: arrive() }));
  } else if (live.length > want) {
    live.slice(want).forEach((e) => (e.leaving = true));
  }
  const bWant = settings.bokeh && !reducedMotion.matches && !savingPower() ? 2 : 0;
  bokehs = bokehs.filter((b) => b.A === A || b.fade > 0);
  bokehs.forEach((b) => {
    if (b.A !== A) b.leaving = true;
  });
  const liveB = bokehs.filter((b) => !b.leaving);
  for (let i = liveB.length; i < bWant; i++) bokehs.push(makeEntity(A, { bokeh: true, z: 1, fade: arrive() }));
  liveB.slice(bWant).forEach((b) => (b.leaving = true));
  setBokehBlur();
}

// the foreground blur scales with the cell size, so blurred animals look soft, not blocky
function setBokehBlur() {
  bokehCanvas.style.filter = `blur(${Math.round(settings.cell * 1.6)}px)`;
}

function showAnimal(id) {
  if (!ANIMAL_BY_ID[id] || id === current) return false;
  current = id;
  entities.forEach((e) => (e.leaving = true));
  bokehs.forEach((b) => (b.leaving = true));
  foods.length = 0;
  props.length = 0;
  flock.v = null;
  school.ball = null;
  ripples.length = 0;
  // trails only fade while the loop runs: don't leave the last animal's behind
  if (!rafId && R.tLife) R.tLife.fill(0);
  syncPopulation();
  buildScene(true);
  redraw();
  return true;
}

let keepOffered = false;
function switchAnimal(id) {
  if (!showAnimal(id)) return;
  settings.animal = id;
  rememberShown(id);
  saveSettings();
  announce(`${ANIMAL_BY_ID[id].label} selected`);
  // a new animal: say what a click does (or why nothing moves)
  if (settings.still) showHint(PAUSED_HINT);
  else showHint();
  // Random mode would bring another animal on the next tab: offer, once, to
  // stay with this one instead of letting the pick quietly not stick.
  // While that offer is still up, another pick renames it to match.
  if (settings.random && (!keepOffered || toastTag === "keep")) {
    keepOffered = true;
    showToast(
      "Random animal is on",
      `Keep ${ANIMAL_BY_ID[id].label}`,
      () => {
        settings.random = false;
        settings.animal = current;
        saveSettings();
        syncTweaks();
        announce(`Random animal off. New tabs will show ${ANIMAL_BY_ID[current].label}.`);
      },
      { tag: "keep" },
    );
  }
}

/* ---------- taps: feeding and startling ---------- */

function tapReach() {
  return settings.reach * R.dpr;
}

function addRipple(x, y, opts = {}) {
  ripples.push({
    x,
    y,
    age: 0,
    dur: opts.dur ?? 0.9,
    maxR: opts.maxR ?? 6,
    chars: opts.chars ?? "·",
    color: opts.color ?? [200, 210, 230],
    alpha: opts.alpha ?? 1,
    sparse: opts.sparse ?? 1, // draw every nth point of a big ring
  });
  if (ripples.length > 24) ripples.shift();
}

const PAUSED_HINT = "Animation paused · press P to resume";

// each animal has its own answer to a click (see onTap in ANIMALS)
function tap(x, y) {
  if (settings.still) {
    // nothing can react while frozen: say why, rather than ignore the click
    showHint(PAUSED_HINT);
    return;
  }
  const A = ANIMAL_BY_ID[current];
  hideHint();
  A.onTap(x, y, A);
}

// Space or Enter does what a click does: at the pointer if it rests on the
// scene, otherwise at a random spot clear of the text and the edges.
function tapFromKeyboard() {
  let x = pointer.x;
  let y = pointer.y;
  if (!pointer.active || !pointer.clear || inZone(x / R.cell, y / R.cell, 1)) {
    for (let tries = 0; tries < 16; tries++) {
      x = rand(0.12, 0.88) * R.W;
      y = rand(0.2, 0.86) * R.H;
      if (!inZone(x / R.cell, y / R.cell, 1.3)) break;
    }
  }
  dismissWelcome();
  tap(x, y);
}

/* ---------- simulation ---------- */

// boids: swim with the neighbours (alignment), towards them (cohesion) and
// along a slowly meandering shared course; the crowding pass keeps them apart
function schoolHeading(e, A, dirRad, tune, t, k) {
  const course = dirRad + (vnoise(t * 0.07, 0.5, 11) - 0.5) * TAU * tune.spread;
  let ax = Math.cos(course) * 0.8;
  let ay = Math.sin(course) * 0.8;
  if (e.bokeh) return Math.atan2(ay, ax);
  const lim = 14 * k * R.cell;
  let n = 0;
  let cx = 0;
  let cy = 0;
  let hx = 0;
  let hy = 0;
  for (const o of entities) {
    if (o === e || o.A !== A || o.leaving) continue;
    const ox = o.x - e.x;
    const oy = o.y - e.y;
    if (ox * ox + oy * oy > lim * lim) continue;
    n++;
    cx += ox;
    cy += oy;
    hx += Math.cos(o.heading);
    hy += Math.sin(o.heading);
  }
  if (n) {
    ax += (hx / n) * 1.1 + (cx / n / lim) * 1.6;
    ay += (hy / n) * 1.1 + (cy / n / lim) * 1.6;
  }
  return Math.atan2(ay, ax);
}

function step(dt) {
  const motion = reducedMotion.matches ? 0.3 : 1;
  const sp = settings.speed * motion;
  simTime += dt * motion;
  const t = simTime;
  const all = entities.concat(bokehs);
  const reachPx = tapReach();

  R.sceneMix = Math.min(1, R.sceneMix + dt / 0.9);
  stepScene(dt * motion);

  // pellets drift apart a little, then sit and slowly dissolve
  for (const f of foods) {
    f.age += dt;
    f.x += f.vx * dt;
    f.y += f.vy * dt;
    f.vx *= Math.pow(0.12, dt);
    f.vy *= Math.pow(0.12, dt);
  }
  for (let i = foods.length - 1; i >= 0; i--) if (foods[i].age > foods[i].life || foods[i].eaten) foods.splice(i, 1);

  stepProps(dt);

  for (const r of ripples) r.age += dt;
  for (let i = ripples.length - 1; i >= 0; i--) if (ripples[i].age > ripples[i].dur) ripples.splice(i, 1);

  for (const e of all) {
    const A = e.A;
    const tune = settings.tune[A.id];
    const dirRad = ((tune.direction - 90) * Math.PI) / 180;

    e.fade = e.leaving ? Math.max(0, e.fade - dt / 0.6) : Math.min(1, e.fade + dt / 0.9);

    e.speedMod = 1;
    e.phaseMod = 1;
    e.turnMod = 1;
    A.prep(e, settings.sway, t, dt);
    e.posed = true;
    // walkers and swimmers move their legs and tails exactly in step with
    // their speed, so they never slide or tread on the spot
    const gait = A.gaitLock ? sp : 0.55 + 0.45 * sp;
    // at most a radian a frame, so fast motion never strobes
    e.phase += Math.min(1, dt * A.phaseRate * e.rateMul * e.phaseMod * gait);

    const k = scaleFor(e);
    const reach = A.radius * k * R.cell;

    // where does it want to go?
    if (A.mode === "flow") {
      e.target = dirRad + e.baseOff * Math.PI * tune.spread * 0.35 + (A.wobble ? A.wobble(e, t) * (0.4 + settings.sway * 1.2) : 0);
    } else if (A.mode === "school") {
      e.target = schoolHeading(e, A, dirRad, tune, t, k);
    } else if (t >= e.retargetAt) {
      e.target = dirRad + rand(-1, 1) * Math.PI * tune.spread;
      e.retargetAt = t + rand(A.retarget[0], A.retarget[1]);
    }

    let dx = Math.cos(e.target);
    let dy = Math.sin(e.target);
    let boost = 1;
    let turnMul = 1;
    let crowd = 1.6;

    // something a click gave it to do takes over the steering
    const act = A.behave && !e.bokeh && !e.leaving ? A.behave(e, t, dt, k) : null;
    if (act === "placed") {
      e.boost = 1; // it set its own position this frame
      continue;
    }
    if (act) {
      dx = act.dx;
      dy = act.dy;
      boost = act.boost ?? 1;
      turnMul = act.turnMul ?? 1;
      crowd = act.crowd ?? 0;
    }

    // koi: find the nearest pellet in range and go for it
    if (A.feeds && foods.length && !e.bokeh && !e.leaving) {
      const hx = e.x + Math.cos(e.heading) * 6.5 * k * R.cell;
      const hy = e.y + Math.sin(e.heading) * 6.5 * k * R.cell;
      // close koi rush in; koi further out notice more slowly and drift over
      const sense = reachPx * 2.6;
      let best = null;
      let bestD = sense;
      for (const f of foods) {
        if (f.eaten) continue;
        const d = Math.hypot(f.x - hx, f.y - hy);
        if (d < bestD) {
          bestD = d;
          best = f;
        }
      }
      if (best) {
        const close = clamp(1 - bestD / reachPx, 0, 1);
        const far = bestD > reachPx;
        const fx = (best.x - hx) / (bestD || 1);
        const fy = (best.y - hy) / (bestD || 1);
        const pull = far ? 2.2 : 3 + 5 * close;
        dx += fx * pull;
        dy += fy * pull;
        boost = far ? 3.2 : 3.6 + 3.0 * close;
        turnMul = far ? 2.2 : 2.6 + 3.5 * close;
        crowd = far ? 0.8 : 0.35;
        if (bestD < 3.5 * k * R.cell) boost *= 0.45;
        if (bestD < (1.3 * k + 0.8) * R.cell && best.age > 0.4 && t >= (e.nextBite || 0)) {
          best.eaten = true;
          e.nextBite = t + rand(0.5, 0.9);
          addRipple(best.x, best.y, { dur: 0.7, maxR: 2.5, chars: "°", color: [170, 200, 230] });
          e.retargetAt = t + rand(0.4, 1.4);
        }
      }
    }

    if (!e.bokeh && crowd > 0) {
      for (const o of entities) {
        if (o === e || o.leaving || Math.abs(o.z - e.z) > 0.35) continue;
        const ox = e.x - o.x;
        const oy = e.y - o.y;
        const d = Math.hypot(ox, oy);
        const lim = (reach + o.A.radius * scaleFor(o) * R.cell) * 0.75;
        if (d > 0 && d < lim) {
          const w = (1 - d / lim) * crowd;
          dx += (ox / d) * w;
          dy += (oy / d) * w;
        }
      }
    }

    if (A.hoverShy && !act && pointer.active && !e.bokeh) {
      const px = e.x - pointer.x;
      const py = e.y - pointer.y;
      const d = Math.hypot(px, py);
      const lim = reach + 70 * R.dpr;
      if (d > 0 && d < lim) {
        const w = (1 - d / lim) * 2.5;
        dx += (px / d) * w;
        dy += (py / d) * w;
        boost *= 1 + (1 - d / lim) * 0.9;
        turnMul *= 1.8;
      }
    }
    e.boost = boost;

    // steer with a smoothed turn rate rather than snapping at a fixed one
    const desired = Math.atan2(dy, dx);
    const maxW = A.turn * turnMul * e.turnMod;
    const wantW = clamp(angleDiff(desired, e.heading) * 3, -maxW, maxW);
    e.angVel += (wantW - e.angVel) * (1 - Math.exp(-(A.turnResp || 6) * dt));
    e.heading += e.angVel * dt;

    const parallax = e.bokeh ? 1 : 0.55 + 0.45 * e.z;
    const v = A.speed * e.speedMul * e.speedMod * sp * parallax * boost * R.cell * k * 0.6;
    e.x += Math.cos(e.heading) * v * dt;
    e.y += Math.sin(e.heading) * v * dt;

    // crabs walk either way without turning round: face whichever side is closer
    if (A.sideways) {
      const a1 = e.heading + Math.PI / 2;
      const a2 = e.heading - Math.PI / 2;
      const want = Math.abs(angleDiff(a1, e.body)) <= Math.abs(angleDiff(a2, e.body)) ? a1 : a2;
      e.body += angleDiff(want, e.body) * Math.min(1, dt * 5);
    }

    // wrap around, re-entering at a fresh spot along the far edge
    const m = reach + 4 * R.cell;
    if (e.x < -m) {
      e.x = R.W + m;
      e.y = rand(0, R.H);
    } else if (e.x > R.W + m) {
      e.x = -m;
      e.y = rand(0, R.H);
    }
    if (e.y < -m) {
      e.y = R.H + m;
      e.x = rand(0, R.W);
    } else if (e.y > R.H + m) {
      e.y = -m;
      e.x = rand(0, R.W);
    }
  }

  entities = entities.filter((e) => !(e.leaving && e.fade <= 0));
  bokehs = bokehs.filter((e) => !(e.leaving && e.fade <= 0));
}

function stepProps(dt) {
  for (const p of props) {
    p.age += dt;
    if (p.type !== "fly" || p.frozen || p.caught) continue;
    // a fly buzzes in loops around a slowly wandering spot
    p.ax += (vnoise(p.age * 0.3, 1, p.seed) - 0.5) * 6 * R.cell * dt;
    p.ay += (vnoise(p.age * 0.3, 2, p.seed) - 0.5) * 6 * R.cell * dt;
    p.x = p.ax + Math.sin(p.age * 6.1 + p.seed) * 1.8 * R.cell + Math.sin(p.age * 13.7) * 0.5 * R.cell;
    p.y = p.ay + Math.cos(p.age * 7.3 + p.seed * 2) * 1.2 * R.cell;
  }
  for (let i = props.length - 1; i >= 0; i--) {
    const p = props[i];
    if (p.age > p.life && !p.caught) removeProp(p);
  }
}

/* ---------- drawing ---------- */

const glyphs = [];

function bodyAngle(e) {
  return e.A.sideways ? e.body : e.heading + (e.A.facing || 0);
}

function rasterize(e, order, buf, transparentBg) {
  const A = e.A;
  const k = scaleFor(e) * (1 + (e.hop || 0));
  const cx = e.x / R.cell;
  const cy = e.y / R.cell;
  const rad = A.radius * k;
  const i0 = Math.max(0, Math.floor(cx - rad));
  const i1 = Math.min(R.cols - 1, Math.ceil(cx + rad));
  const j0 = Math.max(0, Math.floor(cy - rad));
  const j1 = Math.min(R.rows - 1, Math.ceil(cy + rad));
  if (i0 > i1 || j0 > j1 || e.fade <= 0) return;

  const ang = bodyAngle(e);
  e.ang = ang;
  e.k = k;
  if (A.frame) A.frame(e);
  const cs = Math.cos(ang) / k;
  const sn = Math.sin(ang) / k;
  // far animals sink into the background; on paper that reads as washed out
  // much sooner than on a dark ground, so they sink less there
  const bright = e.bokeh ? 1 : lerp(light ? 0.62 : 0.38, 1, Math.min(1, e.z + (e.lift || 0)));
  const gk = light ? 1 : bright; // glyph colours darken with depth only on a dark ground
  const fade = e.fade;
  const tick = (simTime * 5) | 0;
  const cols = R.cols;
  const occ = R.occ;
  const zone = R.zone;
  const shadow = R.shadow;

  for (let j = j0; j <= j1; j++) {
    const dy = j + 0.5 - cy;
    for (let i = i0; i <= i1; i++) {
      const dx = i + 0.5 - cx;
      const u = dx * cs + dy * sn;
      const v = -dx * sn + dy * cs;
      if (!A.sample(u, v, e)) continue;
      const idx = j * cols + i;
      const a = out.a * fade * (transparentBg ? 1 : zone[idx]);
      if (a <= 0.01) continue;

      if (out.ch) {
        if (transparentBg) continue;
        const set = out.ch;
        const ch = set.length > 1 ? set[(hash2(i, j, e.seed + tick) * set.length) | 0] : set;
        glyphs.push(i, j, order, out.r * gk, out.g * gk, out.b * gk, a * (0.45 + 0.55 * bright), ch);
        continue;
      }

      const jit = 0.86 + 0.28 * hash2(i, j, e.seed);
      let r = out.r * jit;
      let g = out.g * jit;
      let b = out.b * jit;
      if (light) {
        natural(r, g, b, 0.92);
        r = lit[0];
        g = lit[1];
        b = lit[2];
      }
      if (out.shine && hash2(i, j, e.seed ^ 77) < out.shine * 0.18) {
        r = lerp(r, 245, 0.65);
        g = lerp(g, 248, 0.65);
        b = lerp(b, 255, 0.65);
      }

      if (transparentBg) {
        const al = clamp(a * 255, 0, 255) | 0;
        buf[idx] = (al << 24) | (clamp(b, 0, 255) << 16) | (clamp(g, 0, 255) << 8) | clamp(r, 0, 255);
        continue;
      }

      const p = buf[idx];
      const t = a * bright;
      buf[idx] = pack(lerp(p & 255, r, t), lerp((p >>> 8) & 255, g, t), lerp((p >>> 16) & 255, b, t));
      if (a > 0.5) occ[idx] = order;
      if (light && t > shadow[idx]) shadow[idx] = t;
    }
  }
}

// light theme: every animal casts a soft shadow one cell down and to the right
function castShadows(buf) {
  const occ = R.occ;
  const shadow = R.shadow;
  const cols = R.cols;
  for (let j = 0; j < R.rows - 1; j++) {
    for (let i = 0; i < cols - 1; i++) {
      const s = shadow[j * cols + i];
      if (s <= 0) continue;
      const t = (j + 1) * cols + i + 1;
      if (occ[t] >= 0 || shadow[t] > 0.3) continue;
      const k = 1 - 0.16 * s;
      const p = buf[t];
      buf[t] = (255 << 24) | ((((p >>> 16) & 255) * k) << 16) | ((((p >>> 8) & 255) * k) << 8) | ((p & 255) * k);
    }
  }
}

function emitTrails(e, dt) {
  const A = e.A;
  const tr = A.trail;
  if (!settings.trails || !tr || e.bokeh || e.fade < 0.5) return;
  if (tr.when && !tr.when(e)) return;
  const k = scaleFor(e);
  const ang = bodyAngle(e);
  const c = Math.cos(ang);
  const s = Math.sin(ang);
  e.trailFlip = (e.trailFlip + 1) % tr.at.length;
  const [tu, tv] = tr.at[e.trailFlip];
  const wx = e.x / R.cell + (tu * c - tv * s) * k;
  const wy = e.y / R.cell + (tu * s + tv * c) * k;
  const i = Math.floor(wx);
  const j = Math.floor(wy);
  if (i < 0 || j < 0 || i >= R.cols || j >= R.rows) return;
  const idx = j * R.cols + i;
  if (idx === e.lastTrail) return;
  e.lastTrail = idx;
  if (Math.random() > 0.75) return;
  // each trail cell keeps its own character and fade, so switching animals
  // doesn't re-skin trails that are still fading out
  R.tLife[idx] = lerp(0.35, 0.9, e.z);
  R.tChar[idx] = tr.chars.charCodeAt((Math.random() * tr.chars.length) | 0) & 255;
  R.tCol[idx * 3] = tr.color[0];
  R.tCol[idx * 3 + 1] = tr.color[1];
  R.tCol[idx * 3 + 2] = tr.color[2];
}

function render(dt) {
  const buf = R.buf;
  // the scene, cross-fading from the previous one after a switch
  if (R.sceneMix < 1) {
    const a = R.sceneMix;
    const from = R.scenePrev;
    const to = R.sceneBuf;
    for (let i = 0; i < buf.length; i++) {
      const p = from[i];
      const q = to[i];
      buf[i] = pack(lerp(p & 255, q & 255, a), lerp((p >>> 8) & 255, (q >>> 8) & 255, a), lerp((p >>> 16) & 255, (q >>> 16) & 255, a));
    }
  } else {
    buf.set(R.sceneBuf);
  }
  drawClouds(buf);
  R.occ.fill(-1);
  if (light) R.shadow.fill(0);
  glyphs.length = 0;
  lastStyle = "";

  drawFlowers(buf);
  const sorted = entities.slice().sort((a, b) => a.z + (a.lift || 0) - b.z - (b.lift || 0));
  for (let n = 0; n < sorted.length; n++) {
    rasterize(sorted[n], n, buf, false);
    emitTrails(sorted[n], dt);
  }
  drawTongues(buf);
  drawFood(buf);
  drawOver(buf);
  if (light) castShadows(buf);

  R.loCtx.putImageData(R.img, 0, 0);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(R.lo, 0, 0, R.cols * R.cell, R.rows * R.cell);
  ctx.drawImage(R.overlay, 0, 0);

  ctx.font = R.font;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const half = R.cell / 2 + R.line / 2;

  drawSceneGlyphs(half, simTime);

  // trails fade out underneath the animals
  const life = R.tLife;
  const decay = dt / ANIMAL_BY_ID[current].trail.life;
  const occ = R.occ;
  for (let idx = 0; idx < life.length; idx++) {
    const l = life[idx];
    if (l <= 0) continue;
    const nl = l - decay;
    life[idx] = nl;
    if (nl <= 0.02 || occ[idx] >= 0) continue;
    const i = idx % R.cols;
    const j = (idx / R.cols) | 0;
    setStyle(ink(R.tCol[idx * 3], R.tCol[idx * 3 + 1], R.tCol[idx * 3 + 2], nl * 0.55));
    ctx.fillText(String.fromCharCode(R.tChar[idx]), i * R.cell + half, j * R.cell + half);
  }

  for (let g = 0; g < glyphs.length; g += 8) {
    const i = glyphs[g];
    const j = glyphs[g + 1];
    const order = glyphs[g + 2];
    if (occ[j * R.cols + i] > order) continue;
    setStyle(ink(glyphs[g + 3], glyphs[g + 4], glyphs[g + 5], glyphs[g + 6]));
    ctx.fillText(glyphs[g + 7], i * R.cell + half, j * R.cell + half);
  }

  drawFlies(half);
  drawRipples(half);

  // out-of-focus foreground animals
  bctx.clearRect(0, 0, R.W, R.H);
  if (bokehs.length) {
    R.bbuf.fill(0);
    for (const b of bokehs) rasterize(b, 0, R.bbuf, true);
    R.bloCtx.putImageData(R.bimg, 0, 0);
    bctx.imageSmoothingEnabled = false;
    bctx.drawImage(R.blo, 0, 0, R.cols * R.cell, R.rows * R.cell);
  }
}

// pellets float on the surface, so they sit above the koi
const FOOD = [204, 126, 58];
function drawFood(buf) {
  const occ = R.occ;
  for (const f of foods) {
    const i = Math.floor(f.x / R.cell);
    const j = Math.floor(f.y / R.cell);
    if (i < 0 || j < 0 || i >= R.cols || j >= R.rows) continue;
    const pop = clamp(f.age / 0.18, 0, 1);
    const a = pop * clamp((f.life - f.age) / 2.5, 0, 1);
    if (a <= 0.02) continue;
    const idx = j * R.cols + i;
    const p = buf[idx];
    buf[idx] = pack(lerp(p & 255, FOOD[0] * f.tint, a), lerp((p >>> 8) & 255, FOOD[1] * f.tint, a), lerp((p >>> 16) & 255, FOOD[2] * f.tint, a));
    occ[idx] = 32000;
    if (light) R.shadow[idx] = a;
  }
}

// blend a colour into one cell of the frame (natural colours on paper)
function paintCell(buf, idx, c, a) {
  let r = c[0];
  let g = c[1];
  let b = c[2];
  if (light) {
    natural(r, g, b, 0.92);
    r = lit[0];
    g = lit[1];
    b = lit[2];
  }
  const p = buf[idx];
  buf[idx] = pack(lerp(p & 255, r, a), lerp((p >>> 8) & 255, g, a), lerp((p >>> 16) & 255, b, a));
  if (light && a > R.shadow[idx]) R.shadow[idx] = a;
}

// butterflies' flowers: a stem grows, then the petals open; they wilt at the end
const FLOWER_STEM = [70, 132, 60];
const FLOWER_LEAF = [96, 164, 72];
const FLOWER_EYE = [236, 182, 56];
const FLOWER_EYE_DARK = [150, 92, 40];
function drawFlowers(buf) {
  const s = Math.max(0.7, settings.size);
  const occ = R.occ;
  for (const f of props) {
    if (f.type !== "flower") continue;
    const a = 1 - smoothstep(f.life - 3, f.life, f.age);
    if (a <= 0.02) continue;
    const head = 3.4 * s * smoothstep(0.25, 0.65, f.age) * (1 - 0.25 * (1 - a));
    const stem = 8 * s * smoothstep(0, 0.35, f.age);
    const cx = f.x / R.cell;
    const cy = f.y / R.cell;
    const i0 = Math.max(0, Math.floor(cx - head - 3 * s));
    const i1 = Math.min(R.cols - 1, Math.ceil(cx + head + 3 * s));
    const j0 = Math.max(0, Math.floor(cy - head - 1));
    const j1 = Math.min(R.rows - 1, Math.ceil(cy + stem + 1));
    const eye = f.col[1] > 180 && f.col[2] < 100 ? FLOWER_EYE_DARK : FLOWER_EYE;
    for (let j = j0; j <= j1; j++) {
      const dy = j + 0.5 - cy;
      for (let i = i0; i <= i1; i++) {
        const dx = i + 0.5 - cx;
        const d = Math.hypot(dx, dy);
        let c = null;
        let k = 1;
        if (head > 0.3 && d < head) {
          if (d < head * 0.36) c = eye;
          else {
            const petal = 0.62 + 0.38 * Math.abs(Math.cos((Math.atan2(dy, dx) + f.turn) * 2.5));
            if (d < head * petal) {
              c = f.col;
              k = 1.1 - 0.3 * (d / head);
            }
          }
        } else if (dy > 0 && dy < stem && Math.abs(dx) < 0.55) c = FLOWER_STEM;
        else if (stem > 3 && ell(dx, dy, f.side * 1.4, stem * 0.6, 1.5, 0.65) < 1) c = FLOWER_LEAF;
        if (!c) continue;
        const idx = j * R.cols + i;
        paintCell(buf, idx, k === 1 ? c : [c[0] * k, c[1] * k, c[2] * k], a);
        if (occ[idx] < 0) occ[idx] = 0;
      }
    }
  }
}

// a frog's tongue, from the mouth to the fly
const TONGUE = [230, 98, 120];
function drawTongues(buf) {
  for (const e of entities) {
    if (!(e.tongue > 0) || !e.hunt || e.hunt.state !== "tongue") continue;
    const k = scaleFor(e);
    const mx = (e.x + Math.cos(e.heading) * 5.2 * k * R.cell) / R.cell;
    const my = (e.y + Math.sin(e.heading) * 5.2 * k * R.cell) / R.cell;
    const tx = lerp(mx, e.hunt.tx / R.cell, e.tongue);
    const ty = lerp(my, e.hunt.ty / R.cell, e.tongue);
    const n = Math.ceil(Math.hypot(tx - mx, ty - my) * 2) + 1;
    for (let q = 0; q <= n + 2; q++) {
      // the last few points make a sticky blob at the tip
      const tip = q > n;
      const s = tip ? 1 : q / n;
      const i = Math.floor(lerp(mx, tx, s) + (tip ? (q === n + 1 ? 0.5 : -0.5) * Math.sin(e.heading) : 0));
      const j = Math.floor(lerp(my, ty, s) + (tip ? (q === n + 1 ? -0.5 : 0.5) * Math.cos(e.heading) : 0));
      if (i < 0 || j < 0 || i >= R.cols || j >= R.rows) continue;
      const idx = j * R.cols + i;
      paintCell(buf, idx, TONGUE, 1);
      R.occ[idx] = 32002;
    }
  }
}

// flies buzz as a small glyph above everything
const FLY = [214, 220, 200];
function drawFlies(half) {
  for (const p of props) {
    if (p.type !== "fly") continue;
    const a = clamp(p.age / 0.2, 0, 1) * clamp(p.life - p.age, 0, 1);
    if (a <= 0.02) continue;
    const i = Math.floor(p.x / R.cell);
    const j = Math.floor(p.y / R.cell);
    if (i < 0 || j < 0 || i >= R.cols || j >= R.rows) continue;
    setStyle(ink(FLY[0], FLY[1], FLY[2], a));
    ctx.fillText(p.caught ? "·" : (simTime * 20) & 1 ? "*" : "+", i * R.cell + half, j * R.cell + half);
  }
}

// scene cells that sit above the animals (lily pads over the koi)
function drawOver(buf) {
  const over = R.over;
  if (!over.length) return;
  const a = 0.94 * R.sceneMix;
  const occ = R.occ;
  for (let n = 0; n < over.length; n += 2) {
    const idx = over[n];
    const q = over[n + 1];
    const p = buf[idx];
    buf[idx] = pack(lerp(p & 255, q & 255, a), lerp((p >>> 8) & 255, (q >>> 8) & 255, a), lerp((p >>> 16) & 255, (q >>> 16) & 255, a));
    occ[idx] = 32001;
    if (light) R.shadow[idx] = 0.7;
  }
}

function drawRipples(half) {
  for (const rp of ripples) {
    const p = clamp(rp.age / rp.dur, 0, 1);
    const radius = 0.6 + rp.maxR * (1 - Math.pow(1 - p, 2.2));
    const alpha = Math.pow(1 - p, 1.2) * rp.alpha;
    if (alpha <= 0.02) continue;
    const ci = rp.x / R.cell;
    const cj = rp.y / R.cell;
    const n = Math.max(8, Math.ceil(TAU * radius * 1.15));
    setStyle(ink(rp.color[0], rp.color[1], rp.color[2], alpha));
    let lastKey = -1;
    for (let q = 0; q < n; q += rp.sparse) {
      const a = (q / n) * TAU;
      const i = Math.floor(ci + Math.cos(a) * radius);
      const j = Math.floor(cj + Math.sin(a) * radius);
      const key = i * 65536 + j;
      // neighbouring samples often land in the same cell
      if (key === lastKey || i < 0 || j < 0 || i >= R.cols || j >= R.rows) continue;
      lastKey = key;
      ctx.fillText(rp.chars[q % rp.chars.length], i * R.cell + half, j * R.cell + half);
    }
  }
}

// Large or high-DPI screens can make a full frame expensive. When the average
// frame cost gets close to the 60 fps budget, drop to ~30 fps; go back up
// once it is comfortably cheap again.
let last = 0;
let frameCost = 0;
let throttled = false;

/* ---------- power: frame-rate cap, battery saver, idle pause ---------- */

// Laptop screens often refresh at 120 Hz, which would draw a calm background
// twice as often as needed. The frame rate is capped (60 fps by default), drops
// to 30 fps on battery, and the loop stops entirely after a few idle minutes.
let onBattery = false;
let paused = false; // stopped after a stretch without input
let rafId = 0;
let lastActivity = performance.now();

function savingPower() {
  return settings.batterySaver && onBattery;
}

function fpsCap() {
  let cap = settings.fps || Infinity;
  if (throttled || savingPower()) cap = Math.min(cap, 30);
  return cap;
}

function watchBattery() {
  if (!navigator.getBattery) return;
  navigator
    .getBattery()
    .then((battery) => {
      const update = () => {
        const was = onBattery;
        onBattery = !battery.charging;
        if (was !== onBattery) syncPopulation(); // foreground blur is skipped on battery
        syncPowerNote();
      };
      update();
      battery.addEventListener("chargingchange", update);
    })
    .catch(() => {
      /* no battery info: treat as plugged in */
    });
}

function startLoop() {
  if (rafId || settings.still || paused) return;
  last = 0;
  rafId = requestAnimationFrame(frame);
}

function stopLoop() {
  cancelAnimationFrame(rafId);
  rafId = 0;
}

function pause() {
  if (paused) return;
  paused = true;
  stopLoop();
  showHint("Paused to save power · move or press any key", 0);
}

function wake() {
  lastActivity = performance.now();
  if (!paused) return;
  paused = false;
  hideHint();
  startLoop();
}

function frame(now) {
  rafId = requestAnimationFrame(frame);
  // a zero-sized window (still loading, minimised) has nothing to draw into
  if (!R.W || !R.H) return;
  if (settings.idle > 0 && now - lastActivity > settings.idle * 60000) {
    pause();
    return;
  }
  // 2 ms of slack so a 60 fps cap on a 60 Hz screen never skips a frame
  if (last && now - last < 1000 / fpsCap() - 2) return;
  const dt = last ? clamp((now - last) / 1000, 0, 0.05) : 0.016;
  last = now;
  const t0 = performance.now();
  step(dt);
  render(dt);
  frameCost = lerp(frameCost, performance.now() - t0, 0.05);
  if (!throttled && frameCost > 11) throttled = true;
  else if (throttled && frameCost < 6) throttled = false;
}

/* =========================================================================
   UI: greeting, clock, search, shortcuts
   ========================================================================= */

let shownGreeting = "";
let shownClock = "";

function updateClock() {
  const now = new Date();
  const h = now.getHours();
  const name = settings.name.trim();
  let greet;
  if (h < 5 || h >= 22) greet = name ? `Still up, ${name}?` : "Still up?";
  else {
    const part = h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
    greet = name ? `${part}, ${name}` : part;
  }
  // only touch the page when the text changes, so screen readers aren't
  // told about a "new" clock every second
  if (greet !== shownGreeting) {
    $("greeting").textContent = shownGreeting = greet;
  }
  const date = now.toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" });
  const time = now.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit", hour12: !settings.clock24 });
  const text = `${date} · ${time}`;
  if (text !== shownClock) {
    $("clock").textContent = shownClock = text;
    // once a minute: has the time of day moved on enough to retint the scene?
    if (updateMood(now) && R.W) {
      buildScene(false);
      redraw();
    }
  }
}

function looksLikeUrl(text) {
  if (/\s/.test(text)) return false;
  // "me@example.com" is someone's email, more likely a search than a site
  if (text.includes("@") && !text.includes("/")) return false;
  if (/^[a-z][a-z0-9+.-]*:\/\//i.test(text)) return true;
  if (/^(localhost|\d{1,3}(\.\d{1,3}){3})(:\d+)?(\/.*)?$/i.test(text)) return true;
  const m = /^[^\s/:]+\.([a-z]{2,})(:\d+)?(\/.*)?$/i.exec(text);
  if (!m) return false;
  // "node.js" or "config.json" alone is more likely a search than a site;
  // with a port, a path or "www." it is treated as an address again.
  if (m[2] || m[3] || /^www\./i.test(text)) return true;
  return !FILE_LIKE_TLDS.has(m[1].toLowerCase());
}

const FILE_LIKE_TLDS = new Set([
  "js", "mjs", "cjs", "ts", "tsx", "jsx", "json", "md", "txt", "py", "rb", "php", "java", "kt", "swift",
  "c", "h", "cpp", "hpp", "cs", "rs", "html", "htm", "css", "scss", "xml", "yml", "yaml", "toml", "ini",
  "cfg", "lock", "log", "csv", "sql", "sh", "bat", "exe", "dmg", "pdf", "doc", "docx", "xls", "xlsx",
  "ppt", "pptx", "png", "jpg", "jpeg", "gif", "svg", "webp", "mp3", "mp4", "mov", "wav", "zip", "tar", "gz",
]);

// "github.com" -> "https://github.com", "localhost:3000" -> "http://localhost:3000"
function withScheme(text) {
  if (/^[a-z][a-z0-9+.-]*:\/\//i.test(text)) return text;
  const local = /^(localhost|127\.|\d{1,3}(\.\d{1,3}){3})/i.test(text);
  return `${local ? "http" : "https"}://${text}`;
}

const MAX_SITES = 8;

// a web address typed for "My sites", or null if it isn't one
function siteUrl(text) {
  text = String(text).trim();
  if (!text || text.length > 500 || /\s/.test(text)) return null;
  let u;
  try {
    u = new URL(withScheme(text));
  } catch {
    return null;
  }
  if (u.protocol !== "http:" && u.protocol !== "https:") return null;
  // "me@example.com" parses as a login for example.com: almost always an email typed by mistake
  if (u.username || u.password) return null;
  // "github" alone is a typo, not a site; "localhost" and IPv6 hosts are fine
  if (!/[.:]/.test(u.hostname) && u.hostname !== "localhost") return null;
  return u.href;
}


// opens an address or runs a search, in this tab or a new one
function go(text, newTab) {
  const hasChrome = typeof chrome !== "undefined";
  if (looksLikeUrl(text)) {
    const url = withScheme(text);
    // browser pages (chrome://settings) can't be opened by a plain link from here
    if (/^(chrome|edge|brave|file):/i.test(url) && hasChrome && chrome.tabs) {
      if (newTab) chrome.tabs.create({ url });
      else chrome.tabs.update({ url });
    } else if (newTab) {
      window.open(url, "_blank", "noopener");
    } else {
      window.location.href = url;
    }
  } else if (hasChrome && chrome.search && chrome.search.query) {
    chrome.search.query({ text, disposition: newTab ? "NEW_TAB" : "CURRENT_TAB" });
  } else {
    const url = `https://www.google.com/search?q=${encodeURIComponent(text)}`;
    if (newTab) window.open(url, "_blank", "noopener");
    else window.location.href = url;
  }
}

const IS_MAC = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);

function setupComposer() {
  const form = $("composer");
  const input = $("query");
  const send = $("send");

  // "↵ Search · ⌘↵ new tab": what Enter will do, shown while there is text
  const keys = $("composerKeys");
  const kbd = (text) => Object.assign(document.createElement("kbd"), { textContent: text });
  const verb = document.createElement("span");
  const sep = Object.assign(document.createElement("span"), { className: "sep", textContent: "·" });
  keys.append(kbd("↵"), verb, sep, kbd(`${IS_MAC ? "⌘" : "Ctrl "}↵`), "new tab");

  const sync = () => {
    const text = input.value.trim();
    const url = !!text && looksLikeUrl(text);
    send.disabled = !text;
    send.setAttribute("aria-label", url ? `Go to ${hostOf(withScheme(text))}` : "Search");
    form.classList.toggle("has-text", !!text);
    form.classList.toggle("is-url", url);
    verb.textContent = url ? "Go" : "Search";
  };
  sync();
  input.addEventListener("input", sync);
  // Cmd/Ctrl-click or a middle click on the arrow opens a new tab, as on a link
  send.addEventListener("click", (ev) => {
    if (!ev.metaKey && !ev.ctrlKey) return;
    ev.preventDefault();
    const text = input.value.trim();
    if (text) go(text, true);
  });
  send.addEventListener("auxclick", (ev) => {
    const text = input.value.trim();
    if (ev.button === 1 && text) go(text, true);
  });
  input.addEventListener("keydown", (ev) => {
    if (ev.isComposing) return;
    if (ev.key === "Escape") {
      // first Escape clears the box, the next one leaves it
      ev.stopPropagation();
      if (input.value) input.value = "";
      else input.blur();
      sync();
    } else if (ev.key === "Enter" && (ev.metaKey || ev.ctrlKey)) {
      ev.preventDefault();
      const text = input.value.trim();
      if (text) go(text, true);
    }
  });
  form.addEventListener("submit", (ev) => {
    ev.preventDefault();
    const text = input.value.trim();
    if (text) go(text, false);
  });
}

function faviconUrl(pageUrl) {
  if (typeof chrome !== "undefined" && chrome.runtime && chrome.runtime.getURL) {
    const u = new URL(chrome.runtime.getURL("/_favicon/"));
    u.searchParams.set("pageUrl", pageUrl);
    u.searchParams.set("size", "32");
    return u.toString();
  }
  return "";
}

function hostOf(url) {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

// page titles from history can be long; a name you typed yourself is kept
function shortTitle(site, own = false) {
  const host = hostOf(site.url);
  const title = (site.title || "").trim();
  if (!title || (!own && title.length > 22)) return host;
  return title;
}

// the site's favicon, or its first letter when there is none (plain web page)
function siteIcon(url) {
  const icon = faviconUrl(url);
  if (icon) {
    const img = document.createElement("img");
    img.src = icon;
    img.alt = "";
    return img;
  }
  const letter = document.createElement("i");
  letter.className = "letter";
  letter.textContent = hostOf(url).charAt(0).toUpperCase();
  letter.setAttribute("aria-hidden", "true");
  return letter;
}


// What the page showed last time: the name, the clock style and the shortcut
// chips. A new tab draws these straight away, before the settings and Chrome's
// top sites have arrived, so nothing fills in or jumps a moment later.
const BOOT_KEY = "asciiNewtab.boot";
let shown = { key: "", own: false, sites: [] };

function readBootCache() {
  try {
    const c = JSON.parse(localStorage.getItem(BOOT_KEY) || "null");
    return c && typeof c === "object" ? c : null;
  } catch {
    return null;
  }
}

function writeBootCache() {
  try {
    localStorage.setItem(BOOT_KEY, JSON.stringify({ name: settings.name, clock24: settings.clock24, shortcuts: settings.shortcuts, own: shown.own, sites: shown.sites }));
  } catch {
    /* best effort */
  }
}

function applyBootCache() {
  const c = readBootCache();
  if (!c) return;
  if (typeof c.name === "string") settings.name = c.name.slice(0, 40);
  if (typeof c.clock24 === "boolean") settings.clock24 = c.clock24;
  if (c.shortcuts === false) {
    syncComposer(); // no chips: the one-row search box from the start
    return;
  }
  const sites = [];
  for (const site of Array.isArray(c.sites) ? c.sites.slice(0, MAX_SITES) : []) {
    const url = site && typeof site.url === "string" ? siteUrl(site.url) : null;
    if (url) sites.push({ url, title: typeof site.title === "string" ? site.title.slice(0, 200) : "" });
  }
  fillShortcuts(sites, c.own === true);
}

function fillShortcuts(sites, own) {
  const nav = $("shortcuts");
  // the same chips as before (the cached ones, or an unchanged list): leave them be
  const key = JSON.stringify([own, sites.map((s) => [s.url, s.title || ""])]);
  if (key === shown.key && nav.children.length) return;
  shown = { key, own, sites: sites.map((s) => ({ url: s.url, title: s.title || "" })) };
  nav.replaceChildren();
  nav.setAttribute("aria-label", own ? "My sites" : "Most visited sites");
  for (const site of sites) {
    const a = document.createElement("a");
    a.className = "shortcut";
    a.href = site.url;
    a.dataset.tip = site.title || site.url;
    const span = document.createElement("span");
    span.textContent = shortTitle(site, own);
    a.append(siteIcon(site.url), span);
    nav.append(a);
  }
  if (own && !sites.length) {
    const add = document.createElement("button");
    add.type = "button";
    add.className = "shortcut add";
    add.textContent = "+ Add your sites";
    add.addEventListener("click", () => openTweaks("tw-site-url"));
    nav.append(add);
  }
  syncComposer();
  writeBootCache();
}

function renderShortcuts() {
  const nav = $("shortcuts");
  if (!settings.shortcuts) {
    nav.replaceChildren();
    shown = { key: "", own: false, sites: [] };
    syncComposer();
    writeBootCache();
    return;
  }
  if (settings.sites === "mine") {
    fillShortcuts(settings.mySites, true);
    return;
  }
  if (typeof chrome === "undefined" || !chrome.topSites) {
    fillShortcuts([], false);
    return;
  }
  chrome.topSites.get((sites) => {
    // the source may have changed while Chrome was answering
    if (settings.shortcuts && settings.sites === "top") fillShortcuts((sites || []).slice(0, 8), false);
  });
}

// With no shortcuts to show, the search box drops its second row and the
// send button moves up next to the field.
function syncComposer() {
  const form = $("composer");
  const nav = $("shortcuts");
  const send = $("send");
  const solo = !nav.children.length;
  nav.hidden = solo;
  form.classList.toggle("solo", solo);
  const home = solo ? form.querySelector(".composer-field") : form.querySelector(".composer-row");
  if (send.parentElement !== home) home.append(send);
  updateZone();
}

/* =========================================================================
   UI: animal picker
   ========================================================================= */

function keyFor(n) {
  return n < 9 ? String(n + 1) : n === 9 ? "0" : "";
}

function setupPicker() {
  const picker = $("picker");
  const thumb = picker.querySelector(".thumb");
  const buttons = ANIMALS.map((A, n) => {
    const b = document.createElement("button");
    b.type = "button";
    b.setAttribute("role", "radio");
    b.dataset.value = A.id;
    const key = keyFor(n);
    if (key) b.setAttribute("aria-keyshortcuts", key);
    const dot = document.createElement("span");
    dot.className = "dot";
    dot.style.setProperty("--swatch", `rgb(${A.swatch.join(",")})`);
    dot.style.setProperty("--swatch-light", `rgb(${natural(A.swatch[0], A.swatch[1], A.swatch[2], 0.8).join(",")})`);
    dot.setAttribute("aria-hidden", "true");
    const label = document.createElement("span");
    label.className = "label";
    label.textContent = A.label;
    b.append(dot, label);
    b.addEventListener("click", () => {
      switchAnimal(A.id);
      sync();
    });
    picker.append(b);
    return b;
  });

  function sync(animate = true) {
    buttons.forEach((b) => {
      const on = b.dataset.value === current;
      b.setAttribute("aria-checked", String(on));
      b.tabIndex = on ? 0 : -1;
    });
    const active = buttons.find((b) => b.dataset.value === current);
    if (!active) return;
    // keyboard focus follows the selection (e.g. after pressing a number key)
    if (picker.contains(document.activeElement) && document.activeElement !== active) active.focus();
    if (!animate) thumb.style.transition = "none";
    thumb.style.translate = `${active.offsetLeft}px 0`;
    thumb.style.width = `${active.offsetWidth}px`;
    if (!animate) {
      thumb.getBoundingClientRect();
      thumb.style.transition = "";
    }
    // a very narrow window scrolls the row: keep the chosen animal in view
    const spare = picker.scrollWidth - picker.clientWidth;
    if (spare > 0) picker.scrollLeft = clamp(active.offsetLeft - (picker.clientWidth - active.offsetWidth) / 2, 0, spare);
    syncTweaks();
  }

  // Tooltips: with only dots showing they name the animal; with the names
  // showing they just give its key.
  function syncTips() {
    const compact = picker.classList.contains("compact");
    buttons.forEach((b, n) => {
      const key = keyFor(n);
      const tip = compact ? (key ? `${ANIMALS[n].label} · ${key}` : ANIMALS[n].label) : key ? `Press ${key}` : "";
      if (tip) b.dataset.tip = tip;
      else delete b.dataset.tip;
    });
  }
  syncTips();

  picker.addEventListener("keydown", (ev) => {
    const idx = ANIMALS.findIndex((a) => a.id === current);
    let next = -1;
    if (ev.key === "ArrowRight" || ev.key === "ArrowDown") next = (idx + 1) % ANIMALS.length;
    if (ev.key === "ArrowLeft" || ev.key === "ArrowUp") next = (idx - 1 + ANIMALS.length) % ANIMALS.length;
    if (ev.key === "Home") next = 0;
    if (ev.key === "End") next = ANIMALS.length - 1;
    if (next < 0) return;
    ev.preventDefault();
    switchAnimal(ANIMALS[next].id);
    sync();
    buttons[next].focus();
  });

  // Labels collapse to coloured dots (the chosen one keeps its name) when the
  // full picker would run into the buttons on either side. It stays centred,
  // so the wider group of buttons sets the room on both sides.
  let fullWidth = 0;
  const fit = () => {
    const sides = [...document.querySelectorAll(".top-left, .top-tools")].map((el) => el.offsetWidth);
    if (!picker.classList.contains("compact")) fullWidth = picker.scrollWidth + 2; // its content, plus the border
    const room = window.innerWidth - 2 * (Math.max(0, ...sides) + 28);
    const compact = fullWidth > room;
    if (compact !== picker.classList.contains("compact")) {
      picker.classList.toggle("compact", compact);
      syncTips();
      sync(false);
    }
  };
  new ResizeObserver(() => {
    fit();
    sync(false);
  }).observe(document.body);
  return sync;
}

/* =========================================================================
   UI: tweaks panel
   ========================================================================= */

// how the sliders write their values: a share of the normal amount, or a
// compass bearing with an arrow pointing the way the animals will head
const pct = (v) => `${Math.round(v * 100)}%`;
const bearing = (v) => `${"↑↗→↘↓↙←↖"[Math.round(v / 45) % 8]} ${v | 0}°`;

const BATTERY_NOTE = "On battery: 30 fps, no foreground blur or drifting particles.";

const CONTROLS = [
  { section: "You" },
  { key: "name", label: "Your name", type: "text", placeholder: "Shown in the greeting" },
  { key: "clock24", label: "24-hour clock", type: "switch" },
  { key: "shortcuts", label: "Show site shortcuts", type: "switch" },
  {
    key: "sites",
    label: "Shortcuts from",
    type: "choice",
    options: [
      { value: "top", label: "Most visited" },
      { value: "mine", label: "My sites" },
    ],
    when: () => settings.shortcuts,
  },
  { key: "mySites", type: "sites", when: () => settings.shortcuts && settings.sites === "mine" },
  { section: "Animals" },
  { key: "random", label: "Random animal each new tab", type: "switch" },
  { key: "density", label: "Density", type: "range", min: 0.2, max: 2.5, step: 0.05, fmt: pct },
  { key: "speed", label: "Speed", type: "range", min: 0.1, max: 3, step: 0.05, fmt: pct },
  { key: "size", label: "Size", type: "range", min: 0.5, max: 2.2, step: 0.05, fmt: pct },
  { key: "direction", label: "Direction", type: "range", min: 0, max: 359, step: 1, tune: true, fmt: bearing, note: "Where they head. Kept for each animal." },
  { key: "spread", label: "Spread", type: "range", min: 0, max: 1, step: 0.01, tune: true, fmt: pct, note: "How far each one strays from that direction." },
  { key: "sway", label: "Sway", type: "range", min: 0, max: 1, step: 0.01, fmt: pct, note: "How much they wobble as they go." },
  { key: "reach", label: "Click reach", type: "range", min: 80, max: 480, step: 10, fmt: (v) => `${v | 0}px`, note: "How far from a click the animals react." },
  { section: "Look" },
  {
    key: "theme",
    label: "Theme",
    type: "choice",
    options: [
      { value: "auto", label: "Auto" },
      { value: "dark", label: "Dark" },
      { value: "light", label: "Light" },
    ],
  },
  { key: "scenery", label: "Scenery", type: "switch", note: "A backdrop for each animal: pond, meadow, sky…" },
  { key: "timeOfDay", label: "Time of day", type: "switch", note: "Dawn, dusk and night tint the scene." },
  { key: "depth", label: "Depth", type: "range", min: 0, max: 1, step: 0.01, fmt: pct, note: "How much smaller and fainter the far ones are." },
  { key: "cell", label: "Cell size", type: "range", min: 6, max: 16, step: 1, fmt: (v) => `${v | 0}px`, note: "The size of each pixel and character." },
  { key: "trails", label: "ASCII trails", type: "switch" },
  { key: "bokeh", label: "Foreground blur", type: "switch", note: "Large, out-of-focus animals up front." },
  { section: "Power" },
  { key: "still", label: "Pause animation", type: "switch", note: "Or press P." },
  {
    key: "fps",
    label: "Frame rate",
    type: "choice",
    options: [
      { value: 30, label: "30 fps" },
      { value: 60, label: "60 fps" },
      { value: 0, label: "Max" },
    ],
  },
  { key: "batterySaver", label: "Battery saver", type: "switch", note: BATTERY_NOTE },
  { key: "idle", label: "Pause when idle", type: "range", min: 0, max: 10, step: 1, fmt: (v) => (v ? `after ${v | 0} min` : "never") },
];

// what a slider goes back to on a double-click: its default, or the animal's
// own for the two that are kept per animal
function defaultFor(c) {
  return c.tune ? ANIMAL_BY_ID[current][c.key] : DEFAULTS[c.key];
}

// settings that Reset leaves alone: they are yours, not tweaks
const KEEP_ON_RESET = ["name", "clock24", "shortcuts", "sites", "mySites", "animal", "random", "still"];

const controlEls = {};

function getValue(c) {
  return c.tune ? settings.tune[current][c.key] : settings[c.key];
}

function setValue(c, v) {
  if (c.tune) settings.tune[current][c.key] = v;
  else settings[c.key] = v;
  saveSettings();
  onSettingChanged(c.key);
  syncVisibility();
  syncReset();
}

function onSettingChanged(key) {
  if (key === "density" || key === "bokeh" || key === "batterySaver" || key === "size") syncPopulation();
  if (key === "batterySaver") syncPowerNote();
  if (key === "random") syncTopButtons();
  if (key === "cell") {
    resize();
    syncPopulation();
  }
  if (key === "name" || key === "clock24") updateClock();
  if (key === "shortcuts" || key === "sites" || key === "mySites") renderShortcuts();
  if (key === "theme") applyTheme();
  if (key === "idle") wake(); // restart the idle countdown
  if (key === "scenery" || key === "timeOfDay") {
    updateMood();
    buildScene(true);
  }
  if (key === "still") applyStill();
  redraw(); // a paused frame shows the change straight away
}

function toggleStill() {
  settings.still = !settings.still;
  saveSettings();
  applyStill();
  syncTweaks();
}

let stillApplied = false;
function applyStill() {
  syncTopButtons();
  if (settings.still === stillApplied) return;
  stillApplied = settings.still;
  if (settings.still) {
    stopLoop();
    redraw();
    showHint(PAUSED_HINT);
  } else {
    hideHint();
    startLoop();
  }
  announce(settings.still ? "Animation paused" : "Animation resumed");
}

// The pause and random buttons in the top bar mirror their settings, so the
// state stays in sight after the hint has gone.
function syncTopButtons() {
  const pauseBtn = $("pauseToggle");
  const randomBtn = $("randomToggle");
  if (!pauseBtn || !randomBtn) return;
  pauseBtn.setAttribute("aria-pressed", String(settings.still));
  pauseBtn.dataset.tip = settings.still ? "Resume (P)" : "Pause (P)";
  randomBtn.setAttribute("aria-pressed", String(settings.random));
  randomBtn.dataset.tip = settings.random ? "Random animal each new tab: on" : "Random animal each new tab: off";
}

function setupTopButtons() {
  $("pauseToggle").addEventListener("click", toggleStill);
  $("randomToggle").addEventListener("click", () => {
    settings.random = !settings.random;
    saveSettings();
    syncTweaks();
    const text = settings.random ? "A different animal on every new tab" : `New tabs will show ${ANIMAL_BY_ID[settings.animal].label}`;
    showHint(text);
    announce(text);
  });
  syncTopButtons();
}

// set by buildTweaks
let openTweaks = () => {};
let closeTweaks = () => false;
let toggleTweaks = () => {};

function buildTweaks() {
  const body = $("tweaksBody");
  for (const c of CONTROLS) {
    if (c.section) {
      const h = document.createElement("h3");
      h.className = "tweaks-section";
      h.textContent = c.section;
      body.append(h);
      continue;
    }
    const row = document.createElement("div");
    row.className = `control ${c.type}`;
    const id = `tw-${c.key}`;

    if (c.type === "sites") {
      controlEls[c.key] = { c, row, ...buildSiteEditor(row) };
      body.append(row);
      continue;
    }

    const label = document.createElement("label");
    if (c.type !== "choice") label.htmlFor = id; // a group isn't labelable; it uses aria-labelledby
    label.id = `${id}-label`;
    label.textContent = c.label;
    row.append(label);
    let noteId = "";
    if (c.note) noteId = `${id}-note`;

    if (c.type === "choice") {
      // a radio group: one Tab stop, arrow keys move the choice
      const group = document.createElement("div");
      group.className = "segmented";
      group.id = id;
      group.setAttribute("role", "radiogroup");
      group.setAttribute("aria-labelledby", label.id);
      const buttons = c.options.map((opt) => {
        const b = document.createElement("button");
        b.type = "button";
        b.setAttribute("role", "radio");
        b.textContent = opt.label;
        b.addEventListener("click", () => {
          setValue(c, opt.value);
          paintChoice(c);
        });
        group.append(b);
        return b;
      });
      group.addEventListener("keydown", (ev) => {
        const step = ev.key === "ArrowRight" || ev.key === "ArrowDown" ? 1 : ev.key === "ArrowLeft" || ev.key === "ArrowUp" ? -1 : 0;
        if (!step) return;
        ev.preventDefault();
        const n = (c.options.findIndex((o) => o.value === getValue(c)) + step + c.options.length) % c.options.length;
        setValue(c, c.options[n].value);
        paintChoice(c);
        buttons[n].focus();
      });
      // a label can't point at a group, so clicking it focuses the chosen option
      label.addEventListener("click", () => buttons[c.options.findIndex((o) => o.value === getValue(c))]?.focus());
      row.append(group);
      controlEls[c.key] = { c, row, label, input: group, buttons };
    } else if (c.type === "range") {
      const o = document.createElement("output");
      o.htmlFor = id;
      o.setAttribute("aria-live", "off"); // the slider announces its own value
      const input = document.createElement("input");
      input.type = "range";
      input.id = id;
      input.min = c.min;
      input.max = c.max;
      input.step = c.step;
      input.addEventListener("input", () => {
        setValue(c, parseFloat(input.value));
        paintRange(c);
      });
      // one slider back to its default: double-click it or its value, or
      // press Backspace / Delete on it
      const restore = () => {
        setValue(c, defaultFor(c));
        paintRange(c);
        announce(`${c.label} back to ${c.fmt(defaultFor(c))}`);
      };
      input.addEventListener("dblclick", restore);
      o.addEventListener("dblclick", restore);
      input.addEventListener("keydown", (ev) => {
        if (ev.key !== "Backspace" && ev.key !== "Delete") return;
        ev.preventDefault();
        restore();
      });
      o.dataset.tip = "Double-click to reset";
      row.append(o, input);
      controlEls[c.key] = { c, row, label, input, o };
    } else if (c.type === "switch") {
      const b = document.createElement("button");
      b.type = "button";
      b.id = id;
      b.className = "toggle";
      b.setAttribute("role", "switch");
      b.addEventListener("click", () => {
        setValue(c, !getValue(c));
        paintSwitch(c);
      });
      // the whole row is the target (the label already clicks the switch itself)
      row.addEventListener("click", (ev) => {
        if (!ev.target.closest("button, label")) b.click();
      });
      row.append(b);
      controlEls[c.key] = { c, row, label, input: b };
    } else {
      const input = document.createElement("input");
      input.type = "text";
      input.id = id;
      input.maxLength = 40;
      input.placeholder = c.placeholder || "";
      input.spellcheck = false;
      input.addEventListener("input", () => setValue(c, input.value));
      row.append(input);
      controlEls[c.key] = { c, row, label, input };
    }
    if (c.note) {
      const note = document.createElement("p");
      note.className = "control-note";
      note.id = noteId;
      note.textContent = c.note;
      row.append(note);
      controlEls[c.key].note = note;
      controlEls[c.key].input.setAttribute("aria-describedby", noteId);
    }
    body.append(row);
  }

  // footer: which version this is, and the way back to the tips
  const foot = document.createElement("div");
  foot.className = "tweaks-foot";
  const version = document.createElement("span");
  let v = "";
  try {
    v = chrome.runtime.getManifest().version;
  } catch {
    v = ""; // opened as a plain page: no manifest to ask
  }
  version.textContent = v ? `ASCII Animals ${v}` : "ASCII Animals";
  const tips = document.createElement("button");
  tips.type = "button";
  tips.className = "link";
  tips.textContent = "Shortcuts and tips";
  tips.addEventListener("click", openHelp);
  foot.append(version, tips);
  body.append(foot);

  const panel = $("tweaks");
  const toggle = $("tweaksToggle");
  const stage = document.querySelector(".stage");
  const setOpen = (open) => {
    panel.hidden = !open;
    toggle.setAttribute("aria-expanded", String(open));
    // on a mid-sized window the page moves over to stay clear of the panel
    document.body.classList.toggle("tweaks-open", open);
    if (open) {
      syncTweaks();
      syncPanelFade();
    }
  };
  // the dimmed zone behind the text follows the search box once it has moved
  stage.addEventListener("transitionend", (ev) => {
    if (ev.target === stage || ev.target.id === "composer") updateZone();
  });
  openTweaks = (focusId) => {
    setOpen(true);
    const el = focusId && document.getElementById(focusId);
    if (el) {
      el.scrollIntoView({ block: "nearest" });
      el.focus();
    } else {
      panel.focus(); // Tab then moves through the panel, not the rest of the page
    }
  };
  closeTweaks = () => {
    if (panel.hidden) return false;
    const hadFocus = panel.contains(document.activeElement);
    setOpen(false);
    if (hadFocus) toggle.focus();
    return true;
  };
  toggleTweaks = () => (panel.hidden ? openTweaks() : closeTweaks());
  toggle.addEventListener("click", toggleTweaks);
  $("tweaksClose").addEventListener("click", (ev) => {
    setOpen(false);
    // return focus only for keyboard users, so mouse users don't get a stray focus ring
    if (ev.detail === 0) toggle.focus();
  });
  $("tweaksReset").addEventListener("click", () => {
    const before = structuredClone(settings);
    const keep = Object.fromEntries(KEEP_ON_RESET.map((k) => [k, settings[k]]));
    settings = { ...structuredClone(DEFAULTS), ...keep };
    afterBulkChange();
    showToast(
      "Tweaks reset",
      "Undo",
      () => {
        settings = before;
        afterBulkChange();
        announce("Tweaks restored");
      },
      { undo: true },
    );
  });

  const scroller = $("tweaksBody");
  scroller.addEventListener("scroll", syncPanelFade, { passive: true });
}

// after Reset or Undo: bring everything in line with the new settings
function afterBulkChange() {
  saveSettings();
  applyTheme();
  updateMood();
  resize();
  syncPopulation();
  updateClock();
  renderShortcuts();
  syncTweaks();
  applyStill();
  redraw();
}

// a fade at the bottom of the panel while there's more below
function syncPanelFade() {
  const s = $("tweaksBody");
  $("tweaks").classList.toggle("more", s.scrollTop + s.clientHeight < s.scrollHeight - 4);
}

// Reset only does something when a tweak differs from its default
function syncReset() {
  const btn = $("tweaksReset");
  if (!btn) return;
  const strip = (s) => JSON.stringify(Object.fromEntries(Object.entries(s).filter(([k]) => !KEEP_ON_RESET.includes(k))));
  btn.disabled = strip(settings) === strip(DEFAULTS);
}

function paintRange(c) {
  const { input, o } = controlEls[c.key];
  const v = getValue(c);
  input.value = v;
  o.textContent = c.fmt(v);
  input.setAttribute("aria-valuetext", c.fmt(v));
  input.style.setProperty("--p", `${((v - c.min) / (c.max - c.min)) * 100}%`);
  // where the tick for the default sits along the track
  input.style.setProperty("--d", String(clamp((defaultFor(c) - c.min) / (c.max - c.min), 0, 1)));
}

// the Battery saver row says when it is at work right now
function syncPowerNote() {
  const el = controlEls.batterySaver && controlEls.batterySaver.note;
  if (!el) return;
  const active = savingPower();
  el.textContent = active ? "Active now: running on battery." : BATTERY_NOTE;
  el.classList.toggle("live", active);
}

function paintSwitch(c) {
  controlEls[c.key].input.setAttribute("aria-checked", String(!!getValue(c)));
}

function paintChoice(c) {
  const v = getValue(c);
  controlEls[c.key].buttons.forEach((b, n) => {
    const on = c.options[n].value === v;
    b.setAttribute("aria-checked", String(on));
    b.tabIndex = on ? 0 : -1;
  });
}

// rows that only make sense with another setting on (e.g. the site list)
function syncVisibility() {
  for (const key in controlEls) {
    const { c, row } = controlEls[key];
    if (c.when) row.hidden = !c.when();
  }
}

function syncTweaks() {
  for (const key in controlEls) {
    const { c, input, label } = controlEls[key];
    // Direction and Spread are kept per animal: say which one they apply to
    if (c.tune) label.textContent = `${c.label} · ${ANIMAL_BY_ID[current].label}`;
    if (c.type === "range") paintRange(c);
    else if (c.type === "switch") paintSwitch(c);
    else if (c.type === "choice") paintChoice(c);
    else if (c.type === "sites") paintSites();
    else if (document.activeElement !== input) input.value = getValue(c);
  }
  syncVisibility();
  syncReset();
  syncPowerNote();
  syncTopButtons();
}

/* ---------- "My sites" editor ---------- */

// small inline icons, so the list's buttons look the same on every system
const ICONS = {
  up: "M12 19V5M6 11l6-6 6 6",
  down: "M12 5v14M6 13l6 6 6-6",
  remove: "M6 6l12 12M18 6 6 18",
};

function icon(name) {
  const NS = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(NS, "svg");
  const attrs = { viewBox: "0 0 24 24", width: 11, height: 11, fill: "none", stroke: "currentColor", "stroke-width": 2.6, "stroke-linecap": "round", "stroke-linejoin": "round", "aria-hidden": "true" };
  for (const k in attrs) svg.setAttribute(k, attrs[k]);
  const path = document.createElementNS(NS, "path");
  path.setAttribute("d", ICONS[name]);
  svg.append(path);
  return svg;
}

const canImportSites = typeof chrome !== "undefined" && !!chrome.topSites;
let editingSite = -1; // the entry loaded into the form, or -1 while adding a new one

function buildSiteEditor(row) {
  const list = document.createElement("ul");
  list.className = "site-list";
  list.setAttribute("aria-label", "My sites");

  // an empty list can start from what Chrome already knows you visit
  const importBtn = document.createElement("button");
  importBtn.type = "button";
  importBtn.className = "pill site-import";
  importBtn.textContent = "Copy my most visited sites";
  importBtn.hidden = true;

  const form = document.createElement("form");
  form.className = "site-add";
  form.autocomplete = "off";
  const url = document.createElement("input");
  url.type = "text";
  url.id = "tw-site-url";
  url.placeholder = "Address, e.g. github.com";
  url.setAttribute("aria-label", "Site address");
  url.setAttribute("aria-describedby", "tw-site-msg");
  url.spellcheck = false;
  const name = document.createElement("input");
  name.type = "text";
  name.placeholder = "Name (optional)";
  name.setAttribute("aria-label", "Site name");
  name.maxLength = 40;
  name.spellcheck = false;
  const actions = document.createElement("div");
  actions.className = "site-add-actions";
  const add = document.createElement("button");
  add.type = "submit";
  add.className = "pill";
  add.textContent = "Add";
  const cancel = document.createElement("button");
  cancel.type = "button";
  cancel.className = "pill";
  cancel.textContent = "Cancel";
  cancel.hidden = true;
  actions.append(add, cancel);
  const msg = document.createElement("p");
  msg.className = "control-note";
  msg.id = "tw-site-msg";
  msg.setAttribute("aria-live", "polite");
  form.append(url, name, actions);

  const fail = (text) => {
    msg.textContent = text;
    msg.classList.add("error");
    url.setAttribute("aria-invalid", "true");
    url.focus();
  };
  form.addEventListener("submit", (ev) => {
    ev.preventDefault();
    const editing = editingSite;
    if (editing < 0 && settings.mySites.length >= MAX_SITES) return fail(`You can keep up to ${MAX_SITES} sites. Remove one first.`);
    const href = siteUrl(url.value);
    if (!href) return fail(url.value.trim() ? "That doesn't look like a web address." : "Type an address first.");
    if (settings.mySites.some((s, i) => s.url === href && i !== editing)) return fail("That site is already in your list.");
    const site = { url: href, title: name.value.trim().slice(0, 40) };
    settings.mySites = editing < 0 ? [...settings.mySites, site] : settings.mySites.map((s, i) => (i === editing ? site : s));
    stopEditingSite();
    commitSites();
    if (editing < 0) url.focus();
    else list.querySelector(`[data-focus-key="edit-${editing}"]`)?.focus();
    announce(`${editing < 0 ? "Added" : "Saved"} ${shortTitle(site, true)}`);
  });
  cancel.addEventListener("click", () => {
    const was = editingSite;
    stopEditingSite();
    paintSites();
    (list.querySelector(`[data-focus-key="edit-${was}"]`) || url).focus();
  });
  url.addEventListener("input", () => {
    msg.textContent = "";
    msg.classList.remove("error");
    url.removeAttribute("aria-invalid");
  });
  importBtn.addEventListener("click", () => {
    chrome.topSites.get((sites) => {
      const picked = [];
      for (const s of sites || []) {
        if (picked.length >= MAX_SITES) break;
        const href = siteUrl(s.url);
        if (!href || picked.some((p) => p.url === href)) continue;
        picked.push({ url: href, title: shortTitle({ url: href, title: s.title }).slice(0, 40) });
      }
      if (!picked.length) return fail("Chrome has no most visited sites to copy yet.");
      settings.mySites = picked;
      commitSites();
      url.focus();
      announce(`Copied ${picked.length} sites. Edit or remove any of them.`);
    });
  });

  row.append(list, importBtn, form, msg);
  return { list, msg, add, cancel, url, name, importBtn };
}

// load an entry into the form, where Add becomes Save
function editSite(n) {
  const { url, name, msg } = controlEls.mySites;
  const site = settings.mySites[n];
  if (!site) return;
  editingSite = n;
  url.value = site.url;
  name.value = site.title;
  msg.textContent = "";
  msg.classList.remove("error");
  url.removeAttribute("aria-invalid");
  paintSites();
  url.focus();
  url.select();
}

function stopEditingSite() {
  const { url, name, msg } = controlEls.mySites;
  editingSite = -1;
  url.value = name.value = "";
  msg.textContent = "";
  msg.classList.remove("error");
  url.removeAttribute("aria-invalid");
}

function commitSites() {
  saveSettings();
  renderShortcuts();
  paintSites();
  syncReset();
}

function moveSite(from, to) {
  stopEditingSite(); // positions are about to change
  const sites = [...settings.mySites];
  const [site] = sites.splice(from, 1);
  sites.splice(to, 0, site);
  settings.mySites = sites;
  commitSites();
  // keep focus on the site that moved, on the button that still makes sense
  const list = controlEls.mySites.list;
  const dir = to < from ? "up" : "down";
  const b = list.querySelector(`[data-focus-key="${dir}-${to}"]:not(:disabled)`) || list.querySelector(`[data-focus-key="${dir === "up" ? "down" : "up"}-${to}"]`);
  if (b) b.focus();
  announce(`Moved ${shortTitle(site, true)} to position ${to + 1} of ${sites.length}`);
}

function paintSites() {
  const { list, add, cancel, url, importBtn } = controlEls.mySites;
  const focused = document.activeElement && list.contains(document.activeElement) ? document.activeElement.dataset.focusKey : null;
  list.replaceChildren();
  const count = settings.mySites.length;
  if (editingSite >= count) stopEditingSite(); // the list changed under the form (another tab)
  settings.mySites.forEach((site, n) => {
    const li = document.createElement("li");
    li.classList.toggle("editing", n === editingSite);
    const title = document.createElement("button");
    title.type = "button";
    title.className = "site-title";
    title.textContent = shortTitle(site, true);
    title.setAttribute("aria-label", `Edit ${shortTitle(site, true)}`);
    title.dataset.tip = `Edit · ${site.url}`;
    title.dataset.focusKey = `edit-${n}`;
    title.addEventListener("click", () => editSite(n));
    const tool = (label, name, key, onClick, disabled = false) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "pill icon";
      b.append(icon(name));
      b.setAttribute("aria-label", `${label} ${shortTitle(site, true)}`);
      b.dataset.focusKey = `${key}-${n}`;
      b.disabled = disabled;
      b.addEventListener("click", onClick);
      return b;
    };
    li.append(
      siteIcon(site.url),
      title,
      tool("Move up", "up", "up", () => moveSite(n, n - 1), n === 0),
      tool("Move down", "down", "down", () => moveSite(n, n + 1), n === count - 1),
      tool("Remove", "remove", "remove", () => {
        stopEditingSite();
        settings.mySites = settings.mySites.filter((_, i) => i !== n);
        commitSites();
        announce(`Removed ${shortTitle(site, true)}`);
        // focus the next site's remove button, or the address field
        const next = list.querySelector(`[data-focus-key="remove-${Math.min(n, settings.mySites.length - 1)}"]`) || url;
        next.focus();
      }),
    );
    list.append(li);
  });
  list.hidden = !count;
  importBtn.hidden = count > 0 || !canImportSites;
  const editing = editingSite >= 0;
  add.textContent = editing ? "Save" : "Add";
  cancel.hidden = !editing;
  const full = count >= MAX_SITES && !editing;
  add.disabled = full;
  url.disabled = full;
  url.placeholder = full ? `Full: ${MAX_SITES} sites` : "Address, e.g. github.com";
  if (focused && !list.contains(document.activeElement)) {
    const again = list.querySelector(`[data-focus-key="${focused}"]:not(:disabled)`);
    if (again) again.focus();
  }
}

/* =========================================================================
   UI: help, welcome, toast, tooltips, announcements
   ========================================================================= */

// screen-reader announcements (the visual hint is hidden from them)
let announceTimer = 0;
function announce(text) {
  const el = $("announce");
  if (!el) return;
  el.textContent = "";
  clearTimeout(announceTimer);
  announceTimer = setTimeout(() => (el.textContent = text), 60);
}

// One toast at a time, in the stack at the bottom. It waits while the pointer
// or the keyboard focus is on it, so its action can't slip away mid-reach.
let toastTimer = 0;
let toastMs = 0;
let toastAct = null; // runs the toast's action
let toastUndo = false; // the action undoes something: Cmd/Ctrl+Z triggers it too
let toastTag = ""; // which offer is showing, for callers that update their own

function showToast(text, action, onAction, { ms = 8000, undo = false, tag = "" } = {}) {
  const el = $("toast");
  const btn = el.querySelector("button");
  el.querySelector(".toast-text").textContent = text;
  btn.textContent = action;
  toastAct = () => {
    hideToast();
    onAction();
  };
  toastUndo = undo;
  toastTag = tag;
  toastMs = ms;
  btn.onclick = toastAct;
  el.hidden = false;
  announce(`${text}. ${action} available${undo ? `, or press ${IS_MAC ? "Command" : "Control"} Z` : ""}.`);
  armToast();
}

function armToast() {
  const el = $("toast");
  clearTimeout(toastTimer);
  if (el.hidden || el.matches(":hover") || el.contains(document.activeElement)) return;
  toastTimer = setTimeout(hideToast, toastMs);
}

function hideToast() {
  const el = $("toast");
  if (!el || el.hidden) return false;
  clearTimeout(toastTimer);
  if (el.contains(document.activeElement)) document.activeElement.blur();
  el.hidden = true;
  toastAct = null;
  toastUndo = false;
  toastTag = "";
  return true;
}

function setupToast() {
  const el = $("toast");
  const hold = () => clearTimeout(toastTimer);
  // once let go of, it stays a few seconds more (after focus has settled)
  const release = () =>
    setTimeout(() => {
      toastMs = Math.min(toastMs, 4000);
      armToast();
    }, 0);
  el.addEventListener("pointerenter", hold);
  el.addEventListener("focusin", hold);
  el.addEventListener("pointerleave", release);
  el.addEventListener("focusout", release);
}

// One tooltip for the whole page. It shows at once, next to whatever carries
// a data-tip, under the pointer or the keyboard focus.
let tipFor = null; // kept while hidden after a click, so it doesn't pop straight back

function hideTip() {
  const tip = $("tip");
  if (tip) tip.hidden = true;
}

function setupTips() {
  const tip = $("tip");
  const find = (ev) => (ev.target instanceof Element ? ev.target.closest("[data-tip]") : null);
  const show = (el) => {
    tip.textContent = el.dataset.tip;
    tip.hidden = false;
    // below the element and centred on it, kept inside the window; above when there is no room
    const r = el.getBoundingClientRect();
    const w = tip.offsetWidth;
    const h = tip.offsetHeight;
    const x = clamp(r.left + r.width / 2 - w / 2, 8, Math.max(8, window.innerWidth - w - 8));
    const y = r.bottom + 8 + h > window.innerHeight - 8 ? r.top - h - 8 : r.bottom + 8;
    tip.style.translate = `${Math.round(x)}px ${Math.round(y)}px`;
  };
  document.addEventListener("pointerover", (ev) => {
    if (ev.pointerType === "touch") return;
    const el = find(ev);
    if (el === tipFor) return;
    tipFor = el;
    if (el) show(el);
    else hideTip();
  });
  document.addEventListener("focusin", (ev) => {
    const el = find(ev);
    if (el && ev.target.matches(":focus-visible")) {
      tipFor = el;
      show(el);
    } else hideTip();
  });
  document.addEventListener("focusout", hideTip);
  // it has said its piece once you click, type or scroll
  document.addEventListener("pointerdown", hideTip, true);
  document.addEventListener("keydown", hideTip, true);
  document.addEventListener("scroll", hideTip, true);
  window.addEventListener("blur", hideTip);
  document.documentElement.addEventListener("pointerleave", () => {
    tipFor = null;
    hideTip();
  });
}

function helpOpen() {
  return $("help").open;
}

function openHelp() {
  const dlg = $("help");
  if (dlg.open) return;
  const A = ANIMAL_BY_ID[current];
  $("helpTap").textContent = A.tapHelp;
  $("helpAnimal").textContent = A.label;
  const shy = ANIMALS.filter((a) => a.hoverShy).map((a) => a.id); // ids are the plural names
  const names = `${shy.slice(0, -1).join(", ")} and ${shy.at(-1)}`;
  $("helpShy").textContent = `${names[0].toUpperCase()}${names.slice(1)} shy away from it.`;
  hideTip();
  // a real modal: the page behind is inert, Tab stays inside, Esc closes it
  // and focus goes back to where it was
  dlg.showModal();
  $("helpClose").focus();
  dismissWelcome();
}

function closeHelp() {
  const dlg = $("help");
  if (!dlg.open) return false;
  dlg.close();
  return true;
}

function setupHelp() {
  const dlg = $("help");
  if (!IS_MAC) $("helpMod").textContent = "Ctrl";
  $("helpToggle").addEventListener("click", openHelp);
  $("helpClose").addEventListener("click", closeHelp);
  $("helpTweaks").addEventListener("click", () => {
    closeHelp();
    openTweaks();
  });
  // a click on the dimmed page around the card closes it
  dlg.addEventListener("click", (ev) => {
    if (ev.target === dlg) closeHelp();
  });
  // every animal's answer to a click, behind a fold
  const all = $("helpAll");
  for (const A of ANIMALS) {
    const dt = document.createElement("dt");
    dt.textContent = A.label;
    const dd = document.createElement("dd");
    dd.textContent = A.tapHelp;
    all.append(dt, dd);
  }
  $("welcomeTips").addEventListener("click", openHelp);
  $("welcomePersonal").addEventListener("click", () => {
    dismissWelcome();
    openTweaks("tw-name");
  });
  $("welcomeClose").addEventListener("click", dismissWelcome);
}

const WELCOME_KEY = "asciiNewtab.welcomed";
function showWelcomeOnce() {
  let seen = true;
  try {
    seen = !!localStorage.getItem(WELCOME_KEY);
  } catch {
    seen = true;
  }
  if (seen) return false;
  $("welcome").hidden = false;
  announce("Welcome. Click anywhere to play with the animals, pick another animal at the top, or press question mark for shortcuts.");
  return true;
}

function dismissWelcome() {
  const el = $("welcome");
  if (!el || el.hidden) return false;
  if (el.contains(document.activeElement)) document.activeElement.blur();
  el.hidden = true;
  try {
    localStorage.setItem(WELCOME_KEY, "1");
  } catch {
    /* best effort */
  }
  return true;
}

/* =========================================================================
   Boot
   ========================================================================= */

const LAST_SHOWN_KEY = "asciiNewtab.lastShown";
const HINTS_KEY = "asciiNewtab.hints";

function rememberShown(id) {
  try {
    localStorage.setItem(LAST_SHOWN_KEY, id);
  } catch {
    /* best effort */
  }
}

function chooseAnimalForThisTab() {
  if (!settings.random) return settings.animal;
  let lastShown = null;
  try {
    lastShown = localStorage.getItem(LAST_SHOWN_KEY);
  } catch {
    lastShown = null;
  }
  // never show the same animal twice in a row
  return pick(ANIMALS.filter((a) => a.id !== lastShown)).id;
}

// The "click to …" hint shows the first few times each animal appears in a
// new tab (and whenever you pick an animal), not on every single new tab.
function hintOnNewTab() {
  let seen = {};
  try {
    seen = JSON.parse(localStorage.getItem(HINTS_KEY) || "{}") || {};
  } catch {
    seen = {};
  }
  const n = seen[current] || 0;
  if (n >= 3) return;
  seen[current] = n + 1;
  try {
    localStorage.setItem(HINTS_KEY, JSON.stringify(seen));
  } catch {
    /* best effort */
  }
  showHint();
}

let hintTimer = 0;
// ms = 0 keeps the hint up until hideHint()
function showHint(text = ANIMAL_BY_ID[current].hint || "", ms = 3800) {
  const el = $("hint");
  if (!el) return;
  el.textContent = text;
  el.classList.add("show");
  clearTimeout(hintTimer);
  if (ms) hintTimer = setTimeout(hideHint, ms);
}

function hideHint() {
  const el = $("hint");
  if (el) el.classList.remove("show");
}

function isTyping(el) {
  return el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.isContentEditable);
}

// anything that is part of the interface rather than the scene behind it
const UI_PARTS = ".glass, .tweaks, .help-dialog, .toast, .welcome, a, button, input, label";

async function boot() {
  // last time's name and shortcuts, drawn while the real settings load, so
  // the greeting and the search box don't change shape a moment later
  applyBootCache();
  updateClock();
  await loadSettings();
  applyTheme();
  darkQuery.addEventListener("change", () => {
    if (settings.theme === "auto") applyTheme();
  });
  reducedMotion.addEventListener("change", () => syncPopulation());
  watchBattery();
  try {
    await Promise.all([document.fonts.load('600 12px "Geist Mono"'), document.fonts.load('450 16px "Geist"')]);
  } catch {
    /* fall back to system fonts */
  }

  current = chooseAnimalForThisTab();
  rememberShown(current);
  updateMood();
  resize();
  syncPopulation(true);

  buildTweaks();
  const syncPicker = setupPicker();
  syncPicker(false);
  setupComposer();
  setupHelp();
  setupToast();
  setupTips();
  setupTopButtons();
  renderShortcuts();
  updateClock();
  writeBootCache();
  let clockTimer = setInterval(updateClock, 1000);
  const welcomed = showWelcomeOnce();
  // a tab that opens frozen says why; otherwise, now and then, what a click does
  if (settings.still) showHint(PAUSED_HINT);
  else if (!welcomed) hintOnNewTab();

  // pause the clock while the tab is hidden; refresh it and the top sites on return
  document.addEventListener("visibilitychange", () => {
    clearInterval(clockTimer);
    clockTimer = 0;
    if (document.hidden) return;
    updateClock();
    clockTimer = setInterval(updateClock, 1000);
    renderShortcuts();
    last = 0;
    wake(); // coming back to the tab counts as activity
  });

  // any input restarts the idle countdown and wakes a paused scene
  for (const type of ["pointermove", "pointerdown", "keydown", "wheel", "focus"]) {
    window.addEventListener(type, wake, { passive: true });
  }

  window.addEventListener("resize", () => {
    resize();
    syncPopulation();
    wake();
    redraw(); // resizing clears the canvas, so a paused scene must redraw
  });

  // clicks on empty space feed or startle the animals
  window.addEventListener("pointerdown", (ev) => {
    if (ev.button !== 0 || !ev.isPrimary) return;
    if (!(ev.target instanceof Element) || ev.target.closest(UI_PARTS)) return;
    if (document.activeElement && isTyping(document.activeElement)) document.activeElement.blur();
    dismissWelcome();
    tap(ev.clientX * R.dpr, ev.clientY * R.dpr);
  });

  // only a mouse or pen hovers; a finger lifting off shouldn't leave animals shying away
  window.addEventListener("pointermove", (ev) => {
    if (ev.pointerType === "touch") return;
    pointer.x = ev.clientX * R.dpr;
    pointer.y = ev.clientY * R.dpr;
    pointer.active = true;
    pointer.clear = ev.target instanceof Element && !ev.target.closest(UI_PARTS);
  });
  document.addEventListener("pointerleave", () => (pointer.active = false));
  window.addEventListener("blur", () => (pointer.active = false));

  document.addEventListener("keydown", (ev) => {
    if (ev.isComposing) return;
    if (ev.key === "Escape") {
      // one layer per press: the help dialog closes itself, then Tweaks,
      // then the toast, then the welcome card
      if (helpOpen()) return;
      if (closeTweaks() || hideToast() || dismissWelcome()) ev.preventDefault();
      return;
    }
    const typing = isTyping(document.activeElement);
    // Cmd/Ctrl+Z takes back what the toast offers to undo
    if ((ev.metaKey || ev.ctrlKey) && !ev.altKey && !ev.shiftKey && ev.key.toLowerCase() === "z" && toastUndo && toastAct && !typing && !helpOpen()) {
      ev.preventDefault();
      toastAct();
      return;
    }
    // Many keyboard layouts type [ ] / ? with Option or AltGr (which Windows
    // reports as Ctrl+Alt): those still count as the plain key.
    const symbol = ev.key.length === 1 && "[]/?".includes(ev.key);
    const altGr = ev.getModifierState("AltGraph");
    if (typing || ev.metaKey || (ev.ctrlKey && !(altGr && symbol)) || (ev.altKey && !symbol)) return;
    if (helpOpen()) return;
    if (ev.key === "?") {
      ev.preventDefault();
      openHelp();
      return;
    }
    if (ev.key === "t" || ev.key === "T") {
      toggleTweaks();
      return;
    }
    // inside the Tweaks panel, the other keys belong to its controls
    if (ev.target instanceof Element && ev.target.closest("#tweaks")) return;
    if (ev.key === "/") {
      ev.preventDefault();
      $("query").focus();
      return;
    }
    if (ev.key === "p" || ev.key === "P") {
      toggleStill();
      return;
    }
    // with nothing focused, the page itself takes Space / Enter and the arrows
    const onPage = !document.activeElement || document.activeElement === document.body;
    if (onPage && (ev.key === " " || ev.key === "Enter")) {
      ev.preventDefault();
      if (!ev.repeat) tapFromKeyboard();
      return;
    }
    let n = -1;
    const idx = ANIMALS.findIndex((a) => a.id === current);
    // the number row by position, so layouts that need Shift for digits (AZERTY) work unshifted
    const digit = /^Digit([0-9])$/.exec(ev.code) || /^([0-9])$/.exec(ev.key);
    if (ev.key === "]" || (onPage && ev.key === "ArrowRight")) n = (idx + 1) % ANIMALS.length;
    else if (ev.key === "[" || (onPage && ev.key === "ArrowLeft")) n = (idx - 1 + ANIMALS.length) % ANIMALS.length;
    else if (digit) n = digit[1] === "0" ? 9 : Number(digit[1]) - 1;
    if (n >= 0 && n < ANIMALS.length) {
      ev.preventDefault();
      switchAnimal(ANIMALS[n].id);
      syncPicker();
    }
  });

  if (hasChromeStorage) {
    // keep multiple open new tabs in step
    chrome.storage.onChanged.addListener((changes, area) => {
      if (area !== "sync" || !changes[STORAGE_KEY]) return;
      const next = changes[STORAGE_KEY].newValue;
      if (!next || JSON.stringify(next) === JSON.stringify(settings)) return;
      const prev = settings;
      settings = sanitizeSettings(next);
      applyTheme();
      if (settings.cell !== prev.cell) resize();
      if (settings.scenery !== prev.scenery || settings.timeOfDay !== prev.timeOfDay) {
        updateMood();
        buildScene(true);
      }
      if (!settings.random && settings.animal !== prev.animal) showAnimal(settings.animal);
      syncPopulation();
      syncPicker();
      updateClock();
      renderShortcuts();
      writeBootCache();
      if (settings.still !== prev.still) applyStill();
      redraw();
    });
  }

  stillApplied = settings.still;
  if (settings.still) redraw();
  else startLoop();
}

// whatever happens while starting up, the top bar must not stay hidden
boot().finally(() => delete document.documentElement.dataset.booting);

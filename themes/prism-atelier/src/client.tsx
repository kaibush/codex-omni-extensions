import React from "react";
import { defineClientPlugin } from "@codex-omni/plugin-sdk";

export interface Vec2 {
  x: number;
  y: number;
}

export interface PrismNode {
  id: string;
  x: number;
  y: number;
  radius: number;
  rotation: number;
  ior: number;
}

export interface SpectralBand {
  wavelengthNm: number;
  name: string;
  colorLight: string;
  colorDark: string;
  iorOffset: number;
}

export interface StoryChapter {
  index: number;
  id: "bauhaus" | "swiss" | "optical" | "cyber" | "zen";
  numeral: "I" | "II" | "III" | "IV" | "V";
  title: string;
  enTitle: string;
  subtitle: string;
  refractiveIndex: number;
  dispersionStrength: number;
  accentLight: string;
  accentDark: string;
  paletteLight: readonly [string, string, string, string];
  paletteDark: readonly [string, string, string, string];
}

export interface RefractedRayPath {
  wavelengthNm: number;
  color: string;
  entryPoint: Vec2;
  exitPoint: Vec2;
  exitDir: Vec2;
  internalBounces: number;
  totalInternalReflection: boolean;
}

export interface PrismGalleryProps {
  embedded?: boolean | undefined;
  isDark?: boolean | undefined;
  lowPower?: boolean | undefined;
  reducedMotion?: boolean | undefined;
}

interface PulseWave {
  x: number;
  y: number;
  bornAt: number;
  hueShift: number;
}

interface GalleryHudState {
  chapterIndex: number;
  prismCount: number;
  autoPlay: boolean;
  autoOrbit: boolean;
  dispersion: number;
  beamAngleDeg: number;
  darkOverride: boolean | null;
  storyProgress: number;
}

export const STORY_CHAPTERS: readonly StoryChapter[] = [
  {
    index: 0,
    id: "bauhaus",
    numeral: "I",
    title: "I · 晨曦画室",
    enTitle: "Bauhaus Light",
    subtitle: "原色几何光束与建筑制图网格，在晨曦中确立形态与光的秩序。",
    refractiveIndex: 1.44,
    dispersionStrength: 0.95,
    accentLight: "#0284c7",
    accentDark: "#38bdf8",
    paletteLight: ["#0284c7", "#db2777", "#eab308", "#06b6d4"],
    paletteDark: ["#38bdf8", "#f472b6", "#facc15", "#22d3ee"],
  },
  {
    index: 1,
    id: "swiss",
    numeral: "II",
    title: "II · 瑞士秩序",
    enTitle: "Swiss Precision",
    subtitle: "精密标尺、光学矢量场与克制网格共振，让每一道偏折皆可度量。",
    refractiveIndex: 1.46,
    dispersionStrength: 1.05,
    accentLight: "#0369a1",
    accentDark: "#7dd3fc",
    paletteLight: ["#0284c7", "#131926", "#7c3aed", "#06b6d4"],
    paletteDark: ["#38bdf8", "#e2e8f0", "#a78bfa", "#22d3ee"],
  },
  {
    index: 2,
    id: "optical",
    numeral: "III",
    title: "III · 琉璃折射",
    enTitle: "Optical Glass",
    subtitle: "斯涅尔定律实时驱动七色光谱色散，在三角晶体中绽放彩虹焦散。",
    refractiveIndex: 1.48,
    dispersionStrength: 1.35,
    accentLight: "#7c3aed",
    accentDark: "#a78bfa",
    paletteLight: ["#0284c7", "#06b6d4", "#7c3aed", "#db2777"],
    paletteDark: ["#38bdf8", "#22d3ee", "#a78bfa", "#f472b6"],
  },
  {
    index: 3,
    id: "cyber",
    numeral: "IV",
    title: "IV · 霓虹诗境",
    enTitle: "Cyber Caustics",
    subtitle: "生物荧光谐波与暗房激光丝带交织，棱镜化作流体光的引力透镜。",
    refractiveIndex: 1.50,
    dispersionStrength: 1.45,
    accentLight: "#db2777",
    accentDark: "#f472b6",
    paletteLight: ["#db2777", "#7c3aed", "#06b6d4", "#0284c7"],
    paletteDark: ["#f472b6", "#a78bfa", "#38bdf8", "#2dd4bf"],
  },
  {
    index: 4,
    id: "zen",
    numeral: "V",
    title: "V · 归寂生光",
    enTitle: "Zen Stillness",
    subtitle: "水纹干涉缓缓扩散，七色光丝重新汇流为澄澈而宁静的纯白之光。",
    refractiveIndex: 1.43,
    dispersionStrength: 0.85,
    accentLight: "#06b6d4",
    accentDark: "#67e8f9",
    paletteLight: ["#06b6d4", "#0284c7", "#94a3b8", "#7c3aed"],
    paletteDark: ["#67e8f9", "#38bdf8", "#cbd5e1", "#a78bfa"],
  },
];

export const SPECTRAL_BANDS: readonly SpectralBand[] = [
  { wavelengthNm: 650, name: "Crimson", colorLight: "#e11d48", colorDark: "#fb7185", iorOffset: -0.048 },
  { wavelengthNm: 605, name: "Amber", colorLight: "#ea580c", colorDark: "#fb923c", iorOffset: -0.032 },
  { wavelengthNm: 575, name: "Gold", colorLight: "#ca8a04", colorDark: "#facc15", iorOffset: -0.016 },
  { wavelengthNm: 525, name: "Emerald", colorLight: "#059669", colorDark: "#34d399", iorOffset: 0.0 },
  { wavelengthNm: 485, name: "Cyan", colorLight: "#06b6d4", colorDark: "#22d3ee", iorOffset: 0.018 },
  { wavelengthNm: 445, name: "Cerulean", colorLight: "#0284c7", colorDark: "#38bdf8", iorOffset: 0.038 },
  { wavelengthNm: 405, name: "Violet", colorLight: "#7c3aed", colorDark: "#a78bfa", iorOffset: 0.058 },
];

const CHAPTER_DURATION_SEC = 9;
const MAX_PRISMS = 6;

export function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

export function normalizeVec(v: Vec2): Vec2 {
  const len = Math.hypot(v.x, v.y);
  if (len <= 1e-9) return { x: 1, y: 0 };
  return { x: v.x / len, y: v.y / len };
}

export function getChapterByIndex(index: number): StoryChapter {
  const count = STORY_CHAPTERS.length;
  const safe = ((Math.trunc(index) % count) + count) % count;
  return STORY_CHAPTERS[safe] ?? STORY_CHAPTERS[0]!;
}

export function getChapterByKey(key: string): StoryChapter | null {
  if (key.length !== 1) return null;
  const code = key.charCodeAt(0) - 49;
  if (code < 0 || code >= STORY_CHAPTERS.length) return null;
  return STORY_CHAPTERS[code] ?? null;
}

/**
 * Exact 2D vector Snell's Law refraction with automatic normal orientation
 * and physical Total Internal Reflection fallback.
 */
export function snellRefract(
  incident: Vec2,
  normal: Vec2,
  n1: number,
  n2: number,
): { dir: Vec2; totalInternalReflection: boolean } {
  const i = normalizeVec(incident);
  let n = normalizeVec(normal);
  let dotIN = i.x * n.x + i.y * n.y;
  if (dotIN > 0) {
    n = { x: -n.x, y: -n.y };
    dotIN = -dotIN;
  }
  const cosI = clamp(-dotIN, 0, 1);
  const eta = Math.max(1e-4, n1) / Math.max(1e-4, n2);
  const sinT2 = eta * eta * Math.max(0, 1 - cosI * cosI);
  if (sinT2 > 1) {
    return {
      dir: normalizeVec({
        x: i.x + 2 * cosI * n.x,
        y: i.y + 2 * cosI * n.y,
      }),
      totalInternalReflection: true,
    };
  }
  const cosT = Math.sqrt(Math.max(0, 1 - sinT2));
  const factor = eta * cosI - cosT;
  return {
    dir: normalizeVec({
      x: eta * i.x + factor * n.x,
      y: eta * i.y + factor * n.y,
    }),
    totalInternalReflection: false,
  };
}

/**
 * Computes the 3 vertices of an equilateral triangular optical crystal prism.
 */
export function computePrismVertices(prism: PrismNode): readonly [Vec2, Vec2, Vec2] {
  const pts: Vec2[] = [];
  for (let k = 0; k < 3; k += 1) {
    const angle = prism.rotation - Math.PI / 2 + (k * Math.PI * 2) / 3;
    pts.push({
      x: prism.x + Math.cos(angle) * prism.radius,
      y: prism.y + Math.sin(angle) * prism.radius,
    });
  }
  return [pts[0]!, pts[1]!, pts[2]!];
}

/**
 * Analytic 2D ray-segment intersection returning hit distance `t`, contact point,
 * and unit perpendicular normal.
 */
export function intersectRaySegment(
  origin: Vec2,
  dir: Vec2,
  a: Vec2,
  b: Vec2,
): { t: number; point: Vec2; normal: Vec2 } | null {
  const d = normalizeVec(dir);
  const ex = b.x - a.x;
  const ey = b.y - a.y;
  const denom = d.x * ey - d.y * ex;
  if (Math.abs(denom) < 1e-8) return null;
  const qpx = a.x - origin.x;
  const qpy = a.y - origin.y;
  const t = (qpx * ey - qpy * ex) / denom;
  const u = (qpx * d.y - qpy * d.x) / denom;
  if (t <= 1e-4 || u < -1e-6 || u > 1 + 1e-6) return null;
  const edgeLen = Math.hypot(ex, ey);
  if (edgeLen <= 1e-8) return null;
  const normal = { x: ey / edgeLen, y: -ex / edgeLen };
  return {
    t,
    point: { x: origin.x + d.x * t, y: origin.y + d.y * t },
    normal,
  };
}

/**
 * Traces a collimated white ray through a triangular crystal prism across all 7 visible
 * spectral bands using two-surface Snell's law + Cauchy dispersion.
 */
export function traceSpectralPrism(
  origin: Vec2,
  dir: Vec2,
  prism: PrismNode,
  dispersionScale: number,
  isDark: boolean,
): RefractedRayPath[] {
  const unitDir = normalizeVec(dir);
  const [v0, v1, v2] = computePrismVertices(prism);
  const edges: readonly (readonly [Vec2, Vec2])[] = [
    [v0, v1],
    [v1, v2],
    [v2, v0],
  ];

  let entryHit: { t: number; point: Vec2; normal: Vec2; edgeIdx: number } | null = null;
  for (let i = 0; i < edges.length; i += 1) {
    const edge = edges[i]!;
    const hit = intersectRaySegment(origin, unitDir, edge[0], edge[1]);
    if (hit && (!entryHit || hit.t < entryHit.t)) {
      entryHit = { ...hit, edgeIdx: i };
    }
  }
  if (!entryHit) return [];

  const safeDisp = clamp(dispersionScale, 0.2, 2.5);
  const paths: RefractedRayPath[] = [];

  for (const band of SPECTRAL_BANDS) {
    const glassIor = clamp(prism.ior + band.iorOffset * safeDisp, 1.08, 2.25);
    const enter = snellRefract(unitDir, entryHit.normal, 1.0, glassIor);
    let curOrigin: Vec2 = {
      x: entryHit.point.x + enter.dir.x * 0.25,
      y: entryHit.point.y + enter.dir.y * 0.25,
    };
    let curDir = enter.dir;
    let lastEdge = entryHit.edgeIdx;
    let exitPoint = entryHit.point;
    let exitDir = curDir;
    let internalBounces = 0;
    let hadTir = false;

    for (let bounce = 0; bounce < 3; bounce += 1) {
      let bestHit: { t: number; point: Vec2; normal: Vec2; edgeIdx: number } | null = null;
      for (let i = 0; i < edges.length; i += 1) {
        if (i === lastEdge) continue;
        const edge = edges[i]!;
        const hit = intersectRaySegment(curOrigin, curDir, edge[0], edge[1]);
        if (hit && (!bestHit || hit.t < bestHit.t)) {
          bestHit = { ...hit, edgeIdx: i };
        }
      }
      if (!bestHit) break;
      exitPoint = bestHit.point;
      const leave = snellRefract(curDir, bestHit.normal, glassIor, 1.0);
      if (!leave.totalInternalReflection) {
        exitDir = leave.dir;
        break;
      }
      hadTir = true;
      internalBounces += 1;
      lastEdge = bestHit.edgeIdx;
      curDir = leave.dir;
      curOrigin = {
        x: bestHit.point.x + curDir.x * 0.25,
        y: bestHit.point.y + curDir.y * 0.25,
      };
      exitDir = leave.dir;
    }

    paths.push({
      wavelengthNm: band.wavelengthNm,
      color: isDark ? band.colorDark : band.colorLight,
      entryPoint: entryHit.point,
      exitPoint,
      exitDir,
      internalBounces,
      totalInternalReflection: hadTir,
    });
  }

  return paths;
}

export function createDefaultPrisms(width: number, height: number): PrismNode[] {
  const w = Math.max(320, width);
  const h = Math.max(240, height);
  const scale = clamp(Math.min(w, h) / 700, 0.72, 1.25);
  return [
    {
      id: "prism-primary",
      x: w * 0.45,
      y: h * 0.49,
      radius: 76 * scale,
      rotation: 0.22,
      ior: 1.46,
    },
    {
      id: "prism-upper",
      x: w * 0.70,
      y: h * 0.34,
      radius: 52 * scale,
      rotation: -0.34,
      ior: 1.50,
    },
    {
      id: "prism-lower",
      x: w * 0.72,
      y: h * 0.67,
      radius: 48 * scale,
      rotation: 0.48,
      ior: 1.44,
    },
  ];
}

function pointInPrism(px: number, py: number, prism: PrismNode): boolean {
  return Math.hypot(px - prism.x, py - prism.y) <= prism.radius * 0.96;
}

interface EngineController {
  setChapter(index: number): void;
  setAutoPlay(next: boolean): void;
  setAutoOrbit(next: boolean): void;
  setDispersion(next: number): void;
  setBeamAngle(deg: number): void;
  setDarkMode(isDark: boolean): void;
  pulse(x?: number, y?: number): void;
  resetPrisms(): void;
  pointerDown(x: number, y: number, shiftKey: boolean): void;
  pointerMove(x: number, y: number): void;
  pointerUp(): void;
  dispose(): void;
}

function mountOpticalEngine(
  canvas: HTMLCanvasElement,
  initial: {
    isDark: boolean;
    lowPower: boolean;
    reducedMotion: boolean;
    chapterIndex: number;
    autoPlay: boolean;
    autoOrbit: boolean;
    dispersion: number;
    beamAngleDeg: number;
  },
  onHudChange: (patch: Partial<GalleryHudState>) => void,
): EngineController {
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    return {
      setChapter() {},
      setAutoPlay() {},
      setAutoOrbit() {},
      setDispersion() {},
      setBeamAngle() {},
      setDarkMode() {},
      pulse() {},
      resetPrisms() {},
      pointerDown() {},
      pointerMove() {},
      pointerUp() {},
      dispose() {},
    };
  }

  let width = 960;
  let height = 620;
  let dpr = 1;
  let isDark = initial.isDark;
  const lowPower = initial.lowPower;
  const reducedMotion = initial.reducedMotion;

  let chapterIndex = initial.chapterIndex;
  let autoPlay = initial.autoPlay && !reducedMotion;
  let autoOrbit = initial.autoOrbit && !reducedMotion;
  let dispersion = initial.dispersion;
  let beamAngleDeg = initial.beamAngleDeg;
  let prisms = createDefaultPrisms(width, height);
  let nextPrismSeq = 4;

  const pulses: PulseWave[] = [];
  const pointer: Vec2 = { x: width * 0.56, y: height * 0.44 };
  let draggingId: string | null = null;
  let dragOffset: Vec2 = { x: 0, y: 0 };

  let rafId = 0;
  let disposed = false;
  let simTime = 0;
  let chapterElapsed = 0;
  let lastFrameMs = 0;
  let lastProgressReport = 0;

  const resize = () => {
    const rect = canvas.getBoundingClientRect();
    const nextW = Math.max(320, Math.round(rect.width || 960));
    const nextH = Math.max(240, Math.round(rect.height || 620));
    const scaleX = nextW / Math.max(1, width);
    const scaleY = nextH / Math.max(1, height);
    const hadLayout = width > 0 && height > 0;
    width = nextW;
    height = nextH;
    dpr = typeof window !== "undefined" ? Math.min(lowPower ? 1 : 2, window.devicePixelRatio || 1) : 1;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    if (hadLayout) {
      prisms = prisms.map((p) => ({
        ...p,
        x: clamp(p.x * scaleX, 70, width - 70),
        y: clamp(p.y * scaleY, 70, height - 70),
      }));
    } else {
      prisms = createDefaultPrisms(width, height);
    }
    renderFrame();
  };

  const drawBackdrop = (chapter: StoryChapter) => {
    const bg = ctx.createLinearGradient(0, 0, width, height);
    if (isDark) {
      bg.addColorStop(0, "#060912");
      bg.addColorStop(0.45, "#0a0e18");
      bg.addColorStop(1, "#0f1526");
    } else {
      bg.addColorStop(0, "#f2f8ff");
      bg.addColorStop(0.5, "#f7faff");
      bg.addColorStop(1, "#edf5fe");
    }
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, width, height);

    // Subtle atmospheric corner aura tinted by active chapter
    const pal = isDark ? chapter.paletteDark : chapter.paletteLight;
    const spots: readonly [number, number, number, string, number][] = [
      [width * 0.16, height * 0.22, Math.max(width, height) * 0.42, pal[0], isDark ? 0.17 : 0.11],
      [width * 0.84, height * 0.78, Math.max(width, height) * 0.46, pal[1], isDark ? 0.16 : 0.10],
      [width * 0.76, height * 0.20, Math.max(width, height) * 0.34, pal[3], isDark ? 0.12 : 0.08],
    ];
    for (const [cx, cy, r, hex, alpha] of spots) {
      const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
      grad.addColorStop(0, hex);
      grad.addColorStop(1, "rgba(0,0,0,0)");
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, width, height);
      ctx.restore();
    }
  };

  const drawBauhausChapter = (t: number) => {
    // Architectural drafting grid
    ctx.save();
    ctx.strokeStyle = isDark ? "rgba(148,185,235,0.08)" : "rgba(19,25,38,0.06)";
    ctx.lineWidth = 1;
    const step = 48;
    ctx.beginPath();
    for (let x = step; x < width; x += step) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
    }
    for (let y = step; y < height; y += step) {
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
    }
    ctx.stroke();

    // Primary Bauhaus geometric light constructs
    const shiftX = Math.sin(t * 0.45) * 18;
    const shiftY = Math.cos(t * 0.35) * 12;

    // Luminous Bauhaus golden arc
    ctx.beginPath();
    ctx.arc(width * 0.24 + shiftX, height * 0.56 + shiftY, Math.min(width, height) * 0.24, 0, Math.PI * 2);
    ctx.fillStyle = isDark ? "rgba(250,204,21,0.08)" : "rgba(234,179,8,0.11)";
    ctx.fill();
    ctx.strokeStyle = isDark ? "rgba(250,204,21,0.34)" : "rgba(202,138,4,0.34)";
    ctx.lineWidth = 1.4;
    ctx.stroke();

    // Diagonal gallery skylight column
    ctx.beginPath();
    ctx.moveTo(width * 0.08, 0);
    ctx.lineTo(width * 0.34, 0);
    ctx.lineTo(width * 0.62, height);
    ctx.lineTo(width * 0.36, height);
    ctx.closePath();
    const shaft = ctx.createLinearGradient(width * 0.14, 0, width * 0.56, height);
    shaft.addColorStop(0, isDark ? "rgba(56,189,248,0.14)" : "rgba(2,132,199,0.09)");
    shaft.addColorStop(0.55, isDark ? "rgba(244,114,182,0.06)" : "rgba(219,39,119,0.05)");
    shaft.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = shaft;
    ctx.fill();

    // Floating crisp Bauhaus square plate
    const sqSize = Math.min(width, height) * 0.16;
    ctx.translate(width * 0.78 - shiftX * 0.7, height * 0.28 + shiftY * 0.6);
    ctx.rotate(Math.sin(t * 0.28) * 0.12 + 0.18);
    ctx.fillStyle = isDark ? "rgba(244,114,182,0.10)" : "rgba(219,39,119,0.09)";
    ctx.strokeStyle = isDark ? "rgba(244,114,182,0.44)" : "rgba(219,39,119,0.36)";
    ctx.lineWidth = 1.4;
    ctx.fillRect(-sqSize * 0.5, -sqSize * 0.5, sqSize, sqSize);
    ctx.strokeRect(-sqSize * 0.5, -sqSize * 0.5, sqSize, sqSize);
    ctx.restore();
  };

  const drawSwissChapter = (t: number) => {
    ctx.save();
    // Swiss International Typographic hairline frame + modular column rules
    const padX = 44;
    const padY = 82;
    ctx.strokeStyle = isDark ? "rgba(148,185,235,0.16)" : "rgba(19,25,38,0.12)";
    ctx.lineWidth = 1;
    ctx.strokeRect(padX, padY, width - padX * 2, height - padY * 2);

    // Kinetic optical magnetic vector needle field reacting to pointer & prisms
    const cols = lowPower ? 12 : 18;
    const rows = lowPower ? 7 : 10;
    const cellW = (width - padX * 2) / cols;
    const cellH = (height - padY * 2) / rows;
    const primary = prisms[0];

    for (let r = 0; r <= rows; r += 1) {
      for (let c = 0; c <= cols; c += 1) {
        const gx = padX + c * cellW;
        const gy = padY + r * cellH;
        const dxP = pointer.x - gx;
        const dyP = pointer.y - gy;
        const distP = Math.hypot(dxP, dyP);
        let ang = Math.atan2(dyP, dxP);
        if (primary) {
          const dxC = primary.x - gx;
          const dyC = primary.y - gy;
          const distC = Math.hypot(dxC, dyC);
          if (distC < distP) {
            ang = Math.atan2(dyC, dxC) + Math.sin(t * 0.9 + distC * 0.015) * 0.25;
          }
        }
        const proximity = clamp(1 - Math.min(distP, 260) / 260, 0, 1);
        const halfLen = 6 + proximity * 9;
        ctx.strokeStyle =
          proximity > 0.35
            ? isDark
              ? `rgba(56,189,248,${0.25 + proximity * 0.55})`
              : `rgba(2,132,199,${0.24 + proximity * 0.55})`
            : isDark
              ? "rgba(148,185,235,0.16)"
              : "rgba(19,25,38,0.14)";
        ctx.lineWidth = 1 + proximity * 0.9;
        ctx.beginPath();
        ctx.moveTo(gx - Math.cos(ang) * halfLen, gy - Math.sin(ang) * halfLen);
        ctx.lineTo(gx + Math.cos(ang) * halfLen, gy + Math.sin(ang) * halfLen);
        ctx.stroke();
      }
    }

    // Concentric goniometer rings around primary prism
    if (primary) {
      ctx.strokeStyle = isDark ? "rgba(167,139,250,0.32)" : "rgba(124,58,237,0.24)";
      ctx.setLineDash([4, 6]);
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.arc(primary.x, primary.y, primary.radius * 1.65, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.restore();
  };

  const drawOpticalChapter = (t: number) => {
    ctx.save();
    // Subtle translucent caustic light arcs sweeping behind prisms
    const waveCount = lowPower ? 3 : 5;
    for (let i = 0; i < waveCount; i += 1) {
      const ratio = i / waveCount;
      const yBase = height * (0.24 + ratio * 0.52);
      ctx.beginPath();
      for (let x = 0; x <= width; x += 28) {
        const nx = x / width;
        const y =
          yBase +
          Math.sin(nx * 5.2 + t * (0.55 + ratio * 0.25) + i * 1.4) * 26 +
          Math.cos(nx * 2.8 - t * 0.35 + i) * 14;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      const band = SPECTRAL_BANDS[(i * 2) % SPECTRAL_BANDS.length]!;
      ctx.strokeStyle = isDark ? band.colorDark : band.colorLight;
      ctx.globalAlpha = isDark ? 0.14 : 0.10;
      ctx.lineWidth = 16 - i * 2;
      ctx.stroke();
    }

    // Subtle calibration horizon hairline
    ctx.globalAlpha = isDark ? 0.16 : 0.10;
    ctx.strokeStyle = isDark ? "#38bdf8" : "#0284c7";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(32, height * 0.5);
    ctx.lineTo(width - 32, height * 0.5);
    ctx.stroke();
    ctx.restore();
  };

  const drawCyberChapter = (t: number) => {
    ctx.save();
    const layers = lowPower ? 4 : 6;
    const colors = isDark
      ? ["#38bdf8", "#22d3ee", "#a78bfa", "#f472b6", "#818cf8", "#2dd4bf"]
      : ["#0284c7", "#06b6d4", "#7c3aed", "#db2777", "#2563eb", "#0d9488"];

    ctx.globalCompositeOperation = isDark ? "screen" : "source-over";
    for (let i = 0; i < layers; i += 1) {
      const base = height * (0.20 + (i / (layers - 1)) * 0.60);
      ctx.beginPath();
      for (let x = 0; x <= width; x += 20) {
        const nx = x / width;
        let y =
          base +
          Math.sin(nx * 6.4 + t * (0.85 + i * 0.12) + i * 0.9) * 34 +
          Math.cos(nx * 3.1 - t * 0.6 + i * 1.7) * 18;
        // Gravitational/optical deflection around every placed prism
        for (const p of prisms) {
          const dx = x - p.x;
          const dy = y - p.y;
          const dist = Math.hypot(dx, dy);
          if (dist < p.radius * 2.4 && dist > 1) {
            const push = (1 - dist / (p.radius * 2.4)) * 32;
            y += (dy / dist) * push;
          }
        }
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = colors[i % colors.length]!;
      ctx.globalAlpha = isDark ? 0.34 : 0.22;
      ctx.lineWidth = 2.4;
      ctx.stroke();
    }

    // Harmonic resonance rings around each prism
    for (const p of prisms) {
      for (let k = 1; k <= 2; k += 1) {
        const r = p.radius * (1.2 + k * 0.45) + Math.sin(t * 2 + k) * 6;
        ctx.beginPath();
        ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
        ctx.strokeStyle = k === 1 ? (isDark ? "#38bdf8" : "#0284c7") : isDark ? "#f472b6" : "#db2777";
        ctx.globalAlpha = isDark ? 0.24 : 0.16;
        ctx.lineWidth = 1.2;
        ctx.stroke();
      }
    }
    ctx.restore();
  };

  const drawZenChapter = (t: number) => {
    ctx.save();
    // Concentric still-water caustic ripples expanding peacefully from every prism
    const ringCount = lowPower ? 3 : 5;
    for (const p of prisms) {
      for (let rIdx = 0; rIdx < ringCount; rIdx += 1) {
        const phase = ((t * 0.16 + rIdx / ringCount) % 1 + 1) % 1;
        const radius = p.radius * 0.8 + phase * Math.min(width, height) * 0.38;
        const alpha = (1 - phase) * Math.sin(phase * Math.PI) * (isDark ? 0.34 : 0.22);
        ctx.beginPath();
        ctx.arc(p.x, p.y, radius, 0, Math.PI * 2);
        ctx.strokeStyle = isDark ? "#67e8f9" : "#0284c7";
        ctx.globalAlpha = alpha;
        ctx.lineWidth = 1.25;
        ctx.stroke();
      }
    }

    // Pure white-light synthesis halo on the right focal anchor
    const focalX = width * 0.82;
    const focalY = height * 0.50;
    const breath = 1 + Math.sin(t * 0.9) * 0.08;
    const halo = ctx.createRadialGradient(focalX, focalY, 4, focalX, focalY, 150 * breath);
    if (isDark) {
      halo.addColorStop(0, "rgba(255,255,255,0.68)");
      halo.addColorStop(0.35, "rgba(186,230,253,0.22)");
      halo.addColorStop(1, "rgba(56,189,248,0)");
    } else {
      halo.addColorStop(0, "rgba(255,255,255,0.96)");
      halo.addColorStop(0.45, "rgba(6,182,212,0.16)");
      halo.addColorStop(1, "rgba(2,132,199,0)");
    }
    ctx.globalAlpha = 1;
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(focalX, focalY, 150 * breath, 0, Math.PI * 2);
    ctx.fill();

    // Reverse spectral threads recombining into pure incandescent white light
    for (let i = 0; i < SPECTRAL_BANDS.length; i += 1) {
      const band = SPECTRAL_BANDS[i]!;
      const spread = (i - 3) * 32;
      ctx.beginPath();
      ctx.moveTo(0, height * 0.5 + spread);
      ctx.bezierCurveTo(
        width * 0.32,
        height * 0.5 + spread * 0.85 + Math.sin(t + i * 0.5) * 14,
        width * 0.62,
        height * 0.5 + spread * 0.18,
        focalX,
        focalY,
      );
      ctx.strokeStyle = isDark ? band.colorDark : band.colorLight;
      ctx.globalAlpha = isDark ? 0.28 : 0.22;
      ctx.lineWidth = 1.7;
      ctx.stroke();
    }
    ctx.restore();
  };

  const drawPhysicalOptics = (chapter: StoryChapter, t: number) => {
    const primary = prisms[0];
    if (!primary) return;

    const orbitOffset = autoOrbit ? Math.sin(t * 0.55) * 14 : 0;
    const effectiveDeg = clamp(beamAngleDeg + orbitOffset, -32, 32);
    const rad = (effectiveDeg * Math.PI) / 180;
    const beamDir = normalizeVec({ x: Math.cos(rad), y: Math.sin(rad) });

    // Aim primary white light source directly through the primary prism center
    const beamDist = Math.max(width, height) * 0.65;
    const beamOrigin: Vec2 = {
      x: primary.x - beamDir.x * beamDist,
      y: primary.y - beamDir.y * beamDist,
    };

    const dispScale = dispersion * chapter.dispersionStrength;

    // Sort prisms by projection along beam direction so rays enter naturally
    const activeBeams: Array<{ origin: Vec2; dir: Vec2; weight: number }> = [
      { origin: beamOrigin, dir: beamDir, weight: 1.0 },
    ];

    // Secondary delicate probe ray aimed at secondary prisms
    for (let idx = 1; idx < prisms.length; idx += 1) {
      const target = prisms[idx]!;
      const subDir = normalizeVec({
        x: target.x - beamOrigin.x,
        y: target.y - beamOrigin.y,
      });
      activeBeams.push({ origin: beamOrigin, dir: subDir, weight: 0.56 });
    }

    ctx.save();
    for (const ray of activeBeams) {
      // Find first intersected prism along this ray
      let closestPrism: PrismNode | null = null;
      let closestDist = Infinity;
      let closestEntry: Vec2 | null = null;
      let closestPaths: RefractedRayPath[] = [];

      for (const p of prisms) {
        const traced = traceSpectralPrism(ray.origin, ray.dir, p, dispScale, isDark);
        if (traced.length > 0) {
          const entry = traced[0]!.entryPoint;
          const dist = Math.hypot(entry.x - ray.origin.x, entry.y - ray.origin.y);
          if (dist < closestDist) {
            closestDist = dist;
            closestPrism = p;
            closestEntry = entry;
            closestPaths = traced;
          }
        }
      }

      if (!closestPrism || !closestEntry) continue;

      // Draw incoming collimated white light ray
      ctx.save();
      ctx.lineCap = "round";
      const inGrad = ctx.createLinearGradient(ray.origin.x, ray.origin.y, closestEntry.x, closestEntry.y);
      if (isDark) {
        inGrad.addColorStop(0, "rgba(186,230,253,0)");
        inGrad.addColorStop(0.55, `rgba(224,242,254,${0.55 * ray.weight})`);
        inGrad.addColorStop(1, `rgba(255,255,255,${0.96 * ray.weight})`);
      } else {
        inGrad.addColorStop(0, "rgba(2,132,199,0)");
        inGrad.addColorStop(0.5, `rgba(2,132,199,${0.32 * ray.weight})`);
        inGrad.addColorStop(1, `rgba(19,25,38,${0.72 * ray.weight})`);
      }
      ctx.strokeStyle = inGrad;
      ctx.lineWidth = 8 * ray.weight;
      ctx.globalAlpha = isDark ? 0.32 : 0.22;
      ctx.beginPath();
      ctx.moveTo(ray.origin.x, ray.origin.y);
      ctx.lineTo(closestEntry.x, closestEntry.y);
      ctx.stroke();

      ctx.globalAlpha = 0.95 * ray.weight;
      ctx.strokeStyle = isDark ? "#ffffff" : "#0284c7";
      ctx.lineWidth = 2.2 * ray.weight;
      ctx.beginPath();
      ctx.moveTo(ray.origin.x, ray.origin.y);
      ctx.lineTo(closestEntry.x, closestEntry.y);
      ctx.stroke();
      ctx.restore();

      // Draw fanned spectral dispersion ribbons + internal crystal paths
      const exitLength = Math.max(width, height) * 1.15;
      ctx.save();
      ctx.globalCompositeOperation = isDark ? "screen" : "source-over";
      for (const bandPath of closestPaths) {
        const farPoint: Vec2 = {
          x: bandPath.exitPoint.x + bandPath.exitDir.x * exitLength,
          y: bandPath.exitPoint.y + bandPath.exitDir.y * exitLength,
        };

        // Internal refracted thread inside glass
        ctx.strokeStyle = bandPath.color;
        ctx.globalAlpha = (isDark ? 0.52 : 0.40) * ray.weight;
        ctx.lineWidth = 2.2 * ray.weight;
        ctx.beginPath();
        ctx.moveTo(bandPath.entryPoint.x, bandPath.entryPoint.y);
        ctx.lineTo(bandPath.exitPoint.x, bandPath.exitPoint.y);
        ctx.stroke();

        // Outer dispersed volumetric spectral beam
        const outGrad = ctx.createLinearGradient(
          bandPath.exitPoint.x,
          bandPath.exitPoint.y,
          farPoint.x,
          farPoint.y,
        );
        outGrad.addColorStop(0, bandPath.color);
        outGrad.addColorStop(0.55, bandPath.color);
        outGrad.addColorStop(1, "rgba(0,0,0,0)");

        // Soft bloom veil
        ctx.strokeStyle = outGrad;
        ctx.globalAlpha = (isDark ? 0.24 : 0.16) * ray.weight;
        ctx.lineWidth = 15 * ray.weight;
        ctx.beginPath();
        ctx.moveTo(bandPath.exitPoint.x, bandPath.exitPoint.y);
        ctx.lineTo(farPoint.x, farPoint.y);
        ctx.stroke();

        // Crisp optical core filament
        ctx.globalAlpha = (isDark ? 0.86 : 0.72) * ray.weight;
        ctx.lineWidth = 2.2 * ray.weight;
        ctx.beginPath();
        ctx.moveTo(bandPath.exitPoint.x, bandPath.exitPoint.y);
        ctx.lineTo(farPoint.x, farPoint.y);
        ctx.stroke();
      }

      // Entry contact specular flash
      const spark = ctx.createRadialGradient(
        closestEntry.x,
        closestEntry.y,
        0,
        closestEntry.x,
        closestEntry.y,
        16 * ray.weight,
      );
      spark.addColorStop(0, isDark ? "rgba(255,255,255,0.95)" : "rgba(255,255,255,0.98)");
      spark.addColorStop(0.45, isDark ? "rgba(56,189,248,0.45)" : "rgba(2,132,199,0.34)");
      spark.addColorStop(1, "rgba(0,0,0,0)");
      ctx.globalAlpha = 1;
      ctx.fillStyle = spark;
      ctx.beginPath();
      ctx.arc(closestEntry.x, closestEntry.y, 16 * ray.weight, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  };

  const drawPrisms = (t: number) => {
    for (let idx = 0; idx < prisms.length; idx += 1) {
      const prism = prisms[idx]!;
      const [v0, v1, v2] = computePrismVertices(prism);
      const isDragged = draggingId === prism.id;

      ctx.save();
      // Soft crystal shadow / aura
      ctx.beginPath();
      ctx.moveTo(v0.x, v0.y);
      ctx.lineTo(v1.x, v1.y);
      ctx.lineTo(v2.x, v2.y);
      ctx.closePath();

      const bodyGrad = ctx.createLinearGradient(v0.x, v0.y, v2.x, v2.y);
      if (isDark) {
        bodyGrad.addColorStop(0, "rgba(56,189,248,0.24)");
        bodyGrad.addColorStop(0.5, "rgba(15,23,42,0.68)");
        bodyGrad.addColorStop(1, "rgba(244,114,182,0.24)");
      } else {
        bodyGrad.addColorStop(0, "rgba(255,255,255,0.88)");
        bodyGrad.addColorStop(0.52, "rgba(224,242,254,0.60)");
        bodyGrad.addColorStop(1, "rgba(245,208,254,0.50)");
      }
      ctx.fillStyle = bodyGrad;
      ctx.fill();

      // Internal facet planes meeting at prism centroid
      const facetAlpha = isDark ? 0.16 : 0.34;
      ctx.beginPath();
      ctx.moveTo(v0.x, v0.y);
      ctx.lineTo(v1.x, v1.y);
      ctx.lineTo(prism.x, prism.y);
      ctx.closePath();
      ctx.fillStyle = isDark ? `rgba(186,230,253,${facetAlpha})` : `rgba(255,255,255,${facetAlpha + 0.18})`;
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(v1.x, v1.y);
      ctx.lineTo(v2.x, v2.y);
      ctx.lineTo(prism.x, prism.y);
      ctx.closePath();
      ctx.fillStyle = isDark ? `rgba(244,114,182,${facetAlpha * 0.9})` : `rgba(219,39,119,${facetAlpha * 0.25})`;
      ctx.fill();

      // Iridescent beveled outer rim
      const rimGrad = ctx.createLinearGradient(v0.x, v0.y, v1.x, v1.y);
      if (isDark) {
        rimGrad.addColorStop(0, "#e0f2fe");
        rimGrad.addColorStop(0.45, "#38bdf8");
        rimGrad.addColorStop(0.75, "#a78bfa");
        rimGrad.addColorStop(1, "#f472b6");
      } else {
        rimGrad.addColorStop(0, "#0284c7");
        rimGrad.addColorStop(0.45, "#06b6d4");
        rimGrad.addColorStop(0.75, "#7c3aed");
        rimGrad.addColorStop(1, "#db2777");
      }
      ctx.beginPath();
      ctx.moveTo(v0.x, v0.y);
      ctx.lineTo(v1.x, v1.y);
      ctx.lineTo(v2.x, v2.y);
      ctx.closePath();
      ctx.strokeStyle = rimGrad;
      ctx.lineWidth = isDragged ? 2.8 : 1.9;
      ctx.stroke();

      // Internal crystal spine ribs
      ctx.strokeStyle = isDark ? "rgba(224,242,254,0.48)" : "rgba(255,255,255,0.85)";
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(v0.x, v0.y);
      ctx.lineTo(prism.x, prism.y);
      ctx.lineTo(v1.x, v1.y);
      ctx.moveTo(prism.x, prism.y);
      ctx.lineTo(v2.x, v2.y);
      ctx.stroke();

      // Subtle floating apex shimmer dot
      const pulse = 0.55 + 0.45 * Math.sin(t * 2.4 + idx * 1.9);
      ctx.fillStyle = isDark ? `rgba(224,242,254,${0.55 + pulse * 0.4})` : `rgba(255,255,255,${0.75 + pulse * 0.25})`;
      ctx.beginPath();
      ctx.arc(v0.x, v0.y, 2.6 + pulse * 1.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  };

  const drawPulses = (t: number) => {
    for (let i = pulses.length - 1; i >= 0; i -= 1) {
      const wave = pulses[i]!;
      const age = t - wave.bornAt;
      if (age > 2.4) {
        pulses.splice(i, 1);
        continue;
      }
      const p = clamp(age / 2.4, 0, 1);
      const radius = 14 + p * Math.min(width, height) * 0.52;
      const alpha = (1 - p) * (1 - p) * (isDark ? 0.65 : 0.48);
      ctx.save();
      for (let c = 0; c < 3; c += 1) {
        const band = SPECTRAL_BANDS[(c * 2 + Math.floor(wave.hueShift)) % SPECTRAL_BANDS.length]!;
        ctx.beginPath();
        ctx.arc(wave.x, wave.y, radius + (c - 1) * 4.5, 0, Math.PI * 2);
        ctx.strokeStyle = isDark ? band.colorDark : band.colorLight;
        ctx.globalAlpha = alpha * (1 - c * 0.16);
        ctx.lineWidth = 2.0 - c * 0.4;
        ctx.stroke();
      }
      ctx.restore();
    }
  };

  const renderFrame = () => {
    const chapter = getChapterByIndex(chapterIndex);
    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    drawBackdrop(chapter);

    if (chapter.id === "bauhaus") drawBauhausChapter(simTime);
    else if (chapter.id === "swiss") drawSwissChapter(simTime);
    else if (chapter.id === "optical") drawOpticalChapter(simTime);
    else if (chapter.id === "cyber") drawCyberChapter(simTime);
    else drawZenChapter(simTime);

    drawPhysicalOptics(chapter, simTime);
    drawPrisms(simTime);
    drawPulses(simTime);
    ctx.restore();
  };

  const tick = (nowMs: number) => {
    if (disposed) return;
    const dt = lastFrameMs > 0 ? Math.min(0.05, (nowMs - lastFrameMs) / 1000) : 1 / 60;
    lastFrameMs = nowMs;

    if (!reducedMotion) {
      simTime += dt;
      // Gentle living breathing rotation on non-dragged prisms
      for (let i = 0; i < prisms.length; i += 1) {
        const p = prisms[i]!;
        if (p.id !== draggingId) {
          p.rotation += dt * (i % 2 === 0 ? 0.065 : -0.055);
        }
      }
      if (autoPlay) {
        chapterElapsed += dt;
        if (chapterElapsed >= CHAPTER_DURATION_SEC) {
          chapterElapsed = 0;
          chapterIndex = (chapterIndex + 1) % STORY_CHAPTERS.length;
          onHudChange({ chapterIndex, storyProgress: 0 });
        } else if (nowMs - lastProgressReport > 140) {
          lastProgressReport = nowMs;
          onHudChange({ storyProgress: clamp(chapterElapsed / CHAPTER_DURATION_SEC, 0, 1) });
        }
      }
    }

    renderFrame();

    if (!reducedMotion || pulses.length > 0 || draggingId !== null) {
      rafId = requestAnimationFrame(tick);
    } else {
      rafId = 0;
    }
  };

  const wake = () => {
    if (disposed || rafId !== 0 || typeof requestAnimationFrame === "undefined") return;
    lastFrameMs = 0;
    rafId = requestAnimationFrame(tick);
  };

  const ro =
    typeof ResizeObserver !== "undefined"
      ? new ResizeObserver(() => resize())
      : null;
  ro?.observe(canvas);
  resize();
  wake();

  return {
    setChapter(index: number) {
      chapterIndex = getChapterByIndex(index).index;
      chapterElapsed = 0;
      const primary = prisms[0];
      if (primary) {
        pulses.push({ x: primary.x, y: primary.y, bornAt: simTime, hueShift: chapterIndex });
      }
      onHudChange({ chapterIndex, storyProgress: 0 });
      renderFrame();
      wake();
    },
    setAutoPlay(next: boolean) {
      autoPlay = next && !reducedMotion;
      chapterElapsed = 0;
      onHudChange({ autoPlay, storyProgress: 0 });
      wake();
    },
    setAutoOrbit(next: boolean) {
      autoOrbit = next && !reducedMotion;
      onHudChange({ autoOrbit });
      renderFrame();
      wake();
    },
    setDispersion(next: number) {
      dispersion = clamp(next, 0.4, 2.2);
      onHudChange({ dispersion });
      renderFrame();
    },
    setBeamAngle(deg: number) {
      beamAngleDeg = clamp(deg, -28, 28);
      onHudChange({ beamAngleDeg });
      renderFrame();
    },
    setDarkMode(nextDark: boolean) {
      isDark = nextDark;
      renderFrame();
    },
    pulse(x?: number, y?: number) {
      const target = prisms[0];
      const px = typeof x === "number" ? x : (target?.x ?? width * 0.5);
      const py = typeof y === "number" ? y : (target?.y ?? height * 0.5);
      pulses.push({ x: px, y: py, bornAt: simTime, hueShift: chapterIndex + pulses.length });
      renderFrame();
      wake();
    },
    resetPrisms() {
      prisms = createDefaultPrisms(width, height);
      draggingId = null;
      pulses.push({ x: width * 0.45, y: height * 0.49, bornAt: simTime, hueShift: 2 });
      onHudChange({ prismCount: prisms.length });
      renderFrame();
      wake();
    },
    pointerDown(x: number, y: number, shiftKey: boolean) {
      pointer.x = x;
      pointer.y = y;
      // Check topmost prism first
      for (let i = prisms.length - 1; i >= 0; i -= 1) {
        const p = prisms[i]!;
        if (pointInPrism(x, y, p)) {
          if (shiftKey && prisms.length > 1) {
            prisms.splice(i, 1);
            pulses.push({ x: p.x, y: p.y, bornAt: simTime, hueShift: i });
            onHudChange({ prismCount: prisms.length });
            renderFrame();
            wake();
            return;
          }
          draggingId = p.id;
          dragOffset = { x: p.x - x, y: p.y - y };
          wake();
          return;
        }
      }
      // Empty space click -> place a new interactive optical prism!
      const scale = clamp(Math.min(width, height) / 720, 0.72, 1.15);
      const created: PrismNode = {
        id: `prism-${nextPrismSeq++}`,
        x: clamp(x, 60, width - 60),
        y: clamp(y, 68, height - 68),
        radius: (46 + (nextPrismSeq % 3) * 8) * scale,
        rotation: ((nextPrismSeq * 0.618) % 1) * Math.PI * 2,
        ior: 1.44 + (nextPrismSeq % 3) * 0.03,
      };
      if (prisms.length >= MAX_PRISMS) {
        prisms.splice(1, 1);
      }
      prisms.push(created);
      pulses.push({ x: created.x, y: created.y, bornAt: simTime, hueShift: nextPrismSeq });
      onHudChange({ prismCount: prisms.length });
      renderFrame();
      wake();
    },
    pointerMove(x: number, y: number) {
      pointer.x = x;
      pointer.y = y;
      if (draggingId) {
        const target = prisms.find((p) => p.id === draggingId);
        if (target) {
          target.x = clamp(x + dragOffset.x, 54, width - 54);
          target.y = clamp(y + dragOffset.y, 64, height - 64);
          renderFrame();
        }
      } else if (reducedMotion) {
        renderFrame();
      }
    },
    pointerUp() {
      draggingId = null;
    },
    dispose() {
      disposed = true;
      if (rafId !== 0 && typeof cancelAnimationFrame !== "undefined") {
        cancelAnimationFrame(rafId);
      }
      rafId = 0;
      ro?.disconnect();
    },
  };
}

export function PrismGallery(props: PrismGalleryProps) {
  const embedded = Boolean(props.embedded);
  const propDark = Boolean(props.isDark);
  const lowPower = Boolean(props.lowPower);
  const reducedMotion = Boolean(props.reducedMotion);

  const dialogRef = React.useRef<HTMLDialogElement>(null);
  const canvasRef = React.useRef<HTMLCanvasElement>(null);
  const engineRef = React.useRef<EngineController | null>(null);

  const [active, setActive] = React.useState(false);
  const [hud, setHud] = React.useState<GalleryHudState>({
    chapterIndex: 2,
    prismCount: 3,
    autoPlay: true,
    autoOrbit: true,
    dispersion: 1.15,
    beamAngleDeg: -10,
    darkOverride: null,
    storyProgress: 0,
  });

  const effectiveDark = hud.darkOverride ?? propDark;
  const activeChapter = getChapterByIndex(hud.chapterIndex);

  React.useEffect(() => {
    if (!active || !canvasRef.current || typeof window === "undefined") return;
    const controller = mountOpticalEngine(
      canvasRef.current,
      {
        isDark: effectiveDark,
        lowPower,
        reducedMotion,
        chapterIndex: hud.chapterIndex,
        autoPlay: hud.autoPlay,
        autoOrbit: hud.autoOrbit,
        dispersion: hud.dispersion,
        beamAngleDeg: hud.beamAngleDeg,
      },
      (patch) => setHud((prev) => ({ ...prev, ...patch })),
    );
    engineRef.current = controller;
    return () => {
      controller.dispose();
      engineRef.current = null;
    };
  }, [active, lowPower, reducedMotion]);

  React.useEffect(() => {
    engineRef.current?.setDarkMode(effectiveDark);
  }, [effectiveDark]);

  const openExhibition = () => {
    dialogRef.current?.showModal();
    setActive(true);
  };

  const closeExhibition = () => {
    dialogRef.current?.close();
    setActive(false);
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLDialogElement>) => {
    if (event.key === "Escape") {
      event.stopPropagation();
      return;
    }
    if (event.metaKey || event.ctrlKey || event.altKey) return;

    const chapter = getChapterByKey(event.key);
    if (chapter) {
      event.preventDefault();
      event.stopPropagation();
      engineRef.current?.setChapter(chapter.index);
      return;
    }
    if (event.key === " ") {
      event.preventDefault();
      event.stopPropagation();
      engineRef.current?.pulse();
      return;
    }
    const lower = event.key.toLowerCase();
    if (lower === "p") {
      event.preventDefault();
      event.stopPropagation();
      engineRef.current?.setAutoPlay(!hud.autoPlay);
    } else if (lower === "o") {
      event.preventDefault();
      event.stopPropagation();
      engineRef.current?.setAutoOrbit(!hud.autoOrbit);
    } else if (lower === "r") {
      event.preventDefault();
      event.stopPropagation();
      engineRef.current?.resetPrisms();
    }
  };

  const triggerBg = propDark
    ? "linear-gradient(135deg, rgba(14,22,40,0.88), rgba(20,30,54,0.86))"
    : "linear-gradient(135deg, rgba(255,255,255,0.92), rgba(242,248,255,0.88))";
  const triggerBorder = propDark ? "rgba(56,189,248,0.36)" : "rgba(2,132,199,0.28)";
  const triggerColor = propDark ? "#e0f2fe" : "#131926";

  const glassBg = effectiveDark ? "rgba(10,14,24,0.78)" : "rgba(255,255,255,0.84)";
  const glassBorder = effectiveDark ? "rgba(148,185,235,0.20)" : "rgba(19,25,38,0.12)";
  const inkPrimary = effectiveDark ? "#edf4ff" : "#131926";
  const inkMuted = effectiveDark ? "#9fb3d1" : "#4d5c73";

  const pillButtonStyle = (highlighted = false): React.CSSProperties => ({
    borderRadius: 999,
    border: `1px solid ${
      highlighted
        ? effectiveDark
          ? "rgba(56,189,248,0.65)"
          : "rgba(2,132,199,0.52)"
        : glassBorder
    }`,
    background: highlighted
      ? effectiveDark
        ? "rgba(56,189,248,0.20)"
        : "rgba(2,132,199,0.12)"
      : glassBg,
    color: highlighted ? (effectiveDark ? "#7dd3fc" : "#0369a1") : inkPrimary,
    minHeight: 34,
    padding: "0 12px",
    fontSize: 12,
    fontWeight: 600,
    cursor: "pointer",
    backdropFilter: "blur(14px)",
    display: "inline-flex",
    alignItems: "center",
    gap: 6,
    whiteSpace: "nowrap",
  });

  const canvasCoords = (event: React.PointerEvent<HTMLCanvasElement>): Vec2 => {
    const rect = event.currentTarget.getBoundingClientRect();
    return {
      x: event.clientX - rect.left,
      y: event.clientY - rect.top,
    };
  };

  return (
    <>
      <button
        type="button"
        aria-label="流光巡展"
        title="流光巡展 · Prism Atelier"
        onClick={openExhibition}
        style={{
          background: triggerBg,
          color: triggerColor,
          border: `1px solid ${triggerBorder}`,
          width: embedded ? 108 : 32,
          height: embedded ? 38 : 32,
          borderRadius: 999,
          cursor: "pointer",
          display: "inline-flex",
          gap: 6,
          alignItems: "center",
          justifyContent: "center",
          fontSize: 13,
          fontWeight: 600,
          boxShadow: propDark
            ? "0 4px 18px rgba(56,189,248,0.16)"
            : "0 4px 16px rgba(2,132,199,0.12)",
          backdropFilter: "blur(12px)",
        }}
      >
        <svg
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
        >
          <polygon
            points="12,3 3.5,19 20.5,19"
            stroke={propDark ? "#38bdf8" : "#0284c7"}
            strokeWidth="1.7"
            strokeLinejoin="round"
            fill={propDark ? "rgba(56,189,248,0.16)" : "rgba(6,182,212,0.14)"}
          />
          <path
            d="M12 3L12 13.5M3.5 19L12 13.5M20.5 19L12 13.5"
            stroke={propDark ? "#a78bfa" : "#7c3aed"}
            strokeWidth="1.2"
            opacity="0.85"
          />
          <circle cx="19.2" cy="6.2" r="2.1" fill={propDark ? "#f472b6" : "#db2777"} />
        </svg>
        {embedded ? <span>流光巡展</span> : null}
      </button>

      <dialog
        ref={dialogRef}
        aria-label="流光画室 · Prism Atelier 光影巡展"
        onClose={() => setActive(false)}
        onClick={(e) => {
          if (e.target === dialogRef.current) closeExhibition();
        }}
        onKeyDown={handleKeyDown}
        style={{
          width: "min(1160px, 96vw)",
          height: "min(760px, 94dvh)",
          maxWidth: "none",
          maxHeight: "none",
          margin: "auto",
          padding: 0,
          border: `1px solid ${glassBorder}`,
          borderRadius: 24,
          background: effectiveDark ? "#0a0e18" : "#f7faff",
          color: inkPrimary,
          overflow: "hidden",
          boxShadow: effectiveDark
            ? "0 28px 96px rgba(2,6,23,0.82)"
            : "0 28px 90px rgba(15,23,42,0.22)",
        }}
      >
        {active ? (
          <div
            style={{
              height: "100%",
              position: "relative",
              isolation: "isolate",
              userSelect: "none",
              fontFamily: "system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
            }}
          >
            <canvas
              ref={canvasRef}
              aria-label="流光画室互动光学棱镜画布"
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                const pt = canvasCoords(e);
                engineRef.current?.pointerDown(pt.x, pt.y, e.shiftKey);
              }}
              onPointerMove={(e) => {
                const pt = canvasCoords(e);
                engineRef.current?.pointerMove(pt.x, pt.y);
              }}
              onPointerUp={() => engineRef.current?.pointerUp()}
              onPointerCancel={() => engineRef.current?.pointerUp()}
              style={{
                position: "absolute",
                inset: 0,
                width: "100%",
                height: "100%",
                cursor: "crosshair",
                touchAction: "none",
                zIndex: 0,
              }}
            />

            {/* Top Exhibition Header & Optical Controls */}
            <div
              style={{
                position: "absolute",
                top: 14,
                left: 14,
                right: 14,
                zIndex: 2,
                display: "flex",
                justifyContent: "space-between",
                alignItems: "flex-start",
                gap: 12,
                flexWrap: "wrap",
                pointerEvents: "none",
              }}
            >
              <div
                style={{
                  pointerEvents: "auto",
                  padding: "12px 16px",
                  borderRadius: 18,
                  background: glassBg,
                  border: `1px solid ${glassBorder}`,
                  backdropFilter: "blur(16px)",
                  maxWidth: 420,
                }}
              >
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 8,
                    fontSize: 11,
                    letterSpacing: "0.14em",
                    textTransform: "uppercase",
                    color: effectiveDark ? activeChapter.accentDark : activeChapter.accentLight,
                    fontWeight: 700,
                  }}
                >
                  <span>PRISM ATELIER · 光时六境</span>
                  <span style={{ opacity: 0.55 }}>/</span>
                  <span>{activeChapter.enTitle}</span>
                </div>
                <div style={{ marginTop: 4, fontSize: 16, fontWeight: 700, color: inkPrimary }}>
                  {activeChapter.title}
                </div>
                <div style={{ marginTop: 4, fontSize: 12, lineHeight: 1.5, color: inkMuted }}>
                  {activeChapter.subtitle}
                </div>
                <div
                  style={{
                    marginTop: 8,
                    display: "flex",
                    gap: 12,
                    fontSize: 11,
                    fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
                    color: inkMuted,
                  }}
                >
                  <span>PRISMS {hud.prismCount}/{MAX_PRISMS}</span>
                  <span>nD {activeChapter.refractiveIndex.toFixed(2)}</span>
                  <span>θ {hud.beamAngleDeg >= 0 ? "+" : ""}{hud.beamAngleDeg}°</span>
                  <span>Δn ×{hud.dispersion.toFixed(2)}</span>
                </div>
              </div>

              <div
                style={{
                  pointerEvents: "auto",
                  display: "flex",
                  gap: 6,
                  flexWrap: "wrap",
                  justifyContent: "flex-end",
                  alignItems: "center",
                }}
              >
                <button
                  type="button"
                  style={pillButtonStyle(hud.autoPlay)}
                  aria-pressed={hud.autoPlay}
                  onClick={() => engineRef.current?.setAutoPlay(!hud.autoPlay)}
                >
                  {hud.autoPlay ? "巡展播放中" : "自动巡展"} P
                </button>
                <button
                  type="button"
                  style={pillButtonStyle(hud.autoOrbit)}
                  aria-pressed={hud.autoOrbit}
                  onClick={() => engineRef.current?.setAutoOrbit(!hud.autoOrbit)}
                >
                  光束巡航 O
                </button>
                <button
                  type="button"
                  style={pillButtonStyle(false)}
                  onClick={() => engineRef.current?.pulse()}
                >
                  光波脉冲 Space
                </button>
                <button
                  type="button"
                  style={pillButtonStyle(false)}
                  onClick={() => engineRef.current?.resetPrisms()}
                >
                  重置棱镜 R
                </button>
                <button
                  type="button"
                  style={pillButtonStyle(false)}
                  onClick={() =>
                    setHud((prev) => ({
                      ...prev,
                      darkOverride: !(prev.darkOverride ?? propDark),
                    }))
                  }
                >
                  {effectiveDark ? "画室日景" : "暗房夜景"}
                </button>
                <button
                  type="button"
                  style={pillButtonStyle(false)}
                  onClick={closeExhibition}
                >
                  退出
                </button>
              </div>
            </div>

            {/* Bottom 5-Chapter Story Selector & Optical Dispersion Dock */}
            <div
              style={{
                position: "absolute",
                bottom: 14,
                left: 14,
                right: 14,
                zIndex: 2,
                display: "flex",
                justifyContent: "space-between",
                alignItems: "flex-end",
                gap: 12,
                flexWrap: "wrap",
                pointerEvents: "none",
              }}
            >
              <div
                style={{
                  pointerEvents: "auto",
                  display: "flex",
                  gap: 6,
                  flexWrap: "wrap",
                  padding: 6,
                  borderRadius: 18,
                  background: glassBg,
                  border: `1px solid ${glassBorder}`,
                  backdropFilter: "blur(16px)",
                }}
              >
                {STORY_CHAPTERS.map((chapter) => {
                  const selected = chapter.index === hud.chapterIndex;
                  const accent = effectiveDark ? chapter.accentDark : chapter.accentLight;
                  return (
                    <button
                      key={chapter.id}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => engineRef.current?.setChapter(chapter.index)}
                      style={{
                        position: "relative",
                        overflow: "hidden",
                        borderRadius: 12,
                        border: `1px solid ${selected ? accent : "transparent"}`,
                        background: selected
                          ? effectiveDark
                            ? "rgba(56,189,248,0.16)"
                            : "rgba(2,132,199,0.10)"
                          : "transparent",
                        color: selected ? inkPrimary : inkMuted,
                        padding: "7px 11px",
                        fontSize: 12,
                        fontWeight: selected ? 700 : 500,
                        cursor: "pointer",
                        display: "inline-flex",
                        alignItems: "center",
                        gap: 6,
                      }}
                    >
                      <span
                        style={{
                          fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
                          fontSize: 10,
                          opacity: 0.72,
                        }}
                      >
                        {chapter.index + 1}
                      </span>
                      <span>{chapter.title}</span>
                      {selected && hud.autoPlay ? (
                        <span
                          style={{
                            position: "absolute",
                            left: 0,
                            bottom: 0,
                            height: 2,
                            width: `${Math.round(hud.storyProgress * 100)}%`,
                            background: accent,
                          }}
                        />
                      ) : null}
                    </button>
                  );
                })}
              </div>

              <div
                style={{
                  pointerEvents: "auto",
                  padding: "10px 14px",
                  borderRadius: 18,
                  background: glassBg,
                  border: `1px solid ${glassBorder}`,
                  backdropFilter: "blur(16px)",
                  display: "flex",
                  flexDirection: "column",
                  gap: 6,
                  minWidth: 250,
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: 10, fontSize: 11, color: inkMuted }}>
                  <label htmlFor="prism-angle-slider" style={{ minWidth: 52 }}>
                    入射角
                  </label>
                  <input
                    id="prism-angle-slider"
                    type="range"
                    min={-28}
                    max={28}
                    step={1}
                    value={hud.beamAngleDeg}
                    onChange={(e) => engineRef.current?.setBeamAngle(Number(e.target.value))}
                    style={{ flex: 1, accentColor: effectiveDark ? "#38bdf8" : "#0284c7" }}
                  />
                  <label htmlFor="prism-dispersion-slider" style={{ minWidth: 40 }}>
                    色散
                  </label>
                  <input
                    id="prism-dispersion-slider"
                    type="range"
                    min={0.5}
                    max={2.0}
                    step={0.05}
                    value={hud.dispersion}
                    onChange={(e) => engineRef.current?.setDispersion(Number(e.target.value))}
                    style={{ flex: 1, accentColor: effectiveDark ? "#f472b6" : "#db2777" }}
                  />
                </div>
                <div style={{ fontSize: 11, color: inkMuted }}>
                  点击空白放置棱镜 · 拖动折射光路 · Shift+点击移除 · 按 1–5 切换章节
                </div>
              </div>
            </div>
          </div>
        ) : null}
      </dialog>
    </>
  );
}

export default defineClientPlugin({
  activate(ctx) {
    const themeId = ctx.manifest.contributes.themes[0]?.id ?? "prism-atelier";
    ctx.ui.replaceRegion(`theme.explore:${themeId}`, PrismGallery);
  },
});

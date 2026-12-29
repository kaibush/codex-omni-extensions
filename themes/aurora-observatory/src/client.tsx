import React from "react";
import { defineClientPlugin } from "@codex-omni/plugin-sdk";

export const OBSERVATORY_REGION = "theme.explore:aurora-observatory";

export type AuroraSpectrumId = "ice-halo" | "emerald-aurora" | "violet-storm";

export type ConstellationPresetId = "big-dipper" | "orion" | "cassiopeia" | "free";

export type ObservatorySceneProps = {
  embedded?: boolean | undefined;
  isDark?: boolean | undefined;
  lowPower?: boolean | undefined;
  reducedMotion?: boolean | undefined;
};

export type StarTint = "silver" | "cyan" | "brass" | "violet";

export interface StarNode {
  id: number;
  x: number;
  y: number;
  mag: number;
  name?: string | undefined;
  tint?: StarTint | undefined;
  primary: boolean;
}

export type StarEdge = readonly [number, number];

export interface ConstellationPreset {
  id: ConstellationPresetId;
  label: string;
  enLabel: string;
  stars: readonly StarNode[];
  edges: readonly StarEdge[];
}

export interface AuroraSpectrumPalette {
  id: AuroraSpectrumId;
  label: string;
  isLight: boolean;
  skyTop: string;
  skyMid: string;
  skyHorizon: string;
  auroraLow: readonly [number, number, number];
  auroraMid: readonly [number, number, number];
  auroraHigh: readonly [number, number, number];
  auroraAlpha: number;
  starAlpha: number;
  constellationStroke: string;
  constellationGlow: string;
  brassStroke: string;
  brassGlow: string;
  fjordFar: string;
  fjordMid: string;
  fjordNear: string;
  fjordRim: string;
  waterTop: string;
  waterBottom: string;
  hudBg: string;
  hudBorder: string;
  hudText: string;
  hudMuted: string;
  accent: string;
  accentText: string;
}

export interface MeteorParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  length: number;
  life: number;
  maxLife: number;
  hue: string;
  delay: number;
}

export const AURORA_SPECTRA: Record<AuroraSpectrumId, AuroraSpectrumPalette> = {
  "ice-halo": {
    id: "ice-halo",
    label: "昼 · 冰晕",
    isLight: true,
    skyTop: "#cde9fa",
    skyMid: "#eff9ff",
    skyHorizon: "#dff4f7",
    auroraLow: [8, 145, 178],
    auroraMid: [13, 148, 136],
    auroraHigh: [2, 132, 199],
    auroraAlpha: 0.34,
    starAlpha: 0.56,
    constellationStroke: "#0891b2",
    constellationGlow: "rgba(13, 148, 136, 0.35)",
    brassStroke: "rgba(180, 83, 9, 0.52)",
    brassGlow: "rgba(180, 83, 9, 0.20)",
    fjordFar: "#badbee",
    fjordMid: "#87bad6",
    fjordNear: "#3c7093",
    fjordRim: "rgba(255, 255, 255, 0.65)",
    waterTop: "#cde8f4",
    waterBottom: "#b1d6e8",
    hudBg: "rgba(244, 251, 255, 0.86)",
    hudBorder: "rgba(8, 145, 178, 0.26)",
    hudText: "#112233",
    hudMuted: "#3f6078",
    accent: "#0891b2",
    accentText: "#ffffff",
  },
  "emerald-aurora": {
    id: "emerald-aurora",
    label: "夜 · 翡翠",
    isLight: false,
    skyTop: "#040814",
    skyMid: "#080f1d",
    skyHorizon: "#10283d",
    auroraLow: [45, 212, 191],
    auroraMid: [56, 189, 248],
    auroraHigh: [167, 139, 250],
    auroraAlpha: 0.86,
    starAlpha: 0.96,
    constellationStroke: "#5eead4",
    constellationGlow: "rgba(45, 212, 191, 0.55)",
    brassStroke: "rgba(245, 158, 11, 0.54)",
    brassGlow: "rgba(245, 158, 11, 0.25)",
    fjordFar: "#142b47",
    fjordMid: "#0c1d34",
    fjordNear: "#071120",
    fjordRim: "rgba(45, 212, 191, 0.34)",
    waterTop: "#091c30",
    waterBottom: "#040a14",
    hudBg: "rgba(8, 15, 29, 0.82)",
    hudBorder: "rgba(45, 212, 191, 0.28)",
    hudText: "#e2eef8",
    hudMuted: "#92adc7",
    accent: "#2dd4bf",
    accentText: "#061522",
  },
  "violet-storm": {
    id: "violet-storm",
    label: "暴 · 紫电",
    isLight: false,
    skyTop: "#070616",
    skyMid: "#110d2a",
    skyHorizon: "#231542",
    auroraLow: [45, 212, 191],
    auroraMid: [167, 139, 250],
    auroraHigh: [232, 121, 249],
    auroraAlpha: 0.94,
    starAlpha: 0.98,
    constellationStroke: "#c4b5fd",
    constellationGlow: "rgba(167, 139, 250, 0.62)",
    brassStroke: "rgba(251, 191, 36, 0.52)",
    brassGlow: "rgba(251, 191, 36, 0.24)",
    fjordFar: "#1e1a42",
    fjordMid: "#13102d",
    fjordNear: "#09071a",
    fjordRim: "rgba(167, 139, 250, 0.38)",
    waterTop: "#13102e",
    waterBottom: "#060514",
    hudBg: "rgba(15, 11, 34, 0.84)",
    hudBorder: "rgba(167, 139, 250, 0.34)",
    hudText: "#eef2ff",
    hudMuted: "#b4b0dc",
    accent: "#a78bfa",
    accentText: "#0d0920",
  },
};

export const CONSTELLATION_PRESETS: Record<ConstellationPresetId, ConstellationPreset> = {
  "big-dipper": {
    id: "big-dipper",
    label: "北斗七星",
    enLabel: "Ursa Major",
    stars: [
      { id: 0, x: 0.58, y: 0.32, mag: 1.0, name: "天枢 Dubhe", tint: "brass", primary: true },
      { id: 1, x: 0.56, y: 0.44, mag: 0.88, name: "天璇 Merak", tint: "silver", primary: true },
      { id: 2, x: 0.45, y: 0.46, mag: 0.84, name: "天玑 Phecda", tint: "silver", primary: true },
      { id: 3, x: 0.43, y: 0.35, mag: 0.72, name: "天权 Megrez", tint: "cyan", primary: true },
      { id: 4, x: 0.34, y: 0.31, mag: 0.96, name: "玉衡 Alioth", tint: "silver", primary: true },
      { id: 5, x: 0.25, y: 0.27, mag: 0.88, name: "开阳 Mizar", tint: "cyan", primary: true },
      { id: 6, x: 0.16, y: 0.33, mag: 0.94, name: "摇光 Alkaid", tint: "silver", primary: true },
    ],
    edges: [
      [0, 1],
      [1, 2],
      [2, 3],
      [0, 3],
      [3, 4],
      [4, 5],
      [5, 6],
    ],
  },
  orion: {
    id: "orion",
    label: "猎户座",
    enLabel: "Orion",
    stars: [
      { id: 0, x: 0.39, y: 0.22, mag: 1.0, name: "参宿四 Betelgeuse", tint: "brass", primary: true },
      { id: 1, x: 0.56, y: 0.25, mag: 0.86, name: "参宿五 Bellatrix", tint: "cyan", primary: true },
      { id: 2, x: 0.44, y: 0.40, mag: 0.88, name: "参宿一 Alnitak", tint: "cyan", primary: true },
      { id: 3, x: 0.48, y: 0.39, mag: 0.92, name: "参宿二 Alnilam", tint: "silver", primary: true },
      { id: 4, x: 0.52, y: 0.38, mag: 0.84, name: "参宿三 Mintaka", tint: "silver", primary: true },
      { id: 5, x: 0.41, y: 0.57, mag: 0.82, name: "参宿六 Saiph", tint: "silver", primary: true },
      { id: 6, x: 0.58, y: 0.55, mag: 1.0, name: "参宿七 Rigel", tint: "cyan", primary: true },
    ],
    edges: [
      [0, 1],
      [0, 2],
      [1, 4],
      [2, 3],
      [3, 4],
      [2, 5],
      [4, 6],
      [5, 6],
    ],
  },
  cassiopeia: {
    id: "cassiopeia",
    label: "仙后座",
    enLabel: "Cassiopeia",
    stars: [
      { id: 0, x: 0.25, y: 0.28, mag: 0.86, name: "王良一 Caph", tint: "silver", primary: true },
      { id: 1, x: 0.36, y: 0.41, mag: 0.96, name: "王良四 Schedar", tint: "brass", primary: true },
      { id: 2, x: 0.48, y: 0.32, mag: 1.0, name: "策 Gamma Cas", tint: "cyan", primary: true },
      { id: 3, x: 0.60, y: 0.45, mag: 0.84, name: "阁道三 Ruchbah", tint: "silver", primary: true },
      { id: 4, x: 0.72, y: 0.29, mag: 0.78, name: "阁道二 Segin", tint: "violet", primary: true },
    ],
    edges: [
      [0, 1],
      [1, 2],
      [2, 3],
      [3, 4],
    ],
  },
  free: {
    id: "free",
    label: "自由连星",
    enLabel: "Free Sky",
    stars: [
      { id: 0, x: 0.14, y: 0.24, mag: 0.88, name: "北极星 Polaris", tint: "brass", primary: true },
      { id: 1, x: 0.27, y: 0.19, mag: 0.82, tint: "silver", primary: true },
      { id: 2, x: 0.41, y: 0.24, mag: 0.94, name: "织女一 Vega", tint: "cyan", primary: true },
      { id: 3, x: 0.56, y: 0.18, mag: 0.86, tint: "silver", primary: true },
      { id: 4, x: 0.71, y: 0.25, mag: 0.92, name: "天津四 Deneb", tint: "cyan", primary: true },
      { id: 5, x: 0.84, y: 0.20, mag: 0.80, tint: "violet", primary: true },
      { id: 6, x: 0.20, y: 0.41, mag: 0.85, tint: "silver", primary: true },
      { id: 7, x: 0.35, y: 0.37, mag: 0.90, tint: "brass", primary: true },
      { id: 8, x: 0.50, y: 0.34, mag: 0.96, name: "五车二 Capella", tint: "brass", primary: true },
      { id: 9, x: 0.65, y: 0.39, mag: 0.84, tint: "silver", primary: true },
      { id: 10, x: 0.79, y: 0.36, mag: 0.88, tint: "cyan", primary: true },
      { id: 11, x: 0.16, y: 0.56, mag: 0.78, tint: "silver", primary: true },
      { id: 12, x: 0.31, y: 0.52, mag: 0.86, tint: "cyan", primary: true },
      { id: 13, x: 0.46, y: 0.50, mag: 0.84, tint: "violet", primary: true },
      { id: 14, x: 0.61, y: 0.55, mag: 0.92, name: "河鼓二 Altair", tint: "silver", primary: true },
      { id: 15, x: 0.75, y: 0.52, mag: 0.80, tint: "brass", primary: true },
      { id: 16, x: 0.87, y: 0.48, mag: 0.82, tint: "silver", primary: true },
    ],
    edges: [],
  },
};

const NAVIGABLE_GUIDE_CANDIDATES: readonly { x: number; y: number; mag: number; tint: StarTint }[] = [
  { x: 0.11, y: 0.18, mag: 0.72, tint: "silver" },
  { x: 0.21, y: 0.15, mag: 0.68, tint: "cyan" },
  { x: 0.33, y: 0.17, mag: 0.74, tint: "silver" },
  { x: 0.66, y: 0.19, mag: 0.76, tint: "cyan" },
  { x: 0.79, y: 0.17, mag: 0.72, tint: "brass" },
  { x: 0.88, y: 0.26, mag: 0.70, tint: "silver" },
  { x: 0.13, y: 0.46, mag: 0.68, tint: "violet" },
  { x: 0.26, y: 0.54, mag: 0.74, tint: "silver" },
  { x: 0.38, y: 0.59, mag: 0.68, tint: "cyan" },
  { x: 0.68, y: 0.53, mag: 0.76, tint: "silver" },
  { x: 0.82, y: 0.45, mag: 0.74, tint: "cyan" },
  { x: 0.89, y: 0.56, mag: 0.68, tint: "violet" },
  { x: 0.52, y: 0.15, mag: 0.72, tint: "brass" },
  { x: 0.74, y: 0.37, mag: 0.70, tint: "silver" },
];

export function resolveDefaultSpectrum(isDark: boolean): AuroraSpectrumId {
  return isDark ? "emerald-aurora" : "ice-halo";
}

export function clampSolarWind(value: number): number {
  if (!Number.isFinite(value)) return 1.0;
  return Math.max(0.2, Math.min(2.0, Math.round(value * 100) / 100));
}

export function buildStarCatalog(presetId: ConstellationPresetId): {
  stars: StarNode[];
  initialEdges: StarEdge[];
} {
  const preset = CONSTELLATION_PRESETS[presetId];
  const stars: StarNode[] = preset.stars.map((s) => ({ ...s }));
  let nextId = stars.length;

  for (const cand of NAVIGABLE_GUIDE_CANDIDATES) {
    const tooClose = stars.some((existing) => {
      const dx = existing.x - cand.x;
      const dy = existing.y - cand.y;
      return Math.hypot(dx, dy) < 0.068;
    });
    if (!tooClose) {
      stars.push({
        id: nextId,
        x: cand.x,
        y: cand.y,
        mag: cand.mag,
        tint: cand.tint,
        primary: false,
      });
      nextId += 1;
    }
  }

  return {
    stars,
    initialEdges: preset.edges.map(([a, b]) => [a, b] as const),
  };
}

export function findNearestStar(
  stars: readonly StarNode[],
  nx: number,
  ny: number,
  maxRadius = 0.048,
): StarNode | null {
  let best: StarNode | null = null;
  let bestDist = maxRadius;
  for (const star of stars) {
    const dist = Math.hypot(star.x - nx, star.y - ny);
    if (dist <= bestDist) {
      bestDist = dist;
      best = star;
    }
  }
  return best;
}

export function toggleStarConnection(
  edges: readonly StarEdge[],
  fromId: number,
  toId: number,
): StarEdge[] {
  if (fromId === toId) return [...edges];
  const a = Math.min(fromId, toId);
  const b = Math.max(fromId, toId);
  const idx = edges.findIndex(([e0, e1]) => {
    const lo = Math.min(e0, e1);
    const hi = Math.max(e0, e1);
    return lo === a && hi === b;
  });
  if (idx >= 0) {
    return [...edges.slice(0, idx), ...edges.slice(idx + 1)];
  }
  return [...edges, [a, b] as const];
}

export function evaluateAuroraCurtainY(
  xNorm: number,
  timeSec: number,
  bandIndex: number,
  solarWind: number,
  pointerX: number,
  pointerY: number,
): { y: number; intensity: number } {
  const wind = clampSolarWind(solarWind);
  const baseY = 0.24 + bandIndex * 0.075;
  const speed = timeSec * (0.28 + wind * 0.22) * (1 - bandIndex * 0.11);
  const primaryWave = Math.sin(xNorm * (5.2 + bandIndex * 1.1) + speed + bandIndex * 1.7) * (0.042 + wind * 0.022);
  const harmonicWave = Math.sin(xNorm * (11.5 - bandIndex * 1.4) - speed * 1.35 + bandIndex * 0.9) * (0.018 + wind * 0.011);
  const dxPtr = xNorm - pointerX;
  const ptrGaussian = Math.exp(-(dxPtr * dxPtr) / 0.042);
  const ptrLift = (pointerY - 0.36) * 0.14 * ptrGaussian;
  const y = Math.max(0.08, Math.min(0.68, baseY + primaryWave + harmonicWave + ptrLift));
  const shimmer = 0.62 + 0.38 * Math.sin(xNorm * 19.0 + speed * 2.1 + bandIndex * 2.4);
  const intensity = Math.min(1.5, (0.55 + wind * 0.32) * shimmer * (1 + ptrGaussian * 0.45));
  return { y, intensity };
}

export function computeAstrolabeAngles(
  timeSec: number,
  reducedMotion: boolean,
): { outerRad: number; innerRad: number; dialRad: number } {
  if (reducedMotion || timeSec === 0) {
    return { outerRad: 0, innerRad: 0, dialRad: 0 };
  }
  return {
    outerRad: (timeSec * 0.055) % (Math.PI * 2),
    innerRad: (-timeSec * 0.085) % (Math.PI * 2),
    dialRad: (timeSec * 0.032) % (Math.PI * 2),
  };
}

export function computeCelestialCoords(nx: number, ny: number): { ra: string; dec: string } {
  const clampedX = Math.max(0, Math.min(1, nx));
  const clampedY = Math.max(0, Math.min(1, ny));
  const totalMinutes = Math.round(clampedX * 24 * 60) % (24 * 60);
  const hours = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  const decDeg = 88 - clampedY * 72;
  const dWhole = Math.floor(decDeg);
  const dMin = Math.floor((decDeg - dWhole) * 60);
  const pad = (n: number) => String(n).padStart(2, "0");
  return {
    ra: `${pad(hours)}h ${pad(mins)}m`,
    dec: `+${pad(dWhole)}°${pad(dMin)}'`,
  };
}

function nextSeed(state: { value: number }): number {
  state.value = (state.value * 1664525 + 1013904223) >>> 0;
  return state.value / 0x100000000;
}

export function spawnMeteorShower(
  count: number,
  seed: number,
  width: number,
  height: number,
): MeteorParticle[] {
  const safeCount = Math.max(1, Math.min(36, Math.floor(count)));
  const w = Math.max(320, width);
  const h = Math.max(200, height);
  const rng = { value: (Math.abs(Math.floor(seed)) || 1337) >>> 0 };
  const hues = ["#ffffff", "#5eead4", "#a78bfa", "#fde68a"] as const;
  const meteors: MeteorParticle[] = [];

  for (let i = 0; i < safeCount; i++) {
    const startX = w * (0.20 + nextSeed(rng) * 0.78);
    const startY = h * (0.04 + nextSeed(rng) * 0.28);
    const speed = 340 + nextSeed(rng) * 260;
    const angle = 2.48 + (nextSeed(rng) - 0.5) * 0.22; // sleek diagonal down-left streak
    const maxLife = 0.75 + nextSeed(rng) * 0.55;
    meteors.push({
      x: startX,
      y: startY,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      length: 72 + nextSeed(rng) * 78,
      life: 0,
      maxLife,
      hue: hues[i % hues.length] ?? "#ffffff",
      delay: nextSeed(rng) * 1.15,
    });
  }
  return meteors;
}

interface AmbientStar {
  x: number;
  y: number;
  r: number;
  phase: number;
  freq: number;
  tint: string;
}

function createAmbientStars(count: number): AmbientStar[] {
  const rng = { value: 42069 };
  const tints = ["#e2eef8", "#e2eef8", "#5eead4", "#c4b5fd", "#fde68a"] as const;
  const list: AmbientStar[] = [];
  for (let i = 0; i < count; i++) {
    list.push({
      x: nextSeed(rng),
      y: 0.03 + nextSeed(rng) * 0.72,
      r: 0.65 + nextSeed(rng) * 1.35,
      phase: nextSeed(rng) * Math.PI * 2,
      freq: 0.9 + nextSeed(rng) * 2.4,
      tint: tints[Math.floor(nextSeed(rng) * tints.length)] ?? "#e2eef8",
    });
  }
  return list;
}

interface ObservatoryRuntimeConfig {
  spectrum: AuroraSpectrumId;
  solarWind: number;
  showAstrolabe: boolean;
  stars: StarNode[];
  edges: StarEdge[];
  selectedStarId: number | null;
  lowPower: boolean;
  reducedMotion: boolean;
}

interface ObservatoryTelemetry {
  ra: string;
  dec: string;
  hoveredStarName: string | null;
  activeMeteors: number;
}

function createObservatoryCanvas(
  canvas: HTMLCanvasElement,
  initialConfig: ObservatoryRuntimeConfig,
  callbacks: {
    onStarClick: (starId: number | null) => void;
    onTelemetry: (telemetry: ObservatoryTelemetry) => void;
  },
) {
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    return {
      updateConfig: (_next: ObservatoryRuntimeConfig) => {},
      triggerMeteorShower: () => {},
      dispose: () => {},
    };
  }

  let config = initialConfig;
  let width = 960;
  let height = 640;
  let dpr = 1;
  let pointerX = 0.56;
  let pointerY = 0.30;
  let pointerInside = false;
  let hoveredStarId: number | null = null;
  let meteors: MeteorParticle[] = [];
  let meteorSeed = 104729;
  let ambientTimer = 0;
  let elapsed = 0;
  let lastFrame = 0;
  let lastTelemetryPush = 0;
  let rafId = 0;
  let disposed = false;

  const ambientStars = createAmbientStars(config.lowPower ? 48 : 108);

  const resize = () => {
    const rect = canvas.getBoundingClientRect();
    width = Math.max(320, Math.round(rect.width || 960));
    height = Math.max(220, Math.round(rect.height || 640));
    dpr = config.lowPower ? 1 : Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };

  const starColor = (tint: StarTint | undefined, isLight: boolean): string => {
    if (isLight) {
      if (tint === "brass") return "#b45309";
      if (tint === "cyan") return "#0891b2";
      if (tint === "violet") return "#0284c7";
      return "#0d5d6b";
    }
    if (tint === "brass") return "#fde68a";
    if (tint === "cyan") return "#67e8f9";
    if (tint === "violet") return "#c4b5fd";
    return "#e2eef8";
  };

  const drawAuroraCurtains = (palette: AuroraSpectrumPalette) => {
    const segments = config.lowPower ? 44 : 74;
    const wind = clampSolarWind(config.solarWind);
    const [lr, lg, lb] = palette.auroraLow;
    const [mr, mg, mb] = palette.auroraMid;
    const [hr, hg, hb] = palette.auroraHigh;

    for (let band = 0; band < 4; band++) {
      const curtainHeight = height * (0.20 + wind * 0.085 - band * 0.018);
      const pts: { x: number; y: number; intensity: number }[] = [];
      let minY = height;
      let maxY = 0;

      for (let i = 0; i <= segments; i++) {
        const u = i / segments;
        const evalPt = evaluateAuroraCurtainY(u, elapsed, band, wind, pointerX, pointerY);
        const px = u * width;
        const py = evalPt.y * height;
        pts.push({ x: px, y: py, intensity: evalPt.intensity });
        if (py - curtainHeight < minY) minY = py - curtainHeight;
        if (py + 28 > maxY) maxY = py + 28;
      }

      const layerAlpha = palette.auroraAlpha * (0.48 - band * 0.08) * (0.72 + wind * 0.24);
      const grad = ctx.createLinearGradient(0, Math.max(0, minY), 0, Math.min(height, maxY));
      grad.addColorStop(0, `rgba(${hr},${hg},${hb},0)`);
      grad.addColorStop(0.32, `rgba(${hr},${hg},${hb},${(layerAlpha * 0.44).toFixed(3)})`);
      grad.addColorStop(0.68, `rgba(${mr},${mg},${mb},${(layerAlpha * 0.68).toFixed(3)})`);
      grad.addColorStop(0.90, `rgba(${lr},${lg},${lb},${(layerAlpha * 0.92).toFixed(3)})`);
      grad.addColorStop(1, `rgba(${lr},${lg},${lb},0)`);

      ctx.save();
      ctx.beginPath();
      const first = pts[0];
      if (first) {
        ctx.moveTo(first.x, first.y + 18);
        for (let i = 1; i < pts.length; i++) {
          const p = pts[i]!;
          ctx.lineTo(p.x, p.y + 16);
        }
        for (let i = pts.length - 1; i >= 0; i--) {
          const p = pts[i]!;
          const tall = curtainHeight * (0.65 + p.intensity * 0.42);
          ctx.lineTo(p.x, p.y - tall);
        }
        ctx.closePath();
        ctx.fillStyle = grad;
        ctx.fill();
      }

      // Luminous geomagnetic vertical curtain striations
      const rayStride = config.lowPower ? 4 : 2;
      ctx.lineWidth = Math.max(1.5, (width / segments) * 0.85);
      for (let i = 1; i < pts.length - 1; i += rayStride) {
        const p = pts[i]!;
        const rayH = curtainHeight * (0.45 + p.intensity * 0.48);
        const rayAlpha = Math.min(0.45, layerAlpha * p.intensity * 0.42);
        const rayGrad = ctx.createLinearGradient(p.x, p.y + 8, p.x, p.y - rayH);
        rayGrad.addColorStop(0, `rgba(${lr},${lg},${lb},0)`);
        rayGrad.addColorStop(0.18, `rgba(${lr},${lg},${lb},${rayAlpha.toFixed(3)})`);
        rayGrad.addColorStop(0.62, `rgba(${mr},${mg},${mb},${(rayAlpha * 0.55).toFixed(3)})`);
        rayGrad.addColorStop(1, `rgba(${hr},${hg},${hb},0)`);
        ctx.strokeStyle = rayGrad;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y + 8);
        ctx.lineTo(p.x, p.y - rayH);
        ctx.stroke();
      }
      ctx.restore();
    }
  };

  const drawAstrolabe = (palette: AuroraSpectrumPalette) => {
    const cx = width * 0.78;
    const cy = height * 0.30;
    const radius = Math.min(width, height) * 0.22;
    const angles = computeAstrolabeAngles(elapsed, config.reducedMotion);

    ctx.save();
    ctx.translate(cx, cy);

    // Outer calibrated degree ring
    ctx.save();
    ctx.rotate(angles.outerRad);
    ctx.strokeStyle = palette.brassStroke;
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.stroke();

    ctx.setLineDash([3, 7]);
    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.93, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    for (let i = 0; i < 48; i++) {
      const a = (i / 48) * Math.PI * 2;
      const major = i % 4 === 0;
      const r0 = radius * (major ? 0.93 : 0.96);
      const r1 = radius * (major ? 1.04 : 1.015);
      ctx.lineWidth = major ? 1.5 : 0.9;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * r0, Math.sin(a) * r0);
      ctx.lineTo(Math.cos(a) * r1, Math.sin(a) * r1);
      ctx.stroke();
    }
    ctx.restore();

    // Inner counter-rotating ecliptic armillary
    ctx.save();
    ctx.rotate(angles.innerRad);
    ctx.strokeStyle = palette.constellationStroke;
    ctx.globalAlpha = palette.isLight ? 0.38 : 0.44;
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.72, 0, Math.PI * 2);
    ctx.stroke();

    ctx.beginPath();
    ctx.ellipse(0, 0, radius * 0.72, radius * 0.28, -0.42, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = palette.accent;
    ctx.beginPath();
    ctx.arc(radius * 0.72, 0, 3.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Central sidereal dial & cardinal markers
    ctx.save();
    ctx.rotate(angles.dialRad);
    ctx.strokeStyle = palette.brassStroke;
    ctx.lineWidth = 0.95;
    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.40, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([4, 6]);
    ctx.beginPath();
    ctx.moveTo(-radius * 0.52, 0);
    ctx.lineTo(radius * 0.52, 0);
    ctx.moveTo(0, -radius * 0.52);
    ctx.lineTo(0, radius * 0.52);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();

    ctx.fillStyle = palette.brassStroke;
    ctx.font = "600 10px ui-monospace, SFMono-Regular, monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("N", 0, -radius * 1.11);
    ctx.fillText("S", 0, radius * 1.11);
    ctx.fillText("E", radius * 1.11, 0);
    ctx.fillText("W", -radius * 1.11, 0);
    ctx.restore();

    // Subtle astronomical sighting line toward cursor
    if (pointerInside && pointerY < 0.78) {
      const px = pointerX * width;
      const py = pointerY * height;
      ctx.save();
      ctx.strokeStyle = palette.brassGlow;
      ctx.lineWidth = 1;
      ctx.setLineDash([3, 8]);
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(px, py);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.strokeStyle = palette.brassStroke;
      ctx.beginPath();
      ctx.arc(px, py, 10, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  };

  const drawFjordAndDome = (palette: AuroraSpectrumPalette) => {
    const waterY = height * 0.855;
    const [lr, lg, lb] = palette.auroraLow;
    const [hr, hg, hb] = palette.auroraHigh;

    // Far ridge
    ctx.fillStyle = palette.fjordFar;
    ctx.beginPath();
    ctx.moveTo(0, waterY);
    ctx.lineTo(width * 0.08, height * 0.78);
    ctx.lineTo(width * 0.21, height * 0.81);
    ctx.lineTo(width * 0.34, height * 0.745);
    ctx.lineTo(width * 0.49, height * 0.82);
    ctx.lineTo(width * 0.64, height * 0.775);
    ctx.lineTo(width * 0.79, height * 0.80);
    ctx.lineTo(width * 0.91, height * 0.74);
    ctx.lineTo(width, height * 0.77);
    ctx.lineTo(width, waterY + 2);
    ctx.closePath();
    ctx.fill();

    // Subtle aurora rim light on far ridge
    ctx.strokeStyle = palette.fjordRim;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(0, waterY);
    ctx.lineTo(width * 0.08, height * 0.78);
    ctx.lineTo(width * 0.21, height * 0.81);
    ctx.lineTo(width * 0.34, height * 0.745);
    ctx.lineTo(width * 0.49, height * 0.82);
    ctx.lineTo(width * 0.64, height * 0.775);
    ctx.lineTo(width * 0.79, height * 0.80);
    ctx.lineTo(width * 0.91, height * 0.74);
    ctx.lineTo(width, height * 0.77);
    ctx.stroke();

    // Mid peaks
    ctx.fillStyle = palette.fjordMid;
    ctx.beginPath();
    ctx.moveTo(0, waterY + 2);
    ctx.lineTo(width * 0.14, height * 0.805);
    ctx.lineTo(width * 0.28, height * 0.84);
    ctx.lineTo(width * 0.72, height * 0.84);
    ctx.lineTo(width * 0.84, height * 0.775);
    ctx.lineTo(width, height * 0.795);
    ctx.lineTo(width, waterY + 2);
    ctx.closePath();
    ctx.fill();

    // Mirror Fjord Water & Shimmering Aurora Reflection
    const waterGrad = ctx.createLinearGradient(0, waterY, 0, height);
    waterGrad.addColorStop(0, palette.waterTop);
    waterGrad.addColorStop(1, palette.waterBottom);
    ctx.fillStyle = waterGrad;
    ctx.fillRect(0, waterY, width, height - waterY);

    const reflGrad = ctx.createLinearGradient(width * 0.12, waterY, width * 0.88, waterY);
    const reflAlpha = palette.isLight ? 0.18 : 0.32;
    reflGrad.addColorStop(0, `rgba(${lr},${lg},${lb},0)`);
    reflGrad.addColorStop(0.28, `rgba(${lr},${lg},${lb},${reflAlpha})`);
    reflGrad.addColorStop(0.55, `rgba(${hr},${hg},${hb},${(reflAlpha * 0.85).toFixed(3)})`);
    reflGrad.addColorStop(0.80, `rgba(${lr},${lg},${lb},${reflAlpha})`);
    reflGrad.addColorStop(1, `rgba(${lr},${lg},${lb},0)`);
    ctx.fillStyle = reflGrad;
    for (let r = 0; r < 6; r++) {
      const ry = waterY + 10 + r * ((height - waterY - 16) / 6);
      const sway = Math.sin(elapsed * 0.9 + r * 1.4) * 18;
      ctx.fillRect(width * 0.14 + sway, ry, width * 0.72, 2.5 + r * 0.35);
    }

    // Foreground Right Headland + Observatory Dome
    ctx.fillStyle = palette.fjordNear;
    ctx.beginPath();
    ctx.moveTo(width * 0.72, height * 0.91);
    ctx.lineTo(width * 0.80, height * 0.835);
    ctx.lineTo(width * 0.90, height * 0.815);
    ctx.lineTo(width, height * 0.83);
    ctx.lineTo(width, height * 0.94);
    ctx.closePath();
    ctx.fill();

    const dx = width * 0.865;
    const dy = height * 0.815;
    if (!palette.isLight) {
      const beam = ctx.createLinearGradient(dx, dy - 18, width * 0.78, height * 0.30);
      beam.addColorStop(0, "rgba(245, 158, 11, 0.28)");
      beam.addColorStop(0.4, "rgba(45, 212, 191, 0.10)");
      beam.addColorStop(1, "rgba(226, 238, 248, 0)");
      ctx.fillStyle = beam;
      ctx.beginPath();
      ctx.moveTo(dx - 4, dy - 18);
      ctx.lineTo(dx + 5, dy - 18);
      ctx.lineTo(width * 0.79, height * 0.31);
      ctx.lineTo(width * 0.77, height * 0.31);
      ctx.closePath();
      ctx.fill();
    }

    ctx.fillStyle = palette.isLight ? "#eef8fd" : "#11233a";
    ctx.strokeStyle = palette.isLight ? "#4b81a4" : "rgba(45,212,191,0.45)";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(dx, dy - 4, 21, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = palette.isLight ? "#244c6b" : "#f59e0b";
    ctx.fillRect(dx - 2, dy - 24, 5, 20);
    ctx.fillStyle = palette.isLight ? "#3c7093" : "#0b1729";
    ctx.fillRect(dx - 28, dy - 4, 56, 12);
    ctx.fillStyle = palette.isLight ? "#0891b2" : "#fde68a";
    ctx.fillRect(dx - 18, dy, 12, 4);
    ctx.fillRect(dx + 4, dy, 14, 4);
  };

  const drawConstellationsAndStars = (palette: AuroraSpectrumPalette) => {
    const starMap = new Map<number, StarNode>();
    for (const s of config.stars) starMap.set(s.id, s);

    // 1. Ambient deep starfield
    for (const st of ambientStars) {
      const twinkle = config.reducedMotion
        ? 0.78
        : 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(elapsed * st.freq + st.phase));
      ctx.globalAlpha = twinkle * palette.starAlpha * (palette.isLight ? 0.35 : 0.72);
      ctx.fillStyle = palette.isLight ? "#0891b2" : st.tint;
      ctx.beginPath();
      ctx.arc(st.x * width, st.y * height, st.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // 2. Woven constellation edges (dual-pass glow + crisp core)
    if (config.edges.length > 0) {
      ctx.save();
      ctx.lineCap = "round";
      ctx.strokeStyle = palette.constellationGlow;
      ctx.lineWidth = 5;
      ctx.beginPath();
      for (const [aId, bId] of config.edges) {
        const sa = starMap.get(aId);
        const sb = starMap.get(bId);
        if (!sa || !sb) continue;
        ctx.moveTo(sa.x * width, sa.y * height);
        ctx.lineTo(sb.x * width, sb.y * height);
      }
      ctx.stroke();

      ctx.strokeStyle = palette.constellationStroke;
      ctx.lineWidth = 1.65;
      ctx.beginPath();
      for (const [aId, bId] of config.edges) {
        const sa = starMap.get(aId);
        const sb = starMap.get(bId);
        if (!sa || !sb) continue;
        ctx.moveTo(sa.x * width, sa.y * height);
        ctx.lineTo(sb.x * width, sb.y * height);
      }
      ctx.stroke();
      ctx.restore();
    }

    // 3. Elastic preview tether when a star is selected
    if (config.selectedStarId !== null && pointerInside) {
      const origin = starMap.get(config.selectedStarId);
      if (origin) {
        const hovered = hoveredStarId !== null ? starMap.get(hoveredStarId) : null;
        const tx = hovered ? hovered.x * width : pointerX * width;
        const ty = hovered ? hovered.y * height : pointerY * height;
        ctx.save();
        ctx.strokeStyle = palette.accent;
        ctx.lineWidth = 1.5;
        ctx.setLineDash([6, 6]);
        ctx.beginPath();
        ctx.moveTo(origin.x * width, origin.y * height);
        ctx.lineTo(tx, ty);
        ctx.stroke();
        ctx.restore();
      }
    }

    // 4. Interactive guide & named primary stars
    for (const star of config.stars) {
      const sx = star.x * width;
      const sy = star.y * height;
      const isSelected = star.id === config.selectedStarId;
      const isHovered = star.id === hoveredStarId;
      const pulse = config.reducedMotion
        ? 1
        : 0.86 + 0.14 * Math.sin(elapsed * 2.4 + star.id * 1.3);
      const baseR = (star.primary ? 3.2 : 2.2) + star.mag * 1.4;
      const col = starColor(star.tint, palette.isLight);

      // Soft star halo
      const haloR = baseR * (isHovered || isSelected ? 4.8 : 3.2);
      const halo = ctx.createRadialGradient(sx, sy, 0, sx, sy, haloR);
      halo.addColorStop(0, palette.isLight ? "rgba(8,145,178,0.45)" : "rgba(226,238,248,0.72)");
      halo.addColorStop(0.45, palette.isLight ? "rgba(13,148,136,0.16)" : "rgba(45,212,191,0.22)");
      halo.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(sx, sy, haloR, 0, Math.PI * 2);
      ctx.fill();

      // 4-point diffraction cross for primary stars
      if (star.primary) {
        const spike = baseR * 2.9 * pulse;
        ctx.strokeStyle = col;
        ctx.globalAlpha = palette.isLight ? 0.55 : 0.78;
        ctx.lineWidth = 1.0;
        ctx.beginPath();
        ctx.moveTo(sx - spike, sy);
        ctx.lineTo(sx + spike, sy);
        ctx.moveTo(sx, sy - spike);
        ctx.lineTo(sx, sy + spike);
        ctx.stroke();
        ctx.globalAlpha = 1;
      }

      // Bright star core
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(sx, sy, baseR * pulse, 0, Math.PI * 2);
      ctx.fill();

      // Hover or selected astrolabe ring
      if (isSelected || isHovered) {
        ctx.save();
        ctx.strokeStyle = isSelected ? "#f59e0b" : palette.accent;
        ctx.lineWidth = isSelected ? 2 : 1.4;
        ctx.beginPath();
        ctx.arc(sx, sy, baseR + (isSelected ? 8.5 : 6.5), 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Star name label
      if (star.name && (star.primary || isHovered || isSelected)) {
        ctx.save();
        ctx.font = isHovered || isSelected ? "600 12px system-ui, sans-serif" : "500 11px system-ui, sans-serif";
        ctx.fillStyle = palette.isLight ? "rgba(17,34,51,0.82)" : "rgba(226,238,248,0.84)";
        ctx.textAlign = "left";
        ctx.textBaseline = "middle";
        ctx.fillText(star.name, sx + baseR + 8, sy - 1);
        ctx.restore();
      }
    }
  };

  const drawMeteors = (dt: number) => {
    const alive: MeteorParticle[] = [];
    for (const m of meteors) {
      if (m.delay > 0) {
        m.delay -= dt;
        alive.push(m);
        continue;
      }
      m.life += dt;
      if (m.life >= m.maxLife) continue;
      m.x += m.vx * dt;
      m.y += m.vy * dt;
      const progress = m.life / m.maxLife;
      const alpha = Math.sin(progress * Math.PI);
      const speed = Math.hypot(m.vx, m.vy) || 1;
      const tailX = m.x - (m.vx / speed) * m.length * (0.4 + 0.6 * alpha);
      const tailY = m.y - (m.vy / speed) * m.length * (0.4 + 0.6 * alpha);

      const grad = ctx.createLinearGradient(m.x, m.y, tailX, tailY);
      grad.addColorStop(0, m.hue);
      grad.addColorStop(0.28, "rgba(94, 234, 212, 0.72)");
      grad.addColorStop(1, "rgba(167, 139, 250, 0)");

      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
      ctx.strokeStyle = grad;
      ctx.lineWidth = 2.4;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(m.x, m.y);
      ctx.lineTo(tailX, tailY);
      ctx.stroke();

      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(m.x, m.y, 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      alive.push(m);
    }
    meteors = alive;
  };

  const renderFrame = (now: number) => {
    if (disposed) return;
    const dt = lastFrame === 0 ? 0.016 : Math.min(0.05, Math.max(0.001, (now - lastFrame) / 1000));
    lastFrame = now;
    if (!config.reducedMotion) {
      elapsed += dt;
      ambientTimer += dt;
      if (ambientTimer > 8.5 && config.spectrum !== "ice-halo" && meteors.length < 4) {
        ambientTimer = 0;
        meteorSeed += 7919;
        meteors.push(...spawnMeteorShower(1, meteorSeed, width, height));
      }
    }

    const palette = AURORA_SPECTRA[config.spectrum];

    // 1. Sky Dome
    const sky = ctx.createLinearGradient(0, 0, 0, height * 0.88);
    sky.addColorStop(0, palette.skyTop);
    sky.addColorStop(0.55, palette.skyMid);
    sky.addColorStop(1, palette.skyHorizon);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, width, height);

    // Day Ice-Halo Parhelion ring
    if (palette.isLight) {
      const sx = width * 0.78;
      const sy = height * 0.30;
      const hr = Math.min(width, height) * 0.24;
      const glow = ctx.createRadialGradient(sx, sy, 8, sx, sy, hr * 1.35);
      glow.addColorStop(0, "rgba(255,255,255,0.88)");
      glow.addColorStop(0.5, "rgba(186,230,253,0.22)");
      glow.addColorStop(1, "rgba(244,251,255,0)");
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(sx, sy, hr * 1.35, 0, Math.PI * 2);
      ctx.fill();
    }

    // 2. Aurora Curtains
    drawAuroraCurtains(palette);

    // 3. Rotating Brass Astrolabe HUD
    if (config.showAstrolabe) {
      drawAstrolabe(palette);
    }

    // 4. Stars & Custom Constellations
    drawConstellationsAndStars(palette);

    // 5. Meteors
    if (meteors.length > 0) {
      drawMeteors(dt);
    }

    // 6. Nordic Fjord & Observatory Dome
    drawFjordAndDome(palette);

    if (now - lastTelemetryPush > 130) {
      lastTelemetryPush = now;
      const coords = computeCelestialCoords(pointerX, pointerY);
      const hovered = hoveredStarId !== null
        ? config.stars.find((s) => s.id === hoveredStarId)?.name ?? null
        : null;
      callbacks.onTelemetry({
        ra: coords.ra,
        dec: coords.dec,
        hoveredStarName: hovered,
        activeMeteors: meteors.length,
      });
    }

    rafId = window.requestAnimationFrame(renderFrame);
  };

  const toNormalized = (event: PointerEvent): { nx: number; ny: number } => {
    const rect = canvas.getBoundingClientRect();
    const rw = Math.max(1, rect.width);
    const rh = Math.max(1, rect.height);
    return {
      nx: Math.max(0, Math.min(1, (event.clientX - rect.left) / rw)),
      ny: Math.max(0, Math.min(1, (event.clientY - rect.top) / rh)),
    };
  };

  const onPointerMove = (event: PointerEvent) => {
    const { nx, ny } = toNormalized(event);
    pointerX = nx;
    pointerY = ny;
    pointerInside = true;
    const hit = findNearestStar(config.stars, nx, ny, 0.044);
    hoveredStarId = hit ? hit.id : null;
    canvas.style.cursor = hit ? "pointer" : "crosshair";
  };

  const onPointerLeave = () => {
    pointerInside = false;
    hoveredStarId = null;
  };

  const onPointerDown = (event: PointerEvent) => {
    if (event.button !== 0) return;
    const { nx, ny } = toNormalized(event);
    pointerX = nx;
    pointerY = ny;
    pointerInside = true;
    const hit = findNearestStar(config.stars, nx, ny, 0.048);
    callbacks.onStarClick(hit ? hit.id : null);
  };

  resize();
  const observer = typeof ResizeObserver !== "undefined" ? new ResizeObserver(resize) : null;
  observer?.observe(canvas);
  canvas.addEventListener("pointermove", onPointerMove);
  canvas.addEventListener("pointerleave", onPointerLeave);
  canvas.addEventListener("pointerdown", onPointerDown);
  rafId = window.requestAnimationFrame(renderFrame);

  return {
    updateConfig(next: ObservatoryRuntimeConfig) {
      config = next;
    },
    triggerMeteorShower() {
      meteorSeed += 9733;
      const burst = spawnMeteorShower(config.lowPower ? 9 : 16, meteorSeed, width, height);
      meteors = [...meteors.slice(-12), ...burst];
    },
    dispose() {
      disposed = true;
      window.cancelAnimationFrame(rafId);
      observer?.disconnect();
      canvas.removeEventListener("pointermove", onPointerMove);
      canvas.removeEventListener("pointerleave", onPointerLeave);
      canvas.removeEventListener("pointerdown", onPointerDown);
    },
  };
}

export function ObservatoryExplorer(props: ObservatorySceneProps) {
  const isDark = Boolean(props.isDark);
  const lowPower = Boolean(props.lowPower);
  const reducedMotion = Boolean(props.reducedMotion);

  const dialogRef = React.useRef<HTMLDialogElement>(null);
  const canvasRef = React.useRef<HTMLCanvasElement>(null);
  const runtimeRef = React.useRef<ReturnType<typeof createObservatoryCanvas> | null>(null);

  const [active, setActive] = React.useState(false);
  const [spectrum, setSpectrum] = React.useState<AuroraSpectrumId>(() =>
    resolveDefaultSpectrum(isDark),
  );
  const [preset, setPreset] = React.useState<ConstellationPresetId>("big-dipper");
  const [catalog, setCatalog] = React.useState(() => buildStarCatalog("big-dipper"));
  const [edges, setEdges] = React.useState<StarEdge[]>(() => catalog.initialEdges);
  const [selectedStarId, setSelectedStarId] = React.useState<number | null>(null);
  const [solarWind, setSolarWind] = React.useState<number>(1.0);
  const [showAstrolabe, setShowAstrolabe] = React.useState<boolean>(true);
  const [meteorBursts, setMeteorBursts] = React.useState<number>(0);
  const [telemetry, setTelemetry] = React.useState<ObservatoryTelemetry>({
    ra: "11h 04m",
    dec: "+61°45'",
    hoveredStarName: null,
    activeMeteors: 0,
  });

  // Sync default polarity when theme dark mode flips while closed
  React.useEffect(() => {
    if (!active) {
      setSpectrum(resolveDefaultSpectrum(isDark));
    }
  }, [isDark, active]);

  const selectPreset = React.useCallback((nextPreset: ConstellationPresetId) => {
    const nextCat = buildStarCatalog(nextPreset);
    setPreset(nextPreset);
    setCatalog(nextCat);
    setEdges(nextCat.initialEdges);
    setSelectedStarId(null);
  }, []);

  const handleStarClick = React.useCallback((starId: number | null) => {
    if (starId === null) {
      setSelectedStarId(null);
      return;
    }
    setSelectedStarId((prev) => {
      if (prev === null) return starId;
      if (prev === starId) return null;
      setEdges((curr) => toggleStarConnection(curr, prev, starId));
      return starId;
    });
  }, []);

  const triggerMeteorShower = React.useCallback(() => {
    runtimeRef.current?.triggerMeteorShower();
    setMeteorBursts((n) => n + 1);
  }, []);

  // Mount Canvas2D observatory runtime when dialog opens
  React.useEffect(() => {
    if (!active || !canvasRef.current) return;
    const runtime = createObservatoryCanvas(
      canvasRef.current,
      {
        spectrum,
        solarWind,
        showAstrolabe,
        stars: catalog.stars,
        edges,
        selectedStarId,
        lowPower,
        reducedMotion,
      },
      {
        onStarClick: handleStarClick,
        onTelemetry: (next) => {
          setTelemetry((prev) =>
            prev.ra === next.ra &&
            prev.dec === next.dec &&
            prev.hoveredStarName === next.hoveredStarName &&
            prev.activeMeteors === next.activeMeteors
              ? prev
              : next,
          );
        },
      },
    );
    runtimeRef.current = runtime;
    return () => {
      runtime.dispose();
      runtimeRef.current = null;
    };
  }, [active, lowPower, reducedMotion, handleStarClick]);

  // Push live state updates into the running Canvas2D controller without remounting
  React.useEffect(() => {
    runtimeRef.current?.updateConfig({
      spectrum,
      solarWind,
      showAstrolabe,
      stars: catalog.stars,
      edges,
      selectedStarId,
      lowPower,
      reducedMotion,
    });
  }, [spectrum, solarWind, showAstrolabe, catalog.stars, edges, selectedStarId, lowPower, reducedMotion]);

  const handleKeyDown = (event: React.KeyboardEvent) => {
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    if (event.key === "Escape") {
      if (selectedStarId !== null) {
        event.preventDefault();
        event.stopPropagation();
        setSelectedStarId(null);
      } else {
        event.stopPropagation();
      }
      return;
    }
    const lower = event.key.toLowerCase();
    if (lower === "m") {
      event.preventDefault();
      triggerMeteorShower();
    } else if (lower === "a") {
      event.preventDefault();
      setShowAstrolabe((v) => !v);
    } else if (lower === "c") {
      event.preventDefault();
      setEdges([]);
      setSelectedStarId(null);
    } else if (lower === "1") {
      selectPreset("big-dipper");
    } else if (lower === "2") {
      selectPreset("orion");
    } else if (lower === "3") {
      selectPreset("cassiopeia");
    } else if (lower === "4") {
      selectPreset("free");
    }
  };

  const palette = AURORA_SPECTRA[spectrum];
  const kpValue = (1.5 + solarWind * 3.75).toFixed(1);
  const selectedStar = selectedStarId !== null
    ? catalog.stars.find((s) => s.id === selectedStarId) ?? null
    : null;

  const triggerBg = isDark ? "rgba(10, 20, 38, 0.88)" : "rgba(244, 251, 255, 0.92)";
  const triggerFg = isDark ? "#5eead4" : "#0e5a75";
  const triggerBorder = isDark ? "rgba(45, 212, 191, 0.42)" : "rgba(8, 145, 178, 0.34)";

  const chipStyle = (isSelected: boolean): React.CSSProperties => ({
    borderRadius: 12,
    border: `1px solid ${isSelected ? palette.accent : palette.hudBorder}`,
    background: isSelected ? palette.accent : palette.hudBg,
    color: isSelected ? palette.accentText : palette.hudText,
    minHeight: 36,
    padding: "0 12px",
    cursor: "pointer",
    fontSize: 12.5,
    fontWeight: 600,
    backdropFilter: "blur(10px)",
    transition: "background 160ms ease, border-color 160ms ease",
  });

  return (
    <>
      <button
        type="button"
        aria-label="观测星台"
        title="观测星台 · Aurora Observatory"
        onClick={() => {
          dialogRef.current?.showModal();
          setActive(true);
        }}
        style={{
          background: triggerBg,
          color: triggerFg,
          border: `1px solid ${triggerBorder}`,
          width: props.embedded ? 108 : 32,
          height: props.embedded ? 40 : 32,
          borderRadius: 22,
          cursor: "pointer",
          display: "inline-flex",
          gap: 6,
          alignItems: "center",
          justifyContent: "center",
          fontSize: 13,
          fontWeight: 600,
          boxShadow: isDark
            ? "0 4px 16px rgba(4, 10, 22, 0.45)"
            : "0 4px 14px rgba(8, 145, 178, 0.14)",
        }}
      >
        <svg
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.65"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <circle cx="12" cy="12" r="8.5" />
          <ellipse cx="12" cy="12" rx="8.5" ry="3.4" transform="rotate(-26 12 12)" />
          <circle cx="12" cy="12" r="1.8" fill={isDark ? "#f59e0b" : "#b45309"} stroke="none" />
          <path d="M12 1.8v2.2M12 20v2.2M1.8 12h2.2M20 12h2.2" />
        </svg>
        {props.embedded ? "观测星台" : null}
      </button>

      <dialog
        ref={dialogRef}
        aria-label="极光星台 · Aurora Observatory"
        onClose={() => setActive(false)}
        onKeyDown={handleKeyDown}
        style={{
          width: "min(1140px, 96vw)",
          height: "min(760px, 94dvh)",
          maxWidth: "none",
          maxHeight: "none",
          margin: "auto",
          padding: 0,
          border: `1px solid ${palette.hudBorder}`,
          borderRadius: 22,
          background: palette.skyMid,
          overflow: "hidden",
          boxShadow: "0 28px 90px rgba(4, 10, 24, 0.72)",
        }}
      >
        {active ? (
          <div
            style={{
              height: "100%",
              position: "relative",
              isolation: "isolate",
              userSelect: "none",
              fontFamily: "system-ui, -apple-system, BlinkMacSystemFont, sans-serif",
            }}
          >
            <canvas
              ref={canvasRef}
              aria-label="极光星台交互式苍穹星盘画布"
              style={{
                position: "absolute",
                inset: 0,
                width: "100%",
                height: "100%",
                zIndex: 0,
              }}
            />

            {/* Top HUD Row: Astronomical Telemetry + Quick Controls */}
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
                pointerEvents: "none",
              }}
            >
              <div
                style={{
                  pointerEvents: "auto",
                  padding: "11px 15px",
                  borderRadius: 16,
                  background: palette.hudBg,
                  border: `1px solid ${palette.hudBorder}`,
                  color: palette.hudText,
                  backdropFilter: "blur(12px)",
                  fontSize: 12.5,
                  lineHeight: 1.45,
                  minWidth: 224,
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <strong style={{ fontSize: 14 }}>极光星台</strong>
                  <span style={{ color: palette.hudMuted, fontSize: 11.5 }}>
                    {CONSTELLATION_PRESETS[preset].label}
                  </span>
                </div>
                <div
                  style={{
                    marginTop: 4,
                    fontFamily: "ui-monospace, SFMono-Regular, monospace",
                    fontSize: 11.5,
                    color: palette.hudMuted,
                  }}
                >
                  RA {telemetry.ra} · Dec {telemetry.dec}
                </div>
                <div
                  style={{
                    marginTop: 4,
                    display: "flex",
                    gap: 10,
                    fontSize: 11.5,
                    color: palette.accent,
                    fontWeight: 600,
                  }}
                >
                  <span>Kp {kpValue}</span>
                  <span>连星 {edges.length} 条</span>
                  {telemetry.activeMeteors > 0 ? <span>流星 {telemetry.activeMeteors}</span> : null}
                </div>
                {telemetry.hoveredStarName || selectedStar ? (
                  <div style={{ marginTop: 4, fontSize: 11.5, color: palette.hudText }}>
                    {selectedStar
                      ? `已选：${selectedStar.name ?? `星标 #${selectedStar.id + 1}`}（点击另一星辰连线）`
                      : `星标：${telemetry.hoveredStarName}`}
                  </div>
                ) : null}
              </div>

              <div
                style={{
                  pointerEvents: "auto",
                  display: "flex",
                  gap: 8,
                  flexWrap: "wrap",
                  justifyContent: "flex-end",
                }}
              >
                <button
                  type="button"
                  style={chipStyle(meteorBursts > 0 && telemetry.activeMeteors > 0)}
                  title="召唤流星雨 (快捷键 M)"
                  onClick={triggerMeteorShower}
                >
                  ✦ 流星雨 M
                </button>
                <button
                  type="button"
                  aria-pressed={showAstrolabe}
                  style={chipStyle(showAstrolabe)}
                  title="切换黄铜星盘坐标叠加 (快捷键 A)"
                  onClick={() => setShowAstrolabe((v) => !v)}
                >
                  星盘旋转 A
                </button>
                <button
                  type="button"
                  style={chipStyle(false)}
                  onClick={() => dialogRef.current?.close()}
                >
                  退出
                </button>
              </div>
            </div>

            {/* Bottom HUD Row: Constellation Presets + Aurora Conductor */}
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
              {/* Constellation Presets & Clear */}
              <div
                style={{
                  pointerEvents: "auto",
                  padding: "10px 12px",
                  borderRadius: 16,
                  background: palette.hudBg,
                  border: `1px solid ${palette.hudBorder}`,
                  backdropFilter: "blur(12px)",
                  display: "flex",
                  flexDirection: "column",
                  gap: 7,
                }}
              >
                <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                  {(["big-dipper", "orion", "cassiopeia", "free"] as const).map((id) => (
                    <button
                      key={id}
                      type="button"
                      aria-pressed={preset === id}
                      style={chipStyle(preset === id)}
                      onClick={() => selectPreset(id)}
                    >
                      {CONSTELLATION_PRESETS[id].label}
                    </button>
                  ))}
                  <button
                    type="button"
                    style={chipStyle(false)}
                    title="清除所有连星 (快捷键 C)"
                    onClick={() => {
                      setEdges([]);
                      setSelectedStarId(null);
                    }}
                  >
                    清除连线
                  </button>
                </div>
                <div style={{ fontSize: 11, color: palette.hudMuted }}>
                  点击星辰自由连线 · 移动指针引导极光帷幕
                </div>
              </div>

              {/* Aurora Spectrum Switcher + Solar Wind Slider */}
              <div
                style={{
                  pointerEvents: "auto",
                  padding: "10px 13px",
                  borderRadius: 16,
                  background: palette.hudBg,
                  border: `1px solid ${palette.hudBorder}`,
                  backdropFilter: "blur(12px)",
                  display: "flex",
                  flexDirection: "column",
                  gap: 8,
                  minWidth: 256,
                }}
              >
                <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                  {(["ice-halo", "emerald-aurora", "violet-storm"] as const).map((id) => (
                    <button
                      key={id}
                      type="button"
                      aria-pressed={spectrum === id}
                      style={chipStyle(spectrum === id)}
                      onClick={() => setSpectrum(id)}
                    >
                      {AURORA_SPECTRA[id].label}
                    </button>
                  ))}
                </div>
                <label
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 10,
                    fontSize: 12,
                    color: palette.hudText,
                    fontWeight: 600,
                  }}
                >
                  <span style={{ whiteSpace: "nowrap" }}>太阳风 Kp {kpValue}</span>
                  <input
                    type="range"
                    aria-label="太阳风强度"
                    min={0.2}
                    max={2.0}
                    step={0.05}
                    value={solarWind}
                    onChange={(e) => setSolarWind(clampSolarWind(Number(e.target.value)))}
                    style={{
                      flex: 1,
                      accentColor: palette.accent,
                      cursor: "pointer",
                    }}
                  />
                </label>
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
    const themeId = ctx.manifest.contributes.themes[0]?.id ?? "aurora-observatory";
    ctx.ui.replaceRegion(`theme.explore:${themeId}`, ObservatoryExplorer);
  },
});

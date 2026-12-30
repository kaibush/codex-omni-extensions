import React from "react";
import {
  defineClientPlugin,
  OmniServices,
  type OmniProjectsService,
  type OmniSessionSummary,
  type OmniSessionsService
} from "@codex-omni/plugin-sdk";

// ============================================================================
// Types & Constants
// ============================================================================

export type RitualModeId = "deep" | "sprint" | "rest" | "breathe";
export type TimerStatus = "idle" | "running" | "paused" | "completed";
export type SoundChannelId = "rain" | "wind" | "hearth";
export type BreathingPhaseId = "inhale" | "hold" | "exhale";

export interface FocusRitualSettings {
  focusMinutes: number;
  breakMinutes: number;
  chimeEnabled: boolean;
  masterVolume: number;
}

export interface RitualModeSpec {
  readonly id: RitualModeId;
  readonly label: string;
  readonly shortLabel: string;
  readonly subtitle: string;
  readonly accent: string;
  readonly accentGlow: string;
  readonly countsTowardFocus: boolean;
  readonly defaultMinutes: number;
}

export interface FocusTimerState {
  mode: RitualModeId;
  status: TimerStatus;
  totalSec: number;
  remainingSec: number;
  elapsedInSessionSec: number;
  completedCyclesInRun: number;
  lastCompletedMode: RitualModeId | null;
}

export interface SoundMixState {
  enabled: boolean;
  muted: boolean;
  channels: Record<SoundChannelId, number>;
}

export interface SoundPreset {
  readonly id: string;
  readonly label: string;
  readonly channels: Record<SoundChannelId, number>;
}

export interface DailyFocusRecord {
  dateKey: string;
  completedCount: number;
  totalFocusMinutes: number;
  streakDays: number;
  lastActiveDate: string | null;
}

export interface BreathingPhaseSnapshot {
  phase: BreathingPhaseId;
  label: string;
  cue: string;
  cycleIndex: number;
  phaseElapsedSec: number;
  phaseDurationSec: number;
  phaseRemainingSec: number;
  phaseProgress: number;
  orbScale: number;
}

export interface StatusbarPillViewModel {
  text: string;
  tooltip: string;
  isRunning: boolean;
}

export const DEFAULT_FOCUS_SETTINGS: FocusRitualSettings = {
  focusMinutes: 25,
  breakMinutes: 5,
  chimeEnabled: true,
  masterVolume: 45
};

export const RITUAL_MODES: readonly RitualModeSpec[] = [
  {
    id: "deep",
    label: "深度专注",
    shortLabel: "心流",
    subtitle: "沉浸式番茄编码",
    accent: "#38d9c0",
    accentGlow: "rgba(56, 217, 192, 0.28)",
    countsTowardFocus: true,
    defaultMinutes: 25
  },
  {
    id: "sprint",
    label: "心流冲刺",
    shortLabel: "冲刺",
    subtitle: "长周期工程攻坚",
    accent: "#f5b041",
    accentGlow: "rgba(245, 176, 65, 0.28)",
    countsTowardFocus: true,
    defaultMinutes: 45
  },
  {
    id: "rest",
    label: "轻盈小憩",
    shortLabel: "小憩",
    subtitle: "远眺护眼 · 舒展肩颈",
    accent: "#52d68a",
    accentGlow: "rgba(82, 214, 138, 0.26)",
    countsTowardFocus: false,
    defaultMinutes: 5
  },
  {
    id: "breathe",
    label: "呼吸引导",
    shortLabel: "呼吸",
    subtitle: "4-4-6 节律减压",
    accent: "#8fa8ff",
    accentGlow: "rgba(143, 168, 255, 0.30)",
    countsTowardFocus: false,
    defaultMinutes: 3
  }
];

export const SOUND_CHANNELS: readonly {
  id: SoundChannelId;
  label: string;
  hint: string;
  glyph: string;
}[] = [
  { id: "rain", label: "雨窗微雨", hint: "粉噪细雨与檐滴调制", glyph: "🌧" },
  { id: "wind", label: "林间松风", hint: "缓扫带通林梢清风", glyph: "🌲" },
  { id: "hearth", label: "壁炉暖噪", hint: "低通布朗暖意余烬", glyph: "🔥" }
];

export const SOUND_PRESETS: readonly SoundPreset[] = [
  { id: "rainy-study", label: "雨夜书房", channels: { rain: 62, wind: 16, hearth: 34 } },
  { id: "pine-mist", label: "松林晨雾", channels: { rain: 14, wind: 68, hearth: 0 } },
  { id: "hearth-calm", label: "炉火静思", channels: { rain: 22, wind: 0, hearth: 74 } }
];

export const DEFAULT_SOUND_MIX: SoundMixState = {
  enabled: false,
  muted: false,
  channels: { rain: 48, wind: 20, hearth: 0 }
};

const STORAGE_KEY = "omni.plugin.focus-ritual.v1";
const BREATHING_CYCLE = [
  { phase: "inhale" as const, duration: 4, label: "吸气", cue: "吸气 · 缓缓充盈" },
  { phase: "hold" as const, duration: 4, label: "屏息", cue: "屏息 · 静守当下" },
  { phase: "exhale" as const, duration: 6, label: "缓呼", cue: "缓呼 · 释放张力" }
] as const;
const BREATHING_CYCLE_SEC = 14;

// Precomputed 60 precision chronometer tick coordinates around SVG dial (viewBox 0 0 180 180)
const DIAL_TICKS = Array.from({ length: 60 }, (_, idx) => {
  const angle = (idx / 60) * Math.PI * 2 - Math.PI / 2;
  const major = idx % 5 === 0;
  const rInner = major ? 76.5 : 79;
  const rOuter = 82.5;
  return {
    major,
    x1: Number((90 + Math.cos(angle) * rInner).toFixed(2)),
    y1: Number((90 + Math.sin(angle) * rInner).toFixed(2)),
    x2: Number((90 + Math.cos(angle) * rOuter).toFixed(2)),
    y2: Number((90 + Math.sin(angle) * rOuter).toFixed(2))
  };
});

// ============================================================================
// Pure Helper Functions (Exported for Unit Testing)
// ============================================================================

function clampInt(value: unknown, fallback: number, min: number, max: number): number {
  return typeof value === "number" && Number.isFinite(value)
    ? Math.max(min, Math.min(max, Math.round(value)))
    : fallback;
}

export function normalizeFocusSettings(
  raw?: Record<string, unknown> | Partial<FocusRitualSettings>
): FocusRitualSettings {
  const input = (raw ?? {}) as Record<string, unknown>;
  return {
    focusMinutes: clampInt(input.focusMinutes, DEFAULT_FOCUS_SETTINGS.focusMinutes, 10, 90),
    breakMinutes: clampInt(input.breakMinutes, DEFAULT_FOCUS_SETTINGS.breakMinutes, 1, 30),
    chimeEnabled:
      typeof input.chimeEnabled === "boolean"
        ? input.chimeEnabled
        : DEFAULT_FOCUS_SETTINGS.chimeEnabled,
    masterVolume: clampInt(input.masterVolume, DEFAULT_FOCUS_SETTINGS.masterVolume, 0, 100)
  };
}

export function getModeSpec(mode: RitualModeId): RitualModeSpec {
  return RITUAL_MODES.find((item) => item.id === mode) ?? RITUAL_MODES[0]!;
}

export function getModeDurationMinutes(
  mode: RitualModeId,
  settings: FocusRitualSettings
): number {
  switch (mode) {
    case "deep":
      return settings.focusMinutes;
    case "sprint":
      return 45;
    case "rest":
      return settings.breakMinutes;
    case "breathe":
      return 3;
  }
}

export function getModeDurationSec(
  mode: RitualModeId,
  settings: FocusRitualSettings
): number {
  return getModeDurationMinutes(mode, settings) * 60;
}

export function createTimerState(
  mode: RitualModeId,
  settings: FocusRitualSettings
): FocusTimerState {
  const totalSec = getModeDurationSec(mode, settings);
  return {
    mode,
    status: "idle",
    totalSec,
    remainingSec: totalSec,
    elapsedInSessionSec: 0,
    completedCyclesInRun: 0,
    lastCompletedMode: null
  };
}

export function selectTimerMode(
  state: FocusTimerState,
  mode: RitualModeId,
  settings: FocusRitualSettings
): FocusTimerState {
  const totalSec = getModeDurationSec(mode, settings);
  return {
    ...state,
    mode,
    status: "idle",
    totalSec,
    remainingSec: totalSec,
    elapsedInSessionSec: 0
  };
}

export function toggleTimerState(state: FocusTimerState): FocusTimerState {
  if (state.status === "running") {
    return { ...state, status: "paused" };
  }
  if (state.status === "completed") {
    return {
      ...state,
      status: "running",
      remainingSec: state.totalSec,
      elapsedInSessionSec: 0
    };
  }
  return {
    ...state,
    status: "running",
    remainingSec: state.remainingSec > 0 ? state.remainingSec : state.totalSec
  };
}

export function resetTimerState(
  state: FocusTimerState,
  settings: FocusRitualSettings
): FocusTimerState {
  const totalSec = getModeDurationSec(state.mode, settings);
  return {
    ...state,
    status: "idle",
    totalSec,
    remainingSec: totalSec,
    elapsedInSessionSec: 0
  };
}

export function getNextRitualMode(mode: RitualModeId): RitualModeId {
  switch (mode) {
    case "deep":
    case "sprint":
      return "rest";
    case "rest":
    case "breathe":
      return "deep";
  }
}

export function skipTimerMode(
  state: FocusTimerState,
  settings: FocusRitualSettings
): FocusTimerState {
  return selectTimerMode(state, getNextRitualMode(state.mode), settings);
}

export function tickTimerState(
  state: FocusTimerState,
  deltaSec = 1
): { next: FocusTimerState; completed: boolean; completedFocusMinutes: number } {
  if (state.status !== "running" || !Number.isFinite(deltaSec) || deltaSec <= 0) {
    return { next: state, completed: false, completedFocusMinutes: 0 };
  }
  const step = Math.floor(deltaSec);
  if (step <= 0) {
    return { next: state, completed: false, completedFocusMinutes: 0 };
  }
  const nextRemaining = Math.max(0, state.remainingSec - step);
  const actualAdvance = state.remainingSec - nextRemaining;
  const elapsedInSessionSec = state.elapsedInSessionSec + actualAdvance;

  if (nextRemaining === 0) {
    const spec = getModeSpec(state.mode);
    const completedFocusMinutes = spec.countsTowardFocus
      ? Math.max(1, Math.round(state.totalSec / 60))
      : 0;
    return {
      next: {
        ...state,
        status: "completed",
        remainingSec: 0,
        elapsedInSessionSec,
        completedCyclesInRun:
          state.completedCyclesInRun + (spec.countsTowardFocus ? 1 : 0),
        lastCompletedMode: state.mode
      },
      completed: true,
      completedFocusMinutes
    };
  }

  return {
    next: {
      ...state,
      remainingSec: nextRemaining,
      elapsedInSessionSec
    },
    completed: false,
    completedFocusMinutes: 0
  };
}

export function syncTimerToSettings(
  state: FocusTimerState,
  settings: FocusRitualSettings
): FocusTimerState {
  if (state.status !== "idle" && state.status !== "completed") {
    return state;
  }
  const nextTotal = getModeDurationSec(state.mode, settings);
  if (nextTotal === state.totalSec) return state;
  return {
    ...state,
    totalSec: nextTotal,
    remainingSec: state.status === "completed" ? 0 : nextTotal
  };
}

export function formatClock(totalSeconds: number): string {
  const safe = Number.isFinite(totalSeconds) ? Math.max(0, Math.floor(totalSeconds)) : 0;
  const minutes = Math.floor(safe / 60);
  const seconds = safe % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

export function computeRingProgress(totalSec: number, remainingSec: number): number {
  if (!Number.isFinite(totalSec) || totalSec <= 0) return 0;
  const safeRemaining = Number.isFinite(remainingSec)
    ? Math.max(0, Math.min(totalSec, remainingSec))
    : totalSec;
  return Math.max(0, Math.min(1, (totalSec - safeRemaining) / totalSec));
}

export function getBreathingPhase(elapsedSec: number): BreathingPhaseSnapshot {
  const safeElapsed = Number.isFinite(elapsedSec) ? Math.max(0, elapsedSec) : 0;
  const cycleIndex = Math.floor(safeElapsed / BREATHING_CYCLE_SEC) + 1;
  const offset = safeElapsed % BREATHING_CYCLE_SEC;

  let cursor = 0;
  for (const segment of BREATHING_CYCLE) {
    if (offset < cursor + segment.duration) {
      const phaseElapsedSec = offset - cursor;
      const phaseProgress = Math.max(0, Math.min(1, phaseElapsedSec / segment.duration));
      const phaseRemainingSec = Math.max(1, Math.ceil(segment.duration - phaseElapsedSec));
      const ease = 0.5 - 0.5 * Math.cos(phaseProgress * Math.PI);
      const minScale = 0.58;
      const maxScale = 1.0;
      const orbScale =
        segment.phase === "inhale"
          ? minScale + (maxScale - minScale) * ease
          : segment.phase === "hold"
            ? maxScale
            : maxScale - (maxScale - minScale) * ease;
      return {
        phase: segment.phase,
        label: segment.label,
        cue: segment.cue,
        cycleIndex,
        phaseElapsedSec: Number(phaseElapsedSec.toFixed(2)),
        phaseDurationSec: segment.duration,
        phaseRemainingSec,
        phaseProgress: Number(phaseProgress.toFixed(3)),
        orbScale: Number(orbScale.toFixed(3))
      };
    }
    cursor += segment.duration;
  }

  const fallback = BREATHING_CYCLE[0];
  return {
    phase: fallback.phase,
    label: fallback.label,
    cue: fallback.cue,
    cycleIndex,
    phaseElapsedSec: 0,
    phaseDurationSec: fallback.duration,
    phaseRemainingSec: fallback.duration,
    phaseProgress: 0,
    orbScale: 0.58
  };
}

export function formatDateKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function isYesterdayKey(previousKey: string | null, todayKey: string): boolean {
  if (!previousKey) return false;
  const prevMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(previousKey);
  const currMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(todayKey);
  if (!prevMatch || !currMatch) return false;
  const prevUtc = Date.UTC(Number(prevMatch[1]), Number(prevMatch[2]) - 1, Number(prevMatch[3]));
  const currUtc = Date.UTC(Number(currMatch[1]), Number(currMatch[2]) - 1, Number(currMatch[3]));
  return currUtc - prevUtc === 86_400_000;
}

export function createEmptyDailyRecord(todayKey: string = formatDateKey()): DailyFocusRecord {
  return {
    dateKey: todayKey,
    completedCount: 0,
    totalFocusMinutes: 0,
    streakDays: 0,
    lastActiveDate: null
  };
}

export function normalizeDailyRecord(
  raw: unknown,
  todayKey: string = formatDateKey()
): DailyFocusRecord {
  if (!raw || typeof raw !== "object") {
    return createEmptyDailyRecord(todayKey);
  }
  const obj = raw as Partial<DailyFocusRecord>;
  const lastActiveDate =
    typeof obj.lastActiveDate === "string" && /^\d{4}-\d{2}-\d{2}$/.test(obj.lastActiveDate)
      ? obj.lastActiveDate
      : null;
  const streakBase = clampInt(obj.streakDays, 0, 0, 9999);

  if (obj.dateKey === todayKey) {
    return {
      dateKey: todayKey,
      completedCount: clampInt(obj.completedCount, 0, 0, 999),
      totalFocusMinutes: clampInt(obj.totalFocusMinutes, 0, 0, 1440 * 7),
      streakDays: streakBase,
      lastActiveDate
    };
  }

  const preserveStreak =
    lastActiveDate === todayKey || isYesterdayKey(lastActiveDate, todayKey);
  return {
    dateKey: todayKey,
    completedCount: 0,
    totalFocusMinutes: 0,
    streakDays: preserveStreak ? streakBase : 0,
    lastActiveDate: preserveStreak ? lastActiveDate : null
  };
}

export function recordCompletedFocus(
  current: DailyFocusRecord,
  minutes: number,
  todayKey: string = formatDateKey()
): DailyFocusRecord {
  const normalized = normalizeDailyRecord(current, todayKey);
  const addMinutes = clampInt(minutes, 1, 1, 240);
  let nextStreak = normalized.streakDays;
  if (normalized.lastActiveDate === todayKey) {
    nextStreak = Math.max(1, normalized.streakDays);
  } else if (isYesterdayKey(normalized.lastActiveDate, todayKey)) {
    nextStreak = normalized.streakDays + 1;
  } else {
    nextStreak = 1;
  }
  return {
    dateKey: todayKey,
    completedCount: normalized.completedCount + 1,
    totalFocusMinutes: normalized.totalFocusMinutes + addMinutes,
    streakDays: nextStreak,
    lastActiveDate: todayKey
  };
}

export function normalizeSoundMix(raw: unknown): SoundMixState {
  if (!raw || typeof raw !== "object") {
    return {
      enabled: DEFAULT_SOUND_MIX.enabled,
      muted: DEFAULT_SOUND_MIX.muted,
      channels: { ...DEFAULT_SOUND_MIX.channels }
    };
  }
  const obj = raw as Partial<SoundMixState>;
  const ch = (obj.channels && typeof obj.channels === "object"
    ? obj.channels
    : {}) as Record<string, unknown>;
  return {
    enabled: typeof obj.enabled === "boolean" ? obj.enabled : DEFAULT_SOUND_MIX.enabled,
    muted: typeof obj.muted === "boolean" ? obj.muted : DEFAULT_SOUND_MIX.muted,
    channels: {
      rain: clampInt(ch.rain, DEFAULT_SOUND_MIX.channels.rain, 0, 100),
      wind: clampInt(ch.wind, DEFAULT_SOUND_MIX.channels.wind, 0, 100),
      hearth: clampInt(ch.hearth, DEFAULT_SOUND_MIX.channels.hearth, 0, 100)
    }
  };
}

export function formatStatusbarPill(
  state: FocusTimerState,
  intention: string
): StatusbarPillViewModel {
  const spec = getModeSpec(state.mode);
  const clock = formatClock(state.remainingSec);
  const trimmedIntention = intention.trim();
  const statusLabel =
    state.status === "running"
      ? "进行中"
      : state.status === "paused"
        ? "已暂停"
        : state.status === "completed"
          ? "已完成"
          : "就绪";

  let text: string;
  if (state.mode === "breathe") {
    text =
      state.status === "completed"
        ? "✓ 呼吸完成"
        : state.status === "paused"
          ? `⏸ 呼吸 ${clock}`
          : `🌿 呼吸 ${clock}`;
  } else if (state.mode === "rest") {
    text =
      state.status === "completed"
        ? "✓ 小憩完成"
        : state.status === "running"
          ? `☕ 小憩 ${clock}`
          : state.status === "paused"
            ? `⏸ 小憩 ${clock}`
            : `◎ 小憩 ${clock}`;
  } else {
    text =
      state.status === "completed"
        ? `✦ ${spec.shortLabel}完成`
        : state.status === "running"
          ? `▶ ${clock}`
          : state.status === "paused"
            ? `⏸ ${clock}`
            : `◎ ${spec.shortLabel} ${clock}`;
  }

  const parts = [`${spec.label} · ${statusLabel} (${clock})`];
  if (trimmedIntention) parts.push(`目标：${trimmedIntention}`);
  parts.push("点击开始/暂停 · Mod+Shift+F");

  return {
    text,
    tooltip: parts.join(" | "),
    isRunning: state.status === "running"
  };
}

// ============================================================================
// Safe Local Persistence (SSR & Private-Mode Guarded)
// ============================================================================

interface PersistedState {
  daily: DailyFocusRecord;
  intention: string;
  soundMix: SoundMixState;
}

function readPersistedState(todayKey: string): PersistedState {
  const fallback: PersistedState = {
    daily: createEmptyDailyRecord(todayKey),
    intention: "",
    soundMix: normalizeSoundMix(undefined)
  };
  try {
    if (typeof window === "undefined" || !window.localStorage) return fallback;
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<PersistedState>;
    if (!parsed || typeof parsed !== "object") return fallback;
    return {
      daily: normalizeDailyRecord(parsed.daily, todayKey),
      intention: typeof parsed.intention === "string" ? parsed.intention.slice(0, 80) : "",
      soundMix: normalizeSoundMix(parsed.soundMix)
    };
  } catch {
    return fallback;
  }
}

function writePersistedState(data: PersistedState): void {
  try {
    if (typeof window === "undefined" || !window.localStorage) return;
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota or sandbox errors
  }
}

// ============================================================================
// Zero-Dependency Procedural Web Audio Soundscape & Singing Bowl Synthesizer
// ============================================================================

type AudioContextCtor = new () => AudioContext;

function resolveAudioContextCtor(): AudioContextCtor | null {
  if (typeof window === "undefined") return null;
  const host = window as unknown as {
    AudioContext?: AudioContextCtor;
    webkitAudioContext?: AudioContextCtor;
  };
  return host.AudioContext ?? host.webkitAudioContext ?? null;
}

function createCrossfadedBuffer(
  ctx: AudioContext,
  seconds: number,
  fill: (data: Float32Array) => void
): AudioBuffer {
  const length = Math.max(1024, Math.floor(ctx.sampleRate * seconds));
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  fill(data);
  // Normalize peak safely to [-0.85, 0.85]
  let peak = 0;
  for (let i = 0; i < length; i += 1) {
    const abs = Math.abs(data[i] ?? 0);
    if (abs > peak) peak = abs;
  }
  const scale = peak > 0.0001 ? 0.82 / peak : 1;
  for (let i = 0; i < length; i += 1) {
    data[i] = (data[i] ?? 0) * scale;
  }
  // Smooth loop seam crossfade (~60ms) so looping buffers never click
  const fade = Math.min(Math.floor(ctx.sampleRate * 0.06), Math.floor(length / 8));
  for (let i = 0; i < fade; i += 1) {
    const ratio = i / fade;
    const head = data[i] ?? 0;
    const tail = data[length - fade + i] ?? 0;
    data[i] = head * ratio + tail * (1 - ratio);
  }
  return buffer;
}

function buildPinkNoiseBuffer(ctx: AudioContext, seconds = 4): AudioBuffer {
  return createCrossfadedBuffer(ctx, seconds, (data) => {
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (let i = 0; i < data.length; i += 1) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.96900 * b2 + white * 0.1538520;
      b3 = 0.86650 * b3 + white * 0.3104856;
      b4 = 0.55000 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.0168980;
      data[i] = b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362;
      b6 = white * 0.115926;
    }
  });
}

function buildBrownNoiseBuffer(ctx: AudioContext, seconds = 4): AudioBuffer {
  return createCrossfadedBuffer(ctx, seconds, (data) => {
    let last = 0;
    for (let i = 0; i < data.length; i += 1) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.02 * white) / 1.02;
      data[i] = last * 3.5;
    }
  });
}

class ProceduralAmbientEngine {
  private audioCtx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private channelGains: Record<SoundChannelId, GainNode> | null = null;
  private runningSources: AudioScheduledSourceNode[] = [];
  private activeChimes = new Set<OscillatorNode>();
  private ambientActive = false;
  private disposed = false;

  private ensureContext(): AudioContext | null {
    if (this.disposed) return null;
    if (this.audioCtx) return this.audioCtx;
    const Ctor = resolveAudioContextCtor();
    if (!Ctor) return null;

    try {
      const ctx = new Ctor();
      const master = ctx.createGain();
      master.gain.value = 0;
      master.connect(ctx.destination);

      const pinkBuf = buildPinkNoiseBuffer(ctx, 4);
      const brownBuf = buildBrownNoiseBuffer(ctx, 4);

      const makeLoop = (buf: AudioBuffer): AudioBufferSourceNode => {
        const src = ctx.createBufferSource();
        src.buffer = buf;
        src.loop = true;
        src.start();
        this.runningSources.push(src);
        return src;
      };

      const makeLfo = (hz: number, depth: number, target: AudioParam): void => {
        const osc = ctx.createOscillator();
        osc.type = "sine";
        osc.frequency.value = hz;
        const g = ctx.createGain();
        g.gain.value = depth;
        osc.connect(g);
        g.connect(target);
        osc.start();
        this.runningSources.push(osc);
      };

      // 1. 雨窗微雨: window-muffled pink rainwash + subtle modulated droplet shimmer
      const rainOut = ctx.createGain();
      rainOut.gain.value = 0;
      rainOut.connect(master);

      const rainSrc = makeLoop(pinkBuf);
      const rainWashBp = ctx.createBiquadFilter();
      rainWashBp.type = "bandpass";
      rainWashBp.frequency.value = 1150;
      rainWashBp.Q.value = 0.62;
      const rainShelf = ctx.createBiquadFilter();
      rainShelf.type = "highshelf";
      rainShelf.frequency.value = 4200;
      rainShelf.gain.value = -7;
      const rainWashGain = ctx.createGain();
      rainWashGain.gain.value = 0.44;
      rainSrc.connect(rainWashBp);
      rainWashBp.connect(rainShelf);
      rainShelf.connect(rainWashGain);
      rainWashGain.connect(rainOut);

      const dropBp = ctx.createBiquadFilter();
      dropBp.type = "bandpass";
      dropBp.frequency.value = 2650;
      dropBp.Q.value = 1.9;
      const dropGain = ctx.createGain();
      dropGain.gain.value = 0.14;
      makeLfo(0.23, 0.06, dropGain.gain);
      rainSrc.connect(dropBp);
      dropBp.connect(dropGain);
      dropGain.connect(rainOut);

      // 2. 林间松风: slowly sweeping resonant bandpass breeze
      const windOut = ctx.createGain();
      windOut.gain.value = 0;
      windOut.connect(master);

      const windSrc = makeLoop(pinkBuf);
      const windBp = ctx.createBiquadFilter();
      windBp.type = "bandpass";
      windBp.frequency.value = 460;
      windBp.Q.value = 2.3;
      makeLfo(0.085, 210, windBp.frequency);
      const windGain = ctx.createGain();
      windGain.gain.value = 0.56;
      makeLfo(0.055, 0.12, windGain.gain);
      windSrc.connect(windBp);
      windBp.connect(windGain);
      windGain.connect(windOut);

      // 3. 壁炉暖噪: deep low-pass brownian warmth + gentle hearth ember contour
      const hearthOut = ctx.createGain();
      hearthOut.gain.value = 0;
      hearthOut.connect(master);

      const hearthSrc = makeLoop(brownBuf);
      const hearthLp = ctx.createBiquadFilter();
      hearthLp.type = "lowpass";
      hearthLp.frequency.value = 235;
      hearthLp.Q.value = 0.7;
      const hearthBaseGain = ctx.createGain();
      hearthBaseGain.gain.value = 0.65;
      hearthSrc.connect(hearthLp);
      hearthLp.connect(hearthBaseGain);
      hearthBaseGain.connect(hearthOut);

      const emberBp = ctx.createBiquadFilter();
      emberBp.type = "bandpass";
      emberBp.frequency.value = 880;
      emberBp.Q.value = 1.6;
      const emberGain = ctx.createGain();
      emberGain.gain.value = 0.07;
      makeLfo(0.37, 0.04, emberGain.gain);
      hearthSrc.connect(emberBp);
      emberBp.connect(emberGain);
      emberGain.connect(hearthOut);

      this.audioCtx = ctx;
      this.masterGain = master;
      this.channelGains = { rain: rainOut, wind: windOut, hearth: hearthOut };
      return ctx;
    } catch {
      return null;
    }
  }

  syncAmbient(mix: SoundMixState, masterVolume: number, allowPlayback: boolean): void {
    if (this.disposed) return;
    const anyChannel =
      mix.channels.rain > 0 || mix.channels.wind > 0 || mix.channels.hearth > 0;
    const shouldPlay = allowPlayback && mix.enabled && !mix.muted && masterVolume > 0 && anyChannel;
    this.ambientActive = shouldPlay;

    if (!shouldPlay) {
      if (this.activeChimes.size === 0) {
        this.suspend();
      } else if (this.masterGain && this.audioCtx) {
        this.masterGain.gain.setTargetAtTime(0, this.audioCtx.currentTime, 0.04);
      }
      return;
    }

    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || !this.channelGains) return;

    try {
      const now = ctx.currentTime;
      const masterLevel = Math.max(0, Math.min(1, masterVolume / 100)) * 0.55;
      this.masterGain.gain.setTargetAtTime(masterLevel, now, 0.08);
      for (const id of ["rain", "wind", "hearth"] as const) {
        const level = Math.max(0, Math.min(1, mix.channels[id] / 100));
        // Perceptual quadratic curve so low slider values feel delicate
        this.channelGains[id].gain.setTargetAtTime(level * level, now, 0.08);
      }
      if (ctx.state === "suspended") {
        void ctx.resume().catch(() => {});
      }
    } catch {
      // Ignore Web Audio state errors in restricted browsers
    }
  }

  playSingingBowlChime(masterVolume: number): void {
    if (this.disposed || masterVolume <= 0) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    try {
      if (ctx.state === "suspended") {
        void ctx.resume().catch(() => {});
      }
      const now = ctx.currentTime;
      const vol = Math.max(0.05, Math.min(1, masterVolume / 100)) * 0.34;
      const partials: readonly { freq: number; gain: number; delay: number; decay: number }[] = [
        { freq: 256.0, gain: 1.0, delay: 0, decay: 3.4 },
        { freq: 512.8, gain: 0.42, delay: 0.01, decay: 2.8 },
        { freq: 384.0, gain: 0.24, delay: 0.08, decay: 2.9 },
        { freq: 768.6, gain: 0.16, delay: 0.02, decay: 2.0 }
      ];

      for (const p of partials) {
        const osc = ctx.createOscillator();
        const env = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(p.freq, now + p.delay);
        env.gain.setValueAtTime(0.0001, now + p.delay);
        env.gain.linearRampToValueAtTime(vol * p.gain, now + p.delay + 0.03);
        env.gain.exponentialRampToValueAtTime(0.0001, now + p.delay + p.decay);
        osc.connect(env);
        env.connect(ctx.destination);
        this.activeChimes.add(osc);
        osc.onended = () => {
          this.activeChimes.delete(osc);
          try {
            osc.disconnect();
            env.disconnect();
          } catch {
            // Already disconnected
          }
          if (this.activeChimes.size === 0 && !this.ambientActive) {
            this.suspend();
          }
        };
        osc.start(now + p.delay);
        osc.stop(now + p.delay + p.decay + 0.05);
      }
    } catch {
      // Ignore playback errors when autoplay policy blocks audio
    }
  }

  suspend(): void {
    const ctx = this.audioCtx;
    if (!ctx || this.disposed) return;
    try {
      if (this.masterGain) {
        this.masterGain.gain.setTargetAtTime(0, ctx.currentTime, 0.04);
      }
      if (ctx.state === "running") {
        void ctx.suspend().catch(() => {});
      }
    } catch {
      // Ignore suspend errors
    }
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    for (const src of this.runningSources) {
      try {
        src.stop();
        src.disconnect();
      } catch {
        // Ignore already-stopped nodes
      }
    }
    this.runningSources = [];
    for (const osc of this.activeChimes) {
      try {
        osc.stop();
        osc.disconnect();
      } catch {
        // Ignore
      }
    }
    this.activeChimes.clear();
    const ctx = this.audioCtx;
    this.audioCtx = null;
    this.masterGain = null;
    this.channelGains = null;
    if (ctx) {
      try {
        if (ctx.state !== "closed") {
          void ctx.close().catch(() => {});
        }
      } catch {
        // Ignore close errors
      }
    }
  }
}

// ============================================================================
// Optional Active AI Session Reader (`omni.sessions`)
// ============================================================================

interface ActiveTasksSnapshot {
  available: boolean;
  runningCount: number;
  sampleTitle: string | null;
}

function readActiveAiTasks(
  sessions: OmniSessionsService | undefined,
  projects: OmniProjectsService | undefined,
  hintProjectId?: string | null
): ActiveTasksSnapshot {
  if (!sessions) {
    return { available: false, runningCount: 0, sampleTitle: null };
  }
  const seen = new Map<string, OmniSessionSummary>();
  const addList = (list: OmniSessionSummary[] | undefined) => {
    if (!Array.isArray(list)) return;
    for (const s of list) {
      if (s && !s.archived && s.isRunning) {
        seen.set(s.id, s);
      }
    }
  };

  try {
    const projectIds = new Set<string>();
    if (hintProjectId) projectIds.add(hintProjectId);
    if (projects && typeof projects.list === "function") {
      for (const p of projects.list()) {
        if (p?.id) projectIds.add(p.id);
      }
    }
    if (typeof sessions.getActive === "function") {
      const active = sessions.getActive();
      if (active) {
        if (active.projectId) projectIds.add(active.projectId);
        if (!active.archived && active.isRunning) {
          seen.set(active.id, active);
        }
      }
    }
    if (typeof sessions.listByProject === "function") {
      for (const pid of projectIds) {
        addList(sessions.listByProject(pid));
      }
    }
  } catch {
    return { available: false, runningCount: 0, sampleTitle: null };
  }

  const running = [...seen.values()];
  return {
    available: true,
    runningCount: running.length,
    sampleTitle: running[0]?.title || null
  };
}

// ============================================================================
// Plugin Entrypoint
// ============================================================================

interface StoreSnapshot {
  settings: FocusRitualSettings;
  timer: FocusTimerState;
  soundMix: SoundMixState;
  daily: DailyFocusRecord;
  intention: string;
  aiTasks: ActiveTasksSnapshot;
}

export default defineClientPlugin({
  activate(ctx) {
    let settings = normalizeFocusSettings(ctx.settings.getAll());
    let statusbarDispose: ReturnType<typeof ctx.ui.registerStatusbarItem> | null = null;
    const persisted = readPersistedState(formatDateKey());

    let timer = createTimerState("deep", settings);
    let soundMix = persisted.soundMix;
    let daily = persisted.daily;
    let intention = persisted.intention;
    let lastHintProjectId: string | null = null;

    const canReadWorkspace = ctx.hasPermission("workspace:read");
    const sessions = canReadWorkspace ? ctx.optional(OmniServices.JobsSessions) : undefined;
    const projects = canReadWorkspace ? ctx.optional(OmniServices.Projects) : undefined;
    let aiTasks = readActiveAiTasks(sessions, projects, lastHintProjectId);

    const audioEngine = new ProceduralAmbientEngine();
    let stopTicking: (() => void) | null = null;

    const listeners = new Set<() => void>();
    let snapshot: StoreSnapshot = {
      settings,
      timer,
      soundMix,
      daily,
      intention,
      aiTasks
    };

    const getSnapshot = () => snapshot;
    const subscribe = (listener: () => void) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    };

    const persistNow = () => {
      writePersistedState({ daily, intention, soundMix });
    };

    const syncAudio = () => {
      const allowPlayback = timer.status !== "paused";
      audioEngine.syncAmbient(soundMix, settings.masterVolume, allowPlayback);
    };

    const publish = () => {
      snapshot = { settings, timer, soundMix, daily, intention, aiTasks };
      for (const listener of listeners) {
        try {
          listener();
        } catch {
          // Isolate UI subscriber error
        }
      }
    };

    const clearTicker = () => {
      if (stopTicking) {
        const stop = stopTicking;
        stopTicking = null;
        stop();
      }
    };

    const ensureTicker = () => {
      if (timer.status !== "running") {
        clearTicker();
        return;
      }
      if (stopTicking) return;
      stopTicking = ctx.setInterval(() => {
        const result = tickTimerState(timer, 1);
        timer = result.next;
        if (result.completed) {
          clearTicker();
          if (result.completedFocusMinutes > 0) {
            daily = recordCompletedFocus(daily, result.completedFocusMinutes, formatDateKey());
            persistNow();
          }
          if (settings.chimeEnabled && !soundMix.muted) {
            audioEngine.playSingingBowlChime(settings.masterVolume);
          }
          syncAudio();
        }
        publish();
      }, 1000);
    };

    const refreshSessions = () => {
      aiTasks = readActiveAiTasks(sessions, projects, lastHintProjectId);
      publish();
    };

    if (sessions && typeof sessions.subscribe === "function") {
      try {
        ctx.onDispose(sessions.subscribe(refreshSessions));
      } catch {
        // Ignore if host revokes workspace:read at runtime
      }
    }
    if (projects && typeof projects.subscribe === "function") {
      try {
        ctx.onDispose(projects.subscribe(refreshSessions));
      } catch {
        // Ignore if host revokes workspace:read at runtime
      }
    }

    // --- Actions ---
    const actions = {
      toggle(): FocusTimerState {
        timer = toggleTimerState(timer);
        ensureTicker();
        syncAudio();
        publish();
        return timer;
      },
      selectMode(mode: RitualModeId, autoStart = false): FocusTimerState {
        timer = selectTimerMode(timer, mode, settings);
        if (autoStart) {
          timer = toggleTimerState(timer);
        }
        ensureTicker();
        syncAudio();
        publish();
        return timer;
      },
      reset(): FocusTimerState {
        timer = resetTimerState(timer, settings);
        ensureTicker();
        syncAudio();
        publish();
        return timer;
      },
      skip(): FocusTimerState {
        timer = skipTimerMode(timer, settings);
        ensureTicker();
        syncAudio();
        publish();
        return timer;
      },
      setIntention(next: string): void {
        intention = next.slice(0, 80);
        persistNow();
        publish();
      },
      toggleSoundEnabled(): void {
        const currentlyOn = soundMix.enabled && !soundMix.muted;
        if (currentlyOn) {
          soundMix = { ...soundMix, enabled: false };
        } else {
          const allZero =
            soundMix.channels.rain === 0 &&
            soundMix.channels.wind === 0 &&
            soundMix.channels.hearth === 0;
          soundMix = {
            enabled: true,
            muted: false,
            channels: allZero ? { ...DEFAULT_SOUND_MIX.channels } : soundMix.channels
          };
        }
        persistNow();
        syncAudio();
        publish();
      },
      toggleMute(): void {
        soundMix = { ...soundMix, muted: !soundMix.muted };
        persistNow();
        syncAudio();
        publish();
      },
      setChannelLevel(channel: SoundChannelId, value: number): void {
        const clamped = clampInt(value, 0, 0, 100);
        soundMix = {
          ...soundMix,
          enabled: clamped > 0 ? true : soundMix.enabled,
          muted: clamped > 0 ? false : soundMix.muted,
          channels: { ...soundMix.channels, [channel]: clamped }
        };
        persistNow();
        syncAudio();
        publish();
      },
      applyPreset(preset: SoundPreset): void {
        soundMix = {
          enabled: true,
          muted: false,
          channels: { ...preset.channels }
        };
        persistNow();
        syncAudio();
        publish();
      },
      setLocalVolume(value: number): void {
        settings = { ...settings, masterVolume: clampInt(value, settings.masterVolume, 0, 100) };
        syncAudio();
        publish();
      },
      previewChime(): void {
        if (!soundMix.muted) {
          audioEngine.playSingingBowlChime(Math.max(25, settings.masterVolume));
        }
      },
      syncProjectHint(projectId: string | null): void {
        if (!sessions || projectId === lastHintProjectId) return;
        lastHintProjectId = projectId;
        aiTasks = readActiveAiTasks(sessions, projects, lastHintProjectId);
        publish();
      }
    };

    ctx.settings.onChange((rawNext) => {
      settings = normalizeFocusSettings(rawNext);
      syncStatusbarVisibility(rawNext.showStatusbar !== false);
      timer = syncTimerToSettings(timer, settings);
      syncAudio();
      publish();
    });

    ctx.commands.register({
      id: "focus-ritual.toggle",
      title: "心流仪式台：开始 / 暂停计时",
      slash: "/focus",
      keybinding: "Mod+Shift+F",
      run: (arg?: unknown) => {
        const token = typeof arg === "string" ? arg.trim().toLowerCase() : "";
        let next: FocusTimerState;
        if (token === "reset") {
          next = actions.reset();
        } else if (token === "skip" || token === "next") {
          next = actions.skip();
        } else if (
          token === "deep" ||
          token === "sprint" ||
          token === "rest" ||
          token === "breathe"
        ) {
          next = actions.selectMode(token, true);
        } else {
          next = actions.toggle();
        }
        return {
          mode: next.mode,
          status: next.status,
          running: next.status === "running",
          remainingSec: next.remainingSec,
          clock: formatClock(next.remainingSec)
        };
      }
    });

    ctx.onDispose(() => {
      clearTicker();
      audioEngine.dispose();
      listeners.clear();
    });

    ctx.commands.register({
      id: "focus-ritual.open",
      title: "打开心流仪式台",
      run: () => ctx.optional(OmniServices.Window)?.openView("focus-ritual")
    });
    ctx.ui.registerMenu({
      id: "focus-ritual-menu", menuId: "header/more", label: "心流仪式台",
      icon: "timer", command: "focus-ritual.open"
    });

    // --- UI: Statusbar Pill ---
    function StatusbarPill(_props: { isDark: boolean }) {
      const snap = React.useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
      const pill = formatStatusbarPill(snap.timer, snap.intention);
      const spec = getModeSpec(snap.timer.mode);

      return (
        <button
          type="button"
          className="omni-fr-pill"
          title={pill.tooltip}
          aria-label={pill.tooltip}
          aria-pressed={pill.isRunning}
          onClick={() => actions.toggle()}
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: "5px",
            color: "inherit",
            font: "inherit",
            fontVariantNumeric: "tabular-nums",
            whiteSpace: "nowrap",
            cursor: "pointer",
            border: 0,
            background: "none",
            padding: "0 2px"
          }}
        >
          {pill.isRunning && (
            <span
              aria-hidden="true"
              style={{
                width: "6px",
                height: "6px",
                borderRadius: "999px",
                background: spec.accent,
                boxShadow: `0 0 8px ${spec.accent}`,
                display: "inline-block"
              }}
            />
          )}
          <span>{pill.text}</span>
        </button>
      );
    }

    // --- UI: Workbench Right Panel ---
    function FocusRitualView(props: { projectId: string | null; sessionId: string | null }) {
      const snap = React.useSyncExternalStore(subscribe, getSnapshot, getSnapshot);

      React.useEffect(() => {
        actions.syncProjectHint(props.projectId);
      }, [props.projectId]);

      React.useEffect(() => {
        return () => {
          // If panel unmounts while soundscape was only previewed idle, keep audio polite
          if (snapshot.timer.status === "idle") {
            audioEngine.suspend();
          }
        };
      }, []);

      const spec = getModeSpec(snap.timer.mode);
      const clock = formatClock(snap.timer.remainingSec);
      const progress = computeRingProgress(snap.timer.totalSec, snap.timer.remainingSec);
      const ringRadius = 68;
      const circumference = 2 * Math.PI * ringRadius;
      const dashOffset = circumference * (1 - progress);
      const isBreathe = snap.timer.mode === "breathe";
      const breathing = getBreathingPhase(snap.timer.elapsedInSessionSec);
      const nextModeSpec = getModeSpec(getNextRitualMode(snap.timer.mode));
      const anyAudioChannel =
        snap.soundMix.channels.rain > 0 ||
        snap.soundMix.channels.wind > 0 ||
        snap.soundMix.channels.hearth > 0;
      const soundArmed = snap.soundMix.enabled && !snap.soundMix.muted;
      const soundLive =
        soundArmed &&
        snap.settings.masterVolume > 0 &&
        anyAudioChannel &&
        snap.timer.status !== "paused";
      const soundStatusText = soundLive
        ? "实时合成中"
        : soundArmed && snap.timer.status === "paused"
          ? "随计时暂停"
          : snap.soundMix.muted
            ? "已静音"
            : "待开启";

      const primaryBtnLabel =
        snap.timer.status === "running"
          ? "暂停"
          : snap.timer.status === "paused"
            ? "继续"
            : snap.timer.status === "completed"
              ? "再来一轮"
              : isBreathe
                ? "开始呼吸"
                : "开始心流";

      const rootStyle = {
        "--fr-accent": spec.accent,
        "--fr-glow": spec.accentGlow
      } as React.CSSProperties;

      const effectiveAiTasks =
        props.projectId && sessions && snap.aiTasks.runningCount === 0
          ? readActiveAiTasks(sessions, projects, props.projectId)
          : snap.aiTasks;

      return (
        <section
          className="omni-fr"
          aria-label="心流仪式台"
          data-mode={snap.timer.mode}
          data-status={snap.timer.status}
          style={rootStyle}
        >
          <style>{PANEL_STYLES}</style>

          {/* Hero Sanctuary Stage */}
          <div className="fr-stage">
            <div className="fr-stage-top">
              <span className="fr-mode-pill">
                <span className={`fr-dot${snap.timer.status === "running" ? " pulsing" : ""}`} />
                <strong>{spec.label}</strong>
              </span>
              {effectiveAiTasks.available && (
                <span
                  className={`fr-ai-badge${effectiveAiTasks.runningCount > 0 ? " active" : ""}`}
                  title={
                    effectiveAiTasks.sampleTitle
                      ? `并行任务：${effectiveAiTasks.sampleTitle}`
                      : "当前无后台运行中的 AI 会话"
                  }
                >
                  {effectiveAiTasks.runningCount > 0
                    ? `✦ ${effectiveAiTasks.runningCount} 个 AI 任务并行中`
                    : "◎ AI 待命"}
                </span>
              )}
            </div>

            <div className="fr-dial-wrap">
              <svg
                className="fr-svg"
                viewBox="0 0 180 180"
                role="img"
                aria-label={`${spec.label} 剩余时间 ${clock}`}
              >
                <defs>
                  <linearGradient id="fr-ring-grad" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor={spec.accent} stopOpacity="1" />
                    <stop offset="100%" stopColor="#ffffff" stopOpacity="0.88" />
                  </linearGradient>
                </defs>
                {/* Chronometer hairline ticks */}
                <g className="fr-ticks" aria-hidden="true">
                  {DIAL_TICKS.map((t, idx) => (
                    <line
                      key={idx}
                      x1={t.x1}
                      y1={t.y1}
                      x2={t.x2}
                      y2={t.y2}
                      stroke="currentColor"
                      strokeOpacity={t.major ? 0.32 : 0.13}
                      strokeWidth={t.major ? 1.3 : 0.85}
                      strokeLinecap="round"
                    />
                  ))}
                </g>
                {/* Track circle */}
                <circle
                  cx="90"
                  cy="90"
                  r={ringRadius}
                  fill="none"
                  stroke="rgba(255,255,255,0.10)"
                  strokeWidth="5.5"
                />
                {/* Progress arc */}
                <circle
                  className="fr-arc"
                  cx="90"
                  cy="90"
                  r={ringRadius}
                  fill="none"
                  stroke="url(#fr-ring-grad)"
                  strokeWidth="5.5"
                  strokeLinecap="round"
                  strokeDasharray={circumference.toFixed(2)}
                  strokeDashoffset={dashOffset.toFixed(2)}
                  transform="rotate(-90 90 90)"
                />
              </svg>

              {isBreathe ? (
                <div className="fr-breathe-core">
                  <div
                    className={`fr-orb${snap.timer.status === "running" ? " live" : ""}`}
                    style={{ transform: `scale(${breathing.orbScale})` }}
                    aria-hidden="true"
                  />
                  <div className="fr-center-text">
                    <span className="fr-breathe-phase">{breathing.label}</span>
                    <span className="fr-clock fr-clock-sm">{clock}</span>
                    <span className="fr-sub">
                      {snap.timer.status === "running"
                        ? `${breathing.cue} · ${breathing.phaseRemainingSec}s`
                        : "4-4-6 吸气 · 屏息 · 缓呼"}
                    </span>
                  </div>
                </div>
              ) : (
                <div className="fr-center-text">
                  <span className="fr-clock">{clock}</span>
                  <span className="fr-sub">
                    {snap.timer.status === "completed"
                      ? `✦ 本轮${spec.label}已完成`
                      : snap.intention.trim() && snap.timer.status === "running"
                        ? snap.intention.trim()
                        : spec.subtitle}
                  </span>
                </div>
              )}
            </div>

            {isBreathe && (
              <div className="fr-breath-steps" aria-label="4-4-6 呼吸阶段">
                {(
                  [
                    { id: "inhale", text: "吸气 4s" },
                    { id: "hold", text: "屏息 4s" },
                    { id: "exhale", text: "缓呼 6s" }
                  ] as const
                ).map((step) => (
                  <span
                    key={step.id}
                    className={
                      snap.timer.status === "running" && breathing.phase === step.id
                        ? "active"
                        : ""
                    }
                  >
                    {step.text}
                  </span>
                ))}
              </div>
            )}

            {/* Transport controls */}
            <div className="fr-controls">
              <button
                type="button"
                className="fr-icon-btn"
                title="重置当前计时"
                aria-label="重置计时"
                onClick={() => actions.reset()}
              >
                ↺
              </button>
              <button
                type="button"
                className="fr-primary-btn"
                aria-pressed={snap.timer.status === "running"}
                onClick={() => actions.toggle()}
              >
                <svg key={snap.timer.status} className="fr-action-icon" viewBox="0 0 20 20" aria-hidden="true">
                  {snap.timer.status === "completed" ? (
                    <path className="fr-check" d="M3 10l5 5 9-10" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" pathLength="1" />
                  ) : (
                    <path fill="currentColor" d={snap.timer.status === "running" ? "M4 3h4v14H4zM12 3h4v14h-4z" : "M5 2l12 8-12 8z"} />
                  )}
                </svg>
                {primaryBtnLabel}
              </button>
              <button
                type="button"
                className="fr-icon-btn"
                title={`切换至「${nextModeSpec.label}」`}
                aria-label={`跳过并切换至${nextModeSpec.label}`}
                onClick={() => actions.skip()}
              >
                ⏭
              </button>
            </div>

            <div role="status" className="fr-completion">
              {snap.timer.status === "completed" ? spec.label + "已完成" : ""}
            </div>
            {snap.timer.status === "completed" && (
              <button
                type="button"
                className="fr-next-banner"
                onClick={() => actions.selectMode(nextModeSpec.id, true)}
              >
                进入下一阶段：{nextModeSpec.label} ({getModeDurationMinutes(nextModeSpec.id, snap.settings)}m) →
              </button>
            )}
          </div>

          {/* 4 Tactile Ritual Mode Chips */}
          <div className="fr-modes" role="group" aria-label="专注仪式模式">
            {RITUAL_MODES.map((m) => {
              const mins = getModeDurationMinutes(m.id, snap.settings);
              const selected = snap.timer.mode === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  className={`fr-mode-chip${selected ? " selected" : ""}`}
                  aria-pressed={selected}
                  style={{ "--chip-accent": m.accent } as React.CSSProperties}
                  onClick={() => actions.selectMode(m.id)}
                >
                  <span className="fr-chip-name">{m.label}</span>
                  <span className="fr-chip-min">{mins}m</span>
                </button>
              );
            })}
          </div>

          {/* Live Focus Intention Input */}
          <label className="fr-intention">
            <span className="fr-label">专注意图</span>
            <input
              type="text"
              value={snap.intention}
              maxLength={80}
              aria-label="此刻专注目标"
              placeholder="此刻专注目标…（例：完成渲染管线重构）"
              onChange={(e) => actions.setIntention(e.target.value)}
            />
          </label>

          {/* Procedural Web Audio Ambient Soundscape Mixer */}
          <div className="fr-card">
            <div className="fr-card-head">
              <div className="fr-card-title">
                <strong>环境声景</strong>
                <span className={`fr-live-tag${soundLive ? " live" : ""}`}>
                  {soundStatusText}
                </span>
              </div>
              <div className="fr-card-actions">
                <button
                  type="button"
                  className="fr-mini-btn"
                  title="试听颂钵完成提示音"
                  onClick={() => actions.previewChime()}
                >
                  🔔 颂钵
                </button>
                <button
                  type="button"
                  className={`fr-mini-btn${soundArmed ? " active" : ""}`}
                  aria-pressed={soundArmed}
                  onClick={() => actions.toggleSoundEnabled()}
                >
                  {soundArmed ? "关闭声景" : "开启声景"}
                </button>
              </div>
            </div>

            <div className="fr-presets" role="group" aria-label="快捷声景预设">
              {SOUND_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  className="fr-preset-btn"
                  onClick={() => actions.applyPreset(preset)}
                >
                  {preset.label}
                </button>
              ))}
            </div>

            <div className="fr-sliders">
              {SOUND_CHANNELS.map((ch) => {
                const val = snap.soundMix.channels[ch.id];
                return (
                  <label key={ch.id} className="fr-slider-row" title={ch.hint}>
                    <span className="fr-slider-name">
                      <span aria-hidden="true">{ch.glyph}</span>
                      <span>{ch.label}</span>
                    </span>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      step={1}
                      aria-label={ch.label}
                      value={val}
                      onChange={(e) => actions.setChannelLevel(ch.id, Number(e.target.value))}
                    />
                    <span className="fr-slider-val">{val}%</span>
                  </label>
                );
              })}

              <label className="fr-slider-row fr-master-row">
                <span className="fr-slider-name">
                  <span aria-hidden="true">{snap.soundMix.muted ? "🔇" : "🔊"}</span>
                  <span>主音量</span>
                </span>
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={1}
                  aria-label="环境音主音量"
                  value={snap.soundMix.muted ? 0 : snap.settings.masterVolume}
                  onChange={(e) => {
                    const nextVol = Number(e.target.value);
                    if (snap.soundMix.muted && nextVol > 0) actions.toggleMute();
                    actions.setLocalVolume(nextVol);
                  }}
                />
                <span className="fr-slider-val">
                  {snap.soundMix.muted ? "静音" : `${snap.settings.masterVolume}%`}
                </span>
              </label>
            </div>
          </div>

          {/* Today's Focus Streak Metrics */}
          <div className="fr-stats" aria-label="今日心流统计">
            <div className="fr-stat">
              <span className="fr-stat-label">今日专注</span>
              <strong className="fr-stat-val">
                {snap.daily.completedCount}
                <small>轮</small>
              </strong>
            </div>
            <div className="fr-stat">
              <span className="fr-stat-label">心流时长</span>
              <strong className="fr-stat-val">
                {snap.daily.totalFocusMinutes}
                <small>分</small>
              </strong>
            </div>
            <div className="fr-stat">
              <span className="fr-stat-label">连续仪式</span>
              <strong className="fr-stat-val">
                {snap.daily.streakDays}
                <small>天</small>
              </strong>
            </div>
          </div>
        </section>
      );
    }

    ctx.ui.registerView({
      id: "focus-ritual",
      container: "workbench.right",
      title: "心流仪式台",
      component: FocusRitualView
    });

    function syncStatusbarVisibility(show: boolean): void {
      if (show && !statusbarDispose) {
        statusbarDispose = ctx.ui.registerStatusbarItem({
          id: "focus-ritual-pill",
          alignment: "right",
          priority: 10,
          tooltip: "心流仪式台 · 点击开始/暂停 (Mod+Shift+F)",
          component: StatusbarPill
        });
      } else if (!show && statusbarDispose) {
        void statusbarDispose();
        statusbarDispose = null;
      }
    }
    syncStatusbarVisibility(ctx.settings.getAll().showStatusbar !== false);
  }
});

// ============================================================================
// Scoped Responsive Styles (Container Queries + Reduced Motion Support)
// ============================================================================

const PANEL_STYLES = `
.omni-fr {
  --fr-accent: #38d9c0;
  --fr-glow: rgba(56, 217, 192, 0.28);
  padding: 10px;
  display: flex;
  flex-direction: column;
  gap: 10px;
  font: 12.5px/1.45 -apple-system, BlinkMacSystemFont, "Segoe UI", system-ui, sans-serif;
  color: inherit;
  container-type: inline-size;
}
.omni-fr * { box-sizing: border-box; }
.omni-fr button {
  font: inherit;
  color: inherit;
  border: 0;
  background: none;
  cursor: pointer;
}
.omni-fr :focus-visible {
  outline: 2px solid var(--fr-accent);
  outline-offset: 2px;
}

.omni-fr .fr-stage {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
  padding: 12px 12px 14px;
  border-radius: 16px;
  color: #eef6f7;
  background:
    radial-gradient(ellipse at 50% 24%, var(--fr-glow), transparent 64%),
    linear-gradient(165deg, #101b27 0%, #0b131e 100%);
  border: 1px solid rgba(255, 255, 255, 0.10);
  box-shadow: 0 12px 28px -14px rgba(0, 0, 0, 0.55);
  overflow: hidden;
}

.omni-fr .fr-stage-top {
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  flex-wrap: wrap;
}
.omni-fr .fr-mode-pill {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 11.5px;
  letter-spacing: 0.02em;
  color: rgba(238, 246, 247, 0.92);
}
.omni-fr .fr-dot {
  width: 7px;
  height: 7px;
  border-radius: 999px;
  background: var(--fr-accent);
  box-shadow: 0 0 10px var(--fr-accent);
}
@media (prefers-reduced-motion: no-preference) {
  .omni-fr .fr-dot.pulsing {
    animation: omni-fr-pulse 2s ease-in-out infinite;
  }
}
@keyframes omni-fr-pulse {
  0%, 100% { opacity: 1; transform: scale(1); }
  50% { opacity: 0.48; transform: scale(0.84); }
}

.omni-fr .fr-ai-badge {
  font-size: 10.5px;
  padding: 2px 7px;
  border-radius: 999px;
  color: rgba(226, 236, 245, 0.72);
  background: rgba(255, 255, 255, 0.07);
  border: 1px solid rgba(255, 255, 255, 0.09);
  white-space: nowrap;
}
.omni-fr .fr-ai-badge.active {
  color: #b7fff0;
  background: rgba(56, 217, 192, 0.14);
  border-color: rgba(56, 217, 192, 0.34);
}

.omni-fr .fr-dial-wrap {
  position: relative;
  width: min(178px, 84%);
  aspect-ratio: 1;
  display: grid;
  place-items: center;
}
.omni-fr .fr-svg {
  width: 100%;
  height: 100%;
  display: block;
  color: #e6f4f6;
}
.omni-fr .fr-arc {
  transition: stroke-dashoffset 0.55s cubic-bezier(0.22, 1, 0.36, 1);
  filter: drop-shadow(0 0 6px var(--fr-glow));
}
.omni-fr .fr-center-text {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  text-align: center;
  padding: 0 22px;
  pointer-events: none;
}
.omni-fr .fr-clock {
  font: 600 31px/1.1 ui-monospace, SFMono-Regular, Menlo, monospace;
  font-variant-numeric: tabular-nums;
  letter-spacing: -0.02em;
  color: #ffffff;
}
.omni-fr .fr-clock-sm {
  font-size: 22px;
  margin-top: 2px;
}
.omni-fr .fr-sub {
  margin-top: 5px;
  font-size: 10.5px;
  color: rgba(219, 234, 240, 0.74);
  max-width: 128px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.omni-fr .fr-breathe-core {
  position: absolute;
  inset: 16%;
  display: grid;
  place-items: center;
  pointer-events: none;
}
.omni-fr .fr-orb {
  width: 100%;
  height: 100%;
  border-radius: 50%;
  background: radial-gradient(circle at 38% 35%, rgba(255, 255, 255, 0.34), var(--fr-glow) 56%, rgba(143, 168, 255, 0.04) 100%);
  border: 1px solid rgba(255, 255, 255, 0.22);
  box-shadow: 0 0 28px var(--fr-glow);
  transition: transform 0.92s ease-in-out;
}
.omni-fr .fr-breathe-phase {
  font-size: 12px;
  font-weight: 600;
  letter-spacing: 0.14em;
  color: var(--fr-accent);
}
.omni-fr .fr-breath-steps {
  display: flex;
  align-items: center;
  gap: 5px;
  font-size: 10.5px;
}
.omni-fr .fr-breath-steps span {
  padding: 2px 7px;
  border-radius: 999px;
  color: rgba(219, 234, 240, 0.65);
  background: rgba(255, 255, 255, 0.06);
  transition: background 180ms ease, color 180ms ease;
}
.omni-fr .fr-breath-steps span.active {
  color: #0b131e;
  background: var(--fr-accent);
  font-weight: 600;
}

.omni-fr .fr-controls {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  width: 100%;
}
.omni-fr .fr-icon-btn {
  width: 34px;
  height: 34px;
  border-radius: 999px;
  display: grid;
  place-items: center;
  font-size: 14px;
  color: rgba(235, 244, 248, 0.84);
  background: rgba(255, 255, 255, 0.08);
  border: 1px solid rgba(255, 255, 255, 0.11);
  transition: background 140ms ease, transform 120ms ease;
}
.omni-fr .fr-icon-btn:hover {
  background: rgba(255, 255, 255, 0.15);
}
.omni-fr .fr-completion {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
}
.omni-fr .fr-action-icon { width: 16px; height: 16px; flex-shrink: 0; }
.omni-fr .fr-primary-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  min-width: 104px;
  height: 36px;
  padding: 0 18px;
  border-radius: 999px;
  font-size: 12.5px;
  font-weight: 600;
  color: #09131c;
  background: var(--fr-accent);
  box-shadow: 0 6px 18px -4px var(--fr-glow);
  transition: filter 140ms ease, transform 120ms ease;
}
.omni-fr .fr-primary-btn:hover {
  filter: brightness(1.07);
}
.omni-fr .fr-primary-btn:active,
.omni-fr .fr-icon-btn:active {
  transform: scale(0.96);
}
.omni-fr .fr-next-banner {
  width: 100%;
  padding: 7px 10px;
  border-radius: 10px;
  font-size: 11.5px;
  font-weight: 550;
  color: #e9fffb;
  background: rgba(255, 255, 255, 0.10);
  border: 1px solid rgba(255, 255, 255, 0.18);
  transition: background 140ms ease;
}
.omni-fr .fr-next-banner:hover {
  background: rgba(255, 255, 255, 0.17);
}

.omni-fr .fr-modes {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 6px;
}
.omni-fr .fr-mode-chip {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  padding: 8px 10px;
  border-radius: 10px;
  border: 1px solid color-mix(in srgb, currentColor 14%, transparent);
  background: color-mix(in srgb, currentColor 4%, transparent);
  transition: border-color 140ms ease, background 140ms ease;
}
.omni-fr .fr-mode-chip:hover {
  border-color: color-mix(in srgb, var(--chip-accent) 65%, transparent);
}
.omni-fr .fr-mode-chip.selected {
  border-color: var(--chip-accent);
  background: color-mix(in srgb, var(--chip-accent) 14%, transparent);
}
.omni-fr .fr-chip-name {
  font-weight: 550;
  font-size: 12px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.omni-fr .fr-chip-min {
  font: 600 11px/1 ui-monospace, SFMono-Regular, Menlo, monospace;
  opacity: 0.72;
  flex: none;
}

.omni-fr .fr-intention {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.omni-fr .fr-label {
  font-size: 11px;
  opacity: 0.72;
  padding-left: 2px;
}
.omni-fr .fr-intention input {
  width: 100%;
  padding: 8px 10px;
  border-radius: 10px;
  font: inherit;
  font-size: 12px;
  color: inherit;
  background: color-mix(in srgb, currentColor 4%, transparent);
  border: 1px solid color-mix(in srgb, currentColor 15%, transparent);
}
.omni-fr .fr-intention input::placeholder {
  color: currentColor;
  opacity: 0.45;
}

.omni-fr .fr-card {
  padding: 10px;
  border-radius: 12px;
  border: 1px solid color-mix(in srgb, currentColor 13%, transparent);
  background: color-mix(in srgb, currentColor 3.5%, transparent);
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.omni-fr .fr-card-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  flex-wrap: wrap;
}
.omni-fr .fr-card-title {
  display: flex;
  align-items: center;
  gap: 6px;
}
.omni-fr .fr-card-title strong {
  font-size: 12px;
  font-weight: 600;
}
.omni-fr .fr-live-tag {
  font-size: 10px;
  padding: 1px 6px;
  border-radius: 999px;
  opacity: 0.76;
  background: color-mix(in srgb, currentColor 9%, transparent);
}
.omni-fr .fr-live-tag.live {
  opacity: 1;
  color: var(--fr-accent);
  background: color-mix(in srgb, var(--fr-accent) 16%, transparent);
}
.omni-fr .fr-card-actions {
  display: flex;
  align-items: center;
  gap: 5px;
}
.omni-fr .fr-mini-btn {
  padding: 3px 8px;
  border-radius: 999px;
  font-size: 11px;
  border: 1px solid color-mix(in srgb, currentColor 16%, transparent);
  background: color-mix(in srgb, currentColor 5%, transparent);
  transition: border-color 140ms ease, background 140ms ease;
}
.omni-fr .fr-mini-btn:hover {
  border-color: var(--fr-accent);
}
.omni-fr .fr-mini-btn.active {
  border-color: var(--fr-accent);
  background: color-mix(in srgb, var(--fr-accent) 18%, transparent);
}

.omni-fr .fr-presets {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 5px;
}
.omni-fr .fr-preset-btn {
  padding: 5px 6px;
  border-radius: 8px;
  font-size: 11px;
  border: 1px solid color-mix(in srgb, currentColor 12%, transparent);
  background: color-mix(in srgb, currentColor 4%, transparent);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.omni-fr .fr-preset-btn:hover {
  border-color: var(--fr-accent);
}

.omni-fr .fr-sliders {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.omni-fr .fr-slider-row {
  display: grid;
  grid-template-columns: 76px minmax(0, 1fr) 36px;
  align-items: center;
  gap: 6px;
  font-size: 11.5px;
}
.omni-fr .fr-master-row {
  margin-top: 4px;
  padding-top: 6px;
  border-top: 1px dashed color-mix(in srgb, currentColor 14%, transparent);
}
.omni-fr .fr-slider-name {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  white-space: nowrap;
  overflow: hidden;
}
.omni-fr .fr-slider-row input[type="range"] {
  width: 100%;
  height: 22px;
  margin: 0;
  accent-color: var(--fr-accent);
  cursor: pointer;
}
.omni-fr .fr-slider-val {
  text-align: right;
  font: 500 10.5px/1 ui-monospace, SFMono-Regular, Menlo, monospace;
  font-variant-numeric: tabular-nums;
  opacity: 0.75;
}

.omni-fr .fr-stats {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 6px;
}
.omni-fr .fr-stat {
  padding: 8px 6px;
  border-radius: 10px;
  border: 1px solid color-mix(in srgb, currentColor 12%, transparent);
  background: color-mix(in srgb, currentColor 3.5%, transparent);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
}
.omni-fr .fr-stat-label {
  font-size: 10.5px;
  opacity: 0.68;
}
.omni-fr .fr-stat-val {
  font: 650 15px/1.2 ui-monospace, SFMono-Regular, Menlo, monospace;
  font-variant-numeric: tabular-nums;
}
.omni-fr .fr-stat-val small {
  font-family: inherit;
  font-size: 10px;
  font-weight: 500;
  margin-left: 2px;
  opacity: 0.72;
}

@media (prefers-reduced-motion: no-preference) {
  .omni-fr .fr-action-icon, .omni-fr .fr-next-banner {
    animation: omni-fr-reveal 220ms cubic-bezier(.22,1,.36,1);
  }
  .omni-fr .fr-check {
    stroke-dasharray: 1;
    animation: omni-fr-complete 380ms ease-out;
  }
}
@keyframes omni-fr-reveal {
  from { opacity: 0; transform: translateY(3px); }
}
@keyframes omni-fr-complete {
  from { stroke-dashoffset: 1; }
  to { stroke-dashoffset: 0; }
}
@media (prefers-reduced-motion: reduce) {
  .omni-fr .fr-arc, .omni-fr .fr-orb, .omni-fr button { transition: none; }
  .omni-fr .fr-orb, .omni-fr button:active { transform: none !important; }
}
@container (max-width: 240px) {
  .omni-fr { padding: 8px; gap: 8px; }
  .omni-fr .fr-dial-wrap { width: min(146px, 90%); }
  .omni-fr .fr-clock { font-size: 25px; }
  .omni-fr .fr-modes { grid-template-columns: 1fr; }
  .omni-fr .fr-slider-row { grid-template-columns: 66px minmax(0, 1fr) 32px; }
  .omni-fr .fr-presets { grid-template-columns: 1fr; }
}
@media (max-width: 639px) {
  .omni-fr button { min-height: 44px; touch-action: manipulation; }
  .omni-fr .fr-icon-btn { min-width: 44px; }
  .omni-fr .fr-intention input { font-size: 16px; min-height: 44px; }
  .omni-fr .fr-slider-row input[type="range"] { min-height: 44px; }
}
`;

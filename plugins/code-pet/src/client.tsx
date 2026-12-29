import React from "react";
import {
  defineClientPlugin,
  OmniServices,
  type OmniHostRuntimeTelemetry,
  type OmniSessionSummary
} from "@codex-omni/plugin-sdk";

// ---------------------------------------------------------------------------
// Types & Registries
// ---------------------------------------------------------------------------

export type PetSpeciesId = "aurora-fox" | "pixel-cat" | "orb-bot" | "jade-dragon";
export type PetMood = "coding" | "celebrating" | "happy" | "sleepy";
export type SnackId = "espresso" | "ramen" | "strawberry";
export type SkyMode = "auto" | "day" | "night";

export interface PetSpeciesMeta {
  readonly id: PetSpeciesId;
  readonly name: string;
  readonly enName: string;
  readonly tagline: string;
  readonly accent: string;
  readonly accentSoft: string;
  readonly glow: string;
  readonly moodLines: Readonly<Record<PetMood, readonly string[]>>;
}

export interface PetSnackMeta {
  readonly id: SnackId;
  readonly icon: string;
  readonly name: string;
  readonly benefit: string;
  readonly energyDelta: number;
  readonly happinessDelta: number;
  readonly xpDelta: number;
  readonly cooldownMs: number;
  readonly reaction: string;
}

export interface PetRankMeta {
  readonly minLevel: number;
  readonly title: string;
  readonly badge: string;
}

export interface PetLevelInfo {
  readonly level: number;
  readonly totalXp: number;
  readonly currentLevelXp: number;
  readonly nextLevelXp: number;
  readonly progressPercent: number;
  readonly rankTitle: string;
  readonly rankBadge: string;
  readonly rankIndex: number;
}

export interface PetProgressState {
  readonly xp: number;
  readonly happiness: number;
  readonly energy: number;
  readonly pets: number;
  readonly petCombo: number;
  readonly lastPetAt: number;
  readonly sessionsCheered: number;
  readonly snacksFed: number;
  readonly starHighScore: number;
  readonly celebratingUntil: number;
  readonly happyUntil: number;
  readonly snackCooldowns: Readonly<Record<SnackId, number>>;
}

export interface SessionTransitionResult {
  readonly runningIds: Set<string>;
  readonly runningCount: number;
  readonly finishedIds: string[];
  readonly finishedTitles: string[];
  readonly finishedCount: number;
  readonly activeSessionsCount: number;
}

export interface PetSettings {
  readonly species: PetSpeciesId;
  readonly petName: string;
  readonly wellnessTips: boolean;
}

export const CELEBRATION_DURATION_MS = 8000;
export const HAPPY_DURATION_MS = 5500;
export const SNACK_HAPPY_DURATION_MS = 6000;
export const PET_COMBO_WINDOW_MS = 3500;
export const STAR_GAME_DURATION_SEC = 20;

const STORAGE_KEY = "omni.plugin.code-pet.v1";

export const PET_RANKS: readonly PetRankMeta[] = [
  { minLevel: 1, title: "实习学徒", badge: "🌱" },
  { minLevel: 3, title: "架构助手", badge: "⚡" },
  { minLevel: 6, title: "光影策展人", badge: "✨" },
  { minLevel: 10, title: "终极架构师", badge: "👑" }
] as const;

export const PET_SPECIES_LIST: readonly PetSpeciesMeta[] = [
  {
    id: "aurora-fox",
    name: "极光狐",
    enName: "Aurora Fox",
    tagline: "青金尾焰 · 灵动守望",
    accent: "#14b8a6",
    accentSoft: "rgba(20, 184, 166, 0.16)",
    glow: "#38bdf8",
    moodLines: {
      coding: [
        "极光尾焰已点亮，正在陪你攻克这段逻辑！",
        "专注光环全开，AI 任务正稳步推进中～",
        "竖起耳朵监听每一步改动，节奏很棒！"
      ],
      celebrating: [
        "太棒啦！后台任务顺利跑完，尾巴开心地晃起来了！",
        "完工撒花！快去看看刚出炉的精彩成果吧～"
      ],
      happy: [
        "呜噜～被摸头好舒服，灵感值悄悄上涨！",
        "耳朵抖了抖，收到你的好心情信号啦！"
      ],
      sleepy: [
        "尾巴卷成暖呼呼的团子，随时等你唤醒～",
        "工作台静悄悄的，先打个轻柔的小盹……"
      ]
    }
  },
  {
    id: "pixel-cat",
    name: "像素猫",
    enName: "Pixel Cat",
    tagline: "复古三花 · 键盘巡逻",
    accent: "#f59e0b",
    accentSoft: "rgba(245, 158, 11, 0.16)",
    glow: "#fb923c",
    moodLines: {
      coding: [
        "喵～肉垫已就位，绝不踩到你的快捷键！",
        "8-bit 专注模式启动，盯着任务进度条呢。",
        "尾巴节拍器哒哒摆动，构建顺风顺水！"
      ],
      celebrating: [
        "喵呜！任务搞定啦，赏自己一个小鱼干吧！",
        "像素星花绽放！这次提交一定优雅过关～"
      ],
      happy: [
        "咕噜咕噜～发动了呼噜引擎，治愈度 +100！",
        "蹭蹭你的手心，顺便帮你赶走一只小 Bug！"
      ],
      sleepy: [
        "揣起小手趴在屏幕边，zZz……",
        "没有运行的任务，正是晒太阳打盹的好时候。"
      ]
    }
  },
  {
    id: "orb-bot",
    name: "磁浮球",
    enName: "Orb Bot",
    tagline: "光学核心 · 脉冲领航",
    accent: "#38bdf8",
    accentSoft: "rgba(56, 189, 248, 0.16)",
    glow: "#818cf8",
    moodLines: {
      coding: [
        "光学核心锁定目标，正在同步追踪 AI 算力流。",
        "磁浮环加速运转，代码编译频率处于最佳区间！",
        "遥测正常，保持这股丝滑的研发心流～"
      ],
      celebrating: [
        "嘀嘀！任务执行完毕，已为你点亮庆祝霓虹！",
        "状态码 200 OK！漂亮地完成了一轮冲刺！"
      ],
      happy: [
        "LED 眼阵切换为微笑波形，能量核心暖洋洋的！",
        "接收到友好拍拍，士气模块超频中！"
      ],
      sleepy: [
        "进入低功耗悬浮待机，呼吸灯轻柔脉动中……",
        "算力空闲，建议人类驾驶员也同步补水充能。"
      ]
    }
  },
  {
    id: "jade-dragon",
    name: "玉青龙",
    enName: "Jade Dragon",
    tagline: "青瓷祥云 · 衔珠伴读",
    accent: "#10b981",
    accentSoft: "rgba(16, 185, 129, 0.16)",
    glow: "#34d399",
    moodLines: {
      coding: [
        "青玉灵珠微明，护佑本次构思行云流水。",
        "御风而行，陪你静心雕琢每一行代码。",
        "云气氤氲，AI 伙伴正全速推演方案中～"
      ],
      celebrating: [
        "灵珠生辉！佳作初成，可喜可贺！",
        "云龙腾跃贺完工，快去检阅新成果吧～"
      ],
      happy: [
        "龙须轻扬，灵珠也跟着欢快地转了一圈！",
        "承蒙抚爱，为你添上一缕清朗好手气！"
      ],
      sleepy: [
        "盘卧青云之上静养片刻，心静自然思路清。",
        "暂歇键盘声，恰宜品茶歇目。"
      ]
    }
  }
] as const;

export const PET_SPECIES: Readonly<Record<PetSpeciesId, PetSpeciesMeta>> = {
  "aurora-fox": PET_SPECIES_LIST[0]!,
  "pixel-cat": PET_SPECIES_LIST[1]!,
  "orb-bot": PET_SPECIES_LIST[2]!,
  "jade-dragon": PET_SPECIES_LIST[3]!
};

export const PET_SNACKS_LIST: readonly PetSnackMeta[] = [
  {
    id: "espresso",
    icon: "☕",
    name: "浓缩咖啡",
    benefit: "+能量",
    energyDelta: 32,
    happinessDelta: 8,
    xpDelta: 12,
    cooldownMs: 8000,
    reaction: "☕ 浓缩咖啡真提神，能量瞬间回满！"
  },
  {
    id: "ramen",
    icon: "🍜",
    name: "深夜拉面",
    benefit: "+心情",
    energyDelta: 16,
    happinessDelta: 30,
    xpDelta: 18,
    cooldownMs: 12000,
    reaction: "🍜 暖呼呼的深夜拉面，幸福感拉满啦！"
  },
  {
    id: "strawberry",
    icon: "🍓",
    name: "灵感草莓",
    benefit: "+经验",
    energyDelta: 8,
    happinessDelta: 14,
    xpDelta: 35,
    cooldownMs: 15000,
    reaction: "🍓 酸甜灵感草莓！经验值飞速上涨中～"
  }
] as const;

export const PET_SNACKS: Readonly<Record<SnackId, PetSnackMeta>> = {
  espresso: PET_SNACKS_LIST[0]!,
  ramen: PET_SNACKS_LIST[1]!,
  strawberry: PET_SNACKS_LIST[2]!
};

export const MOOD_META: Readonly<Record<PetMood, { readonly label: string; readonly badge: string; readonly color: string }>> = {
  coding: { label: "编写中", badge: "专注光环", color: "#38bdf8" },
  celebrating: { label: "欢呼中", badge: "完工撒花", color: "#fbbf24" },
  happy: { label: "很开心", badge: "心情超好", color: "#fb7185" },
  sleepy: { label: "小憩中", badge: "轻度休眠", color: "#a78bfa" }
};

export const WELLNESS_TIPS: readonly string[] = [
  "💧 喝口水润润喉吧，灵感需要水分补给～",
  "🧘 活动肩颈、慢慢转转脖子，放松 15 秒！",
  "👀 远眺窗外 20 秒，给眼睛和思绪充个电～",
  "🌿 站起来伸个懒腰，深呼吸一口气再出发！"
] as const;

// ---------------------------------------------------------------------------
// Pure Exported Helpers (Species, XP/Leveling, Mood Engine, Snacks, Actions)
// ---------------------------------------------------------------------------

export function isPetSpeciesId(value: unknown): value is PetSpeciesId {
  return value === "aurora-fox" || value === "pixel-cat" || value === "orb-bot" || value === "jade-dragon";
}

export function getPetSpecies(id: unknown): PetSpeciesMeta {
  return isPetSpeciesId(id) ? PET_SPECIES[id] : PET_SPECIES["aurora-fox"];
}

export function normalizePetSettings(raw: Record<string, unknown> | undefined): PetSettings {
  const input = raw ?? {};
  const species: PetSpeciesId = isPetSpeciesId(input.species) ? input.species : "aurora-fox";
  const rawName = typeof input.petName === "string" ? input.petName.trim() : "";
  const petName = rawName.length > 0 ? rawName.slice(0, 20) : "小光";
  const wellnessTips = input.wellnessTips !== false;
  return { species, petName, wellnessTips };
}

function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.max(min, Math.min(max, Math.round(value)));
}

export function levelXpRequired(level: number): number {
  const safeLevel = Math.max(1, Math.floor(Number.isFinite(level) ? level : 1));
  return 60 + (safeLevel - 1) * 40;
}

export function computePetLevel(totalXp: number): PetLevelInfo {
  const safeXp = Math.max(0, Math.floor(Number.isFinite(totalXp) ? totalXp : 0));
  let level = 1;
  let remaining = safeXp;
  let needed = levelXpRequired(level);
  while (remaining >= needed) {
    remaining -= needed;
    level += 1;
    needed = levelXpRequired(level);
  }
  let rankIndex = 0;
  for (let i = 0; i < PET_RANKS.length; i += 1) {
    if (level >= PET_RANKS[i]!.minLevel) {
      rankIndex = i;
    }
  }
  const rank = PET_RANKS[rankIndex]!;
  return {
    level,
    totalXp: safeXp,
    currentLevelXp: remaining,
    nextLevelXp: needed,
    progressPercent: Math.min(100, Math.round((remaining / needed) * 100)),
    rankTitle: rank.title,
    rankBadge: rank.badge,
    rankIndex
  };
}

export function createInitialPetState(): PetProgressState {
  return {
    xp: 0,
    happiness: 78,
    energy: 82,
    pets: 0,
    petCombo: 0,
    lastPetAt: 0,
    sessionsCheered: 0,
    snacksFed: 0,
    starHighScore: 0,
    celebratingUntil: 0,
    happyUntil: 0,
    snackCooldowns: {
      espresso: 0,
      ramen: 0,
      strawberry: 0
    }
  };
}

export function evaluateSessionTransition(
  sessions: readonly Pick<OmniSessionSummary, "id" | "isRunning" | "archived" | "title">[],
  previousRunningIds: ReadonlySet<string> = new Set<string>()
): SessionTransitionResult {
  const active = sessions.filter((s) => !s.archived);
  const runningIds = new Set<string>();
  const titleById = new Map<string, string>();
  for (const s of sessions) {
    titleById.set(s.id, s.title);
  }
  for (const s of active) {
    if (s.isRunning) {
      runningIds.add(s.id);
    }
  }
  const finishedIds: string[] = [];
  const finishedTitles: string[] = [];
  for (const prevId of previousRunningIds) {
    if (!runningIds.has(prevId)) {
      finishedIds.push(prevId);
      const title = titleById.get(prevId)?.trim();
      if (title) finishedTitles.push(title);
    }
  }
  return {
    runningIds,
    runningCount: runningIds.size,
    finishedIds,
    finishedTitles,
    finishedCount: finishedIds.length,
    activeSessionsCount: active.length
  };
}

export function resolvePetMood(input: {
  runningCount: number;
  celebratingUntil: number;
  happyUntil: number;
  now: number;
}): PetMood {
  if (input.celebratingUntil > input.now) return "celebrating";
  if (input.happyUntil > input.now) return "happy";
  if (input.runningCount > 0) return "coding";
  return "sleepy";
}

export function applySessionTransition(
  state: PetProgressState,
  transition: SessionTransitionResult,
  now: number,
  previousRunningCount = 0
): {
  readonly nextState: PetProgressState;
  readonly celebrated: boolean;
  readonly xpGained: number;
  readonly prevLevel: number;
  readonly nextLevel: number;
  readonly leveledUp: boolean;
} {
  const prevLevel = computePetLevel(state.xp).level;
  if (transition.finishedCount > 0) {
    const xpGained = transition.finishedCount * 20;
    const nextXp = state.xp + xpGained;
    const nextLevel = computePetLevel(nextXp).level;
    return {
      nextState: {
        ...state,
        xp: nextXp,
        happiness: clamp(state.happiness + transition.finishedCount * 12, 0, 100),
        sessionsCheered: state.sessionsCheered + transition.finishedCount,
        celebratingUntil: now + CELEBRATION_DURATION_MS
      },
      celebrated: true,
      xpGained,
      prevLevel,
      nextLevel,
      leveledUp: nextLevel > prevLevel
    };
  }

  if (transition.runningCount > 0 && previousRunningCount === 0) {
    return {
      nextState: {
        ...state,
        celebratingUntil: 0,
        happyUntil: 0
      },
      celebrated: false,
      xpGained: 0,
      prevLevel,
      nextLevel: prevLevel,
      leveledUp: false
    };
  }

  return {
    nextState: state,
    celebrated: false,
    xpGained: 0,
    prevLevel,
    nextLevel: prevLevel,
    leveledUp: false
  };
}

export function applyPetAction(
  state: PetProgressState,
  now: number
): {
  readonly nextState: PetProgressState;
  readonly xpGained: number;
  readonly combo: number;
  readonly prevLevel: number;
  readonly nextLevel: number;
  readonly leveledUp: boolean;
} {
  const prevLevel = computePetLevel(state.xp).level;
  const withinCombo = state.lastPetAt > 0 && now - state.lastPetAt <= PET_COMBO_WINDOW_MS;
  const combo = withinCombo ? Math.min(99, state.petCombo + 1) : 1;
  const comboBonus = Math.min(12, Math.floor((combo - 1) / 2) * 2);
  const xpGained = 8 + comboBonus;
  const nextXp = state.xp + xpGained;
  const nextLevel = computePetLevel(nextXp).level;
  return {
    nextState: {
      ...state,
      xp: nextXp,
      happiness: clamp(state.happiness + 8, 0, 100),
      energy: clamp(state.energy + 2, 0, 100),
      pets: state.pets + 1,
      petCombo: combo,
      lastPetAt: now,
      celebratingUntil: 0,
      happyUntil: now + HAPPY_DURATION_MS
    },
    xpGained,
    combo,
    prevLevel,
    nextLevel,
    leveledUp: nextLevel > prevLevel
  };
}

export function applySnackEffect(
  state: PetProgressState,
  snackId: SnackId,
  now: number
): {
  readonly ok: boolean;
  readonly remainingMs: number;
  readonly snack: PetSnackMeta;
  readonly nextState: PetProgressState;
  readonly prevLevel: number;
  readonly nextLevel: number;
  readonly leveledUp: boolean;
} {
  const snack = PET_SNACKS[snackId];
  const prevLevel = computePetLevel(state.xp).level;
  const readyAt = state.snackCooldowns[snackId] ?? 0;
  if (now < readyAt) {
    return {
      ok: false,
      remainingMs: readyAt - now,
      snack,
      nextState: state,
      prevLevel,
      nextLevel: prevLevel,
      leveledUp: false
    };
  }
  const nextXp = state.xp + snack.xpDelta;
  const nextLevel = computePetLevel(nextXp).level;
  return {
    ok: true,
    remainingMs: 0,
    snack,
    nextState: {
      ...state,
      xp: nextXp,
      energy: clamp(state.energy + snack.energyDelta, 0, 100),
      happiness: clamp(state.happiness + snack.happinessDelta, 0, 100),
      snacksFed: state.snacksFed + 1,
      celebratingUntil: 0,
      happyUntil: now + SNACK_HAPPY_DURATION_MS,
      snackCooldowns: {
        ...state.snackCooldowns,
        [snackId]: now + snack.cooldownMs
      }
    },
    prevLevel,
    nextLevel,
    leveledUp: nextLevel > prevLevel
  };
}

export function applyStarCatchScore(
  state: PetProgressState,
  rawScore: number,
  now: number
): {
  readonly nextState: PetProgressState;
  readonly score: number;
  readonly isNewRecord: boolean;
  readonly xpGained: number;
  readonly prevLevel: number;
  readonly nextLevel: number;
  readonly leveledUp: boolean;
} {
  const score = Math.max(0, Math.floor(Number.isFinite(rawScore) ? rawScore : 0));
  const prevLevel = computePetLevel(state.xp).level;
  const isNewRecord = score > state.starHighScore;
  const xpGained = Math.min(90, score * 3);
  const nextXp = state.xp + xpGained;
  const nextLevel = computePetLevel(nextXp).level;
  return {
    nextState: {
      ...state,
      xp: nextXp,
      happiness: clamp(state.happiness + Math.min(25, score * 2), 0, 100),
      starHighScore: Math.max(state.starHighScore, score),
      celebratingUntil: score > 0 ? now + 5000 : state.celebratingUntil
    },
    score,
    isNewRecord,
    xpGained,
    prevLevel,
    nextLevel,
    leveledUp: nextLevel > prevLevel
  };
}

// ---------------------------------------------------------------------------
// SSR-Safe Local Persistence
// ---------------------------------------------------------------------------

interface PersistedPetData {
  xp: number;
  happiness: number;
  energy: number;
  pets: number;
  sessionsCheered: number;
  snacksFed: number;
  starHighScore: number;
  speciesOverride: PetSpeciesId | null;
  skyMode: SkyMode;
}

function readPersistedPet(): PersistedPetData | null {
  try {
    if (typeof window === "undefined" || !window.localStorage) return null;
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PersistedPetData>;
    if (!parsed || typeof parsed !== "object") return null;
    const skyMode: SkyMode =
      parsed.skyMode === "day" || parsed.skyMode === "night" || parsed.skyMode === "auto"
        ? parsed.skyMode
        : "auto";
    return {
      xp: Math.max(0, Math.floor(typeof parsed.xp === "number" && Number.isFinite(parsed.xp) ? parsed.xp : 0)),
      happiness: clamp(typeof parsed.happiness === "number" ? parsed.happiness : 78, 0, 100),
      energy: clamp(typeof parsed.energy === "number" ? parsed.energy : 82, 0, 100),
      pets: Math.max(0, Math.floor(typeof parsed.pets === "number" && Number.isFinite(parsed.pets) ? parsed.pets : 0)),
      sessionsCheered: Math.max(
        0,
        Math.floor(typeof parsed.sessionsCheered === "number" && Number.isFinite(parsed.sessionsCheered) ? parsed.sessionsCheered : 0)
      ),
      snacksFed: Math.max(
        0,
        Math.floor(typeof parsed.snacksFed === "number" && Number.isFinite(parsed.snacksFed) ? parsed.snacksFed : 0)
      ),
      starHighScore: Math.max(
        0,
        Math.floor(typeof parsed.starHighScore === "number" && Number.isFinite(parsed.starHighScore) ? parsed.starHighScore : 0)
      ),
      speciesOverride: isPetSpeciesId(parsed.speciesOverride) ? parsed.speciesOverride : null,
      skyMode
    };
  } catch {
    return null;
  }
}

function writePersistedPet(data: PersistedPetData): void {
  try {
    if (typeof window === "undefined" || !window.localStorage) return;
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore private-mode / quota errors
  }
}

function resolveNightSky(mode: SkyMode): boolean {
  if (mode === "night") return true;
  if (mode === "day") return false;
  const hour = new Date().getHours();
  return hour < 6 || hour >= 19;
}

// ---------------------------------------------------------------------------
// Bespoke Animated SVG Companions (Mini Statusbar + Full Habitat Stage)
// ---------------------------------------------------------------------------

function MiniPetAvatar(props: { species: PetSpeciesId; mood: PetMood; uid: string }) {
  const { species, mood, uid } = props;
  const happyEyes = mood === "happy" || mood === "celebrating";
  const sleepy = mood === "sleepy";
  const coding = mood === "coding";

  if (species === "aurora-fox") {
    return (
      <svg className="omni-pet-mini-svg" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
        <defs>
          <linearGradient id={`${uid}-fox`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#2dd4bf" />
            <stop offset="65%" stopColor="#0ea5e9" />
            <stop offset="100%" stopColor="#fbbf24" />
          </linearGradient>
        </defs>
        <path d="M4 11 L6 3 L11 8 L13 8 L18 3 L20 11 C21 16 17.5 21 12 21 C6.5 21 3 16 4 11 Z" fill={`url(#${uid}-fox)`} />
        <polygon points="6.6,5.2 9.4,8 6.4,9.8" fill="#fde68a" />
        <polygon points="17.4,5.2 14.6,8 17.6,9.8" fill="#fde68a" />
        <path d="M6.5 14.5 Q12 18.8 17.5 14.5 Q16.5 20.3 12 20.8 Q7.5 20.3 6.5 14.5 Z" fill="#fffbeb" />
        {happyEyes ? (
          <>
            <path d="M7.6 13.4 Q9.2 11.7 10.6 13.4" fill="none" stroke="#0f172a" strokeWidth="1.5" strokeLinecap="round" />
            <path d="M13.4 13.4 Q14.8 11.7 16.4 13.4" fill="none" stroke="#0f172a" strokeWidth="1.5" strokeLinecap="round" />
          </>
        ) : sleepy ? (
          <>
            <path d="M7.8 13.3 Q9.2 14.4 10.5 13.3" fill="none" stroke="#0f172a" strokeWidth="1.4" strokeLinecap="round" />
            <path d="M13.5 13.3 Q14.8 14.4 16.2 13.3" fill="none" stroke="#0f172a" strokeWidth="1.4" strokeLinecap="round" />
          </>
        ) : (
          <>
            <circle cx="9.2" cy="13.2" r="1.45" fill="#0f172a" />
            <circle cx="14.8" cy="13.2" r="1.45" fill="#0f172a" />
            <circle cx="9.7" cy="12.7" r="0.55" fill={coding ? "#67e8f9" : "#ffffff"} />
            <circle cx="15.3" cy="12.7" r="0.55" fill={coding ? "#67e8f9" : "#ffffff"} />
          </>
        )}
        <polygon points="11.1,15.2 12.9,15.2 12,16.4" fill="#0f172a" />
      </svg>
    );
  }

  if (species === "pixel-cat") {
    return (
      <svg
        className="omni-pet-mini-svg"
        viewBox="0 0 24 24"
        width="18"
        height="18"
        shapeRendering="crispEdges"
        aria-hidden="true"
      >
        {/* Ears */}
        <rect x="4" y="4" width="4" height="4" fill="#1e293b" />
        <rect x="16" y="4" width="4" height="4" fill="#f59e0b" />
        <rect x="5" y="6" width="2" height="2" fill="#fda4af" />
        <rect x="17" y="6" width="2" height="2" fill="#fde68a" />
        {/* Head */}
        <rect x="4" y="8" width="16" height="12" fill="#1e293b" />
        <rect x="14" y="8" width="6" height="5" fill="#f59e0b" />
        {/* Muzzle */}
        <rect x="6" y="14" width="12" height="6" fill="#f8fafc" />
        {/* Eyes */}
        {happyEyes ? (
          <>
            <rect x="7" y="11" width="3" height="1" fill="#fbbf24" />
            <rect x="14" y="11" width="3" height="1" fill="#fbbf24" />
          </>
        ) : sleepy ? (
          <>
            <rect x="7" y="12" width="3" height="1" fill="#94a3b8" />
            <rect x="14" y="12" width="3" height="1" fill="#94a3b8" />
          </>
        ) : (
          <>
            <rect x="7" y="11" width="2" height="2" fill={coding ? "#38bdf8" : "#fef08a"} />
            <rect x="15" y="11" width="2" height="2" fill={coding ? "#38bdf8" : "#fef08a"} />
          </>
        )}
        <rect x="11" y="15" width="2" height="2" fill="#fb7185" />
      </svg>
    );
  }

  if (species === "orb-bot") {
    const led =
      mood === "celebrating" ? "#fbbf24" : mood === "happy" ? "#fb7185" : mood === "sleepy" ? "#94a3b8" : "#38bdf8";
    return (
      <svg className="omni-pet-mini-svg" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
        <defs>
          <radialGradient id={`${uid}-orb`} cx="35%" cy="30%" r="70%">
            <stop offset="0%" stopColor="#ffffff" />
            <stop offset="65%" stopColor="#cbd5e1" />
            <stop offset="100%" stopColor="#64748b" />
          </radialGradient>
        </defs>
        <ellipse cx="12" cy="12" rx="10.5" ry="4" fill="none" stroke="#38bdf8" strokeOpacity="0.65" strokeWidth="1.2" transform="rotate(-14 12 12)" />
        <circle cx="12" cy="12" r="8.2" fill={`url(#${uid}-orb)`} />
        <rect x="6.5" y="8.6" width="11" height="6.8" rx="3.4" fill="#0f172a" />
        {happyEyes ? (
          <>
            <path d="M8.4 12.6 Q9.6 10.8 10.8 12.6" fill="none" stroke={led} strokeWidth="1.6" strokeLinecap="round" />
            <path d="M13.2 12.6 Q14.4 10.8 15.6 12.6" fill="none" stroke={led} strokeWidth="1.6" strokeLinecap="round" />
          </>
        ) : sleepy ? (
          <>
            <line x1="8.4" y1="12.2" x2="10.8" y2="12.2" stroke={led} strokeWidth="1.5" strokeLinecap="round" />
            <line x1="13.2" y1="12.2" x2="15.6" y2="12.2" stroke={led} strokeWidth="1.5" strokeLinecap="round" />
          </>
        ) : (
          <>
            <rect x="8.6" y="10.7" width="2.1" height="2.8" rx="1" fill={led} />
            <rect x="13.3" y="10.7" width="2.1" height="2.8" rx="1" fill={led} />
          </>
        )}
      </svg>
    );
  }

  // jade-dragon
  return (
    <svg className="omni-pet-mini-svg" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
      <defs>
        <linearGradient id={`${uid}-jade`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#6ee7b7" />
          <stop offset="100%" stopColor="#059669" />
        </linearGradient>
      </defs>
      {/* Golden baby antlers */}
      <path d="M7.5 8 L6 3.5 M6.8 5.8 L8.5 5" stroke="#fbbf24" strokeWidth="1.5" strokeLinecap="round" fill="none" />
      <path d="M16.5 8 L18 3.5 M17.2 5.8 L15.5 5" stroke="#fbbf24" strokeWidth="1.5" strokeLinecap="round" fill="none" />
      {/* Head */}
      <ellipse cx="12" cy="13.2" rx="7.6" ry="6.4" fill={`url(#${uid}-jade)`} />
      <ellipse cx="12" cy="15.5" rx="5.2" ry="3.2" fill="#ecfdf5" />
      {/* Floating pearl */}
      <circle cx="20.4" cy="7.2" r="2" fill="#fef08a" />
      {happyEyes ? (
        <>
          <path d="M8 12.6 Q9.4 11 10.7 12.6" fill="none" stroke="#064e3b" strokeWidth="1.5" strokeLinecap="round" />
          <path d="M13.3 12.6 Q14.6 11 16 12.6" fill="none" stroke="#064e3b" strokeWidth="1.5" strokeLinecap="round" />
        </>
      ) : sleepy ? (
        <>
          <path d="M8.1 12.6 Q9.4 13.7 10.6 12.6" fill="none" stroke="#064e3b" strokeWidth="1.4" strokeLinecap="round" />
          <path d="M13.4 12.6 Q14.6 13.7 15.9 12.6" fill="none" stroke="#064e3b" strokeWidth="1.4" strokeLinecap="round" />
        </>
      ) : (
        <>
          <circle cx="9.4" cy="12.3" r="1.4" fill="#064e3b" />
          <circle cx="14.6" cy="12.3" r="1.4" fill="#064e3b" />
          <circle cx="9.9" cy="11.8" r="0.5" fill={coding ? "#fef08a" : "#ffffff"} />
          <circle cx="15.1" cy="11.8" r="0.5" fill={coding ? "#fef08a" : "#ffffff"} />
        </>
      )}
    </svg>
  );
}

function StagePetIllustration(props: { species: PetSpeciesId; mood: PetMood; uid: string }) {
  const { species, mood, uid } = props;
  const happyEyes = mood === "happy" || mood === "celebrating";
  const sleepy = mood === "sleepy";
  const coding = mood === "coding";

  return (
    <svg className={`omni-pet-svg mood-${mood}`} viewBox="0 0 180 150" width="180" height="150" aria-hidden="true">
      <defs>
        <radialGradient id={`${uid}-aura`} cx="50%" cy="52%" r="48%">
          <stop offset="0%" stopColor={MOOD_META[mood].color} stopOpacity="0.45" />
          <stop offset="65%" stopColor={MOOD_META[mood].color} stopOpacity="0.12" />
          <stop offset="100%" stopColor={MOOD_META[mood].color} stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`${uid}-fox-tail`} x1="0" y1="1" x2="1" y2="0">
          <stop offset="0%" stopColor="#0f766e" />
          <stop offset="48%" stopColor="#2dd4bf" />
          <stop offset="78%" stopColor="#38bdf8" />
          <stop offset="100%" stopColor="#fcd34d" />
        </linearGradient>
        <linearGradient id={`${uid}-fox-body`} x1="0" y1="0" x2="0.9" y2="1">
          <stop offset="0%" stopColor="#2dd4bf" />
          <stop offset="60%" stopColor="#0ea5e9" />
          <stop offset="100%" stopColor="#0f766e" />
        </linearGradient>
        <radialGradient id={`${uid}-orb-shell`} cx="35%" cy="28%" r="72%">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="55%" stopColor="#e2e8f0" />
          <stop offset="88%" stopColor="#94a3b8" />
          <stop offset="100%" stopColor="#475569" />
        </radialGradient>
        <linearGradient id={`${uid}-jade-body`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#6ee7b7" />
          <stop offset="55%" stopColor="#10b981" />
          <stop offset="100%" stopColor="#047857" />
        </linearGradient>
        <radialGradient id={`${uid}-pearl`} cx="35%" cy="35%" r="65%">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="55%" stopColor="#fef08a" />
          <stop offset="100%" stopColor="#f59e0b" />
        </radialGradient>
      </defs>

      {/* Mood Focus / Celebration Aura */}
      {(coding || mood === "celebrating" || mood === "happy") && (
        <g className="pet-aura">
          <circle cx="90" cy="82" r="62" fill={`url(#${uid}-aura)`} />
          {coding && (
            <circle
              cx="90"
              cy="82"
              r="52"
              fill="none"
              stroke="#38bdf8"
              strokeOpacity="0.45"
              strokeWidth="1.5"
              strokeDasharray="6 6"
              className="pet-orbit-ring"
            />
          )}
        </g>
      )}

      {/* Ground shadow */}
      <ellipse cx="90" cy="134" rx={species === "orb-bot" ? 30 : 42} ry="7.5" fill="rgba(15, 23, 42, 0.24)" />

      {/* Main animated character group */}
      <g className="pet-body-motion">
        {species === "aurora-fox" && (
          <g>
            {/* Fluffy luminous aurora tail */}
            <g className="pet-tail-wag">
              <path
                d="M112 114 C146 112 162 84 150 58 C144 45 129 47 125 60 C121 73 119 88 106 96 Z"
                fill={`url(#${uid}-fox-tail)`}
              />
              <path
                d="M148 56 C153 64 151 74 143 79 C140 72 135 66 130 63 C133 50 144 48 148 56 Z"
                fill="#fef3c7"
                opacity="0.92"
              />
            </g>
            {/* Sitting body */}
            <ellipse cx="88" cy="108" rx="30" ry="24" fill={`url(#${uid}-fox-body)`} />
            {/* Cream chest fluff */}
            <path d="M72 95 Q88 124 104 95 Q95 104 88 102 Q81 104 72 95 Z" fill="#fffbeb" />
            {/* Paws */}
            <ellipse cx="74" cy="127" rx="9" ry="5.5" fill="#fffbeb" />
            <ellipse cx="102" cy="127" rx="9" ry="5.5" fill="#fffbeb" />
            {/* Perky ears */}
            <g className="pet-ear-left">
              <path d="M56 64 L52 24 L80 49 Z" fill="#0d9488" />
              <path d="M58.5 58 L56.5 32 L74 49 Z" fill="#fde68a" />
            </g>
            <g className="pet-ear-right">
              <path d="M120 64 L124 24 L96 49 Z" fill="#0ea5e9" />
              <path d="M117.5 58 L119.5 32 L102 49 Z" fill="#fde68a" />
            </g>
            {/* Head */}
            <path
              d="M50 72 C50 48 68 42 88 42 C108 42 126 48 126 72 C126 92 108 103 88 103 C68 103 50 92 50 72 Z"
              fill={`url(#${uid}-fox-body)`}
            />
            {/* Cheek tufts */}
            <path d="M44 76 L56 71 L54 83 Z" fill="#5eead4" />
            <path d="M132 76 L120 71 L122 83 Z" fill="#7dd3fc" />
            {/* Cream lower face */}
            <path d="M54 78 Q88 94 122 78 C120 94 106 103 88 103 C70 103 56 94 54 78 Z" fill="#fffbeb" />
            {/* Forehead aurora gem */}
            <polygon points="88,49 92,55 88,61 84,55" fill={coding ? "#fef08a" : "#bae6fd"} opacity="0.92" />
            {/* Blush cheeks */}
            <ellipse cx="66" cy="83" rx="6" ry="3.2" fill="#fda4af" opacity={happyEyes ? "0.78" : "0.42"} />
            <ellipse cx="110" cy="83" rx="6" ry="3.2" fill="#fda4af" opacity={happyEyes ? "0.78" : "0.42"} />
            {/* Eyes */}
            {happyEyes ? (
              <>
                <path d="M67 74 Q74 66 81 74" fill="none" stroke="#0f172a" strokeWidth="3.2" strokeLinecap="round" />
                <path d="M95 74 Q102 66 109 74" fill="none" stroke="#0f172a" strokeWidth="3.2" strokeLinecap="round" />
              </>
            ) : sleepy ? (
              <>
                <path d="M68 74 Q74 79 80 74" fill="none" stroke="#0f172a" strokeWidth="2.8" strokeLinecap="round" />
                <path d="M96 74 Q102 79 108 74" fill="none" stroke="#0f172a" strokeWidth="2.8" strokeLinecap="round" />
              </>
            ) : (
              <>
                <circle cx="74" cy="73" r="5.6" fill="#0f172a" />
                <circle cx="102" cy="73" r="5.6" fill="#0f172a" />
                <circle cx="76" cy="71" r="2.1" fill={coding ? "#67e8f9" : "#ffffff"} />
                <circle cx="104" cy="71" r="2.1" fill={coding ? "#67e8f9" : "#ffffff"} />
                <circle cx="72" cy="75.4" r="1.1" fill="#fde68a" />
                <circle cx="100" cy="75.4" r="1.1" fill="#fde68a" />
              </>
            )}
            {/* Nose & mouth */}
            <polygon points="84.5,82 91.5,82 88,86.2" fill="#0f172a" />
            {mood === "celebrating" ? (
              <path d="M82 88 Q88 96 94 88 Z" fill="#fb7185" />
            ) : (
              <path d="M82 88 Q85 91.5 88 88.5 Q91 91.5 94 88" fill="none" stroke="#0f172a" strokeWidth="2" strokeLinecap="round" />
            )}
          </g>
        )}

        {species === "pixel-cat" && (
          <g shapeRendering="crispEdges">
            {/* Pixel twitching tail */}
            <g className="pet-tail-wag">
              <rect x="122" y="106" width="12" height="8" fill="#1e293b" />
              <rect x="132" y="96" width="10" height="12" fill="#1e293b" />
              <rect x="138" y="82" width="10" height="16" fill="#f59e0b" />
              <rect x="142" y="74" width="8" height="10" fill="#fef3c7" />
            </g>
            {/* Body */}
            <rect x="56" y="92" width="68" height="36" fill="#1e293b" />
            <rect x="70" y="96" width="40" height="32" fill="#f8fafc" />
            <rect x="56" y="92" width="16" height="16" fill="#f59e0b" />
            {/* Collar + coding gem */}
            <rect x="64" y="92" width="52" height="6" fill="#ef4444" />
            <rect x="86" y="92" width="8" height="8" fill={coding ? "#38bdf8" : "#fbbf24"} />
            {/* Paws */}
            <rect x="62" y="124" width="16" height="8" fill="#f8fafc" />
            <rect x="102" y="124" width="16" height="8" fill="#f8fafc" />
            <rect x="66" y="128" width="4" height="4" fill="#fda4af" />
            <rect x="106" y="128" width="4" height="4" fill="#fda4af" />
            {/* Ears */}
            <rect x="52" y="28" width="18" height="18" fill="#1e293b" />
            <rect x="56" y="22" width="10" height="8" fill="#1e293b" />
            <rect x="58" y="34" width="8" height="10" fill="#fda4af" />
            <rect x="110" y="28" width="18" height="18" fill="#f59e0b" />
            <rect x="114" y="22" width="10" height="8" fill="#f59e0b" />
            <rect x="114" y="34" width="8" height="10" fill="#fde68a" />
            {/* Head */}
            <rect x="48" y="44" width="84" height="48" fill="#1e293b" />
            <rect x="100" y="44" width="32" height="22" fill="#f59e0b" />
            {/* White lower face */}
            <rect x="56" y="70" width="68" height="22" fill="#f8fafc" />
            {/* Whiskers */}
            <rect x="38" y="72" width="12" height="4" fill="#cbd5e1" />
            <rect x="38" y="80" width="12" height="4" fill="#cbd5e1" />
            <rect x="130" y="72" width="12" height="4" fill="#cbd5e1" />
            <rect x="130" y="80" width="12" height="4" fill="#cbd5e1" />
            {/* Cheek blush */}
            <rect x="58" y="74" width="8" height="6" fill="#fda4af" opacity={happyEyes ? "0.85" : "0.45"} />
            <rect x="114" y="74" width="8" height="6" fill="#fda4af" opacity={happyEyes ? "0.85" : "0.45"} />
            {/* Eyes */}
            {happyEyes ? (
              <>
                <rect x="64" y="60" width="12" height="4" fill="#fbbf24" />
                <rect x="62" y="64" width="4" height="4" fill="#fbbf24" />
                <rect x="74" y="64" width="4" height="4" fill="#fbbf24" />
                <rect x="104" y="60" width="12" height="4" fill="#fbbf24" />
                <rect x="102" y="64" width="4" height="4" fill="#fbbf24" />
                <rect x="114" y="64" width="4" height="4" fill="#fbbf24" />
              </>
            ) : sleepy ? (
              <>
                <rect x="64" y="64" width="14" height="4" fill="#94a3b8" />
                <rect x="102" y="64" width="14" height="4" fill="#94a3b8" />
              </>
            ) : (
              <>
                <rect x="64" y="56" width="12" height="12" fill={coding ? "#38bdf8" : "#fef08a"} />
                <rect x="104" y="56" width="12" height="12" fill={coding ? "#38bdf8" : "#fef08a"} />
                <rect x="68" y="58" width="4" height="4" fill="#ffffff" />
                <rect x="108" y="58" width="4" height="4" fill="#ffffff" />
              </>
            )}
            {/* Nose & mouth */}
            <rect x="86" y="74" width="8" height="6" fill="#fb7185" />
            <rect x="82" y="82" width="16" height="4" fill="#334155" />
            {mood === "celebrating" && <rect x="86" y="84" width="8" height="6" fill="#fb7185" />}
          </g>
        )}

        {species === "orb-bot" && (
          <g>
            {/* Hover glow thruster */}
            <ellipse cx="90" cy="119" rx="22" ry="5" fill="#38bdf8" opacity="0.4" />
            <ellipse cx="90" cy="119" rx="11" ry="2.6" fill="#e0f2fe" opacity="0.85" />
            {/* Back orbital halo */}
            <ellipse
              cx="90"
              cy="76"
              rx="58"
              ry="18"
              fill="none"
              stroke="#818cf8"
              strokeWidth="3"
              strokeOpacity="0.55"
              transform="rotate(-14 90 76)"
            />
            {/* Side acoustic pods */}
            <rect x="38" y="64" width="10" height="24" rx="5" fill="#64748b" />
            <rect x="132" y="64" width="10" height="24" rx="5" fill="#64748b" />
            {/* Top antenna */}
            <line x1="90" y1="34" x2="90" y2="21" stroke="#94a3b8" strokeWidth="3" strokeLinecap="round" />
            <circle cx="90" cy="18" r="5" fill={MOOD_META[mood].color} />
            {/* Main ceramic titanium sphere */}
            <circle cx="90" cy="76" r="42" fill={`url(#${uid}-orb-shell)`} />
            {/* Recessed obsidian glass faceplate */}
            <rect x="57" y="55" width="66" height="40" rx="20" fill="#0f172a" />
            <path d="M68 61 Q90 56 112 61" fill="none" stroke="rgba(255,255,255,0.2)" strokeWidth="2.5" strokeLinecap="round" />
            {/* LED Eyes */}
            {happyEyes ? (
              <>
                <path d="M69 77 Q76 66 83 77" fill="none" stroke={mood === "celebrating" ? "#fbbf24" : "#fb7185"} strokeWidth="4" strokeLinecap="round" />
                <path d="M97 77 Q104 66 111 77" fill="none" stroke={mood === "celebrating" ? "#fbbf24" : "#fb7185"} strokeWidth="4" strokeLinecap="round" />
                <path d="M84 85 Q90 90 96 85" fill="none" stroke="#34d399" strokeWidth="2.4" strokeLinecap="round" />
              </>
            ) : sleepy ? (
              <>
                <path d="M69 76 Q76 81 83 76" fill="none" stroke="#94a3b8" strokeWidth="3.2" strokeLinecap="round" />
                <path d="M97 76 Q104 81 111 76" fill="none" stroke="#94a3b8" strokeWidth="3.2" strokeLinecap="round" />
              </>
            ) : (
              <>
                <rect x="70" y="67" width="12" height="16" rx="6" fill="#38bdf8" />
                <rect x="98" y="67" width="12" height="16" rx="6" fill="#38bdf8" />
                <rect x="73" y="70" width="4" height="5" rx="2" fill="#e0f2fe" />
                <rect x="101" y="70" width="4" height="5" rx="2" fill="#e0f2fe" />
                <circle cx="85" cy="87" r="1.6" fill="#34d399" />
                <circle cx="90" cy="87" r="1.6" fill="#38bdf8" />
                <circle cx="95" cy="87" r="1.6" fill="#a78bfa" />
              </>
            )}
            {/* Front orbital satellite */}
            <g className="pet-pearl-orbit">
              <circle cx="144" cy="60" r="5" fill="#38bdf8" />
              <circle cx="144" cy="60" r="9" fill="#38bdf8" opacity="0.22" />
            </g>
          </g>
        )}

        {species === "jade-dragon" && (
          <g>
            {/* Celadon cloud cushion */}
            <g opacity="0.9">
              <ellipse cx="64" cy="123" rx="18" ry="9" fill="#d1fae5" />
              <ellipse cx="90" cy="126" rx="26" ry="11" fill="#ecfdf5" />
              <ellipse cx="118" cy="122" rx="17" ry="8.5" fill="#a7f3d0" />
            </g>
            {/* Coiled serpentine tail & body */}
            <path
              d="M112 114 C146 112 152 84 134 74 C122 68 118 82 126 88 C134 94 128 106 110 105"
              fill="none"
              stroke={`url(#${uid}-jade-body)`}
              strokeWidth="15"
              strokeLinecap="round"
            />
            <ellipse cx="88" cy="103" rx="28" ry="22" fill={`url(#${uid}-jade-body)`} />
            <ellipse cx="88" cy="107" rx="17" ry="14" fill="#ecfdf5" />
            {/* Dorsal fins */}
            <path d="M126 70 L135 62 L134 74 Z" fill="#6ee7b7" />
            <path d="M140 84 L151 81 L143 92 Z" fill="#6ee7b7" />
            {/* Golden branching baby antlers */}
            <path d="M70 48 L59 24 M64 36 L74 31" stroke="#fbbf24" strokeWidth="4" strokeLinecap="round" fill="none" />
            <path d="M106 48 L117 24 M112 36 L102 31" stroke="#fbbf24" strokeWidth="4" strokeLinecap="round" fill="none" />
            {/* Ears */}
            <path d="M55 64 Q42 54 48 74 Z" fill="#34d399" />
            <path d="M121 64 Q134 54 128 74 Z" fill="#34d399" />
            {/* Head */}
            <ellipse cx="88" cy="68" rx="34" ry="27" fill={`url(#${uid}-jade-body)`} />
            <ellipse cx="88" cy="79" rx="23" ry="14" fill="#ecfdf5" />
            {/* Whiskers */}
            <path d="M56 78 Q42 84 39 74" fill="none" stroke="#6ee7b7" strokeWidth="2.8" strokeLinecap="round" />
            <path d="M120 78 Q134 84 137 74" fill="none" stroke="#6ee7b7" strokeWidth="2.8" strokeLinecap="round" />
            {/* Blush */}
            <ellipse cx="66" cy="76" rx="5.5" ry="3" fill="#fda4af" opacity={happyEyes ? "0.8" : "0.45"} />
            <ellipse cx="110" cy="76" rx="5.5" ry="3" fill="#fda4af" opacity={happyEyes ? "0.8" : "0.45"} />
            {/* Eyes */}
            {happyEyes ? (
              <>
                <path d="M68 67 Q75 59 82 67" fill="none" stroke="#064e3b" strokeWidth="3.2" strokeLinecap="round" />
                <path d="M94 67 Q101 59 108 67" fill="none" stroke="#064e3b" strokeWidth="3.2" strokeLinecap="round" />
              </>
            ) : sleepy ? (
              <>
                <path d="M69 68 Q75 73 81 68" fill="none" stroke="#064e3b" strokeWidth="2.8" strokeLinecap="round" />
                <path d="M95 68 Q101 73 107 68" fill="none" stroke="#064e3b" strokeWidth="2.8" strokeLinecap="round" />
              </>
            ) : (
              <>
                <circle cx="75" cy="66" r="5.2" fill="#064e3b" />
                <circle cx="101" cy="66" r="5.2" fill="#064e3b" />
                <circle cx="77" cy="64" r="2" fill={coding ? "#fef08a" : "#ffffff"} />
                <circle cx="103" cy="64" r="2" fill={coding ? "#fef08a" : "#ffffff"} />
              </>
            )}
            {/* Smile */}
            <path d="M81 80 Q88 86 95 80" fill="none" stroke="#065f46" strokeWidth="2.2" strokeLinecap="round" />
            {/* Floating luminous pearl */}
            <g className="pet-pearl-orbit">
              <circle cx="146" cy="48" r="14" fill="#fef08a" opacity="0.22" />
              <circle cx="146" cy="48" r="8" fill={`url(#${uid}-pearl)`} />
            </g>
          </g>
        )}
      </g>

      {/* Mood overlay decorations */}
      {coding && (
        <g className="pet-coding-glyphs" fill="#7dd3fc" fontFamily="ui-monospace, monospace" fontWeight="700" fontSize="11">
          <text x="18" y="34" opacity="0.85">{"</>"}</text>
          <text x="142" y="32" opacity="0.85">{"{ }"}</text>
        </g>
      )}

      {mood === "celebrating" && (
        <g className="pet-celebrate-stars">
          <path d="M26 30 L29 37 L36 40 L29 43 L26 50 L23 43 L16 40 L23 37 Z" fill="#fbbf24" />
          <path d="M152 24 L154 29 L159 31 L154 33 L152 38 L150 33 L145 31 L150 29 Z" fill="#38bdf8" />
          <path d="M36 92 L38 96 L42 98 L38 100 L36 104 L34 100 L30 98 L34 96 Z" fill="#fb7185" />
          <circle cx="148" cy="94" r="3.5" fill="#34d399" />
          <circle cx="48" cy="22" r="2.8" fill="#a78bfa" />
        </g>
      )}

      {sleepy && (
        <g className="pet-sleep-zzz" fill="#c4b5fd" fontFamily="ui-sans-serif, system-ui, sans-serif" fontWeight="700">
          <text x="128" y="48" fontSize="11" opacity="0.8">z</text>
          <text x="138" y="36" fontSize="14" opacity="0.9">Z</text>
          <text x="150" y="24" fontSize="17" opacity="0.72">z</text>
        </g>
      )}
    </svg>
  );
}

// ---------------------------------------------------------------------------
// Built-in "接住灵感星 · Star Catch" 20-Second Mini-Game
// ---------------------------------------------------------------------------

interface FallingStar {
  id: number;
  x: number;
  y: number;
  speed: number;
  kind: "gold" | "aurora";
}

interface StarPop {
  id: number;
  x: number;
  y: number;
  label: string;
}

function StarCatchGame(props: {
  highScore: number;
  onFinish: (score: number) => void;
  onExit: () => void;
}) {
  const { highScore, onFinish, onExit } = props;
  const [phase, setPhase] = React.useState<"ready" | "playing" | "done">("ready");
  const [timeLeft, setTimeLeft] = React.useState(STAR_GAME_DURATION_SEC);
  const [score, setScore] = React.useState(0);
  const [streak, setStreak] = React.useState(0);
  const [stars, setStars] = React.useState<FallingStar[]>([]);
  const [pops, setPops] = React.useState<StarPop[]>([]);
  const [lastRecordBroken, setLastRecordBroken] = React.useState(false);

  const scoreRef = React.useRef(0);
  const nextIdRef = React.useRef(1);
  const onFinishRef = React.useRef(onFinish);
  onFinishRef.current = onFinish;

  const startRound = React.useCallback(() => {
    scoreRef.current = 0;
    setScore(0);
    setStreak(0);
    setTimeLeft(STAR_GAME_DURATION_SEC);
    setStars([]);
    setPops([]);
    setLastRecordBroken(false);
    setPhase("playing");
  }, []);

  React.useEffect(() => {
    if (phase !== "playing") return;
    let tickCount = 0;
    let secondsRemaining = STAR_GAME_DURATION_SEC;

    const tickHandle = globalThis.setInterval(() => {
      tickCount += 1;
      setStars((prev) => {
        const moved = prev
          .map((s) => ({ ...s, y: s.y + s.speed }))
          .filter((s) => s.y <= 98);
        if ((tickCount === 1 || tickCount % 7 === 0) && moved.length < 7) {
          const id = nextIdRef.current++;
          const isAurora = id % 5 === 0;
          moved.push({
            id,
            x: 12 + ((id * 37 + tickCount * 13) % 76),
            y: 4,
            speed: isAurora ? 2.8 : 2.1,
            kind: isAurora ? "aurora" : "gold"
          });
        }
        return moved;
      });

      if (tickCount % 20 === 0) {
        secondsRemaining -= 1;
        setTimeLeft(Math.max(0, secondsRemaining));
        if (secondsRemaining <= 0) {
          globalThis.clearInterval(tickHandle);
          const finalScore = scoreRef.current;
          setLastRecordBroken(finalScore > highScore && finalScore > 0);
          setPhase("done");
          onFinishRef.current(finalScore);
        }
      }
    }, 50);

    return () => {
      globalThis.clearInterval(tickHandle);
    };
  }, [phase, highScore]);

  const catchStar = (star: FallingStar) => {
    if (phase !== "playing") return;
    const pts = star.kind === "aurora" ? 3 : 1;
    scoreRef.current += pts;
    setScore(scoreRef.current);
    setStreak((s) => s + 1);
    setStars((prev) => prev.filter((item) => item.id !== star.id));
    const popId = nextIdRef.current++;
    setPops((prev) => [...prev.slice(-4), { id: popId, x: star.x, y: star.y, label: `+${pts}` }]);
  };

  return (
    <div className="omni-pet-game" aria-label="接住灵感星小游戏">
      <div className="omni-pet-game-hud">
        <span>⏱ {timeLeft}s</span>
        <span>✨ 得分 <b>{score}</b></span>
        <span>🏆 最高 <b>{Math.max(highScore, score)}</b></span>
      </div>

      <div className="omni-pet-game-arena">
        {phase === "playing" &&
          stars.map((star) => (
            <button
              key={star.id}
              type="button"
              className={`omni-pet-falling-star kind-${star.kind}`}
              style={{ left: `${star.x}%`, top: `${star.y}%` }}
              aria-label={star.kind === "aurora" ? "接住极光星 +3" : "接住灵感星 +1"}
              onClick={() => catchStar(star)}
            >
              {star.kind === "aurora" ? "✦" : "★"}
            </button>
          ))}

        {pops.map((pop) => (
          <span
            key={pop.id}
            className="omni-pet-star-pop"
            style={{ left: `${pop.x}%`, top: `${pop.y}%` }}
            aria-hidden="true"
          >
            {pop.label}
          </span>
        ))}

        {phase === "ready" && (
          <div className="omni-pet-game-overlay">
            <div className="omni-pet-game-title">✨ 接住灵感星</div>
            <p>等待编译或 AI 运行时，在 20 秒内点击下落的灵感星！金色 +1，极光星 +3。</p>
            <button type="button" className="omni-pet-primary-btn" onClick={startRound}>
              开始挑战 (20s)
            </button>
          </div>
        )}

        {phase === "done" && (
          <div className="omni-pet-game-overlay">
            <div className="omni-pet-game-title">
              {lastRecordBroken ? "🏆 刷新最高分！" : "🌟 本轮结算"}
            </div>
            <p>
              本轮接住 <b>{score}</b> 分{streak > 0 ? ` · 连击 ${streak}` : ""}，已为灵宠注入 +{Math.min(90, score * 3)} XP！
            </p>
            <div className="omni-pet-game-actions">
              <button type="button" className="omni-pet-primary-btn" onClick={startRound}>
                再来一局
              </button>
              <button type="button" className="omni-pet-ghost-btn" onClick={onExit}>
                返回栖息地
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Plugin Entrypoint (`defineClientPlugin`)
// ---------------------------------------------------------------------------

interface PetRuntimeSnapshot {
  readonly settings: PetSettings;
  readonly species: PetSpeciesId;
  readonly progress: PetProgressState;
  readonly level: PetLevelInfo;
  readonly mood: PetMood;
  readonly runningCount: number;
  readonly activeSessionsCount: number;
  readonly lastFinishedTitle: string | null;
  readonly speech: string;
  readonly heartBurstToken: number;
  readonly heartBurstActive: boolean;
  readonly lastBurstLabel: string | null;
  readonly skyMode: SkyMode;
  readonly runtime: OmniHostRuntimeTelemetry | null;
  readonly now: number;
}

export default defineClientPlugin({
  activate(ctx) {
    const projects = ctx.get(OmniServices.Projects);
    const sessions = ctx.get(OmniServices.JobsSessions);
    const runtimeService = ctx.optional(OmniServices.Runtime);

    const persisted = readPersistedPet();
    let settings = normalizePetSettings(ctx.settings.getAll());
    let statusbarDispose: ReturnType<typeof ctx.ui.registerStatusbarItem> | null = null;
    let speciesOverride: PetSpeciesId | null = persisted?.speciesOverride ?? null;
    let skyMode: SkyMode = persisted?.skyMode ?? "auto";

    let progress: PetProgressState = persisted
      ? {
          ...createInitialPetState(),
          xp: persisted.xp,
          happiness: persisted.happiness,
          energy: persisted.energy,
          pets: persisted.pets,
          sessionsCheered: persisted.sessionsCheered,
          snacksFed: persisted.snacksFed,
          starHighScore: persisted.starHighScore
        }
      : createInitialPetState();

    let runningIds = new Set<string>();
    let runningCount = 0;
    let activeSessionsCount = 0;
    let lastFinishedTitle: string | null = null;
    let customSpeech: string | null = null;
    let speechCycle = 0;
    let heartBurstToken = 0;
    let heartBurstActive = false;
    let lastBurstLabel: string | null = null;
    let runtimeSnap: OmniHostRuntimeTelemetry | null = runtimeService ? runtimeService.getSnapshot() : null;

    let moodTimerDispose: (() => void) | null = null;
    let heartTimerDispose: (() => void) | null = null;
    const listeners = new Set<() => void>();

    function activeSpecies(): PetSpeciesId {
      return speciesOverride ?? settings.species;
    }

    function persist(): void {
      writePersistedPet({
        xp: progress.xp,
        happiness: progress.happiness,
        energy: progress.energy,
        pets: progress.pets,
        sessionsCheered: progress.sessionsCheered,
        snacksFed: progress.snacksFed,
        starHighScore: progress.starHighScore,
        speciesOverride,
        skyMode
      });
    }

    function pickSpeech(mood: PetMood): string {
      if (customSpeech) return customSpeech;
      if (mood === "sleepy" && settings.wellnessTips) {
        return WELLNESS_TIPS[speechCycle % WELLNESS_TIPS.length]!;
      }
      if (mood === "celebrating" && lastFinishedTitle) {
        return `🎉 「${lastFinishedTitle}」跑完啦！快来验收成果吧～`;
      }
      if (mood === "coding" && runtimeSnap && runtimeSnap.cpuPercent >= 85) {
        return `⚡ ${runningCount} 个任务全速推进中，主机 CPU ${Math.round(runtimeSnap.cpuPercent)}%，注意散热噢～`;
      }
      const lines = PET_SPECIES[activeSpecies()].moodLines[mood];
      return lines[speechCycle % lines.length]!;
    }

    function buildSnapshot(now = Date.now()): PetRuntimeSnapshot {
      const mood = resolvePetMood({
        runningCount,
        celebratingUntil: progress.celebratingUntil,
        happyUntil: progress.happyUntil,
        now
      });
      return {
        settings,
        species: activeSpecies(),
        progress,
        level: computePetLevel(progress.xp),
        mood,
        runningCount,
        activeSessionsCount,
        lastFinishedTitle,
        speech: pickSpeech(mood),
        heartBurstToken,
        heartBurstActive,
        lastBurstLabel,
        skyMode,
        runtime: runtimeSnap,
        now
      };
    }

    function scheduleMoodExpiry(now: number): void {
      if (moodTimerDispose) {
        moodTimerDispose();
        moodTimerDispose = null;
      }
      const candidates = [progress.celebratingUntil, progress.happyUntil].filter((ts) => ts > now);
      if (candidates.length === 0) return;
      const nextExpiry = Math.min(...candidates);
      const delay = Math.max(20, nextExpiry - now + 20);
      moodTimerDispose = ctx.setTimeout(() => {
        moodTimerDispose = null;
        customSpeech = null;
        speechCycle += 1;
        emit();
      }, delay);
    }

    function triggerHeartBurst(label?: string): void {
      heartBurstToken += 1;
      heartBurstActive = true;
      lastBurstLabel = label ?? null;
      if (heartTimerDispose) {
        heartTimerDispose();
        heartTimerDispose = null;
      }
      heartTimerDispose = ctx.setTimeout(() => {
        heartTimerDispose = null;
        heartBurstActive = false;
        lastBurstLabel = null;
        emit();
      }, 1400);
    }

    function readAllSessions(): OmniSessionSummary[] {
      return projects.list().flatMap((p) => sessions.listByProject(p.id));
    }

    // Initialize session baseline without triggering a false celebration on startup
    const initialTransition = evaluateSessionTransition(readAllSessions());
    runningIds = initialTransition.runningIds;
    runningCount = initialTransition.runningCount;
    activeSessionsCount = initialTransition.activeSessionsCount;

    let snapshot = buildSnapshot();
    const current = () => snapshot;
    const subscribe = (notify: () => void) => {
      listeners.add(notify);
      return () => {
        listeners.delete(notify);
      };
    };

    function emit(now = Date.now()): void {
      snapshot = buildSnapshot(now);
      for (const notify of listeners) notify();
    }

    function syncSessions(): void {
      const now = Date.now();
      const prevRunningCount = runningCount;
      const transition = evaluateSessionTransition(readAllSessions(), runningIds);
      runningIds = transition.runningIds;
      runningCount = transition.runningCount;
      activeSessionsCount = transition.activeSessionsCount;

      const applied = applySessionTransition(progress, transition, now, prevRunningCount);
      progress = applied.nextState;

      if (applied.celebrated) {
        lastFinishedTitle = transition.finishedTitles[0] ?? null;
        customSpeech = applied.leveledUp
          ? `🎊 完工还升级啦！晋升至 Lv.${applied.nextLevel} ${computePetLevel(progress.xp).rankTitle}！`
          : null;
        speechCycle += 1;
        persist();
        scheduleMoodExpiry(now);
      } else if (transition.runningCount > 0 && prevRunningCount === 0) {
        customSpeech = null;
        speechCycle += 1;
        scheduleMoodExpiry(now);
      }

      emit(now);
    }

    function petCompanion(): {
      mood: PetMood;
      level: number;
      rank: string;
      pets: number;
      combo: number;
      xp: number;
      species: PetSpeciesId;
      petName: string;
    } {
      const now = Date.now();
      const res = applyPetAction(progress, now);
      progress = res.nextState;
      speechCycle += 1;
      const levelInfo = computePetLevel(progress.xp);
      customSpeech = res.leveledUp
        ? `🎉 升级啦！${settings.petName} 成长为 Lv.${levelInfo.level}「${levelInfo.rankTitle}」！`
        : res.combo >= 3
          ? `💖 摸摸连击 ×${res.combo}！+${res.xpGained} XP，开心得转圈圈！`
          : PET_SPECIES[activeSpecies()].moodLines.happy[speechCycle % PET_SPECIES[activeSpecies()].moodLines.happy.length]!;
      persist();
      triggerHeartBurst(`+${res.xpGained} XP`);
      scheduleMoodExpiry(now);
      emit(now);
      return {
        mood: snapshot.mood,
        level: levelInfo.level,
        rank: levelInfo.rankTitle,
        pets: progress.pets,
        combo: res.combo,
        xp: progress.xp,
        species: activeSpecies(),
        petName: settings.petName
      };
    }

    function feedSnack(snackId: SnackId): boolean {
      const now = Date.now();
      const res = applySnackEffect(progress, snackId, now);
      if (!res.ok) {
        customSpeech = `⏳ ${res.snack.name} 还在消化中（约 ${Math.ceil(res.remainingMs / 1000)}s 后可再投喂）`;
        emit(now);
        return false;
      }
      progress = res.nextState;
      speechCycle += 1;
      const levelInfo = computePetLevel(progress.xp);
      customSpeech = res.leveledUp
        ? `🌟 吃了${res.snack.name}直接升级！Lv.${levelInfo.level}「${levelInfo.rankTitle}」达成！`
        : `${res.snack.reaction} (+${res.snack.xpDelta} XP)`;
      persist();
      triggerHeartBurst(`+${res.snack.xpDelta} XP`);
      scheduleMoodExpiry(now);
      emit(now);
      return true;
    }

    function selectSpecies(nextSpecies: PetSpeciesId): void {
      speciesOverride = nextSpecies;
      customSpeech = `✨ 切换为「${PET_SPECIES[nextSpecies].name}」陪伴模式！`;
      persist();
      emit();
    }

    function toggleSkyMode(): void {
      const isNight = resolveNightSky(skyMode);
      skyMode = isNight ? "day" : "night";
      persist();
      emit();
    }

    function recordStarGameScore(score: number): void {
      const now = Date.now();
      const res = applyStarCatchScore(progress, score, now);
      progress = res.nextState;
      const levelInfo = computePetLevel(progress.xp);
      customSpeech = res.leveledUp
        ? `🏆 捕星 ${res.score} 分并晋升 Lv.${levelInfo.level}「${levelInfo.rankTitle}」！`
        : res.isNewRecord
          ? `🏆 刷新接星纪录 ${res.score} 分！获得 +${res.xpGained} XP！`
          : `✨ 接住灵感星得分 ${res.score}，获得 +${res.xpGained} XP！`;
      persist();
      scheduleMoodExpiry(now);
      emit(now);
    }

    // Wire service & settings subscriptions with full EffectScope cleanup
    ctx.onDispose(projects.subscribe(syncSessions));
    ctx.onDispose(sessions.subscribe(syncSessions));
    if (runtimeService) {
      ctx.onDispose(
        runtimeService.subscribe((nextRuntime) => {
          runtimeSnap = nextRuntime;
          emit();
        })
      );
    }
    ctx.onDispose(
      ctx.settings.onChange((nextRaw) => {
        const nextSettings = normalizePetSettings(nextRaw);
        const speciesChanged = nextSettings.species !== settings.species;
        settings = nextSettings;
        if (speciesChanged) {
          speciesOverride = null;
        }
        syncStatusbarVisibility(nextRaw.showStatusbar !== false);
        emit();
      })
    );
    ctx.onDispose(() => {
      if (moodTimerDispose) {
        moodTimerDispose();
        moodTimerDispose = null;
      }
      if (heartTimerDispose) {
        heartTimerDispose();
        heartTimerDispose = null;
      }
      listeners.clear();
    });

    // Register `/pet` command
    ctx.commands.register({
      id: "code-pet.pet",
      title: "摸摸桌面灵宠",
      slash: "/pet",
      keybinding: "Mod+Shift+E",
      run: () => petCompanion()
    });
    ctx.commands.register({
      id: "code-pet.open",
      title: "打开桌面灵宠",
      run: () => ctx.optional(OmniServices.Window)?.openView("code-pet")
    });
    ctx.ui.registerMenu({
      id: "code-pet-menu", menuId: "header/more", label: "桌面灵宠",
      icon: "paw-print", command: "code-pet.open"
    });

    // Compact Statusbar Widget (`statusbar:right`)
    function StatusbarBadge({ isDark }: { isDark: boolean }) {
      const data = React.useSyncExternalStore(subscribe, current, current);
      const speciesMeta = PET_SPECIES[data.species];
      const moodMeta = MOOD_META[data.mood];
      const moodLabel =
        data.mood === "coding" && data.runningCount > 1
          ? `${moodMeta.label}(${data.runningCount})`
          : moodMeta.label;
      return (
        <button
          type="button"
          className="omni-pet-status-btn"
          data-mood={data.mood}
          data-species={data.species}
          data-dark={isDark ? "true" : "false"}
          title={`${data.settings.petName}（${speciesMeta.name}）· ${moodLabel} · 点击摸摸`}
          aria-label={`${data.settings.petName}（${speciesMeta.name}）· ${moodLabel} · 点击摸摸`}
          onClick={() => petCompanion()}
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: "5px",
            border: 0,
            background: "none",
            padding: "0 2px",
            color: "inherit",
            font: "inherit",
            whiteSpace: "nowrap",
            cursor: "pointer",
            position: "relative"
          }}
        >
          <MiniPetAvatar species={data.species} mood={data.mood} uid="omni-pet-sb" />
          <span>
            Lv.{data.level.level} {speciesMeta.name} · {moodLabel}
          </span>
          {data.heartBurstActive && (
            <span
              key={data.heartBurstToken}
              aria-hidden="true"
              style={{
                color: "#fb7185",
                fontWeight: 700,
                fontSize: "11px",
                marginLeft: "1px"
              }}
            >
              ♥
            </span>
          )}
        </button>
      );
    }

    // Interactive Workbench Habitat Panel (`workbench.right`)
    function HabitatPanel(_props: { projectId: string | null; sessionId: string | null }) {
      const data = React.useSyncExternalStore(subscribe, current, current);
      const [mode, setMode] = React.useState<"habitat" | "game">("habitat");
      const [nowTick, setNowTick] = React.useState(() => data.now);
      const [boopTick, setBoopTick] = React.useState(0);

      const hasCooldown =
        data.progress.snackCooldowns.espresso > nowTick ||
        data.progress.snackCooldowns.ramen > nowTick ||
        data.progress.snackCooldowns.strawberry > nowTick;

      React.useEffect(() => {
        setNowTick(data.now);
      }, [data.now]);

      React.useEffect(() => {
        if (!hasCooldown) return;
        const timer = globalThis.setInterval(() => {
          setNowTick(Date.now());
        }, 500);
        return () => {
          globalThis.clearInterval(timer);
        };
      }, [hasCooldown]);

      const speciesMeta = PET_SPECIES[data.species];
      const moodMeta = MOOD_META[data.mood];
      const isNight = resolveNightSky(data.skyMode);

      const handlePetClick = () => {
        setBoopTick((t) => t + 1);
        petCompanion();
      };

      return (
        <section
          className={`omni-pet-panel ${isNight ? "sky-night" : "sky-day"}`}
          data-mood={data.mood}
          data-species={data.species}
          aria-label="桌面灵宠栖息地"
        >
          <style>{styles}</style>

          {/* Header Bar */}
          <header className="omni-pet-header">
            <div className="omni-pet-identity">
              <strong>{data.settings.petName}</strong>
              <span className="omni-pet-rank-pill">
                {data.level.rankBadge} Lv.{data.level.level} {data.level.rankTitle}
              </span>
            </div>
            <div className="omni-pet-header-actions">
              <button
                type="button"
                className="omni-pet-icon-btn"
                title={isNight ? "切换到白昼晴空" : "切换到星夜极光"}
                aria-label={isNight ? "切换到白昼晴空" : "切换到星夜极光"}
                onClick={toggleSkyMode}
              >
                {isNight ? "☾" : "☀"}
              </button>
              <button
                type="button"
                className={`omni-pet-mode-btn${mode === "game" ? " active" : ""}`}
                onClick={() => setMode((m) => (m === "habitat" ? "game" : "habitat"))}
              >
                {mode === "habitat" ? "✨ 接星" : "🌿 栖息地"}
              </button>
            </div>
          </header>

          {mode === "game" ? (
            <StarCatchGame
              highScore={data.progress.starHighScore}
              onFinish={recordStarGameScore}
              onExit={() => setMode("habitat")}
            />
          ) : (
            <>
              {/* Interactive SVG Habitat Stage */}
              <div className="omni-pet-stage">
                {/* Day / Night Sky Backdrop SVG */}
                <svg className="omni-pet-sky-bg" viewBox="0 0 320 190" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
                  <defs>
                    <linearGradient id="omni-pet-sky-grad-day" x1="0" y1="0" x2="0.4" y2="1">
                      <stop offset="0%" stopColor="#bae6fd" />
                      <stop offset="55%" stopColor="#e0f2fe" />
                      <stop offset="100%" stopColor="#fef3c7" />
                    </linearGradient>
                    <linearGradient id="omni-pet-sky-grad-night" x1="0" y1="0" x2="0.5" y2="1">
                      <stop offset="0%" stopColor="#0b1120" />
                      <stop offset="55%" stopColor="#172554" />
                      <stop offset="100%" stopColor="#1e1b4b" />
                    </linearGradient>
                    <linearGradient id="omni-pet-aurora-ribbon" x1="0" y1="0" x2="1" y2="0">
                      <stop offset="0%" stopColor="#2dd4bf" stopOpacity="0" />
                      <stop offset="35%" stopColor="#2dd4bf" stopOpacity="0.32" />
                      <stop offset="70%" stopColor="#818cf8" stopOpacity="0.28" />
                      <stop offset="100%" stopColor="#f472b6" stopOpacity="0" />
                    </linearGradient>
                  </defs>
                  <rect
                    width="320"
                    height="190"
                    fill={isNight ? "url(#omni-pet-sky-grad-night)" : "url(#omni-pet-sky-grad-day)"}
                  />
                  {isNight ? (
                    <g>
                      <path
                        d="M-10 66 Q75 28 165 56 T335 42 L335 76 Q250 92 160 72 T-10 88 Z"
                        fill="url(#omni-pet-aurora-ribbon)"
                      />
                      <circle cx="272" cy="36" r="14" fill="#fef08a" opacity="0.88" />
                      <circle cx="278" cy="32" r="12" fill="#0f1b38" />
                      <circle cx="38" cy="28" r="1.6" fill="#f8fafc" opacity="0.85" />
                      <circle cx="92" cy="20" r="1.2" fill="#bae6fd" opacity="0.75" />
                      <circle cx="144" cy="34" r="1.5" fill="#fef08a" opacity="0.8" />
                      <circle cx="212" cy="24" r="1.3" fill="#e2e8f0" opacity="0.8" />
                      <circle cx="56" cy="58" r="1.1" fill="#c4b5fd" opacity="0.7" />
                      <ellipse cx="160" cy="196" rx="190" ry="38" fill="#0f172a" opacity="0.72" />
                    </g>
                  ) : (
                    <g>
                      <circle cx="268" cy="34" r="16" fill="#fde68a" opacity="0.9" />
                      <g fill="#ffffff" opacity="0.72">
                        <ellipse cx="64" cy="40" rx="22" ry="9" />
                        <ellipse cx="78" cy="37" rx="14" ry="8" />
                        <ellipse cx="222" cy="54" rx="20" ry="8" />
                        <ellipse cx="236" cy="51" rx="13" ry="7" />
                      </g>
                      <ellipse cx="160" cy="196" rx="190" ry="38" fill="#d1fae5" opacity="0.85" />
                    </g>
                  )}
                </svg>

                {/* Status Chip Overlay */}
                <div className="omni-pet-stage-top">
                  <span className="omni-pet-status-pill" style={{ ["--mood-color" as string]: moodMeta.color }}>
                    <i />
                    {data.mood === "coding"
                      ? `⚡ ${data.runningCount} 个 AI 任务运行中`
                      : data.mood === "celebrating"
                        ? "🎉 任务完成！干得漂亮"
                        : data.mood === "happy"
                          ? data.progress.petCombo > 1
                            ? `💖 摸摸连击 ×${data.progress.petCombo}`
                            : "💖 心情超好"
                          : "🌙 空闲小憩中"}
                  </span>
                  {data.runtime && (
                    <span
                      className="omni-pet-runtime-chip"
                      title={`主机遥测 · CPU ${Math.round(data.runtime.cpuPercent)}% · 内存 ${Math.round(data.runtime.memoryPercent)}%`}
                    >
                      CPU {Math.round(data.runtime.cpuPercent)}%
                    </span>
                  )}
                </div>

                {/* Clickable Pet Figure */}
                <button
                  type="button"
                  className={`omni-pet-click-target${boopTick > 0 ? " booped" : ""}`}
                  aria-label={`摸摸${data.settings.petName}（${speciesMeta.name}）`}
                  title="点击摸摸灵宠，增加心情与经验"
                  onClick={handlePetClick}
                >
                  <StagePetIllustration species={data.species} mood={data.mood} uid="omni-pet-stage" />
                  {data.heartBurstActive && (
                    <span key={data.heartBurstToken} className="omni-pet-heart-burst" aria-hidden="true">
                      <span>♥</span>
                      {data.lastBurstLabel && <span className="omni-pet-xp-pop">{data.lastBurstLabel}</span>}
                      <span>✨</span>
                    </span>
                  )}
                </button>
              </div>

              {/* Speech Bubble */}
              <div className="omni-pet-speech" role="status" aria-live="polite">
                {data.speech}
              </div>

              {/* XP Bar + Vitals */}
              <div className="omni-pet-vitals-card">
                <div className="omni-pet-xp-row">
                  <span>
                    {speciesMeta.name} · <b>Lv.{data.level.level}</b>
                  </span>
                  <small>
                    {data.level.currentLevelXp} / {data.level.nextLevelXp} XP
                  </small>
                </div>
                <div
                  className="omni-pet-bar"
                  role="progressbar"
                  aria-label="经验值进度"
                  aria-valuenow={data.level.progressPercent}
                  aria-valuemin={0}
                  aria-valuemax={100}
                >
                  <span style={{ width: `${data.level.progressPercent}%`, background: speciesMeta.accent }} />
                </div>
                <div className="omni-pet-meters">
                  <div className="omni-pet-meter">
                    <span>💖 心情</span>
                    <div className="omni-pet-mini-bar">
                      <span style={{ width: `${data.progress.happiness}%`, background: "#fb7185" }} />
                    </div>
                    <small>{data.progress.happiness}</small>
                  </div>
                  <div className="omni-pet-meter">
                    <span>⚡ 能量</span>
                    <div className="omni-pet-mini-bar">
                      <span style={{ width: `${data.progress.energy}%`, background: "#38bdf8" }} />
                    </div>
                    <small>{data.progress.energy}</small>
                  </div>
                </div>
              </div>

              {/* Feed Coding Snacks */}
              <div className="omni-pet-section-title">投喂开发零食</div>
              <div className="omni-pet-snacks">
                {PET_SNACKS_LIST.map((snack) => {
                  const readyAt = data.progress.snackCooldowns[snack.id] ?? 0;
                  const remainSec = readyAt > nowTick ? Math.ceil((readyAt - nowTick) / 1000) : 0;
                  const cooling = remainSec > 0;
                  return (
                    <button
                      key={snack.id}
                      type="button"
                      className="omni-pet-snack-btn"
                      disabled={cooling}
                      onClick={() => feedSnack(snack.id)}
                      title={`${snack.name}（${snack.benefit}，+${snack.xpDelta} XP）`}
                    >
                      <span className="snack-icon">{snack.icon}</span>
                      <strong>{snack.name}</strong>
                      <small>{cooling ? `${remainSec}s` : snack.benefit}</small>
                    </button>
                  );
                })}
              </div>

              {/* Species Switcher */}
              <div className="omni-pet-section-title">切换灵宠形象</div>
              <div className="omni-pet-species-grid" role="radiogroup" aria-label="灵宠形象选择">
                {PET_SPECIES_LIST.map((sp) => {
                  const active = sp.id === data.species;
                  return (
                    <button
                      key={sp.id}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      className={`omni-pet-species-btn${active ? " active" : ""}`}
                      style={{ ["--sp-accent" as string]: sp.accent }}
                      onClick={() => selectSpecies(sp.id)}
                    >
                      <MiniPetAvatar species={sp.id} mood={active ? data.mood : "happy"} uid={`omni-pet-pick-${sp.id}`} />
                      <span>{sp.name}</span>
                    </button>
                  );
                })}
              </div>

              {/* Stats Summary */}
              <div className="omni-pet-stats">
                <div>
                  <small>🎉 欢呼完工</small>
                  <b>{data.progress.sessionsCheered}</b>
                </div>
                <div>
                  <small>💖 累计摸摸</small>
                  <b>{data.progress.pets}</b>
                </div>
                <div>
                  <small>⭐ 捕星最高</small>
                  <b>{data.progress.starHighScore}</b>
                </div>
              </div>
            </>
          )}
        </section>
      );
    }

    ctx.ui.registerView({
      id: "code-pet",
      container: "workbench.right",
      title: "桌面灵宠",
      component: HabitatPanel
    });
    function syncStatusbarVisibility(show: boolean): void {
      if (show && !statusbarDispose) {
        statusbarDispose = ctx.ui.registerStatusbarItem({
          id: "code-pet-badge",
          alignment: "right",
          priority: 10,
          tooltip: "桌面灵宠 · 点击摸摸",
          component: StatusbarBadge
        });
      } else if (!show && statusbarDispose) {
        void statusbarDispose();
        statusbarDispose = null;
      }
    }
    syncStatusbarVisibility(ctx.settings.getAll().showStatusbar !== false);
  }
});

// ---------------------------------------------------------------------------
// Scoped Styles (Theme-Aware & Motion-Safe)
// ---------------------------------------------------------------------------

const styles = `
.omni-pet-panel {
  padding: 10px;
  font: 12.5px/1.45 system-ui, -apple-system, BlinkMacSystemFont, sans-serif;
  color: inherit;
  container-type: inline-size;
  display: flex;
  flex-direction: column;
  gap: 9px;
}
.omni-pet-panel * { box-sizing: border-box; }
.omni-pet-panel button {
  font: inherit;
  color: inherit;
  cursor: pointer;
}
.omni-pet-panel :focus-visible {
  outline: 2px solid #38bdf8;
  outline-offset: 2px;
}
.omni-pet-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
}
.omni-pet-identity {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}
.omni-pet-identity strong {
  font-size: 13.5px;
  font-weight: 650;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.omni-pet-rank-pill {
  font-size: 10.5px;
  padding: 2px 7px;
  border-radius: 999px;
  white-space: nowrap;
  background: color-mix(in srgb, currentColor 8%, transparent);
  border: 1px solid color-mix(in srgb, currentColor 14%, transparent);
}
.omni-pet-header-actions {
  display: flex;
  align-items: center;
  gap: 5px;
  flex: none;
}
.omni-pet-icon-btn, .omni-pet-mode-btn {
  border: 1px solid color-mix(in srgb, currentColor 16%, transparent);
  background: color-mix(in srgb, currentColor 5%, transparent);
  border-radius: 8px;
  padding: 3px 8px;
  font-size: 11px;
  line-height: 1.4;
  transition: background 140ms ease, transform 120ms ease;
}
.omni-pet-icon-btn:hover, .omni-pet-mode-btn:hover {
  background: color-mix(in srgb, currentColor 11%, transparent);
}
.omni-pet-mode-btn.active {
  border-color: #38bdf8;
  background: rgba(56, 189, 248, 0.16);
}
.omni-pet-stage {
  position: relative;
  border-radius: 14px;
  overflow: hidden;
  min-height: 176px;
  border: 1px solid color-mix(in srgb, currentColor 14%, transparent);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: flex-end;
  padding: 8px 8px 6px;
}
.omni-pet-sky-bg {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  pointer-events: none;
}
.omni-pet-stage-top {
  position: relative;
  z-index: 2;
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
}
.omni-pet-status-pill {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: 11px;
  font-weight: 550;
  padding: 3px 8px;
  border-radius: 999px;
  color: #f8fafc;
  background: rgba(15, 23, 42, 0.56);
  backdrop-filter: blur(6px);
}
.omni-pet-status-pill i {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: var(--mood-color, #38bdf8);
  box-shadow: 0 0 8px var(--mood-color, #38bdf8);
}
.omni-pet-runtime-chip {
  font: 600 10px/1.3 ui-monospace, monospace;
  padding: 3px 7px;
  border-radius: 999px;
  color: #e2e8f0;
  background: rgba(15, 23, 42, 0.52);
  backdrop-filter: blur(6px);
}
.omni-pet-click-target {
  position: relative;
  z-index: 2;
  border: 0;
  background: transparent;
  padding: 0;
  margin-top: 2px;
  display: grid;
  place-items: center;
  transition: transform 160ms cubic-bezier(.22, 1.4, .36, 1);
}
.omni-pet-click-target:hover { transform: scale(1.035); }
.omni-pet-click-target:active { transform: scale(0.95, 1.04); }
.omni-pet-svg {
  display: block;
  width: min(176px, 100%);
  height: auto;
  filter: drop-shadow(0 8px 14px rgba(15, 23, 42, 0.22));
}
.omni-pet-heart-burst {
  position: absolute;
  top: 12px;
  left: 50%;
  transform: translateX(-50%);
  display: flex;
  align-items: center;
  gap: 6px;
  pointer-events: none;
  font-size: 14px;
  color: #fb7185;
  text-shadow: 0 2px 8px rgba(251, 113, 133, 0.55);
  white-space: nowrap;
}
.omni-pet-xp-pop {
  font: 700 11px/1 ui-monospace, monospace;
  color: #fef08a;
  background: rgba(15, 23, 42, 0.65);
  padding: 2px 6px;
  border-radius: 999px;
}
.omni-pet-speech {
  position: relative;
  padding: 8px 10px;
  border-radius: 10px;
  font-size: 12px;
  line-height: 1.45;
  background: color-mix(in srgb, currentColor 6%, transparent);
  border: 1px solid color-mix(in srgb, currentColor 12%, transparent);
}
.omni-pet-vitals-card {
  padding: 9px 10px;
  border-radius: 11px;
  background: color-mix(in srgb, currentColor 4%, transparent);
  border: 1px solid color-mix(in srgb, currentColor 11%, transparent);
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.omni-pet-xp-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 11.5px;
}
.omni-pet-xp-row small {
  font-family: ui-monospace, monospace;
  font-size: 10.5px;
  opacity: 0.78;
}
.omni-pet-bar {
  height: 6px;
  border-radius: 999px;
  overflow: hidden;
  background: color-mix(in srgb, currentColor 12%, transparent);
}
.omni-pet-bar > span {
  display: block;
  height: 100%;
  border-radius: 999px;
  transition: width 280ms ease;
}
.omni-pet-meters {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
  margin-top: 2px;
}
.omni-pet-meter {
  display: flex;
  align-items: center;
  gap: 5px;
  font-size: 10.5px;
}
.omni-pet-meter small {
  font-family: ui-monospace, monospace;
  opacity: 0.78;
  min-width: 22px;
  text-align: right;
}
.omni-pet-mini-bar {
  flex: 1;
  height: 4px;
  border-radius: 999px;
  overflow: hidden;
  background: color-mix(in srgb, currentColor 12%, transparent);
}
.omni-pet-mini-bar > span {
  display: block;
  height: 100%;
  border-radius: 999px;
  transition: width 240ms ease;
}
.omni-pet-section-title {
  font-size: 11px;
  font-weight: 600;
  opacity: 0.74;
  margin-top: 1px;
}
.omni-pet-snacks {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 6px;
}
.omni-pet-snack-btn {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  padding: 7px 4px;
  border-radius: 10px;
  border: 1px solid color-mix(in srgb, currentColor 13%, transparent);
  background: color-mix(in srgb, currentColor 4%, transparent);
  transition: transform 120ms ease, background 140ms ease, border-color 140ms ease;
}
.omni-pet-snack-btn:not(:disabled):hover {
  background: color-mix(in srgb, currentColor 10%, transparent);
  transform: translateY(-1px);
}
.omni-pet-snack-btn:disabled {
  opacity: 0.52;
  cursor: not-allowed;
}
.omni-pet-snack-btn .snack-icon { font-size: 15px; line-height: 1.1; }
.omni-pet-snack-btn strong { font-size: 11px; font-weight: 600; white-space: nowrap; }
.omni-pet-snack-btn small { font-size: 10px; opacity: 0.75; }
.omni-pet-species-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 6px;
}
.omni-pet-species-btn {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 6px 8px;
  border-radius: 10px;
  border: 1px solid color-mix(in srgb, currentColor 13%, transparent);
  background: color-mix(in srgb, currentColor 3%, transparent);
  font-size: 11.5px;
  transition: border-color 140ms ease, background 140ms ease;
}
.omni-pet-species-btn:hover {
  background: color-mix(in srgb, currentColor 8%, transparent);
}
.omni-pet-species-btn.active {
  border-color: var(--sp-accent, #14b8a6);
  background: color-mix(in srgb, var(--sp-accent, #14b8a6) 14%, transparent);
  font-weight: 600;
}
.omni-pet-stats {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 6px;
  padding-top: 2px;
}
.omni-pet-stats > div {
  padding: 6px 4px;
  border-radius: 9px;
  text-align: center;
  background: color-mix(in srgb, currentColor 4%, transparent);
  border: 1px solid color-mix(in srgb, currentColor 10%, transparent);
}
.omni-pet-stats small {
  display: block;
  font-size: 10px;
  opacity: 0.74;
}
.omni-pet-stats b {
  font: 700 13.5px/1.35 ui-monospace, monospace;
}

/* Star Catch Mini-Game */
.omni-pet-game {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.omni-pet-game-hud {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 6px 10px;
  border-radius: 9px;
  font-size: 11.5px;
  background: color-mix(in srgb, currentColor 6%, transparent);
  border: 1px solid color-mix(in srgb, currentColor 12%, transparent);
}
.omni-pet-game-hud b {
  font-family: ui-monospace, monospace;
}
.omni-pet-game-arena {
  position: relative;
  height: 250px;
  border-radius: 14px;
  overflow: hidden;
  background: radial-gradient(circle at 50% 25%, #1e3a5f, #090d1a 78%);
  border: 1px solid rgba(125, 211, 252, 0.28);
  color: #f8fafc;
}
.omni-pet-falling-star {
  position: absolute;
  transform: translate(-50%, -50%);
  width: 34px;
  height: 34px;
  border: 0;
  border-radius: 50%;
  background: radial-gradient(circle, rgba(254, 240, 138, 0.42), transparent 72%);
  color: #fde047;
  font-size: 20px;
  display: grid;
  place-items: center;
  text-shadow: 0 0 12px rgba(250, 204, 21, 0.9);
  transition: transform 80ms ease;
}
.omni-pet-falling-star.kind-aurora {
  color: #5eead4;
  background: radial-gradient(circle, rgba(56, 189, 248, 0.5), transparent 72%);
  text-shadow: 0 0 14px rgba(45, 212, 191, 0.95);
}
.omni-pet-falling-star:hover {
  transform: translate(-50%, -50%) scale(1.18);
}
.omni-pet-star-pop {
  position: absolute;
  transform: translate(-50%, -50%);
  font: 700 12px/1 ui-monospace, monospace;
  color: #fef08a;
  pointer-events: none;
}
.omni-pet-game-overlay {
  position: absolute;
  inset: 0;
  padding: 18px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  text-align: center;
  gap: 10px;
  background: rgba(9, 13, 26, 0.72);
  backdrop-filter: blur(4px);
}
.omni-pet-game-title {
  font-size: 15px;
  font-weight: 700;
}
.omni-pet-game-overlay p {
  margin: 0;
  font-size: 12px;
  opacity: 0.9;
  max-width: 240px;
}
.omni-pet-game-actions {
  display: flex;
  gap: 8px;
}
.omni-pet-primary-btn {
  border: 0;
  border-radius: 999px;
  padding: 7px 16px;
  font-weight: 650;
  color: #082f49 !important;
  background: linear-gradient(135deg, #5eead4, #38bdf8);
  box-shadow: 0 4px 14px rgba(56, 189, 248, 0.35);
}
.omni-pet-ghost-btn {
  border: 1px solid rgba(248, 250, 252, 0.3);
  border-radius: 999px;
  padding: 7px 14px;
  background: rgba(255, 255, 255, 0.08);
  color: #f8fafc !important;
}

@media (prefers-reduced-motion: no-preference) {
  .omni-pet-svg.mood-coding .pet-body-motion {
    animation: omni-pet-coding-bob 1.5s ease-in-out infinite;
  }
  .omni-pet-svg.mood-celebrating .pet-body-motion {
    animation: omni-pet-jump 0.85s ease-in-out infinite;
  }
  .omni-pet-svg.mood-happy .pet-body-motion {
    animation: omni-pet-happy-wiggle 1.2s ease-in-out infinite;
  }
  .omni-pet-svg.mood-sleepy .pet-body-motion {
    animation: omni-pet-breathe 3.4s ease-in-out infinite;
  }
  .omni-pet-svg .pet-tail-wag {
    transform-origin: 112px 108px;
    animation: omni-pet-tail 2.2s ease-in-out infinite;
  }
  .omni-pet-svg .pet-orbit-ring {
    transform-origin: 90px 82px;
    animation: omni-pet-spin 12s linear infinite;
  }
  .omni-pet-svg .pet-pearl-orbit {
    animation: omni-pet-float 2.6s ease-in-out infinite;
  }
  .omni-pet-svg .pet-sleep-zzz {
    animation: omni-pet-zzz 2.8s ease-in-out infinite;
  }
  .omni-pet-svg .pet-celebrate-stars {
    animation: omni-pet-twinkle 1.1s ease-in-out infinite;
  }
  .omni-pet-heart-burst {
    animation: omni-pet-hearts 1.3s ease-out forwards;
  }
  .omni-pet-star-pop {
    animation: omni-pet-star-pop-rise 0.65s ease-out forwards;
  }
}

@keyframes omni-pet-star-pop-rise {
  0% { opacity: 1; transform: translate(-50%, -50%) scale(0.9); }
  100% { opacity: 0; transform: translate(-50%, -140%) scale(1.18); }
}

@keyframes omni-pet-coding-bob {
  0%, 100% { transform: translateY(0); }
  50% { transform: translateY(-5px); }
}
@keyframes omni-pet-jump {
  0%, 100% { transform: translateY(0) scale(1, 1); }
  40% { transform: translateY(-11px) scale(0.97, 1.04); }
  75% { transform: translateY(1px) scale(1.03, 0.96); }
}
@keyframes omni-pet-happy-wiggle {
  0%, 100% { transform: translateY(0) rotate(0deg); }
  30% { transform: translateY(-4px) rotate(-2.5deg); }
  70% { transform: translateY(-3px) rotate(2.5deg); }
}
@keyframes omni-pet-breathe {
  0%, 100% { transform: translateY(0) scale(1, 1); }
  50% { transform: translateY(2px) scale(1.02, 0.98); }
}
@keyframes omni-pet-tail {
  0%, 100% { transform: rotate(-4deg); }
  50% { transform: rotate(7deg); }
}
@keyframes omni-pet-spin {
  to { transform: rotate(360deg); }
}
@keyframes omni-pet-float {
  0%, 100% { transform: translateY(0); }
  50% { transform: translateY(-6px); }
}
@keyframes omni-pet-zzz {
  0%, 100% { transform: translateY(0); opacity: 0.65; }
  50% { transform: translateY(-6px); opacity: 1; }
}
@keyframes omni-pet-twinkle {
  0%, 100% { opacity: 0.7; transform: scale(0.96); transform-origin: 90px 60px; }
  50% { opacity: 1; transform: scale(1.06); transform-origin: 90px 60px; }
}
@keyframes omni-pet-hearts {
  0% { opacity: 0; transform: translate(-50%, 8px) scale(0.7); }
  25% { opacity: 1; transform: translate(-50%, -4px) scale(1.08); }
  100% { opacity: 0; transform: translate(-50%, -24px) scale(1); }
}
@container (max-width: 225px) {
  .omni-pet-snacks { grid-template-columns: 1fr; }
  .omni-pet-meters { grid-template-columns: 1fr; }
}
@media (max-width: 639px) {
  .omni-pet-panel button { min-height: 44px; touch-action: manipulation; }
  .omni-pet-header, .omni-pet-identity { flex-wrap: wrap; }
  .omni-pet-icon-btn { min-width: 44px; }
}
`;

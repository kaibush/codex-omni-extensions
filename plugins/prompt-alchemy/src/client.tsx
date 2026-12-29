import React from "react";
import {
  defineClientPlugin,
  OmniServices,
  type OmniAiExecutionPhase
} from "@codex-omni/plugin-sdk";

// ============================================================================
// Types & Curated Domain Data
// ============================================================================

export type RecipeCategory = "架构" | "排错" | "UI设计" | "重构" | "测试" | "提炼";
export type InjectMode = "append" | "replace";

export interface PromptRecipe {
  id: string;
  title: string;
  category: RecipeCategory;
  summary: string;
  template: string;
  placeholders?: Record<string, string> | undefined;
  builtin?: boolean | undefined;
}

export interface PromptEssence {
  id: string;
  icon: string;
  label: string;
  group: "思维" | "纪律" | "表达" | "交付";
  color: string;
  directive: string;
}

export interface EssencePreset {
  id: string;
  label: string;
  essenceIds: readonly string[];
}

export interface PromptMetrics {
  chars: number;
  lines: number;
  cjkChars: number;
  latinWords: number;
  estimatedTokens: number;
  score: number;
  grade: "空草稿" | "雏形" | "可用" | "精良" | "炼金大师";
  unfilledVariables: string[];
  signals: {
    hasGoal: boolean;
    hasStructure: boolean;
    hasConstraints: boolean;
    hasVerification: boolean;
    hasContext: boolean;
  };
  tips: string[];
}

export interface AlchemySettings {
  injectMode: InjectMode;
  showTokenMeter: boolean;
}

export const RECIPE_CATEGORIES: readonly RecipeCategory[] = [
  "架构",
  "排错",
  "UI设计",
  "重构",
  "测试",
  "提炼"
];

export const BUILTIN_RECIPES: readonly PromptRecipe[] = [
  {
    id: "arch-first-principles",
    title: "第一性原理架构评审",
    category: "架构",
    summary: "剥离表象，评估核心边界、演进瓶颈与方案取舍",
    placeholders: {
      target: "例如：插件微内核服务注入层",
      constraints: "例如：零停机热重载、单文件编译打包"
    },
    template: `请基于第一性原理评审 **{{target}}** 的当前架构设计。

### 关键约束
{{constraints}}

### 评审维度
1. **核心抽象与职责边界**：指出耦合过重、抽象泄漏或职责模糊的模块（请引用具体文件路径与行号）。
2. **扩展性与演化瓶颈**：识别在规模放大或需求变化时最先承压的环节。
3. **改进方案对比**：给出 2-3 个可行演进路径，用表格对比改动面、收益、风险与维护成本。
4. **最小落地第一步**：推荐投入产出比最高的增量方案及验证方式。`,
    builtin: true
  },
  {
    id: "root-cause-minimal-fix",
    title: "根因定位与最小修复",
    category: "排错",
    summary: "先证据后结论，直击根因并严守最小改动与回归验证",
    placeholders: {
      symptom: "例如：禁用插件后服务订阅未释放导致内存滞留",
      scope: "例如：plugins/session-radar/src/client.tsx"
    },
    template: `请定位并修复以下问题：**{{symptom}}**

### 排查范围
{{scope}}

### 执行纪律
1. **先证据后结论**：追踪真实调用链，给出触发根因的文件路径、关键行号与状态流转。
2. **严守最小修复**：仅修改直接消除根因的最小代码范围，不顺手重构无关逻辑。
3. **防回归验证**：补充或更新针对该根因的自动化测试，并运行完整验证命令确认通过。
4. **风险与回滚**：简述是否存在边界副作用及快速回滚思路。`,
    builtin: true
  },
  {
    id: "sota-visual-polish",
    title: "世界级 SOTA 视觉打磨",
    category: "UI设计",
    summary: "拉升排版节奏、微交互质感、深浅色与容器响应式适配",
    placeholders: {
      page: "例如：右侧工作台提示词炼金面板",
      vibe: "例如：暗金炼金工坊 · 精致克制高信息密度"
    },
    template: `请对 **{{page}}** 进行世界级 SOTA 视觉与交互打磨，整体气质定位为：**{{vibe}}**。

### 打磨标准
- **视觉层次**：强化主次对比，打磨留白、圆角、边框通透感与等宽数字（tabular-nums）排版。
- **深浅色与窄屏适配**：兼容浅色/深色宿主主题及窄栏容器响应，避免硬编码刺眼配色。
- **微交互与无障碍**：补齐 hover / active / focus-visible 焦点态、禁用态与 reduced-motion 降级。
- **克制高效**：核心操作 1-2 次点击直达；改动后执行类型检查与测试验证。`,
    builtin: true
  },
  {
    id: "edge-regression-tests",
    title: "边界与回归测试生成",
    category: "测试",
    summary: "覆盖主路径、极端空值、并发竞态与资源释放生命周期",
    placeholders: {
      module: "例如：plugins/prompt-alchemy/src/client.tsx"
    },
    template: `请为 **{{module}}** 设计并补充高价值单元测试与回归测试。

### 覆盖矩阵
1. **核心契约路径**：验证关键输入输出与状态转换。
2. **边界与异常输入**：覆盖空值、超长内容、非法字符、重复调用与缺失可选依赖。
3. **资源生命周期**：验证启用、配置更新、停用与卸载后无监听器、定时器或槽位泄漏。
4. **高信噪比断言**：编写稳定可维护的断言，直接运行测试命令并报告执行结果。`,
    builtin: true
  },
  {
    id: "clean-code-refactor",
    title: "代码洁癖重构",
    category: "重构",
    summary: "消除重复逻辑与深层嵌套，零行为回归提升可维护性",
    placeholders: {
      file: "例如：src/services/composer.ts"
    },
    template: `请在不改变对外行为契约的前提下，对 **{{file}}** 进行洁癖级重构。

### 重构目标
- 提取内聚纯函数与清晰类型边界，消除重复分支和过深嵌套。
- 统一命名、错误守卫与空值处理，确保通过严格 TypeScript 编译检查。
- 严守最小改动面，不修改公共 API 签名，不引入额外外部依赖。
- 重构完成后运行 typecheck 与相关单测，简述重构前后结构改进。`,
    builtin: true
  },
  {
    id: "executive-one-pager",
    title: "高层一页纸总结",
    category: "提炼",
    summary: "将复杂技术背景压缩为高密度的决策级一页纸结论",
    placeholders: {
      topic: "例如：插件免重启热发布架构演进方案"
    },
    template: `请将 **{{topic}}** 提炼为一份可直接用于评审与决策的高层一页纸总结。

### 输出结构
1. **一句话结论（TL;DR）**：核心目标与量化价值。
2. **现状痛点与关键事实**：聚焦真实证据，避免空泛描述。
3. **方案与取舍对比**：用简洁表格对比推荐方案与备选方案的收益和成本。
4. **里程碑、风险与下一步**：列出关键依赖、核心风险边界及立即行动项。`,
    builtin: true
  },
  {
    id: "security-concurrency-audit",
    title: "安全与并发审计",
    category: "架构",
    summary: "系统排查权限边界、注入风险、异步竞态与泄漏隐患",
    placeholders: {
      area: "例如：命令执行总线与本地存储持久化链路"
    },
    template: `请对 **{{area}}** 执行一次严格的安全与并发健壮性审计。

### 审计清单
- **权限与输入边界**：检查权限校验、注入隐患、未清洗外部输入与降级行为。
- **并发与时序竞态**：排查异步重入、乱序响应、陈旧闭包与重复订阅。
- **资源释放**：核查事件监听、定时器与作用域清理是否 100% 对称释放。
- **分级交付**：按 P0 / P1 / P2 输出具体文件路径、行号、触发条件与最小修复建议。`,
    builtin: true
  },
  {
    id: "plan-then-execute-contract",
    title: "先方案后执行契约",
    category: "提炼",
    summary: "先只读勘察对齐方案与验收标准，确认后再精准落盘",
    placeholders: {
      goal: "例如：为工作台接入提示词变量插值与实时估算"
    },
    template: `我需要完成目标：**{{goal}}**。

### 协作契约（先方案后执行）
1. **现状勘察**：先只读调研相关文件，引用关键路径说明当前实现。
2. **分步实施方案**：列出拟修改/新增的文件清单、关键接口设计与风险边界。
3. **验收标准**：明确完成后将运行的验证命令与通过标准。
4. **等待确认**：在我确认执行前不要修改代码；如有关键歧义请先一次性澄清。`,
    builtin: true
  }
];

export const ALCHEMICAL_ESSENCES: readonly PromptEssence[] = [
  {
    id: "deep-reasoning",
    icon: "🧠",
    label: "深度推理",
    group: "思维",
    color: "#a78bfa",
    directive: "先从第一性原理拆解问题边界、隐含假设与关键约束，再给出结论，不要跳步拍脑袋。"
  },
  {
    id: "zero-fluff",
    icon: "⚡",
    label: "零废话直出",
    group: "表达",
    color: "#f59e0b",
    directive: "直接切入核心结论与可执行方案，省略客套寒暄、空泛背景复述和显而易见的铺垫。"
  },
  {
    id: "cite-lines",
    icon: "🔍",
    label: "引用具体文件行号",
    group: "纪律",
    color: "#38bdf8",
    directive: "所有代码判断与修改建议必须引用具体文件路径、符号名与关键行号，未经核实的推测需明确标注。"
  },
  {
    id: "verify-commands",
    icon: "🧪",
    label: "附验证命令",
    group: "交付",
    color: "#34d399",
    directive: "交付改动后附带可直接运行的验证命令（类型检查、单测或回归步骤）及预期通过标准。"
  },
  {
    id: "minimal-diff",
    icon: "🛡️",
    label: "严守最小改动",
    group: "纪律",
    color: "#60a5fa",
    directive: "严格控制变更面，只修改与目标直接相关的最小代码范围，不顺手重构无关模块或破坏公共契约。"
  },
  {
    id: "sota-aesthetics",
    icon: "🎨",
    label: "SOTA 审美标准",
    group: "交付",
    color: "#f472b6",
    directive: "界面与交互遵循世界一流打磨标准：清晰的视觉层次、克制的动效、响应式布局、焦点无障碍与深浅色兼容。"
  },
  {
    id: "tradeoff-table",
    icon: "📊",
    label: "表格对比方案",
    group: "表达",
    color: "#2dd4bf",
    directive: "面对多个可行方案时，使用 Markdown 表格对比复杂度、收益、风险与维护成本，并明确推荐项。"
  },
  {
    id: "risk-boundaries",
    icon: "⚠️",
    label: "列出风险边界",
    group: "思维",
    color: "#fb923c",
    directive: "显式说明边界条件、空值/并发/降级场景、潜在副作用以及本次明确不覆盖的非目标项。"
  },
  {
    id: "rollback-plan",
    icon: "♻️",
    label: "给出回滚思路",
    group: "交付",
    color: "#4ade80",
    directive: "提供低风险的回滚或降级恢复思路，确保出现异常时能够快速无损撤回。"
  },
  {
    id: "step-checklist",
    icon: "🎯",
    label: "分步骤清单",
    group: "表达",
    color: "#c084fc",
    directive: "将执行路径拆分为带编号的原子步骤清单，明确每一步的输入、产出与完成信号。"
  }
];

export const ESSENCE_PRESETS: readonly EssencePreset[] = [
  {
    id: "debug-strike",
    label: "🔥 硬核排错",
    essenceIds: ["deep-reasoning", "cite-lines", "minimal-diff", "verify-commands"]
  },
  {
    id: "arch-review",
    label: "🏛️ 架构评审",
    essenceIds: ["deep-reasoning", "tradeoff-table", "risk-boundaries", "rollback-plan"]
  },
  {
    id: "ship-fast",
    label: "⚡ 精准快交付",
    essenceIds: ["zero-fluff", "minimal-diff", "step-checklist", "verify-commands"]
  }
];

// ============================================================================
// Pure Domain Functions (Exported & Tested)
// ============================================================================

const VARIABLE_PATTERN = /\{\{\s*([a-zA-Z0-9_\u4e00-\u9fa5-]+)\s*\}\}/g;

/** Extracts unique `{{variable}}` names from a template in first-appearance order. */
export function extractVariables(template: string): string[] {
  if (!template) return [];
  const seen = new Set<string>();
  const ordered: string[] = [];
  VARIABLE_PATTERN.lastIndex = 0;
  let match = VARIABLE_PATTERN.exec(template);
  while (match !== null) {
    const key = match[1];
    if (key && !seen.has(key)) {
      seen.add(key);
      ordered.push(key);
    }
    match = VARIABLE_PATTERN.exec(template);
  }
  return ordered;
}

/** Interpolates `{{variable}}` placeholders with provided values. */
export function renderTemplate(
  template: string,
  values: Record<string, string | undefined>,
  options?: { keepUnfilled?: boolean | undefined }
): string {
  if (!template) return "";
  const keepUnfilled = options?.keepUnfilled !== false;
  VARIABLE_PATTERN.lastIndex = 0;
  return template.replace(VARIABLE_PATTERN, (full, name: string) => {
    const candidate = values[name];
    if (typeof candidate === "string" && candidate.trim().length > 0) {
      return candidate.trim();
    }
    return keepUnfilled ? `{{${name}}}` : "";
  });
}

/** Fuses a core goal and selected alchemical essences into a structured Markdown prompt. */
export function fuseEssences(
  goal: string,
  essences: readonly (string | PromptEssence)[],
  options?: {
    context?: string | undefined;
    catalog?: readonly PromptEssence[] | undefined;
  }
): string {
  const catalog = options?.catalog ?? ALCHEMICAL_ESSENCES;
  const byId = new Map(catalog.map((item) => [item.id, item]));
  const resolved: PromptEssence[] = [];
  const seen = new Set<string>();

  for (const entry of essences) {
    const item = typeof entry === "string" ? byId.get(entry) : entry;
    if (item && !seen.has(item.id)) {
      seen.add(item.id);
      resolved.push(item);
    }
  }

  const trimmedGoal = goal.trim();
  const trimmedContext = options?.context?.trim() ?? "";
  if (!trimmedGoal && !trimmedContext && resolved.length === 0) {
    return "";
  }

  const sections: string[] = [];
  if (trimmedGoal) {
    sections.push(`## 🎯 核心目标\n${trimmedGoal}`);
  }
  if (trimmedContext) {
    sections.push(`## 📎 补充上下文\n${trimmedContext}`);
  }
  if (resolved.length > 0) {
    const bullets = resolved.map((item) => `- **${item.icon} ${item.label}**：${item.directive}`);
    sections.push(`## ⚗️ 炼金约束（${resolved.length} 项）\n${bullets.join("\n")}`);
  }
  return sections.join("\n\n");
}

const CJK_CHAR_RE = /[\u3400-\u9fff\uf900-\ufaff\u3040-\u30ff\uac00-\ud7af]/g;
const LATIN_WORD_RE = /[A-Za-z0-9_]+/g;
const STRUCTURE_RE = /(^|\n)\s*(#{1,4}\s+|[-*•]\s+|\d+[.、)]\s+)/;
const CONSTRAINT_RE =
  /(约束|边界|不要|禁止|仅修改|最小|限制|格式|表格|清单|步骤|要求|标准|严守|不改变|不顺手|constraint|must|avoid|only|minimal|format|table|checklist|step)/i;
const VERIFY_RE =
  /(测试|验证|验收|单测|回归|行号|文件|复现|命令|回滚|通过|审计|检查|test|verify|assert|repro|command|line|rollback|check|audit)/i;
const CONTEXT_RE =
  /(`[^`]+`|[a-zA-Z0-9_-]+\/[a-zA-Z0-9_./-]+|\.[a-z]{1,5}\b|背景|上下文|现状|环境|模块|页面|范围|目标|context|scope|target|current)/i;

/** Estimates CJK + Latin token count, structural quality score (0-100), and clarity tips. */
export function estimatePromptMetrics(text: string): PromptMetrics {
  const trimmed = text.trim();
  if (!trimmed) {
    return {
      chars: 0,
      lines: 0,
      cjkChars: 0,
      latinWords: 0,
      estimatedTokens: 0,
      score: 0,
      grade: "空草稿",
      unfilledVariables: [],
      signals: {
        hasGoal: false,
        hasStructure: false,
        hasConstraints: false,
        hasVerification: false,
        hasContext: false
      },
      tips: ["输入核心任务，或从配方库 / 炼金融合一键生成高质量提示词。"]
    };
  }

  const chars = trimmed.length;
  const lines = trimmed.split(/\r?\n/).filter((line) => line.trim().length > 0).length;
  const cjkMatches = trimmed.match(CJK_CHAR_RE);
  const latinMatches = trimmed.match(LATIN_WORD_RE);
  const cjkChars = cjkMatches ? cjkMatches.length : 0;
  const latinWords = latinMatches ? latinMatches.length : 0;
  const latinChars = latinMatches ? latinMatches.reduce((sum, word) => sum + word.length, 0) : 0;
  const nonWsChars = trimmed.replace(/\s+/g, "").length;
  const otherChars = Math.max(0, nonWsChars - cjkChars - latinChars);

  const estimatedTokens = Math.max(
    1,
    Math.ceil(cjkChars * 1.35 + latinWords * 1.3 + otherChars * 0.35)
  );

  const unfilledVariables = extractVariables(trimmed);
  const hasGoal = chars >= 12;
  const hasStructure = STRUCTURE_RE.test(trimmed) || lines >= 3;
  const hasConstraints = CONSTRAINT_RE.test(trimmed);
  const hasVerification = VERIFY_RE.test(trimmed);
  const hasContext = CONTEXT_RE.test(trimmed);

  let rawScore = hasGoal ? 15 : 8;
  if (chars >= 40) rawScore += 10;
  if (hasStructure) rawScore += 20;
  else if (lines >= 2) rawScore += 10;
  if (hasConstraints) rawScore += 20;
  if (hasVerification) rawScore += 20;
  if (hasContext) rawScore += 15;

  if (unfilledVariables.length > 0) {
    rawScore -= Math.min(20, unfilledVariables.length * 8);
  }
  const score = Math.max(0, Math.min(100, rawScore));

  const grade: PromptMetrics["grade"] =
    score >= 85
      ? "炼金大师"
      : score >= 65
        ? "精良"
        : score >= 40
          ? "可用"
          : "雏形";

  const tips: string[] = [];
  if (unfilledVariables.length > 0) {
    tips.push(`还有 ${unfilledVariables.length} 个未填写变量：${unfilledVariables.map((v) => `{{${v}}}`).join("、")}`);
  }
  if (!hasContext) {
    tips.push("补充具体文件路径、模块名或现状上下文，可大幅减少猜测。");
  }
  if (!hasConstraints) {
    tips.push("增加改动边界或输出格式要求（如最小改动、表格对比）。");
  }
  if (!hasVerification) {
    tips.push("明确验证命令或验收标准，方便一次验证通过。");
  }
  if (!hasStructure) {
    tips.push("用标题或分点清单组织需求，模型遵循度更高。");
  }
  if (tips.length === 0) {
    tips.push("目标、边界与验收信号齐全，已达到直接发送的精良水准。");
  }

  return {
    chars,
    lines,
    cjkChars,
    latinWords,
    estimatedTokens,
    score,
    grade,
    unfilledVariables,
    signals: {
      hasGoal,
      hasStructure,
      hasConstraints,
      hasVerification,
      hasContext
    },
    tips: tips.slice(0, 3)
  };
}

/** Composes next composer draft text using append or replace injection semantics. */
export function composeInjection(
  currentDraft: string,
  incoming: string,
  mode: InjectMode
): string {
  const next = incoming.trim();
  if (!next) {
    return mode === "replace" ? "" : currentDraft;
  }
  if (mode === "replace" || !currentDraft.trim()) {
    return next;
  }
  return `${currentDraft.replace(/\s+$/, "")}\n\n${next}`;
}

/** Enhances an existing rough draft by appending only missing high-leverage guardrails. */
export function enhanceDraft(draft: string): string {
  const trimmed = draft.trim();
  if (!trimmed) {
    return fuseEssences("请先明确本次需要解决的核心工程目标与期望产出。", [
      "deep-reasoning",
      "cite-lines",
      "minimal-diff",
      "verify-commands"
    ]);
  }

  const metrics = estimatePromptMetrics(trimmed);
  const additions: string[] = [];
  if (!metrics.signals.hasContext) {
    additions.push("- **🔍 证据与定位**：涉及代码分析或修改时，请引用具体文件路径与关键行号。");
  }
  if (!metrics.signals.hasConstraints) {
    additions.push("- **🛡️ 变更边界**：严守最小改动原则，列出关键风险边界与非目标项。");
  }
  if (!metrics.signals.hasVerification) {
    additions.push("- **🧪 验证闭环**：交付后附可直接执行的检查/测试命令与验收结论。");
  }
  if (additions.length === 0) {
    additions.push("- **⚡ 输出要求**：保持结论先行、条理清晰，并明确下一步验证动作。");
  }

  return `${trimmed}\n\n### ✨ 炼金加料（工程护栏）\n${additions.join("\n")}`;
}

// ============================================================================
// Safe LocalStorage Persistence (SSR-Safe)
// ============================================================================

const STORAGE_KEY = "omni.plugin.prompt-alchemy.v1";

interface PersistedState {
  customRecipes: PromptRecipe[];
  favorites: string[];
}

function getSafeStorage(): Storage | null {
  try {
    if (typeof window === "undefined" || !window.localStorage) return null;
    return window.localStorage;
  } catch {
    return null;
  }
}

function isValidCategory(value: unknown): value is RecipeCategory {
  return typeof value === "string" && (RECIPE_CATEGORIES as readonly string[]).includes(value);
}

function readPersistedState(): PersistedState {
  const storage = getSafeStorage();
  if (!storage) return { customRecipes: [], favorites: [] };
  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) return { customRecipes: [], favorites: [] };
    const parsed = JSON.parse(raw) as Partial<PersistedState>;
    if (!parsed || typeof parsed !== "object") {
      return { customRecipes: [], favorites: [] };
    }
    const customRecipes: PromptRecipe[] = [];
    if (Array.isArray(parsed.customRecipes)) {
      for (const item of parsed.customRecipes) {
        if (
          item &&
          typeof item === "object" &&
          typeof item.id === "string" &&
          item.id.trim().length > 0 &&
          typeof item.title === "string" &&
          item.title.trim().length > 0 &&
          typeof item.template === "string" &&
          item.template.trim().length > 0
        ) {
          customRecipes.push({
            id: item.id,
            title: item.title.trim(),
            category: isValidCategory(item.category) ? item.category : "提炼",
            summary: typeof item.summary === "string" ? item.summary.trim() : "自定义提示词配方",
            template: item.template,
            builtin: false
          });
        }
      }
    }
    const favorites = Array.isArray(parsed.favorites)
      ? parsed.favorites.filter((id): id is string => typeof id === "string" && id.length > 0)
      : [];
    return { customRecipes, favorites };
  } catch {
    return { customRecipes: [], favorites: [] };
  }
}

function writePersistedState(state: PersistedState): void {
  const storage = getSafeStorage();
  if (!storage) return;
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota / private browsing errors
  }
}

function normalizeSettings(raw: Record<string, unknown> | undefined): AlchemySettings {
  const input = raw ?? {};
  return {
    injectMode: input.injectMode === "replace" ? "replace" : "append",
    showTokenMeter: input.showTokenMeter !== false
  };
}

// ============================================================================
// Plugin Entrypoint
// ============================================================================

export default defineClientPlugin({
  activate(ctx) {
    const conversation = ctx.get(OmniServices.Conversation);
    const hostWindow = ctx.optional(OmniServices.Window);

    let settings: AlchemySettings = normalizeSettings(ctx.settings.getAll());
    let activeSessionId: string | null = null;
    let notice: string | null = null;
    let noticeTimer: ReturnType<typeof setTimeout> | null = null;

    const readDraft = (sessionId?: string | null): string => {
      if (!ctx.hasPermission("workspace:read") || typeof conversation.getComposerDraft !== "function") {
        return "";
      }
      try {
        const target = sessionId ?? activeSessionId;
        const text = target
          ? conversation.getComposerDraft(target)
          : conversation.getComposerDraft();
        return typeof text === "string" ? text : "";
      } catch {
        return "";
      }
    };

    const readPhase = (sessionId?: string | null): OmniAiExecutionPhase => {
      if (!ctx.hasPermission("workspace:read") || typeof conversation.getPhase !== "function") {
        return "idle";
      }
      try {
        const target = sessionId ?? activeSessionId;
        const phase = target ? conversation.getPhase(target) : conversation.getPhase();
        return phase ?? "idle";
      } catch {
        return "idle";
      }
    };

    interface StoreSnapshot {
      draft: string;
      phase: OmniAiExecutionPhase;
      settings: AlchemySettings;
      notice: string | null;
    }

    let snapshot: StoreSnapshot = {
      draft: readDraft(null),
      phase: readPhase(null),
      settings,
      notice
    };

    const listeners = new Set<() => void>();
    const emit = () => {
      if (ctx.scope.isDisposed) return;
      snapshot = {
        draft: readDraft(activeSessionId),
        phase: readPhase(activeSessionId),
        settings,
        notice
      };
      for (const listener of listeners) listener();
    };

    const subscribe = (listener: () => void) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    };
    const getSnapshot = () => snapshot;

    const flashNotice = (message: string) => {
      if (noticeTimer !== null) {
        globalThis.clearTimeout(noticeTimer);
        noticeTimer = null;
      }
      notice = message;
      emit();
      noticeTimer = globalThis.setTimeout(() => {
        noticeTimer = null;
        notice = null;
        emit();
      }, 2800);
    };

    const injectIntoComposer = (
      incoming: string,
      options?: { mode?: InjectMode | undefined; sessionId?: string | null | undefined; label?: string | undefined }
    ): string => {
      const targetSession = options?.sessionId ?? activeSessionId;
      const mode = options?.mode ?? settings.injectMode;
      const current = readDraft(targetSession);
      const nextDraft = composeInjection(current, incoming, mode);
      if (targetSession) {
        conversation.setComposerDraft(nextDraft, targetSession);
      } else {
        conversation.setComposerDraft(nextDraft);
      }
      const metrics = estimatePromptMetrics(nextDraft);
      const actionLabel = mode === "replace" ? "已替换草稿" : "已追加至输入框";
      const prefix = options?.label ? `${options.label} · ` : "";
      flashNotice(`${prefix}${actionLabel}（~${metrics.estimatedTokens} tok）`);
      return nextDraft;
    };

    if (typeof conversation.subscribe === "function" && ctx.hasPermission("workspace:read")) {
      ctx.onDispose(conversation.subscribe(emit));
    }

    ctx.onDispose(
      ctx.settings.onChange((next) => {
        settings = normalizeSettings(next);
        emit();
      })
    );

    ctx.onDispose(() => {
      if (noticeTimer !== null) {
        globalThis.clearTimeout(noticeTimer);
        noticeTimer = null;
      }
      listeners.clear();
    });

    ctx.commands.register({
      id: "prompt-alchemy.open",
      title: "打开提示词炼金炉",
      slash: "/alchemy",
      keybinding: "Mod+Shift+P",
      run: (rawArg?: unknown) => {
        const arg = typeof rawArg === "string" ? rawArg.trim() : "";
        let opened = false;
        if (hostWindow && typeof hostWindow.openView === "function") {
          hostWindow.openView("prompt-alchemy");
          opened = true;
        }
        if (!arg) {
          return { opened, injected: false };
        }

        const persistedRecipes = readPersistedState().customRecipes;
        const matchedRecipe = [...persistedRecipes, ...BUILTIN_RECIPES].find(
          (item) => item.id === arg || item.title === arg
        );
        const promptText = matchedRecipe
          ? matchedRecipe.template
          : fuseEssences(arg, ["deep-reasoning", "cite-lines", "verify-commands"]);
        const nextDraft = injectIntoComposer(promptText, {
          mode: settings.injectMode,
          label: matchedRecipe ? matchedRecipe.title : "炼金起手式"
        });
        hostWindow?.notify?.("已注入提示词炼金起手式", "success");
        return { opened, injected: true, text: nextDraft };
      }
    });

    function PromptAlchemyView(props: { projectId: string | null; sessionId: string | null }) {
      const store = React.useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
      const [tab, setTab] = React.useState<"vault" | "crucible">("vault");
      const [modeOverride, setModeOverride] = React.useState<InjectMode | null>(null);

      // Vault state
      const [persisted, setPersisted] = React.useState<PersistedState>(() => readPersistedState());
      const [search, setSearch] = React.useState("");
      const [category, setCategory] = React.useState<"全部" | RecipeCategory>("全部");
      const [onlyFavorites, setOnlyFavorites] = React.useState(false);
      const [selectedRecipeId, setSelectedRecipeId] = React.useState<string>(BUILTIN_RECIPES[0]!.id);
      const [varValues, setVarValues] = React.useState<Record<string, Record<string, string>>>({});
      const [showCreateForm, setShowCreateForm] = React.useState(false);
      const [draftTitle, setDraftTitle] = React.useState("");
      const [draftCategory, setDraftCategory] = React.useState<RecipeCategory>("架构");
      const [draftSummary, setDraftSummary] = React.useState("");
      const [draftTemplate, setDraftTemplate] = React.useState("");

      // Crucible state
      const [crucibleGoal, setCrucibleGoal] = React.useState("");
      const [crucibleContext, setCrucibleContext] = React.useState("");
      const [selectedEssences, setSelectedEssences] = React.useState<string[]>([
        "deep-reasoning",
        "cite-lines",
        "verify-commands"
      ]);

      React.useEffect(() => {
        const next = props.sessionId ?? null;
        if (activeSessionId !== next) {
          activeSessionId = next;
          emit();
        }
        return () => {
          if (activeSessionId === next) {
            activeSessionId = null;
          }
        };
      }, [props.sessionId]);

      const activeInjectMode: InjectMode = modeOverride ?? store.settings.injectMode;
      const liveDraft = props.sessionId ? readDraft(props.sessionId) : store.draft;
      const draftMetrics = estimatePromptMetrics(liveDraft);

      const allRecipes = React.useMemo(
        () => [...persisted.customRecipes, ...BUILTIN_RECIPES],
        [persisted.customRecipes]
      );
      const favoriteSet = React.useMemo(() => new Set(persisted.favorites), [persisted.favorites]);

      const updatePersisted = (updater: (prev: PersistedState) => PersistedState) => {
        setPersisted((prev) => {
          const next = updater(prev);
          writePersistedState(next);
          return next;
        });
      };

      const toggleFavorite = (recipeId: string) => {
        updatePersisted((prev) => {
          const exists = prev.favorites.includes(recipeId);
          return {
            ...prev,
            favorites: exists
              ? prev.favorites.filter((id) => id !== recipeId)
              : [...prev.favorites, recipeId]
          };
        });
      };

      const handleCreateRecipe = (event: React.FormEvent) => {
        event.preventDefault();
        const cleanTitle = draftTitle.trim();
        const cleanTemplate = draftTemplate.trim();
        if (!cleanTitle || !cleanTemplate) return;
        const created: PromptRecipe = {
          id: `custom-${Date.now().toString(36)}`,
          title: cleanTitle,
          category: draftCategory,
          summary: draftSummary.trim() || "自定义提示词配方",
          template: cleanTemplate,
          builtin: false
        };
        updatePersisted((prev) => ({
          ...prev,
          customRecipes: [created, ...prev.customRecipes]
        }));
        setSelectedRecipeId(created.id);
        setDraftTitle("");
        setDraftSummary("");
        setDraftTemplate("");
        setShowCreateForm(false);
        flashNotice(`已保存自定义配方「${created.title}」`);
      };

      const handleDeleteRecipe = (recipeId: string) => {
        updatePersisted((prev) => ({
          customRecipes: prev.customRecipes.filter((item) => item.id !== recipeId),
          favorites: prev.favorites.filter((id) => id !== recipeId)
        }));
        if (selectedRecipeId === recipeId) {
          setSelectedRecipeId(BUILTIN_RECIPES[0]!.id);
        }
        flashNotice("已删除自定义配方");
      };

      const term = search.trim().toLowerCase();
      const filteredRecipes = allRecipes.filter((recipe) => {
        if (onlyFavorites && !favoriteSet.has(recipe.id)) return false;
        if (category !== "全部" && recipe.category !== category) return false;
        if (!term) return true;
        return [recipe.title, recipe.summary, recipe.category, recipe.template].some((field) =>
          field.toLowerCase().includes(term)
        );
      });

      const activeRecipe =
        filteredRecipes.find((item) => item.id === selectedRecipeId) ??
        allRecipes.find((item) => item.id === selectedRecipeId) ??
        filteredRecipes[0] ??
        BUILTIN_RECIPES[0]!;

      const activeVars = extractVariables(activeRecipe.template);
      const activeVarMap = varValues[activeRecipe.id] ?? {};
      const renderedRecipe = renderTemplate(activeRecipe.template, activeVarMap);
      const renderedMetrics = estimatePromptMetrics(renderedRecipe);

      const fusedPrompt = fuseEssences(crucibleGoal, selectedEssences, {
        context: crucibleContext
      });
      const fusedMetrics = estimatePromptMetrics(fusedPrompt);

      const copyText = (text: string, label: string) => {
        if (!text.trim()) return;
        try {
          if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
            void navigator.clipboard.writeText(text);
          }
          flashNotice(`已复制${label}到剪贴板`);
        } catch {
          flashNotice("当前环境不支持剪贴板写入");
        }
      };

      const toggleEssence = (id: string) => {
        setSelectedEssences((prev) =>
          prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
        );
      };

      const handleEnhanceCurrentDraft = () => {
        const enhanced = enhanceDraft(liveDraft);
        injectIntoComposer(enhanced, {
          mode: "replace",
          sessionId: props.sessionId,
          label: "润色加料"
        });
      };

      const previewVarsInCreator = extractVariables(draftTemplate);
      const scoreTone = (score: number) =>
        score >= 85 ? "master" : score >= 65 ? "good" : score >= 40 ? "fair" : "low";

      return (
        <section className="omni-alchemy" aria-label="提示词炼金炉">
          <style>{STYLES}</style>

          {/* Top Alchemical Chamber Header + Live Draft Telemetry */}
          <header className="alc-hero">
            <div className="alc-hero-top">
              <div className="alc-brand">
                <span className="alc-sigil" aria-hidden="true">⚗️</span>
                <div>
                  <strong>提示词炼金炉</strong>
                  <small>Prompt Alchemy · {store.phase === "idle" ? "待命" : store.phase}</small>
                </div>
              </div>
              <button
                type="button"
                className="alc-mode-pill"
                title="点击切换默认注入方式（追加 / 覆盖）"
                onClick={() =>
                  setModeOverride(activeInjectMode === "append" ? "replace" : "append")
                }
              >
                {activeInjectMode === "append" ? "＋ 追加模式" : "↺ 覆盖模式"}
              </button>
            </div>

            {store.settings.showTokenMeter && (
              <div className="alc-telemetry" aria-label="当前草稿分析">
                <div className="alc-telemetry-row">
                  <div className="alc-stats">
                    <span className="alc-stat-main">
                      <b>~{draftMetrics.estimatedTokens}</b> tok
                    </span>
                    <span className="alc-stat-sub">
                      {draftMetrics.chars} 字 · 中{draftMetrics.cjkChars} / 英{draftMetrics.latinWords}
                    </span>
                  </div>
                  <span className="alc-score-badge" data-tone={scoreTone(draftMetrics.score)}>
                    {draftMetrics.score}分 · {draftMetrics.grade}
                  </span>
                </div>
                <div className="alc-meter-track" aria-hidden="true">
                  <div
                    className="alc-meter-fill"
                    data-tone={scoreTone(draftMetrics.score)}
                    style={{ width: `${draftMetrics.score}%` }}
                  />
                </div>
                <div className="alc-telemetry-foot">
                  <span className="alc-tip" title={draftMetrics.tips[0]}>
                    {draftMetrics.tips[0]}
                  </span>
                  <button
                    type="button"
                    className="alc-enhance-btn"
                    onClick={handleEnhanceCurrentDraft}
                    title="保留现有草稿并自动补齐缺失的工程护栏"
                  >
                    ✨ 润色加料
                  </button>
                </div>
              </div>
            )}
          </header>

          {store.notice && (
            <div className="alc-toast" role="status" aria-live="polite">
              ✓ {store.notice}
            </div>
          )}

          {/* Mode Tabs */}
          <nav className="alc-tabs" role="tablist" aria-label="炼金炉视图切换">
            <button
              type="button"
              role="tab"
              aria-selected={tab === "vault"}
              className={tab === "vault" ? "active" : ""}
              onClick={() => setTab("vault")}
            >
              📜 配方宝库 <span>{allRecipes.length}</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === "crucible"}
              className={tab === "crucible" ? "active" : ""}
              onClick={() => setTab("crucible")}
            >
              ⚗️ 炼金融合 <span>{selectedEssences.length}</span>
            </button>
          </nav>

          {/* TAB 1: Recipe Vault */}
          {tab === "vault" && (
            <div className="alc-pane" role="tabpanel" aria-label="配方宝库">
              <div className="alc-toolbar">
                <input
                  type="search"
                  className="alc-search"
                  value={search}
                  aria-label="搜索提示词配方"
                  placeholder="搜索配方、场景或 {{变量}}..."
                  onChange={(e) => setSearch(e.target.value)}
                />
                <button
                  type="button"
                  className={`alc-icon-chip ${onlyFavorites ? "active" : ""}`}
                  aria-pressed={onlyFavorites}
                  title="仅看收藏配方"
                  onClick={() => setOnlyFavorites((prev) => !prev)}
                >
                  ★
                </button>
                <button
                  type="button"
                  className={`alc-icon-chip ${showCreateForm ? "active" : ""}`}
                  aria-expanded={showCreateForm}
                  title="新建自定义提示词配方"
                  onClick={() => setShowCreateForm((prev) => !prev)}
                >
                  ＋
                </button>
              </div>

              <div className="alc-cats" role="group" aria-label="配方分类筛选">
                {(["全部", ...RECIPE_CATEGORIES] as const).map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    aria-pressed={category === cat}
                    className={category === cat ? "active" : ""}
                    onClick={() => setCategory(cat)}
                  >
                    {cat}
                  </button>
                ))}
              </div>

              {showCreateForm && (
                <form className="alc-creator" onSubmit={handleCreateRecipe}>
                  <div className="alc-creator-head">
                    <strong>新建自定义配方</strong>
                    <small>使用 {"{{变量名}}"} 自动生成插值表单</small>
                  </div>
                  <div className="alc-creator-row">
                    <input
                      type="text"
                      required
                      placeholder="配方标题（如：接口性能诊断）"
                      aria-label="配方标题"
                      value={draftTitle}
                      onChange={(e) => setDraftTitle(e.target.value)}
                    />
                    <select
                      aria-label="配方分类"
                      value={draftCategory}
                      onChange={(e) => setDraftCategory(e.target.value as RecipeCategory)}
                    >
                      {RECIPE_CATEGORIES.map((cat) => (
                        <option key={cat} value={cat}>{cat}</option>
                      ))}
                    </select>
                  </div>
                  <input
                    type="text"
                    placeholder="一句话简介（可选）"
                    aria-label="配方简介"
                    value={draftSummary}
                    onChange={(e) => setDraftSummary(e.target.value)}
                  />
                  <textarea
                    required
                    rows={4}
                    placeholder="提示词模板，例如：请排查 {{service}} 在 {{env}} 下的慢查询..."
                    aria-label="提示词模板"
                    value={draftTemplate}
                    onChange={(e) => setDraftTemplate(e.target.value)}
                  />
                  {previewVarsInCreator.length > 0 && (
                    <div className="alc-var-chips">
                      <span>已识别变量：</span>
                      {previewVarsInCreator.map((v) => (
                        <code key={v}>{`{{${v}}}`}</code>
                      ))}
                    </div>
                  )}
                  <div className="alc-btn-row">
                    <button type="submit" className="alc-btn-primary">保存配方</button>
                    <button
                      type="button"
                      className="alc-btn-ghost"
                      onClick={() => setShowCreateForm(false)}
                    >
                      取消
                    </button>
                  </div>
                </form>
              )}

              <div className="alc-recipe-list" role="listbox" aria-label="提示词配方列表">
                {filteredRecipes.map((recipe) => {
                  const vars = extractVariables(recipe.template);
                  const isActive = recipe.id === activeRecipe.id;
                  const isFav = favoriteSet.has(recipe.id);
                  return (
                    <div
                      key={recipe.id}
                      className={`alc-recipe-item ${isActive ? "active" : ""}`}
                    >
                      <button
                        type="button"
                        className="alc-recipe-select"
                        aria-current={isActive ? "true" : undefined}
                        onClick={() => setSelectedRecipeId(recipe.id)}
                      >
                        <div className="alc-recipe-title-row">
                          <span className="alc-cat-tag">{recipe.category}</span>
                          <strong>{recipe.title}</strong>
                          {vars.length > 0 && (
                            <span className="alc-var-count">{vars.length} 变量</span>
                          )}
                        </div>
                        <small>{recipe.summary}</small>
                      </button>
                      <div className="alc-recipe-actions">
                        <button
                          type="button"
                          className={`alc-star-btn ${isFav ? "starred" : ""}`}
                          aria-label={isFav ? `取消收藏 ${recipe.title}` : `收藏 ${recipe.title}`}
                          aria-pressed={isFav}
                          onClick={() => toggleFavorite(recipe.id)}
                        >
                          {isFav ? "★" : "☆"}
                        </button>
                        {!recipe.builtin && (
                          <button
                            type="button"
                            className="alc-del-btn"
                            aria-label={`删除配方 ${recipe.title}`}
                            title="删除自定义配方"
                            onClick={() => handleDeleteRecipe(recipe.id)}
                          >
                            ×
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
                {filteredRecipes.length === 0 && (
                  <p className="alc-empty">
                    {onlyFavorites
                      ? "还没有收藏的配方，点击卡片右侧 ☆ 即可收藏。"
                      : "没有找到匹配的提示词配方。"}
                  </p>
                )}
              </div>

              {/* Active Recipe Workbench: Live Variable Interpolation + Preview + Inject */}
              <div className="alc-workbench">
                <div className="alc-workbench-head">
                  <div>
                    <span className="alc-cat-tag">{activeRecipe.category}</span>
                    <strong>{activeRecipe.title}</strong>
                  </div>
                  <span className="alc-mini-metric">
                    ~{renderedMetrics.estimatedTokens} tok · {renderedMetrics.score}分
                  </span>
                </div>

                {activeVars.length > 0 && (
                  <div className="alc-vars-grid">
                    {activeVars.map((varName) => {
                      const val = activeVarMap[varName] ?? "";
                      const hint = activeRecipe.placeholders?.[varName] ?? `输入 ${varName} 的具体内容`;
                      return (
                        <label key={varName} className="alc-var-field">
                          <span className="alc-var-label">
                            <code>{`{{${varName}}}`}</code>
                            <span className={`alc-dot ${val.trim() ? "filled" : ""}`} />
                          </span>
                          <input
                            type="text"
                            value={val}
                            placeholder={hint}
                            onChange={(e) => {
                              const nextVal = e.target.value;
                              setVarValues((prev) => ({
                                ...prev,
                                [activeRecipe.id]: {
                                  ...(prev[activeRecipe.id] ?? {}),
                                  [varName]: nextVal
                                }
                              }));
                            }}
                          />
                        </label>
                      );
                    })}
                  </div>
                )}

                <pre className="alc-preview" aria-label="实时渲染预览">{renderedRecipe}</pre>

                <div className="alc-btn-row">
                  <button
                    type="button"
                    className="alc-btn-primary"
                    onClick={() =>
                      injectIntoComposer(renderedRecipe, {
                        mode: activeInjectMode,
                        sessionId: props.sessionId,
                        label: activeRecipe.title
                      })
                    }
                  >
                    ⚡ {activeInjectMode === "append" ? "追加注入输入框" : "覆盖注入输入框"}
                  </button>
                  <button
                    type="button"
                    className="alc-btn-ghost"
                    onClick={() =>
                      injectIntoComposer(renderedRecipe, {
                        mode: activeInjectMode === "append" ? "replace" : "append",
                        sessionId: props.sessionId,
                        label: activeRecipe.title
                      })
                    }
                  >
                    {activeInjectMode === "append" ? "覆盖" : "追加"}
                  </button>
                  <button
                    type="button"
                    className="alc-btn-ghost"
                    onClick={() => copyText(renderedRecipe, "配方")}
                  >
                    复制
                  </button>
                  {activeVars.length > 0 && (
                    <button
                      type="button"
                      className="alc-btn-ghost"
                      onClick={() =>
                        setVarValues((prev) => ({ ...prev, [activeRecipe.id]: {} }))
                      }
                    >
                      清空
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: Alchemical Essence Combiner */}
          {tab === "crucible" && (
            <div className="alc-pane" role="tabpanel" aria-label="炼金融合">
              <div className="alc-goal-box">
                <div className="alc-goal-head">
                  <label htmlFor="alc-crucible-goal">🎯 核心目标</label>
                  {liveDraft.trim().length > 0 && (
                    <button
                      type="button"
                      className="alc-link-btn"
                      onClick={() => setCrucibleGoal(liveDraft.trim())}
                    >
                      导入当前草稿
                    </button>
                  )}
                </div>
                <textarea
                  id="alc-crucible-goal"
                  rows={3}
                  placeholder="写下你的核心任务，再点选下方炼金精华投入坩埚..."
                  value={crucibleGoal}
                  onChange={(e) => setCrucibleGoal(e.target.value)}
                />
                <input
                  type="text"
                  className="alc-ctx-input"
                  aria-label="补充上下文"
                  placeholder="补充上下文（可选，如文件路径、技术栈或约束）"
                  value={crucibleContext}
                  onChange={(e) => setCrucibleContext(e.target.value)}
                />
              </div>

              {/* Quick Alchemical Presets */}
              <div className="alc-presets" role="group" aria-label="快捷精华组合">
                {ESSENCE_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => setSelectedEssences([...preset.essenceIds])}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>

              {/* Essence Shelf */}
              <div className="alc-essence-shelf" role="group" aria-label="可选提示词精华">
                {ALCHEMICAL_ESSENCES.map((essence) => {
                  const active = selectedEssences.includes(essence.id);
                  return (
                    <button
                      key={essence.id}
                      type="button"
                      className={`alc-essence-pill ${active ? "active" : ""}`}
                      aria-pressed={active}
                      title={essence.directive}
                      style={{ "--essence-color": essence.color } as React.CSSProperties}
                      onClick={() => toggleEssence(essence.id)}
                    >
                      <span aria-hidden="true">{essence.icon}</span>
                      <span>{essence.label}</span>
                    </button>
                  );
                })}
              </div>

              {/* The Crucible Chamber */}
              <div className="alc-crucible">
                <div className="alc-crucible-head">
                  <strong>⚗️ 炼金坩埚</strong>
                  <div className="alc-crucible-metrics">
                    <span>~{fusedMetrics.estimatedTokens} tok</span>
                    <span className="alc-score-badge" data-tone={scoreTone(fusedMetrics.score)}>
                      {fusedMetrics.score}/100 · {fusedMetrics.grade}
                    </span>
                  </div>
                </div>

                <div className="alc-meter-track" aria-hidden="true">
                  <div
                    className="alc-meter-fill"
                    data-tone={scoreTone(fusedMetrics.score)}
                    style={{ width: `${fusedMetrics.score}%` }}
                  />
                </div>

                <div className="alc-crucible-pills">
                  {selectedEssences.length > 0 ? (
                    selectedEssences.map((id) => {
                      const item = ALCHEMICAL_ESSENCES.find((e) => e.id === id);
                      if (!item) return null;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          className="alc-in-pot"
                          style={{ "--essence-color": item.color } as React.CSSProperties}
                          title="点击从坩埚移出"
                          onClick={() => toggleEssence(item.id)}
                        >
                          {item.icon} {item.label} ×
                        </button>
                      );
                    })
                  ) : (
                    <span className="alc-pot-empty">点击上方精华投入坩埚开始炼金...</span>
                  )}
                </div>

                <pre className="alc-preview" aria-label="融合产物预览">
                  {fusedPrompt || "输入核心目标或选择至少一项精华即可实时预览融合结果。"}
                </pre>

                <div className="alc-btn-row">
                  <button
                    type="button"
                    className="alc-btn-primary"
                    disabled={!fusedPrompt}
                    onClick={() =>
                      injectIntoComposer(fusedPrompt, {
                        mode: activeInjectMode,
                        sessionId: props.sessionId,
                        label: "炼金融合"
                      })
                    }
                  >
                    ⚗️ 融合并注入输入框
                  </button>
                  <button
                    type="button"
                    className="alc-btn-ghost"
                    disabled={!fusedPrompt}
                    onClick={() => copyText(fusedPrompt, "炼金产物")}
                  >
                    复制
                  </button>
                  <button
                    type="button"
                    className="alc-btn-ghost"
                    onClick={() => {
                      setCrucibleGoal("");
                      setCrucibleContext("");
                      setSelectedEssences([]);
                    }}
                  >
                    清空
                  </button>
                </div>
              </div>
            </div>
          )}
        </section>
      );
    }

    ctx.ui.registerView({
      id: "prompt-alchemy",
      container: "workbench.right",
      title: "提示词炼金炉",
      component: PromptAlchemyView
    });
  }
});

// ============================================================================
// Scoped Styles (Host-Adaptive Light/Dark + Container Queries)
// ============================================================================

const STYLES = `
.omni-alchemy {
  padding: 10px;
  font: 12.5px/1.5 -apple-system, BlinkMacSystemFont, "Segoe UI", system-ui, sans-serif;
  color: inherit;
  container-type: inline-size;
  --alc-border: color-mix(in srgb, currentColor 14%, transparent);
  --alc-surface: color-mix(in srgb, currentColor 4.5%, transparent);
  --alc-surface-hover: color-mix(in srgb, currentColor 8.5%, transparent);
  --alc-gold: #f59e0b;
  --alc-gold-deep: #d97706;
  --alc-violet: #8b5cf6;
  --alc-emerald: #10b981;
}
.omni-alchemy * { box-sizing: border-box; }
.omni-alchemy button { font: inherit; color: inherit; cursor: pointer; }
.omni-alchemy :focus-visible { outline: 2px solid var(--alc-gold); outline-offset: 1px; }

.omni-alchemy .alc-hero {
  border-radius: 14px;
  padding: 11px 12px;
  color: #faf7f2;
  background:
    radial-gradient(ellipse at 88% 12%, rgba(245, 158, 11, 0.24), transparent 56%),
    radial-gradient(ellipse at 12% 95%, rgba(139, 92, 246, 0.26), transparent 60%),
    linear-gradient(160deg, #161326 0%, #1d1731 100%);
  border: 1px solid rgba(245, 158, 11, 0.24);
  box-shadow: 0 8px 24px -12px rgba(10, 8, 22, 0.65);
}
.omni-alchemy .alc-hero-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.omni-alchemy .alc-brand {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}
.omni-alchemy .alc-sigil {
  width: 28px;
  height: 28px;
  flex: none;
  display: grid;
  place-items: center;
  border-radius: 9px;
  font-size: 15px;
  background: rgba(245, 158, 11, 0.16);
  border: 1px solid rgba(245, 158, 11, 0.35);
}
.omni-alchemy .alc-brand strong {
  display: block;
  font-size: 13px;
  font-weight: 650;
  letter-spacing: 0.01em;
}
.omni-alchemy .alc-brand small {
  display: block;
  font-size: 10.5px;
  color: rgba(250, 247, 242, 0.68);
}
.omni-alchemy .alc-mode-pill {
  flex: none;
  border: 1px solid rgba(255, 255, 255, 0.18);
  background: rgba(255, 255, 255, 0.08);
  color: #fef3c7;
  border-radius: 999px;
  padding: 3px 9px;
  font-size: 11px;
  white-space: nowrap;
  transition: background 140ms ease, border-color 140ms ease;
}
.omni-alchemy .alc-mode-pill:hover {
  background: rgba(245, 158, 11, 0.22);
  border-color: rgba(245, 158, 11, 0.55);
}

.omni-alchemy .alc-telemetry {
  margin-top: 10px;
  padding-top: 9px;
  border-top: 1px solid rgba(255, 255, 255, 0.1);
}
.omni-alchemy .alc-telemetry-row {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
}
.omni-alchemy .alc-stats {
  display: flex;
  align-items: baseline;
  gap: 7px;
  flex-wrap: wrap;
}
.omni-alchemy .alc-stat-main {
  font-size: 11.5px;
  color: #fde68a;
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-variant-numeric: tabular-nums;
}
.omni-alchemy .alc-stat-main b { font-size: 15px; font-weight: 700; }
.omni-alchemy .alc-stat-sub {
  font-size: 10.5px;
  color: rgba(250, 247, 242, 0.65);
  font-variant-numeric: tabular-nums;
}
.omni-alchemy .alc-score-badge {
  font-size: 10.5px;
  font-weight: 600;
  padding: 2px 7px;
  border-radius: 999px;
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
}
.omni-alchemy .alc-score-badge[data-tone="master"] { background: #047857; color: #ecfdf5; }
.omni-alchemy .alc-score-badge[data-tone="good"] { background: #0369a1; color: #f0f9ff; }
.omni-alchemy .alc-score-badge[data-tone="fair"] { background: #b45309; color: #fffbeb; }
.omni-alchemy .alc-score-badge[data-tone="low"] { background: #475569; color: #f8fafc; }
.omni-alchemy .alc-hero .alc-score-badge[data-tone="master"] { background: rgba(16, 185, 129, 0.24); color: #6ee7b7; }
.omni-alchemy .alc-hero .alc-score-badge[data-tone="good"] { background: rgba(56, 189, 248, 0.22); color: #7dd3fc; }
.omni-alchemy .alc-hero .alc-score-badge[data-tone="fair"] { background: rgba(245, 158, 11, 0.24); color: #fcd34d; }
.omni-alchemy .alc-hero .alc-score-badge[data-tone="low"] { background: rgba(255, 255, 255, 0.14); color: #e7e5e4; }

.omni-alchemy .alc-meter-track {
  height: 4px;
  border-radius: 999px;
  background: color-mix(in srgb, currentColor 13%, transparent);
  overflow: hidden;
  margin: 7px 0;
}
.omni-alchemy .alc-hero .alc-meter-track {
  background: rgba(255, 255, 255, 0.14);
}
.omni-alchemy .alc-meter-fill {
  height: 100%;
  border-radius: 999px;
  transition: width 220ms ease;
}
.omni-alchemy .alc-meter-fill[data-tone="master"] { background: linear-gradient(90deg, #34d399, #10b981); }
.omni-alchemy .alc-meter-fill[data-tone="good"] { background: linear-gradient(90deg, #38bdf8, #818cf8); }
.omni-alchemy .alc-meter-fill[data-tone="fair"] { background: linear-gradient(90deg, #fbbf24, #f59e0b); }
.omni-alchemy .alc-meter-fill[data-tone="low"] { background: color-mix(in srgb, currentColor 35%, transparent); }
.omni-alchemy .alc-hero .alc-meter-fill[data-tone="low"] { background: rgba(255, 255, 255, 0.38); }

.omni-alchemy .alc-telemetry-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.omni-alchemy .alc-tip {
  flex: 1;
  min-width: 0;
  font-size: 11px;
  color: rgba(250, 247, 242, 0.78);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.omni-alchemy .alc-enhance-btn {
  flex: none;
  border: 1px solid rgba(245, 158, 11, 0.48);
  background: linear-gradient(135deg, rgba(245, 158, 11, 0.25), rgba(139, 92, 246, 0.28));
  color: #fffbeb;
  border-radius: 8px;
  padding: 3px 9px;
  font-size: 11px;
  font-weight: 600;
  white-space: nowrap;
}
.omni-alchemy .alc-enhance-btn:hover {
  background: linear-gradient(135deg, rgba(245, 158, 11, 0.4), rgba(139, 92, 246, 0.42));
}

.omni-alchemy .alc-toast {
  margin-top: 8px;
  padding: 6px 10px;
  border-radius: 9px;
  font-size: 11.5px;
  font-weight: 550;
  color: inherit;
  background: color-mix(in srgb, #10b981 16%, transparent);
  border: 1px solid color-mix(in srgb, #10b981 45%, transparent);
}

.omni-alchemy .alc-tabs {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 5px;
  margin: 10px 0 9px;
  padding: 3px;
  border-radius: 10px;
  background: var(--alc-surface);
  border: 1px solid var(--alc-border);
}
.omni-alchemy .alc-tabs button {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  border: 0;
  border-radius: 7px;
  padding: 6px 8px;
  background: transparent;
  font-size: 12px;
  font-weight: 550;
  opacity: 0.78;
}
.omni-alchemy .alc-tabs button.active {
  background: color-mix(in srgb, var(--alc-gold) 18%, transparent);
  color: inherit;
  opacity: 1;
  box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--alc-gold) 45%, transparent);
}
.omni-alchemy .alc-tabs button span {
  font-size: 10.5px;
  padding: 0 5px;
  border-radius: 999px;
  background: var(--alc-surface-hover);
  font-variant-numeric: tabular-nums;
}

.omni-alchemy .alc-toolbar {
  display: flex;
  gap: 6px;
  margin-bottom: 7px;
}
.omni-alchemy .alc-search,
.omni-alchemy input[type="text"],
.omni-alchemy textarea,
.omni-alchemy select {
  width: 100%;
  font: inherit;
  font-size: 12px;
  color: inherit;
  background: transparent;
  border: 1px solid var(--alc-border);
  border-radius: 8px;
  padding: 6px 9px;
}
.omni-alchemy textarea { resize: vertical; line-height: 1.48; }
.omni-alchemy option { color: CanvasText; background: Canvas; }

.omni-alchemy .alc-icon-chip {
  flex: none;
  width: 31px;
  height: 31px;
  border-radius: 8px;
  border: 1px solid var(--alc-border);
  background: var(--alc-surface);
  display: grid;
  place-items: center;
  font-size: 14px;
}
.omni-alchemy .alc-icon-chip.active {
  border-color: var(--alc-gold);
  background: color-mix(in srgb, var(--alc-gold) 16%, transparent);
  color: var(--alc-gold-deep);
}

.omni-alchemy .alc-cats {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
  margin-bottom: 9px;
}
.omni-alchemy .alc-cats button {
  border: 1px solid var(--alc-border);
  background: transparent;
  border-radius: 999px;
  padding: 2px 9px;
  font-size: 11px;
  opacity: 0.82;
}
.omni-alchemy .alc-cats button.active {
  opacity: 1;
  font-weight: 600;
  border-color: var(--alc-gold);
  background: color-mix(in srgb, var(--alc-gold) 16%, transparent);
}

.omni-alchemy .alc-creator {
  display: grid;
  gap: 7px;
  padding: 10px;
  margin-bottom: 10px;
  border-radius: 11px;
  background: var(--alc-surface);
  border: 1px dashed color-mix(in srgb, var(--alc-gold) 55%, transparent);
}
.omni-alchemy .alc-creator-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 6px;
}
.omni-alchemy .alc-creator-head small { font-size: 10.5px; opacity: 0.7; }
.omni-alchemy .alc-creator-row {
  display: grid;
  grid-template-columns: 1fr 84px;
  gap: 6px;
}
.omni-alchemy .alc-var-chips {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 5px;
  font-size: 11px;
}
.omni-alchemy .alc-var-chips code {
  padding: 1px 6px;
  border-radius: 5px;
  background: color-mix(in srgb, var(--alc-violet) 16%, transparent);
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
}

.omni-alchemy .alc-recipe-list {
  display: grid;
  gap: 5px;
  max-height: 224px;
  overflow-y: auto;
  padding-right: 2px;
  margin-bottom: 10px;
}
.omni-alchemy .alc-recipe-item {
  display: flex;
  align-items: stretch;
  border-radius: 10px;
  border: 1px solid var(--alc-border);
  background: var(--alc-surface);
  transition: border-color 140ms ease, background 140ms ease;
}
.omni-alchemy .alc-recipe-item:hover { background: var(--alc-surface-hover); }
.omni-alchemy .alc-recipe-item.active {
  border-color: color-mix(in srgb, var(--alc-gold) 65%, transparent);
  background: color-mix(in srgb, var(--alc-gold) 10%, transparent);
}
.omni-alchemy .alc-recipe-select {
  flex: 1;
  min-width: 0;
  border: 0;
  background: transparent;
  text-align: left;
  padding: 7px 9px;
}
.omni-alchemy .alc-recipe-title-row {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}
.omni-alchemy .alc-recipe-select strong { font-size: 12px; font-weight: 600; }
.omni-alchemy .alc-recipe-select small {
  display: block;
  margin-top: 2px;
  font-size: 11px;
  opacity: 0.72;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.omni-alchemy .alc-cat-tag {
  font-size: 10px;
  font-weight: 600;
  padding: 1px 6px;
  border-radius: 999px;
  background: color-mix(in srgb, var(--alc-violet) 16%, transparent);
}
.omni-alchemy .alc-var-count {
  font-size: 10px;
  opacity: 0.68;
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
}
.omni-alchemy .alc-recipe-actions {
  display: flex;
  align-items: center;
  padding-right: 4px;
}
.omni-alchemy .alc-star-btn,
.omni-alchemy .alc-del-btn {
  border: 0;
  background: transparent;
  width: 26px;
  height: 26px;
  border-radius: 7px;
  display: grid;
  place-items: center;
  opacity: 0.7;
}
.omni-alchemy .alc-star-btn.starred { color: var(--alc-gold); opacity: 1; }
.omni-alchemy .alc-del-btn:hover { color: #ef4444; opacity: 1; }

.omni-alchemy .alc-workbench,
.omni-alchemy .alc-crucible {
  border-radius: 12px;
  padding: 10px;
  border: 1px solid var(--alc-border);
  background: var(--alc-surface);
  display: grid;
  gap: 8px;
}
.omni-alchemy .alc-workbench-head,
.omni-alchemy .alc-crucible-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
}
.omni-alchemy .alc-workbench-head > div {
  display: flex;
  align-items: center;
  gap: 6px;
}
.omni-alchemy .alc-mini-metric {
  font-size: 11px;
  opacity: 0.75;
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-variant-numeric: tabular-nums;
}

.omni-alchemy .alc-vars-grid {
  display: grid;
  gap: 6px;
}
.omni-alchemy .alc-var-field {
  display: grid;
  gap: 3px;
}
.omni-alchemy .alc-var-label {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 11px;
}
.omni-alchemy .alc-var-label code {
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-weight: 600;
}
.omni-alchemy .alc-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: color-mix(in srgb, currentColor 25%, transparent);
}
.omni-alchemy .alc-dot.filled {
  background: var(--alc-emerald);
  box-shadow: 0 0 8px rgba(16, 185, 129, 0.55);
}

.omni-alchemy .alc-preview {
  margin: 0;
  padding: 9px 10px;
  border-radius: 9px;
  max-height: 180px;
  overflow: auto;
  white-space: pre-wrap;
  word-break: break-word;
  font: 11.5px/1.5 ui-monospace, SFMono-Regular, Menlo, monospace;
  background: color-mix(in srgb, currentColor 5%, transparent);
  border: 1px solid var(--alc-border);
}

.omni-alchemy .alc-btn-row {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.omni-alchemy .alc-btn-primary {
  flex: 1 1 140px;
  border: 0;
  border-radius: 9px;
  padding: 7px 11px;
  font-weight: 650;
  font-size: 12px;
  color: #1c1306;
  background: linear-gradient(135deg, #fbbf24 0%, #f59e0b 100%);
  box-shadow: 0 4px 14px -6px rgba(245, 158, 11, 0.75);
}
.omni-alchemy .alc-btn-primary:hover:not(:disabled) { filter: brightness(1.06); }
.omni-alchemy .alc-btn-primary:disabled { opacity: 0.45; cursor: not-allowed; }
.omni-alchemy .alc-btn-ghost {
  border: 1px solid var(--alc-border);
  background: transparent;
  border-radius: 9px;
  padding: 6px 10px;
  font-size: 11.5px;
}
.omni-alchemy .alc-btn-ghost:hover:not(:disabled) { background: var(--alc-surface-hover); }
.omni-alchemy .alc-btn-ghost:disabled { opacity: 0.4; cursor: not-allowed; }

.omni-alchemy .alc-goal-box {
  display: grid;
  gap: 6px;
  margin-bottom: 8px;
}
.omni-alchemy .alc-goal-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 12px;
  font-weight: 600;
}
.omni-alchemy .alc-link-btn {
  border: 0;
  background: transparent;
  padding: 0;
  font-size: 11px;
  color: var(--alc-gold-deep);
  text-decoration: underline;
}

.omni-alchemy .alc-presets {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 5px;
  margin-bottom: 8px;
}
.omni-alchemy .alc-presets button {
  border: 1px solid var(--alc-border);
  background: var(--alc-surface);
  border-radius: 8px;
  padding: 5px 6px;
  font-size: 11px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.omni-alchemy .alc-presets button:hover {
  border-color: var(--alc-gold);
  background: color-mix(in srgb, var(--alc-gold) 12%, transparent);
}

.omni-alchemy .alc-essence-shelf {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-bottom: 10px;
}
.omni-alchemy .alc-essence-pill {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  border-radius: 999px;
  padding: 4px 10px;
  font-size: 11.5px;
  border: 1px solid var(--alc-border);
  background: var(--alc-surface);
  transition: transform 130ms ease, border-color 130ms ease, box-shadow 130ms ease;
}
.omni-alchemy .alc-essence-pill:hover {
  border-color: var(--essence-color, var(--alc-gold));
}
.omni-alchemy .alc-essence-pill.active {
  font-weight: 600;
  border-color: var(--essence-color, var(--alc-gold));
  background: color-mix(in srgb, var(--essence-color, var(--alc-gold)) 18%, transparent);
  box-shadow: 0 0 12px -4px var(--essence-color, var(--alc-gold));
}
@media (prefers-reduced-motion: no-preference) {
  .omni-alchemy .alc-essence-pill.active { transform: translateY(-1px); }
}

.omni-alchemy .alc-crucible-metrics {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 11px;
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
}
.omni-alchemy .alc-crucible-pills {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
  min-height: 28px;
  padding: 6px;
  border-radius: 9px;
  border: 1px dashed color-mix(in srgb, var(--alc-violet) 45%, transparent);
  background: color-mix(in srgb, var(--alc-violet) 7%, transparent);
}
.omni-alchemy .alc-in-pot {
  border: 1px solid color-mix(in srgb, var(--essence-color, var(--alc-gold)) 65%, transparent);
  background: color-mix(in srgb, var(--essence-color, var(--alc-gold)) 18%, transparent);
  border-radius: 999px;
  padding: 2px 8px;
  font-size: 11px;
  font-weight: 550;
}
.omni-alchemy .alc-pot-empty {
  font-size: 11px;
  opacity: 0.68;
  align-self: center;
}
.omni-alchemy .alc-empty {
  text-align: center;
  font-size: 12px;
  opacity: 0.72;
  margin: 14px 8px;
}

@container (max-width: 270px) {
  .omni-alchemy .alc-presets { grid-template-columns: 1fr; }
  .omni-alchemy .alc-hero-top { flex-wrap: wrap; }
  .omni-alchemy .alc-creator-row { grid-template-columns: 1fr; }
}
`;

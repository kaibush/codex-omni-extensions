import {
  OmniKernel,
  OmniPluginManifestSchema,
  type OmniWorkbenchViewSpec
} from "@codex-omni/plugin-sdk";
import { readFileSync } from "node:fs";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import plugin, {
  ALCHEMICAL_ESSENCES,
  BUILTIN_RECIPES,
  composeInjection,
  enhanceDraft,
  estimatePromptMetrics,
  extractVariables,
  fuseEssences,
  RECIPE_CATEGORIES,
  renderTemplate
} from "./client";

const manifest = OmniPluginManifestSchema.parse(
  JSON.parse(readFileSync(new URL("../manifest.json", import.meta.url), "utf8"))
);

it("ships a valid Schema v3 manifest, 8 curated recipes across 6 categories, and 10 essences", () => {
  expect(manifest.id).toBe("official.prompt-alchemy");
  expect(manifest.kind).toBe("workbench");
  expect(manifest.inject).toEqual(["omni.conversation"]);
  expect(manifest.optionalInject).toEqual(["omni.window"]);
  expect(manifest.contributes.views).toMatchObject([
    { id: "prompt-alchemy", container: "workbench.right", title: "提示词炼金炉" }
  ]);
  expect(manifest.contributes.commands).toMatchObject([
    {
      command: "prompt-alchemy.open",
      title: "打开提示词炼金炉",
      slash: "/alchemy",
      keybinding: "Mod+Shift+P"
    }
  ]);
  expect(manifest.contributes.configuration.map((f) => f.key)).toEqual([
    "injectMode",
    "showTokenMeter"
  ]);
  expect(manifest.marketplace?.tags.length).toBeLessThanOrEqual(10);
  for (const tag of manifest.marketplace?.tags ?? []) {
    expect(tag.length).toBeLessThanOrEqual(24);
  }

  expect(BUILTIN_RECIPES).toHaveLength(8);
  const coveredCategories = new Set(BUILTIN_RECIPES.map((r) => r.category));
  for (const category of RECIPE_CATEGORIES) {
    expect(coveredCategories.has(category)).toBe(true);
  }
  for (const recipe of BUILTIN_RECIPES) {
    const vars = extractVariables(recipe.template);
    expect(vars.length).toBeGreaterThan(0);
    for (const v of vars) {
      expect(recipe.placeholders?.[v]).toBeTruthy();
    }
  }
  expect(ALCHEMICAL_ESSENCES).toHaveLength(10);
});

it("extracts variables in first-appearance order and renders templates safely", () => {
  const tpl = "评审 {{ target }}，满足 {{constraints}}，复核 {{target}} 与 {{目标模块}}，忽略 {{  }}。";
  expect(extractVariables(tpl)).toEqual(["target", "constraints", "目标模块"]);
  expect(extractVariables("")).toEqual([]);

  const rendered = renderTemplate(tpl, {
    target: "  OmniKernel $100 $& ",
    目标模块: "plugins/prompt-alchemy"
  });
  expect(rendered).toContain("OmniKernel $100 $&");
  expect(rendered).toContain("{{constraints}}");
  expect(rendered).toContain("plugins/prompt-alchemy");

  const stripped = renderTemplate(
    "A={{a}} B={{b}}",
    { a: "ok" },
    { keepUnfilled: false }
  );
  expect(stripped).toBe("A=ok B=");
});

it("fuses alchemical essences into structured Markdown and deduplicates unknown/repeated entries", () => {
  expect(fuseEssences("   ", [])).toBe("");

  const fused = fuseEssences(
    "定位工作台右侧栏渲染卡顿并给出最小修复",
    ["deep-reasoning", "cite-lines", "deep-reasoning", "non-existent", "verify-commands"],
    { context: "src/workbench/RightPane.tsx" }
  );

  expect(fused).toContain("## 🎯 核心目标");
  expect(fused).toContain("定位工作台右侧栏渲染卡顿并给出最小修复");
  expect(fused).toContain("## 📎 补充上下文");
  expect(fused).toContain("src/workbench/RightPane.tsx");
  expect(fused).toContain("## ⚗️ 炼金约束（3 项）");
  expect(fused).toContain("🧠 深度推理");
  expect(fused).toContain("🔍 引用具体文件行号");
  expect(fused).toContain("🧪 附验证命令");
});

it("estimates bilingual token counts, structure score, unfilled variable penalties, and draft enhancement", () => {
  const empty = estimatePromptMetrics("   ");
  expect(empty.estimatedTokens).toBe(0);
  expect(empty.score).toBe(0);
  expect(empty.grade).toBe("空草稿");

  const brief = estimatePromptMetrics("帮我看看这个 bug");
  expect(brief.cjkChars).toBe(6);
  expect(brief.latinWords).toBe(1);
  expect(brief.estimatedTokens).toBeGreaterThan(0);
  expect(brief.score).toBeLessThan(40);

  const enhanced = enhanceDraft("帮我看看这个 bug");
  const enhancedMetrics = estimatePromptMetrics(enhanced);
  expect(enhancedMetrics.score).toBeGreaterThan(brief.score + 30);

  const recipe = BUILTIN_RECIPES[0]!;
  const unfilledMetrics = estimatePromptMetrics(recipe.template);
  expect(unfilledMetrics.unfilledVariables).toEqual(["target", "constraints"]);

  const filled = renderTemplate(recipe.template, {
    target: "src/kernel.ts 依赖图调度器",
    constraints: "零外部依赖、严格 TypeScript"
  });
  const filledMetrics = estimatePromptMetrics(filled);
  expect(filledMetrics.unfilledVariables).toEqual([]);
  expect(filledMetrics.score).toBeGreaterThanOrEqual(85);
  expect(filledMetrics.grade).toBe("炼金大师");
  expect(filledMetrics.score).toBeGreaterThan(unfilledMetrics.score);
});

it("composes composer draft injections in append and replace modes cleanly", () => {
  expect(composeInjection("", "新提示词", "append")).toBe("新提示词");
  expect(composeInjection("已有草稿   ", "  新提示词  ", "append")).toBe("已有草稿\n\n新提示词");
  expect(composeInjection("已有草稿", "新提示词", "replace")).toBe("新提示词");
  expect(composeInjection("已有草稿", "   ", "append")).toBe("已有草稿");
  expect(composeInjection("已有草稿", "   ", "replace")).toBe("");
});

it("integrates with OmniKernel, renders SSR view, updates live draft telemetry, runs /alchemy, and disposes cleanly", async () => {
  const kernel = new OmniKernel({ enforcePermissions: true });
  const listeners: Array<() => void> = [];
  let draft = "初步排查 src/client.tsx 中的状态同步";
  const openView = vi.fn();
  const notify = vi.fn();

  kernel.provideCoreService("omni.conversation", {
    getPhase: () => "idle",
    getEvents: () => [],
    getComposerDraft: () => draft,
    setComposerDraft: (text: string) => {
      draft = text;
      for (const fn of [...listeners]) fn();
    },
    sendPrompt: async () => {},
    abortRun: async () => {},
    resolveApproval: async () => {},
    subscribe: (listener: () => void) => {
      listeners.push(listener);
      return () => {
        const idx = listeners.indexOf(listener);
        if (idx >= 0) listeners.splice(idx, 1);
      };
    }
  });

  kernel.provideCoreService("omni.window", {
    notify,
    confirm: async () => true,
    input: async () => null,
    openView
  });

  kernel.registerPlugin({ manifest, loader: () => plugin });
  await kernel.start();

  // View slot and conversation subscription registered
  const views = kernel.regions.getSlotItems<OmniWorkbenchViewSpec>("views:workbench.right");
  expect(views).toHaveLength(1);
  expect(views[0]!.item.id).toBe("prompt-alchemy");
  expect(listeners).toHaveLength(1);

  // SSR rendering works cleanly in Node without window/localStorage
  const View = views[0]!.item.component;
  const initialHtml = renderToStaticMarkup(<View projectId="p1" sessionId="s1" />);
  expect(initialHtml).toContain("提示词炼金炉");
  expect(initialHtml).toContain("第一性原理架构评审");
  expect(initialHtml).toContain("润色加料");
  expect(initialHtml).toContain(`~${estimatePromptMetrics(draft).estimatedTokens}`);

  // Live composer draft update propagates through conversation subscription
  draft = "这是一个非常完整的目标：优化 `plugins/prompt-alchemy/src/client.tsx` 的渲染，要求最小改动并附验证命令。";
  for (const fn of [...listeners]) fn();
  const updatedHtml = renderToStaticMarkup(<View projectId="p1" sessionId="s1" />);
  expect(updatedHtml).toContain(`~${estimatePromptMetrics(draft).estimatedTokens}`);

  // Configuration update: hide token meter
  kernel.updatePluginSettings(manifest.id, { showTokenMeter: false });
  const hiddenMeterHtml = renderToStaticMarkup(<View projectId="p1" sessionId="s1" />);
  expect(hiddenMeterHtml).not.toContain("润色加料");

  // Command with no args opens the right workbench view without altering draft
  const beforeCmdDraft = draft;
  const openRes = await kernel.executeCommand<{ opened: boolean; injected: boolean }>(
    "prompt-alchemy.open"
  );
  expect(openRes).toEqual({ opened: true, injected: false });
  expect(openView).toHaveBeenCalledWith("prompt-alchemy");
  expect(draft).toBe(beforeCmdDraft);

  // Slash command with goal argument appends a fused starter prompt (default injectMode = append)
  const slashRes = await kernel.executeSlashCommand<{
    opened: boolean;
    injected: boolean;
    text: string;
  }>("/alchemy 排查内存泄漏");
  expect(slashRes.opened).toBe(true);
  expect(slashRes.injected).toBe(true);
  expect(draft).toContain(beforeCmdDraft);
  expect(draft).toContain("排查内存泄漏");
  expect(draft).toContain("🧠 深度推理");
  expect(notify).toHaveBeenCalled();

  // Switch injectMode to replace and inject a recipe by ID via /alchemy
  kernel.updatePluginSettings(manifest.id, { injectMode: "replace" });
  await kernel.executeSlashCommand("/alchemy arch-first-principles");
  expect(draft).toContain("第一性原理评审");
  expect(draft).not.toContain(beforeCmdDraft);

  // Disable plugin -> releases subscriptions, views, and commands cleanly
  await kernel.setPluginEnabled(manifest.id, false);
  expect(listeners).toHaveLength(0);
  expect(kernel.regions.getSlotItems("views:workbench.right")).toHaveLength(0);
  expect(kernel.listCommands().some((c) => c.id === "prompt-alchemy.open")).toBe(false);

  // Re-enable -> works cleanly again, then full dispose
  await kernel.setPluginEnabled(manifest.id, true);
  expect(listeners).toHaveLength(1);
  expect(kernel.regions.getSlotItems("views:workbench.right")).toHaveLength(1);

  await kernel.dispose();
  expect(listeners).toHaveLength(0);
  expect(kernel.regions.getSlotItems("views:workbench.right")).toHaveLength(0);
});

it("degrades gracefully when optional omni.window is omitted or workspace:read is not granted", async () => {
  const kernel = new OmniKernel({ enforcePermissions: true });
  let written = "";
  const subscribe = vi.fn(() => () => {});

  kernel.provideCoreService("omni.conversation", {
    getPhase: () => "idle",
    getEvents: () => [],
    getComposerDraft: () => written,
    setComposerDraft: (text: string) => {
      written = text;
    },
    sendPrompt: async () => {},
    abortRun: async () => {},
    resolveApproval: async () => {},
    subscribe
  });

  kernel.registerPlugin({
    manifest,
    loader: () => plugin,
    grantedPermissions: ["ui:workbench", "conversation:control"]
  });
  await kernel.start();

  // Did not call workspace:read-gated subscribe, yet still mounted and injects via /alchemy
  expect(subscribe).not.toHaveBeenCalled();
  const views = kernel.regions.getSlotItems<OmniWorkbenchViewSpec>("views:workbench.right");
  expect(views).toHaveLength(1);
  const View = views[0]!.item.component;
  expect(renderToStaticMarkup(<View projectId={null} sessionId={null} />)).toContain("提示词炼金炉");

  const res = await kernel.executeSlashCommand<{ opened: boolean; injected: boolean }>(
    "/alchemy 整理发布清单"
  );
  expect(res.opened).toBe(false);
  expect(res.injected).toBe(true);
  expect(written).toContain("整理发布清单");

  await kernel.dispose();
});

it("loads custom recipes safely from localStorage and ignores malformed storage payloads", async () => {
  const kernel = new OmniKernel({ enforcePermissions: true });
  let draft = "";
  kernel.provideCoreService("omni.conversation", {
    getPhase: () => "idle",
    getEvents: () => [],
    getComposerDraft: () => draft,
    setComposerDraft: (text: string) => {
      draft = text;
    },
    sendPrompt: async () => {},
    abortRun: async () => {},
    resolveApproval: async () => {},
    subscribe: () => () => {}
  });

  // 1. Valid custom recipe persisted in localStorage
  vi.stubGlobal("window", {
    localStorage: {
      getItem: () =>
        JSON.stringify({
          customRecipes: [
            {
              id: "custom-sql",
              title: "慢查询诊断",
              category: "排错",
              summary: "分析 SQL 执行计划",
              template: "请分析 {{sql}} 的执行计划与索引瓶颈。"
            }
          ],
          favorites: ["custom-sql"]
        }),
      setItem: () => {}
    }
  });

  try {
    kernel.registerPlugin({ manifest, loader: () => plugin });
    await kernel.start();

    const View = kernel.regions.getSlotItems<OmniWorkbenchViewSpec>("views:workbench.right")[0]!.item.component;
    const html = renderToStaticMarkup(<View projectId="p1" sessionId="s1" />);
    expect(html).toContain("慢查询诊断");

    await kernel.executeSlashCommand("/alchemy 慢查询诊断");
    expect(draft).toContain("请分析 {{sql}} 的执行计划与索引瓶颈。");

    // 2. Malformed JSON in localStorage never crashes rendering
    vi.stubGlobal("window", {
      localStorage: {
        getItem: () => "{broken json",
        setItem: () => {}
      }
    });
    expect(renderToStaticMarkup(<View projectId="p1" sessionId="s1" />)).toContain("第一性原理架构评审");
  } finally {
    await kernel.dispose();
    vi.unstubAllGlobals();
  }
});

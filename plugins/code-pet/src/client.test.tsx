import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  OmniKernel,
  OmniPluginManifestSchema,
  type OmniHostRuntimeTelemetry,
  type OmniSessionSummary,
  type OmniStatusbarItemSpec,
  type OmniWorkbenchViewSpec
} from "@codex-omni/plugin-sdk";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import plugin, {
  applyPetAction,
  applySessionTransition,
  applySnackEffect,
  applyStarCatchScore,
  CELEBRATION_DURATION_MS,
  computePetLevel,
  createInitialPetState,
  evaluateSessionTransition,
  getPetSpecies,
  HAPPY_DURATION_MS,
  isPetSpeciesId,
  levelXpRequired,
  normalizePetSettings,
  PET_SPECIES_LIST,
  resolvePetMood,
  WELLNESS_TIPS
} from "./client";

const manifestPath = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../manifest.json");
const realManifest = OmniPluginManifestSchema.parse(JSON.parse(readFileSync(manifestPath, "utf8")));

function makeSession(id: string, isRunning: boolean, overrides: Partial<OmniSessionSummary> = {}): OmniSessionSummary {
  return {
    id,
    projectId: "proj-1",
    title: `任务 ${id}`,
    client: "codex",
    archived: false,
    unread: false,
    isRunning,
    updatedAt: "2026-12-29T06:00:00Z",
    ...overrides
  };
}

describe("code-pet pure helpers", () => {
  it("registers all 4 bespoke species and normalizes settings safely", () => {
    expect(PET_SPECIES_LIST.map((s) => s.id)).toEqual([
      "aurora-fox",
      "pixel-cat",
      "orb-bot",
      "jade-dragon"
    ]);
    expect(isPetSpeciesId("jade-dragon")).toBe(true);
    expect(isPetSpeciesId("unknown")).toBe(false);
    expect(getPetSpecies("pixel-cat").name).toBe("像素猫");
    expect(getPetSpecies("nope").id).toBe("aurora-fox");

    expect(normalizePetSettings(undefined)).toEqual({
      species: "aurora-fox",
      petName: "小光",
      wellnessTips: true
    });
    expect(normalizePetSettings({ species: "orb-bot", petName: "  阿磁  ", wellnessTips: false })).toEqual({
      species: "orb-bot",
      petName: "阿磁",
      wellnessTips: false
    });
  });

  it("computes XP leveling curve and rank progression accurately", () => {
    expect(levelXpRequired(1)).toBe(60);
    expect(levelXpRequired(2)).toBe(100);
    expect(levelXpRequired(3)).toBe(140);

    const lv1 = computePetLevel(0);
    expect(lv1.level).toBe(1);
    expect(lv1.rankTitle).toBe("实习学徒");
    expect(lv1.progressPercent).toBe(0);

    // Lv.1 (60) + Lv.2 (100) = 160 -> Lv.3 架构助手
    const lv3 = computePetLevel(160);
    expect(lv3.level).toBe(3);
    expect(lv3.currentLevelXp).toBe(0);
    expect(lv3.nextLevelXp).toBe(140);
    expect(lv3.rankTitle).toBe("架构助手");

    // Lv.1..5 total = 60 + 100 + 140 + 180 + 220 = 700 -> Lv.6 光影策展人
    const lv6 = computePetLevel(700);
    expect(lv6.level).toBe(6);
    expect(lv6.rankTitle).toBe("光影策展人");

    // Lv.1..9 total = 60+100+140+180+220+260+300+340+380 = 1980 -> Lv.10 终极架构师
    const lv10 = computePetLevel(1980);
    expect(lv10.level).toBe(10);
    expect(lv10.rankTitle).toBe("终极架构师");

    expect(computePetLevel(-50).level).toBe(1);
    expect(computePetLevel(Number.NaN).totalXp).toBe(0);
  });

  it("applies snack effects, cooldown gating, pet combos, and star-catch records", () => {
    const start = { ...createInitialPetState(), energy: 40, happiness: 50, xp: 45 };
    const t0 = 10_000;

    // Espresso boosts energy and triggers happy mood
    const esp = applySnackEffect(start, "espresso", t0);
    expect(esp.ok).toBe(true);
    expect(esp.nextState.energy).toBe(72);
    expect(esp.nextState.xp).toBe(57);
    expect(esp.leveledUp).toBe(false);

    // Cooldown rejects immediate repeat
    const espBlocked = applySnackEffect(esp.nextState, "espresso", t0 + 2000);
    expect(espBlocked.ok).toBe(false);
    expect(espBlocked.remainingMs).toBe(6000);

    // Strawberry (+35 XP) crosses Lv.1 -> Lv.2 threshold (60 XP)
    const berry = applySnackEffect(esp.nextState, "strawberry", t0 + 1000);
    expect(berry.ok).toBe(true);
    expect(berry.leveledUp).toBe(true);
    expect(berry.prevLevel).toBe(1);
    expect(berry.nextLevel).toBe(2);

    // Ramen boosts happiness strongly and clamps to 100
    const ramen = applySnackEffect({ ...berry.nextState, happiness: 90 }, "ramen", t0 + 2000);
    expect(ramen.ok).toBe(true);
    expect(ramen.nextState.happiness).toBe(100);

    // Pet combo builds within combo window
    const p1 = applyPetAction(createInitialPetState(), t0);
    const p2 = applyPetAction(p1.nextState, t0 + 1000);
    const p3 = applyPetAction(p2.nextState, t0 + 2000);
    expect(p1.combo).toBe(1);
    expect(p2.combo).toBe(2);
    expect(p3.combo).toBe(3);
    expect(p3.xpGained).toBeGreaterThan(p1.xpGained);

    // Star Catch mini-game tracks high score & grants XP
    const game1 = applyStarCatchScore(createInitialPetState(), 14, t0);
    expect(game1.isNewRecord).toBe(true);
    expect(game1.nextState.starHighScore).toBe(14);
    expect(game1.xpGained).toBe(42);
    const game2 = applyStarCatchScore(game1.nextState, 9, t0 + 5000);
    expect(game2.isNewRecord).toBe(false);
    expect(game2.nextState.starHighScore).toBe(14);
  });

  it("transitions moods across coding, celebrating, happy, and sleepy", () => {
    const t0 = 50_000;
    const base = createInitialPetState();

    // Start with one running session
    const s1 = evaluateSessionTransition([makeSession("a", true), makeSession("b", false)]);
    expect(s1.runningCount).toBe(1);
    expect(s1.finishedCount).toBe(0);
    expect(resolvePetMood({ runningCount: s1.runningCount, celebratingUntil: 0, happyUntil: 0, now: t0 })).toBe("coding");

    // Session "a" finishes -> celebrating!
    const s2 = evaluateSessionTransition([makeSession("a", false), makeSession("b", false)], s1.runningIds);
    expect(s2.runningCount).toBe(0);
    expect(s2.finishedIds).toEqual(["a"]);
    expect(s2.finishedTitles).toEqual(["任务 a"]);

    const celebrated = applySessionTransition(base, s2, t0, s1.runningCount);
    expect(celebrated.celebrated).toBe(true);
    expect(celebrated.nextState.sessionsCheered).toBe(1);
    expect(celebrated.xpGained).toBe(20);
    expect(
      resolvePetMood({
        runningCount: s2.runningCount,
        celebratingUntil: celebrated.nextState.celebratingUntil,
        happyUntil: celebrated.nextState.happyUntil,
        now: t0 + 500
      })
    ).toBe("celebrating");

    // After celebration expires and idle -> sleepy
    expect(
      resolvePetMood({
        runningCount: 0,
        celebratingUntil: celebrated.nextState.celebratingUntil,
        happyUntil: 0,
        now: t0 + CELEBRATION_DURATION_MS + 10
      })
    ).toBe("sleepy");

    // Petting enters happy until expiry
    const petted = applyPetAction(celebrated.nextState, t0 + CELEBRATION_DURATION_MS + 100);
    expect(
      resolvePetMood({
        runningCount: 0,
        celebratingUntil: petted.nextState.celebratingUntil,
        happyUntil: petted.nextState.happyUntil,
        now: t0 + CELEBRATION_DURATION_MS + 200
      })
    ).toBe("happy");
    expect(
      resolvePetMood({
        runningCount: 0,
        celebratingUntil: petted.nextState.celebratingUntil,
        happyUntil: petted.nextState.happyUntil,
        now: t0 + CELEBRATION_DURATION_MS + 100 + HAPPY_DURATION_MS + 10
      })
    ).toBe("sleepy");

    // Archived sessions do not count as running
    const archivedOnly = evaluateSessionTransition([makeSession("z", true, { archived: true })]);
    expect(archivedOnly.runningCount).toBe(0);
    expect(archivedOnly.activeSessionsCount).toBe(0);
  });
});

describe("code-pet OmniKernel integration", () => {
  it("drives live mood transitions, /pet command, SSR rendering, settings updates, and full cleanup", async () => {
    vi.useFakeTimers();
    try {
      const kernel = new OmniKernel();
      const projectListeners: (() => void)[] = [];
      const sessionListeners: (() => void)[] = [];
      const runtimeListeners: ((snap: OmniHostRuntimeTelemetry) => void)[] = [];

      const subscribeProjects = (fn: () => void) => {
        projectListeners.push(fn);
        return () => {
          const i = projectListeners.indexOf(fn);
          if (i >= 0) projectListeners.splice(i, 1);
        };
      };
      const subscribeSessions = (fn: () => void) => {
        sessionListeners.push(fn);
        return () => {
          const i = sessionListeners.indexOf(fn);
          if (i >= 0) sessionListeners.splice(i, 1);
        };
      };
      const subscribeRuntime = (fn: (snap: OmniHostRuntimeTelemetry) => void) => {
        runtimeListeners.push(fn);
        return () => {
          const i = runtimeListeners.indexOf(fn);
          if (i >= 0) runtimeListeners.splice(i, 1);
        };
      };

      let running = true;
      let runtimeSnap: OmniHostRuntimeTelemetry = {
        version: "0.1.25",
        cpuPercent: 64,
        memoryPercent: 52,
        diskPercent: 40,
        wsConnected: true
      };

      kernel.provideCoreService("omni.projects", {
        subscribe: subscribeProjects,
        list: () => [{ id: "proj-1", name: "Omni", path: "/omni", updatedAt: "2026-12-29" }]
      });
      kernel.provideCoreService("omni.sessions", {
        subscribe: subscribeSessions,
        listByProject: () => [makeSession("run-1", running, { title: "重构插件内核" })]
      });
      kernel.provideCoreService("omni.runtime", {
        getSnapshot: () => runtimeSnap,
        subscribe: subscribeRuntime
      });

      const openView = vi.fn();
      kernel.provideCoreService("omni.window", { openView });
      kernel.registerPlugin({ manifest: realManifest, loader: () => plugin });
      await kernel.start();

      // Verify slots, views, subscriptions, and command registration
      expect(projectListeners).toHaveLength(1);
      expect(sessionListeners).toHaveLength(1);
      expect(runtimeListeners).toHaveLength(1);
      expect(kernel.regions.getSlotItems("views:workbench.right")).toHaveLength(1);
      expect(kernel.regions.getSlotItems("statusbar:right")).toHaveLength(1);
      expect(kernel.listCommands().map((c) => c.id)).toContain("code-pet.pet");
      expect(kernel.regions.getSlotItems<{ command: string }>("menu:header/more")[0]!.item.command).toBe("code-pet.open");
      await kernel.executeCommand("code-pet.open");
      expect(openView).toHaveBeenCalledWith("code-pet");

      const Status = kernel.regions.getSlotItems<OmniStatusbarItemSpec>("statusbar:right")[0]!.item.component;
      const Habitat = kernel.regions.getSlotItems<OmniWorkbenchViewSpec>("views:workbench.right")[0]!.item.component;

      // 1. Coding state (session running)
      const statusCoding = renderToStaticMarkup(<Status isDark={true} />);
      const habitatCoding = renderToStaticMarkup(<Habitat projectId="proj-1" sessionId="run-1" />);
      expect(statusCoding).toContain("Lv.1 极光狐 · 编写中");
      expect(habitatCoding).toContain("1 个 AI 任务运行中");
      expect(habitatCoding).toContain("CPU 64%");
      expect(habitatCoding).toContain("浓缩咖啡");
      expect(habitatCoding).toContain("深夜拉面");
      expect(habitatCoding).toContain("灵感草莓");

      // 2. Running -> Finished triggers Celebrating mood
      running = false;
      sessionListeners.forEach((fn) => fn());
      const statusCelebrating = renderToStaticMarkup(<Status isDark={false} />);
      const habitatCelebrating = renderToStaticMarkup(<Habitat projectId="proj-1" sessionId="run-1" />);
      expect(statusCelebrating).toContain("欢呼中");
      expect(habitatCelebrating).toContain("任务完成");
      expect(habitatCelebrating).toContain("重构插件内核");

      // 3. After celebration timer expires while idle -> Sleepy + Wellness tip
      vi.advanceTimersByTime(CELEBRATION_DURATION_MS + 100);
      const statusSleepy = renderToStaticMarkup(<Status isDark={false} />);
      const habitatSleepy = renderToStaticMarkup(<Habitat projectId="proj-1" sessionId="run-1" />);
      expect(statusSleepy).toContain("小憩中");
      expect(WELLNESS_TIPS.some((tip) => habitatSleepy.includes(tip))).toBe(true);

      // 4. Execute `/pet` slash command -> Happy mood + heart burst
      const petResult = await kernel.executeSlashCommand<{ mood: string; pets: number; combo: number }>("/pet");
      expect(petResult.mood).toBe("happy");
      expect(petResult.pets).toBe(1);
      expect(petResult.combo).toBe(1);
      const statusHappy = renderToStaticMarkup(<Status isDark={true} />);
      expect(statusHappy).toContain("很开心");
      expect(statusHappy).toContain("♥");

      // 5. Settings change updates species & petName reactively across all 4 species
      for (const sp of PET_SPECIES_LIST) {
        kernel.updatePluginSettings(realManifest.id, {
          species: sp.id,
          petName: `伙伴-${sp.name}`,
          wellnessTips: true
        });
        const sbHtml = renderToStaticMarkup(<Status isDark={true} />);
        const hbHtml = renderToStaticMarkup(<Habitat projectId="proj-1" sessionId="run-1" />);
        expect(sbHtml).toContain(sp.name);
        expect(hbHtml).toContain(`伙伴-${sp.name}`);
        expect(hbHtml).toContain(`data-species="${sp.id}"`);
      }

      // Statusbar visibility changes independently of the active plugin and its state.
      for (let cycle = 0; cycle < 3; cycle += 1) {
        kernel.updatePluginSettings(realManifest.id, { showStatusbar: false });
        expect(kernel.regions.getSlotItems("statusbar:right")).toHaveLength(0);
        expect(kernel.regions.getSlotItems("views:workbench.right")).toHaveLength(1);
        await kernel.executeCommand("code-pet.open");
        const result = await kernel.executeSlashCommand<{ pets: number }>("/pet");
        expect(result.pets).toBe(cycle + 2);
        kernel.updatePluginSettings(realManifest.id, { showStatusbar: true });
        kernel.updatePluginSettings(realManifest.id, { wellnessTips: false });
        expect(kernel.regions.getSlotItems("statusbar:right")).toHaveLength(1);
      }

      // 6. Disable plugin -> full cleanup of subscriptions, slots, views, commands, and timers
      await kernel.setPluginEnabled(realManifest.id, false);
      expect(projectListeners).toHaveLength(0);
      expect(sessionListeners).toHaveLength(0);
      expect(runtimeListeners).toHaveLength(0);
      expect(kernel.regions.getSlotItems("statusbar:right")).toHaveLength(0);
      expect(kernel.regions.getSlotItems("views:workbench.right")).toHaveLength(0);
      expect(kernel.regions.getSlotItems("menu:header/more")).toHaveLength(0);
      expect(kernel.listCommands()).toHaveLength(0);
      expect(vi.getTimerCount()).toBe(0);
    } finally {
      vi.useRealTimers();
    }
  });

  it("activates gracefully when optional omni.runtime is absent", async () => {
    const kernel = new OmniKernel();
    const unsub = () => {};
    kernel.provideCoreService("omni.projects", { subscribe: () => unsub, list: () => [] });
    kernel.provideCoreService("omni.sessions", { subscribe: () => unsub, listByProject: () => [] });
    kernel.registerPlugin({ manifest: realManifest, loader: () => plugin });
    await kernel.start();

    const Habitat = kernel.regions.getSlotItems<OmniWorkbenchViewSpec>("views:workbench.right")[0]!.item.component;
    const html = renderToStaticMarkup(<Habitat projectId={null} sessionId={null} />);
    expect(html).toContain("小光");
    expect(html).not.toContain("CPU ");

    await kernel.setPluginEnabled(realManifest.id, false);
  });
});

import {
  OmniKernel,
  OmniPluginManifestSchema,
  type OmniStatusbarItemSpec,
  type OmniWorkbenchViewSpec
} from "@codex-omni/plugin-sdk";
import { readFileSync } from "node:fs";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import plugin, {
  computeRingProgress,
  createEmptyDailyRecord,
  createTimerState,
  DEFAULT_FOCUS_SETTINGS,
  formatClock,
  formatStatusbarPill,
  getBreathingPhase,
  normalizeDailyRecord,
  normalizeFocusSettings,
  recordCompletedFocus,
  resetTimerState,
  selectTimerMode,
  skipTimerMode,
  syncTimerToSettings,
  tickTimerState,
  toggleTimerState
} from "./client";

const manifest = OmniPluginManifestSchema.parse(
  JSON.parse(readFileSync(new URL("../manifest.json", import.meta.url), "utf8"))
);

function makeFakeAudioContext() {
  const closed = vi.fn(async () => {});
  const suspended = vi.fn(async () => {});
  const resumed = vi.fn(async () => {});
  const startedOscillators: number[] = [];

  class FakeAudioContext {
    state: "running" | "suspended" | "closed" = "running";
    sampleRate = 44100;
    currentTime = 1;
    destination = {};

    createBuffer(_channels: number, length: number) {
      const data = new Float32Array(length);
      return { getChannelData: () => data };
    }
    createBufferSource() {
      return {
        buffer: null,
        loop: false,
        connect: vi.fn(),
        disconnect: vi.fn(),
        start: vi.fn(),
        stop: vi.fn()
      };
    }
    createBiquadFilter() {
      return {
        type: "lowpass",
        frequency: { value: 0 },
        Q: { value: 0 },
        gain: { value: 0 },
        connect: vi.fn(),
        disconnect: vi.fn()
      };
    }
    createGain() {
      return {
        gain: {
          value: 0,
          setValueAtTime: vi.fn(),
          setTargetAtTime: vi.fn(),
          linearRampToValueAtTime: vi.fn(),
          exponentialRampToValueAtTime: vi.fn()
        },
        connect: vi.fn(),
        disconnect: vi.fn()
      };
    }
    createOscillator() {
      const osc = {
        type: "sine",
        frequency: {
          value: 0,
          setValueAtTime: vi.fn((hz: number) => {
            startedOscillators.push(hz);
          })
        },
        onended: null as null | (() => void),
        connect: vi.fn(),
        disconnect: vi.fn(),
        start: vi.fn(),
        stop: vi.fn()
      };
      return osc;
    }
    suspend = vi.fn(async () => {
      this.state = "suspended";
      await suspended();
    });
    resume = vi.fn(async () => {
      this.state = "running";
      await resumed();
    });
    close = vi.fn(async () => {
      this.state = "closed";
      await closed();
    });
  }

  return { FakeAudioContext, closed, suspended, resumed, startedOscillators };
}

describe("Focus Ritual — pure timer, breathing, formatting & streak helpers", () => {
  it("validates manifest schema, settings bounds, and marketplace tags", () => {
    expect(manifest.id).toBe("official.focus-ritual");
    expect(manifest.kind).toBe("workbench");
    expect(manifest.optionalInject).toContain("omni.sessions");
    expect(manifest.marketplace?.tags.length).toBeLessThanOrEqual(10);
    for (const tag of manifest.marketplace?.tags ?? []) {
      expect(tag.length).toBeLessThanOrEqual(24);
    }

    expect(
      normalizeFocusSettings({
        focusMinutes: 120,
        breakMinutes: 0,
        chimeEnabled: false,
        masterVolume: -50
      })
    ).toEqual({
      focusMinutes: 90,
      breakMinutes: 1,
      chimeEnabled: false,
      masterVolume: 0
    });

    expect(
      normalizeFocusSettings({
        focusMinutes: NaN,
        breakMinutes: "bad" as unknown as number,
        masterVolume: 999
      })
    ).toEqual({
      ...DEFAULT_FOCUS_SETTINGS,
      masterVolume: 100
    });
  });

  it("handles timer lifecycle transitions and focus credit attribution accurately", () => {
    const settings = { ...DEFAULT_FOCUS_SETTINGS, focusMinutes: 25, breakMinutes: 5 };
    const idle = createTimerState("deep", settings);
    expect(idle.totalSec).toBe(1500);
    expect(idle.remainingSec).toBe(1500);

    // Idle ticks do nothing
    expect(tickTimerState(idle, 5).next).toBe(idle);

    // Toggle starts, ticks down, pauses, resumes, completes
    const running = toggleTimerState(idle);
    expect(running.status).toBe("running");

    const ticked = tickTimerState(running, 120);
    expect(ticked.completed).toBe(false);
    expect(ticked.next.remainingSec).toBe(1380);
    expect(ticked.next.elapsedInSessionSec).toBe(120);

    const paused = toggleTimerState(ticked.next);
    expect(paused.status).toBe("paused");
    expect(tickTimerState(paused, 10).next).toBe(paused);

    // Settings update while paused preserves in-progress countdown
    expect(syncTimerToSettings(paused, { ...settings, focusMinutes: 50 }).totalSec).toBe(1500);

    // Complete focus cycle
    const finished = tickTimerState(toggleTimerState(paused), 1380);
    expect(finished.completed).toBe(true);
    expect(finished.completedFocusMinutes).toBe(25);
    expect(finished.next.status).toBe("completed");
    expect(finished.next.remainingSec).toBe(0);
    expect(finished.next.completedCyclesInRun).toBe(1);
    expect(finished.next.lastCompletedMode).toBe("deep");

    // Toggle from completed restarts cleanly
    const restarted = toggleTimerState(finished.next);
    expect(restarted.status).toBe("running");
    expect(restarted.remainingSec).toBe(1500);

    // Skip moves deep -> rest -> deep, and rest does NOT credit focus minutes
    const skippedToRest = skipTimerMode(restarted, settings);
    expect(skippedToRest.mode).toBe("rest");
    expect(skippedToRest.totalSec).toBe(300);
    const restDone = tickTimerState(toggleTimerState(skippedToRest), 300);
    expect(restDone.completed).toBe(true);
    expect(restDone.completedFocusMinutes).toBe(0);

    // Mode switching & reset
    const sprint = selectTimerMode(restDone.next, "sprint", settings);
    expect(sprint.totalSec).toBe(2700);
    const reset = resetTimerState(tickTimerState(toggleTimerState(sprint), 60).next, settings);
    expect(reset.status).toBe("idle");
    expect(reset.remainingSec).toBe(2700);
  });

  it("computes accurate 4-4-6 box-breathing phases and smooth orb scale", () => {
    const start = getBreathingPhase(0);
    expect(start.phase).toBe("inhale");
    expect(start.label).toBe("吸气");
    expect(start.phaseRemainingSec).toBe(4);
    expect(start.orbScale).toBeCloseTo(0.58, 2);
    expect(start.cycleIndex).toBe(1);

    const midInhale = getBreathingPhase(2);
    expect(midInhale.phase).toBe("inhale");
    expect(midInhale.orbScale).toBeGreaterThan(0.75);
    expect(midInhale.orbScale).toBeLessThan(0.9);

    const hold = getBreathingPhase(4);
    expect(hold.phase).toBe("hold");
    expect(hold.label).toBe("屏息");
    expect(hold.phaseRemainingSec).toBe(4);
    expect(hold.orbScale).toBe(1);

    const exhaleStart = getBreathingPhase(8);
    expect(exhaleStart.phase).toBe("exhale");
    expect(exhaleStart.label).toBe("缓呼");
    expect(exhaleStart.phaseRemainingSec).toBe(6);
    expect(exhaleStart.orbScale).toBe(1);

    const exhaleMid = getBreathingPhase(11);
    expect(exhaleMid.phase).toBe("exhale");
    expect(exhaleMid.orbScale).toBeCloseTo(0.79, 2);

    const cycle2 = getBreathingPhase(14);
    expect(cycle2.phase).toBe("inhale");
    expect(cycle2.cycleIndex).toBe(2);

    expect(getBreathingPhase(-10).phase).toBe("inhale");
    expect(getBreathingPhase(Number.NaN).phase).toBe("inhale");
  });

  it("formats clocks, ring progress, statusbar pills, and daily focus streaks", () => {
    expect(formatClock(1500)).toBe("25:00");
    expect(formatClock(1122)).toBe("18:42");
    expect(formatClock(5400)).toBe("90:00");
    expect(formatClock(-4)).toBe("00:00");
    expect(formatClock(Number.NaN)).toBe("00:00");

    expect(computeRingProgress(1500, 1500)).toBe(0);
    expect(computeRingProgress(1500, 750)).toBe(0.5);
    expect(computeRingProgress(1500, 0)).toBe(1);
    expect(computeRingProgress(0, 0)).toBe(0);

    const idleDeep = createTimerState("deep", DEFAULT_FOCUS_SETTINGS);
    expect(formatStatusbarPill(idleDeep, "架构评审").text).toBe("◎ 心流 25:00");
    expect(formatStatusbarPill(idleDeep, "架构评审").tooltip).toContain("目标：架构评审");

    const runningDeep = tickTimerState(toggleTimerState(idleDeep), 378).next;
    expect(formatStatusbarPill(runningDeep, "").text).toBe("▶ 18:42");

    const runningBreathe = tickTimerState(
      toggleTimerState(createTimerState("breathe", DEFAULT_FOCUS_SETTINGS)),
      45
    ).next;
    expect(formatStatusbarPill(runningBreathe, "").text).toBe("🌿 呼吸 02:15");

    // Streak progression & date rollover
    const day1 = recordCompletedFocus(createEmptyDailyRecord("2026-05-01"), 25, "2026-05-01");
    expect(day1).toEqual({
      dateKey: "2026-05-01",
      completedCount: 1,
      totalFocusMinutes: 25,
      streakDays: 1,
      lastActiveDate: "2026-05-01"
    });

    const day1Second = recordCompletedFocus(day1, 45, "2026-05-01");
    expect(day1Second.completedCount).toBe(2);
    expect(day1Second.totalFocusMinutes).toBe(70);
    expect(day1Second.streakDays).toBe(1);

    const day2Idle = normalizeDailyRecord(day1Second, "2026-05-02");
    expect(day2Idle.completedCount).toBe(0);
    expect(day2Idle.streakDays).toBe(1);

    const day2Done = recordCompletedFocus(day2Idle, 25, "2026-05-02");
    expect(day2Done.streakDays).toBe(2);

    const day5Reset = normalizeDailyRecord(day2Done, "2026-05-05");
    expect(day5Reset.streakDays).toBe(0);
    expect(day5Reset.lastActiveDate).toBeNull();
  });
});

describe("Focus Ritual — OmniKernel lifecycle, SSR rendering, commands, settings & cleanup", () => {
  it("renders statusbar & workbench views, responds to /focus, settings, chimes, sessions & cleans up completely", async () => {
    vi.useFakeTimers();
    const storage = new Map<string, string>();
    const fakeAudio = makeFakeAudioContext();
    vi.stubGlobal("window", {
      localStorage: {
        getItem: (k: string) => storage.get(k) ?? null,
        setItem: (k: string, v: string) => {
          storage.set(k, v);
        }
      },
      AudioContext: fakeAudio.FakeAudioContext
    });

    const kernel = new OmniKernel({ enforcePermissions: true });
    const openView = vi.fn();
    kernel.provideCoreService("omni.window", { openView });
    const sessionListeners: (() => void)[] = [];
    let runningCount = 2;
    kernel.provideCoreService("omni.sessions", {
      subscribe(fn: () => void) {
        sessionListeners.push(fn);
        return () => {
          const idx = sessionListeners.indexOf(fn);
          if (idx >= 0) sessionListeners.splice(idx, 1);
        };
      },
      getActive: () => ({
        id: "s-1",
        projectId: "p-1",
        title: "重构音频引擎",
        client: "codex",
        archived: false,
        isRunning: runningCount > 0,
        unread: false,
        updatedAt: "刚刚"
      }),
      listByProject: () =>
        Array.from({ length: runningCount }, (_, i) => ({
          id: `s-${i + 1}`,
          projectId: "p-1",
          title: i === 0 ? "重构音频引擎" : "后台测试任务",
          client: "codex",
          archived: false,
          isRunning: true,
          unread: false,
          updatedAt: "刚刚"
        }))
    });

    try {
      kernel.registerPlugin({ manifest, loader: () => plugin });
      await kernel.start();

      // Slots & commands registered
      const statusItems = kernel.regions.getSlotItems<OmniStatusbarItemSpec>("statusbar:right");
      const viewItems = kernel.regions.getSlotItems<OmniWorkbenchViewSpec>("views:workbench.right");
      expect(statusItems.map((s) => s.id)).toEqual(["focus-ritual-pill"]);
      expect(viewItems.map((v) => v.id)).toEqual(["focus-ritual"]);
      expect(kernel.listCommands().map((c) => c.id)).toContain("focus-ritual.toggle");
      expect(kernel.regions.getSlotItems<{ command: string }>("menu:header/more")[0]!.item.command).toBe("focus-ritual.open");
      await kernel.executeCommand("focus-ritual.open");
      expect(openView).toHaveBeenCalledWith("focus-ritual");
      expect(sessionListeners).toHaveLength(1);

      const StatusPill = statusItems[0]!.item.component;
      const WorkbenchView = viewItems[0]!.item.component;

      // Initial SSR render
      const initialStatusHtml = renderToStaticMarkup(<StatusPill isDark={false} />);
      expect(initialStatusHtml).toContain("◎ 心流 25:00");

      const initialViewHtml = renderToStaticMarkup(
        <WorkbenchView projectId="p-1" sessionId="s-1" />
      );
      expect(initialViewHtml).toContain("深度专注");
      expect(initialViewHtml).toContain("心流冲刺");
      expect(initialViewHtml).toContain("轻盈小憩");
      expect(initialViewHtml).toContain("呼吸引导");
      expect(initialViewHtml).toContain("雨窗微雨");
      expect(initialViewHtml).toContain("林间松风");
      expect(initialViewHtml).toContain("壁炉暖噪");
      expect(initialViewHtml).toContain("✦ 2 个 AI 任务并行中");

      // Session updates reflect dynamically
      runningCount = 0;
      sessionListeners.forEach((fn) => fn());
      expect(
        renderToStaticMarkup(<WorkbenchView projectId="p-1" sessionId="s-1" />)
      ).toContain("◎ AI 待命");

      // Updating settings adjusts idle timer immediately
      kernel.updatePluginSettings(manifest.id, { focusMinutes: 10, breakMinutes: 7, masterVolume: 60 });
      expect(renderToStaticMarkup(<StatusPill isDark={true} />)).toContain("◎ 心流 10:00");

      // Execute `/focus` slash command to start timer
      const started = await kernel.executeSlashCommand<{
        status: string;
        running: boolean;
        clock: string;
      }>("/focus");
      expect(started.running).toBe(true);
      expect(started.status).toBe("running");

      await vi.advanceTimersByTimeAsync(5000);
      expect(renderToStaticMarkup(<StatusPill isDark={true} />)).toContain("▶ 09:55");

      // Hiding the status entry preserves the running timer, view, and commands.
      kernel.updatePluginSettings(manifest.id, { showStatusbar: false });
      expect(kernel.regions.getSlotItems("statusbar:right")).toHaveLength(0);
      expect(kernel.regions.getSlotItems("views:workbench.right")).toHaveLength(1);
      expect(renderToStaticMarkup(<WorkbenchView projectId="p-1" sessionId="s-1" />)).toContain("09:55");
      await kernel.executeCommand("focus-ritual.open");
      expect(openView).toHaveBeenCalledWith("focus-ritual");
      kernel.updatePluginSettings(manifest.id, { showStatusbar: true });
      kernel.updatePluginSettings(manifest.id, { masterVolume: 60 });
      expect(kernel.regions.getSlotItems("statusbar:right")).toHaveLength(1);

      // Execute `focus-ritual.toggle` to pause
      const paused = await kernel.executeCommand<{ status: string; running: boolean }>(
        "focus-ritual.toggle"
      );
      expect(paused.running).toBe(false);
      expect(paused.status).toBe("paused");
      expect(renderToStaticMarkup(<StatusPill isDark={true} />)).toContain("⏸ 09:55");

      // Switch to breathing mode via `/focus breathe` and observe live 4-4-6 phase cues
      await kernel.executeSlashCommand("/focus breathe");
      expect(renderToStaticMarkup(<StatusPill isDark={false} />)).toContain("🌿 呼吸 03:00");
      expect(
        renderToStaticMarkup(<WorkbenchView projectId="p-1" sessionId="s-1" />)
      ).toContain("吸气 · 缓缓充盈");

      await vi.advanceTimersByTimeAsync(5000);
      expect(
        renderToStaticMarkup(<WorkbenchView projectId="p-1" sessionId="s-1" />)
      ).toContain("屏息 · 静守当下");

      await vi.advanceTimersByTimeAsync(4000);
      expect(
        renderToStaticMarkup(<WorkbenchView projectId="p-1" sessionId="s-1" />)
      ).toContain("缓呼 · 释放张力");

      // Run a full 10-minute deep focus cycle to completion -> chime plays + daily streak persists
      await kernel.executeSlashCommand("/focus deep");
      await vi.advanceTimersByTimeAsync(10 * 60 * 1000);

      const completedViewHtml = renderToStaticMarkup(
        <WorkbenchView projectId="p-1" sessionId="s-1" />
      );
      expect(completedViewHtml).toContain("本轮深度专注已完成");
      expect(completedViewHtml).toContain("今日专注");
      expect(fakeAudio.startedOscillators).toContain(256);

      const savedRaw = storage.get("omni.plugin.focus-ritual.v1");
      expect(savedRaw).toBeDefined();
      const saved = JSON.parse(savedRaw!) as {
        daily: { completedCount: number; totalFocusMinutes: number; streakDays: number };
      };
      expect(saved.daily.completedCount).toBe(1);
      expect(saved.daily.totalFocusMinutes).toBe(10);
      expect(saved.daily.streakDays).toBe(1);

      // Disable plugin -> releases slots, commands, subscriptions, timers, and AudioContext!
      await kernel.setPluginEnabled(manifest.id, false);
      expect(kernel.regions.getSlotItems("statusbar:right")).toHaveLength(0);
      expect(kernel.regions.getSlotItems("views:workbench.right")).toHaveLength(0);
      expect(kernel.listCommands()).toHaveLength(0);
      expect(sessionListeners).toHaveLength(0);
      expect(fakeAudio.closed).toHaveBeenCalledTimes(1);
    } finally {
      await kernel.dispose();
      vi.unstubAllGlobals();
      vi.useRealTimers();
    }
  });

  it("suspends procedural AudioContext on pause, resumes on start, respects chimeEnabled=false, and closes on disable", async () => {
    vi.useFakeTimers();
    const fakeAudio = makeFakeAudioContext();
    const persisted = JSON.stringify({
      daily: createEmptyDailyRecord("2026-05-01"),
      intention: "音频引擎测试",
      soundMix: { enabled: true, muted: false, channels: { rain: 65, wind: 25, hearth: 15 } }
    });
    vi.stubGlobal("window", {
      localStorage: {
        getItem: () => persisted,
        setItem: vi.fn()
      },
      AudioContext: fakeAudio.FakeAudioContext
    });

    const kernel = new OmniKernel({ enforcePermissions: true });
    try {
      kernel.registerPlugin({
        manifest,
        settings: { focusMinutes: 10, breakMinutes: 5, chimeEnabled: false, masterVolume: 50 },
        loader: () => plugin
      });
      await kernel.start();

      // Start focus -> initializes AudioContext and plays ambient channels
      await kernel.executeSlashCommand("/focus");
      expect(fakeAudio.suspended).not.toHaveBeenCalled();

      // Pause focus -> cleanly suspends AudioContext
      await kernel.executeSlashCommand("/focus");
      expect(fakeAudio.suspended).toHaveBeenCalledTimes(1);

      // Resume focus -> resumes AudioContext
      await kernel.executeSlashCommand("/focus");
      expect(fakeAudio.resumed).toHaveBeenCalledTimes(1);

      // Complete cycle with chimeEnabled=false -> no singing bowl chime oscillators
      await vi.advanceTimersByTimeAsync(10 * 60 * 1000);
      expect(fakeAudio.startedOscillators).toHaveLength(0);

      // Disable plugin -> closes AudioContext cleanly
      await kernel.setPluginEnabled(manifest.id, false);
      expect(fakeAudio.closed).toHaveBeenCalledTimes(1);
    } finally {
      await kernel.dispose();
      vi.unstubAllGlobals();
      vi.useRealTimers();
    }
  });

  it("works cleanly without omni.sessions or workspace:read permission and in pure Node SSR", async () => {
    const kernel = new OmniKernel({ enforcePermissions: true });
    try {
      kernel.registerPlugin({
        manifest,
        grantedPermissions: ["ui:workbench", "ui:statusbar"],
        loader: () => plugin
      });
      await kernel.start();

      const StatusPill =
        kernel.regions.getSlotItems<OmniStatusbarItemSpec>("statusbar:right")[0]!.item.component;
      const WorkbenchView =
        kernel.regions.getSlotItems<OmniWorkbenchViewSpec>("views:workbench.right")[0]!.item
          .component;

      expect(renderToStaticMarkup(<StatusPill isDark={false} />)).toContain("◎ 心流 25:00");
      const viewHtml = renderToStaticMarkup(<WorkbenchView projectId={null} sessionId={null} />);
      expect(viewHtml).toContain("心流仪式台");
      expect(viewHtml).not.toContain("AI 任务并行中");

      await kernel.setPluginEnabled(manifest.id, false);
      expect(kernel.regions.getSlotItems("statusbar:right")).toHaveLength(0);
      expect(kernel.regions.getSlotItems("views:workbench.right")).toHaveLength(0);
    } finally {
      await kernel.dispose();
    }
  });
});

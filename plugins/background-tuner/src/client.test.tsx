import { EffectScope, OmniKernel, OmniPluginManifestSchema } from "@codex-omni/plugin-sdk";
import { readFileSync } from "node:fs";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import plugin, {
  backgroundTunerCss,
  DEFAULT_TUNER_VALUES,
  normalizeTunerValues
} from "./client";

const manifest = OmniPluginManifestSchema.parse(JSON.parse(
  readFileSync(new URL("../manifest.json", import.meta.url), "utf8")
));

it("clamps settings safely and emits empty CSS when untouched", () => {
  expect(backgroundTunerCss(DEFAULT_TUNER_VALUES)).toBe("");
  expect(backgroundTunerCss({ opacity: 60, brightness: 120 }, { bypass: true })).toBe("");

  const normalized = normalizeTunerValues({
    opacity: -20,
    brightness: 999,
    contrast: 10,
    saturate: NaN,
    blur: "99; } body {" as unknown as number
  });
  expect(normalized).toEqual({
    opacity: 0,
    brightness: 160,
    contrast: 60,
    saturate: 100,
    blur: 0
  });

  const css = backgroundTunerCss({ opacity: 68, brightness: 112, contrast: 94, saturate: 120, blur: 8 });
  expect(css).toContain("[data-canvas-bg-media] > *");
  expect(css).toContain("[data-ambient-scene]");
  expect(css).toContain(".sim-shader-canvas");
  expect(css).toContain("opacity: 0.68 !important;");
  expect(css).toContain("brightness(1.12) contrast(0.94) saturate(1.20) blur(8px) !important;");
  expect(css).toContain("transform: scale(1.036) !important;");
  expect(css).not.toMatch(/body|NaN/);
});

it("keeps the menu and floating panel without a statusbar item, and disposes cleanly", async () => {
  const kernel = new OmniKernel({ enforcePermissions: true });
  expect(manifest.contributes.statusbar).toHaveLength(0);
  expect(manifest.permissions).not.toContain("ui:statusbar");

  const Overlay = () => <div>Host overlay</div>;
  const overlayScope = new EffectScope("host-overlays");
  kernel.regions.mountBuiltin("shell.overlays", "@omni-builtin/overlays", overlayScope, Overlay);

  const styles: string[] = [];
  kernel.provideCoreService("omni.theme", {
    resolvedPolarity: "light",
    injectCss(css: string) {
      styles.push(css);
      return () => {
        const idx = styles.indexOf(css);
        if (idx >= 0) styles.splice(idx, 1);
      };
    }
  });

  kernel.registerPlugin({
    manifest,
    loader: () => plugin,
    settings: { opacity: 75, brightness: 110, contrast: 100, saturate: 100, blur: 4 }
  });
  await kernel.start();

  expect(styles).toHaveLength(1);
  expect(styles[0]).toContain("opacity: 0.75 !important;");
  expect(styles[0]).toContain("brightness(1.10)");
  expect(styles[0]).toContain("blur(4px)");
  expect(kernel.regions.getSlotItems("statusbar:right")).toHaveLength(0);
  expect(kernel.regions.getSlotItems("statusbar:left")).toHaveLength(0);
  const PanelOverlay = kernel.regions.resolveRegion("shell.overlays").component!;
  const html = renderToStaticMarkup(<PanelOverlay />);
  expect(html).toContain("<div>Host overlay</div>");
  expect(html).not.toContain("<button");
  expect(html).not.toContain("背景调光");

  const menu = () => kernel.regions.getSlotItems<{ command: string }>("menu:header/more");
  expect(menu().map(entry => entry.item)).toMatchObject([
    { command: "bg-tuner.toggle", label: "背景调光台", icon: "sliders-horizontal" }
  ]);
  const toggle1 = await kernel.executeCommand<{ open: boolean }>(menu()[0]!.item.command);
  expect(toggle1.open).toBe(true);
  const toggle2 = await kernel.executeSlashCommand<{ open: boolean }>("/bg-tune");
  expect(toggle2.open).toBe(false);

  kernel.updatePluginSettings(manifest.id, { opacity: 100, brightness: 100, contrast: 100, saturate: 100, blur: 0 });
  expect(styles).toHaveLength(0);

  kernel.updatePluginSettings(manifest.id, { opacity: 50, brightness: 85, contrast: 105, saturate: 90, blur: 0 });
  expect(styles).toHaveLength(1);
  expect(styles[0]).toContain("opacity: 0.50 !important;");

  await kernel.setPluginEnabled(manifest.id, false);
  expect(menu()).toHaveLength(0);
  expect(styles).toHaveLength(0);
  expect(kernel.regions.resolveRegion("shell.overlays").component).toBe(Overlay);

  await kernel.setPluginEnabled(manifest.id, true);
  expect(menu()).toHaveLength(1);
  expect(styles).toHaveLength(1);
  expect(kernel.regions.resolveRegion("shell.overlays").component).not.toBe(Overlay);
  expect(kernel.regions.getSlotItems("statusbar:right")).toHaveLength(0);

  await kernel.dispose();
  expect(styles).toHaveLength(0);
  expect(kernel.regions.resolveRegion("shell.overlays").activeWrapperPluginIds).toHaveLength(0);
  await overlayScope.dispose();
});

it("switches light and dark profiles without a statusbar component and stops on disable", async () => {
  vi.useFakeTimers();
  vi.stubGlobal("window", {
    localStorage: {
      getItem: () => JSON.stringify({
        separatePolarity: true,
        light: { ...DEFAULT_TUNER_VALUES, opacity: 75 },
        dark: { ...DEFAULT_TUNER_VALUES, opacity: 40 }
      })
    }
  });

  const kernel = new OmniKernel({ enforcePermissions: true });
  let polarity: "light" | "dark" = "light";
  const styles: string[] = [];
  kernel.provideCoreService("omni.theme", {
    get resolvedPolarity() { return polarity; },
    injectCss(css: string) {
      styles.push(css);
      return () => {
        const idx = styles.indexOf(css);
        if (idx >= 0) styles.splice(idx, 1);
      };
    }
  });

  try {
    kernel.registerPlugin({ manifest, loader: () => plugin });
    await kernel.start();
    expect(styles[0]).toContain("opacity: 0.75 !important;");

    polarity = "dark";
    await vi.advanceTimersByTimeAsync(500);
    expect(styles).toHaveLength(1);
    expect(styles[0]).toContain("opacity: 0.40 !important;");

    polarity = "light";
    await vi.advanceTimersByTimeAsync(500);
    expect(styles[0]).toContain("opacity: 0.75 !important;");

    await kernel.setPluginEnabled(manifest.id, false);
    polarity = "dark";
    await vi.advanceTimersByTimeAsync(1000);
    expect(styles).toHaveLength(0);
  } finally {
    await kernel.dispose();
    vi.unstubAllGlobals();
    vi.useRealTimers();
  }
});

import { EffectScope, OmniKernel, OmniPluginManifestSchema } from "@codex-omni/plugin-sdk";
import { readFileSync } from "node:fs";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import plugin, { normalizeStyle, presets } from "./client";

const manifest = OmniPluginManifestSchema.parse(JSON.parse(
  readFileSync(new URL("../manifest.json", import.meta.url), "utf8")
));

it("normalizes only known style values and clamps numeric controls", () => {
  expect(normalizeStyle(null)).toEqual(presets[0]);
  expect(normalizeStyle({
    palette: -1, font: 3, transparency: "0%; } body {", radius: NaN, blur: Infinity, lines: "yes",
    size: 100, space: -3, highlight: 12.9, css: "body{}"
  })).toEqual({ ...presets[0], size: 18, space: 0, highlight: 13 });
  for (const preset of presets) expect(normalizeStyle(preset)).toEqual(preset);
});

it.each([true, false])("preserves sidebar props and releases wrappers, commands and theme CSS with storage=%s", async (saved) => {
  vi.useFakeTimers();
  const kernel = new OmniKernel({ enforcePermissions: true });
  const scope = new EffectScope("workspace");
  const sidebar = ({ label }: {label: string}) => <aside>{label}</aside>;
  const overlays = () => <div>Host</div>;
  kernel.regions.mountBuiltin("shell.sidebar", "@omni-builtin/sidebar", scope, sidebar);
  kernel.regions.mountBuiltin("shell.overlays", "@omni-builtin/overlays", scope, overlays);
  let dark = false;
  const remove = vi.fn();
  const injectCss = vi.fn(() => remove);
  kernel.provideCoreService("omni.theme", { get resolvedPolarity() { return dark ? "dark" : "light"; }, injectCss });
  if (saved) kernel.provideCoreService("omni.storage", { get: async () => presets[2] });
  kernel.registerPlugin({ manifest, loader: () => plugin });
  try {
    await kernel.start();
    expect(manifest.permissions).not.toContain("workspace:read");
    expect(injectCss).toHaveBeenCalledWith(expect.stringContaining(".omni-styled"));
    const Sidebar = kernel.regions.resolveRegion("shell.sidebar").component!;
    const Overlay = kernel.regions.resolveRegion("shell.overlays").component!;
    const html = () => renderToStaticMarkup(<Sidebar label="Project"/>);
    expect(html()).toContain("<aside>Project</aside>");
    expect(html()).toContain(saved ? "#e1f5ed" : "#ffffff");
    dark = true;
    await vi.advanceTimersByTimeAsync(420);
    expect(html()).toContain(saved ? "#142c29" : "#1d2026");
    expect(renderToStaticMarkup(<Overlay/>)).toContain("<div>Host</div>");
    expect(await kernel.executeSlashCommand("/sidebar-style")).toEqual({ open: true });
    expect(renderToStaticMarkup(<Overlay/>)).toContain('role="dialog"');
    expect(await kernel.executeCommand("sidebar-stylist.toggle")).toEqual({ open: false });
    await kernel.setPluginEnabled(manifest.id, false);
    expect(remove).toHaveBeenCalledOnce();
    expect(kernel.regions.resolveRegion("shell.sidebar").component).toBe(sidebar);
    expect(kernel.regions.resolveRegion("shell.overlays").component).toBe(overlays);
    expect(kernel.regions.getSlotItems("menu:header/more")).toHaveLength(0);
  } finally {
    await kernel.dispose();
    await scope.dispose();
    vi.useRealTimers();
  }
});

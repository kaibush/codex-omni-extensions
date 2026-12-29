import { OmniKernel, OmniPluginManifestSchema } from "@codex-omni/plugin-sdk";
import { readFileSync } from "node:fs";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import plugin, {
  computePrismVertices,
  createDefaultPrisms,
  getChapterByIndex,
  getChapterByKey,
  snellRefract,
  SPECTRAL_BANDS,
  STORY_CHAPTERS,
  traceSpectralPrism,
  type PrismNode,
} from "./client";

const manifest = OmniPluginManifestSchema.parse(
  JSON.parse(readFileSync(new URL("../manifest.json", import.meta.url), "utf8")),
);

describe("Prism Atelier theme manifest & story chapters", () => {
  it("declares valid Schema v3 theme, glass surfaces, shader, and explore region", () => {
    expect(manifest.id).toBe("official.theme.prism-atelier");
    expect(manifest.kind).toBe("theme");
    expect(manifest.permissions).toEqual(
      expect.arrayContaining(["ui:theme", "ui:regions:override"]),
    );
    expect(manifest.entrypoints.client).toBe("dist/client.mjs");
    expect(manifest.contributes.regions).toEqual([
      expect.objectContaining({
        region: "theme.explore:prism-atelier",
        mode: "replace",
      }),
    ]);

    const theme = manifest.contributes.themes[0]!;
    expect(theme.id).toBe("prism-atelier");
    expect(theme.category).toBe("glass");
    expect(theme.layoutMode).toBe("left-rail");
    expect(theme.layoutConfig?.canvasBgMedia).toBe("asset://illustrations/prism-atelier.svg");
    expect(theme.layoutConfig?.sidebarSurface).toBe("glass");
    expect(theme.layoutConfig?.headerSurface).toBe("floating-glass");
    expect(theme.tokens.light["--background"]).toBe("#f7faff");
    expect(theme.tokens.dark["--background"]).toBe("#0a0e18");

    const shader = manifest.contributes.shaders[0]!;
    expect(shader.id).toBe("prism-caustic-flow");
    expect(shader.category).toBe("studio");
    expect(shader.is3D).toBe(false);
    expect(shader.includeCommon).toBe(false);
    expect(shader.fragmentShader).toContain("precision highp float;");
    expect(shader.fragmentShader).toContain("uniform vec2 u_resolution;");
    expect(shader.fragmentShader).toContain("uniform float u_time;");
    expect(shader.fragmentShader).toContain("uniform float u_dark;");
    expect(shader.fragmentShader).toContain("uniform float u_energy;");
    expect(shader.fragmentShader).toContain("uniform vec2 u_pointer;");
    expect(shader.fragmentShader).toContain("gl_FragColor");
  });

  it("provides 5 iconic story chapters with keyboard lookup and wraparound indexing", () => {
    expect(STORY_CHAPTERS).toHaveLength(5);
    expect(STORY_CHAPTERS.map((c) => c.id)).toEqual([
      "bauhaus",
      "swiss",
      "optical",
      "cyber",
      "zen",
    ]);
    expect(getChapterByIndex(0).numeral).toBe("I");
    expect(getChapterByIndex(5).id).toBe("bauhaus");
    expect(getChapterByIndex(-1).id).toBe("zen");
    expect(getChapterByKey("1")?.id).toBe("bauhaus");
    expect(getChapterByKey("3")?.id).toBe("optical");
    expect(getChapterByKey("5")?.id).toBe("zen");
    expect(getChapterByKey("0")).toBeNull();
    expect(getChapterByKey("a")).toBeNull();
  });
});

describe("Snell's law & spectral prism optics", () => {
  it("computes exact Snell refraction and total internal reflection", () => {
    // Normal incidence passes straight through
    const straight = snellRefract({ x: 1, y: 0 }, { x: -1, y: 0 }, 1.0, 1.5);
    expect(straight.totalInternalReflection).toBe(false);
    expect(straight.dir.x).toBeCloseTo(1, 6);
    expect(straight.dir.y).toBeCloseTo(0, 6);

    // 30 deg oblique air -> glass (n = 1.5): sin(theta_t) = 0.5 / 1.5 = 1/3
    const oblique = snellRefract(
      { x: Math.cos(Math.PI / 6), y: Math.sin(Math.PI / 6) },
      { x: -1, y: 0 },
      1.0,
      1.5,
    );
    expect(oblique.totalInternalReflection).toBe(false);
    expect(Math.abs(oblique.dir.y)).toBeCloseTo(1 / 3, 5);

    // Steep 60 deg glass (1.5) -> air (1.0) exceeds critical angle (~41.8 deg) -> TIR
    const tir = snellRefract(
      { x: Math.cos(Math.PI / 3), y: Math.sin(Math.PI / 3) },
      { x: -1, y: 0 },
      1.5,
      1.0,
    );
    expect(tir.totalInternalReflection).toBe(true);
    expect(tir.dir.x).toBeCloseTo(-Math.cos(Math.PI / 3), 5);
    expect(tir.dir.y).toBeCloseTo(Math.sin(Math.PI / 3), 5);
  });

  it("forms equilateral prism vertices and disperses violet more strongly than red", () => {
    const prism: PrismNode = {
      id: "test-prism",
      x: 400,
      y: 300,
      radius: 80,
      rotation: 0.2,
      ior: 1.46,
    };
    const [a, b, c] = computePrismVertices(prism);
    const dAB = Math.hypot(b.x - a.x, b.y - a.y);
    const dBC = Math.hypot(c.x - b.x, c.y - b.y);
    const dCA = Math.hypot(a.x - c.x, a.y - c.y);
    expect(dAB).toBeCloseTo(dBC, 5);
    expect(dBC).toBeCloseTo(dCA, 5);

    const lowDisp = traceSpectralPrism({ x: 80, y: 310 }, { x: 1, y: -0.18 }, prism, 0.8, false);
    const highDisp = traceSpectralPrism({ x: 80, y: 310 }, { x: 1, y: -0.18 }, prism, 1.6, true);
    expect(lowDisp).toHaveLength(SPECTRAL_BANDS.length);
    expect(highDisp).toHaveLength(SPECTRAL_BANDS.length);

    const redLow = lowDisp[0]!;
    const violetLow = lowDisp[lowDisp.length - 1]!;
    const redHigh = highDisp[0]!;
    const violetHigh = highDisp[highDisp.length - 1]!;

    const angleOf = (v: { x: number; y: number }) => Math.atan2(v.y, v.x);
    const spreadLow = Math.abs(angleOf(violetLow.exitDir) - angleOf(redLow.exitDir));
    const spreadHigh = Math.abs(angleOf(violetHigh.exitDir) - angleOf(redHigh.exitDir));

    // Shorter wavelength (violet, higher IOR) bends more downward than red
    expect(angleOf(violetLow.exitDir)).toBeGreaterThan(angleOf(redLow.exitDir));
    expect(spreadHigh).toBeGreaterThan(spreadLow);
    expect(redLow.color).toBe(SPECTRAL_BANDS[0]!.colorLight);
    expect(redHigh.color).toBe(SPECTRAL_BANDS[0]!.colorDark);
    expect(createDefaultPrisms(1000, 640)).toHaveLength(3);
  });
});

describe("OmniKernel region registration, SSR render & clean disposal", () => {
  it("registers theme.explore:prism-atelier, renders safely in SSR, and disposes on disable", async () => {
    const kernel = new OmniKernel({ enforcePermissions: true });
    kernel.registerPlugin({ manifest, loader: () => plugin });
    await kernel.start();

    const resolved = kernel.regions.resolveRegion("theme.explore:prism-atelier");
    expect(resolved.activeOwnerPluginId).toBe(manifest.id);
    expect(resolved.component).toBeTypeOf("function");

    const ExploreRegion = resolved.component!;
    const embeddedLightHtml = renderToStaticMarkup(
      <ExploreRegion embedded isDark={false} lowPower={false} reducedMotion={false} />,
    );
    expect(embeddedLightHtml).toContain("流光巡展");
    expect(embeddedLightHtml).toContain("<dialog");
    expect(embeddedLightHtml).toContain("aria-label=\"流光巡展\"");

    const compactDarkHtml = renderToStaticMarkup(
      <ExploreRegion embedded={false} isDark={true} lowPower={true} reducedMotion={true} />,
    );
    expect(compactDarkHtml).toContain("aria-label=\"流光巡展\"");
    expect(compactDarkHtml).not.toContain("<span>流光巡展</span>");

    await kernel.setPluginEnabled(manifest.id, false);
    const afterDisable = kernel.regions.resolveRegion("theme.explore:prism-atelier");
    expect(afterDisable.activeOwnerPluginId).toBeNull();
    expect(afterDisable.component).toBeNull();

    await kernel.setPluginEnabled(manifest.id, true);
    expect(kernel.regions.resolveRegion("theme.explore:prism-atelier").activeOwnerPluginId).toBe(
      manifest.id,
    );

    await kernel.dispose();
    expect(kernel.regions.resolveRegion("theme.explore:prism-atelier").component).toBeNull();
  });
});

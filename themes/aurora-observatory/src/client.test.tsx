import { EffectScope, OmniKernel, OmniPluginManifestSchema } from "@codex-omni/plugin-sdk";
import { readFileSync } from "node:fs";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import plugin, {
  AURORA_SPECTRA,
  buildStarCatalog,
  clampSolarWind,
  computeAstrolabeAngles,
  computeCelestialCoords,
  CONSTELLATION_PRESETS,
  evaluateAuroraCurtainY,
  findNearestStar,
  OBSERVATORY_REGION,
  ObservatoryExplorer,
  resolveDefaultSpectrum,
  spawnMeteorShower,
  toggleStarConnection,
} from "./client";

const manifest = OmniPluginManifestSchema.parse(
  JSON.parse(readFileSync(new URL("../manifest.json", import.meta.url), "utf8")),
);

const svgSource = readFileSync(
  new URL("../illustrations/aurora-observatory.svg", import.meta.url),
  "utf8",
);

describe("Aurora Observatory manifest & SVG asset", () => {
  it("declares valid Schema v3 theme, region override, and self-contained cosmic GLSL shader", () => {
    expect(manifest.schemaVersion).toBe(3);
    expect(manifest.id).toBe("official.theme.aurora-observatory");
    expect(manifest.permissions).toEqual(["ui:theme", "ui:regions:override"]);
    expect(manifest.entrypoints.client).toBe("dist/client.mjs");
    expect(manifest.contributes.regions).toMatchObject([
      { region: OBSERVATORY_REGION, mode: "replace" },
    ]);

    const theme = manifest.contributes.themes[0];
    expect(theme).toBeDefined();
    expect(theme?.id).toBe("aurora-observatory");
    expect(theme?.category).toBe("spatial");
    expect(theme?.layoutMode).toBe("left-rail");
    expect(theme?.layoutConfig?.canvasBgMedia).toBe("asset://illustrations/aurora-observatory.svg");
    expect(theme?.tokens.light["--background"]).toBe("#f4fbff");
    expect(theme?.tokens.dark["--background"]).toBe("#080f1d");

    const shader = manifest.contributes.shaders[0];
    expect(shader).toBeDefined();
    expect(shader?.id).toBe("aurora-celestial-dome");
    expect(shader?.name).toBe("极光 · 苍穹星帷");
    expect(shader?.category).toBe("cosmic");
    expect(shader?.is3D).toBe(false);
    expect(shader?.includeCommon).toBe(false);
    const glsl = shader?.fragmentShader ?? "";
    expect(glsl).toContain("precision highp float;");
    expect(glsl).toContain("varying vec2 v_uv;");
    expect(glsl).toContain("uniform vec2 u_resolution;");
    expect(glsl).toContain("uniform float u_time;");
    expect(glsl).toContain("uniform float u_dark;");
    expect(glsl).toContain("uniform float u_energy;");
    expect(glsl).toContain("uniform vec2 u_pointer;");
    expect(glsl).toContain("gl_FragColor");
  });

  it("ships pure-vector SVG with day/live/night/night-live anchors and zero external URLs", () => {
    expect(svgSource).toContain('<g id="day"/>');
    expect(svgSource).toContain('<g id="live"/>');
    expect(svgSource).toContain('<g id="night"/>');
    expect(svgSource).toContain('<g id="night-live"/>');
    expect(svgSource).toContain("@media (prefers-reduced-motion: no-preference)");
    expect(svgSource).toContain(':target[id$="live"]');

    // Strip standard XML namespace before verifying zero external URLs
    const withoutXmlns = svgSource.replaceAll('xmlns="http://www.w3.org/2000/svg"', "");
    expect(withoutXmlns).not.toMatch(/https?:\/\//i);
    expect(withoutXmlns).not.toMatch(/data:image\//i);
  });
});

describe("Aurora Observatory pure astronomical & aurora helpers", () => {
  it("provides valid preset constellations and builds non-overlapping navigable star catalogs", () => {
    expect(CONSTELLATION_PRESETS["big-dipper"].stars).toHaveLength(7);
    expect(CONSTELLATION_PRESETS["big-dipper"].edges).toHaveLength(7);
    expect(CONSTELLATION_PRESETS.orion.stars).toHaveLength(7);
    expect(CONSTELLATION_PRESETS.cassiopeia.stars).toHaveLength(5);
    expect(CONSTELLATION_PRESETS.cassiopeia.edges).toHaveLength(4);
    expect(CONSTELLATION_PRESETS.free.edges).toHaveLength(0);

    for (const presetId of ["big-dipper", "orion", "cassiopeia", "free"] as const) {
      const { stars, initialEdges } = buildStarCatalog(presetId);
      const ids = new Set(stars.map((s) => s.id));
      expect(ids.size).toBe(stars.length);
      expect(stars.length).toBeGreaterThanOrEqual(CONSTELLATION_PRESETS[presetId].stars.length);
      for (const [a, b] of initialEdges) {
        expect(ids.has(a)).toBe(true);
        expect(ids.has(b)).toBe(true);
        expect(a).not.toBe(b);
      }
    }
  });

  it("finds nearest clickable stars and toggles undirected constellation edges cleanly", () => {
    const { stars, initialEdges } = buildStarCatalog("cassiopeia");
    const first = stars[0]!;
    expect(findNearestStar(stars, first.x + 0.01, first.y - 0.01)?.id).toBe(first.id);
    expect(findNearestStar(stars, 0.99, 0.99, 0.02)).toBeNull();

    // Self-loop ignored
    expect(toggleStarConnection(initialEdges, 0, 0)).toEqual(initialEdges);

    // Adding a new edge canonicalizes order
    const added = toggleStarConnection(initialEdges, 4, 0);
    expect(added).toHaveLength(initialEdges.length + 1);
    expect(added[added.length - 1]).toEqual([0, 4]);

    // Toggling the same edge in reverse removes it
    const removed = toggleStarConnection(added, 0, 4);
    expect(removed).toEqual(initialEdges);
  });

  it("computes deterministic aurora waves, solar wind clamping, meteor bursts, and astrolabe angles", () => {
    expect(clampSolarWind(NaN)).toBe(1.0);
    expect(clampSolarWind(-5)).toBe(0.2);
    expect(clampSolarWind(99)).toBe(2.0);
    expect(clampSolarWind(1.35)).toBe(1.35);

    const calm = evaluateAuroraCurtainY(0.5, 4.2, 0, 0.4, 0.5, 0.3);
    const storm = evaluateAuroraCurtainY(0.5, 4.2, 0, 1.8, 0.5, 0.3);
    expect(calm.y).toBeGreaterThanOrEqual(0.08);
    expect(calm.y).toBeLessThanOrEqual(0.68);
    expect(storm.intensity).toBeGreaterThan(calm.intensity);

    // Pointer attraction brightens local aurora curtain
    const nearPtr = evaluateAuroraCurtainY(0.5, 1.0, 1, 1.0, 0.5, 0.3);
    const farPtr = evaluateAuroraCurtainY(0.5, 1.0, 1, 1.0, 0.05, 0.3);
    expect(nearPtr.intensity).toBeGreaterThan(farPtr.intensity);

    const meteors = spawnMeteorShower(12, 2026, 1080, 720);
    expect(meteors).toHaveLength(12);
    for (const m of meteors) {
      expect(m.x).toBeGreaterThan(0);
      expect(m.y).toBeGreaterThan(0);
      expect(m.vx).toBeLessThan(0);
      expect(m.vy).toBeGreaterThan(0);
      expect(m.maxLife).toBeGreaterThan(0.5);
    }

    expect(computeAstrolabeAngles(10, true)).toEqual({ outerRad: 0, innerRad: 0, dialRad: 0 });
    const moving = computeAstrolabeAngles(10, false);
    expect(moving.outerRad).toBeGreaterThan(0);
    expect(moving.innerRad).toBeLessThan(0);

    const coords = computeCelestialCoords(0.5, 0.25);
    expect(coords.ra).toMatch(/^\d{2}h \d{2}m$/);
    expect(coords.dec).toMatch(/^\+\d{2}°\d{2}'$/);

    expect(resolveDefaultSpectrum(false)).toBe("ice-halo");
    expect(resolveDefaultSpectrum(true)).toBe("emerald-aurora");
    expect(Object.keys(AURORA_SPECTRA)).toEqual(["ice-halo", "emerald-aurora", "violet-storm"]);
  });
});

describe("Aurora Observatory OmniKernel integration & SSR rendering", () => {
  it("registers theme.explore:aurora-observatory, renders safely in Node SSR, and disposes cleanly", async () => {
    const kernel = new OmniKernel({ enforcePermissions: true });
    const Fallback = () => <div>Built-in Explorer</div>;
    const hostScope = new EffectScope("host-explore");
    kernel.regions.mountBuiltin(OBSERVATORY_REGION, "@omni-builtin/explore", hostScope, Fallback);

    kernel.registerPlugin({
      manifest,
      loader: () => plugin,
    });
    await kernel.start();

    const resolved = kernel.regions.resolveRegion(OBSERVATORY_REGION);
    expect(resolved.activeOwnerPluginId).toBe(manifest.id);
    expect(resolved.component).toBe(ObservatoryExplorer);

    const Explorer = resolved.component!;
    const embeddedHtml = renderToStaticMarkup(
      <Explorer embedded isDark={false} lowPower={false} reducedMotion={false} />,
    );
    expect(embeddedHtml).toContain("观测星台");
    expect(embeddedHtml).toContain('aria-label="观测星台"');
    expect(embeddedHtml).toContain("<dialog");
    expect(embeddedHtml).toContain('aria-label="极光星台 · Aurora Observatory"');

    const compactDarkHtml = renderToStaticMarkup(
      <Explorer embedded={false} isDark lowPower reducedMotion />,
    );
    expect(compactDarkHtml).toContain('aria-label="观测星台"');
    expect(compactDarkHtml).not.toContain(">观测星台<");

    // Disable cleanly restores host fallback
    await kernel.setPluginEnabled(manifest.id, false);
    expect(kernel.regions.resolveRegion(OBSERVATORY_REGION).component).toBe(Fallback);
    expect(kernel.regions.resolveRegion(OBSERVATORY_REGION).activeOwnerPluginId).toBe(
      "@omni-builtin/explore",
    );

    // Re-enable restores ObservatoryExplorer
    await kernel.setPluginEnabled(manifest.id, true);
    expect(kernel.regions.resolveRegion(OBSERVATORY_REGION).component).toBe(ObservatoryExplorer);

    // Full disposal leaves zero leaked region overrides
    await kernel.dispose();
    expect(kernel.regions.resolveRegion(OBSERVATORY_REGION).component).toBe(Fallback);
    await hostScope.dispose();
  });
});

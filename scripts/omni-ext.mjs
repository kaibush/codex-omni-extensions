#!/usr/bin/env node
/**
 * `omni-ext` — Build, validate, pack, hot-publish, hot-push & scaffold CLI
 * for `codex-omni-extensions` (themes & plugins).
 *
 * Commands:
 *   node scripts/omni-ext.mjs list
 *   node scripts/omni-ext.mjs check [dir...]
 *   node scripts/omni-ext.mjs palette [theme-dir...] [--out dist-packages]
 *   node scripts/omni-ext.mjs pack [dir...] [--out dist-packages]
 *   node scripts/omni-ext.mjs publish [dir...] [--changed [baseRef]] [--registry <url>] [--token <tok>]
 *   node scripts/omni-ext.mjs push <dir> [--host <url>] [--token <devToken>]
 *   node scripts/omni-ext.mjs new <theme|plugin> <slug>
 */
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import * as esbuild from "esbuild";
import { validateOmniPluginManifest } from "@codex-omni/plugin-sdk";
import { buildOmniPackage, unpackOmniPackage } from "@omni-studio/packager";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const ROOTS = ["themes", "plugins"];
const IGNORED_NAMES = new Set(["node_modules", ".git", ".DS_Store", "README.md"]);
const TEXT_EXT_RE = /\.(mjs|js|ts|tsx|css|glsl|json|md|svg|txt)$/i;
const TEST_FILE_RE = /\.(test|spec)\.(ts|tsx|js|mjs)$/i;

function discoverAllExtensions() {
  const dirs = [];
  for (const group of ROOTS) {
    const groupDir = path.join(repoRoot, group);
    if (!existsSync(groupDir)) continue;
    for (const entry of readdirSync(groupDir).sort()) {
      const full = path.join(groupDir, entry);
      if (statSync(full).isDirectory() && existsSync(path.join(full, "manifest.json"))) {
        dirs.push(path.relative(repoRoot, full).replace(/\\/g, "/"));
      }
    }
  }
  return dirs;
}

function discoverChangedExtensions(baseRef) {
  const ref = baseRef || "HEAD~1";
  let output = "";
  try {
    output = execFileSync("git", ["diff", "--name-only", `${ref}...HEAD`], {
      cwd: repoRoot,
      encoding: "utf8"
    });
  } catch {
    output = execFileSync("git", ["diff", "--name-only", ref, "HEAD"], {
      cwd: repoRoot,
      encoding: "utf8"
    });
  }
  const changed = new Set();
  for (const line of output.split(/\r?\n/)) {
    const trimmed = line.trim();
    const m = trimmed.match(/^(themes|plugins)\/([^/]+)\//);
    if (!m) continue;
    const relDir = `${m[1]}/${m[2]}`;
    if (existsSync(path.join(repoRoot, relDir, "manifest.json"))) {
      changed.add(relDir);
    }
  }
  return [...changed].sort();
}

function collectFiles(extRoot, current = extRoot) {
  const files = {};
  for (const entry of readdirSync(current)) {
    if (IGNORED_NAMES.has(entry) || entry.endsWith(".omni-pkg")) continue;
    const abs = path.join(current, entry);
    const rel = path.relative(extRoot, abs).replace(/\\/g, "/");
    const st = statSync(abs);
    if (st.isDirectory()) {
      Object.assign(files, collectFiles(extRoot, abs));
    } else if (st.isFile()) {
      if (rel === "manifest.json" || TEST_FILE_RE.test(rel)) continue;
      const buf = readFileSync(abs);
      files[rel] = TEXT_EXT_RE.test(entry)
        ? { encoding: "utf8", content: buf.toString("utf8") }
        : { encoding: "base64", content: buf.toString("base64") };
    }
  }
  return files;
}

async function compileAndPack(relDir) {
  const absDir = path.resolve(repoRoot, relDir);
  const manifestPath = path.join(absDir, "manifest.json");
  if (!existsSync(manifestPath)) {
    throw new Error(`manifest.json not found in ${relDir}`);
  }
  const rawManifest = JSON.parse(readFileSync(manifestPath, "utf8"));
  const check = validateOmniPluginManifest(rawManifest);
  if (!check.ok) {
    throw new Error(`${relDir}/manifest.json invalid: ${check.error}`);
  }
  const manifest = check.manifest;
  const files = collectFiles(absDir);

  // Compile src/client.tsx -> dist/client.mjs (matching Studio compiler.ts options)
  const clientSrc = files["src/client.tsx"]?.content;
  if (clientSrc && !files["dist/client.mjs"]) {
    const res = await esbuild.transform(clientSrc, {
      loader: "tsx",
      format: "esm",
      target: "es2022",
      jsx: "automatic"
    });
    files["dist/client.mjs"] = { encoding: "utf8", content: res.code };
  }

  // Compile src/server.ts -> dist/server.mjs
  const serverSrc = files["src/server.ts"]?.content;
  if (serverSrc && !files["dist/server.mjs"]) {
    const res = await esbuild.transform(serverSrc, {
      loader: "ts",
      format: "esm",
      target: "node22"
    });
    files["dist/server.mjs"] = { encoding: "utf8", content: res.code };
  }

  // Verify declared asset:// references exist in the package
  const checkAsset = (field, media) => {
    if (typeof media !== "string" || !media.startsWith("asset://")) return;
    const file = media.slice("asset://".length);
    if (!Object.hasOwn(files, file)) {
      throw new Error(`${relDir}: declared ${field} "${media}" missing file "${file}"`);
    }
  };
  checkAsset("coverAsset", manifest.marketplace?.coverAsset);
  for (const screenshot of manifest.marketplace?.screenshots ?? []) checkAsset("screenshots", screenshot);
  for (const theme of manifest.contributes.themes) checkAsset("canvasBgMedia", theme.layoutConfig?.canvasBgMedia);

  // Verify declared entrypoints exist
  if (manifest.entrypoints.client && !files[manifest.entrypoints.client]) {
    throw new Error(`${relDir}: declared client entrypoint "${manifest.entrypoints.client}" missing`);
  }
  if (manifest.entrypoints.server && !files[manifest.entrypoints.server]) {
    throw new Error(`${relDir}: declared server entrypoint "${manifest.entrypoints.server}" missing`);
  }

  const built = buildOmniPackage({ manifest, files });
  // Round-trip verify with unpackOmniPackage so SHA-256 & schema are 100% guaranteed valid
  const verified = unpackOmniPackage(built.archiveBuffer);
  return {
    relDir,
    manifest: verified.manifest,
    sha256: verified.sha256,
    fileCount: Object.keys(verified.files).length,
    archiveBuffer: built.archiveBuffer
  };
}

function paletteBlock(selector, values) {
  const declarations = Object.entries(values).map(([key, value]) => {
    if (!/^--[a-z0-9-]+$/i.test(key) || /[;{}<>]/.test(value)) {
      throw new Error(`Invalid token ${key}`);
    }
    return `  ${key}: ${value};`;
  });
  return [`${selector} {`, ...declarations, "}"].join("\n");
}

function parseFlags(argv) {
  const flags = {};
  const positional = [];
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg.startsWith("--")) {
      const key = arg.slice(2);
      const next = argv[i + 1];
      if (next && !next.startsWith("--")) {
        flags[key] = next;
        i += 1;
      } else {
        flags[key] = true;
      }
    } else {
      positional.push(arg);
    }
  }
  return { flags, positional };
}

function scaffoldNew(kind, rawSlug) {
  if (kind !== "theme" && kind !== "plugin") {
    throw new Error('Usage: pnpm ext:new <theme|plugin> <slug>');
  }
  const slug = String(rawSlug || "").trim().toLowerCase();
  if (!/^[a-z0-9][a-z0-9-]{1,40}$/.test(slug)) {
    throw new Error(`Invalid slug "${rawSlug}". Use lowercase letters, digits, and hyphens.`);
  }
  const targetDir = path.join(repoRoot, kind === "theme" ? "themes" : "plugins", slug);
  if (existsSync(targetDir)) {
    throw new Error(`Directory already exists: ${targetDir}`);
  }
  mkdirSync(targetDir, { recursive: true });

  if (kind === "theme") {
    mkdirSync(path.join(targetDir, "illustrations"), { recursive: true });
    mkdirSync(path.join(targetDir, "src"), { recursive: true });
    const manifest = {
      schemaVersion: 3,
      id: `community.theme.${slug}`,
      name: `自定义主题 · ${slug}`,
      enName: slug,
      version: "1.0.0",
      kind: "theme",
      author: "Community",
      description: "基于 codex-omni-extensions 创建的自定义壁纸主题。",
      engines: { codexOmni: ">=0.1.22" },
      activationEvents: ["onStartup"],
      permissions: ["ui:theme"],
      entrypoints: {},
      contributes: {
        themes: [
          {
            id: `theme-${slug}`,
            name: `自定义主题 · ${slug}`,
            enName: slug,
            category: "minimal",
            badge: "CUSTOM",
            layoutMode: "left-rail",
            homeStyle: "studio",
            loginStyle: "studio",
            emptyStageStyle: "studio",
            chatStyle: "editorial",
            headerPreset: "strip",
            scene: "none",
            layoutConfig: {
              canvasBgMedia: `asset://illustrations/${slug}-vista.svg`,
              canvasBgMediaKind: "image",
              canvasBgMediaFit: "cover",
              canvasBgMediaOpacity: "vivid",
              canvasBgMediaBlur: "none"
            },
            themeColorLight: "#f4f7fa",
            themeColorDark: "#121822",
            preview: {
              canvas: "#ffffff",
              surface: "#ffffff",
              sidebar: "#ffffff",
              accent: "#18181b",
              accentSoft: "rgba(24,24,27,0.08)",
              text: "#18181b",
              border: "rgba(24,24,27,0.12)",
              isDarkBias: false
            },
            tokens: { light: {}, dark: {} }
          }
        ]
      },
      marketplace: {
        category: "theme-shader",
        tags: ["自定义主题", slug]
      }
    };
    writeFileSync(path.join(targetDir, "manifest.json"), JSON.stringify(manifest, null, 2) + "\n");
    writeFileSync(
      path.join(targetDir, "src/client.tsx"),
      `import { defineClientPlugin } from "@codex-omni/plugin-sdk";\nexport default defineClientPlugin({ activate() {} });\n`
    );
    writeFileSync(
      path.join(targetDir, `illustrations/${slug}-vista.svg`),
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1920 1200" preserveAspectRatio="xMidYMid slice">\n<style>\n.night{display:none}\n#night:target ~ .night,#night-live:target ~ .night{display:block}\n#night:target ~ .day,#night-live:target ~ .day{display:none}\n</style>\n<defs>\n<linearGradient id="bg-day" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#c8dce8"/><stop offset="1" stop-color="#f3dec6"/></linearGradient>\n<linearGradient id="bg-night" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#131c29"/><stop offset="1" stop-color="#2c2432"/></linearGradient>\n</defs>\n<g id="night"/><g id="night-live"/><g id="live"/>\n<rect class="day" width="1920" height="1200" fill="url(#bg-day)"/>\n<rect class="night" width="1920" height="1200" fill="url(#bg-night)"/>\n</svg>\n`
    );
  } else {
    mkdirSync(path.join(targetDir, "src"), { recursive: true });
    const manifest = {
      schemaVersion: 3,
      id: `community.${slug}`,
      name: `自定义插件 · ${slug}`,
      enName: slug,
      version: "1.0.0",
      kind: "ui-region",
      author: "Community",
      description: "基于 codex-omni-extensions 创建的微内核扩展插件。",
      engines: { codexOmni: ">=0.1.22" },
      activationEvents: ["onStartup"],
      inject: ["omni.theme"],
      permissions: ["ui:theme", "ui:statusbar"],
      entrypoints: { client: "dist/client.mjs" },
      contributes: {
        statusbar: [{ id: `${slug}-pill`, alignment: "right", label: slug }]
      },
      marketplace: {
        category: "workbench-tool",
        tags: ["插件", slug]
      }
    };
    writeFileSync(path.join(targetDir, "manifest.json"), JSON.stringify(manifest, null, 2) + "\n");
    writeFileSync(
      path.join(targetDir, "src/client.tsx"),
      `import React from "react";\nimport { defineClientPlugin } from "@codex-omni/plugin-sdk";\n\nexport default defineClientPlugin({\n  activate(ctx) {\n    ctx.ui.registerStatusbarItem({\n      id: "${slug}-pill",\n      alignment: "right",\n      tooltip: "${slug}",\n      component: () => <span>${slug}</span>\n    });\n  }\n});\n`
    );
  }

  console.log(`✓ Created ${kind} scaffold at ${path.relative(repoRoot, targetDir)}`);
}

async function main() {
  const [cmd = "list", ...rest] = process.argv.slice(2);
  const { flags, positional } = parseFlags(rest);

  if (cmd === "new") {
    scaffoldNew(positional[0], positional[1]);
    return;
  }

  if (cmd === "list") {
    const dirs = discoverAllExtensions();
    for (const dir of dirs) {
      const m = JSON.parse(readFileSync(path.join(repoRoot, dir, "manifest.json"), "utf8"));
      console.log(`${dir.padEnd(36)} ${m.id}@${m.version}  (${m.name})`);
    }
    console.log(`\nTotal: ${dirs.length} extensions`);
    return;
  }

  const targets = flags.changed
    ? discoverChangedExtensions(typeof flags.changed === "string" ? flags.changed : undefined)
    : positional.length > 0
      ? positional
      : discoverAllExtensions();

  if (targets.length === 0) {
    console.log("No target extensions matched.");
    return;
  }

  if (cmd === "check") {
    for (const dir of targets) {
      const res = await compileAndPack(dir);
      console.log(
        `✓ ${res.relDir.padEnd(34)} ${res.manifest.id}@${res.manifest.version} (${res.fileCount} files, ${res.archiveBuffer.length}B, sha256=${res.sha256.slice(0, 12)})`
      );
    }
    return;
  }

  if (cmd === "palette") {
    const dirs = positional.length ? positional : targets.filter(dir => dir.startsWith("themes/"));
    const outDir = path.resolve(repoRoot, typeof flags.out === "string" ? flags.out : "dist-packages");
    const palettes = new Map();
    for (const dir of dirs) {
      const { manifest } = await compileAndPack(dir);
      if (!manifest.contributes.themes.length) throw new Error(`${dir}: no theme found`);
      for (const { id, tokens } of manifest.contributes.themes) {
        const file = path.join(outDir, id.replace(/[^a-z0-9-]/gi, "-") + ".css");
        if (palettes.has(file)) throw new Error(`Duplicate theme palette: ${id}`);
        const css = paletteBlock(":root", tokens.light) + "\n\n" + paletteBlock(".dark", tokens.dark);
        palettes.set(file, css + "\n");
      }
    }
    mkdirSync(outDir, { recursive: true });
    for (const [file, css] of palettes) {
      writeFileSync(file, css);
      console.log(`✓ ${file}`);
    }
    return;
  }

  if (cmd === "pack") {
    const outDir = path.resolve(repoRoot, typeof flags.out === "string" ? flags.out : "dist-packages");
    mkdirSync(outDir, { recursive: true });
    const sums = [];
    for (const dir of targets) {
      const res = await compileAndPack(dir);
      const fileName = `${res.manifest.id.replace(/[^a-zA-Z0-9._-]/g, "_")}-${res.manifest.version}.omni-pkg`;
      const outPath = path.join(outDir, fileName);
      writeFileSync(outPath, res.archiveBuffer);
      const fileHash = execFileSync("sha256sum", [outPath], { encoding: "utf8" }).split(/\s+/)[0];
      sums.push(`${fileHash}  ${fileName}`);
      console.log(`✓ Packed ${path.relative(repoRoot, outPath)} (${res.archiveBuffer.length} bytes)`);
    }
    writeFileSync(path.join(outDir, "SHA256SUMS"), sums.join("\n") + "\n");
    return;
  }

  if (cmd === "publish") {
    const registry = String(
      typeof flags.registry === "string"
        ? flags.registry
        : process.env.OMNI_STUDIO_REGISTRY_URL || "http://127.0.0.1:8799"
    ).replace(/\/$/, "");
    const token = String(
      typeof flags.token === "string" ? flags.token : process.env.OMNI_STUDIO_PUBLISH_TOKEN || ""
    ).trim();
    if (!token) {
      throw new Error("Missing publish token: pass --token or set OMNI_STUDIO_PUBLISH_TOKEN");
    }

    for (const dir of targets) {
      const res = await compileAndPack(dir);
      const resp = await fetch(`${registry}/api/registry/publish`, {
        method: "POST",
        headers: {
          "content-type": "application/octet-stream",
          authorization: `Bearer ${token}`
        },
        body: new Uint8Array(res.archiveBuffer)
      });
      const text = await resp.text();
      if (!resp.ok) {
        throw new Error(`Publish ${res.manifest.id}@${res.manifest.version} failed (HTTP ${resp.status}): ${text}`);
      }
      console.log(`🚀 Published ${res.manifest.id}@${res.manifest.version} -> ${registry} (${res.archiveBuffer.length} bytes)`);
    }
    return;
  }

  if (cmd === "push") {
    const dir = positional[0];
    if (!dir) throw new Error("Usage: pnpm ext:push <dir> --host <url> [--token <devToken>]");
    const host = String(
      typeof flags.host === "string" ? flags.host : process.env.CODEX_OMNI_HOST_URL || "http://127.0.0.1:8791"
    ).replace(/\/$/, "");
    const token = String(
      typeof flags.token === "string" ? flags.token : process.env.CODEX_OMNI_PLUGIN_DEV_TOKEN || ""
    ).trim();
    const res = await compileAndPack(dir);
    const resp = await fetch(`${host}/api/plugins/_dev/hot-push`, {
      method: "PUT",
      headers: {
        "content-type": "application/octet-stream",
        ...(token ? { authorization: `Bearer ${token}` } : {})
      },
      body: new Uint8Array(res.archiveBuffer)
    });
    if (!resp.ok) {
      throw new Error(`Hot-push failed (HTTP ${resp.status}): ${await resp.text()}`);
    }
    console.log(`⚡ Hot-pushed ${res.manifest.id}@${res.manifest.version} -> ${host}`);
    return;
  }

  throw new Error(`Unknown command "${cmd}". Expected: list | check | pack | publish | push | new`);
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});

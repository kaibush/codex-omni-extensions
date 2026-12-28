#!/usr/bin/env node
/**
 * Links `@codex-omni/plugin-sdk` and `@omni-studio/packager` into `node_modules/`
 * so local development, TypeScript typechecking, Vitest tests, and GitHub Actions CI
 * all validate and package against the exact real Studio SDK & packager.
 *
 * Resolution order:
 * 1. `OMNI_STUDIO_SDK_ROOT` environment variable
 * 2. Sibling checkout `../codex-omni-studio`
 * 3. `.studio-sdk` (auto sparse-cloned from `OMNI_STUDIO_REPO_URL`)
 */
import { execFileSync } from "node:child_process";
import { existsSync, lstatSync, mkdirSync, rmSync, symlinkSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const defaultRepoUrl =
  process.env.OMNI_STUDIO_REPO_URL || "https://github.com/kaibush/codex-omni-studio.git";
const defaultRef = process.env.OMNI_STUDIO_REPO_REF || "main";

function hasSdkPackages(rootDir) {
  return (
    existsSync(path.join(rootDir, "packages/plugin-sdk/package.json")) &&
    existsSync(path.join(rootDir, "packages/packager/package.json"))
  );
}

function ensureBuilt(sdkRoot) {
  const sdkDist = path.join(sdkRoot, "packages/plugin-sdk/dist/index.js");
  const packDist = path.join(sdkRoot, "packages/packager/dist/index.js");
  if (existsSync(sdkDist) && existsSync(packDist)) return;

  console.log(`[sdk:sync] Building @codex-omni/plugin-sdk and @omni-studio/packager in ${sdkRoot}...`);
  const tscBin = path.join(repoRoot, "node_modules/.bin/tsc");
  const linkZod = path.join(sdkRoot, "packages/plugin-sdk/node_modules/zod");
  const localZod = path.join(repoRoot, "node_modules/zod");
  if (!existsSync(linkZod) && existsSync(localZod)) {
    mkdirSync(path.dirname(linkZod), { recursive: true });
    symlinkSync(localZod, linkZod, "dir");
  }
  const linkPackSdk = path.join(sdkRoot, "packages/packager/node_modules/@codex-omni/plugin-sdk");
  if (!existsSync(linkPackSdk)) {
    mkdirSync(path.dirname(linkPackSdk), { recursive: true });
    symlinkSync(path.join(sdkRoot, "packages/plugin-sdk"), linkPackSdk, "dir");
  }
  execFileSync(tscBin, ["-p", path.join(sdkRoot, "packages/plugin-sdk/tsconfig.json")], {
    stdio: "inherit"
  });
  execFileSync(tscBin, ["-p", path.join(sdkRoot, "packages/packager/tsconfig.json")], {
    stdio: "inherit"
  });
}

function resolveStudioRoot() {
  const envRoot = process.env.OMNI_STUDIO_SDK_ROOT?.trim();
  if (envRoot && hasSdkPackages(envRoot)) {
    return path.resolve(envRoot);
  }

  const siblingRoot = path.resolve(repoRoot, "../codex-omni-studio");
  if (hasSdkPackages(siblingRoot)) {
    return siblingRoot;
  }

  const cachedRoot = path.join(repoRoot, ".studio-sdk");
  if (!hasSdkPackages(cachedRoot)) {
    console.log(`[sdk:sync] Sparse-cloning SDK from ${defaultRepoUrl} (${defaultRef}) into .studio-sdk/...`);
    rmSync(cachedRoot, { recursive: true, force: true });
    execFileSync(
      "git",
      ["clone", "--depth=1", "--filter=blob:none", "--sparse", "--branch", defaultRef, defaultRepoUrl, cachedRoot],
      { stdio: "inherit" }
    );
    execFileSync(
      "git",
      ["-C", cachedRoot, "sparse-checkout", "set", "packages/plugin-sdk", "packages/packager", "tsconfig.base.json"],
      { stdio: "inherit" }
    );
  }
  return cachedRoot;
}

function linkPkg(targetDir, linkPath) {
  mkdirSync(path.dirname(linkPath), { recursive: true });
  try {
    lstatSync(linkPath);
    rmSync(linkPath, { recursive: true, force: true });
  } catch {
    // link does not exist yet
  }
  symlinkSync(targetDir, linkPath, "dir");
}

const sdkRoot = resolveStudioRoot();
ensureBuilt(sdkRoot);

linkPkg(
  path.join(sdkRoot, "packages/plugin-sdk"),
  path.join(repoRoot, "node_modules/@codex-omni/plugin-sdk")
);
linkPkg(
  path.join(sdkRoot, "packages/packager"),
  path.join(repoRoot, "node_modules/@omni-studio/packager")
);

console.log(`[sdk:sync] Linked @codex-omni/plugin-sdk & @omni-studio/packager from ${sdkRoot}`);

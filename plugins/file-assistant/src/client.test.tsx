import { EffectScope, OmniKernel, OmniPluginManifestSchema } from "@codex-omni/plugin-sdk";
import { readFileSync } from "node:fs";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import plugin, { ancestors, childrenOf, companionPath, exampleSource, localFolder, orderProjects, parentPath, previewText, resolvePath, tableRows } from "./client";

const manifest = OmniPluginManifestSchema.parse(JSON.parse(
  readFileSync(new URL("../manifest.json", import.meta.url), "utf8")
));
const first = { id: "a", name: "Alpha", path: "/a" };
const second = { id: "b", name: "Beta", path: "/b" };

it("puts the active workspace first without mutating the project service", () => {
  const list = [first, second];
  expect(orderProjects(list, second)).toEqual([second, first]);
  expect(orderProjects([first], second)).toEqual([second, first]);
  expect(orderProjects(list, null)).toEqual([first, second]);
  expect(list).toEqual([first, second]);
});

it("renders direct children once, directories first and numbers in natural order", () => {
  const file = (name: string, path = "src/" + name) => ({ name, path, isDir: false });
  expect(childrenOf("src", [
    file("10.ts"), file("2.ts"), file("2.ts"), { ...file("z"), isDir: true },
    file("nested/index"), file(".."), file("."), file("foo", "/foo"), file("README", "other/README")
  ]).map(item => item.name)).toEqual(["z", "2.ts", "10.ts"]);
  expect(childrenOf("", [file("根目录.md", "根目录.md")])).toHaveLength(1);
});

it("keeps relative breadcrumbs rooted, including spaces and non-Latin names", () => {
  expect(ancestors("")).toEqual([]);
  expect(ancestors("src/我的 组件/icons")).toEqual(["src", "src/我的 组件", "src/我的 组件/icons"]);
  expect(parentPath("src/我的 组件/icons")).toBe("src/我的 组件");
  expect(parentPath("src")).toBe("");
  expect(parentPath("")).toBe("");
});

it("preserves plain text and excludes binary and oversized previews", () => {
  const text = (content: string, encoding = "utf8") => previewText({ content, encoding });
  expect(text("中文\n<main>abc</main>", "UTF-8")).toEqual({ text: "中文\n<main>abc</main>" });
  expect(text("")).toEqual({ text: "" });
  expect(text("abc\0xyz")).toHaveProperty("message");
  expect(text("YWJj", "base64")).toHaveProperty("message");
  expect(text("x".repeat(524289))).toHaveProperty("message");
});

it("provides navigable examples with project-specific text when no filesystem is available", async () => {
  const source = exampleSource(second);
  expect(await source.listDirectory(second.id)).toContainEqual({ name: "src", path: "src", isDir: true });
  expect(await source.listDirectory(second.id, "src")).toContainEqual({ name: "components", path: "src/components", isDir: true });
  const files = await source.listDirectory(second.id, "src/components");
  expect((await source.readFile(second.id, files[0].path)).content).toContain("Beta");
  await expect(source.readFile(second.id, "missing")).rejects.toThrow();
});

it("tracks the current project, never navigates or writes and cleans up on disable", async () => {
  vi.useFakeTimers();
  const kernel = new OmniKernel({ enforcePermissions: true });
  const scope = new EffectScope("fixture");
  const overlay = () => <div>Host</div>;
  kernel.regions.mountBuiltin("shell.overlays", "@omni-builtin/overlays", scope, overlay);
  let active = second;
  const notify = new Set<() => void>();
  const subscribe = (fn: () => void) => { notify.add(fn); return () => { notify.delete(fn); }; };
  const openProject = vi.fn();
  const openInWorkbench = vi.fn();
  const readFile = vi.fn();
  const listDirectory = vi.fn();
  kernel.provideCoreService("omni.projects", { list: () => [first, second], getActive: () => active, subscribe });
  kernel.provideCoreService("omni.router", { openProject, subscribe });
  kernel.registerPlugin({ manifest, loader: () => plugin });
  try {
    await kernel.start();
    expect(manifest.permissions.sort()).toEqual(["ui:regions:wrap", "ui:workbench", "workspace:read"]);
    const Panel = kernel.regions.resolveRegion("shell.overlays").component!;
    const html = () => renderToStaticMarkup(<Panel/>);
    expect(html()).toContain("<div>Host</div>");
    expect(html()).not.toContain('role="dialog"');
    expect(await kernel.executeSlashCommand("/file-assistant")).toEqual({ open: true });
    expect(html()).toContain("示例文件");
    expect(html()).toContain("Beta · 当前项目");
    kernel.provideCoreService("omni.files", { openInWorkbench, listDirectory, readFile });
    await vi.advanceTimersByTimeAsync(1250);
    expect(html()).not.toContain("示例文件");
    active = first;
    notify.forEach(fn => fn());
    expect(html()).toContain("Alpha · 当前项目");
    expect(await kernel.executeCommand("file-assistant.toggle")).toEqual({ open: false });
    for (const spy of [openProject, openInWorkbench, listDirectory, readFile]) expect(spy).not.toHaveBeenCalled();
    await kernel.setPluginEnabled(manifest.id, false);
    expect(notify.size).toBe(0);
    expect(kernel.regions.resolveRegion("shell.overlays").component).toBe(overlay);
    expect(kernel.regions.getSlotItems("menu:header/more")).toHaveLength(0);
  } finally {
    await kernel.dispose();
    await scope.dispose();
    vi.useRealTimers();
  }
});

it("accepts relative and full paths inside the selected project", () => {
  expect(resolvePath("/docs/界面/index.html", "/docs/")).toBe("界面/index.html");
  expect(resolvePath("C:\\work\\ui\\page.html", "C:\\work")).toBe("ui/page.html");
  expect(resolvePath("../styles.css", "/app", "src/view")).toBe("src/styles.css");
  expect(resolvePath("/app", "/app")).toBe("");
  for (const path of ["../other", "/app2/page", "/app/../other", "/app/file\n"]) {
    expect(() => resolvePath(path, "/app")).toThrow();
  }
});

it("resolves local HTML assets from the referring file", () => {
  expect(companionPath("docs/a.html", "../lib/main.js?v=1")).toBe("lib/main.js");
  expect(companionPath("docs/a.css", "./星%20云.svg#sun")).toBe("docs/星 云.svg");
  for (const ref of ["../../main.js", "https://example.com/x", "//example.com/x", "/elsewhere", "#icon"]) {
    expect(companionPath("docs/a.html", ref)).toBeUndefined();
  }
});

it("keeps a user-selected directory separate from project services", async () => {
  const file = new File(["# Guide"], "guide.md");
  Object.defineProperty(file, "webkitRelativePath", { value: "My Folder/docs/guide.md" });
  const { project, source } = localFolder([file]);
  expect(project.name).toBe("My Folder");
  expect(await source.listDirectory(project.id)).toEqual([{ name: "docs", path: "docs", isDir: true }]);
  expect((await source.readFile(project.id, "docs/guide.md")).content).toBe("# Guide");
  await expect(source.readFile(project.id, "guide.md")).rejects.toThrow();
});

it("keeps quoted separators and multi-line text in table previews", () => {
  expect(tableRows('x,y\r\n"one,two","a""b\nc"\n', ",")).toEqual([["x", "y"], ["one,two", 'a"b\nc']]);
  expect(tableRows("a\tb\t", "\t")).toEqual([["a", "b", ""]]);
});

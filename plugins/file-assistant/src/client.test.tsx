import { EffectScope, OmniKernel, OmniPluginManifestSchema } from "@codex-omni/plugin-sdk";
import { readFileSync } from "node:fs";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import plugin, { ancestors, childrenOf, companionPath, exampleSource, orderProjects, parentPath, previewText, resolvePath, serverFilesystem, serverFilesystemBase, serverParent, tableRows } from "./client";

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
    expect(html()).toContain("选择服务器路径");
    expect(html()).not.toContain('type="file"');
    expect(html()).not.toContain("本机");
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

it("keeps server reads on the SDK asset's node and deployment prefix", async () => {
  const asset = "/omni/api/nodes/agent-a/api/plugins/official.file-assistant/assets/illustrations/cover.svg";
  const base = "/omni/api/nodes/agent-a/api/filesystem";
  expect(serverFilesystemBase(asset)).toBe(base);
  expect(serverFilesystemBase("/api/plugins/official.file-assistant/assets/cover.svg")).toBe("/api/filesystem");
  expect(serverFilesystem("/api/packages/example/assets/cover.svg", [])).toBeUndefined();
  const fetch = vi.fn(async (url: string) => {
    const route = new URL(url, "https://omni.example");
    if (route.pathname.endsWith("/browse")) return Response.json({ path: "/srv/我的 文档", parent: "/srv", roots: [{ name: "srv", path: "/srv" }],
      entries: [{ name: "guides", path: "/srv/我的 文档/guides", readable: true }] });
    if (route.pathname.endsWith("/meta")) return Response.json({ path: "/srv/我的 文档/guide.md", name: "guide.md", type: "file" });
    if (route.pathname.endsWith("/download")) return new Response("server image");
    return Response.json({ content: "# From agent A" });
  });
  vi.stubGlobal("fetch", fetch);
  try {
    const controller = new AbortController();
    const filesystem = serverFilesystem(asset, [], undefined, controller.signal)!;
    expect((await filesystem.browse("/srv/我的 文档")).filesListed).toBe(false);
    const source = filesystem.source("/srv/我的 文档");
    expect(await source.listDirectory("unused")).toEqual([{ name: "guides", path: "guides", isDir: true, readable: true }]);
    expect(await filesystem.inspectFile("/srv/我的 文档/guide.md")).toMatchObject({ name: "guide.md" });
    expect((await source.readFile("unused", "guide.md")).content).toBe("# From agent A");
    expect(await (await source.readBlob!("image.png")).text()).toBe("server image");
    expect(fetch).toHaveBeenCalledWith(base + "/file?path=" + encodeURIComponent("/srv/我的 文档/guide.md"), { method: "GET", credentials: "include", signal: controller.signal });
    for (const [url] of fetch.mock.calls) expect(url.startsWith(base + "/")).toBe(true);
    for (const path of ["../secret", "/srv/other/file", "guide.md\n"]) await expect(source.readFile("unused", path)).rejects.toThrow();
    const other = serverFilesystem(asset.replace("agent-a", "agent-b"), [])!;
    await other.source("/srv/我的 文档").readFile("unused", "guide.md");
    expect(fetch.mock.calls.at(-1)![0]).toContain("/nodes/agent-b/api/filesystem/");
  } finally { vi.unstubAllGlobals(); }
});

it("lists project files through the SDK and rebases them under a selected server folder", async () => {
  const projects = [{ id: "project", name: "Server project", path: "/srv/app" }];
  const files = {
    listDirectory: vi.fn(async () => [{ name: "guide.md", path: "docs/guide.md", isDir: false }, { name: "images", path: "docs/images", isDir: true }]),
    readFile: vi.fn()
  };
  const fetch = vi.fn(async () => Response.json({ path: "/srv/app/docs", parent: "/srv/app", roots: [], entries: [] }));
  vi.stubGlobal("fetch", fetch);
  try {
    const filesystem = serverFilesystem("/api/plugins/official.file-assistant/assets/cover.svg", projects, files)!;
    const directory = await filesystem.browse("/srv/app/docs");
    expect(directory.filesListed).toBe(true);
    expect(directory.entries).toContainEqual({ name: "guide.md", path: "/srv/app/docs/guide.md", isDir: false });
    expect(files.listDirectory).toHaveBeenCalledWith("project", "docs");
    expect(await filesystem.source("/srv/app/docs").listDirectory("unused")).toEqual([
      { name: "images", path: "images", isDir: true }, { name: "guide.md", path: "guide.md", isDir: false }
    ]);
    expect(fetch).toHaveBeenCalledTimes(1);
  } finally { vi.unstubAllGlobals(); }
});

it("reports server access errors without substituting example files", async () => {
  vi.stubGlobal("fetch", vi.fn(async () => Response.json({ message: "路径不在允许的根目录内" }, { status: 403 })));
  try {
    const filesystem = serverFilesystem("/api/plugins/official.file-assistant/assets/cover.svg", [])!;
    await expect(filesystem.browse("/private")).rejects.toThrow("路径不在允许的根目录内");
    await expect(filesystem.inspectFile("/private/file.md")).rejects.toThrow("路径不在允许的根目录内");
    await expect(filesystem.source("/private").readFile("unused", "file.md")).rejects.toThrow("路径不在允许的根目录内");
  } finally { vi.unstubAllGlobals(); }
  expect(serverParent("/guide.md")).toBe("/");
  expect(serverParent("/srv/我的 文档/guide.md")).toBe("/srv/我的 文档");
  expect(serverParent("C:\\work\\guide.md")).toBe("C:/work");
  expect(serverParent("C:/guide.md")).toBe("C:/");
});

it("keeps quoted separators and multi-line text in table previews", () => {
  expect(tableRows('x,y\r\n"one,two","a""b\nc"\n', ",")).toEqual([["x", "y"], ["one,two", 'a"b\nc']]);
  expect(tableRows("a\tb\t", "\t")).toEqual([["a", "b", ""]]);
});

import { type OmniTimelineEvent, type OmniSessionSummary, EffectScope, OmniKernel, OmniPluginManifestSchema, OmniServices } from "@codex-omni/plugin-sdk";
import { readFileSync } from "node:fs";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import plugin, { SessionMenu, applySessionAction, deletionNotice, forkSession, copySessionContent, defaultStyle, navigateAfterDeletion, normalizeStyle, orderedProjects, presets, quickProjects, readFavorites, sessionGroups } from "./client";

const manifest = OmniPluginManifestSchema.parse(JSON.parse(
  readFileSync(new URL("../manifest.json", import.meta.url), "utf8")
));

it("normalizes only known style values and clamps numeric controls", () => {
  expect(normalizeStyle(null)).toEqual(defaultStyle);
  expect(normalizeStyle({
    palette: -1, font: 3, transparency: "0%; } body {", radius: NaN, blur: Infinity, lines: "yes",
    size: 100, space: -3, highlight: 12.9, css: "body{}"
  })).toEqual({ ...defaultStyle, size: 18, space: 0, highlight: 13 });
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
    expect(manifest.permissions).toContain("workspace:read");
    expect(manifest.permissions).toContain("workspace:write");
    expect(manifest.optionalInject).toEqual(["omni.storage", "omni.projects", "omni.sessions", "omni.conversation", "omni.router"]);
    expect(injectCss).toHaveBeenCalledWith(expect.stringContaining(".omni-styled"));
    const Sidebar = kernel.regions.resolveRegion("shell.sidebar").component!;
    const Overlay = kernel.regions.resolveRegion("shell.overlays").component!;
    const html = () => renderToStaticMarkup(<Sidebar label="Project"/>);
    expect(html()).toContain("<aside>Project</aside>");
    expect(html()).toContain(saved ? "#e1f5ed" : "var(--sidebar, #ffffff)");
    if (!saved) expect(html()).toContain("var(--live-accent");
    expect(html()).toContain("--st-shadow:none");
    dark = true;
    await vi.advanceTimersByTimeAsync(420);
    expect(html()).toContain(saved ? "#142c29" : "var(--sidebar, #20232b)");
    expect(renderToStaticMarkup(<Overlay/>)).toContain("<div>Host</div>");
    expect(await kernel.executeSlashCommand("/sidebar-style")).toEqual({ open: true });
    const panel = renderToStaticMarkup(<Overlay/>);
    expect(panel).toContain('role="dialog"');
    for (const option of ["双栏目录", "项目岛", "时间流", "随主题", "磨砂玻璃", "柔和色块", "标准舒适"]) expect(panel).toContain(option);
    expect(panel).not.toContain("inset 3px 0");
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

it("migrates the former default to theme colors and respects explicit choices", () => {
  expect(normalizeStyle({ palette: 0, size: 16 })).toMatchObject({ follow: true, size: 16 });
  expect(normalizeStyle({ palette: 2, lines: true })).toMatchObject({ follow: false, lines: true });
  expect(normalizeStyle({ palette: 0, follow: false }).follow).toBe(false);
  expect(normalizeStyle({ surface: 12, selection: -2, density: NaN })).toEqual(defaultStyle);
});

it("defaults new and legacy installs to split and preserves valid layout choices", () => {
  expect(defaultStyle.layout).toBe("split");
  expect(normalizeStyle({ layout: "constructor" }).layout).toBe("split");
  expect(normalizeStyle({ palette: 2 }).layout).toBe("split");
  for (const layout of ["split", "island", "stream"]) {
    expect(normalizeStyle({ layout }).layout).toBe(layout);
  }
});

it("keeps favorites independent, deduplicates IDs and does not retain titles", () => {
  expect(readFavorites({ pins: ["a", "a", {}, 13, null, ""], stars: ["s", "s"], title: "text" }))
    .toEqual({ pins: ["a"], stars: ["s"] });
  expect(readFavorites(null)).toEqual({ pins: [], stars: [] });
});

it("respects custom shortcuts and host pins without losing the active project or mutating source order", () => {
  const projects = ["a", "b", "c", "d"].map(id => ({ id, name: id, path: "/", updatedAt: "", pinned: id === "c" }));
  const ordered = orderedProjects(projects, ["b", "missing"]);
  expect(ordered.map(p => p.id)).toEqual(["b", "c", "a", "d"]);
  expect(quickProjects(ordered, projects[3], 3).map(p => p.id)).toEqual(["b", "c", "d"]);
  expect(projects.map(p => p.id)).toEqual(["a", "b", "c", "d"]);
});

it("filters cross-project summaries, keeps running sessions first, and never duplicates archived or starred rows", () => {
  const names = new Map([["a", "工作台"], ["b", "Studio"]]);
  const now = new Date().toISOString();
  const sessions: OmniSessionSummary[] = ["s1", "s2", "s3", "s4", "s5"].map((id, i) => ({
    id, projectId: i < 3 ? "a" : "b", title: "预览 " + i, client: "codex", archived: i === 4,
    isRunning: i === 1, unread: i === 2 || i === 4, updatedAt: i === 3 ? "2020-01-01" : now
  }));
  const stars = new Set(["s3", "s5"]);
  const groups = (filter: Parameters<typeof sessionGroups>[4], query = "", island = false) =>
    sessionGroups(sessions, names, stars, island, filter, query).map(([k, items]) => [k, items.map(s => s.id)]);
  expect(groups("all")).toEqual([["正在运行", ["s2"]], ["今天", ["s1", "s3"]], ["更早", ["s4"]]]);
  expect(groups("all", " STUDIO ")).toEqual([["匹配的会话", ["s4"]]]);
  expect(groups("all", "预览 1")).toEqual([["匹配的会话", ["s2"]]]);
  expect(groups("all", "无结果")).toEqual([]);
  expect(groups("running")).toEqual([["正在运行", ["s2"]]]);
  expect(groups("unread")).toEqual([["今天", ["s3"]]]);
  expect(groups("starred")).toEqual([["今天", ["s3"]]]);
  expect(groups("archived", "Studio")).toEqual([["匹配的会话", ["s5"]]]);
  expect(groups("all", "", true)).toEqual([["星标", ["s3"]], ["最近会话", ["s1", "s2", "s4"]]]);
});

const session = (id: string, projectId = "a", archived = false): OmniSessionSummary => ({
  id, projectId, title: "对话 " + id, client: "codex", archived, isRunning: false, unread: false, updatedAt: new Date().toISOString()
});

it("validates names before writing and renames exactly the chosen conversation", async () => {
  const service = { rename: vi.fn(), setArchived: vi.fn(), removeMany: vi.fn() };
  const target = session("s1");
  for (const name of ["   ", "x".repeat(201)]) await expect(applySessionAction(service, "rename", [target], name)).rejects.toThrow();
  await expect(applySessionAction(service, "rename", [target, session("s2")], "名称")).rejects.toThrow();
  expect(service.rename).not.toHaveBeenCalled();
  expect(await applySessionAction(service, "rename", [target], "  服务器调试  ")).toEqual({ succeeded: [target], failed: [] });
  expect(service.rename).toHaveBeenCalledWith("s1", "服务器调试");
  expect(service.setArchived).not.toHaveBeenCalled();
  expect(service.removeMany).not.toHaveBeenCalled();
});

it("archives and restores through the SDK, without duplicate writes", async () => {
  const service = { rename: vi.fn(), setArchived: vi.fn(), removeMany: vi.fn() };
  const first = session("s1"), second = session("s2", "b");
  expect(await applySessionAction(service, "archive", [first, first, second])).toEqual({ succeeded: [first, second], failed: [] });
  expect(service.setArchived.mock.calls).toEqual([["s1", true], ["s2", true]]);
  await applySessionAction(service, "restore", [second]);
  expect(service.setArchived).toHaveBeenLastCalledWith("s2", false);
  expect(service.removeMany).not.toHaveBeenCalled();
});

it("retains only failed batch deletions for retry and preserves other projects", async () => {
  const first = session("s1"), second = session("s2", "b"), third = session("s3");
  const service = { rename: vi.fn(), setArchived: vi.fn(), removeMany: vi.fn(async (ids: string[]) => { if (ids[0] === "s2") throw new Error("节点离线"); }) };
  const result = await applySessionAction(service, "delete", [first, first, second, third]);
  expect(result).toEqual({ succeeded: [first, third], failed: [{ session: second, message: "节点离线" }] });
  expect(service.removeMany.mock.calls).toEqual([[["s1"]], [["s2"]], [["s3"]]]);
  service.removeMany.mockResolvedValue(undefined);
  await applySessionAction(service, "delete", result.failed.map(item => item.session));
  expect(service.removeMany.mock.calls.at(-1)).toEqual([["s2"]]);
  expect(service.rename).not.toHaveBeenCalled();
  expect(service.setArchived).not.toHaveBeenCalled();
  await expect(applySessionAction(service, "delete", [])).rejects.toThrow("请选择对话");
});

it("chunks confirmed purges, deduplicates IDs and reports only host-confirmed results", async () => {
  const targets = Array.from({ length: 201 }, (_, index) => session(String(index)));
  const removeMany = vi.fn(async (ids: string[], _options?: { purgeSource: boolean }) => ({
    deleted: ids.filter(id => id !== "1"), purgedFiles: 1, purgedBytes: 512, skippedSharedThreads: ids.includes("2") ? 1 : 0
  }));
  const service = { rename: vi.fn(), setArchived: vi.fn(), supportsPurgeSource: true, removeMany };
  const result = await applySessionAction(service, "delete", [...targets, targets[0]!], "", true);
  expect(removeMany.mock.calls.map(([ids, options]) => [ids.length, options])).toEqual([[200, { purgeSource: true }], [1, { purgeSource: true }]]);
  expect(result.failed).toEqual([{ session: targets[1], message: "宿主未确认删除" }]);
  expect(result.succeeded).toHaveLength(200);
  expect(deletionNotice(result)).toBe("已删除 200 条对话，清理了 2 个文件（1.0 KB），保留了 1 条共享记录");
  await applySessionAction(service, "delete", result.failed.map(item => item.session), "", true);
  expect(removeMany).toHaveBeenLastCalledWith(["1"], { purgeSource: true });
});

it("distinguishes retaining files, no files purged and missing confirmation without falling back", async () => {
  const target = session("one");
  const removeMany = vi.fn().mockResolvedValue({ deleted: ["one"], purgedFiles: 0, purgedBytes: 0, skippedSharedThreads: 0 });
  const service = { rename: vi.fn(), setArchived: vi.fn(), supportsPurgeSource: true, removeMany };
  expect(deletionNotice(await applySessionAction(service, "delete", [target], "", false))).toContain("本地数据已保留");
  expect(removeMany).toHaveBeenCalledWith(["one"], { purgeSource: false });
  expect(deletionNotice(await applySessionAction(service, "delete", [target], "", true))).toContain("未清理到本地文件");
  removeMany.mockResolvedValueOnce(undefined).mockRejectedValueOnce(new Error("节点离线"));
  for (const message of ["宿主未返回删除结果", "节点离线"]) {
    const result = await applySessionAction(service, "delete", [target], "", true);
    expect(result.succeeded).toEqual([]);
    expect(result.failed).toEqual([{ session: target, message }]);
  }
  service.supportsPurgeSource = false;
  await expect(applySessionAction(service, "delete", [target], "", true)).rejects.toThrow("不支持清理");
  expect(removeMany).toHaveBeenCalledTimes(4);
});

it("changes navigation only when the current conversation was deleted", () => {
  const first = session("s1"), next = session("s2"), other = session("other", "b"), archived = session("old", "a", true);
  const router = { openProject: vi.fn(), openSession: vi.fn() } as unknown as Parameters<typeof navigateAfterDeletion>[0]["router"];
  const data = { sessionId: "s1", projectId: "a", sessions: [first, other, archived, next], router };
  navigateAfterDeletion(data, [other]);
  expect(router.openSession).not.toHaveBeenCalled();
  navigateAfterDeletion(data, [first]);
  expect(router.openSession).toHaveBeenCalledWith("a", "s2");
  navigateAfterDeletion(data, [first, next]);
  expect(router.openProject).toHaveBeenCalledWith("a");
});

it.each([true, false])("enforces workspace write permission for session actions, granted=%s", async granted => {
  const kernel = new OmniKernel({ enforcePermissions: true });
  const service = { rename: vi.fn(), setArchived: vi.fn(), supportsPurgeSource: true, removeMany: vi.fn(async () => ({ deleted: ["s1"], purgedFiles: 1, purgedBytes: 15, skippedSharedThreads: 0 })) };
  kernel.provideCoreService("omni.sessions", service);
  kernel.registerPlugin({ manifest: { ...manifest, id: "test.session-actions", inject: [], optionalInject: [], permissions: granted ? manifest.permissions : manifest.permissions.filter(permission => permission !== "workspace:write") },
    loader: () => ({ activate(ctx) {
      ctx.commands.register({ id: "test.session-actions.delete", title: "Delete fixture", run: () => applySessionAction(ctx.get(OmniServices.JobsSessions), "delete", [session("s1")], "", true) });
    } }) });
  try {
    await kernel.start();
    const result = await kernel.executeCommand<Awaited<ReturnType<typeof applySessionAction>>>("test.session-actions.delete");
    if (granted) { expect(service.removeMany).toHaveBeenCalledWith(["s1"], { purgeSource: true }); expect(result.failed).toHaveLength(0); }
    else { expect(service.removeMany).not.toHaveBeenCalled(); expect(result.failed).toHaveLength(1); }
  } finally { await kernel.dispose(); }
});

it("copies the clicked session ID without loading messages and only loads the requested conversation for text", async () => {
  const writeText = vi.fn();
  vi.stubGlobal("navigator", { clipboard: { writeText } });
  const events = [
    { id: "1", kind: "user", content: "  问题  ", createdAt: "" },
    { id: "2", kind: "tool_result", content: "工具输出", createdAt: "" },
    { id: "3", kind: "reasoning", content: "说明", createdAt: "" },
    { id: "4", kind: "assistant", content: "答案", createdAt: "" },
    { id: "5", kind: "assistant", content: "  ", createdAt: "" }
  ] satisfies OmniTimelineEvent[];
  const reader = { loadEvents: vi.fn(async () => events), getEvents: vi.fn() };
  const target = session("other", "b", true);
  try {
    await copySessionContent("id", target, undefined);
    expect(writeText).toHaveBeenCalledWith("other");
    await copySessionContent("copy", target, reader);
    expect(reader.loadEvents.mock.calls).toEqual([["other"]]);
    expect(reader.getEvents).not.toHaveBeenCalled();
    expect(writeText).toHaveBeenLastCalledWith("## 用户\n\n问题\n\n## 推理\n\n说明\n\n## 助手\n\n答案");
  } finally { vi.unstubAllGlobals(); }
});

it("does not copy the active conversation when another session is empty or unavailable", async () => {
  const getEvents = vi.fn(() => []);
  await expect(copySessionContent("copy", session("empty"), { getEvents })).rejects.toThrow("没有可用的消息");
  expect(getEvents).toHaveBeenCalledWith("empty");
  await expect(copySessionContent("copy", session("other"), undefined)).rejects.toThrow("无法读取");
  const loadEvents = vi.fn().mockRejectedValue(new Error("节点离线"));
  await expect(copySessionContent("copy", session("offline"), { loadEvents, getEvents })).rejects.toThrow("节点离线");
  expect(getEvents).toHaveBeenCalledOnce();
});

it.each([true, false])("renders the session menu with state-aware actions and an optional conversation service, archived=%s", archived => {
  const noop = () => {};
  const target = session("target", "b", archived);
  const render = (canWrite: boolean, canReadContent: boolean) => renderToStaticMarkup(
    <SessionMenu anchor={{ id: target.id, trigger: {} as HTMLButtonElement }} host={{} as HTMLElement}
      session={target} canWrite={canWrite} starred={archived} canReadContent={canReadContent}
      fork={noop} supportsFork={canWrite} forking={false} dismiss={noop} start={noop} toggleStar={noop} copy={noop} openNative={noop}/>
  );
  const labels = (html: string) => [...html.matchAll(/<\/svg>([^<]+)<\/button>/g)].map(match => match[1]);
  expect(labels(render(true, true))).toEqual([
    "从此处分叉", "重命名", archived ? "取消星标" : "星标", "复制对话",
    "复制 Session ID", "在原版侧栏打开", "删除对话"
  ]);
  const limited = render(false, false);
  expect(limited.match(/disabled=""/g)).toHaveLength(3);
  expect(labels(limited)).toContain("复制 Session ID");
  expect(limited).not.toContain("复制对话");
  expect(limited).not.toContain("导出");
  expect(limited).not.toContain("归档");
});

it("never creates a blank session on a host without explicit fork support", () => {
  const create = vi.fn();
  expect(() => forkSession({ create }, session("source"))).toThrow("原版菜单");
  expect(create).not.toHaveBeenCalled();
});

it.each([true, false])("forks only the chosen session in its own project with workspace write permission=%s", async granted => {
  const kernel = new OmniKernel({ enforcePermissions: true });
  const create = vi.fn(async () => session("fork", "b"));
  kernel.provideCoreService("omni.sessions", { supportsFork: true, create, getActive: () => session("active", "a") });
  kernel.registerPlugin({ manifest: { ...manifest, id: "test.fork", inject: [], optionalInject: [],
    permissions: manifest.permissions.filter(permission => granted || permission !== "workspace:write") },
    loader: () => ({ activate(ctx) {
      ctx.commands.register({ id: "test.fork.create", title: "Fork", run: () => forkSession(ctx.get(OmniServices.JobsSessions), session("source", "b")) });
    } }) });
  try {
    await kernel.start();
    if (granted) {
      await expect(kernel.executeCommand("test.fork.create")).resolves.toMatchObject({ id: "fork", projectId: "b" });
      expect(create.mock.calls).toEqual([["b", { forkFromSessionId: "source" }]]);
    } else {
      await expect(kernel.executeCommand("test.fork.create")).rejects.toThrow("workspace:write");
      expect(create).not.toHaveBeenCalled();
    }
  } finally { await kernel.dispose(); }
});

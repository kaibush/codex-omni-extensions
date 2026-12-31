import React, { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import type { OmniConversationService, OmniTimelineEvent, OmniPluginContext, OmniProjectSummary, OmniSessionSummary, OmniSessionsService, OmniRouterService } from "@codex-omni/plugin-sdk";
import {
  Activity, ArrowUpRight, Blocks, BookOpen, Boxes, ChevronDown, ChevronsUpDown, CodeXml, Columns2, Database,
  Flame, FolderSearch, GalleryHorizontalEnd, History, LayoutGrid, Mail, PanelsTopLeft, Pin, Search, Shapes, Star,
  Archive, ArchiveRestore, Check, Copy, GitFork, Eye, EyeOff, FolderOpen, ListChecks, MessageSquare, MoreHorizontal, Palette, Pencil, RotateCcw, Trash2, X } from "lucide-react";
import { defineClientPlugin, OmniServices } from "@codex-omni/plugin-sdk";

const palettes = [
  { name: "瓷白", light: "#ffffff", dark: "#1d2026", ink: "#565e75", glow: "#b7bfd9" },
  { name: "雾蓝", light: "#e3efff", dark: "#172338", ink: "#3463b8", glow: "#90bcff" },
  { name: "青竹", light: "#e1f5ed", dark: "#142c29", ink: "#147467", glow: "#79dcca" },
  { name: "暖杏", light: "#ffefda", dark: "#35251e", ink: "#a45123", glow: "#ffb97e" }
];
const fonts = [
  { name: "跟随", css: "inherit" },
  { name: "宋体", css: '"Songti SC","Noto Serif CJK SC",serif' },
  { name: "等宽", css: 'ui-monospace,"SFMono-Regular",Consolas,monospace' }
];
const sliders = [
  ["transparency", "透明度", 0, 90, "%"],
  ["blur", "毛玻璃", 0, 32, "px"],
  ["radius", "圆角", 0, 20, "px"],
  ["size", "字号", 11, 18, "px"],
  ["space", "行间距", 0, 12, "px"],
  ["highlight", "选中高亮", 0, 40, "%"]
] as const;

const choices = {
  surface: ["跟随主题", "贴边停靠", "悬浮卡片", "磨砂玻璃", "工业控制台", "极简隐线"],
  selection: ["柔和色块", "胶囊分段", "底部下划线", "方角分栏"],
  density: ["紧凑高密", "标准舒适"]
};
const layouts = {
  split: { name: "双栏目录", hint: "常用项目与目录分组", Icon: Columns2 },
  island: { name: "项目岛", hint: "专注当前项目", Icon: GalleryHorizontalEnd },
  stream: { name: "时间流", hint: "按时间查看跨项目会话", Icon: History }
};
type Layout = keyof typeof layouts;
const layoutKeys = Object.keys(layouts) as Layout[];
type Choice = keyof typeof choices;
type Style = Record<(typeof sliders)[number][0] | Choice, number> & { palette: number; font: number; lines: boolean; follow: boolean; layout: Layout };
const defaults = { layout: "split" as const, follow: false, surface: 3, selection: 0, density: 1 };
export const presets: Style[] = [
  { ...defaults, palette: 0, font: 0, transparency: 36, blur: 20, radius: 12, size: 13, space: 4, highlight: 14, lines: false },
  { ...defaults, palette: 1, font: 0, transparency: 26, blur: 16, radius: 10, size: 13, space: 3, highlight: 16, lines: false },
  { ...defaults, palette: 2, font: 0, transparency: 30, blur: 24, radius: 15, size: 14, space: 5, highlight: 15, lines: false },
  { ...defaults, palette: 3, font: 1, transparency: 18, blur: 12, radius: 7, size: 14, space: 6, highlight: 12, lines: false }
];

export const defaultStyle: Style = { ...presets[0], follow: true, transparency: 18 };

export function normalizeStyle(data: unknown): Style {
  const raw = (data && typeof data === "object" ? data : {}) as Partial<Style>;
  const result = { ...defaultStyle };
  for (const [key, , min, max] of sliders) {
    const value = raw[key];
    if (typeof value === "number" && Number.isFinite(value)) result[key] = Math.max(min, Math.min(max, Math.round(value)));
  }
  for (const key of ["palette", "font", "surface", "selection", "density"] as const) {
    const value = raw[key];
    if (typeof value === "number" && Number.isInteger(value) && value >= 0 && value < (key === "font" ? fonts : key === "palette" ? palettes : choices[key]).length) result[key] = value;
  }
  if (raw.layout && layoutKeys.includes(raw.layout)) result.layout = raw.layout;
  // Pre-1.1 preferences used palette zero as the implicit default.
  result.follow = typeof raw.follow === "boolean" ? raw.follow : result.palette === 0;
  if (typeof raw.lines === "boolean") result.lines = raw.lines;
  return result;
}

function variables(s: Style, dark: boolean) {
  const palette = palettes[s.palette];
  // Inherit theme variables so switching themes takes effect even when polarity is unchanged.
  const fallback = dark ? "#20232b" : "#ffffff";
  const foreground = "var(--sidebar-foreground, var(--foreground, " + (dark ? "#f1f2f6" : "#252932") + "))";
  const surface = s.follow
    ? "color-mix(in srgb, var(--sidebar, " + fallback + ") 72%, var(--background, " + fallback + "))"
    : dark ? palette.dark : palette.light;
  const ink = s.follow
    ? "color-mix(in srgb, var(--live-accent, var(--primary, " + foreground + ")) 76%, " + foreground + ")"
    : dark ? palette.glow : palette.ink;
  const compact = s.density === 0;
  const frosted = s.surface === 3;
  const background = ["revert", "var(--st-surface)", "var(--st-fill)", "var(--st-fill)",
    "var(--st-surface)", "transparent"][s.surface];
  const focus = s.selection === 2 ? "transparent" : "var(--st-focus)";
  const rule = s.selection === 2 && s.highlight ? "inset 0 -2px var(--st-ink)" : "none";
  return {
    "--st-fg": foreground,
    "--st-paper": dark ? "#20252a" : "#ffffff",
    "--st-bg-panel": background,
    "--st-filter": frosted ? "var(--st-blur)" : "none",
    "--st-active": focus,
    "--st-shadow": rule,
    "--st-height": compact ? "27px" : "36px",
    "--st-padding": compact ? "1px" : "5px",
    "--st-ink": ink,
    "--st-surface": surface,
    "--st-fill": "color-mix(in srgb, var(--st-surface) " + (100 - s.transparency) + "%, transparent)",
    "--st-blur": "blur(" + s.blur + "px)",
    "--st-radius": s.selection === 1 ? "999px" : s.selection >= 2 ? "2px" : s.radius + "px",
    "--st-size": s.size + "px",
    "--st-space": (compact ? Math.min(2, s.space) : s.space) + "px",
    "--st-font": s.surface === 4 ? fonts[2].css : fonts[s.font].css,
    "--st-focus": "color-mix(in srgb, var(--st-ink) " + s.highlight + "%, transparent)",
    "--st-rule": s.lines ? "color-mix(in srgb, var(--st-ink) 20%, transparent)" : "transparent"
  } as React.CSSProperties;
}

// Scoped appearance rules for the built-in tree and the plugin views.
const sidebarCss = `
.omni-styled[data-styled]:not([data-styled="0"]) aside {
  background:var(--st-bg-panel) !important;
  -webkit-backdrop-filter:var(--st-filter);
  backdrop-filter:var(--st-filter);
  border-inline-color:transparent !important;
  box-shadow:none !important;
}
.omni-styled[data-styled="2"]:not([data-styled="0"]) aside {
  margin:8px; border-radius:18px !important;
  box-shadow:0 4px 22px #14233718 !important;
}
.omni-styled[data-styled="4"]:not([data-styled="0"]) aside {
  border-radius:0 !important;
  background:color-mix(in srgb,var(--st-ink) 12%,var(--st-surface)) !important;
}
.omni-styled[data-styled] aside {
  scrollbar-color:color-mix(in srgb,var(--st-ink) 30%, transparent) transparent;
  scrollbar-width:thin;
}
.omni-styled aside [role="group"] { border-inline-start:0 !important; padding-inline-start:0 !important }
.omni-styled aside .project-row,
.omni-styled aside .session-row,
.omni-styled aside > div > button:has(> span):not([aria-label]) {
  font-size:var(--st-size) !important; font-family:var(--st-font) !important;
  border-radius:var(--st-radius) !important;
  margin-block:var(--st-space) !important;
  min-height:var(--st-height) !important;
  padding-block:var(--st-padding) !important;
}
.omni-styled aside .project-row button[title] > span:nth-child(2),
.omni-styled aside .session-row button[title] > span > span:first-child > span,
.omni-styled aside > div > button:not([aria-label]) > span:first-of-type { font-size:var(--st-size) !important; font-family:var(--st-font) !important }
.omni-styled aside > div > button:has(> svg):not([aria-label]),
.omni-styled aside .project-row { border-block-end:1px solid var(--st-rule); height:auto !important }
.omni-styled aside .session-row > button,
.omni-styled aside .project-row > button { margin-block:0 !important; min-height:0 }
.omni-styled aside .session-row:hover,
.omni-styled aside .project-row:hover,
.omni-styled aside button:not([aria-label]):hover { background-color:color-mix(in srgb,var(--st-ink) 7%, transparent) !important }
.omni-styled[data-styled] aside .session-row.is-active-session,
.omni-styled[data-styled] aside button.active,
.omni-styled[data-styled] aside [aria-current="page"] {
  background:var(--st-active) !important;
  box-shadow:var(--st-shadow) !important;
  color:var(--st-ink) !important;
}
`;

type Project = OmniProjectSummary;
type Session = OmniSessionSummary;
type Workspace = {
  projects: Project[];
  sessions: Session[];
  projectId: string | null;
  sessionId: string | null;
  router: OmniRouterService;
  sessionService: OmniSessionsService & ForkService & DeletionService;
  conversation: OmniConversationService | undefined;
  canWrite: boolean;
};
type Favorites = { pins: string[]; stars: string[] };
type FavoriteKey = keyof Favorites;
export function readFavorites(data: unknown): Favorites {
  const raw = data as Partial<Favorites> | null;
  const ids = (value: unknown) => Array.isArray(value)
    ? [...new Set(value.filter((id): id is string => typeof id === "string" && !!id))] : [];
  return { pins: ids(raw?.pins), stars: ids(raw?.stars) };
}

export function orderedProjects(projects: Project[], pins: string[]) {
  const rank = new Map(pins.map((id, i) => [id, i]));
  const order = (p: Project) => rank.get(p.id) ?? (pins.length + (p.pinned ? 0 : 1));
  return [...projects].sort((a, b) => order(a) - order(b));
}
export function quickProjects(projects: Project[], current: Project, limit: number) {
  if (limit <= 0) return [];
  const visible = projects.slice(0, limit);
  if (!visible.includes(current)) visible[limit - 1] = current;
  return visible;
}
const filters = [
  { key: "running", label: "运行中", Icon: Activity },
  { key: "unread", label: "未读", Icon: Mail },
  { key: "starred", label: "星标", Icon: Star }
] as const;
type Filter = "all" | "archived" | (typeof filters)[number]["key"];
function matches(s: Session, filter: Filter, stars: Set<string>) {
  return filter === "all" || (filter === "archived" ? s.archived : filter === "running" ? s.isRunning : filter === "unread" ? s.unread : stars.has(s.id));
}
const timestamp = (value: string) => Date.parse(value) || 0;
function dateLabel(value: string, group = false, now = new Date()) {
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return group ? "最近" : value;
  if (date.toDateString() === now.toDateString()) return group ? "今天" :
    date.toLocaleTimeString("zh-CN", { hour: "2-digit", minute: "2-digit", hour12: false });
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (date.toDateString() === yesterday.toDateString()) return "昨天";
  return group ? "更早" : (date.getMonth() + 1) + "/" + date.getDate();
}
export function sessionGroups(sessions: Session[], names: Map<string, string>, stars: Set<string>,
  island: boolean, filter: Filter, query: string) {
  const groups = new Map<string, Session[]>();
  const term = query.trim().toLowerCase();
  const now = new Date();
  for (const s of sessions) {
    if (s.archived !== (filter === "archived") || !matches(s, filter, stars)) continue;
    if (term && ![s.title, names.get(s.projectId), s.model, s.client].some(v => v?.toLowerCase().includes(term))) continue;
    const key = term ? "匹配的会话" : island ? (stars.has(s.id) ? "星标" : "最近会话") :
      s.isRunning ? "正在运行" : dateLabel(s.updatedAt, true, now);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(s);
  }
  const order = ["匹配的会话", "星标", "最近会话", "正在运行", "今天", "昨天", "最近", "更早"];
  return [...groups].sort(([a], [b]) => order.indexOf(a) - order.indexOf(b));
}

type SessionAction = "rename" | "archive" | "restore" | "delete";
const actionLabels: Record<SessionAction, string> = { rename: "重命名", archive: "归档", restore: "恢复归档", delete: "删除" };
type Cleanup = { purgedFiles: number; purgedBytes: number; skippedSharedThreads: number };
// Legacy hosts only implement removeMany(ids) and return no cleanup information.
type DeletionService = {
  readonly supportsPurgeSource?: boolean;
  removeMany(ids: string[], options?: { purgeSource: boolean }): Promise<void | (Cleanup & { deleted: string[] })>;
};
type ActionResult = { succeeded: Session[]; failed: { session: Session; message: string }[]; cleanup?: Cleanup };
export async function applySessionAction(service: Pick<OmniSessionsService, "rename" | "setArchived"> & DeletionService,
  action: SessionAction, targets: Session[], title = "", purgeSource = false): Promise<ActionResult> {
  const unique = [...new Map(targets.map(session => [session.id, session])).values()];
  if (!unique.length) throw new Error("请选择对话");
  if (action === "rename" && (unique.length !== 1 || !title.trim() || title.trim().length > 200)) throw new Error("请输入 1 到 200 字的对话名称");
  const result: ActionResult = { succeeded: [], failed: [] };
  if (action === "delete" && service.supportsPurgeSource === true) {
    const cleanup = { purgedFiles: 0, purgedBytes: 0, skippedSharedThreads: 0 };
    // The host accepts at most 200 IDs and checks shared threads after each batch.
    for (let start = 0; start < unique.length; start += 200) {
      const batch = unique.slice(start, start + 200);
      try {
        const response = await service.removeMany(batch.map(session => session.id), { purgeSource });
        if (!response) throw new Error("宿主未返回删除结果");
        const deleted = new Set(response.deleted);
        for (const session of batch) {
          if (deleted.has(session.id)) result.succeeded.push(session);
          else result.failed.push({ session, message: "宿主未确认删除" });
        }
        cleanup.purgedFiles += response.purgedFiles;
        cleanup.purgedBytes += response.purgedBytes;
        cleanup.skippedSharedThreads += response.skippedSharedThreads;
      } catch (error) {
        const message = error instanceof Error ? error.message : "删除失败";
        for (const session of batch) result.failed.push({ session, message });
      }
    }
    if (purgeSource) result.cleanup = cleanup;
    return result;
  }
  if (action === "delete" && purgeSource) throw new Error("当前宿主不支持清理本地数据");
  for (const session of unique) {
    try {
      if (action === "rename") await service.rename(session.id, title.trim());
      else if (action === "delete") await service.removeMany([session.id]);
      else await service.setArchived(session.id, action === "archive");
      result.succeeded.push(session);
    } catch (error) { result.failed.push({ session, message: error instanceof Error ? error.message : "操作失败" }); }
  }
  return result;
}
export function deletionNotice({ succeeded, cleanup }: ActionResult) {
  const parts = ["已删除 " + succeeded.length + " 条对话"];
  if (!cleanup) parts.push("本地数据已保留");
  else {
    const { purgedFiles, purgedBytes, skippedSharedThreads } = cleanup;
    if (purgedFiles) {
      const size = purgedBytes < 1024 ? purgedBytes + " B" : purgedBytes < 1048576 ? (purgedBytes / 1024).toFixed(1) + " KB" : (purgedBytes / 1048576).toFixed(1) + " MB";
      parts.push("清理了 " + purgedFiles + " 个文件（" + size + "）");
    }
    if (skippedSharedThreads) parts.push("保留了 " + skippedSharedThreads + " 条共享记录");
    if (!purgedFiles && !skippedSharedThreads) parts.push("未清理到本地文件");
  }
  return parts.join("，");
}
export function navigateAfterDeletion(data: Pick<Workspace, "sessionId" | "sessions" | "router" | "projectId">, removed: Session[]) {
  if (!removed.some(session => session.id === data.sessionId)) return;
  const ids = new Set(removed.map(session => session.id));
  const projectId = removed.find(session => session.id === data.sessionId)!.projectId;
  const next = data.sessions.find(session => session.projectId === projectId && !session.archived && !ids.has(session.id));
  if (next) data.router.openSession(next.projectId, next.id);
  else data.router.openProject(projectId);
}

function SessionActionDialog({ action, targets, data, complete, close }: {
  action: SessionAction; targets: Session[]; data: Workspace; complete: (result: ActionResult) => void; close: () => void;
}) {
  const [remaining, setRemaining] = useState(targets);
  const supportsPurge = data.sessionService.supportsPurgeSource === true;
  const canPurge = supportsPurge && remaining.some(session => session.client === "codex");
  const [purgeSource, setPurgeSource] = useState(canPurge);
  const [title, setTitle] = useState(targets[0]?.title || "新对话");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const alive = useRef(true);
  const locked = useRef(false);
  const dialog = useRef<HTMLFormElement>(null);
  useEffect(() => {
    alive.current = true;
    dialog.current?.querySelector<HTMLElement>(action === "rename" ? "input" : "[data-cancel]")?.focus();
    return () => { alive.current = false; };
  }, []);
  async function submit() {
    if (locked.current || !data.canWrite) return;
    locked.current = true; setBusy(true); setMessage("");
    try {
      const result = await applySessionAction(data.sessionService, action, remaining, title, canPurge && purgeSource);
      if (!alive.current) return;
      complete(result);
      if (!result.failed.length) { close(); return; }
      setRemaining(result.failed.map(item => item.session));
      setMessage(result.failed.map(item => (item.session.title || "新对话") + "：" + item.message).join("；"));
    } catch (error) { if (alive.current) setMessage(error instanceof Error ? error.message : "操作失败"); }
    finally { locked.current = false; if (alive.current) setBusy(false); }
  }
  return <form ref={dialog} className="st-pop st-manage" role="dialog" aria-label={actionLabels[action] + "对话"} aria-busy={busy}
    onSubmit={e => { e.preventDefault(); void submit(); }} onKeyDown={e => {
      e.stopPropagation();
      if (e.key === "Escape") { e.preventDefault(); if (!busy) close(); }
      if (e.key === "Tab") {
        const items = [...e.currentTarget.querySelectorAll<HTMLElement>("button:not(:disabled),input:not(:disabled)")];
        if (e.shiftKey && document.activeElement === items[0]) { e.preventDefault(); items.at(-1)?.focus(); }
        else if (!e.shiftKey && document.activeElement === items.at(-1)) { e.preventDefault(); items[0]?.focus(); }
      }
    }}>
    <div className="st-title">{actionLabels[action]}对话 <small>{remaining.length} 条</small></div>
    <ul className="st-action-targets">{remaining.slice(0, 8).map(session => <li key={session.id} title={session.title}>{session.title || "新对话"}</li>)}
      {remaining.length > 8 && <li>以及另外 {remaining.length - 8} 条对话</li>}</ul>
    {action === "rename" && <label className="st-rename">对话名称<input autoComplete="off" aria-label="对话名称" required maxLength={200} disabled={busy}
      value={title} onChange={e => setTitle(e.target.value)}/></label>}
    {action === "delete" && <>
      <p className="st-delete-note">删除后无法恢复。{remaining.some(session => session.isRunning) && "运行中的任务也会停止。"}</p>
      {canPurge && <label className="st-purge"><input type="checkbox" checked={purgeSource} disabled={busy}
        onChange={event => setPurgeSource(event.target.checked)}/>同时删除本地数据</label>}
      <p className="st-delete-note">{!supportsPurge ? "当前宿主仅删除工作台记录，本地数据会保留。"
        : canPurge && purgeSource ? "清理 Codex 本地对话文件（JSONL）等数据。其他对话仍在使用的记录会保留。"
        : "仅删除工作台记录，本地数据会保留。"}</p>
    </>}
    {message && <p className="st-action-error" role="alert">{message}</p>}
    <div className="st-action-footer"><button type="button" data-cancel="" disabled={busy} onClick={close}>取消</button>
      <button type="submit" className={action === "delete" ? "st-danger" : undefined} disabled={busy || !data.canWrite || (action === "rename" && !title.trim())}>
        {busy ? "正在" + actionLabels[action] + "…" : message ? "重试失败项" : action === "rename" ? "保存名称" : "确认" + actionLabels[action]}
      </button></div>
  </form>;
}

// Use the semantic sidebar in our SDK wrapper. Its own scroll area keeps native
// sizing, resize handles, drawer positioning and collapse behavior. A compact
// preview may scroll the aside itself. Unknown layouts are left untouched.
type Surface = { aside: HTMLElement; scroll: HTMLElement; drawer: boolean };
function useSurface(root: React.RefObject<HTMLDivElement | null>, enabled: boolean) {
  const [surface, setSurface] = useState<Surface | null>(null);
  useEffect(() => {
    const host = root.current;
    if (!host || !enabled) { setSurface(null); return; }
    let aside: HTMLElement | null = null;
    function measure() {
      let scroll: HTMLElement | undefined;
      if (aside && aside.clientWidth >= 150) {
        const scrollable = (el: HTMLElement) => /auto|scroll/.test(getComputedStyle(el).overflowY);
        scroll = Array.from(aside.children).find((el): el is HTMLElement =>
          el instanceof HTMLElement && !el.matches(".st-rail,.st-pop,.st-nav") && scrollable(el) && Number(getComputedStyle(el).flexGrow) > 0);
        if (!scroll && scrollable(aside)) scroll = aside;
      }
      const next = aside && scroll ? { aside, scroll, drawer: getComputedStyle(aside).position === "fixed" } : null;
      setSurface(prev => prev?.aside === next?.aside && prev?.scroll === next?.scroll && prev?.drawer === next?.drawer ? prev : next);
    }
    const resize = new ResizeObserver(measure);
    const children = new MutationObserver(measure);
    function attach() {
      resize.disconnect();
      children.disconnect();
      aside = host!.querySelector("aside");
      if (aside) {
        resize.observe(aside);
        children.observe(aside, { childList: true });
      }
      measure();
    }
    const observer = new MutationObserver(attach);
    observer.observe(host, { childList: true });
    attach();
    return () => { observer.disconnect(); resize.disconnect(); children.disconnect(); };
  }, [enabled, root]);
  return enabled ? surface : null;
}

function useWorkspace(ctx: OmniPluginContext, enabled: boolean) {
  const [value, setValue] = useState<Workspace | null>(null);
  useEffect(() => {
    if (!enabled || !ctx.hasPermission("workspace:read")) { setValue(null); return; }
    let release: Array<() => unknown> = [];
    let frame = 0;
    let retry = 0;
    const detach = () => { release.splice(0).forEach(off => off()); };
    function connect() {
      if (ctx.scope.isDisposed) return;
      detach();
      const projects = ctx.optional(OmniServices.Projects);
      const sessions = ctx.optional(OmniServices.JobsSessions);
      const router = ctx.optional(OmniServices.Router);
      if (!projects || !sessions || !router) { setValue(null); return; }
      const refresh = () => {
        if (ctx.scope.isDisposed) return;
        window.clearTimeout(retry);
        const list = projects.list();
        // During workspace startup the SDK can still be serving an empty snapshot.
        if (!list.length) { setValue(null); retry = window.setTimeout(connect, 1500); return; }
        const all = list.flatMap(p => sessions.listByProject(p.id, { includeArchived: true }));
        all.sort((a, b) => timestamp(b.updatedAt) - timestamp(a.updatedAt));
        setValue({ projects: list, sessions: all, router, sessionService: sessions, conversation: ctx.optional(OmniServices.Conversation), canWrite: ctx.hasPermission("workspace:write"), projectId: router.activeProjectId ?? projects.getActive()?.id ?? null,
          sessionId: router.activeSessionId });
      };
      const schedule = () => { cancelAnimationFrame(frame); frame = requestAnimationFrame(refresh); };
      release = [projects.subscribe(schedule), sessions.subscribe(schedule), router.subscribe(schedule)];
      refresh();
    }
    frame = requestAnimationFrame(connect);
    return () => { cancelAnimationFrame(frame); window.clearTimeout(retry); detach(); };
  }, [ctx, enabled]);
  return enabled ? value : null;
}

const symbols = [CodeXml, PanelsTopLeft, Blocks, BookOpen, Boxes, Shapes, Flame, Database];
const hues = ["#548481", "#927ab7", "#c08241", "#638ebd", "#639279", "#b47284", "#c07649", "#75869d"];
function ProjectMark({ project }: { project: Project }) {
  const hash = [...project.name].reduce((v, c) => (v * 31 + c.codePointAt(0)!) >>> 0, 0);
  const index = ((hash ^ (hash >>> 16)) >>> 0) % symbols.length;
  const Symbol = symbols[index];
  return <span className="st-mark" style={{ "--hue": hues[index] } as React.CSSProperties}><Symbol size={16}/></span>;
}
function highlighted(text: string, query: string) {
  const term = query.trim();
  const start = text.toLowerCase().indexOf(term.toLowerCase());
  if (!term || start < 0) return text;
  return <>{text.slice(0, start)}<mark>{text.slice(start, start + term.length)}</mark>{text.slice(start + term.length)}</>;
}
function keyboardList<T>(event: React.KeyboardEvent<HTMLInputElement>, items: T[], open: (item: T) => void,
  cursor: number, move: (i: number) => void) {
  if (event.nativeEvent.isComposing || !items.length) return;
  if (event.key === "Enter") open(items[cursor]);
  else if (event.key === "ArrowUp" || event.key === "ArrowDown") move((cursor + (event.key === "ArrowUp" ? -1 : 1) + items.length) % items.length);
  else return;
  event.preventDefault();
  event.stopPropagation();
}

function ProjectPicker({ projects, current, pins, select, pin, close }: {
  projects: Project[]; current: string | null; pins: string[]; select: (p: Project) => void;
  pin: (id: string) => void; close: () => void;
}) {
  const [query, setQuery] = useState("");
  const [cursor, go] = useState(0);
  const filtered = projects.filter(p => p.name.toLowerCase().includes(query.trim().toLowerCase()));
  const common = query.trim() ? [] : filtered.slice(0, 4);
  const others = filtered.slice(common.length);
  const index = Math.min(cursor, filtered.length - 1);
  const selected = filtered[index];
  const choiceRef = useRef<HTMLDivElement>(null);
  useEffect(() => { choiceRef.current?.scrollIntoView({ block: "nearest" }); }, [selected?.id]);
  const choices = (list: Project[]) => list.map(p =>
    <div className="st-choice" key={p.id} data-cursor={p === selected} ref={p === selected ? choiceRef : null}>
      <button title={p.path} onClick={() => select(p)} aria-current={p.id === current ? "true" : undefined}>
        <ProjectMark project={p}/><span>{highlighted(p.name, query)}</span>{p.id === current && <Check size={13}/>}
      </button>
      <button aria-pressed={pins.includes(p.id)} title={(pins.includes(p.id) ? "取消常用 " : "设为常用 ") + p.name}
        onClick={() => { pin(p.id); go(0); }}><Pin size={14}/></button>
    </div>);
  return <div className="st-pop st-picker" role="dialog" aria-label="切换项目">
    <div className="st-title">切换项目 <small>{projects.length}</small><button aria-label="关闭项目选择" onClick={close}><X size={15}/></button></div>
    <label className="st-query"><Search size={14}/><input autoFocus value={query} aria-label="搜索项目" placeholder="搜索项目"
      onChange={e => { setQuery(e.target.value); go(0); }}
      onKeyDown={e => keyboardList(e, filtered, select, index, go)}/></label>
    <div className="st-scroll-list">
      {!!common.length && <><div className="st-label">快捷项目</div><div className="st-project-grid">{choices(common)}</div></>}
      {!!others.length && <><div className="st-label">{common.length ? "其他项目" : "全部项目"}</div>{choices(others)}</>}
      {!filtered.length && <div className="st-empty">没有匹配的项目</div>}
    </div>
    <small>↑ ↓ 选择　↵ 打开　Esc 退出</small>
  </div>;
}

type MenuAnchor = { id: string; trigger: HTMLButtonElement; point?: { x: number; y: number } };
// Older SDKs accept unknown create options and would silently create a blank chat.
// Require the host to explicitly advertise fork support before calling create.
type ForkService = {
  readonly supportsFork?: boolean;
  create(projectId: string, options: NonNullable<Parameters<OmniSessionsService["create"]>[1]> & { forkFromSessionId: string }): Promise<Session>;
};
export function forkSession(service: ForkService, session: Session) {
  if (!service.supportsFork) throw new Error("请在原版菜单中分叉对话");
  return service.create(session.projectId, { forkFromSessionId: session.id });
}

type CopyAction = "id" | "copy";

function conversationText(events: OmniTimelineEvent[]) {
  const labels = { user: "用户", assistant: "助手", reasoning: "推理" };
  return events.flatMap(({ kind, content }) => {
    if (!content.trim() || (kind !== "user" && kind !== "assistant" && kind !== "reasoning")) return [];
    return ["## " + labels[kind] + "\n\n" + content.trim()];
  }).join("\n\n");
}

async function copyText(text: string) {
  try { await navigator.clipboard.writeText(text); }
  catch {
    const field = document.createElement("textarea");
    field.value = text;
    field.style.cssText = "position:fixed;inset:0;opacity:0";
    const previous = document.activeElement;
    document.body.appendChild(field);
    try {
      field.select();
      if (!document.execCommand("copy")) throw new Error();
    } catch { throw new Error("复制失败，请允许浏览器访问剪贴板后重试"); }
    finally { field.remove(); if (previous instanceof HTMLElement) previous.focus({ preventScroll: true }); }
  }
}

export async function copySessionContent(action: CopyAction, session: Session, conversation: Pick<OmniConversationService, "loadEvents" | "getEvents"> | undefined) {
  if (action === "id") { await copyText(session.id); return "已复制 Session ID"; }
  if (!conversation) throw new Error("当前工作区无法读取对话内容");
  const events = conversation.loadEvents ? await conversation.loadEvents(session.id) : conversation.getEvents(session.id);
  if (!events.length) throw new Error("没有可用的消息，请先打开对话再试");
  const content = conversationText(events);
  if (!content) throw new Error("这条对话没有可用的文本");
  await copyText(content);
  return "已复制对话（仅含已加载的消息）";
}

export function SessionMenu({ anchor, host, session, canWrite, starred, canReadContent, dismiss, start, toggleStar, copy, openNative, fork, supportsFork, forking }: {
  fork: () => void; supportsFork: boolean; forking: boolean;
  anchor: MenuAnchor; host: HTMLElement; session: Session; canWrite: boolean; starred: boolean; canReadContent: boolean;
  dismiss: () => void; start: (action: SessionAction) => void; toggleStar: () => void; copy: (action: CopyAction) => void; openNative: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const menu = ref.current!;
    const place = () => {
      const bounds = host.getBoundingClientRect();
      const rect = anchor.trigger.getBoundingClientRect();
      const x = (anchor.point?.x ?? rect.right - menu.offsetWidth) - bounds.left;
      const y = (anchor.point?.y ?? rect.bottom) - bounds.top + 4;
      const above = (anchor.point?.y ?? rect.top) - bounds.top - menu.offsetHeight - 4;
      const left = Math.max(0, -bounds.left) + 6;
      const top = Math.max(0, -bounds.top) + 6;
      const right = Math.min(host.clientWidth, window.innerWidth - bounds.left) - menu.offsetWidth - 6;
      const bottom = Math.min(host.clientHeight, window.innerHeight - bounds.top) - menu.offsetHeight - 6;
      menu.style.left = host.scrollLeft + Math.max(left, Math.min(x, right)) + "px";
      menu.style.top = host.scrollTop + Math.max(top, y <= bottom ? y : above >= top ? above : bottom) + "px";
    };
    place();
    const observer = new ResizeObserver(place);
    observer.observe(host);
    observer.observe(menu);
    window.addEventListener("resize", place);
    menu.scrollTop = 0;
    menu.querySelector<HTMLButtonElement>("button:enabled")?.focus({ preventScroll: true });
    const outside = (event: Event) => {
      if (event.target instanceof Node && !menu.contains(event.target) && !anchor.trigger.contains(event.target)) dismiss();
    };
    document.addEventListener("pointerdown", outside, true);
    document.addEventListener("focusin", outside, true);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", place);
      document.removeEventListener("pointerdown", outside, true);
      document.removeEventListener("focusin", outside, true);
    };
  }, [anchor, host, dismiss]);
  return <div className="st-pop st-session-menu" role="menu" aria-label={"对话操作 " + (session.title || "新对话")} ref={ref}
    onKeyDown={e => {
      e.stopPropagation();
      if (e.key === "Escape" || e.key === "Tab") {
        if (e.key === "Escape") e.preventDefault();
        dismiss(); anchor.trigger.focus({ preventScroll: true });
      } else if (["ArrowUp", "ArrowDown", "Home", "End"].includes(e.key)) {
        e.preventDefault();
        const buttons = [...e.currentTarget.querySelectorAll<HTMLButtonElement>("button:enabled")];
        const index = buttons.indexOf(document.activeElement as HTMLButtonElement);
        const target = e.key === "Home" ? 0 : e.key === "End" ? buttons.length - 1 : (index + (e.key === "ArrowDown" ? 1 : -1) + buttons.length) % buttons.length;
        buttons[target]?.focus();
      }
    }}>
    <button role="menuitem" disabled={!canWrite || forking} onClick={fork}
      title={supportsFork ? "保留原对话并打开新分叉" : "打开所选对话，在原版菜单中分叉"}>
      <GitFork size={15}/>{forking ? "正在分叉…" : supportsFork ? "从此处分叉" : "从此处分叉…"}</button>
    <button role="menuitem" disabled={!canWrite} onClick={() => start("rename")}><Pencil size={15}/>重命名</button>
    <button role="menuitem" onClick={toggleStar}><Star size={15}/>{starred ? "取消星标" : "星标"}</button>
    <div role="separator"/>
    {canReadContent && <button role="menuitem" title="复制已加载的消息" onClick={() => copy("copy")}><Copy size={15}/>复制对话</button>}
    <button role="menuitem" onClick={() => copy("id")}><Copy size={15}/>复制 Session ID</button>
    <div role="separator"/>
    <button role="menuitem" onClick={openNative} title="在原版侧栏中使用分叉、置顶、颜色、图标和标签"><ArrowUpRight size={15}/>在原版侧栏打开</button>
    <div role="separator"/>
    <button role="menuitem" className="st-danger" disabled={!canWrite} onClick={() => start("delete")}><Trash2 size={15}/>删除对话</button>
    {!canWrite && <small>修改对话需要工作区写权限</small>}
  </div>;
}

function SessionList({ island, project, data, stars, toggleStar, scope, chooseScope, host, showNative }: {
  island: boolean; project: Project; data: Workspace; stars: Set<string>; toggleStar: (id: string) => void;
  scope: string; chooseScope: (id: string) => void; host: HTMLElement; showNative: (forFork: boolean) => void;
}) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [cursor, go] = useState(0);
  const [focused, setFocused] = useState(false);
  const [limit, setLimit] = useState(60);
  const [menu, setMenu] = useState<MenuAnchor>();
  const dismiss = React.useCallback(() => setMenu(undefined), []);
  const [managing, setManaging] = useState(false);
  const [selected, setSelected] = useState(new Set<string>());
  const [operation, setOperation] = useState<{ action: SessionAction; targets: Session[] }>();
  const [notice, setNotice] = useState("");
  const [forking, setForking] = useState(false);
  const supportsFork = data.sessionService.supportsFork === true;
  const actionTrigger = useRef<HTMLElement | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const scroll = useRef<HTMLDivElement>(null);
  const projects = new Map(data.projects.map(p => [p.id, p]));
  const names = new Map(data.projects.map(p => [p.id, p.name]));
  const list = data.sessions.filter(s => island ? s.projectId === project.id : !scope || s.projectId === scope);
  const groups = sessionGroups(list, names, stars, island, filter, query);
  const results = groups.flatMap(([, items]) => items);
  const selectedSessions = results.filter(session => selected.has(session.id));
  const allSelected = !!results.length && selectedSessions.length === results.length;
  const index = Math.min(cursor, results.length - 1);
  const key = focused && results[index]?.id;
  const reset = () => { go(0); setLimit(60); scroll.current?.scrollTo(0, 0); };
  const open = (s: Session) => data.router.openSession(s.projectId, s.id);
  function openInSidebar(session: Session, forFork = false) {
    dismiss(); showNative(forFork);
    if (session.id !== data.sessionId) open(session);
  }
  async function fork(session: Session) {
    if (forking || !data.canWrite) return;
    if (!supportsFork) { openInSidebar(session, true); return; }
    dismiss(); setForking(true); setNotice("正在分叉对话…");
    try {
      await forkSession(data.sessionService, session);
      setNotice("已创建分叉对话");
    } catch (error) { setNotice(error instanceof Error ? error.message : "分叉失败，请重试"); }
    finally { setForking(false); }
  }
  function toggleSelected(id: string) {
    setSelected(previous => { const next = new Set(previous); if (next.has(id)) next.delete(id); else next.add(id); return next; });
  }
  function start(action: SessionAction, targets: Session[], trigger: HTMLElement) {
    if (!data.canWrite || !targets.length) return;
    actionTrigger.current = trigger; dismiss(); setNotice(""); setOperation({ action, targets });
  }
  const closeOperation = () => { setOperation(undefined); if (actionTrigger.current?.isConnected) actionTrigger.current.focus(); else input.current?.focus(); };
  useEffect(() => { setSelected(new Set()); dismiss(); }, [query, filter, scope, project.id, dismiss]);
  const target = menu && results.find(session => session.id === menu.id);
  useEffect(() => { if (menu && (!target || !menu.trigger.isConnected)) dismiss(); }, [menu, target, dismiss]);
  useEffect(() => {
    if (key) scroll.current?.querySelector("[data-cursor=true]")?.scrollIntoView({ block: "nearest" });
  }, [key]);
  useEffect(() => {
    if (!query && !focused && filter === "all" && data.sessionId) {
      const current = results.findIndex(s => s.id === data.sessionId);
      if (current >= 60) setLimit(current + 1);
      const frame = requestAnimationFrame(() => scroll.current?.querySelector("[aria-current=page]")?.scrollIntoView({ block: "nearest" }));
      return () => cancelAnimationFrame(frame);
    }
  }, [data.sessionId, project.id]);
  let remaining = limit;
  return <div className="st-sessions" onKeyDown={e => {
    if (e.key === "/" && e.target !== input.current) { e.preventDefault(); input.current?.focus(); }
  }}>
    {!island && <div className="st-stats">
      {filters.map(({ key, label, Icon }) => <button key={key} aria-label={label} aria-pressed={filter === key}
        onClick={() => { setFilter(filter === key ? "all" : key); reset(); }}>
        <Icon size={15}/><strong>{list.filter(s => !s.archived && matches(s, key, stars)).length}</strong><span>{label}</span>
      </button>)}
    </div>}
    <div className="st-query"><Search size={14}/>
      <input ref={input} aria-label="搜索会话" placeholder={island ? "搜索当前项目" : scope ? "搜索所选项目" : "跨项目搜索"}
        value={query} onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}
        onChange={e => { setQuery(e.target.value); reset(); }}
        onKeyDown={e => {
          if (e.nativeEvent.isComposing) return;
          if (e.key === "Escape") {
            e.preventDefault(); e.stopPropagation(); setQuery(""); input.current?.blur(); reset();
          } else keyboardList(e, results, open, index, n => { go(n); setLimit(Math.max(limit, n + 1)); });
        }}/>
      {query ? <button aria-label="清空搜索" onClick={() => { setQuery(""); reset(); input.current?.focus(); }}><X size={14}/></button> :
        !island && <select aria-label="项目范围" value={scope} onChange={e => { chooseScope(e.target.value); reset(); }}>
          <option value="">全部项目</option>
          {data.projects.map(p => <option value={p.id} key={p.id}>{p.name}</option>)}
        </select>}
    </div>
    <div className="st-session-tools">
      <button aria-label={filter === "archived" ? "隐藏归档对话" : "显示归档对话"} aria-pressed={filter === "archived"}
        onClick={() => { setFilter(filter === "archived" ? "all" : "archived"); reset(); }}><Archive size={13}/>归档 <small>{list.filter(s => s.archived).length}</small></button>
      <button aria-label={managing ? "退出批量管理" : "批量管理对话"} aria-pressed={managing} disabled={!data.canWrite}
        title={data.canWrite ? "批量归档和删除对话" : "需要工作区写权限"} onClick={() => { setManaging(!managing); setSelected(new Set()); dismiss(); }}>
        {managing ? <X size={13}/> : <ListChecks size={13}/>}<span>{managing ? "完成" : "批量管理"}</span>
      </button>
    </div>
    {managing && <div className="st-batch-actions" aria-label="批量对话操作">
      <label><input type="checkbox" aria-label="全选当前筛选结果" checked={allSelected}
        onChange={() => setSelected(allSelected ? new Set() : new Set(results.map(session => session.id)))}/>已选 {selectedSessions.length} / {results.length}</label>
      <div><button disabled={!selectedSessions.length || !data.canWrite} onClick={e => start(filter === "archived" ? "restore" : "archive", selectedSessions, e.currentTarget)}>
        {filter === "archived" ? <ArchiveRestore size={13}/> : <Archive size={13}/>}{filter === "archived" ? "恢复" : "归档"}</button>
        <button className="st-danger" disabled={!selectedSessions.length || !data.canWrite} onClick={e => start("delete", selectedSessions, e.currentTarget)}><Trash2 size={13}/>删除</button></div>
    </div>}
    {notice && <div className="st-action-notice" role="status">{notice}</div>}
    <div className="st-scroll-list" ref={scroll} onScroll={dismiss}>
      {groups.map(([label, items]) => {
        if (remaining <= 0) return null;
        const part = items.slice(0, remaining);
        remaining -= part.length;
        return <section key={label}>
          <div className="st-label">{label} <small>{items.length}</small></div>
          {part.map(s => {
            const starred = stars.has(s.id);
            const name = s.title || "新对话";
            const other = projects.get(s.projectId);
            return <div className="st-line" key={s.id} data-cursor={s.id === key} data-selected={selected.has(s.id)} aria-current={s.id === data.sessionId ? "page" : undefined}
              onContextMenu={e => {
                if (managing) return;
                e.preventDefault(); e.stopPropagation();
                const trigger = e.currentTarget.querySelector<HTMLButtonElement>(".st-more-actions");
                if (trigger) setMenu({ id: s.id, trigger, ...(e.clientX || e.clientY ? { point: { x: e.clientX, y: e.clientY } } : {}) });
              }}>
              {managing && <input className="st-select-session" type="checkbox" aria-label={"选择对话 " + name} checked={selected.has(s.id)} onChange={() => toggleSelected(s.id)}/>}
              <button className="st-open" title={name} onClick={() => open(s)}>
                {!island && other ? <ProjectMark project={other}/> : <MessageSquare size={14}/>}
                <span><strong>{highlighted(name, query)}</strong><small>{island ? s.client : highlighted(other?.name ?? "", query)} · {dateLabel(s.updatedAt)}</small></span>
                {s.isRunning ? <Activity size={15} className="st-live" aria-label="运行中"/> : s.unread && <span className="st-unread" aria-label="未读"/>}
              </button>
              <button className="st-star" aria-pressed={starred} title={(starred ? "取消星标 " : "星标 ") + name}
                onClick={() => toggleStar(s.id)}><Star size={13}/></button>
              {!managing && <button className="st-more-actions" aria-label={"更多操作 " + name} title="更多对话操作" aria-haspopup="menu" aria-expanded={menu?.id === s.id}
                onClick={e => { e.stopPropagation(); setMenu(menu?.id === s.id ? undefined : { id: s.id, trigger: e.currentTarget }); }}><MoreHorizontal size={16}/></button>}
            </div>;
          })}
        </section>;
      })}
      {!results.length && <div className="st-empty">{query ? "没有匹配的会话" : filter !== "all" ? "没有符合条件的会话" : "暂无已加载的会话"}</div>}
      {results.length > limit && <button className="st-more" onClick={() => setLimit(limit + 60)}>显示更多 · 余 {results.length - limit} 条</button>}
    </div>
    {menu && target && createPortal(<SessionMenu anchor={menu} host={host} session={target} canWrite={data.canWrite} starred={stars.has(target.id)}
      canReadContent={!!data.conversation} dismiss={dismiss} start={action => start(action, [target], menu.trigger)}
      openNative={() => openInSidebar(target)} supportsFork={supportsFork} forking={forking} fork={() => void fork(target)}
      toggleStar={() => { dismiss(); menu.trigger.focus(); toggleStar(target.id); }}
      copy={action => {
        dismiss(); menu.trigger.focus(); setNotice(action === "id" ? "" : "正在读取对话…");
        void copySessionContent(action, target, data.conversation).then(setNotice, error => setNotice(error instanceof Error ? error.message : "操作失败，请重试"));
      }}/>, host)}
    {operation && createPortal(<SessionActionDialog key={operation.action + ":" + operation.targets.map(session => session.id).join(",")} {...operation} data={data} close={closeOperation}
      complete={result => {
        const { succeeded } = result;
        if (!succeeded.length) return;
        const ids = new Set(succeeded.map(session => session.id));
        setSelected(previous => new Set([...previous].filter(id => !ids.has(id))));
        setNotice(operation.action === "delete" ? deletionNotice(result) : "已" + actionLabels[operation.action] + " " + succeeded.length + " 条对话");
        if (operation.action === "delete") {
          succeeded.filter(session => stars.has(session.id)).forEach(session => toggleStar(session.id));
          navigateAfterDeletion(data, succeeded);
        }
      }}/>, host)}
  </div>;
}

type NativeView = false | "menu" | "fork";
function Navigation({ surface, data, layout, setLayout, favorites, favorite, native, setNative }: {
  native: NativeView; setNative: (view: NativeView) => void;
  surface: Surface; data: Workspace; layout: Layout; setLayout: (value: Layout) => void;
  favorites: Favorites; favorite: (key: FavoriteKey, id: string) => void;
}) {
  const { aside, scroll } = surface;
  const [panel, setPanel] = useState<"layouts" | "projects" | null>(null);
  const [peekId, setPeekId] = useState("");
  const [scope, chooseScope] = useState("");
  const previewTimer = useRef(0);
  const longPress = useRef(false);
  const position = useRef(0);
  const trigger = useRef<HTMLButtonElement>(null);
  const projects = orderedProjects(data.projects, favorites.pins);
  const current = projects.find(p => p.id === data.projectId) ?? projects[0];
  const peek = projects.find(p => p.id === peekId);
  const recent = peek && data.sessions.filter(s => s.projectId === peek.id && !s.archived).slice(0, 4);
  const split = layout === "split";
  const island = layout === "island";
  const active = layouts[layout];
  const close = () => { clearTimeout(previewTimer.current); setPanel(null); setPeekId(""); };
  const cancel = () => { close(); trigger.current?.focus({ preventScroll: true }); };
  const select = (p: Project) => { close(); data.router.openProject(p.id); };
  const show = (type: "layouts" | "projects") => { close(); if (type !== panel) setPanel(type); };
  useEffect(() => {
    close();
    scroll.scrollTop = 0;
    return () => clearTimeout(previewTimer.current);
  }, [layout, scroll]);
  useEffect(() => {
    if (!panel && !peekId) return;
    const outside = (e: Event) => {
      if (e.target instanceof Element && !e.target.closest(".st-pop, .st-rail, .st-trigger, .st-picker-trigger")) close();
    };
    const escape = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !e.isComposing) { e.preventDefault(); e.stopPropagation(); cancel(); }
    };
    document.addEventListener("pointerdown", outside, true);
    document.addEventListener("keydown", escape, true);
    return () => {
      document.removeEventListener("pointerdown", outside, true);
      document.removeEventListener("keydown", escape, true);
    };
  }, [panel, peekId]);
  function preview(p: Project, button: HTMLElement, delay: number, touch = false) {
    if (panel) return;
    clearTimeout(previewTimer.current);
    const top = button.getBoundingClientRect().top - aside.getBoundingClientRect().top;
    position.current = Math.max(6, Math.min(top - 24, aside.clientHeight - 265));
    previewTimer.current = window.setTimeout(() => { longPress.current = touch; setPeekId(p.id); }, delay);
  }
  function leave() {
    clearTimeout(previewTimer.current);
    previewTimer.current = window.setTimeout(() => setPeekId(""), 220);
  }
  const shortcuts = (amount: number) => <>
    <div className="st-shortcuts">
      {quickProjects(projects, current, amount).map(p => <button key={p.id} aria-label={"打开项目 " + p.name} title={p.name}
        aria-pressed={p.id === data.projectId} onClick={() => {
          if (longPress.current) { longPress.current = false; return; }
          select(p);
        }}
        onPointerDown={e => {
          longPress.current = false;
          if (split && e.pointerType === "touch") {
            preview(p, e.currentTarget, 420, true);
          }
        }}
        onPointerUp={e => { if (e.pointerType === "touch") clearTimeout(previewTimer.current); }}
        onPointerCancel={() => clearTimeout(previewTimer.current)}
        onPointerEnter={e => { if (split && e.pointerType === "mouse") preview(p, e.currentTarget, 180); }}
        onPointerLeave={e => { if (e.pointerType === "mouse") leave(); }} onFocus={e => { if (split && e.currentTarget.matches(":focus-visible")) preview(p, e.currentTarget, 0); }}
        onBlur={leave}><ProjectMark project={p}/></button>)}
    </div>
    <button className="st-picker-trigger" aria-label="切换项目" title="切换或固定项目" onClick={() => show("projects")}><LayoutGrid size={16}/></button>
  </>;
  return <>
    {split && createPortal(<section className="st-rail" role="navigation" aria-label="常用项目">{shortcuts(8)}</section>, aside)}
    {native && !split ? createPortal(<nav className="st-nav st-native" aria-label="原版侧栏" data-layout="split">
      <button autoFocus onClick={() => { setNative(false); scroll.scrollTop = 0; }}><RotateCcw size={14}/>返回{active.name}</button>
      <small>{native === "fork" ? "此版本需点击所选对话旁的「…」→「从此处分叉」，或在对话输入框中执行 /fork。" : "点击对话旁的「…」可置顶或设置颜色、图标和标签。"}</small>
    </nav>, scroll) : createPortal(<nav className="st-nav" aria-label={active.name} data-layout={layout} data-drawer={surface.drawer}>
      <div className="st-top">
        <button className="st-trigger" ref={trigger} aria-label="切换侧栏布局" aria-expanded={panel === "layouts"} onClick={() => show("layouts")}>
          {active.name}<ChevronsUpDown size={14}/>
        </button>
        {!island && <button className="st-picker-trigger" aria-label="查找项目" title="查找和固定项目" onClick={() => show("projects")}><FolderSearch size={16}/></button>}
      </div>
      {island && <div className="st-island">
        <svg className="st-art" viewBox="0 0 220 136" preserveAspectRatio="xMaxYMin slice" aria-hidden="true">
          <circle cx="178" cy="27" r="22" fill="#e1ab63" opacity=".25"/>
          <g fill="currentColor">
            <path d="M4 87 Q37 62 60 75T109 66L130 54L146 58L170 43L195 52L221 33V105H4Z" opacity=".09"/>
            <path d="M30 85Q70 75 112 79Q135 76 159 58L163 59L194 47L203 50L221 45V105H30Z" opacity=".1"/>
            <path d="M91 97Q130 86 167 81L174 75L180 77L192 65L199 66L221 54V104H91Z" opacity=".14"/>
            <path d="M141 29q14 -5 19 0q4 -7 16 -10q-10 4 -15 14q-7 -5 -20 -4 M178 39q6 -2 12 0q3 -5 10 -7q-6 3 -9 10q-5 -3 -13 -3" opacity=".7"/>
          </g>
        </svg>
        <button className="st-picker-trigger" title={current.name} onClick={() => show("projects")}><strong>{current.name}</strong><ChevronDown size={15}/></button>
        <small>{data.sessions.filter(s => s.projectId === current.id && !s.archived).length} 个会话 · {data.sessions.filter(s => s.projectId === current.id && !s.archived && s.isRunning).length} 个运行中</small>
        <div className="st-strip">{shortcuts(4)}</div>
      </div>}
      {!split && <SessionList key={island ? current.id : "stream"} island={island} project={current} data={data}
        host={aside} showNative={forFork => { scroll.scrollTop = 0; setNative(forFork ? "fork" : "menu"); }}
        scope={projects.some(p => p.id === scope) ? scope : ""} chooseScope={chooseScope}
        stars={new Set(favorites.stars)} toggleStar={id => favorite("stars", id)}/>}
    </nav>, scroll)}
    {panel === "layouts" && createPortal(<div className="st-pop st-layouts" role="dialog" aria-label="侧栏布局">
      <div className="st-title">选择布局<button aria-label="关闭布局选择" onClick={cancel}><X size={15}/></button></div>
      {layoutKeys.map(k => {
        const { name, Icon, hint } = layouts[k];
        return <button key={k} autoFocus={k === layout} aria-pressed={k === layout} onClick={() => { setLayout(k); cancel(); }}>
          <Icon size={18}/><span>{name}<small>{hint}</small></span>{k === layout && <Check size={15}/>}
        </button>;
      })}
    </div>, aside)}
    {panel === "projects" && createPortal(<ProjectPicker projects={projects} current={data.projectId} pins={favorites.pins}
      select={select} pin={id => favorite("pins", id)} close={cancel}/>, aside)}
    {!panel && peek && recent && createPortal(<div className="st-pop st-peek" role="dialog" aria-label={peek.name + " 项目预览"}
      style={{ top: position.current }} onPointerEnter={() => clearTimeout(previewTimer.current)} onPointerLeave={leave}
      onFocus={() => clearTimeout(previewTimer.current)} onBlur={leave}>
      <div className="st-title"><ProjectMark project={peek}/><strong title={peek.name}>{peek.name}</strong>
        <button aria-label="关闭预览" onClick={close}><X size={14}/></button></div>
      <div className="st-label">{recent.length ? "最近更新" : "暂无已加载的会话"}</div>
      {recent.map(s => <button key={s.id} title={s.title} onClick={() => { close(); data.router.openSession(s.projectId, s.id); }}>
        {s.isRunning ? <Activity size={13}/> : <MessageSquare size={13}/>}<span>{s.title || "新对话"}</span>
      </button>)}
      <button className="st-go" onClick={() => select(peek)}>打开项目<ArrowUpRight size={14}/></button>
    </div>, aside)}
  </>;
}

export default defineClientPlugin({
  activate(ctx) {
    const theme = ctx.get(OmniServices.Theme);
    const storage = ctx.optional(OmniServices.Storage);
    theme.injectCss(sidebarCss);
    let state = { style: defaultStyle, favorites: readFavorites(null), native: false as NativeView, original: false, open: false, dark: theme.resolvedPolarity === "dark", failed: false };
    const listeners = new Set<() => void>();
    const subscribe = (fn: () => void) => { listeners.add(fn); return () => { listeners.delete(fn); }; };
    const snapshot = () => state;
    const update = (patch: Partial<typeof state>) => {
      state = { ...state, ...patch };
      listeners.forEach(fn => fn());
    };
    let edited = false;
    let pending: Promise<void> = Promise.resolve();
    let cancelSave: (() => void) | undefined;
    function change(style: Style) {
      edited = true;
      update({ style, original: false, native: false });
      if (!storage) return;
      const store = storage;
      cancelSave?.();
      cancelSave = ctx.setTimeout(() => {
        pending = pending.then(async () => {
          if (state.style !== style || ctx.scope.isDisposed) return;
          try {
            await store.set("appearance", style);
            update({ failed: false });
          } catch { update({ failed: true }); }
        });
      }, 180);
    }
    storage?.get("appearance").then(saved => {
      if (!edited && saved) update({ style: normalizeStyle(saved) });
    }).catch(() => update({ failed: true }));
    let touched = false;
    storage?.get("favorites").then(value => {
      if (!touched && value) update({ favorites: readFavorites(value) });
    }).catch(() => update({ failed: true }));
    function favorite(key: FavoriteKey, id: string) {
      touched = true;
      const before = state.favorites[key];
      const ids = before.includes(id) ? before.filter(item => item !== id) : [id, ...before];
      const favorites = { ...state.favorites, [key]: ids };
      update({ favorites });
      if (storage) pending = pending.then(async () => {
        if (ctx.scope.isDisposed || state.favorites !== favorites) return;
        try { await storage.set("favorites", favorites); } catch { update({ failed: true }); }
      });
    }
    ctx.setInterval(() => {
      const dark = theme.resolvedPolarity === "dark";
      if (dark !== state.dark) update({ dark });
    }, 400);

    const toggle = () => {
      update({ open: !state.open, original: false });
      return { open: state.open };
    };
    ctx.commands.register({ id: "sidebar-stylist.toggle", title: "侧栏美化大师", slash: "/sidebar-style", keybinding: "Mod+Shift+L", run: toggle });
    ctx.ui.registerMenu({ id: "sidebar-stylist-menu", menuId: "header/more", label: "侧栏美化大师", icon: "palette", command: "sidebar-stylist.toggle" });

    ctx.ui.wrapRegion("shell.sidebar", Inner => function StyledSidebar(props) {
      const { style, dark, original, favorites, native } = useSyncExternalStore(subscribe, snapshot, snapshot);
      const root = useRef<HTMLDivElement>(null);
      const surface = useSurface(root, !original);
      const workspace = useWorkspace(ctx, !!surface);
      return <div ref={root} className={original ? undefined : "omni-styled"} data-styled={style.surface} style={{ display: "contents", ...variables(style, dark) }}>
        <Inner {...props} />
        {surface && workspace && <>
          <style>{navigationCss}</style>
          <Navigation native={native} setNative={value => update({ native: value })} surface={surface} data={workspace} favorites={favorites} favorite={favorite} layout={style.layout}
            setLayout={layout => change({ ...style, layout })}/>
        </>}
      </div>;
    });

    function Stylist() {
      const { open, dark, original, style, failed } = useSyncExternalStore(subscribe, snapshot, snapshot);
      const trigger = React.useRef<HTMLButtonElement>(null);
      const close = React.useRef<HTMLButtonElement>(null);
      useEffect(() => {
        if (!open) return;
        close.current?.focus({ preventScroll: true });
        function escape(e: KeyboardEvent) {
          if (e.key !== "Escape" || e.defaultPrevented) return;
          e.stopPropagation();
          toggle();
          trigger.current?.focus({ preventScroll: true });
        }
        window.addEventListener("keydown", escape, true);
        return () => window.removeEventListener("keydown", escape, true);
      }, [open]);
      const group = (key: Choice, title: string) => <div className="st-options" role="group" aria-label={title}>
        <span>{title}</span>
        {choices[key].map((label, i) => <button key={label} aria-pressed={style[key] === i}
          onClick={() => change({ ...style, [key]: i })}>{label}</button>)}
      </div>;
      return <div className="omni-st" data-dark={dark} style={variables(style, dark)}>
        <style>{panelCss}</style>
        <button className="st-launch" hidden={open} ref={trigger} title="侧栏美化大师 · Mod+Shift+L" aria-label="打开侧栏美化大师" onClick={toggle}><Palette size={19}/></button>
        {open && <section role="dialog" aria-label="侧栏美化大师" className="st-panel">
          <header><Palette size={18}/><strong>侧栏美化大师</strong>
            <button title="恢复默认" aria-label="恢复默认" onClick={() => change(defaultStyle)}><RotateCcw size={15}/></button>
            <button title="关闭" aria-label="关闭侧栏美化大师" ref={close} onClick={toggle}><X size={17}/></button>
          </header>
          <div className="st-scroll">
            <div role="group" aria-label="整栏布局" className="st-layout-options">
              {layoutKeys.map(layout => {
                const { Icon, name, hint } = layouts[layout];
                return <button key={layout} title={hint} aria-pressed={style.layout === layout}
                  onClick={() => change({ ...style, layout })}><Icon size={18}/>{name}</button>;
              })}
            </div>
            <div className="st-demo" aria-label="样式示例">
              <div><span><FolderOpen size={15}/>工作空间</span><span><MessageSquare size={14}/>界面设计稿</span></div>
            </div>
            <div className="st-choices" role="group" aria-label="侧栏配色">
              <button aria-pressed={style.follow} title="使用当前主题的侧栏和强调色" onClick={() => change({ ...style, follow: true })}>随主题</button>
              {palettes.map((p, i) => <button key={p.name} aria-pressed={!style.follow && style.palette === i} onClick={() => change({ ...presets[i], layout: style.layout, surface: style.surface, density: style.density, selection: style.selection })}>
                <i style={{ background: "linear-gradient(135deg," + p.light + " 25%," + p.glow + ")" }}>{!style.follow && style.palette === i && <Check size={12}/>}</i>{p.name}
              </button>)}
            </div>
            <div className="st-config">
              {group("surface", "侧栏容器形态")}
              {group("selection", "选中样式")}
              {group("density", "卡片密度")}
            </div>
            <details className="st-fine"><summary>字体与细节</summary>
            <div className="st-font">字体<div>{fonts.map((f, i) => <button key={f.name} style={{fontFamily:f.css}} aria-pressed={style.font === i} onClick={() => change({ ...style, font: i })}>{f.name}</button>)}</div></div>
            {sliders.map(([key, label, min, max, unit]) => <label key={key} className="st-slider">{label}
              <input type="range" min={min} max={max} value={style[key]} style={{ "--st-progress": 100 * (style[key] - min) / (max - min) + "%" } as React.CSSProperties} aria-label={label} aria-valuetext={style[key] + unit} onChange={e => change({ ...style, [key]: e.target.valueAsNumber,
                  ...(key === "blur" || key === "transparency" ? { surface: 3 } : {}),
                  ...(key === "space" ? { density: 1 } : {}),
                  ...(key === "radius" ? { selection: 0 } : {})
                })}/>
              <output>{style[key]}{unit}</output>
            </label>)}
            </details>
            {failed && <small role="status">未能同步样式，本次调整仅在当前窗口生效。</small>}
          </div>
          <footer>
            <label><input type="checkbox" checked={style.lines} onChange={e => change({ ...style, lines: e.target.checked })}/>横向分隔线</label>
            <button aria-pressed={original} onClick={() => update({ original: !original })}>{original ? <EyeOff size={15}/> : <Eye size={15}/>}{original ? "返回美化" : "查看原貌"}</button>
          </footer>
        </section>}
      </div>;
    }
    ctx.ui.wrapRegion("shell.overlays", Inner => function StylistOverlay(props) {
      return <><Inner {...props}/><Stylist/></>;
    });
  }
});

const panelCss = `
.omni-st {
  position:absolute; inset:0; z-index:60; pointer-events:none; container-type:inline-size;
  --st-bg:#fff; --st-fg:#232b3a; --st-muted:#667084; --st-soft:#f2f4f7; --st-edge:#e1e5ed;
  color:var(--st-fg); font:13px/1.5 system-ui,sans-serif; color-scheme:light;
}
.omni-st[data-dark=true] { --st-bg:#20232b; --st-fg:#f2f4fa; --st-muted:#b7becc; --st-soft:#2c303c; --st-edge:#383f4f; color-scheme:dark }
.omni-st * { box-sizing:border-box }
.omni-st button { display:inline-flex; align-items:center; justify-content:center; gap:5px; cursor:pointer; font:inherit; color:inherit; border:none; border-radius:8px; background:transparent; padding:0; min-height:30px; min-width:30px }
.omni-st button[hidden] { display:none }
.omni-st button:hover { background:var(--st-soft) }
.omni-st button:focus-visible { outline:2px solid var(--st-ink); outline-offset:1px }
.omni-st button.st-launch,.omni-st .st-panel {
  position:absolute; right:14px; top:43%; transform:translateY(-50%); pointer-events:auto;
  border:1px solid var(--st-edge); background:var(--st-bg); box-shadow:0 4px 14px #13254918,0 2px 5px #1325490a;
}
.omni-st button.st-launch { width:38px; height:38px; border-radius:14px; color:var(--st-ink) }
.omni-st button.st-launch:hover { background-color:var(--st-surface); border-color:var(--st-ink) }
@media (max-width:767px) {
  .omni-st button.st-launch, .omni-st button.st-launch:hover {
    width:44px; height:44px; right:8px; border:6px solid transparent; border-radius:14px;
    background-clip:padding-box; box-shadow:inset 0 0 0 1px var(--st-edge);
  }
  .omni-st .st-launch svg { width:16px; height:16px }
}
.omni-st .st-panel {
  display:flex; flex-direction:column; top:50%; width:min(356px,calc(100% - 28px)); max-height:calc(100% - 22px);
  border-radius:20px; overflow:hidden; box-shadow:0 18px 54px #0c1c3926,0 4px 12px #0c1c390d;
}
.omni-st header,.omni-st footer,.omni-st footer label,.omni-st .st-font,.omni-st .st-font>div { display:flex; gap:5px; align-items:center }
.omni-st header { padding:11px 12px 9px 18px; color:var(--st-muted) }
.omni-st header > svg { color:var(--st-ink) }
.omni-st strong { flex:1; padding-left:4px; color:var(--st-fg); font-size:14px }
.omni-st .st-scroll { padding:0 17px 10px; overflow:auto; scrollbar-width:thin; overscroll-behavior:contain }
.omni-st .st-layout-options { display:flex; gap:6px; margin:3px 0 12px }
.omni-st .st-layout-options button { flex:1; flex-direction:column; font-size:12px; padding:8px 2px; border:1px solid var(--st-edge); border-radius:12px }
.omni-st .st-layout-options button[aria-pressed=true] { border-color:var(--st-ink); background:color-mix(in srgb,var(--st-ink) 9%,var(--st-bg)); color:var(--st-ink); font-weight:550 }
.omni-st .st-demo { background:radial-gradient(ellipse at top right,color-mix(in srgb,var(--st-ink) 38%,transparent),transparent 84%),var(--st-soft); border:1px solid var(--st-edge); border-radius:12px; overflow:hidden; isolation:isolate }
.omni-st .st-demo div { background:var(--st-bg-panel); backdrop-filter:var(--st-filter); padding:6px 10px; border-radius:inherit; line-height:1.4; font-family:var(--st-font); font-size:var(--st-size) }
.omni-st .st-demo span { display:flex; align-items:center; gap:8px; padding:var(--st-padding) 9px; border-bottom:1px solid var(--st-rule) }
.omni-st .st-demo span+span { border:none; margin:var(--st-space) 0 0 15px; color:var(--st-ink); background:var(--st-active); border-radius:var(--st-radius); box-shadow:var(--st-shadow) }
.omni-st .st-choices { display:grid; grid-template-columns:repeat(5,1fr); gap:4px; margin:13px 0 }
.omni-st .st-choices button { font-size:12px; border:1px solid var(--st-edge); min-height:34px }
.omni-st .st-choices i { display:grid; place-items:center; color:#263347; width:16px; height:16px; border-radius:50%; border:1px solid #16284b14 }
.omni-st .st-choices [aria-pressed=true] { border-color:var(--st-ink); color:var(--st-ink) }
.omni-st .st-config { display:grid; grid-template-columns:1fr 1fr; gap:13px 9px; padding:13px; border:1px solid var(--st-edge); border-radius:16px }
.omni-st .st-options { display:flex; flex-wrap:wrap; gap:6px; align-content:start }
.omni-st .st-options:first-child { grid-column:1/-1 }
.omni-st .st-options span { flex-basis:100%; color:var(--st-muted); font-size:12px }
.omni-st .st-options button { border:1px solid var(--st-edge); font-size:12px; padding:0 7px }
.omni-st .st-options [aria-pressed=true] { background:color-mix(in srgb,var(--st-ink) 9%,var(--st-bg)); border-color:var(--st-ink); color:var(--st-ink); font-weight:500 }
.omni-st .st-fine summary { padding:12px 3px 3px; cursor:pointer; color:var(--st-muted); font-size:12px }
.omni-st .st-fine[open] summary { padding-bottom:10px }
.omni-st .st-font { justify-content:space-between; margin-bottom:6px }
.omni-st .st-font>div { background:var(--st-soft); padding:3px; border-radius:10px; width:73%; gap:1px }
.omni-st .st-font button { font-size:12px; flex:1; min-height:26px }
.omni-st .st-font [aria-pressed=true] { background:var(--st-bg); box-shadow:0 1px 4px #1021401a; color:var(--st-ink) }
.omni-st .st-slider { display:grid; gap:7px; grid-template-columns:58px minmax(0,1fr) 41px; align-items:center; min-height:36px }
.omni-st output { text-align:right; font:12px ui-monospace,monospace; color:var(--st-muted) }
.omni-st input { cursor:pointer; margin:0; accent-color:var(--st-ink) }
.omni-st input[type=range] { width:100%; height:28px; min-width:0; appearance:none; background:linear-gradient(to right,var(--st-ink) var(--st-progress),var(--st-edge) var(--st-progress)) center/100% 4px no-repeat }
.omni-st input[type=range]::-webkit-slider-thumb { appearance:none; width:15px; height:15px; background:var(--st-bg); border:3px solid var(--st-ink); border-radius:50%; box-shadow:0 1px 3px #19335729 }
.omni-st input[type=range]::-moz-range-thumb { width:10px; height:10px; background:var(--st-bg); border:3px solid var(--st-ink); border-radius:50% }
.omni-st footer { border-top:1px solid var(--st-edge); justify-content:space-between; padding:10px 17px }
.omni-st footer button { font-size:12px; background:var(--st-soft); padding:0 10px; color:var(--st-ink) }
.omni-st footer button[aria-pressed=true] { color:var(--st-bg); background:var(--st-ink) }
@container (max-width:343px) { .omni-st .st-config { grid-template-columns:1fr } .omni-st .st-choices button { flex-direction:column; gap:2px; padding:5px 0 } }
`;

const navigationCss = `
.omni-styled aside:has(.st-nav) {
  --st-muted:color-mix(in srgb,var(--st-fg) 69%,var(--st-paper));
  --st-solid:color-mix(in srgb,var(--st-ink) 2%,var(--st-paper));
  --st-soft:color-mix(in srgb,var(--st-ink) 8%,var(--st-solid));
  --st-edge:color-mix(in srgb,var(--st-fg) 12%,transparent);
}
/* Keep text legible above a mobile backdrop even when the system disables blur. */
.omni-styled[data-styled]:not([data-styled="0"]) aside:has(.st-nav[data-drawer=true]) {
  background-color:color-mix(in srgb,var(--st-paper) 97%,var(--st-surface)) !important;
}
.omni-styled aside:has(> .st-nav) { position:relative; min-height:0; padding:8px; gap:4px }
.omni-styled aside > :has(> .st-nav) { display:flex; flex-direction:column; padding-inline:10px }
.omni-styled aside > :has(> .st-nav) > * { flex-shrink:0 }
.omni-styled aside :is(.st-nav,.st-rail,.st-pop) {
  box-sizing:border-box; font-family:var(--st-font); font-size:13px; line-height:1.45; color:var(--st-fg);
  display:flex; flex-direction:column; min-width:0; text-align:left;
}
.omni-styled :is(.st-nav,.st-rail,.st-pop) * { box-sizing:border-box; min-width:0 }
.omni-styled :is(.st-nav,.st-rail,.st-pop) button {
  border:0; font:inherit; color:inherit; padding:0; background:transparent; display:flex; align-items:center;
  justify-content:center; gap:6px; min-height:28px; border-radius:9px; cursor:pointer;
}
.omni-styled :is(.st-nav,.st-rail,.st-pop) button:hover { background:var(--st-soft); color:var(--st-ink) }
.omni-styled :is(.st-nav,.st-rail,.st-pop) button:focus-visible { outline:2px solid var(--st-ink); outline-offset:-2px }
.omni-styled :is(.st-nav,.st-rail,.st-pop) svg { flex-shrink:0 }
.omni-styled :is(.st-nav,.st-pop) small { font:11px/1.45 system-ui,sans-serif; color:var(--st-muted) }
.omni-styled .st-nav { order:-1; position:relative; flex:none; margin:0 0 6px; container-type:inline-size }
.omni-styled .st-nav:not([data-layout=split]) { flex:1; min-height:0; margin:0 }
.omni-styled :where(:has(> .st-nav:not([data-layout=split]))) > :not(.st-nav,.st-pop) { display:none }
.omni-styled .st-nav.st-native { padding:6px 10px 10px; gap:3px }
.omni-styled .st-nav.st-native button { justify-content:start; color:var(--st-ink); font-weight:600 }
.omni-styled .st-top,.omni-styled .st-title,.omni-styled .st-label,.omni-styled .st-strip,
.omni-styled .st-query,.omni-styled .st-line,.omni-styled .st-choice { display:flex; align-items:center; gap:5px }
.omni-styled .st-top { justify-content:space-between; flex:none; padding:0 2px 3px }
.omni-styled .st-top .st-trigger { font-weight:650; font-size:16px; letter-spacing:-.45px; padding-inline:3px }
.omni-styled .st-top .st-picker-trigger,.omni-styled .st-title button { width:28px; color:var(--st-muted) }
.omni-styled .st-label { font-size:11.5px; color:var(--st-muted); font-weight:550; padding:10px 5px 5px }
.omni-styled .st-label small,.omni-styled .st-title small { padding:0 5px; background:var(--st-soft); border-radius:6px }
.omni-styled .st-mark { flex:none; display:grid; place-items:center; width:30px; height:30px; border-radius:10px;
  background:color-mix(in srgb,var(--hue) 12%,var(--st-solid)); color:color-mix(in srgb,var(--hue) 68%,var(--st-fg)) }
.omni-styled .st-shortcuts { display:flex; align-items:center; gap:5px; scrollbar-width:none; overscroll-behavior:contain }
.omni-styled .st-shortcuts button { touch-action:manipulation; -webkit-touch-callout:none; width:32px; height:32px; flex:none }
.omni-styled .st-shortcuts [aria-pressed=true] .st-mark { color:var(--st-paper); background:var(--st-ink); box-shadow:0 2px 5px #192b2b1a }
.omni-styled .st-shortcuts button:hover .st-mark { outline:1px solid var(--st-ink) }

/* Keep the original actions in the region. Only the visual arrangement changes. */
.omni-styled[data-styled] aside:has(> .st-rail) { padding-left:44px !important; background-image:linear-gradient(to right,var(--st-soft) 44px,transparent 44px) !important }
.omni-styled aside:has(> .st-rail) > :has(> .st-nav) { padding-inline:6px }
.omni-styled aside:has(> .st-rail) > :has(> .st-nav) [role=group] { margin-inline-start:2px !important }
.omni-styled aside:has(> .st-rail) .project-row { gap:0; padding-inline:0 }
.omni-styled aside:has(> .st-rail) .project-row button[title] { gap:5px }
.omni-styled aside:has(> .st-rail) .project-row button[title] > span:last-child:not(:only-child) { display:none }
.omni-styled aside:has(> .st-rail) .session-row { padding-inline:6px }
.omni-styled aside:has(> .st-rail) .session-row button[title] { gap:5px }
.omni-styled aside:has(> .st-rail) > div:has(kbd) { position:absolute; left:5px; bottom:135px; padding:0; width:34px }
.omni-styled aside:has(> .st-rail) > div:has(kbd) > div { flex-direction:column; gap:5px }
.omni-styled aside:has(> .st-rail) > div:has(kbd) button { flex:none; height:36px; width:34px; padding:0; justify-content:center; border:0; background:transparent; box-shadow:none; color:var(--st-ink) }
.omni-styled aside:has(> .st-rail) > div:has(kbd) button:hover,
.omni-styled aside:has(> .st-rail) > div:has(kbd) button[aria-pressed=true] { background:var(--st-focus) }
.omni-styled aside:has(> .st-rail) > div:has(kbd) button:has(kbd) span { position:absolute; width:1px; height:1px; overflow:hidden; clip-path:inset(50%) }
.omni-styled aside:has(> .st-rail) > div:has(kbd) kbd { display:none }
.omni-styled aside:has(> .st-rail) > :has(> .st-nav) > div:has(> [role=group]) { flex-wrap:wrap; gap:1px; padding-inline:0 }
.omni-styled aside:has(> .st-rail) > :has(> .st-nav) > div > [role=group] + span { display:none }
.omni-styled aside:has(> .st-rail) > :has(> .st-nav) > div > [role=group] { margin-left:0 !important }
.omni-styled aside:has(> .st-rail) > :has(> .st-nav) > div > [role=group] ~ div > button { width:21px }
.omni-styled aside:has(> .st-rail) > :has(> .st-nav) { scroll-padding-top:40px }
.omni-styled .st-nav[data-layout=split] { position:sticky; top:0; z-index:2; background:var(--st-solid); border-radius:10px }
.omni-styled aside:has(> .st-rail) .project-row,.omni-styled aside:has(> .st-rail) .session-row {
  margin-block:calc(var(--st-space) / 2) !important; padding-block:calc(var(--st-padding) / 2) !important
}
.omni-styled aside:has(> .st-rail) .session-row button[title] > span > span + span:not([aria-hidden]) { display:none }
.omni-styled aside:has(> .st-rail) > div:has(> .st-nav) ~ div:not(.st-pop):has(button) { border:0; padding-inline:4px; background:none }
.omni-styled aside:has(> .st-rail) > div:has(> .st-nav) ~ div:not(.st-pop) > div:has(> button + button + button) {
  position:absolute; bottom:12px; left:5px; display:flex; flex-direction:column; background:none; padding:0; border:0; gap:5px
}
.omni-styled aside:has(> .st-rail) > div:has(> .st-nav) ~ div:not(.st-pop) > div:has(> button + button + button) > button {
  width:34px; height:36px; padding:0; font-size:0; gap:0; color:var(--st-ink)
}
.omni-styled .st-rail { position:absolute; inset:61px auto 265px 0; width:44px; align-items:center; gap:7px }
.omni-styled aside:has(> .st-nav) .st-rail { top:11px; bottom:8px }
.omni-styled .st-rail .st-shortcuts { flex-direction:column; overflow:auto; gap:9px }
.omni-styled .st-rail .st-picker-trigger { width:32px; flex:none; color:var(--st-ink) }
.omni-styled aside:has(> .st-rail) > div:first-child:has(button) { margin-left:-44px; padding-inline:8px; gap:5px }
.omni-styled aside:has(> .st-rail) > div:first-child button[title] > span > span > span { letter-spacing:.06em }

.omni-styled aside:has(> .st-rail) > :has(> .st-nav) ~ div:not(.st-pop) > div > button:is(:hover,:focus-visible) > span:last-child:not(:has(svg)) {
  display:block; position:absolute; left:36px; z-index:12; width:max-content; font-size:11px; background:var(--st-solid); box-shadow:0 1px 8px #152c2c2e; padding:5px 8px; border-radius:7px
}
.omni-styled aside:has(> .st-rail) > :has(> .st-nav) ~ div:not(.st-pop) > div > button { position:relative }
@media (max-height:530px) {
  .omni-styled aside:has(> .st-rail) > div:has(kbd) { bottom:124px }
  .omni-styled .st-rail { bottom:245px; top:50px }
}
.omni-styled aside:has(> .st-rail) > div:has(kbd) button:has(kbd):is(:hover,:focus-visible) span {
  width:max-content; height:auto; left:37px; clip-path:none; padding:5px 8px; font-size:11px; background:var(--st-solid); z-index:12; border-radius:7px; box-shadow:0 1px 8px #152c2c2e
}
/* Move the global command strip below search results, so the two search scopes stay distinct. */
.omni-styled aside:has(.st-nav:not([data-layout=split])) > div:has(kbd),
.omni-styled aside:has(.st-nav:not([data-layout=split])) > div:has(> .st-nav) ~ div:not(.st-pop) { order:1 }
.omni-styled aside:has(.st-nav:not([data-layout=split])) > div:has(kbd) { padding:6px 10px }
.omni-styled aside:has(.st-nav:not([data-layout=split])) > div:has(kbd) button { height:31px; box-shadow:none }
.omni-styled aside:has(.st-nav:not([data-layout=split])) > div:has(> .st-nav) ~ div:not(.st-pop):has(button) { padding-top:4px; border:none; background:none }
.omni-styled aside:has(.st-nav:not([data-layout=split])) > div:has(> .st-nav) ~ div > div:has(> button + button + button) { background:var(--st-soft); border:none; border-radius:15px }
.omni-styled aside:has(.st-nav[data-layout=island]) > div:first-child > div > button[aria-label][title] {
  display:flex; justify-content:center; align-items:center; width:auto; gap:5px; padding-inline:9px; color:var(--st-paper); background:var(--st-ink); border-radius:10px !important
}
.omni-styled aside:has(.st-nav[data-layout=island]) > div:first-child > div > button[aria-label][title]::after { content:attr(aria-label); font-size:11.5px }
.omni-styled aside:has(.st-nav[data-layout=island]) > div:first-child button[title] > span > span > span { display:none }
@media (max-height:560px) {
  .omni-styled .st-nav:not([data-layout=split]) { min-height:342px }
  .omni-styled aside:has(.st-nav:not([data-layout=split])) > div:has(> .st-nav) ~ div > div > button { padding-block:3px }
}
/* When the native archive switch is on, surface its own list and bulk actions. */
.omni-styled aside > div:has(kbd):has([aria-pressed=true]) ~ div:has(> .st-nav:not([data-layout=split])) > :not(.st-nav) { display:revert-layer }
.omni-styled aside > div:has(kbd):has([aria-pressed=true]) ~ div .st-nav { flex:none }
.omni-styled aside > div:has(kbd):has([aria-pressed=true]) ~ div .st-nav > :not(.st-top) { display:none }

.omni-styled .st-nav[data-layout=island] .st-trigger { font-size:12px; color:var(--st-ink) }
.omni-styled .st-island { flex:none; position:relative; isolation:isolate; padding:0 3px 10px }
.omni-styled .st-island .st-picker-trigger { font-size:19px; letter-spacing:-.6px; max-width:100%; justify-content:start; padding:0 2px }
.omni-styled .st-island small { display:block; padding:3px 3px 12px }
.omni-styled .st-strip { border:1px solid var(--st-edge); padding:4px; background:color-mix(in srgb,var(--st-solid) 82%,transparent); border-radius:14px; box-shadow:0 3px 14px #2233390a }
.omni-styled .st-strip .st-shortcuts { flex:1; justify-content:space-around; overflow:auto; gap:2px }
.omni-styled .st-strip .st-picker-trigger { width:28px; flex:none }
.omni-styled .st-island .st-art { position:absolute; right:0; top:-32px; z-index:-1; width:min(100%,240px); height:139px; mask-image:linear-gradient(black 41%,transparent 78%); color:var(--st-ink); pointer-events:none }
.omni-styled .st-sessions,.omni-styled .st-scroll-list { flex:1; min-height:0; display:flex; flex-direction:column }
.omni-styled .st-scroll-list { overflow:auto; overscroll-behavior:contain; scrollbar-width:thin; scrollbar-color:var(--st-edge) transparent; padding:0 1px 4px; scroll-padding:5px }
.omni-styled .st-scroll-list > * { flex-shrink:0 }
.omni-styled .st-stats { flex:none; display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:6px; margin:6px 0 11px }
.omni-styled .st-stats button { flex-wrap:wrap; gap:3px 6px; font-size:11.5px; padding:7px 1px; border-radius:13px;
  --tint:#28a077; background:color-mix(in srgb,var(--tint) 12%,var(--st-solid)); color:color-mix(in srgb,var(--tint) 55%,var(--st-fg)) }
.omni-styled .st-stats button:nth-child(2) { --tint:#577cbe }
.omni-styled .st-stats button:last-child { --tint:#cf9333 }
.omni-styled .st-stats button[aria-pressed=true] { box-shadow:inset 0 0 0 1px currentColor }
.omni-styled .st-stats strong { font-size:17px; font-weight:620; line-height:1.2 }
.omni-styled .st-stats span { width:100% }
.omni-styled .st-query { flex:none; background:var(--st-solid); border:1px solid var(--st-edge); border-radius:11px; height:33px; padding:0 7px; color:var(--st-muted) }
.omni-styled .st-query:focus-within { border-color:var(--st-ink); box-shadow:0 0 0 2px var(--st-soft) }
.omni-styled .st-query input,.omni-styled .st-query select { padding:0; font:inherit; font-size:12px; border:0; color:var(--st-fg); background:none; height:28px; outline:0 }
.omni-styled .st-query input { width:0; flex:1 }
.omni-styled .st-query select { max-width:46%; font-size:11px }
.omni-styled .st-query option { background:var(--st-solid) }
.omni-styled .st-line { gap:0; flex-wrap:wrap; border-radius:var(--st-radius); margin-bottom:var(--st-space); padding:var(--st-padding) 3px var(--st-padding) 7px; border-bottom:1px solid var(--st-rule) }
.omni-styled .st-line[data-selected=true] { background:var(--st-soft) }
.omni-styled .st-session-tools,.omni-styled .st-batch-actions { display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:5px; flex:none; padding:5px 0; font-size:11px; color:var(--st-muted) }
.omni-styled .st-session-tools button,.omni-styled .st-batch-actions button { padding:0 5px; font-size:11px }
.omni-styled .st-session-tools [aria-pressed=true] { background:var(--st-soft); color:var(--st-ink) }
.omni-styled .st-batch-actions { margin-bottom:4px; padding:6px; border-radius:10px; background:var(--st-soft) }
.omni-styled .st-batch-actions label,.omni-styled .st-batch-actions > div { display:flex; align-items:center; gap:5px }
.omni-styled .st-select-session,.omni-styled .st-batch-actions input { accent-color:var(--st-ink); flex:none; width:14px; height:14px; margin:0 6px 0 0; cursor:pointer }
.omni-styled .st-more-actions { width:26px; flex:none; color:var(--st-muted) }
.omni-styled .st-pop.st-session-menu { inset:auto; width:min(196px,100% - 12px,100vw - 12px); max-height:min(100% - 12px,100dvh - 12px); padding:5px; border-radius:12px; z-index:24 }
.omni-styled .st-pop.st-session-menu button { flex:none; justify-content:flex-start; gap:9px; padding:4px 9px; border-radius:7px; min-height:32px; text-align:left }
.omni-styled .st-session-menu [role=separator] { flex:none; border-top:1px solid var(--st-edge); margin:4px 0 }
.omni-styled .st-session-menu small { padding:0 8px 4px }
.omni-styled .st-line:has(.st-more-actions[aria-expanded=true]) { background:var(--st-soft) }
@media (pointer:coarse) { .omni-styled .st-pop.st-session-menu button { min-height:42px } }
.omni-styled :is(.st-nav,.st-pop) button:disabled { opacity:.4; cursor:default }
.omni-styled .st-action-notice { color:var(--st-ink); padding:3px 4px; font-size:11px; flex:none }
.omni-styled :is(.st-nav,.st-pop) .st-danger { color:var(--destructive,#c44343) }
.omni-styled .st-pop.st-manage { gap:8px; padding:14px; border-radius:14px; z-index:25 }
.omni-styled .st-manage .st-title { margin:0; justify-content:space-between }
.omni-styled .st-purge { display:flex; align-items:center; gap:7px; min-height:30px; font-size:13px; font-weight:550; cursor:pointer }
.omni-styled .st-purge input { margin:0; width:16px; height:16px; accent-color:var(--st-ink) }
.omni-styled .st-purge + .st-delete-note { color:var(--st-muted); margin-top:-5px }
.omni-styled .st-action-targets { margin:0; padding:8px 10px; list-style:none; background:var(--st-soft); border-radius:9px; font-size:12px; max-height:180px; overflow:auto }
.omni-styled .st-action-targets li { white-space:nowrap; overflow:hidden; text-overflow:ellipsis; padding:3px 0 }
.omni-styled .st-rename { display:flex; flex-direction:column; gap:5px; font-size:12px }
.omni-styled .st-rename input { width:100%; box-sizing:border-box; font:inherit; color:var(--st-fg); background:var(--st-paper); border:1px solid var(--st-edge); border-radius:8px; padding:8px; outline-color:var(--st-ink) }
.omni-styled .st-delete-note,.omni-styled .st-action-error { margin:0; font-size:12px; overflow-wrap:anywhere; line-height:1.6 }
.omni-styled .st-action-error { color:var(--destructive,#c44343) }
.omni-styled .st-action-footer { display:flex; flex-wrap:wrap; justify-content:flex-end; gap:5px; padding-top:3px }
.omni-styled .st-action-footer button { padding:0 10px; font-size:12px; background:var(--st-soft); min-height:32px }
.omni-styled .st-line:hover,.omni-styled .st-line[data-cursor=true],.omni-styled .st-choice[data-cursor=true] { background:var(--st-soft) }
.omni-styled .st-line[data-cursor=true],.omni-styled .st-choice[data-cursor=true] { outline:1px solid var(--st-ink); outline-offset:-1px }
.omni-styled .st-line .st-open { justify-content:start; min-height:var(--st-height); flex:1; text-align:left; gap:7px; padding:1px 0 }
.omni-styled aside .st-line .st-open:hover { background:none !important }
.omni-styled .st-open > span:not(.st-mark,.st-unread) { flex:1 }
.omni-styled .st-line strong { font-size:var(--st-size); font-weight:465 }
.omni-styled .st-line[aria-current] strong { font-weight:630 }
.omni-styled .st-line small { margin-top:2px; font-size:10.5px }
.omni-styled .st-line strong,.omni-styled .st-line small,.omni-styled .st-island strong,.omni-styled .st-peek strong,
.omni-styled .st-peek button span,.omni-styled .st-choice button span { display:block; overflow:hidden; white-space:nowrap; text-overflow:ellipsis }
.omni-styled .st-star { width:26px; color:var(--st-muted); flex:none }
.omni-styled .st-line .st-star[aria-pressed=true] svg { fill:#f2c477; color:#ba8029 }
.omni-styled .st-live { color:#1a9c75 }
.omni-styled .st-unread { width:7px; height:7px; flex:none; background:#5d87c6; border-radius:50% }
.omni-styled .st-more,.omni-styled .st-empty { color:var(--st-muted); padding:16px 2px; font-size:12px; text-align:center }
.omni-styled mark { border-radius:3px; color:inherit; background:#edb33955 }
.omni-styled .st-pop { position:absolute; inset:63px 8px auto; max-height:calc(100% - 76px); overflow:auto; overscroll-behavior:contain;
  padding:10px; z-index:20; background:var(--st-solid); border-radius:16px; border:1px solid var(--st-edge); box-shadow:0 15px 42px #152c2c2e,0 2px 5px #14212012 }
.omni-styled .st-pop .st-title { flex:none; gap:6px; font-size:14px; font-weight:600; margin-bottom:6px }
.omni-styled .st-title button { margin-left:auto }
.omni-styled .st-pop .st-scroll-list { flex:auto; margin:5px 0 }
.omni-styled .st-pop.st-peek { left:43px; right:5px; padding:8px; max-height:250px }
.omni-styled .st-peek .st-title { font-size:12px; margin:0 }
.omni-styled .st-peek .st-mark { width:23px; height:23px; border-radius:7px }
.omni-styled .st-peek > button,.omni-styled .st-layouts > button { flex:none; justify-content:flex-start; font-size:12px; padding:8px 6px }
.omni-styled .st-layouts > button { font-size:13px; text-align:left; gap:10px; margin:2px 0 }
.omni-styled .st-layouts > button span { flex:1 }
.omni-styled .st-layouts small { display:block; margin-top:2px }
.omni-styled .st-layouts > button[aria-pressed=true],.omni-styled .st-peek > button.st-go { color:var(--st-ink); background:var(--st-focus) }
.omni-styled .st-peek .st-go { margin-top:5px; justify-content:space-between }
.omni-styled .st-choice { gap:1px; padding:3px; border-radius:10px; margin:2px 0 }
.omni-styled .st-choice button:first-child { flex:1; justify-content:flex-start; font-size:12px }
.omni-styled .st-choice button:last-child { flex:none; width:25px; color:var(--st-muted) }
.omni-styled .st-choice button[aria-pressed=true] svg { color:var(--st-ink); fill:currentColor }
.omni-styled .st-project-grid { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:5px; padding:0 1px }
.omni-styled .st-project-grid .st-choice { position:relative; margin:0; background:var(--st-soft); border-radius:11px }
.omni-styled .st-project-grid .st-choice button:first-child { flex-direction:column; height:64px; font-size:11px; gap:4px }
.omni-styled .st-project-grid .st-choice button:first-child > span:not(.st-mark) { max-width:100% }
.omni-styled .st-project-grid .st-choice button:first-child > svg { position:absolute; left:5px; top:7px; color:var(--st-ink) }
.omni-styled .st-project-grid .st-choice button:last-child { position:absolute; top:0; right:0; min-height:25px }
.omni-styled .st-project-grid .st-choice button:last-child svg { width:12px }
@media (hover:hover) {
  .omni-styled .st-line:not(:hover,:focus-within) .st-star[aria-pressed=false] { opacity:0 }
}
@container (max-width:190px) {
  .omni-styled .st-stats button { gap:4px }
  .omni-styled .st-stats strong { font-size:14px }
  .omni-styled .st-stats button svg { width:12px }
  .omni-styled .st-query select { max-width:45%; font-size:10px }
  .omni-styled .st-line .st-mark { width:23px; height:25px; border-radius:8px }
  .omni-styled .st-top .st-trigger { font-size:15px }
}
@media (prefers-reduced-motion:no-preference) {
  .omni-styled .st-shortcuts button { transition:transform .16s ease }
  .omni-styled .st-shortcuts button:hover { transform:translateY(-1px) }
  .omni-styled .st-pop { animation:st-pop-in .13s ease-out }
  @keyframes st-pop-in { from { opacity:.5; transform:translateY(3px) } }
}
`;

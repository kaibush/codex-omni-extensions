import React, { useEffect, useRef, useState, useSyncExternalStore } from "react";
import {
  ArrowLeft, ArrowUp, Check, ChevronDown, ChevronRight, ChevronsUpDown, Copy, FileCode2, FileText,
  Folder, FolderClosed, FolderOpen, FolderTree, Folders, GripHorizontal, House, List, Minus,
  RefreshCw, Search, X
} from "lucide-react";
import {
  defineClientPlugin, OmniServices, type OmniFilesService, type OmniProjectSummary
} from "@codex-omni/plugin-sdk";

type FileSource = Pick<OmniFilesService, "listDirectory" | "readFile">;
type Entry = Awaited<ReturnType<FileSource["listDirectory"]>>[number];
type Project = Pick<OmniProjectSummary, "id" | "name" | "path">;
type Mode = "tree" | "folders";
const collate = new Intl.Collator("zh-CN", { numeric: true, sensitivity: "base" });

export function orderProjects(projects: Project[], active: Project | null) {
  return active ? [active, ...projects.filter(p => p.id !== active.id)] : projects;
}
export function parentPath(path: string) {
  return path.split("/").slice(0, -1).join("/");
}
export function ancestors(path: string) {
  const parts = path.split("/").filter(Boolean);
  return parts.map((_, i) => parts.slice(0, i + 1).join("/"));
}
export function childrenOf(path: string, entries: Entry[]) {
  const unique = new Map<string, Entry>();
  for (const entry of entries) {
    const { name } = entry;
    if (!name || name === "." || name === ".." || /[\/\\\0]/.test(name)) continue;
    const expected = path ? path + "/" + name : name;
    if (entry.path === expected) unique.set(name, entry);
  }
  return [...unique.values()].sort((a, b) => Number(b.isDir) - Number(a.isDir) || collate.compare(a.name, b.name));
}

export function previewText({ content, encoding }: Awaited<ReturnType<FileSource["readFile"]>>) {
  if (!/^(utf-?8|text)$/i.test(encoding) || content.includes("\0")) {
    return { message: "仅支持预览文本文件" } as const;
  }
  if (content.length > 512 * 1024) return { message: "内容过长，无法在悬浮窗中预览" } as const;
  return { text: content } as const;
}

// The marketplace supplies project metadata without an attached filesystem.
// A failed workspace request never falls back to the example data.
export function exampleSource(project: Project): FileSource {
  const files = new Map([
    ["README.md", "# " + project.name + "\n\n这是市场预览中的示例项目。\n\n- src  存放源代码\n- docs  存放项目文档\n\n安装后可在此查看工作区文件。"],
    ["package.json", JSON.stringify({ name: project.name, version: "1.0.0", private: true }, null, 2)],
    ["docs/guide.md", "# 快速开始\n\n在项目选择器里切换项目，点击目录逐层浏览。"],
    ["src/components/Header.tsx", "export function Header() {\n  return <header>" + project.name + "</header>;\n}"],
    ["src/components/Footer.tsx", "export function Footer() {\n  return <footer>Omni Studio</footer>;\n}"],
    ["src/index.ts", 'export { Header } from "./components/Header";\nexport { Footer } from "./components/Footer";'],
    ["src/styles.css", "main {\n  margin: auto;\n  max-width: 72rem;\n}"]
  ]);
  return {
    async listDirectory(_, path = "") {
      const result = new Map<string, Entry>();
      const prefix = path ? path + "/" : "";
      for (const file of files.keys()) {
        if (!file.startsWith(prefix)) continue;
        const [name, child] = file.slice(prefix.length).split("/");
        result.set(name, { name, path: prefix + name, isDir: !!child });
      }
      return [...result.values()];
    },
    async readFile(_, path) {
      const content = files.get(path);
      if (content === undefined) throw new Error("文件不存在");
      return { encoding: "utf8", content };
    }
  };
}

function CopyButton({ value, label }: { value: string; label: string }) {
  const [feedback, setFeedback] = useState("");
  useEffect(() => {
    if (!feedback) return;
    const timer = window.setTimeout(() => setFeedback(""), 1800);
    return () => window.clearTimeout(timer);
  }, [feedback]);
  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setFeedback("已复制");
    } catch { setFeedback("复制失败"); }
  }
  return <button aria-label={label} title={label} onClick={copy}>
    {feedback === "已复制" ? <Check size={15}/> : <Copy size={15}/>}
    {feedback && <span role="status" className="fa-notice">{feedback}</span>}
  </button>;
}

type Result<T> = { data: T } | { error: string } | null;
// Each mounted branch owns its request. Collapsing it, refreshing, or changing
// project unmounts the reader, so a late response cannot populate another path.
function useReader<T>(read: () => Promise<T>) {
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<Result<T>>(null);
  useEffect(() => {
    let active = true;
    Promise.resolve().then(read).then(data => {
      if (active) setResult({ data });
    }).catch(error => {
      if (active) setResult({ error: error instanceof Error ? error.message : "暂时无法访问" });
    });
    return () => { active = false; };
  }, [attempt]);
  return { result, retry: () => { setResult(null); setAttempt(n => n + 1); } };
}

function Feedback({ message, retry }: { message: string; retry?: () => void }) {
  return <div className="fa-feedback" role="status">{message}
    {retry && <button onClick={retry}>重试</button>}
  </div>;
}

type Location = { projectId: string; path: string; source: FileSource };
function Reader({ projectId, source, path, back }: Location & { back: () => void }) {
  const { result, retry } = useReader(async () => previewText(await source.readFile(projectId, path)));
  const name = path.split("/").at(-1);
  const text = result && "data" in result ? result.data.text : undefined;
  return <div className="fa-reader">
    <div className="fa-filerow">
      <button aria-label="返回目录" title="返回目录" onClick={back}><ArrowLeft size={16}/></button>
      <strong title={path}>{name}</strong><small>只读</small>
      {text !== undefined && <CopyButton label="复制内容" value={text}/>}
    </div>
    {!result ? <Feedback message="正在读取…"/> :
      "error" in result ? <Feedback message={"读取失败 · " + result.error} retry={retry}/> :
      "message" in result.data ? <Feedback message={result.data.message}/> :
      !text ? <Feedback message="空文件"/> :
      <pre tabIndex={0} aria-label="文件内容" dir="auto">{text}</pre>}
  </div>;
}

type BranchProps = Location & {
  tree: boolean;
  expanded: Set<string>;
  directory: string;
  filter: string;
  toggle: (path: string) => void;
  enter: (path: string) => void;
  openFile: (path: string) => void;
};
function Branch(props: BranchProps) {
  const { projectId, path, source, tree, expanded, directory, filter, enter, toggle, openFile } = props;
  const { result, retry } = useReader(async () => childrenOf(path, await source.listDirectory(projectId, path)));
  const [limit, setLimit] = useState(160);
  const current = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const row = current.current;
    if (!row || !tree) return;
    const list = row.closest<HTMLElement>(".fa-scroll");
    if (!list) return;
    const bounds = list.getBoundingClientRect();
    const rect = row.getBoundingClientRect();
    if (rect.top < bounds.top || rect.bottom > bounds.bottom) list.scrollTop += rect.top - bounds.top;
  }, [directory, tree, result]);
  if (!result) return <Feedback message="正在加载…"/>;
  if ("error" in result) return <Feedback message={"目录加载失败 · " + result.error} retry={retry}/>;
  if (!result.data.length) return <Feedback message="空目录"/>;
  const rows = filter ? result.data.filter(entry => entry.name.toLowerCase().includes(filter)) : result.data;
  if (!rows.length) return <Feedback message="当前目录没有匹配项"/>;
  const page = rows.slice(0, limit);
  // Keep a directory reached through a filter visible when returning to a large tree.
  if (tree && directory && rows.length > limit) {
    const branch = rows.find(entry => entry.isDir && (directory === entry.path || directory.startsWith(entry.path + "/")));
    if (branch && !page.includes(branch)) page.push(branch);
  }
  return <ul className="fa-branch">
    {page.map(entry => {
      const { name, isDir, path: target } = entry;
      const open = isDir && tree && expanded.has(target);
      const Icon = isDir ? (open ? FolderOpen : Folder) : /\.(tsx?|jsx?|css|html|json|py|rs|vue)$/i.test(name) ? FileCode2 : FileText;
      return <li key={target}>
        <div className="fa-row" ref={isDir && directory === target ? current : null} data-current={isDir && directory === target}>
          <button className="fa-item" title={target} aria-expanded={isDir && tree ? open : undefined}
            onClick={() => !isDir ? openFile(target) : tree ? toggle(target) : enter(target)}>
            {tree && (isDir ? (open ? <ChevronDown size={14}/> : <ChevronRight size={14}/>) : <i/>)}
            <Icon className={isDir ? "fa-directory" : "fa-doc"} size={17}/>
            <span>{name}</span>
            {isDir && !tree && <ChevronRight size={14}/>}
          </button>
          {isDir && tree && <button className="fa-enter" aria-label={"进入 " + name} title="下钻进入" onClick={() => enter(target)}><ChevronRight size={15}/></button>}
        </div>
        {open && <Branch {...props} path={target}/>}
      </li>;
    })}
    {rows.length > page.length && <li><button className="fa-more" onClick={() => setLimit(n => n + 160)}>显示更多 · 剩余 {rows.length - page.length} 项</button></li>}
  </ul>;
}

function Browser({ project, source, mode, setMode }: {
  project: Project; source: FileSource; mode: Mode; setMode: (mode: Mode) => void;
}) {
  const [directory, setDirectory] = useState("");
  const [expanded, setExpanded] = useState(new Set<string>());
  const [file, setFile] = useState("");
  const [query, setQuery] = useState("");
  const [revision, setRevision] = useState(0);
  const crumbs = useRef<HTMLElement>(null);
  const filter = query.trim().toLowerCase();
  const tree = mode === "tree" && !filter;
  const path = tree ? "" : directory;
  useEffect(() => {
    if (crumbs.current) crumbs.current.scrollLeft = crumbs.current.scrollWidth;
  }, [directory, file]);

  function navigate(target: string, next: Mode = mode) {
    setDirectory(target);
    setExpanded(previous => {
      const opened = new Set([...previous, ...ancestors(target)]);
      if (next === "tree" && target !== directory && (!target || directory.startsWith(target + "/"))) {
        const child = ancestors(directory).find(item => parentPath(item) === target);
        if (child) opened.delete(child);
      }
      return opened;
    });
    setMode(next);
    setFile("");
    setQuery("");
  }
  function toggle(target: string) {
    const next = new Set(expanded);
    if (next.has(target)) {
      next.delete(target);
      if (directory === target || directory.startsWith(target + "/")) setDirectory(parentPath(target));
    } else {
      next.add(target);
      setDirectory(target);
    }
    setExpanded(next);
  }
  function openFile(target: string) {
    setDirectory(parentPath(target));
    setFile(target);
  }
  return <>
    <div className="fa-toolbar">
      <div className="fa-modes" role="group" aria-label="目录视图">
        <button aria-pressed={mode === "tree"} onClick={() => navigate(directory, "tree")}><FolderTree size={15}/>树形</button>
        <button aria-pressed={mode === "folders"} onClick={() => navigate(directory, "folders")}><List size={16}/>下钻</button>
      </div>
      <span className="fa-spacer"/>
      <button title="返回上级" aria-label="返回上级" disabled={!directory && !file} onClick={() => navigate(file ? directory : parentPath(directory))}><ArrowUp size={16}/></button>
      <button title="刷新" aria-label="刷新" onClick={() => setRevision(n => n + 1)}><RefreshCw size={15}/></button>
    </div>
    <div className="fa-path">
      <nav aria-label="目录路径" ref={crumbs}>
        <button title={project.name} aria-label="项目根目录" onClick={() => navigate("")}><House size={14}/>根目录</button>
        {ancestors(directory).map(target => <React.Fragment key={target}>
          <ChevronRight size={13}/><button aria-label={"前往 " + target} onClick={() => navigate(target)} title={target}>{target.split("/").at(-1)}</button>
        </React.Fragment>)}
      </nav>
      <CopyButton key={file || directory} value={file || directory || "."} label="复制相对路径"/>
    </div>
    <div className="fa-listing" hidden={!!file}>
      <label className="fa-search"><Search size={15}/>
        <input placeholder="筛选当前目录" aria-label="筛选当前目录" value={query} onChange={e => setQuery(e.target.value)}/>
        {query && <button aria-label="清空筛选" onClick={() => setQuery("")}><X size={14}/></button>}
      </label>
      <div className="fa-scroll" key={revision + ":" + path}>
        <Branch {...{ tree, expanded, directory, filter, toggle, openFile, source, path }}
          projectId={project.id} enter={target => navigate(target, "folders")}/>
      </div>
    </div>
    {file && <Reader key={revision + ":" + file} path={file} projectId={project.id} source={source} back={() => setFile("")}/>}
  </>;
}

type Point = { x: number; y: number };
function useDrag() {
  const [point, setPoint] = useState<Point>();
  const origin = useRef<{ id: number; pointer: Point; start: Point } | null>(null);
  const moved = useRef(false);
  const position = point ? { "--fa-x": point.x + "px", "--fa-y": point.y + "px" } as React.CSSProperties : undefined;
  const stop = () => { origin.current = null; };
  const handlers = {
    onPointerDown(e: React.PointerEvent<HTMLElement>) {
      if (!e.isPrimary || e.button !== 0) return;
      const el = e.currentTarget;
      const box = el.closest<HTMLElement>("[data-float]")!;
      moved.current = false;
      origin.current = {
        id: e.pointerId, pointer: { x: e.clientX, y: e.clientY },
        start: { x: box.offsetLeft, y: box.offsetTop }
      };
      el.setPointerCapture(e.pointerId);
    },
    onPointerMove(e: React.PointerEvent<HTMLElement>) {
      const base = origin.current;
      if (!base || base.id !== e.pointerId) return;
      const dx = e.clientX - base.pointer.x;
      const dy = e.clientY - base.pointer.y;
      if (Math.hypot(dx, dy) < 5 && !moved.current) return;
      moved.current = true;
      setPoint({ x: base.start.x + dx, y: base.start.y + dy });
    },
    onPointerUp: stop, onPointerCancel: stop, onLostPointerCapture: stop
  };
  return { handlers, position, moved };
}

export default defineClientPlugin({
  activate(ctx) {
    const theme = ctx.optional(OmniServices.Theme);
    const listeners = new Set<() => void>();
    const subscribe = (fn: () => void) => { listeners.add(fn); return () => { listeners.delete(fn); }; };
    function workspace() {
      const projects = ctx.get(OmniServices.Projects);
      const list = projects.list();
      const activeId = ctx.optional(OmniServices.Router)?.activeProjectId;
      const active = projects.getActive() ?? list.find(p => p.id === activeId) ?? null;
      return {
        projects: orderProjects(list, active), active: active?.id ?? "",
        source: ctx.optional(OmniServices.Files), dark: theme?.resolvedPolarity === "dark"
      };
    }
    let state = { ...workspace(), visible: false, minimized: false, chosen: "" };
    const snapshot = () => state;
    const update = (patch: Partial<typeof state>) => {
      state = { ...state, ...patch };
      listeners.forEach(fn => fn());
    };
    function refresh() {
      const next = workspace();
      const unchanged = next.projects.length === state.projects.length && next.projects.every((p, i) => {
        const prev = state.projects[i];
        return p.id === prev.id && p.name === prev.name && p.path === prev.path;
      });
      if (unchanged && next.dark === state.dark && next.active === state.active && !!next.source === !!state.source) return;
      const keep = state.chosen !== next.active && next.projects.some(p => p.id === state.chosen);
      update({ ...next, chosen: keep ? state.chosen : "", visible: state.visible && !!next.projects.length });
    }
    ctx.get(OmniServices.Projects).subscribe(refresh);
    ctx.optional(OmniServices.Router)?.subscribe(refresh);
    // Workspace services may be rebound when entering a node after startup.
    ctx.setInterval(refresh, 1200);
    const close = () => update({ visible: false, minimized: false, chosen: "" });
    const toggle = () => {
      refresh();
      if (state.visible && !state.minimized) close();
      else update({ visible: true, minimized: false });
      return { open: state.visible };
    };
    ctx.commands.register({ id: "file-assistant.toggle", title: "文件助手", keybinding: "Mod+Shift+Y", slash: "/file-assistant", run: toggle });
    ctx.ui.registerMenu({ id: "file-assistant-menu", menuId: "header/more", label: "文件助手", icon: "folder-open", command: "file-assistant.toggle" });

    function Assistant() {
      const { projects, chosen, active, dark, visible, minimized, source } = useSyncExternalStore(subscribe, snapshot, snapshot);
      const project = projects.find(p => p.id === chosen) ?? projects[0];
      const [mode, setMode] = useState<Mode>("tree");
      const launch = useDrag();
      const panel = useDrag();
      const trigger = useRef<HTMLButtonElement>(null);
      const dialog = useRef<HTMLElement>(null);
      const shown = visible && !minimized;
      useEffect(() => {
        if (!shown) return;
        dialog.current?.focus({ preventScroll: true });
        function escape(e: KeyboardEvent) {
          if (e.key !== "Escape" || e.defaultPrevented || e.isComposing) return;
          e.stopPropagation();
          close();
          trigger.current?.focus({ preventScroll: true });
        }
        window.addEventListener("keydown", escape, true);
        return () => window.removeEventListener("keydown", escape, true);
      }, [shown]);
      const example = React.useMemo(() => project && !source ? exampleSource(project) : undefined, [project, source]);
      if (!visible && !project) return null;
      return <div className="omni-fa" data-dark={dark} data-open={shown}>
        <style>{styles}</style>
        <button data-float="" className="fa-launch" aria-label={minimized ? "继续浏览文件" : "打开文件助手"} hidden={shown} ref={trigger}
          title="文件助手 · 拖动移位 · Mod+Shift+Y" style={launch.position} {...launch.handlers}
          onClick={e => { if (!e.detail || !launch.moved.current) toggle(); }}>
          <FolderClosed size={20}/>{minimized && <i/>}
        </button>
        {visible && <section data-float="" role="dialog" aria-label="文件助手" className="fa-panel" hidden={minimized}
          style={panel.position} ref={dialog} tabIndex={-1}>
          <header>
            <div className="fa-handle" {...panel.handlers} title="拖动文件助手">
              <Folders size={18}/><strong>文件助手</strong>
              {!source && project && <small>示例文件</small>}
              <GripHorizontal className="fa-grip" size={16}/>
            </div>
            <button aria-label="收起文件助手" title="收起并保留位置" onClick={() => update({ minimized: true })}><Minus size={17}/></button>
            <button aria-label="关闭文件助手" title="关闭" onClick={close}><X size={17}/></button>
          </header>
          {!project ? <Feedback message="请先打开一个项目"/> : <>
            <div className="fa-project">
              <label title={project.path}><FolderOpen size={17}/>
                <select value={project.id} aria-label="选择项目" onChange={e => update({ chosen: e.target.value === active ? "" : e.target.value })}>
                  {projects.map(p => <option key={p.id} value={p.id}>{p.name}{active === p.id ? " · 当前项目" : ""}</option>)}
                </select>
                <ChevronsUpDown size={15}/>
              </label>
              {active && chosen && <button onClick={() => update({ chosen: "" })}>回到当前</button>}
            </div>
            <Browser key={JSON.stringify([project.id, project.path, !!source])} project={project} source={source ?? example!} mode={mode} setMode={setMode}/>
          </>}
        </section>}
      </div>;
    }
    ctx.ui.wrapRegion("shell.overlays", Inner => function FileOverlay(props) {
      return <><Inner {...props}/><Assistant/></>;
    });
  }
});

const styles = `
.omni-fa {
  position:absolute; inset:0; pointer-events:none; z-index:58; color-scheme:light; container-type:inline-size;
  --fa-bg:#fff; --fa-fg:#1a2a38; --fa-sub:#657586; --fa-edge:#e1e8eb; --fa-soft:#f3f6f8;
  --fa-ink:#096d69; --fa-wash:#e6f5f2; --fa-folder:#56a99a; --fa-doc:#627da0;
  color:var(--fa-fg); font:13px/1.5 system-ui,sans-serif;
}
.omni-fa[data-dark=true] {
  --fa-bg:#1d252c; --fa-fg:#e4edf5; --fa-sub:#acbbc7; --fa-edge:#354049; --fa-soft:#27323b;
  --fa-ink:#81dcca; --fa-wash:#193d3e; --fa-folder:#67beae; --fa-doc:#a4bee1; color-scheme:dark;
}
.omni-fa[data-open=true] { z-index:61 }
.omni-fa * { box-sizing:border-box }
.omni-fa [hidden] { display:none !important }
.omni-fa button,.omni-fa select,.omni-fa input { font:inherit; color:inherit; border:0; background:transparent; margin:0; padding:0 }
.omni-fa button,.omni-fa select { cursor:pointer }
.omni-fa button { display:inline-flex; align-items:center; justify-content:center; gap:5px; border-radius:8px; min-height:30px; min-width:30px; position:relative }
.omni-fa button:hover:not(:disabled) { background:var(--fa-soft); color:var(--fa-ink) }
.omni-fa button:disabled { opacity:.36; cursor:default }
.omni-fa button:focus-visible,.omni-fa select:focus-visible,.omni-fa pre:focus-visible { outline:2px solid var(--fa-ink); outline-offset:-2px }
.omni-fa svg { flex:none }
.omni-fa [data-float] {
  position:absolute; pointer-events:auto; width:var(--fa-w); height:var(--fa-h);
  left:clamp(8px,var(--fa-x,calc(100% - var(--fa-w) - 14px)),calc(100% - var(--fa-w) - 8px));
  top:clamp(8px,var(--fa-y,var(--fa-top)),calc(100% - var(--fa-h) - 8px));
  border:1px solid var(--fa-edge); background:var(--fa-bg);
}
.omni-fa .fa-launch {
  --fa-w:38px; --fa-h:38px; --fa-top:calc(43% + 28px);
  border-radius:14px; box-shadow:0 4px 14px #13254918,0 2px 5px #1325490a;
  color:var(--fa-ink); touch-action:none; user-select:none;
}
.omni-fa .fa-launch svg { fill:var(--fa-wash) }
.omni-fa .fa-launch i { width:9px; height:9px; border:2px solid var(--fa-bg); background:var(--fa-ink); border-radius:50%; position:absolute; right:1px; top:1px }
.omni-fa .fa-panel {
  --fa-w:min(374px,calc(100% - 16px)); --fa-h:min(534px,calc(100% - 20px)); --fa-top:calc((100% - var(--fa-h)) / 2);
  display:flex; flex-direction:column; border-radius:20px; overflow:hidden; outline:0;
  box-shadow:0 18px 54px #0c1c3926,0 4px 12px #0c1c390d;
}
.omni-fa header,.omni-fa .fa-handle,.omni-fa .fa-project,.omni-fa .fa-project label,.omni-fa .fa-toolbar,
.omni-fa .fa-modes,.omni-fa .fa-path,.omni-fa nav,.omni-fa .fa-row,.omni-fa .fa-search,.omni-fa .fa-filerow { display:flex; align-items:center }
.omni-fa header { padding:8px 10px 7px 16px; color:var(--fa-sub) }
.omni-fa .fa-handle { gap:8px; cursor:grab; touch-action:none; user-select:none; flex:1; height:36px; color:var(--fa-ink) }
.omni-fa .fa-handle:active { cursor:grabbing }
.omni-fa .fa-handle strong { font-size:14px; color:var(--fa-fg) }
.omni-fa small { background:var(--fa-wash); color:var(--fa-ink); font-size:11px; font-weight:500; padding:2px 6px; border-radius:6px; white-space:nowrap }
.omni-fa .fa-grip { margin-left:auto; margin-right:12px; color:var(--fa-sub); opacity:.55 }
.omni-fa .fa-project { margin:0 14px; gap:8px; color:var(--fa-ink) }
.omni-fa .fa-project label { min-width:0; flex:1; background:var(--fa-wash); border-radius:11px; position:relative }
.omni-fa .fa-project label svg { position:absolute; pointer-events:none; left:11px }
.omni-fa .fa-project label svg:last-child { left:auto; right:10px }
.omni-fa select { width:100%; height:40px; border-radius:11px; padding:0 32px 0 36px; appearance:none; text-overflow:ellipsis; font-weight:600 }
.omni-fa option { color:var(--fa-fg); background:var(--fa-bg) }
.omni-fa .fa-project button { white-space:nowrap; font-size:12px; padding-inline:4px }
.omni-fa .fa-toolbar { padding:12px 14px 6px; gap:3px; color:var(--fa-sub) }
.omni-fa .fa-spacer { flex:1 }
.omni-fa .fa-modes { background:var(--fa-soft); border-radius:11px; padding:3px; gap:2px; font-size:12px }
.omni-fa .fa-modes button { padding:0 12px; min-height:28px }
.omni-fa .fa-modes button[aria-pressed=true] { background:var(--fa-bg); box-shadow:0 1px 4px #15344d1c; color:var(--fa-ink); font-weight:600 }
.omni-fa .fa-path { margin:0 14px 6px; color:var(--fa-sub); font-size:12px }
.omni-fa nav { flex:1; min-width:0; overflow-x:auto; scrollbar-width:thin }
.omni-fa nav button { flex:none; padding:0 5px; white-space:nowrap }
.omni-fa nav button:last-child { color:var(--fa-ink) }
.omni-fa .fa-listing,.omni-fa .fa-reader { min-height:0; display:flex; flex:1; flex-direction:column; padding:0 10px 12px }
.omni-fa .fa-search { gap:7px; padding:0 6px 0 10px; margin:0 4px 8px; border:1px solid var(--fa-edge); border-radius:9px; color:var(--fa-sub); font-size:12px; min-height:34px }
.omni-fa .fa-search:focus-within { border-color:var(--fa-ink) }
.omni-fa .fa-search input { min-width:0; width:100%; height:30px; outline:none; color:var(--fa-fg) }
.omni-fa input::placeholder { color:var(--fa-sub) }
.omni-fa .fa-scroll,.omni-fa pre {
  overflow:auto; overscroll-behavior:contain; scrollbar-width:thin;
  scrollbar-color:color-mix(in srgb,var(--fa-sub) 38%,transparent) transparent;
}
.omni-fa .fa-branch { list-style:none; margin:0; padding:0; min-width:130px }
.omni-fa .fa-branch .fa-branch { border-left:1px solid var(--fa-edge); padding-left:5px; margin-left:15px }
.omni-fa .fa-row { border-radius:9px; color:var(--fa-fg) }
.omni-fa .fa-row:hover { background:var(--fa-soft) }
.omni-fa .fa-row[data-current=true] { background:var(--fa-wash); color:var(--fa-ink); font-weight:600 }
.omni-fa .fa-item { flex:1; min-width:0; gap:7px; min-height:36px; justify-content:flex-start; padding:0 9px }
.omni-fa .fa-item:hover:not(:disabled) { background:transparent }
.omni-fa .fa-item i { width:14px; flex:none }
.omni-fa .fa-item span,.omni-fa .fa-filerow strong { flex:1; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; min-width:0; text-align:left }
.omni-fa .fa-enter { color:var(--fa-sub) }
.omni-fa .fa-directory { color:var(--fa-folder); fill:color-mix(in srgb,var(--fa-folder) 22%,transparent) }
.omni-fa .fa-doc { color:var(--fa-doc) }
.omni-fa .fa-more { color:var(--fa-ink); padding:4px 8px; font-size:12px }
.omni-fa .fa-filerow { gap:6px; border-block:1px solid var(--fa-edge); padding:5px 0 }
.omni-fa pre { flex:1; min-height:0; white-space:pre; user-select:text; font:12px/1.8 ui-monospace,Consolas,monospace; tab-size:2; margin:8px 0 0; background:var(--fa-soft); border-radius:10px; padding:12px; color:inherit }
.omni-fa .fa-feedback { padding:14px 10px; font-size:12px; overflow-wrap:anywhere; text-align:center; color:var(--fa-sub) }
.omni-fa .fa-feedback button { margin-left:7px; color:var(--fa-ink) }
.omni-fa .fa-notice { position:absolute; right:0; top:100%; z-index:1; font-size:12px; padding:4px 10px; white-space:nowrap; border-radius:8px; color:var(--fa-bg); background:var(--fa-fg) }
@container (max-width:480px) {
  .omni-fa select,.omni-fa input { font-size:16px }
  .omni-fa .fa-item { min-height:40px }
}
@container (max-width:310px) {
  .omni-fa .fa-modes button { padding:0 6px }
  .omni-fa .fa-grip { display:none }
}
`;

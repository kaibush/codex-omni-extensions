import React, { useEffect, useRef, useState, useSyncExternalStore } from "react";
import {
  ArrowLeft, ArrowUp, FolderInput, Maximize2, Minimize2, SquarePen, Check, ChevronDown, ChevronRight, ChevronsUpDown, Copy, FileCode2, FileText,
  Folder, FolderClosed, FolderOpen, FolderTree, Folders, GripHorizontal, House, List, Minus,
  RefreshCw, Search, X
} from "lucide-react";
import {
  defineClientPlugin, OmniServices, type OmniFilesService, type OmniProjectSummary
} from "@codex-omni/plugin-sdk";

type FileSource = Pick<OmniFilesService, "listDirectory" | "readFile"> & { readBlob?: (path: string) => Promise<Blob> };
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

export function resolvePath(value: string, root: string, relativeTo = "") {
  const normalize = (s: string) => s.replace(/\\/g, "/");
  let path = normalize(value);
  const base = normalize(root).replace(/\/+$/, "");
  if (!path || /[\0\r\n]/.test(path)) throw new Error("请输入文件或文件夹路径");
  if (/^(?:\/|[a-z]:)/i.test(path)) {
    if (!root || (path !== base && !path.startsWith(base + "/"))) {
      throw new Error("路径超出当前根目录，请切换项目或选择服务器路径");
    }
    path = path.slice(base.length);
    relativeTo = "";
  }
  const parts = relativeTo ? relativeTo.split("/") : [];
  for (const part of path.split("/")) {
    if (!part || part === ".") continue;
    if (part === "..") {
      if (!parts.length) throw new Error("路径超出当前目录范围");
      parts.pop();
    } else parts.push(part);
  }
  return parts.join("/");
}

type ServerDirectory = {
  path: string; parent: string | null; roots: { name: string; path: string }[];
  entries: (Entry & { readable?: boolean })[]; filesListed: boolean;
};
type ServerFilesystem = {
  browse: (path?: string) => Promise<ServerDirectory>;
  inspectFile: (path: string) => Promise<{ path: string; name: string }>;
  source: (root: string) => FileSource;
};

// The SDK asset URL already carries the deployment prefix and the node owning
// this plugin. Use that same server for the public, authenticated read APIs.
export function serverFilesystemBase(assetUrl: string) {
  const match = assetUrl.match(/^(.*?)\/api\/plugins\/[^/]+\/assets\//);
  return match ? match[1] + "/api/filesystem" : undefined;
}
function fullPath(root: string, relative: string) {
  return root.replace(/\\/g, "/").replace(/\/+$/, "") + "/" + resolvePath(relative || ".", root);
}
export function serverParent(path: string) {
  const normalized = path.replace(/\\/g, "/").replace(/\/+$/, "");
  const parent = normalized.slice(0, normalized.lastIndexOf("/"));
  return /^[a-z]:$/i.test(parent) ? parent + "/" : parent || "/";
}
function projectAt(path: string, projects: Project[]) {
  return projects.filter(project => {
    try { resolvePath(path, project.path); return !!project.path; } catch { return false; }
  }).sort((a, b) => b.path.length - a.path.length)[0];
}
export function serverFilesystem(assetUrl: string, projects: Project[], files?: FileSource, signal?: AbortSignal): ServerFilesystem | undefined {
  const base = serverFilesystemBase(assetUrl);
  if (!base) return;
  async function request(route: string, path?: string) {
    const response = await fetch(base + route + (path ? "?path=" + encodeURIComponent(path) : ""), {
      method: "GET", credentials: "include", ...(signal ? { signal } : {})
    });
    if (!response.ok) {
      const data = await response.json().catch(() => ({}));
      throw new Error(data.message ?? data.error ?? "服务器读取失败 · HTTP " + response.status);
    }
    return response;
  }
  const browse: ServerFilesystem["browse"] = async path => {
    const data = await (await request("/browse", path)).json() as Omit<ServerDirectory, "filesListed" | "entries"> & { entries: { name: string; path: string; readable: boolean }[] };
    const project = files && projectAt(data.path, projects);
    // The public filesystem browser lists directories. Within a registered
    // project, the SDK also supplies files without creating or changing projects.
    const entries = project ? childrenOf(resolvePath(data.path, project.path), await files!.listDirectory(project.id, resolvePath(data.path, project.path)))
      .map(entry => ({ ...entry, path: fullPath(project.path, entry.path) }))
      : data.entries.map(entry => ({ ...entry, isDir: true }));
    return { ...data, entries, filesListed: !!project };
  };
  return {
    browse,
    async inspectFile(path) {
      return (await request("/file/meta", path)).json();
    },
    source(root) {
      return {
        async listDirectory(_, relative = "") {
          const path = fullPath(root, relative);
          const project = files && projectAt(path, projects);
          if (project) return childrenOf(resolvePath(path, project.path), await files!.listDirectory(project.id, resolvePath(path, project.path)))
            .map(entry => ({ ...entry, path: resolvePath(fullPath(project.path, entry.path), root) }));
          return (await browse(path)).entries.map(entry => ({ ...entry, path: resolvePath(entry.path, root) }));
        },
        async readFile(_, path) {
          const data = await (await request("/file", fullPath(root, path))).json() as { content: string };
          return { content: data.content, encoding: "utf8" };
        },
        async readBlob(path) {
          return (await request("/file/download", fullPath(root, path))).blob();
        }
      };
    }
  };
}

function ServerPicker({ filesystem, initialPath, kind, select, dismiss }: {
  filesystem: ServerFilesystem; initialPath: string; kind: "directory" | "file";
  select: (path: string, isDirectory: boolean) => void; dismiss: () => void;
}) {
  const [input, setInput] = useState(initialPath);
  const [directory, setDirectory] = useState<ServerDirectory>();
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [limit, setLimit] = useState(160);
  const request = useRef(0);
  async function load(path?: string) {
    const id = ++request.current;
    setBusy(true); setMessage("");
    try {
      const next = await filesystem.browse(path);
      if (id !== request.current) return;
      setDirectory(next); setInput(next.path); setLimit(160);
    } catch (error) {
      if (id === request.current) setMessage(error instanceof Error ? error.message : "目录不可用");
    } finally { if (id === request.current) setBusy(false); }
  }
  useEffect(() => { void load(initialPath || undefined); return () => { request.current++; }; }, [filesystem, initialPath]);
  async function open(path: string) {
    const id = ++request.current;
    setBusy(true); setMessage("");
    try {
      if (!/^(?:\/|[a-z]:[\/\\])/i.test(path) || /[\0\r\n]/.test(path)) throw new Error("请输入服务器上的完整文件路径");
      const file = await filesystem.inspectFile(path);
      if (id === request.current) select(file.path, false);
    } catch (error) {
      if (id === request.current) setMessage(error instanceof Error ? error.message : "文件不可用");
    } finally { if (id === request.current) setBusy(false); }
  }
  const rows = (directory?.entries ?? []).filter(entry => kind === "file" || entry.isDir)
    .sort((a, b) => Number(b.isDir) - Number(a.isDir) || collate.compare(a.name, b.name));
  return <div className="fa-server" aria-label={kind === "directory" ? "选择服务器文件夹" : "选择服务器文件"}>
    <div className="fa-filerow"><strong>{kind === "directory" ? "选择服务器文件夹" : "选择服务器文件"}</strong>
      <button aria-label="取消服务器路径选择" onClick={dismiss}><X size={16}/></button>
    </div>
    <form className="fa-jump" onSubmit={e => { e.preventDefault(); if (!busy) void (kind === "file" ? open(input.trim()) : load(input.trim() || undefined)); }}>
      <div><input autoFocus disabled={busy} aria-label="服务器完整路径" placeholder={kind === "file" ? "/root/project/README.md" : "/root/project"} value={input}
        onKeyDown={e => { if (e.key === "Escape") { e.stopPropagation(); dismiss(); } }} onChange={e => setInput(e.target.value)}/>
        <button type="submit" disabled={busy}>{kind === "file" ? "打开文件" : "前往"}</button></div>
    </form>
    <div className="fa-roots">{directory?.roots.map(root => <button key={root.path} title={root.path} disabled={busy} onClick={() => void load(root.path)}><House size={14}/>{root.name}</button>)}</div>
    <div className="fa-path"><button aria-label="服务器上级目录" disabled={busy || !directory?.parent} onClick={() => void load(directory?.parent ?? undefined)}><ArrowUp size={15}/></button>
      <span title={directory?.path}>{directory?.path || "正在读取服务器目录…"}</span>
      <button aria-label="刷新服务器目录" disabled={busy} onClick={() => void load(directory?.path || initialPath || undefined)}><RefreshCw size={15}/></button>
    </div>
    <span className="fa-server-note">浏览当前 Codex Omni 或子 agent 所在服务器。{kind === "file" && !directory?.filesListed ? "项目外文件请输入完整路径。" : ""}</span>
    {message && <Feedback message={message}/>}
    <div className="fa-scroll" aria-busy={busy}>
      {!directory ? <Feedback message={busy ? "正在加载…" : "可输入服务器路径后重试"}/> : <ul className="fa-branch">
        {rows.slice(0, limit).map(entry => <li key={entry.path}><button className="fa-item" title={entry.path} disabled={busy || entry.readable === false}
          onClick={() => void (entry.isDir ? load(entry.path) : open(entry.path))}>
          {entry.isDir ? <Folder size={17}/> : <FileText size={17}/>}<span>{entry.name}</span>{entry.isDir && <ChevronRight size={14}/>}
        </button></li>)}
        {rows.length > limit && <li><button className="fa-more" onClick={() => setLimit(n => n + 160)}>显示更多 · 剩余 {rows.length - limit} 项</button></li>}
        {!rows.length && <li><Feedback message="当前目录没有可浏览的条目"/></li>}
      </ul>}
    </div>
    {kind === "directory" && <button className="fa-select-directory" disabled={busy || !!message || !directory || input.trim() !== directory.path}
      onClick={() => directory && select(directory.path, true)}>选择此文件夹</button>}
  </div>;
}

function PathPicker({ project, source, directory, move, dismiss }: {
  project: Project; source: FileSource; directory: string;
  move: (path: string, isDirectory: boolean) => void; dismiss: () => void;
}) {
  const [input, setInput] = useState(directory || ".");
  const [message, setMessage] = useState("");
  const request = useRef(0);
  useEffect(() => () => { request.current++; }, []);
  async function go() {
    const id = ++request.current;
    try {
      const text = input.trim();
      const target = resolvePath(text, project.path, /^\.{1,2}([/\\]|$)/.test(text) ? directory : "");
      if (!target) return move("", true);
      const parent = parentPath(target);
      setMessage("正在查找…");
      const rows = childrenOf(parent, await source.listDirectory(project.id, parent));
      if (request.current !== id) return;
      const item = rows.find(row => row.path === target);
      if (!item) throw new Error("找不到该路径，请检查项目和文件名");
      move(item.path, item.isDir);
    } catch (error) {
      if (request.current === id) setMessage(error instanceof Error ? error.message : "路径不可用");
    }
  }
  return <form className="fa-jump" onSubmit={e => { e.preventDefault(); void go(); }}>
    <div>
      <input autoFocus aria-label="输入路径" placeholder="src/index.ts 或项目内完整路径" value={input}
        onKeyDown={e => { if (e.key === "Escape") { e.stopPropagation(); dismiss(); } }} onFocus={e => e.currentTarget.select()} onChange={e => { request.current++; setInput(e.target.value); setMessage(""); }}/>
      <button type="submit">前往</button>
      <button type="button" aria-label="取消路径输入" onClick={dismiss}><X size={15}/></button>
    </div>
    <span role="status">{message || (project.path ? "项目根目录 " + project.path : "从所选文件夹开始，可输入相对路径")}</span>
  </form>;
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
    ["index.html", `<!doctype html><html lang="zh-CN"><head><meta name="viewport" content="width=device-width"><link rel="stylesheet" href="./demo.css"></head>
<body><main><div></div><h1>潮汐时钟</h1><p>点击圆环暂停</p></main><script src="./demo.js"></script></body></html>`],
    ["demo.css", `body { margin:0; display:grid; place-items:center; min-height:100vh; background:linear-gradient(155deg,#f6f7f9,#eceff4); color:#262d38; font:14px system-ui; text-align:center }
div { width:min(30vw,32vh); aspect-ratio:1; border:1px solid #9aa5b4; border-radius:50%; margin:auto; cursor:pointer; animation:orbit 4s linear infinite; box-shadow:inset 0 0 30px #8c98a936 }
div:before { content:""; display:block; width:20%; aspect-ratio:1; margin:-10% auto; border-radius:50%; background:#3c4654; box-shadow:0 0 0 6px #3c46541f }
@keyframes orbit { to { transform:rotate(360deg) } }
h1 { font-size:20px; margin:24px auto 0 }
p { margin:6px auto; color:#5a6575 }`],
    ["demo.js", `const ring = document.querySelector("div");
ring.onclick = () => {
  const pause = ring.style.animationPlayState !== "paused";
  ring.style.animationPlayState = pause ? "paused" : "running";
  document.querySelector("p").textContent = pause ? "点击继续" : "点击圆环暂停";
};`],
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
const mediaTypes: Record<string, string> = {
  png: "image/png", jpeg: "image/jpeg", jpg: "image/jpeg", webp: "image/webp", gif: "image/gif",
  avif: "image/avif", bmp: "image/bmp", svg: "image/svg+xml", webm: "video/webm", mp4: "video/mp4",
  mp3: "audio/mpeg", wav: "audio/wav", ogg: "audio/ogg", pdf: "application/pdf"
};
function extension(path: string) {
  return path.split(".").pop()?.toLowerCase() ?? "";
}
function mediaType(path: string) {
  const ext = extension(path);
  return Object.hasOwn(mediaTypes, ext) ? mediaTypes[ext] : "";
}

export function companionPath(owner: string, value: string) {
  const ref = value.trim().split(/[?#]/)[0];
  if (!ref) return;
  try {
    const path = decodeURIComponent(ref);
    if (/^(?:[a-z][\w+.-]*:|[/\\])/i.test(path)) return;
    return resolvePath(path, "", parentPath(owner)) || undefined;
  } catch { return; }
}

async function dataUri(blob: Blob) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

// Build the preview off-document. Only adjacent, typed resources are resolved
// through the selected source. No frame receives a bridge to the file service.
export async function htmlDocument({ source, projectId, path }: Location, text: string) {
  const doc = document.implementation.createHTMLDocument("");
  doc.documentElement.innerHTML = text;
  doc.querySelectorAll("base,meta[http-equiv],iframe,object,embed,frame,link:not([rel~=stylesheet])").forEach(el => el.remove());
  doc.querySelectorAll("a,area").forEach(el => {
    if (!el.getAttribute("href")?.startsWith("#")) el.removeAttribute("href");
  });
  const cache = new Map<string, string>();
  let budget = 8 * 1024 * 1024;
  let missing = 0;
  let requests = 0;
  async function resource(owner: string, ref: string, kind: "script" | "style" | "media") {
    if (!ref || /^(?:#|data:)/i.test(ref)) return ref;
    const target = companionPath(owner, ref);
    const mime = target && mediaType(target);
    const valid = target && (kind === "script" ? /\.m?js$/i.test(target)
      : kind === "style" ? /\.css$/i.test(target) : mime && mime !== "application/pdf");
    try {
      if (!valid || !target || budget <= 0) throw new Error();
      let url = cache.get(target);
      if (!url) {
        if (++requests > 48) throw new Error();
        let blob = kind === "media" ? await source.readBlob?.(target) : undefined;
        if (!blob || kind !== "media") {
          if (kind === "media" && extension(target) !== "svg") throw new Error();
          const data = previewText(await source.readFile(projectId, target));
          if (data.text === undefined) throw new Error();
          const body = kind === "style" ? await css(target, data.text) : data.text;
          blob = new File([body], target, { type: kind === "style" ? "text/css" : kind === "script" ? "text/javascript" : "image/svg+xml" });
        }
        if (blob.size > budget) throw new Error();
        url = await dataUri(blob);
        cache.set(target, url);
      }
      budget -= url.length;
      if (budget < 0) throw new Error();
      return url + (ref.includes("#") ? "#" + ref.split("#")[1] : "");
    } catch {
      missing++;
      return "data:,";
    }
  }
  async function css(owner: string, raw: string) {
    let output = "", offset = 0;
    for (const item of raw.matchAll(/url\(\s*["']?([^"')\s]+)["']?\s*\)/gi)) {
      if (/^(#|data:)/i.test(item[1])) continue;
      output += raw.slice(offset, item.index) + 'url("' + await resource(owner, item[1], "media") + '")';
      offset = item.index! + item[0].length;
    }
    return output + raw.slice(offset);
  }
  for (const el of doc.querySelectorAll("link[href],script[src],img[src],video[src],audio[src],source[src],style,[style]")) {
    const kind = el.localName === "link" ? "style" : el.localName === "script" ? "script" : "media";
    const attr = kind === "style" ? "href" : "src";
    const ref = el.getAttribute(attr);
    if (ref) {
      el.removeAttribute("integrity");
      el.setAttribute(attr, await resource(path, ref, kind));
    }
    if (el.localName === "style") el.textContent = await css(path, el.textContent ?? "");
    if (el.hasAttribute("style")) el.setAttribute("style", await css(path, el.getAttribute("style")!));
  }
  const policy = "default-src 'none'; script-src 'unsafe-inline' data:; style-src 'unsafe-inline' data:; img-src data: blob:; media-src data: blob:; font-src data:; connect-src 'none'; base-uri 'none'; form-action 'none'; frame-src 'none'; object-src 'none'";
  const meta = doc.createElement("meta");
  meta.httpEquiv = "Content-Security-Policy";
  meta.content = policy;
  doc.head.prepend(meta);
  return { html: "<!doctype html>" + doc.documentElement.outerHTML, missing };
}

function HtmlPreview({ location, text }: { location: Location; text: string }) {
  const { result, retry } = useReader(() => htmlDocument(location, text));
  const [run, setRun] = useState(0);
  const [phone, setPhone] = useState(false);
  if (!result) return <Feedback message="正在准备预览…"/>;
  if ("error" in result) return <Feedback message={result.error} retry={retry}/>;
  const { html, missing } = result.data;
  return <>
    <div className="fa-run">
      <span>隔离运行 · 仅本地</span>
      <button onClick={() => setPhone(!phone)} aria-pressed={phone}>{phone ? "自适应" : "手机宽度"}</button>
      <button title="重新运行" aria-label="重新运行" onClick={() => setRun(n => n + 1)}><RefreshCw size={14}/></button>
    </div>
    {missing > 0 && <div role="status" className="fa-warning">{missing} 项资源未加载，请检查相对路径或外部依赖。</div>}
    <iframe className="fa-frame" data-phone={phone} title="HTML 动态预览" key={run}
      sandbox="allow-scripts" referrerPolicy="no-referrer" srcDoc={html}/>
  </>;
}

function Media({ blob, type, path }: { blob: Blob; type: string; path: string }) {
  const [url, setUrl] = useState("");
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const href = URL.createObjectURL(blob);
    setUrl(href);
    return () => URL.revokeObjectURL(href);
  }, [blob]);
  if (!url || failed) return <Feedback message={failed ? "无法预览该格式" : "正在加载…"}/>;
  return <div className="fa-media">
    {type.startsWith("image/") ? <img src={url} alt={path} onError={() => setFailed(true)}/> :
      type.startsWith("audio/") ? <audio controls src={url} onError={() => setFailed(true)}/> :
      type.startsWith("video/") ? <video controls src={url} onError={() => setFailed(true)}/> :
      <iframe title="PDF 预览" src={url}/>}
  </div>;
}

export function tableRows(text: string, separator: string) {
  const rows: string[][] = [];
  let row: string[] = [], value = "", quoted = false;
  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    if (char === '"') {
      if (quoted && text[i + 1] === '"') { value += '"'; i++; }
      else quoted = !quoted;
    } else if (!quoted && (char === separator || char === "\n" || char === "\r")) {
      row.push(value);
      value = "";
      if (char !== separator) {
        if (char === "\r" && text[i + 1] === "\n") i++;
        rows.push(row);
        row = [];
        if (rows.length > 300) return rows;
      }
    } else value += char;
  }
  if (row.length || value) rows.push([...row, value]);
  return rows;
}

function inlineMarkdown(text: string) {
  return text.split(/(\*\*[^*\n]+\*\*|`[^`\n]+`)/g).map((part, i) =>
    i % 2 === 0 ? part : part[0] === "`" ? <code key={i}>{part.slice(1, -1)}</code> : <strong key={i}>{part.slice(2, -2)}</strong>);
}

function Markdown({ text }: { text: string }) {
  const lines = text.split(/\r?\n/);
  const blocks: React.ReactNode[] = [];
  for (let i = 0; i < lines.length && i < 3000; i++) {
    const line = lines[i];
    if (!line.trim()) continue;
    if (line.startsWith("```")) {
      const start = i + 1;
      while (++i < lines.length && !lines[i].startsWith("```")) { /* collect code lines */ }
      blocks.push(<pre key={i}>{lines.slice(start, i).join("\n")}</pre>);
    } else if (/^#{1,6} /.test(line)) {
      blocks.push(<h3 key={i} data-level={line.indexOf(" ")}>{inlineMarkdown(line.slice(line.indexOf(" ") + 1))}</h3>);
    } else if (/^> /.test(line)) blocks.push(<blockquote key={i}>{inlineMarkdown(line.slice(2))}</blockquote>);
    else if (/^[-*+] /.test(line)) blocks.push(<div key={i}>•　{inlineMarkdown(line.slice(2))}</div>);
    else blocks.push(<p key={i}>{inlineMarkdown(line)}</p>);
  }
  return <article className="fa-markdown">{blocks}{lines.length > 3000 && <small>长文档请切换至原始内容</small>}</article>;
}

function Preview({ location, text }: { location: Location; text: string }) {
  const ext = extension(location.path);
  const svg = React.useMemo(() => ext === "svg" ? new Blob([text], { type: "image/svg+xml" }) : null, [text, ext]);
  if (svg) return <Media type={svg.type} blob={svg} path={location.path}/>;
  if (ext === "html" || ext === "htm") return <HtmlPreview text={text} location={location}/>;
  if (ext === "md" || ext === "markdown") return <Markdown text={text}/>;
  if (ext === "csv" || ext === "tsv") {
    const rows = tableRows(text, ext === "csv" ? "," : "\t");
    return <div className="fa-table">
      {(rows.length > 300 || rows.some(row => row.length > 60)) && <small>表格预览最多显示 300 行、60 列</small>}
      <table><tbody>{rows.slice(0, 300).map((row, i) => <tr key={i}>{row.slice(0, 60).map((cell, j) =>
        i ? <td key={j}>{cell}</td> : <th key={j}>{cell}</th>)}</tr>)}</tbody></table>
    </div>;
  }
  if (ext === "json") {
    try { return <pre className="fa-json">{JSON.stringify(JSON.parse(text), null, 2)}</pre>; }
    catch { return <Feedback message="JSON 格式有误，请查看原始内容"/>; }
  }
  const lines = text.split("\n");
  if (lines.length > 4000) return <pre className="fa-wrapped">{text}</pre>;
  return <pre className="fa-wrapped">{lines.map((line, i) =>
    <span key={i} className="fa-code-line" data-number={i + 1}>{line || " "}</span>)}</pre>;
}

function Reader({ projectId, source, path, back }: Location & { back: () => void }) {
  const name = path.split("/").at(-1);
  const type = mediaType(path);
  const binary = type && type !== "image/svg+xml";
  const [preview, setPreview] = useState(false);
  const { result, retry } = useReader(async () => {
    if (binary) {
      const blob = await source.readBlob?.(path);
      if (!blob) throw new Error("当前服务器接口无法读取该媒体文件，请选择服务器文件路径后重试。");
      return { blob } as const;
    }
    return previewText(await source.readFile(projectId, path));
  });
  const text = result && "data" in result && "text" in result.data ? result.data.text : undefined;
  return <div className="fa-reader">
    <div className="fa-filerow">
      <button aria-label="返回目录" title="返回目录" onClick={back}><ArrowLeft size={16}/></button>
      <strong title={path}>{name}</strong><small>只读</small>
      {text !== undefined && <CopyButton label="复制内容" value={text}/>}
    </div>
    {!result ? <Feedback message="正在读取…"/> :
      "error" in result ? <Feedback message={"读取失败 · " + result.error} retry={retry}/> :
      "blob" in result.data ? <Media type={type} path={path} blob={result.data.blob}/> :
      "message" in result.data ? <Feedback message={result.data.message}/> :
      !text ? <Feedback message="空文件"/> : <>
        <div className="fa-switch" role="group" aria-label="文件视图">
          <button aria-pressed={!preview} onClick={() => setPreview(false)}>原始</button>
          <button aria-pressed={preview} onClick={() => setPreview(true)}>预览</button>
          <span>{/\.html?$/i.test(path) ? "预览会运行脚本" : text.length.toLocaleString() + " 字符"}</span>
        </div>
        {preview ? <Preview location={{ projectId, source, path }} text={text}/> :
          <pre tabIndex={0} aria-label="文件内容" dir="auto">{text}</pre>}
      </>}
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

function Browser({ project, source, mode, setMode, initialFile = "" }: {
  project: Project; source: FileSource; mode: Mode; setMode: (mode: Mode) => void; initialFile?: string;
}) {
  const [jump, setJump] = useState(false);
  const [directory, setDirectory] = useState(parentPath(initialFile));
  const [expanded, setExpanded] = useState(new Set(ancestors(parentPath(initialFile))));
  const [file, setFile] = useState(initialFile);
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
    setJump(false);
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
    {jump ? <PathPicker project={project} source={source} directory={directory} dismiss={() => setJump(false)}
      move={(target, isDir) => {
        navigate(isDir ? target : parentPath(target), "folders");
        if (!isDir) setFile(target);
      }}/> : <div className="fa-path">
      <nav aria-label="目录路径" ref={crumbs}>
        <button title={project.name} aria-label="项目根目录" onClick={() => navigate("")}><House size={14}/>根目录</button>
        {ancestors(directory).map(target => <React.Fragment key={target}>
          <ChevronRight size={13}/><button aria-label={"前往 " + target} onClick={() => navigate(target)} title={target}>{target.split("/").at(-1)}</button>
        </React.Fragment>)}
      </nav>
      <button className="fa-edit" aria-label="输入路径" title="输入文件或目录路径" onClick={() => setJump(true)}><SquarePen size={13}/>路径</button>
      <CopyButton key={file || directory} value={file || directory || "."} label="复制相对路径"/>
    </div>}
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
        source: ctx.optional(OmniServices.Files), dark: theme?.resolvedPolarity === "dark",
        serverAsset: ctx.assetUrl("illustrations/cover.svg")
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
      if (unchanged && next.dark === state.dark && next.active === state.active && !!next.source === !!state.source && next.serverAsset === state.serverAsset) return;
      const keep = state.chosen !== next.active && next.projects.some(p => p.id === state.chosen);
      update({ ...next, chosen: keep ? state.chosen : "" });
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
      const { projects, chosen, active, dark, visible, minimized, source, serverAsset } = useSyncExternalStore(subscribe, snapshot, snapshot);
      const filesystem = React.useMemo(() => serverFilesystem(serverAsset, projects, source, ctx.scope.signal), [serverAsset, projects, source]);
      const [selected, setSelected] = useState<{ project: Project; source: FileSource; file: string; revision: number }>();
      const [wide, setWide] = useState(false);
      const [pick, setPick] = useState(false);
      const [picker, setPicker] = useState<"directory" | "file">();
      useEffect(() => {
        if (!visible) { setSelected(undefined); setWide(false); setPick(false); setPicker(undefined); }
      }, [visible]);
      useEffect(() => { setSelected(undefined); setPick(false); setPicker(undefined); }, [serverAsset]);
      function selectServer(path: string, isDirectory: boolean) {
        if (!filesystem) return;
        const root = isDirectory ? path : serverParent(path);
        setSelected({ project: { id: "server:" + root, name: root.replace(/\\/g, "/").split("/").filter(Boolean).at(-1) || root, path: root },
          source: filesystem.source(root), file: isDirectory ? "" : resolvePath(path, root), revision: Date.now() });
        setPick(false); setPicker(undefined);
      }
      const project = selected?.project ?? projects.find(p => p.id === chosen) ?? projects[0];
      const [mode, setMode] = useState<Mode>("tree");
      const launch = useDrag();
      const panel = useDrag();
      const trigger = useRef<HTMLButtonElement>(null);
      const dialog = useRef<HTMLElement>(null);
      const shown = visible && !minimized;
      useEffect(() => {
        if (!shown || picker) return;
        dialog.current?.focus({ preventScroll: true });
        function escape(e: KeyboardEvent) {
          if (e.key !== "Escape" || e.defaultPrevented || e.isComposing) return;
          if (e.target instanceof HTMLInputElement && e.target.closest(".fa-jump")) return;
          e.stopPropagation();
          close();
          trigger.current?.focus({ preventScroll: true });
        }
        window.addEventListener("keydown", escape, true);
        return () => window.removeEventListener("keydown", escape, true);
      }, [shown, picker]);
      const example = React.useMemo(() => project && !selected && !source ? exampleSource(project) : undefined, [project, source, selected]);
      const projectSource = React.useMemo(() => project && source ? {
        listDirectory: source.listDirectory.bind(source), readFile: source.readFile.bind(source),
        ...(filesystem ? { readBlob: filesystem.source(project.path).readBlob } : {})
      } : undefined, [project, source, filesystem]);
      return <div className="omni-fa" data-dark={dark} data-open={shown}>
        <style>{styles}</style>
        <button data-float="" className="fa-launch" aria-label={minimized ? "继续浏览文件" : "打开文件助手"} hidden={shown} ref={trigger}
          title="文件助手 · 拖动移位 · Mod+Shift+Y" style={launch.position} {...launch.handlers}
          onClick={e => { if (!e.detail || !launch.moved.current) toggle(); }}>
          <FolderClosed size={20}/>{minimized && <i/>}
        </button>
        {visible && <section data-float="" role="dialog" aria-label="文件助手" className="fa-panel" hidden={minimized}
          data-wide={wide} style={panel.position} ref={dialog} tabIndex={-1}>
          <header>
            <div className="fa-handle" {...panel.handlers} title="拖动文件助手">
              <Folders size={18}/><strong>文件助手</strong>
              {selected ? <small>服务器</small> : !source && project && <small>示例文件</small>}
              <GripHorizontal className="fa-grip" size={16}/>
            </div>
            <button title={wide ? "还原大小" : "放大预览"} aria-label={wide ? "还原大小" : "放大预览"} onClick={() => setWide(!wide)}>
              {wide ? <Minimize2 size={16}/> : <Maximize2 size={16}/>}
            </button>
            <button aria-label="收起文件助手" title="收起并保留位置" onClick={() => update({ minimized: true })}><Minus size={17}/></button>
            <button aria-label="关闭文件助手" title="关闭" onClick={close}><X size={17}/></button>
          </header>
          <>
            <div className="fa-project">
              <label title={project?.path}><FolderOpen size={17}/>
                <select value={project?.id ?? ""} aria-label="选择项目" disabled={!project} onChange={e => {
                  setSelected(undefined); setPick(false); setPicker(undefined);
                  update({ chosen: e.target.value === active ? "" : e.target.value });
                }}>
                  {!project && <option value="">选择服务器路径</option>}
                  {selected && <option value={selected.project.id}>{selected.project.name} · 服务器</option>}
                  {projects.map(p => <option key={p.id} value={p.id}>{p.name}{active === p.id ? " · 当前项目" : ""}</option>)}
                </select>
                <ChevronsUpDown size={15}/>
              </label>
              {active && (chosen || selected) && <button onClick={() => { setSelected(undefined); setPick(false); setPicker(undefined); update({ chosen: "" }); }}>回到当前</button>}
              <button title="选择服务器文件或文件夹" aria-label="选择服务器路径" aria-expanded={pick} onClick={() => setPick(!pick)}><FolderInput size={18}/></button>
            </div>
            {pick && <div className="fa-picker-options">
              <button onClick={() => { setPicker("directory"); setPick(false); }}>选择服务器文件夹</button>
              <button onClick={() => { setPicker("file"); setPick(false); }}>选择服务器文件</button>
              <span>读取当前 Codex Omni 或子 agent 所在服务器的路径。</span>
            </div>}
            {picker ? filesystem ? <ServerPicker key={picker} filesystem={filesystem} initialPath={project?.path ?? ""} kind={picker} select={selectServer} dismiss={() => setPicker(undefined)}/>
              : <Feedback message="当前环境未提供服务器文件接口"/>
              : project ? <Browser key={JSON.stringify([serverAsset, project.id, project.path, !!source, selected?.revision])} project={project}
                source={selected?.source ?? projectSource ?? example!} mode={mode} setMode={setMode} initialFile={selected?.file ?? ""}/>
                : <Feedback message="请选择服务器文件夹或文件"/>}
          </>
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
  --fa-bg:var(--popover,var(--background,#ffffff));
  --fa-fg:var(--foreground,#1f2329);
  --fa-sub:var(--muted-foreground,#66707d);
  --fa-edge:var(--border,rgba(31,35,41,.12));
  --fa-soft:var(--muted,color-mix(in srgb,var(--fa-fg) 6%,transparent));
  --fa-ink:var(--live-accent,var(--primary,#323842));
  --fa-wash:var(--live-accent-soft,color-mix(in srgb,var(--fa-ink) 10%,transparent));
  --fa-folder:color-mix(in srgb,var(--fa-ink) 78%,var(--fa-fg));
  --fa-doc:var(--fa-sub);
  color:var(--fa-fg); font:13px/1.5 system-ui,sans-serif;
}
.omni-fa[data-dark=true] {
  --fa-bg:var(--popover,var(--background,#1b1e24));
  --fa-fg:var(--foreground,#eef0f4);
  --fa-sub:var(--muted-foreground,#9ea7b4);
  --fa-edge:var(--border,rgba(238,240,244,.14));
  --fa-soft:var(--muted,color-mix(in srgb,var(--fa-fg) 8%,transparent));
  --fa-ink:var(--live-accent,var(--primary,#cfd6e2));
  --fa-wash:var(--live-accent-soft,color-mix(in srgb,var(--fa-ink) 16%,transparent));
  --fa-folder:color-mix(in srgb,var(--fa-ink) 80%,var(--fa-fg));
  --fa-doc:var(--fa-sub); color-scheme:dark;
}
.omni-fa[data-open=true] { z-index:61 }
.omni-fa * { box-sizing:border-box }
.omni-fa [hidden] { display:none !important }
.omni-fa button,.omni-fa select,.omni-fa input { font:inherit; color:inherit; border:0; background:transparent; margin:0; padding:0 }
.omni-fa button,.omni-fa select { cursor:pointer }
.omni-fa button { display:inline-flex; align-items:center; justify-content:center; gap:5px; border-radius:8px; min-height:30px; min-width:30px; position:relative }
.omni-fa button:hover:not(:disabled) { background-color:var(--fa-soft); color:var(--fa-ink) }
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
@media (max-width:767px) {
  .omni-fa .fa-launch {
    --fa-w:44px; --fa-h:44px; --fa-x:calc(100% - var(--fa-w) - 8px); --fa-top:calc(43% + 24px);
    border:6px solid transparent; background-clip:padding-box; box-shadow:inset 0 0 0 1px var(--fa-edge);
  }
  .omni-fa .fa-launch svg { width:16px; height:16px }
}
.omni-fa .fa-launch i { width:9px; height:9px; border:2px solid var(--fa-bg); background:var(--fa-ink); border-radius:50%; position:absolute; right:1px; top:1px }
.omni-fa .fa-panel {
  --fa-w:min(404px,calc(100% - 16px)); --fa-h:min(592px,calc(100% - 20px)); --fa-top:calc((100% - var(--fa-h)) / 2);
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
 .omni-fa .fa-panel[data-wide=true] { --fa-w:calc(100% - 16px); --fa-h:calc(100% - 16px); border-radius:14px }
.omni-fa .fa-picker-options,.omni-fa .fa-jump div { display:flex; flex-wrap:wrap; align-items:center; gap:5px }
.omni-fa .fa-picker-options,.omni-fa .fa-jump { margin:6px 14px; font-size:12px; color:var(--fa-sub) }
.omni-fa .fa-picker-options span,.omni-fa .fa-jump span { display:block; width:100%; overflow-wrap:anywhere }
.omni-fa .fa-picker-options button,.omni-fa .fa-jump button[type=submit],.omni-fa .fa-path .fa-edit { padding:0 8px; background:var(--fa-soft); color:var(--fa-ink) }
.omni-fa .fa-jump input { flex:1; min-width:0; border:1px solid var(--fa-edge); border-radius:8px; height:32px; padding:0 6px }
.omni-fa .fa-server { min-height:0; flex:1; display:flex; flex-direction:column; padding:6px 14px 12px; overflow:auto }
.omni-fa .fa-server .fa-jump,.omni-fa .fa-server .fa-path { margin:6px 0; flex:none }
.omni-fa .fa-server .fa-path { display:flex; align-items:center; gap:4px }
.omni-fa .fa-server .fa-path span { flex:1; min-width:0; white-space:nowrap; overflow:hidden; text-overflow:ellipsis }
.omni-fa .fa-server .fa-scroll { flex:1; min-height:60px }
.omni-fa .fa-server .fa-scroll[aria-busy=true] { opacity:.6 }
.omni-fa .fa-server .fa-item { display:flex; width:100%; border-radius:9px }
.omni-fa .fa-server-note { font-size:11px; color:var(--fa-sub); margin-bottom:6px; flex:none }
.omni-fa .fa-roots { display:flex; flex-wrap:wrap; gap:4px; flex:none; font-size:12px; color:var(--fa-ink) }
.omni-fa .fa-select-directory { background:var(--fa-wash); color:var(--fa-ink); margin-top:8px; font-size:12px; flex:none }
.omni-fa .fa-path .fa-edit { font-size:12px; flex:none }
.omni-fa .fa-listing,.omni-fa .fa-reader { overflow:auto }
.omni-fa .fa-switch,.omni-fa .fa-run { display:flex; align-items:center; gap:4px; font-size:12px; padding-top:5px; flex:none; color:var(--fa-sub) }
.omni-fa .fa-switch span { margin-left:auto; font-size:11px }
.omni-fa .fa-switch button { padding:0 12px }
.omni-fa .fa-switch button[aria-pressed=true] { color:var(--fa-ink); background:var(--fa-wash); font-weight:600 }
.omni-fa .fa-run span { flex:1; padding-left:5px }
.omni-fa .fa-run button { color:var(--fa-ink); padding:0 4px }
.omni-fa .fa-warning { color:var(--fa-sub); font-size:11px; padding:4px 6px }
.omni-fa .fa-frame,.omni-fa .fa-media,.omni-fa .fa-media iframe { display:block; background:white; border:0; border-radius:10px; flex:1; width:100%; min-height:100px; margin:5px auto 0 }
.omni-fa .fa-frame[data-phone=true] { max-width:390px }
.omni-fa .fa-media { display:flex; align-items:center; justify-content:center; overflow:auto; background:var(--fa-soft) }
.omni-fa .fa-media img,.omni-fa .fa-media video,.omni-fa .fa-media audio { max-width:100%; max-height:100%; object-fit:contain }
.omni-fa .fa-media iframe { height:100% }
.omni-fa .fa-markdown,.omni-fa .fa-table { flex:1; overflow:auto; overflow-wrap:anywhere; overscroll-behavior:contain; padding:6px 10px; line-height:1.7; user-select:text; scrollbar-width:thin }
.omni-fa .fa-markdown h3 { font-weight:650; margin:12px 0 6px; font-size:15px }
.omni-fa .fa-markdown h3[data-level="1"] { margin-top:3px; font-size:21px }
.omni-fa .fa-markdown h3[data-level="2"] { font-size:17px }
.omni-fa .fa-markdown p { margin:6px 0 }
.omni-fa .fa-markdown code,.omni-fa .fa-markdown blockquote { background:var(--fa-soft); border-radius:6px; padding:3px 5px; margin:0 }
.omni-fa .fa-table table { border-spacing:0; text-align:left; font-size:12px; width:100% }
.omni-fa .fa-table th,.omni-fa .fa-table td { border-bottom:1px solid var(--fa-edge); padding:6px 9px; white-space:pre }
.omni-fa .fa-table th { position:sticky; top:0; background:var(--fa-wash); color:var(--fa-ink) }
.omni-fa .fa-wrapped { white-space:pre-wrap; overflow-wrap:anywhere }
.omni-fa .fa-code-line { display:grid; grid-template-columns:4ch 1fr; column-gap:10px }
.omni-fa .fa-code-line::before { content:attr(data-number); font-size:11px; text-align:right; color:var(--fa-sub); user-select:none }
@container (max-width:480px) {
  .omni-fa select,.omni-fa input { font-size:16px }
  .omni-fa .fa-item { min-height:40px }
}
@container (max-width:360px) {
  .omni-fa .fa-modes button { padding:0 6px }
  .omni-fa .fa-grip { display:none }
}
`;

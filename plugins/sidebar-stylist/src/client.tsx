import React, { useEffect, useSyncExternalStore } from "react";
import { Check, Eye, EyeOff, FolderOpen, MessageSquare, Palette, RotateCcw, X } from "lucide-react";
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

type Style = Record<(typeof sliders)[number][0], number> & { palette: number; font: number; lines: boolean };
export const presets: Style[] = [
  { palette: 0, font: 0, transparency: 36, blur: 20, radius: 12, size: 13, space: 4, highlight: 14, lines: false },
  { palette: 1, font: 0, transparency: 26, blur: 16, radius: 10, size: 13, space: 3, highlight: 16, lines: true },
  { palette: 2, font: 0, transparency: 30, blur: 24, radius: 15, size: 14, space: 5, highlight: 15, lines: false },
  { palette: 3, font: 1, transparency: 18, blur: 12, radius: 7, size: 14, space: 6, highlight: 12, lines: true }
];

export function normalizeStyle(data: unknown): Style {
  const raw = (data && typeof data === "object" ? data : {}) as Partial<Style>;
  const result = { ...presets[0] };
  for (const [key, , min, max] of sliders) {
    const value = raw[key];
    if (typeof value === "number" && Number.isFinite(value)) result[key] = Math.max(min, Math.min(max, Math.round(value)));
  }
  for (const key of ["palette", "font"] as const) {
    const value = raw[key];
    if (typeof value === "number" && Number.isInteger(value) && value >= 0 && value < (key === "font" ? fonts : palettes).length) result[key] = value;
  }
  if (typeof raw.lines === "boolean") result.lines = raw.lines;
  return result;
}

function variables(s: Style, dark: boolean) {
  const palette = palettes[s.palette];
  return {
    "--st-ink": dark ? palette.glow : palette.ink,
    "--st-surface": dark ? palette.dark : palette.light,
    "--st-fill": "color-mix(in srgb, var(--st-surface) " + (100 - s.transparency) + "%, transparent)",
    "--st-blur": "blur(" + s.blur + "px)",
    "--st-radius": s.radius + "px",
    "--st-size": s.size + "px",
    "--st-space": s.space + "px",
    "--st-font": fonts[s.font].css,
    "--st-focus": "color-mix(in srgb, var(--st-ink) " + s.highlight + "%, transparent)",
    "--st-rule": s.lines ? "color-mix(in srgb, var(--st-ink) 20%, transparent)" : "transparent",
    "--st-mark": s.highlight ? "var(--st-ink)" : "transparent"
  } as React.CSSProperties;
}

// Only the SDK's sidebar region gets these theme rules. Inner retains ownership of all navigation.
const sidebarCss = `
.omni-styled[data-styled] aside {
  background:var(--st-fill) !important;
  -webkit-backdrop-filter:var(--st-blur) !important;
  backdrop-filter:var(--st-blur) !important;
  border-inline-end-color:var(--st-rule) !important;
  scrollbar-color:color-mix(in srgb,var(--st-ink) 30%, transparent) transparent;
  scrollbar-width:thin;
}
.omni-styled aside [role="group"] { border-inline-start-color:var(--st-rule) !important }
.omni-styled aside .project-row,
.omni-styled aside .session-row,
.omni-styled aside > div > button:has(> span):not([aria-label]) {
  font-size:var(--st-size) !important; font-family:var(--st-font) !important;
  border-radius:var(--st-radius) !important;
  margin-block:var(--st-space) !important;
  min-height:calc(var(--st-size) + 17px);
}
.omni-styled aside .project-row button[title] > span:nth-child(2),
.omni-styled aside .session-row button[title] > span > span:first-child > span,
.omni-styled aside > div > button:not([aria-label]) > span:first-of-type { font-size:var(--st-size) !important; font-family:var(--st-font) !important }
.omni-styled aside > div > button:has(> svg):not([aria-label]),
.omni-styled aside .project-row { border-block-end:1px solid var(--st-rule) }
.omni-styled aside .session-row > button,
.omni-styled aside .project-row > button { margin-block:0 !important; min-height:0 }
.omni-styled aside .session-row:hover,
.omni-styled aside .project-row:hover,
.omni-styled aside button:not([aria-label]):hover { background-color:color-mix(in srgb,var(--st-ink) 7%, transparent) !important }
.omni-styled[data-styled] aside .session-row.is-active-session,
.omni-styled[data-styled] aside button.active,
.omni-styled[data-styled] aside [aria-current="page"] {
  background:var(--st-focus) !important;
  box-shadow:inset 3px 0 var(--st-mark) !important;
  color:var(--st-ink) !important;
}
`;

export default defineClientPlugin({
  activate(ctx) {
    const theme = ctx.get(OmniServices.Theme);
    const storage = ctx.optional(OmniServices.Storage);
    theme.injectCss(sidebarCss);
    let state = { style: presets[0], original: false, open: false, dark: theme.resolvedPolarity === "dark", failed: false };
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
      update({ style, original: false });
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
      const { style, dark, original } = useSyncExternalStore(subscribe, snapshot, snapshot);
      return <div className={original ? undefined : "omni-styled"} data-styled="" style={{ display: "contents", ...variables(style, dark) }}>
        <Inner {...props} />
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
      return <div className="omni-st" data-dark={dark} style={variables(style, dark)}>
        <style>{panelCss}</style>
        <button className="st-launch" hidden={open} ref={trigger} title="侧栏美化大师 · Mod+Shift+L" aria-label="打开侧栏美化大师" onClick={toggle}><Palette size={19}/></button>
        {open && <section role="dialog" aria-label="侧栏美化大师" className="st-panel">
          <header><Palette size={18}/><strong>侧栏美化大师</strong>
            <button title="恢复默认" aria-label="恢复默认" onClick={() => change(presets[0])}><RotateCcw size={15}/></button>
            <button title="关闭" aria-label="关闭侧栏美化大师" ref={close} onClick={toggle}><X size={17}/></button>
          </header>
          <div className="st-scroll">
            <div className="st-demo" aria-label="样式示例">
              <div><span><FolderOpen size={15}/>工作空间</span><span><MessageSquare size={14}/>界面设计稿</span></div>
            </div>
            <div className="st-choices" role="group" aria-label="风格预设">
              {palettes.map((p, i) => <button key={p.name} aria-pressed={style.palette === i} onClick={() => change(presets[i])}>
                <i style={{ background: "linear-gradient(135deg," + p.light + " 25%," + p.glow + ")" }}>{style.palette === i && <Check size={12}/>}</i>{p.name}
              </button>)}
            </div>
            <div className="st-font">字体<div>{fonts.map((f, i) => <button key={f.name} style={{fontFamily:f.css}} aria-pressed={style.font === i} onClick={() => change({ ...style, font: i })}>{f.name}</button>)}</div></div>
            {sliders.map(([key, label, min, max, unit]) => <label key={key} className="st-slider">{label}
              <input type="range" min={min} max={max} value={style[key]} style={{ "--st-progress": 100 * (style[key] - min) / (max - min) + "%" } as React.CSSProperties} aria-label={label} aria-valuetext={style[key] + unit} onChange={e => change({ ...style, [key]: e.target.valueAsNumber })}/>
              <output>{style[key]}{unit}</output>
            </label>)}
            {failed && <small role="status">未能同步样式，本次调整仅在当前窗口生效。</small>}
          </div>
          <footer>
            <label><input type="checkbox" checked={style.lines} onChange={e => change({ ...style, lines: e.target.checked })}/>分隔线</label>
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
.omni-st button.st-launch:hover { background:var(--st-surface); border-color:var(--st-ink) }
.omni-st .st-panel {
  display:flex; flex-direction:column; top:50%; width:min(322px,calc(100% - 28px)); max-height:calc(100% - 22px);
  border-radius:20px; overflow:hidden; box-shadow:0 18px 54px #0c1c3926,0 4px 12px #0c1c390d;
}
.omni-st header,.omni-st footer,.omni-st footer label,.omni-st .st-font,.omni-st .st-font>div { display:flex; gap:5px; align-items:center }
.omni-st header { padding:11px 12px 9px 18px; color:var(--st-muted) }
.omni-st header > svg { color:var(--st-ink) }
.omni-st strong { flex:1; padding-left:4px; color:var(--st-fg); font-size:14px }
.omni-st .st-scroll { padding:0 17px 10px; overflow:auto; scrollbar-width:thin; overscroll-behavior:contain }
.omni-st .st-demo { background:radial-gradient(ellipse at top right,var(--st-ink),transparent 84%),var(--st-soft); border:1px solid var(--st-edge); border-radius:12px; overflow:hidden; isolation:isolate }
.omni-st .st-demo div { background:var(--st-fill); backdrop-filter:var(--st-blur); padding:6px 10px; line-height:1.4; font-family:var(--st-font); font-size:var(--st-size) }
.omni-st .st-demo span { display:flex; align-items:center; gap:8px; padding:4px 9px; border-bottom:1px solid var(--st-rule) }
.omni-st .st-demo span+span { border:none; margin:var(--st-space) 0 0 15px; color:var(--st-ink); background:var(--st-focus); border-radius:var(--st-radius); box-shadow:inset 3px 0 var(--st-mark) }
.omni-st .st-choices { display:grid; grid-template-columns:repeat(4,1fr); gap:5px; margin:13px 0 }
.omni-st .st-choices button { font-size:12px; border:1px solid var(--st-edge); min-height:34px }
.omni-st .st-choices i { display:grid; place-items:center; color:#263347; width:16px; height:16px; border-radius:50%; border:1px solid #16284b14 }
.omni-st .st-choices [aria-pressed=true] { border-color:var(--st-ink); color:var(--st-ink) }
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
@container (max-width:320px) { .omni-st .st-choices button { flex-direction:column; gap:2px; padding:5px 0 } }
`;

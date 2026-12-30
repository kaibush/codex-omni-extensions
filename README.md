# Codex Omni Extensions (`codex-omni-extensions`)

**Codex Omni** 官方与社区主题、扩展插件独立研发与自动化热发布仓库。

通过本仓库开发主题或功能扩展，配合 **Codex Omni Studio** 的包内资源热读取与热发布接口，**修改壁纸、升级插件或上架新作品均无需修改 Studio 源码、无需重建 Docker 镜像**。

## 目录结构

```text
codex-omni-extensions/
├── themes/                         # 主题包（每个子目录独立对应一个 .omni-pkg）
│   ├── tidal-glass/                # 潮汐琉璃（日夜渐变、低动效静帧）
│   ├── ios27-celosia/              # iOS 27 · 叠浪 Celosia（暖米白叠浪与雾感淡紫液态玻璃）
│   ├── ios27-glow/                 # iOS 27 · 霓光 Glow（柔和棱镜流彩与悬浮胶囊泛光）
│   ├── ios27-halo/                 # iOS 27 · 光晕 Halo（低饱和银紫同心光环液态玻璃）
│   ├── ios27-golden-gate/          # macOS 27 · 暮湾 Golden Gate（晨雾暮湾层叠柔光）
│   ├── porcelain-tea/              # 白瓷茶歇（纯白瓷碟、窗影与茶汽）
│   ├── crane-mist/                 # 云岫归鹤（雾白山林与滑翔的丹顶鹤）
│   ├── silver-silk/                # 银绢流光（银白细绢与浮动珠光）
│   ├── citrus-veranda/             # 澄橘晴廊（地中海明暖橘光 + 斑驳橄榄摇影 / 暮色铁艺灯笼）
│   ├── prism-atelier/              # 流光画室（琉璃棱镜色散 + WebGL 着色器 + 五章交互光影巡展）
│   ├── sakura-tram/                # 春樱电车（晴空樱瓣 + 跨河电车穿梭 / 夜樱灯火）
│   ├── jade-courtyard/             # 青瓷竹庭（宋瓷天青 + 大静微动：月洞门、竹影、焚烟、石钵涟漪）
│   ├── kinetic-arcade/             # 波普电玩城（明亮波普撞色 + 孔版印刷几何跃动 / 霓虹线框）
│   ├── aurora-observatory/         # 极光星台（北欧昼静冰晕 / 极夜极光 + WebGL 着色器 + 星盘连星仪）
│   ├── paper-cove/                 # 晴湾纸舟（银白水面、纸舟与涟漪）
│   ├── rain-pond/                  # 听雨小池（柔焦雨窗散景 + 动态微雨）
│   ├── wind-meadow/                # 风过草甸
│   ├── tide-post/                  # 潮汐邮局
│   ├── lunar-radio/                # 月面电台
│   ├── meadow-rail/                # 山间小站
│   ├── wild-bend/                  # 旷野回湾
│   └── glacier-cyber-3d-suite/     # 冰原行者（3D 巡航探索 + 壁纸）
├── plugins/                        # 功能扩展插件（TSX + Vitest 单元测试）
│   ├── background-tuner/           # 背景调光台（悬浮实时调节透明度/明亮度/模糊度）
│   ├── code-pet/                   # 桌面灵宠（4 种动画灵宠 + AI 会话心情联动 + 投喂与接星星小游戏）
│   ├── focus-ritual/               # 心流仪式台（番茄专注环 + 呼吸引导 + Web Audio 实时自然白噪混音）
│   ├── prompt-alchemy/             # 提示词炼金炉（工程模板库 + 变量渲染 + 炼金胶囊融合一键注入）
│   ├── recent-sessions-pro/        # 最近对话增强
│   └── session-radar/              # 会话雷达
├── scripts/
│   ├── link-sdk.mjs                # 自动同步并链接 @codex-omni/plugin-sdk 与 @omni-studio/packager
│   ├── omni-ext.mjs                # 校验 / 打包 / 热发布 / 真机热推 / 脚手架 CLI
│   ├── bake-tidal-glass.mjs        # 用 Paper Shaders 离线生成潮汐琉璃 SVG
│   ├── render-paper-cove.py        # 重新渲染晴湾纸舟的日夜水面（NumPy、Pillow）
│   └── render-wallpapers.py        # 自然光影壁纸渲染脚本
└── .github/workflows/
    ├── validate.yml                # PR / Push 自动类型检查、单测与打包校验
    └── publish.yml                 # 合并 main 后自动打包并热发布变更作品到线上 Studio
```

## 快速开始

```bash
pnpm install        # 自动安装依赖并链接 @codex-omni/plugin-sdk 与 packager
pnpm ext:list       # 查看仓库内所有主题与插件
pnpm typecheck      # 全量 TypeScript 严格检查
pnpm test           # 使用真实 OmniKernel 运行全部插件单元测试
pnpm ext:check      # 校验全部 manifest.json、编译 TSX、校验资产路径与 SHA-256
pnpm ext:pack       # 打包全部 .omni-pkg 到 dist-packages/ 并生成 SHA256SUMS
```

> SDK 自动解析顺序：`OMNI_STUDIO_SDK_ROOT` 环境变量 -> 同级目录 `../codex-omni-studio` -> 自动浅克隆 `codex-omni-studio` 到 `.studio-sdk/`。本地开发与 GitHub Actions 均开箱即用。

## 导出配色与验证新作品

把主题的亮色和暗色变量写入 `dist-packages/<主题 ID>.css`。在 Studio 的「主题工坊 → 主题 → 包信息与明暗配色」展开「导入或导出 tweakcn / shadcn 配色」，载入文件并应用。配色文件只携带颜色变量。壁纸、布局和插件入口由完整的 `.omni-pkg` 提供。

```bash
pnpm ext:palette themes/ios27-halo themes/tidal-glass
pnpm ext:palette --out dist-packages/palettes    # 导出全部主题配色
pnpm ext:pack themes/tidal-glass plugins/focus-ritual
```

- **潮汐琉璃 1.0.0** 使用 `@paper-design/shaders` 的 MeshGradient 离线渲染日夜两张 WebP，再与潮线合成包内 SVG。预览时切换 `#day`、`#night`、`#live`、`#night-live`。开启系统减少动态效果后，日夜各自使用静帧。宿主的低负载和静态模式也选用静帧。减少透明度时侧栏和卡片使用实色。
- **心流仪式台 1.0.4** 在工作台内打开「心流仪式台」，依次检查开始、暂停、继续、完成和下一阶段。完成时有读屏提示。开启系统减少动态效果后，呼吸节律由文字和倒计时提示。

壁纸已入库。需要重新制图时执行 `pnpm exec playwright install chromium` 与 `pnpm bake:tidal-glass`，生成机需要 WebGL 2。发布更新前递增对应版本并执行 `pnpm typecheck`、`pnpm test`、`pnpm ext:check`。生成器与浏览器依赖只在开发端使用。[Paper Shaders 源码与许可](https://github.com/paper-design/shaders)

## 市场封面

在 `manifest.json` 的 `marketplace.coverAsset` 中填写包内封面路径，例如 `asset://illustrations/cover.svg`。Studio 会在首页插件列表、市场卡片和详情页显示这张图。未声明封面时，Studio 优先使用 `marketplace.screenshots` 中的首张有效包内图片。首页主题切换栏与在线模拟器仍读取主题的 `canvasBgMedia`。运行 `pnpm ext:check` 可检查这些文件是否已放入扩展目录。

## 开发新主题或新插件

### 1. 一键生成脚手架

```bash
# 新建壁纸主题
pnpm ext:new theme autumn-mist

# 新建功能插件
pnpm ext:new plugin quick-notes
```

### 2. 本地校验与真机热连调

```bash
# 仅校验或打包单个目录
pnpm ext:check themes/rain-pond
pnpm ext:pack themes/rain-pond

# 热推到运行中的 Codex Omni 宿主实时调试
pnpm ext:push plugins/background-tuner \
  --host https://your-omni.example.com \
  --token "$CODEX_OMNI_PLUGIN_DEV_TOKEN"
```

### 3. 免重启热发布到 Codex Omni Studio

```bash
# 发布指定主题或插件
pnpm ext:publish themes/rain-pond \
  --registry https://your-studio.example.com \
  --token "$OMNI_STUDIO_PUBLISH_TOKEN"

# 仅发布相对上一次提交有变动的目录
pnpm ext:publish --changed HEAD~1 \
  --registry https://your-studio.example.com \
  --token "$OMNI_STUDIO_PUBLISH_TOKEN"
```

也可以将 `pnpm ext:pack` 生成的 `.omni-pkg` 直接在 Studio 网页「插件市场 → 上传 `.omni-pkg`」中上传发布。

## 配置 GitHub Actions 自动热发布

在 GitHub 仓库 `Settings -> Secrets and variables -> Actions` 中配置以下两个 Secret：

| Secret 名称 | 说明 |
| --- | --- |
| `OMNI_STUDIO_REGISTRY_URL` | 线上 Studio 服务地址，例如 `https://space.lvyrix.com/omni-studio` |
| `OMNI_STUDIO_PUBLISH_TOKEN` | 与 Studio 容器环境变量 `OMNI_STUDIO_PUBLISH_TOKEN` 一致的发布令牌 |

配置完成后：
- 提交 PR 会自动触发 `validate.yml` 执行类型检查、单测与全量打包校验；
- 合并到 `main` 分支修改 `themes/**` 或 `plugins/**` 时，`publish.yml` 会自动对变更包编译、打包并热发布到线上 Studio 市场（也可在 Actions 页面手动 `workflow_dispatch` 指定单个目录发布）。

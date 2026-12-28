# Codex Omni Extensions (`codex-omni-extensions`)

Codex Omni 官方与社区主题、扩展插件独立研发仓库，通过 `omni-ext` CLI 编译打包 `.omni-pkg` 并免重启热发布至 `codex-omni-studio`。

## 约定

- 所有主题位于 `themes/<slug>/`，所有功能插件位于 `plugins/<slug>/`，每个目录必须包含合法的 Schema v3 `manifest.json`。
- 禁止修改微内核或耦合宿主私有实现；插件统一通过 `@codex-omni/plugin-sdk` 声明权限、服务依赖与槽位。
- 更新任意主题或插件后请递增 `manifest.json` 中的 `version`，并在提交前运行：

```bash
pnpm typecheck
pnpm test
pnpm ext:check
```

- 默认不执行 `git push`，除非用户明确要求推送远程仓库。

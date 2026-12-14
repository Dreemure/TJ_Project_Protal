<!--VITE PLUS START-->

# 使用 Vite+（统一 Web 工具链）

本项目使用 Vite+，它是在 Vite、Rolldown、Vitest、tsdown、Oxlint、Oxfmt 和 Vite Task 之上构建的一体化工具链。Vite+ 将运行时管理、包管理和前端工具整合进单一全局 CLI `vp`。Vite+ 与单独的 Vite 不同，它通过 `vp dev` 和 `vp build` 调用 Vite。运行 `vp help` 可查看命令列表，运行 `vp <command> --help` 可查看单个命令说明。

文档位于本地 `node_modules/vite-plus/docs` 或在线访问 https://viteplus.dev/guide/ 。

## 内置命令与脚本区别

`vp <name>` 执行内置命令，`vp run <name>` 执行 `package.json` 中的脚本或 `vite.config.ts` 中的任务。脚本不会覆盖同名内置命令，因此 `vp dev` 与 `vp run dev` 行为可能不同。请先查看 `package.json` 与 `vite.config.ts`，当项目定义了同名脚本或任务时请使用 `vp run <name>`。

## 工具版本查询

运行 `vp toolchain` 查看当前 Vite+ 版本及其包含的工具关系；可在后面指定工具名（例如 `vp toolchain vite`）。使用 `--global` 忽略本地 `vite-plus` 包，使用 `vp why <package>` 查看包管理依赖图。

## 提交前自查清单

- [ ] 拉取远端变更后、开始开发前先运行 `vp install`。
- [ ] 运行 `vp check` 与 `vp test` 完成格式化、代码检查、类型检查与单元测试。
- [ ] 检查 `vite.config.ts` 任务或 `package.json` 脚本是否包含必跑校验项，并通过 `vp run <script>` 执行。
- [ ] 如遇环境、运行时或包管理异常，运行 `vp env doctor` 并在求助时附上输出。

<!--VITE PLUS END-->

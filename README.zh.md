# session-archive-manager

在 DeepSeek Harness 设置页查看归档会话，支持取消归档、删除、批量删除与全量删除，并让归档会话保持不出现在左侧边栏。

> English: [README.md](README.md)

## 功能

- **查看**全部归档会话：标题、工作区、工作目录与最近更新时间。归档会话会被所有会话列表隐藏，只有这里能看到。
- **取消归档**单个或选中的会话：归档时保留的工作区归属槽位会被恢复，会话重新出现在原有位置。
- **删除**单个会话、**删除所选**或**全量删除**全部归档会话，均有内联确认，防止误删。
- **分组视图**：按工作区注册顺序分组（未归属的收进末尾的「未分组」），显示每组数量、运行中/空白徽标，以及带半选态的全选框。
- **让归档会话不出现在侧边栏（默认开启）**：插件会把侧边栏内置的归档筛选锁定为「隐藏已归档」，因此归档提示里的「筛选已归档会话」以及视图选项中的「全部对话（显示已归档）」「仅显示已归档」都不会在左侧边栏显示归档会话。在设置页取消勾选「在侧边栏隐藏归档会话」即可恢复 DSH 内置的筛选行为。
- **实时刷新**：列表跟随宿主的归档集合与会话摘要实时更新；操作通过运行时 store 即时生效。
- **本地化失败提示**：宿主拒绝被映射为稳定的错误码，并显示为可操作的中文/英文提示，而不是原始诊断文本。
- **能力检测**：在缺少核心取消归档 API 的 Harness 上，页面自动降级为只读列表并给出明确的升级提示，而不是出现点了报错的按钮。

## 工作原理

插件分两半，都很小：

- **浏览器端**：在设置导航注册一个 `settings.section` 页面。它把实时的 `workspaces.list` 归档集合与 `sessions.list` 摘要交叉派生为行。取消归档走核心的 `workspaces.unarchiveSession` Remote。它还负责让侧边栏不展示归档会话：从 `sidebar.workspaces` 这个公共槽位的 store 座位读取 ui-workspace 的共享视图 store 句柄，在 `shell.overlay` 注册一个绑定了同一 store 的不可见守卫组件；当开关开启时，在绘制前把任何 `show`/`only` 归档筛选改回 `default`（「隐藏已归档」）。开关保存在 `localStorage` 的 `dsh-session-archive-manager.hideArchivedInSidebar` 中，默认开启。
- **宿主端**：DSH 0.4 在宿主上已经有 `workspaceRegistry.deleteSession`，但没有把它暴露成客户端 Remote。插件注册一个很小的 `TypertRemoteService`（命名空间 `sessionArchive`），其 `deleteSession(sessionId)` 方法委托给该注册表调用，并把业务拒绝映射为 `session-archive/*` Remote 错误码。浏览器通过现有 Connection 的 `/api` 通道调用它：不需要核心补丁、不需要 Harness fork、不新增 HTTP 面。

没有轮询。页面跟随运行时 Snapshot store 与 Host Gateway 的访问控制；非 owner 的对端默认被拒绝。

## 截图

![归档会话设置页](assets/settings-full.png)

设置页「插件」之后的「归档会话」入口。列表上方的工具栏提供取消归档、删除所选与全量删除。

## 依赖要求

- DeepSeek Harness **`^0.4.0-rc.2`**（见 `engines.dsh`）。更早的版本没有本插件依赖的客户端取消归档 API 与宿主 `workspaceRegistry.deleteSession`。
- 不需要核心补丁，不需要额外的 harness checkout，也不需要 fork。

## 安装

仓库随附预构建的宿主入口与浏览器 bundle（`lib/` 已入库），使用方无需构建。

### 从 npm 安装

```sh
pnpm dsh plugin add --profile <profile> @suninx/session-archive-manager
```

桌面版用 `desktop`，浏览器版用 `web`。在桌面版也可以打开 **插件 → 添加插件** 输入 `@suninx/session-archive-manager`，或用 `plugin_manager` 工具安装。手工等价做法是在 profile 的 `package.json` 中加入：

```json
"dependencies": {
  "@suninx/session-archive-manager": "^0.2.1"
}
```

```json
"dsh": {
  "profile": {
    "bundles": ["@deepseek-ai/dsh-base", "@deepseek-ai/dsh-web-app", "@suninx/session-archive-manager"]
  }
}
```

然后在 profile 目录执行 `pnpm install`。

### 从本地克隆安装

```sh
git clone https://github.com/my-dsh-plugin/session-archive-manager.git
pnpm dsh plugin add --profile <profile> /path/to/session-archive-manager
```

桌面版用 `desktop`，浏览器版用 `web`。`dsh plugin add` 会添加依赖并同步 `dsh.profile.bundles` 层列表。手工等价做法是在 profile 的 `package.json` 中加入：

```json
"dependencies": {
  "@suninx/session-archive-manager": "link:/path/to/session-archive-manager"
}
```

```json
"dsh": {
  "profile": {
    "bundles": ["@deepseek-ai/dsh-base", "@deepseek-ai/dsh-web-app", "@suninx/session-archive-manager"]
  }
}
```

然后在 profile 目录执行 `pnpm install`。

### 从桌面版安装

打开 **插件 → 添加插件**，输入 `@suninx/session-archive-manager`、选择本地的 `session-archive-manager` 目录，或用 `plugin_manager` 工具安装到当前 profile，再启用对应行。带 HMR 的构建会直接激活宿主端与浏览器 bundle；若你的构建禁用了 HMR，刷新页面即可。

### 验证

打开 **设置 → 归档会话**。若入口完全缺失，检查 **插件** 页中该 bundle 是否存在且对应行已启用；若页面显示只读提示，说明当前 Harness 缺少所需的 `workspace.unarchiveSession` API。

## 开发

只有修改插件本身才需要构建（使用方从不构建）。构建用 Node 22.19+ 即可，运行时的 Node 由 Harness 自己提供。

```sh
pnpm install
pnpm typecheck   # 分别检查宿主程序与客户端程序
pnpm test        # vitest：控制器、宿主 Remote 标记、错误映射
pnpm build       # esbuild → lib/index.js + lib/client.js
pnpm check       # typecheck + build + test
```

构建是自包含的（esbuild，无需兄弟 harness checkout）。浏览器产物使用当前 DSH 的客户端模块格式：`window.__ModuleLoader__.load({ id, factory, meta })` 注册，延迟的 `meta()` 发布 CSS 模块文本，由渲染器随插件生命周期安装/移除页面样式。

构建后请提交 `lib/`，这样使用方（link 安装的 profile 只需 `git pull`）就能拿到新的预构建产物。

## 已知限制

- 永久删除走宿主注册表自己的删除流程：会先停止会话的运行中工作再移除已存储历史，因此忙碌的会话可能短暂返回 `session-archive/delete-busy`，稍后重试即可。
- 删除会话会同时删除它的子代理与侧边对话后代（注册表的删除集合）；子代理不能单独删除。
- 被删除会话的附件不会被回收，仍留在附件存储中。
- 已失效但仍留在归档集合里的会话 id 会显示为「（会话已不存在）」。删除它会得到 `session-archive/session-not-found`；**取消归档**可把它从归档集合中移除。
- 宿主端是通过 Gateway 的 source（SRC）模式提供的第三方 Typert Remote（本包没有生成的 Typert 产物）；它只有一个纯标识符参数 `sessionId`，由 SRC 按 JSON 校验。
- 开启「在侧边栏隐藏归档会话」时，内置归档提示里的「筛选已归档会话」以及视图选项中的「全部对话（显示已归档）」「仅显示已归档」都会被立即改回「隐藏已归档」；归档会话仍可在本插件的「归档会话」设置页中管理。该守卫依赖 DSH 0.4.0-rc.2 中 ui-workspace 的视图 store store 座位（`archivedFilter`、`setArchivedFilter`）；若未来版本重命名该状态，守卫会失效并自动回退到 DSH 内置筛选行为。

## 许可证

Apache-2.0

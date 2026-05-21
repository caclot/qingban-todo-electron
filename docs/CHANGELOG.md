# 更新记录

## 2.0.0 (2026-05-21)

### 数据存储重构：`user-data/` 便携目录

所有用户数据集中到安装目录下的 `user-data/` 文件夹，换电脑只需复制这一个文件夹。

- `src/main/settings.ts` 重构：新增 `getUserDataDir()`、`getUserThemesDir()`，所有路径函数统一指向 `user-data/`
- `src/main/index.ts` 启动时自动创建 `user-data/` 完整目录树（`themes/`、`my_lists/`、`settings.json`）
- `settings.json` 固定位于 `user-data/settings.json`，不再依赖参数

### 主题系统：用户主题 + 内置主题双路径合并

- `src/main/index.ts` 新增 `scanThemeDir()`、`getBuiltInThemesDir()`，`getThemeNames()` 合并去重
- 用户放入 `user-data/themes/` 的 `.css` 文件自动注册，**同名时优先于内置主题**
- `getThemeCss()` 先查 `user-data/themes/`，未命中再查内置 `themes/`

### 打包修复：内置主题找不到

- `getBuildResourcesPath()` 在打包后错误使用了 `process.resourcesPath`（asar 外部），主题文件实际被打包进 asar 内部
- 修复为统一使用 `app.getAppPath()`（asar 内部），开发/生产环境均正确解析

### 折叠功能全面修复

**问题现象**：

1. 折叠后窗口尺寸漂变（宽/高微移）
2. 拖动窗口后再折叠，窗口向左上角偏移
3. 折叠后无法展开（`__preCollapseBounds` 未初始化时）
4. 动画开关关闭时仍出现微小形变
5. 100% 和 150% DPI 缩放表现不一致
6. 折叠后标题栏下方残留多余面板区域

**根因分析与修复**：

| 问题 | 根因 | 修复 |
|------|------|------|
| 尺寸漂变 | `resize` 事件与 `settings.collapsed` 存在竞态——折叠时 `collapsed` 尚未置位，`setContentSize` 触发的 resize 保存了中间态尺寸 | 折叠前先设 `settings.collapsed = true`，展开完成后再设 `false` |
| 宽度微增 | 每次从 `getContentSize()`/`getSize()` 读取宽度，DWM 可能已微调该值，形成"读→写→再读→再写"的偏移累积 | 折叠/展开改为读取 `settings.window.width/height`（仅在用户手动拖边框时由 resize 事件更新），不再查询 DWM |
| 无法展开 | 展开时依赖 `__preCollapseBounds`，但应用启动时若已处于折叠状态则该值为空 | 统一使用 `settings.window.height` 作为展开目标高度，移除 `__preCollapseHeight` 依赖 |
| 折叠后残留面板 | 折叠窗口高度 68px → 60px，都超出标题栏 CSS `--titlebar-h: 42px`，下方 body 区域留白 | 折叠高度精确对齐 `42px`（`--titlebar-h`），100%/150% DPI 下均一致 |
| 动画未关时形变 | `animateWindowHeight` 使用 `setBounds` 每帧同时设位置和尺寸，DWM 每帧重算边界 | 改为 `animateCollapse`，使用 `setContentSize` 仅改尺寸不动位置，外部传入固定宽高值 |
| 动画已关时形变 | `setSize`/`setContentSize` 单次调用仍然触发 DWM 边界重算，位置微移 | 不再传入坐标，`setContentSize(w, h)` 仅传尺寸不碰位置 |

### 清单目录固定

- 设置面板中移除清单目录的编辑按钮（`src/renderer/src/ui/App.tsx`）
- `changeListRootDir()` 函数注释保留
- 目录路径显示增加 `word-break: break-all`，长路径自动换行

### 前端交互优化

- `toggleCollapsed()` 调序：先执行窗口动画（`setCollapsed` IPC），再更新 React 状态。避免内容在动画中途闪现
- 折叠时先行清除侧边栏、设置面板、编辑状态，确保 UI 干净收起

### 文件变更

| 文件 | 变更 |
|------|------|
| `src/main/index.ts` | 折叠逻辑全面重写、主题双路径合并、user-data 启动初始化、动画函数精简 |
| `src/main/settings.ts` | 新增 `getUserDataDir`/`getUserThemesDir`，`getSettingsFilePath` 去参数化 |
| `src/renderer/src/ui/App.tsx` | `toggleCollapsed` 流程调序、清单目录编辑按钮注释、路径显示优化 |
| `docs/CHANGELOG.md` | 新建 |

---

## 0.1.0 (2026-05-21)

- 首个发布版本
- 多清单管理、任务 CRUD、拖拽排序
- 全局快捷键（Alt+Q）、折叠模式
- 三套内置主题（orange / light / klein）
- 毛玻璃效果、置顶、固定到桌面
- 系统托盘、归档/恢复、回收站删除
- 自定义存储路径、自动保存

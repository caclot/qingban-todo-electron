<p align="center">
  <img src="src/icon/icon.png" alt="轻办" width="96" />
</p>

<h1 align="center">轻办 QBTodo</h1>

<p align="center">
  <strong>轻量多清单待办管理桌面应用</strong>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Electron-34-47848f?style=flat-square&logo=electron&logoColor=white" />
  <img src="https://img.shields.io/badge/React-18-61dafb?style=flat-square&logo=react&logoColor=white" />
  <img src="https://img.shields.io/badge/TypeScript-5-3178c6?style=flat-square&logo=typescript&logoColor=white" />
  <img src="https://img.shields.io/badge/Vite-5-646cff?style=flat-square&logo=vite&logoColor=white" />
  <img src="https://img.shields.io/badge/platform-Windows_10%2B-0078d6?style=flat-square&logo=windows&logoColor=white" />
  <img src="https://img.shields.io/badge/license-MIT-green?style=flat-square" />
</p>

---

## 简介

没有登录、没有云同步、没有加载动画，**数据就是本地 Markdown 文件**。

`Alt+Q` 秒开，打几个字回车添加待办，做完勾掉。不用时缩成一条 42px 的任务栏挂在桌面。用 Markdown 而非私有数据库做存储——任意文本编辑器都能打开你的待办清单，迁移到其他工具零成本。

适合习惯快捷键、追求简洁的电脑用户随手记录待办和临时想法。

## 快速开始

对于普通用户，在release中下载最新版本即可。

对于开发者：

```bash
# 克隆
git clone https://github.com/<your-username>/qbtodo.git
cd qbtodo

# 安装依赖
npm install

# 开发模式（热重载）
npm run dev
```

开发测试通过后，打包发布为安装包

```bash
# 构建
npm run build

# 打包为安装程序（NSIS，输出到 release/）
npm run dist
```

## 功能

### 清单管理

- **多清单** — 每个清单对应一个独立的 `.md` 文件，无数量限制
- **拖拽排序** — 清单在侧边栏可拖拽重排，任务在列表内可拖拽重排，顺序持久保存
- **右键菜单** — 右键清单呼出菜单：新建、重命名、归档、全部完成、删除
- **归档与恢复** — 归档清单移入 `_archive/` 子目录，可预览后恢复；删除移入系统回收站

### 任务编辑

- **输入栏添加** — 底部输入框键入回车即添加
- **内联添加** — 焦点在任务列表区域时按回车，弹出行内输入框，可连续添加多条
- **双击编辑** — 双击任务文字原地编辑；点击清单标题原地改名
- **切换完成** — 点击复选框标记完成，已完成项划线置灰
- **一键全部完成** — 点击列表顶部的 ✨ 按钮，弹出彩蛋确认后全部标为完成

### 窗口与交互

- **无边框 + 毛玻璃** — 自定义标题栏，半透明模糊背景，CSS 变量控制
- **全局快捷键** — 默认 `Alt+Q` 全局唤起/隐藏，焦点在窗口内时再按一次即隐藏
- **快捷键录制** — 设置面板中直接按下组合键录制，无需记忆格式
- **折叠模式** — 点击标题栏右侧的待办计数 chip，窗口缩至 42px 高，点击再次展开
- **折叠动画** — 260ms easeOutCubic 高度过渡，可在设置中开关
- **置顶** — 保持在最前，其他窗口之上
- **固定到桌面** — 锁定窗口位置、从任务栏隐藏，变身桌面小组件；与置顶互斥
- **系统托盘** — 点击最小化按钮收至托盘，右键托盘图标可显示/退出；关闭按钮直接退出

### 主题

内置三套配色主题，全部通过 CSS 变量驱动：

| 主题 | 文件 | 基调 |
|------|------|------|
| `orange` | `themes/orange.css` | 深棕底 + 暖橙强调 |
| `light` | `themes/light.css` | 浅色底 + 蓝色强调 |
| `klein` | `themes/klein.css` | 灰青中性调 |

`themes/` 目录下新增任意 `.css` 文件即可自动注册为主题，只需重定义需要覆盖的 CSS 变量。

### 其他

- **自动保存** — 每 `autoSaveMinutes` 分钟自动将当前清单和配置写入磁盘
- **手动保存** — 设置面板点击"立即保存"
- **便携数据** — 所有数据在 `user-data/` 目录，复制即迁移

## 技术栈

| 层 | 技术 | 版本 |
|------|------|------|
| 桌面框架 | Electron | 34 |
| 主进程语言 | TypeScript (Node.js) | 5.7 |
| 渲染进程 | React | 18 |
| 构建 | electron-vite + Vite | 5 |
| 样式 | CSS 变量，零第三方 UI 库 | — |
| 存储 | 文件系统，Markdown | — |
| 打包 | electron-builder (NSIS) | 25 |

项目运行时依赖仅两个：
- `react` — UI 框架
- `react-dom` — 渲染

其余全为 devDependencies。

## 项目结构

```
qbtodo/
├── src/
│   ├── main/                # Electron 主进程
│   │   ├── index.ts         #   窗口、系统托盘、全局快捷键、IPC 注册、折叠动画
│   │   ├── storage.ts       #   清单文件 CRUD、Markdown 解析/序列化、排序
│   │   ├── settings.ts      #   settings.json 读写、默认配置、可写性检测
│   │   └── types.ts         #   TaskLine / ListFile / AppSettings 类型
│   ├── preload/
│   │   └── index.ts         #   contextBridge 暴露 window.qbtodo API
│   └── renderer/
│       ├── index.html       #   HTML 入口
│       └── src/
│           ├── main.tsx     #   React 挂载
│           ├── global.d.ts  #   window.qbtodo 类型声明
│           └── ui/
│               ├── App.tsx  #   全部 UI（清单、设置、主题、弹窗、拖拽）
│               ├── base.css #   CSS 变量 + 全量组件样式
│               └── icons.tsx#   8 个内联 SVG 图标组件
├── themes/                  # 内置主题（user-data/themes/ 中的用户主题优先）
│   ├── orange.css
│   ├── light.css
│   └── klein.css
├── src/icon/                # 应用图标
│   ├── icon.png
│   └── icon.ico
├── docs/
│   └── CHANGELOG.md          # 更新日志
├── build/                   # electron-builder 构建资源
├── scripts/
│   └── gen-icons.mjs        # PNG → ICO 图标生成脚本
├── prd/                     # 需求文档
├── package.json             # 依赖 + electron-builder 配置
├── electron.vite.config.ts  # electron-vite 构建配置（主/预加载/渲染三通道）
└── tsconfig.json
```

### 关键设计决策

**为什么一个 App.tsx 承载全部 UI？** 这是个单窗待办工具，UI 只有 1000 行，拆成十几个文件反而增加心智负担。一个文件、一个 CSS、一个图标文件即可看清全部界面逻辑。

**为什么 Markdown 存储？** 数据可读性 > 查询性能。用户可以直接用 VS Code / Obsidian / 记事本打开清单文件，导入到其他笔记软件也无需转换。

**为什么零 UI 库？** 减少依赖 = 减少潜在安全问题 + 减少安装体积。全部组件从头手写，CSS 变量控制全局样式一致性。

## 架构

```
┌──────────────────────────────────────────────────────┐
│  主进程 (Node.js)                 src/main/          │
│                                                      │
│  窗口管理         无边框 + 透明 + 置顶 + 固定到桌面    │
│  托盘              左键点击显示，右键菜单              │
│  全局快捷键         electron globalShortcut           │
│  IPC 路由           ipcMain.handle 33 个 qb:* 通道     │
│  存储              fs 原子写入 (tmp → rename)          │
│  动画              计时器驱动的 easeOutCubic 窗口缩放  │
└────────────┬─────────────────────────────────────────┘
             │  invoke / send
┌────────────┴─────────────────────────────────────────┐
│  preload 桥接                 src/preload/            │
│                                                      │
│  contextBridge.exposeInMainWorld('qbtodo', {          │
│    getBootstrap, readList, addTask, toggleTask,       │
│    onListsChanged, onReorderDone, ...共 27 个 API      │
│  })                                                   │
└────────────┬─────────────────────────────────────────┘
             │  window.qbtodo.*
┌────────────┴─────────────────────────────────────────┐
│  渲染进程 (Chromium)            src/renderer/         │
│                                                      │
│  React 18 Hooks    useState / useEffect / useRef     │
│  状态管理          单一组件内聚，无全局状态库           │
│  拖拽              HTML5 drag and drop               │
│  主题              <style> 注入 CSS 变量覆盖          │
│  样式              纯 CSS，无 CSS-in-JS               │
└──────────────────────────────────────────────────────┘
```

### 数据流

```
用户操作          渲染进程                preload           主进程              文件系统
────────          ────────               ───────           ──────              ──────
点击复选框  ──►   window.qbtodo      ──► ipcRenderer   ──► ipcMain.handle  ──► 写入 .md
                     .toggleTask()          .invoke()        修改 lines[]        更新 mtime
                 ◄── Promise<ListDetail> ── 返回值        ◄── readListFile()
                 更新 React state
                 重新渲染 UI
```

- 所有读写走 **原子写入**（先写 `.tmp`，再 `rename` 覆盖），防止写入一半崩溃导致文件损坏
- 保存前自动创建目录，首次使用自动生成"收集箱"清单
- 目标目录不可写时，自动 fallback 到 `文档/qbtodo/user-data/my_lists/`

## 数据存储

### 目录结构

所有用户数据集中于安装目录下的 `user-data/` 文件夹，换电脑只需复制这一个文件夹：

```
安装目录/
├── 轻办.exe
├── user-data/               # 用户数据（便携，复制即迁移）
│   ├── themes/              # 自定义主题（.css 文件放这里即识别）
│   ├── my_lists/            # 清单根目录
│   │   ├── 收集箱.md         #   每个清单 = 一个 Markdown 文件
│   │   ├── 工作.md
│   │   └── _archive/        #   归档子目录
│   │       └── 已完成.md
│   └── settings.json        # 应用配置
└── resources/
    └── app.asar             # 内置主题（兜底，用户主题优先）
```

### Markdown 格式

每行按前缀解析类型：

```markdown
# 收集箱                                  ← 一级标题 = 清单名

- [ ] 给老王回邮件                         ← 任务（未完成）
- [x] 提交周报                            ← 任务（已完成）
- [x] 更新项目依赖                         ← 同样已完成
今天开会讨论了架构方案，需要跟进             ← 非任务前缀 → 笔记行
- [ ] 约设计师下周三评审                    ← 又一条待办
```

解析规则：
- 首个非空行若以 `#` 开头 → 清单标题
- `- [ ] ` 开头 → 未完成任务
- `- [x]` 或 `- [X]` 开头 → 已完成任务
- 其它 → 笔记行（纯文本展示）

### settings.json

位于 `user-data/settings.json`：

```json
{
  "listRootDir": "C:\\...\\轻办\\user-data\\my_lists",
  "currentListId": "收集箱",
  "theme": "orange",
  "glassEnabled": true,
  "autoSaveMinutes": 10,
  "window": {
    "x": 100,
    "y": 200,
    "width": 480,
    "height": 600
  },
  "pinnedToDesktop": false,
  "topmost": false,
  "collapsed": false,
  "animationEnabled": true,
  "listOrder": ["收集箱", "工作", "个人"],
  "shortcut": "Alt+Q"
}
```

`user-data/` 始终位于安装目录下。若安装目录不可写（如装在 `Program Files`），自动切换到 `文档/qbtodo/user-data/`。

## 常见问题

<details>
<summary><strong>如何修改全局快捷键？</strong></summary>

打开设置面板（标题栏齿轮图标）→ 点击"快捷键"旁的编辑按钮 → 在弹窗中按下目标组合键 → 确认。底层使用 Electron `globalShortcut.register`，不支持系统级冲突的快捷键会提示失败。
</details>

<details>
<summary><strong>如何备份数据？</strong></summary>

复制 `user-data/` 目录即可。所有数据都是明文，可以直接用文本编辑器打开验证。
</details>

<details>
<summary><strong>迁移到新电脑？</strong></summary>

安装应用后，直接把旧电脑安装目录下的 `user-data/` 文件夹复制到新电脑安装目录覆盖即可。清单、主题、设置全部保留。
</details>

<details>
<summary><strong>如何添加新的主题？</strong></summary>

在 `themes/` 目录新建 `.css` 文件，只需定义要覆盖的 CSS 变量。例如：

```css
/* themes/my-blue.css */
:root {
  --accent: #3b82f6;
  --accent-weak: rgba(59, 130, 246, 0.18);
  --bg: #0f172a;
}
```

应用会自动扫描 `themes/` 目录，下次打开设置面板即可在下拉菜单中看到新主题。
</details>

<details>
<summary><strong>为什么安装包这么大（80 MB）？</strong></summary>

Electron 内嵌完整的 Chromium 浏览器内核（~150 MB 压缩后约 50 MB），这是 Electron 框架的固有特征。如果追求极致轻量，可以关注本仓库的 `tauri-qrtodo/` 目录，它是同一应用基于 Tauri + Rust 的重写版本，安装包仅 3.2 MB。
</details>

<details>
<summary><strong>任务行的 Markdown 格式和标准不兼容怎么办？</strong></summary>

本项目使用 `- [ ] 任务文字` 格式（注意 `[ ]` 前面有空格，后面也有空格），这是 GitHub Flavored Markdown 的 task list 格式，兼容绝大多数 Markdown 渲染器和编辑器（VS Code、Obsidian、Typora、GitHub 等）。
</details>

## 更新日志

完整更新记录见 [`docs/CHANGELOG.md`](docs/CHANGELOG.md)。

### 2.0.0

- **数据存储重构**：所有数据集中到 `user-data/` 目录，复制即迁移
- **主题双路径**：`user-data/themes/` 用户主题 + 内置主题兜底
- **折叠 bug 修复**：修复折叠后窗口尺寸漂变（DWM resize 竞态）
- **清单目录固定**：移除手动修改入口，始终位于安装目录
- **打包修复**：修复打包后内置主题找不到的问题

### 0.1.0

- 首个发布版本

## 许可证

MIT License

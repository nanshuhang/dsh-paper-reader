[English](README.md) | [简体中文](README.zh-CN.md)

# DSH 论文阅读器

一个原生的 **DeepSeek Harness** 右侧栏论文阅读器。使用 PDF.js 按原始页面逐页渲染 PDF，并将论文、高亮和笔记保存在本机。

> 这是一个独立的社区插件，与 DeepSeek 官方无关联，也未获得其背书。

## 功能

- **忠实还原 PDF**：矢量文字、嵌入字体、图片、图表、表格和页面几何均直接来自 PDF，不进行 HTML 重排、OCR 或纯文本提取。
- **完整 PDF.js 回退数据**：Client 包内嵌 168 个 CMap 和 14 个标准字体，中文 CMap 与未嵌入的 Base-14 字体不依赖外部资源请求。
- **本机论文库**：支持上传、拖拽、重新打开、下载原始 PDF 和删除；再次打开阅读器时恢复最近阅读的论文。
- **大 PDF 快速启动**：立即创建轻量页面占位，可见页面按需加载真实尺寸和内容。
- **目录导航**：在“目录”标签页中跳转多层 PDF 书签。
- **持久标注**：黄色高亮和蓝色笔记保存在 IndexedDB 中，使用归一化页面矩形，缩放和调整窗口后仍保持对齐。
- **选区菜单**：选中文字后可高亮、添加笔记或在当前会话中提问。
- **提问语言跟随界面**：中文和英文界面分别生成对应语言的 prompt。
- **会话来源卡片**：Composer 芯片和阅读器卡片显示论文、页码和引用，提供“定位”“复制提问”和“移除来源”。“移除来源”不会删除已经插入 Composer 的文字。
- **原生 DSH 集成**：使用右侧栏、宿主主题 token、界面语言和 Composer 的可撤销插入 API。

## 环境要求

- DeepSeek Harness `0.3.0-rc.2` / `0.3.x` 或 `0.4.0-rc.1` / `0.4.x`。
- 支持 IndexedDB、Web Worker、Canvas 和 Clipboard API 的浏览器。
- 仅在需要构建或测试时要求 Node.js 20+。

## 安装

### 从本地目录安装

```bash
dsh plugin --profile <profile> add file:/absolute/path/to/dsh-paper-reader
```

仓库包含已生成的 `client.js`，本地安装无需先构建。

### 从 Release 压缩包安装

从 GitHub Release 下载 `dsh-paper-reader-0.1.0.tgz`，然后按路径安装：

```bash
dsh plugin --profile <profile> add /absolute/path/to/dsh-paper-reader-0.1.0.tgz
```

### 从 Git 安装

```bash
dsh plugin --profile <profile> add github:nanshuhang/dsh-paper-reader
```

安装后打开右侧栏，在 **Guide** 中选择 **论文阅读器**，然后上传 PDF。

## 使用

1. 在 DeepSeek Harness 中打开一个会话。
2. 展开右侧栏，在 **Guide** 中选择 **论文阅读器**。
3. 上传或拖拽 PDF。
4. 选中页面文字，选择 **高亮**、**添加笔记** 或 **在会话中提问**。
5. 提问会插入 Composer，可继续编辑后发送。
6. 点击 Composer 芯片或阅读器卡片上的 **定位**，返回原始选段。

## 隐私与数据

- PDF 原文、论文元数据、高亮、笔记和会话来源卡片均保存在本机浏览器的 IndexedDB 中。
- 插件不会把 PDF 上传到 Host 或远程服务。
- **在会话中提问** 会把引用原文和 prompt 插入 Composer；只有点击发送后，内容才会经过 DeepSeek Harness 和配置的模型服务商。
- 清除浏览器站点数据会删除本机论文库和标注。
- 删除论文时，会同时删除其原文、元数据、标注和关联的来源卡片。

## 开发

```bash
npm ci
npm run build
npm test
npm run check
npm pack --dry-run
```

- `src/`：React Client 源码和纯函数工具。
- `scripts/build.mjs`：重新生成 PDF.js Worker 与内嵌 CMap/字体模块，再通过 Rollup + Sucrase 构建 `client.js`。
- `tests/`：覆盖提问语言、Composer 交接、会话隔离、IndexedDB 持久化、PDF 资源完整性和包元数据。
- `client.js` 已纳入版本控制，本地安装无需构建。

## 目录结构

```text
src/                  React Client 源码与工具函数
scripts/              构建与包校验
tests/                Node 测试
locale/               插件管理元数据与界面字典
docs/                 插件详情预览图
licenses/             PDF.js、Adobe CMap、Foxit 和 Liberation 许可
index.js              Host 半部（有意保持为空）
client.js             生成的浏览器包
cordis.patch.yml       DSH Bundle 注册
```

## 已知限制

- 暂不支持加密 PDF。
- PDF 链接标注会随页面绘制，但暂不可点击。
- 超大 PDF 仍需要较多内存，渲染时间可能更长。
- 所有页面占位都会保持挂载，因此超大文档可能占用较多内存。
- 无法解析目标的目录项会回退到第 1 页。
- 混合页面尺寸以首页作为适合宽度基准；较宽页面可横向滚动，不会在阅读中突然改变缩放。
- 嵌入环境可能不允许访问剪贴板；插件会明确报告失败，不会假装成功。

## 从旧本地插件迁移

旧本地包名为 `@local/paper-reader`。安装 `dsh-paper-reader` 前请先禁用或移除旧包，避免出现两个论文阅读器入口。由于 IndexedDB 数据库名未变，已有论文和标注会保留。

## 许可证

原创插件代码采用 [MIT](LICENSE)。PDF.js 与内嵌字体/CMap 数据保留各自许可，详见 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) 和 `licenses/`。

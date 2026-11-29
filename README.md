# LIGHTNING · 蓝白瑞士现代主义个人博客与 3D 展厅

基于 **Astro + Three.js + Tailwind CSS + TypeScript** 构建的纯静态个人博客与空间导览展厅，署名 **Lightning**（GitHub：`weilantianhai`），支持开箱即用的 GitHub Pages 自动部署。

## 核心特性

- **蓝白极简 × 瑞士现代主义双主题**：默认「蓝白瑞士画廊」（浅灰白画布 + 纯白卡片 + 瑞士钴蓝/天蓝强调色 + 冰蓝磨砂玻璃），支持一键切换「深蓝工程蓝图」，Three.js 光照、地面铭牌与 UI 排版同步切换。
- **3D 四大页面主题展厅 + 2D 模块化网格**：首页 3D 展厅陈列网站四大核心板块（`01 作品馆`、`02 笔记馆`、`03 光影馆`、`04 馆长与动态`），搭载工作室环境反射（IBL）、实时软阴影、平面地面微反射、CAD 倒角车削雕塑，支持**360° 拖拽检视模型**、**实时天光入射角滑轨（08:00–18:00）**与**镜头穿入快门转场**；移动端或低帧率环境自动平滑降级为 2D 瑞士模块化网格视图。
- **GitHub 静态同步架构**：`scripts/sync-github.mjs` 拉取仓库信息与近一年 Contribution 热力图至 `src/data/github-data.json`，内建离线兜底，无 Token 亦可正常构建。
- **Markdown 笔记与光影图库**：基于 Astro Content Collections 驱动的笔记系统（标签筛选、检索、右侧 TOC、双主题代码高亮、一键复制、阅读时长估算）与独立瀑布流灯箱图库（分类：`绘画作品` / `摄影作品` / `收藏图片`）。
- **交互微件**：按 `/` 呼出全局斜杠命令面板、角落实时北京时间（UTC+8）状态卡、以及带弹簧阻尼物理与默认静音合成音效的右下角蓝白「捏捏乐」解压小玩具。

---

## 本地开发指令

```bash
# 安装依赖
npm install

# 同步 GitHub 仓库与热力图数据（可选设置 GITHUB_TOKEN 环境变量）
npm run sync:github

# 启动本地开发服务器
npm run dev

# 类型与模板检查
npm run check

# 纯静态构建（输出至 dist/）
npm run build

# 本地预览构建产物
npm run preview
```

---

## 内容维护指南

### 1. 新增 Markdown 笔记

在 `src/content/notes/` 目录下新建 `.md` 文件（例如 `my-new-note.md`），添加如下 Frontmatter 即可自动生成文章页与目录索引：

```markdown
---
title: "笔记标题"
description: "一段简短的摘要，用于列表与 SEO 描述。"
pubDate: 2026-12-01
tags: ["Astro", "Three.js"]
category: "架构手记"
catalogNo: "NOTE.03"
relatedProject: "jfx34d-agent" # 可选：关联项目的 slug
draft: false
---

这里开始正文内容……
```

### 2. 向光影图库添加照片

1. 将图片文件放入 `public/gallery/` 目录（如 `blue-sky.jpg`）。
2. 在 `src/data/gallery.json` 中追加一条记录（分类支持 `绘画作品`、`摄影作品`、`收藏图片`）：

```json
{
  "id": "blue-sky",
  "title": "晴空与天窗",
  "src": "/gallery/blue-sky.jpg",
  "category": "摄影作品",
  "date": "2026.11.28",
  "location": "美术馆西翼",
  "caption": "午后的天光把建筑线条拉得很直。",
  "aspectRatio": "3/4",
  "camera": "50mm · f/2.0 · ISO 100"
}
```

### 3. 自定义作品清单与展示信息

编辑 `src/data/projects-meta.json`，可调整精选展示顺序（`order`）、是否纳入精选预览（`featured`）、中文简介与架构亮点。

---

## GitHub Pages 部署与每日同步

1. 将本仓库推送至 GitHub 的 `main` 分支。
2. 打开仓库 **Settings → Pages → Build and deployment → Source**，选择 **GitHub Actions**。
3. 每次推送至 `main` 时，`.github/workflows/deploy.yml` 会自动识别用户名站点（`weilantianhai.github.io`）或项目子路径（`/<repo>`）完成静态构建与发布。
4. `.github/workflows/sync-github.yml` 会在每天 UTC 02:00（北京时间 10:00）自动运行 `scripts/sync-github.mjs`，利用仓库内置 `GITHUB_TOKEN` 更新贡献热力图并自动触发重新部署。

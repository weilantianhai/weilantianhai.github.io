请帮我从零搭建一个可直接静态部署到 GitHub Pages 的个人博客与作品展览馆项目，技术栈采用 **Astro + Three.js + Tailwind CSS + TypeScript**，代码结构清晰、纯静态构建、易于长期维护。

## 1. 整体视觉与空间美学

- **主题定位**：极简建筑美术馆风格的赛博个人展厅，标题与署名使用 `Lightning`（GitHub 账号：`weilantianhai`）。
- **材质与光影**：以挑高建筑美术馆为空间原型，使用哑光微水泥与深灰石材地面（带细腻高光反射），顶部引入斜射而下的**金秋暖色天窗光束**（暖琥珀金与象牙白主光，搭配柔和环境光），整体呈现克制、通透、有电影胶片质感的空间层次。
- **双主题模式**：默认采用「金秋暗调美术馆」主题，支持一键切换至「晴空白墙画廊」亮色主题，Three.js 灯光、雾效与前端 UI 色彩同步过渡。
- **排版气质**：正文与悬浮面板采用独立数字刊物 / 杂志级排版——充足留白、极细分割线、清晰的字号层级，搭配等宽字体编目编号（如 `NO.01 / 2026`）。

## 2. Three.js 3D 展馆与无缝页面交互

- **展台与 3D 展品**：在展厅内沿参观动线排布多个极简几何展台，每个展台上方悬浮对应的抽象/微缩 3D 展品（用程序化几何体与细腻材质构建，如旋转的四维超立方体骨架代表 `jfx34d-agent`、悬浮的书页与文件树节点代表 `dsh-agent-soul`、微缩词卡与声波环代表 `threenglish`、微缩键帽矩阵代表 `keyboardStats` 等），展品带有轻柔的呼吸悬浮与阻尼微倾效果。
- **悬浮透明磨砂展签**：选中或镜头推近展台时，在 3D 场景上方浮现半透明磨砂玻璃卡片（Glassmorphism），展示项目名称、简介、技术标签、Star 数与快捷入口。
- **镜头导轨与点击直达**：支持鼠标滚轮、方向键及底部导轨栏在各展台间平滑切换镜头；点击任意展台或悬浮卡片后，Three.js 相机平滑拉近聚焦，无缝过渡展开对应的完整项目详情页（含架构说明、在线体验与 GitHub 链接）；点击返回时无缝缩回展厅继续漫游。
- **全端自适应渲染**：桌面端运行完整的 Three.js 3D 展馆；移动端或检测到低帧率/无 WebGL 环境时，自动平滑切换为高颜值的 2D 杂志展架视图，保证在手机端与微信内置浏览器中同样秒开顺滑。

## 3. 核心功能模块

1. **GitHub 项目展厅 + Contribution 热力图（静态同步架构）**
   - 编写独立的数据同步脚本 `scripts/sync-github.mjs`，在构建时以及通过 `.github/workflows/sync-github.yml` 每日定时运行：
     - 调用 GitHub REST API（`https://api.github.com/users/weilantianhai/repos?per_page=100`）拉取仓库信息（名称、简介、Star、主要语言、更新时间、Homepage、Topics、URL）。
     - 调用 GitHub GraphQL API（使用 Actions 内置的 `GITHUB_TOKEN`）拉取 `weilantianhai` 最近一年的 `contributionsCollection.contributionCalendar` 每日提交记录。
     - 将结果写入 `src/data/github-data.json` 并提交或参与静态构建；同时提供本地内置默认 JSON 兜底，确保本地离线开发与无 Token 时依然可正常构建预览。
   - 提供本地配置文件 `src/data/projects-meta.json`，用于补充自定义展品 3D 类型、精选排序、中文高亮简介与自定义标签，并与同步的 GitHub 实时数据自动合并。首期精选展示仓库：`jfx34d-agent`、`dsh-agent-soul`、`threenglish`、`echowall-forum`、`keyboardStats`、`vibe-portfolio`、`NookVerse`。
   - 在展厅侧栏或专属概览区渲染精致的 **GitHub Contribution 热力图**（配色与美术馆金秋/蓝灰主题统一，支持鼠标悬停显示具体日期与提交次数）。
2. **我的笔记（Markdown 驱动）**
   - 使用 Astro Content Collections（`src/content/notes/`）管理笔记，新增 `.md` 文件即可自动生成文章页。
   - 支持标签筛选、关键词快速检索、文章右侧大纲目录（TOC）、代码语法高亮与一键复制、阅读时长估算。
   - 预置 2 篇高质量示例笔记（如《JFX34D Agent：从手搓 IR 协议到多轮纠错闭环》《从 RAG 到 LLM Wiki：给 Agent 做可控的长期记忆》）用于展示排版效果。
3. **我的图库（独立光影相册）**
   - 独立路由 `/gallery`，采用响应式瀑布流 / 杂志网格布局，支持按分类（如秋日、日常、随拍）筛选，点击图片打开沉浸式灯箱查看大图与拍摄信息（日期、地点、一句话随记）。
   - 照片资源统一存放在 `public/gallery/` 并通过 `src/data/gallery.json` 管理，首页展厅保持纯粹的 3D 建筑光影视觉，摄影作品集中在图库专区呈现。
4. **斜杠命令面板（`/` 呼出）**
   - 按键盘 `/` 或点击角落提示即可呼出极简命令面板，支持快速输入或上下键选择 `/projects`、`/notes`、`/gallery`、`/theme`、`/about` 等指令秒切页面或切换主题。
5. **侧边小工具盒与小装饰**
   - **极简时钟与状态卡片**：在页面角落以精致的等宽字体实时显示北京时间（UTC+8）日期、时间与当前时段状态，与展厅天窗光影呼应。
   - **捏捏乐解压小玩具（Squishy Toy）**：固定在页面右下角/侧边的小巧互动挂件（可使用 Canvas / SVG + 弹簧阻尼物理算法制作一只 Q 弹的几何小团子/小猫爪）。支持鼠标按下挤压、拖动拉扯与松手回弹的弹性形变动画，附带轻柔清脆的 Web Audio 合成音效（默认静音，提供一键开关）以及持久化在 `localStorage` 中的“今日已捏次数”小计数。

## 4. 工程规范与交付清单

- 提供清晰的目录结构、TypeScript 类型定义、`package.json` 脚本（`dev`、`sync:github`、`build`、`preview`）。
- 配置好 `.github/workflows/deploy.yml`（推送至 `main` 或定时同步后自动构建并部署到 GitHub Pages）。
- 附带简明中文 `README.md`，说明如何新增 Markdown 笔记、向图库添加照片、自定义 `projects-meta.json` 以及在 GitHub 仓库中启用 Pages 部署。
- 先输出完整的架构设计与目录规划，随后分步实现全部代码并执行 `npm run build` 验证零报错通过。
- 考虑组件复用，代码解耦和项目可维护性
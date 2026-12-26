<div align="center">

# ZeroKeyframes

**0 关键帧 · 0 AE · 一套开源 Agent Skill · 任意 AI → 4K 60fps 带音效电影级动效大片**

面向自媒体博主与产品创作者的开源 **Agent Skill + 零依赖 4K 确定性渲染与程序化配乐引擎**：
不管你用的是 **Claude Code、Codex、DeepSeek、Cursor、Gemini 还是普通网页版 AI**，只要用大白话提需求，就能自动匹配最搭的电影级画风、提前规避小红书/抖音遮挡区、自动生成卡点配乐与音效，并一键导出真 4K 60fps 大片。

[English](README.md) · **简体中文**

[![License: MIT](https://img.shields.io/badge/License-MIT-black.svg)](LICENSE)
[![Node.js >= 22](https://img.shields.io/badge/Node.js-%3E%3D22-339933.svg)](package.json)
[![Zero npm dependencies](https://img.shields.io/badge/核心引擎-零npm依赖-FF4D1C.svg)](engine/)
[![Tests: 43/43 passing](https://img.shields.io/badge/自动化测试-43%2F43_全绿-2563EB.svg)](test/)

</div>

---

## 三大 AI 模型真 4K 60fps 实测作品墙（没有 Claude 照样能出大片！）

以下三支成片全部由 **100% 纯代码渲染**（**0 秒 AE · 自带卡点配乐音效**），分别由 **Claude、Codex 和国产 DeepSeek** 实测生成：

<table>
  <tr>
    <td align="center" width="33%" valign="top">
      <img src="assets/demos/hero-flagship.webp" width="100%" alt="Claude Opus 5.6 54秒 4K 60fps 旗舰镇楼片"><br>
      <strong>54 秒旗舰镇楼大片</strong><br>
      <sub><code>Claude Code (Opus 5.6)</code> · 真 4K 60fps</sub><br>
      <sub>3D 折射玻璃、日落键帽海洋、8 种画风全展开 + 444 节点卡点配乐</sub>
    </td>
    <td align="center" width="33%" valign="top">
      <img src="assets/demos/proof-codex.webp" width="100%" alt="Codex 无 Claude 4K 实测《声浪》"><br>
      <strong>无 Claude 实测 · 《声浪》</strong><br>
      <sub><code>Codex (GPT-6.3 Astra)</code> · 真 4K 60fps</sub><br>
      <sub>全程零 Claude：自研 WebGL2 3D 磁流体声浪、琥珀玻璃水滴与重低音 Drop</sub>
    </td>
    <td align="center" width="33%" valign="top">
      <img src="assets/demos/proof-deepseek.webp" width="100%" alt="DeepSeek 无 Claude 实测《把散步拍成电影》"><br>
      <strong>国产模型实测 · 《把散步拍成电影》</strong><br>
      <sub><code>DeepSeek (V41-Flash)</code> · 真 4K 60fps</sub><br>
      <sub>低成本国产模型调用 ZeroKeyframes 手撕纸艺底座，刀锋级 4K 绘本电影质感</sub>
    </td>
  </tr>
</table>

---

## 为什么做 ZeroKeyframes？

用 AI 写代码做动效视频火遍全网，因为代码渲染出来的画面**文字绝对锐利、物理顺滑可控、完全没有传统视频 AI 的崩坏乱码**。

但绝大多数自媒体博主卡在三个痛点上：
1. **用不到 Claude Code**，手头只有 Codex、DeepSeek、Gemini 或普通网页聊天框；
2. **一换模型就变廉价 PPT**，甚至出现文字被小红书按钮挡住、没有配乐音效、画面单帧穿帮；
3. **改 2 秒小毛病就要重渲 50 分钟 4K**，试错成本极高。

**ZeroKeyframes 用「三层好莱坞片场架构」彻底打通：**

1. **导演大脑（`skills/zero-keyframes/`）**：标准化 Agent Skill。用大白话告诉 AI 你的题材，它会自动从 8 大画风里**推荐最搭的 3 种供你挑选**，锁定节拍分镜，执行“一镜到底、色彩淹屏、说人话不写开发黑话”五大铁律。
2. **Opus 亲手雕琢的电影底座（`templates/`）**：8 套全面重制的 15 秒一镜到底循环母版，内置 41 KB 解析 3D/液态玻璃/手撕纸艺共享底座（`kit.js`）和极简 `config.js`。**哪怕用 DeepSeek 等轻量模型，踩在顶级底座上依然稳出真 4K 大片。**
3. **零依赖工业级渲染与音频引擎（`engine/`）**：**0 个第三方 npm 依赖**，开箱即用：
   - **多线程分段 4K 60fps 渲染**（`2160×2880` / `2160×3840` / `3840×2160`，广播级 H.264 High · BT.709 `yuv420p`）
   - **外科手术级无损补渲 `patch`**：4K 成片里改 3 秒小穿帮，只重渲受影响的分段并逐字节无损拼接，几分钟搞定不用整片重渲
   - **零外部素材程序化配乐与音效（`engine/audio.py`）**：读取分镜导出的 `events.json`，自动合成 32 种拟真音效 + 5 套分段曲风（`-14 LUFS` / `<= -1 dBTP` + 手机外放中频优化），同时分离干净 `sfx-only.wav` 方便随时 `--bgm` 无损换流行热歌
   - **逐帧硬核自动化 QA（`engine/qa.mjs`）**：双浏览器一致性验证、单帧穿帮与硬切检测、防光敏闪烁、中英文字体防缺字、小红书/抖音全帧文字安全区审计

---

## 8 大原创自媒体旗舰画风

以下 8 张动态预览全部由仓库内 `templates/` 本地纯代码渲染（原生 `3:4` 小红书比例，三画幅全过严格 QA）：

<table>
  <tr>
    <td align="center" width="25%" valign="top">
      <a href="templates/01-apple-morph/"><img src="assets/demos/01-apple-morph.webp" width="100%" alt="01 苹果极简一镜到底"></a><br>
      <strong>01 · 苹果极简一镜到底</strong><br>
      <sub>App/AI 工具测评、液态玻璃高级片头</sub><br>
      <a href="skills/zero-keyframes/references/styles/01-apple-morph.md">画风规范</a> · <a href="templates/01-apple-morph/">模板源码</a>
    </td>
    <td align="center" width="25%" valign="top">
      <a href="templates/02-street-kinetic/"><img src="assets/demos/02-street-kinetic.webp" width="100%" alt="02 街头海报大字报"></a><br>
      <strong>02 · 街头海报大字报</strong><br>
      <sub>观点金句、3 秒强钩子、零素材开场</sub><br>
      <a href="skills/zero-keyframes/references/styles/02-street-kinetic.md">画风规范</a> · <a href="templates/02-street-kinetic/">模板源码</a>
    </td>
    <td align="center" width="25%" valign="top">
      <a href="templates/03-dark-keynote/"><img src="assets/demos/03-dark-keynote.webp" width="100%" alt="03 暗黑科技发布会"></a><br>
      <strong>03 · 暗黑科技发布会</strong><br>
      <sub>AI 评测、科技数码、独立产品发布</sub><br>
      <a href="skills/zero-keyframes/references/styles/03-dark-keynote.md">画风规范</a> · <a href="templates/03-dark-keynote/">模板源码</a>
    </td>
    <td align="center" width="25%" valign="top">
      <a href="templates/04-editorial-explainer/"><img src="assets/demos/04-editorial-explainer.webp" width="100%" alt="04 杂志风步骤图解"></a><br>
      <strong>04 · 杂志风步骤图解</strong><br>
      <sub>干货科普、教程步骤、商业拆解</sub><br>
      <a href="skills/zero-keyframes/references/styles/04-editorial-explainer.md">画风规范</a> · <a href="templates/04-editorial-explainer/">模板源码</a>
    </td>
  </tr>
  <tr>
    <td align="center" width="25%" valign="top">
      <a href="templates/05-product-hero/"><img src="assets/demos/05-product-hero.webp" width="100%" alt="05 商业好物展台"></a><br>
      <strong>05 · 商业好物展台</strong><br>
      <sub>电商好物、实体产品、探店与摄影</sub><br>
      <a href="skills/zero-keyframes/references/styles/05-product-hero.md">画风规范</a> · <a href="templates/05-product-hero/">模板源码</a>
    </td>
    <td align="center" width="25%" valign="top">
      <a href="templates/06-data-story/"><img src="assets/demos/06-data-story.webp" width="100%" alt="06 动态数据与榜单"></a><br>
      <strong>06 · 动态数据与榜单</strong><br>
      <sub>横评对比、Top 排名、年度复盘</sub><br>
      <a href="skills/zero-keyframes/references/styles/06-data-story.md">画风规范</a> · <a href="templates/06-data-story/">模板源码</a>
    </td>
    <td align="center" width="25%" valign="top">
      <a href="templates/07-handcrafted-zine/"><img src="assets/demos/07-handcrafted-zine.webp" width="100%" alt="07 手撕纸艺拼贴风"></a><br>
      <strong>07 · 手撕纸艺拼贴风</strong><br>
      <sub>Vlog 章节、读书笔记、治愈成长故事</sub><br>
      <a href="skills/zero-keyframes/references/styles/07-handcrafted-zine.md">画风规范</a> · <a href="templates/07-handcrafted-zine/">模板源码</a>
    </td>
    <td align="center" width="25%" valign="top">
      <a href="templates/08-reel-bento/"><img src="assets/demos/08-reel-bento.webp" width="100%" alt="08 快节奏九宫格便当盒"></a><br>
      <strong>08 · 快节奏九宫格便当盒</strong><br>
      <sub>作品集 Showreel、多卖点快闪预告</sub><br>
      <a href="skills/zero-keyframes/references/styles/08-reel-bento.md">画风规范</a> · <a href="templates/08-reel-bento/">模板源码</a>
    </td>
  </tr>
</table>

---

## 30 秒极速上手

### 方式一：配合任意 AI 编程 Agent（Claude Code / Codex / Cursor / Antigravity / DeepSeek Harness）

一键安装为 Agent Skill：

```bash
npx skills add kken123kk123-spec/ZeroKeyframes
```

或直接克隆仓库（**无需 `npm install`**）：

```bash
git clone https://github.com/kken123kk123-spec/ZeroKeyframes.git
cd ZeroKeyframes && node engine/cli.mjs doctor
```

装好后直接用大白话告诉 AI：
> “请阅读 `skills/zero-keyframes/SKILL.md`，帮我为小红书（`xhs-34`）做一条 15 秒产品宣传片。先给我推荐 3 种最搭的画风，检查安全区静图、生成卡点音效并过完 QA 后导出真 4K。”

### 方式二：零门槛网页版 AI（DeepSeek / ChatGPT / Kimi / Gemini 网页聊天也能用！）

1. 本地初始化一个模板项目：
   ```bash
   node engine/cli.mjs init my-film --style 07-handcrafted-zine
   ```
2. 把 `my-film/config.js` 里的内容发给任意网页版 AI（直接套用 [跨模型指南](skills/zero-keyframes/references/cross-model-guide.md) 里的现成提示词），把返回的 `config.js` 粘回保存。
3. 执行 4 条命令，自动看静图安全区、生成配乐、过 QA、导出真 4K 60fps：
   ```bash
   node engine/cli.mjs stills --input my-film/index.html --platform xhs-34 --out out/my-film
   node engine/cli.mjs audio  --input my-film/index.html --platform xhs-34 --out my-film
   node engine/cli.mjs qa     --input my-film/index.html --platform xhs-34
   node engine/cli.mjs master --input my-film/index.html --platform xhs-34 --bgm my-film/audio.wav --out out/my-film-4k.mp4
   ```

### 局部无损补帧 & 自由换热门 BGM（不用重渲视频！）

```bash
# 仅补渲 6.5–8.0 秒并逐字节无损拼回原 4K 母版
node engine/cli.mjs patch --input my-film/index.html --video out/my-film-4k.mp4 --from 6.5 --to 8.0 --out out/my-film-4k-v2.mp4

# 保留所有程序化卡点音效，无损叠入你自己的小红书热门 BGM（自动 -14 LUFS 混音）
node engine/cli.mjs mux --video out/my-film-4k.mp4 --bgm your-track.mp3 --sfx my-film/sfx-only.wav --out out/my-film-custom-bgm.mp4
```

---

## 实测选型建议：不同 AI 怎么用最出片？

| 你手头的 AI | 用 ZeroKeyframes 最惊艳的打开方式 |
|---|---|
| **Claude Code (Opus 5.6)** | 放开手脚创作定制 3D 着色器、角色叙事与多画风综合大片（8 种风格全天花板） |
| **Codex (GPT-6.3 Astra)** | 自研 WebGL2 流体/光学 3D 大片、暗黑科技发布会（`03`）、苹果液态（`01`）、数据视觉（`06`） |
| **DeepSeek / Gemini / Kimi / 网页版 AI** | 直接调用内置 Opus 电影底座定制（`07` 手撕纸艺、`02` 街头大字报、`04` 科普图解、`06` 动态数据）→ 稳出刀锋级真 4K |

---

## 内置主流平台安全区与真 4K 规格

| 发布平台 | 参数 | 4K 母版分辨率 | 自动避让的 UI 遮挡区 |
|---|---|---|---|
| **小红书 3:4（默认推荐）** | `--platform xhs-34` | `2160×2880` · 60fps | 顶部 10% · 底部 18% · 右侧 14% |
| **小红书全屏 / 抖音 / Reels / Shorts** | `--platform reels-916` | `2160×3840` · 60fps | 顶部 14% · 底部 20–22% · 右侧 16% |
| **B站 / YouTube / X 横屏** | `--platform yt-169` | `3840×2160` · 60fps | 标准广电安全边距 |

---

## 完整测试与开源协议

完整引擎 CLI 与参数文档见 [engine/README.md](engine/README.md)。运行全套自动化测试与仓库校验：

```bash
npm test && npm run verify
```

开源协议：[MIT License](LICENSE)

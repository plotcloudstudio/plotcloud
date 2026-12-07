# SimuSite 推广前一个月 · 总报告

写于 2026-12-06。计划见 `docs/launch-month-plan.md`，逐项记录（做了什么、怎么测、线上核对）见 `docs/launch-month-log.md`。本报告只做汇总；细节和证据以日志为准。

## 一句话结论

计划的 1–21 项都已完成。需要上线的都已合并上线，并在 simusites.com 核对过（17 的付款开关保持关闭）。第 22 项就是本报告。付款、法律文本、托管迁移和统计按计划只做了准备，没有开启，需要你回来后操作（见文末“回来后待办”）。

## 四种状态分开说

| 项 | 已实现 | 已测试 | 已合并 | 已上线并线上核对 |
|---|---|---|---|---|
| 1 修 `main` 的 CI | ✓ | ✓ | ✓ | 只改测试和 CI，网站内容不变 |
| 2 About 页诚实化 | ✓ | ✓ | ✓ | ✓ 公开页无 Sample 内容 |
| 3 事实性文案（研究数量由代码统计） | ✓ | ✓ | ✓ | ✓ |
| 4 404 页 | ✓ | ✓ | ✓ | ✓ not-found 测试对线上通过 |
| 5 SEO 基础（robots、sitemap、canonical、og 图） | ✓ | ✓ | ✓ | ✓ |
| 6 / 6b 研究落地页 8 个 | ✓ | ✓ | ✓ | ✓ |
| 7 卡片里的逐空间表 | ✓ | ✓ | ✓ | ✓ report-spaces 对线上通过 |
| 8 LEED 筛查文档包（筛查名义，无分数档） | ✓ | ✓ | ✓ | ✓ |
| 9 两种报告统一版式 | ✓ | ✓ | ✓ | ✓ |
| 10 方案比较共用色标、差值图 | ✓ | ✓ | ✓ | ✓ 线上比较测试通过 |
| 11 导入链路和导入指南 | ✓ | ✓ | ✓ | ✓ |
| 12 新用户第一份报告（7 次操作） | ✓ | ✓ | ✓ | ✓ first-report-path 对线上通过 |
| 13 学生快速上手 | ✓ | ✓ | ✓ | ✓ |
| 14 / 14b Blog 文章 | ✓ | ✓ | ✓ | ✓ blog-case-articles 对线上通过 |
| 15 演示动画 3 段 | ✓ | ✓ | ✓ | ✓ home-motion-clips 对线上通过 |
| 16 加载速度和笔记本布局 | ✓ | ✓ | ✓ PR 103 | ✓ public-laptop-layout、first-report-path 对线上通过；modeler 页面只下载一次 |
| 17 付款流程（开关关闭） | ✓ | ✓（假 Supabase + Stripe 测试） | ✓ | 已上线但不可见：`CARD_CHECKOUT=false` |
| 18 法律文本草稿 | ✓ 草稿 | — | ✓ 只在 `docs/legal-drafts-2027-01.md` | 未发布，等你确认 |
| 19 托管迁移准备 | ✓ 指南和配置 | — | ✓ | 未切换，DNS 由你操作 |
| 20 统计准备 | ✓ 开关已预留 | ✓ | ✓ | 关闭，等你的账号 |
| 21 上线前走查 | ✓ | ✓ | ✓ PR 104 | ✓ auth-forms、home-motion-clips、first-report-path 对线上通过；新指南、图和提示已在线上 |

## 上线前走查（第 21 项）

6 个真实任务，在桌面端（1440×900）对 simusites.com 走一遍。

| 任务 | 结果 | 发现并修掉的问题 |
|---|---|---|
| T1 访客：研究页 → Pricing → Get started | 通过 | **P1** 所有 Get started 链接打开的是 Log in，不是 Sign up（链接写的是不带值的 `?signup`）。已修，加了测试。 |
| T2 建筑师：导入 OBJ → 采光 → PDF | 室外研究可完成；室内研究需先画墙 | **P1** 导入模型跑采光等室内研究时只提示 “No walls on this level”，不说原因和办法。现在提示写明：室内研究读的是 Plan Studio 的墙和窗，可以用 Draw room 描房间，或导入该层 DXF 平面转成墙；日照、辐射、室外热舒适、风、雨水可以直接在导入模型上算。导入指南加了同样一节。 |
| T3 DXF → 墙 → 研究 | 通过（线上 dxf-import 测试） | — |
| T4 两个方案比较 → 报告 | 通过（线上 workspace-compare 测试） | — |
| T5 医院火灾疏散 → 消防工程师简报 | 通过（线上 workspace-fire-code，简报下载 21 kB） | — |
| T6 学生作品集 PNG/SVG | 通过（线上 report-spaces：ZIP 含 SVG、CSV，PDF 含表） | — |

另外修的可信度问题：

- **P1** 首页研究图墙没有说明是示意图。现在写明 “Illustrations of each study, not computed results”。
- **P1** Fallingwater 文章和研究页用的是旧截图，上面还写着 “LEED v4.1 option 1 (sDA) 3 points” 和 “Quality Views … met”。已用当前代码重跑全部研究、重新生成图和结果表；新图写 “screening, not a LEED submission”。重跑后有些数字变了（采光 sDA 82% → 36%，因为现在按 IES LM-83 计入百叶；自然通风 9,943 → 5,414 L/s；雨水径流也变了），文章表格由脚本从运行结果读取，没有手改数字。

记下但没修（P2，列入待办）：

- 导入的模型放在项目原点，可能落在周边建筑里面，相机也不会自动对准它。（12-07 已修：第一个导入的模型放到地块中心，PR 110；3D 相机本来就对准模型。）
- 新建项目页的页头（“Start free”，深绿色）与公开页导航（“Get started”）不一致。（12-06 已修，PR 107。）

## 推广素材清单

全部来自站内真实运行；动画标注为示意（Illustrative animation）。

- 研究落地页（纯 HTML，可被搜索引擎收录）：
  - https://simusites.com/simulations/ （索引）
  - daylight、sunhours、views、wind、utci、radiation、evac、acoustics：`https://simusites.com/simulations/<id>/`
- 指南：
  - https://simusites.com/guides/bring-your-model/ （从 CAD、Rhino、Revit 导入）
  - https://simusites.com/guides/students/
- Blog 文章（英文，AI 辅助起草，页面上写明 human review pending）：
  - 医院采光与视野筛查案例：`https://simusites.com/mvp/#/blog/case-hospital-daylight-views`
  - 如何读 sDA/ASE 筛查表：`https://simusites.com/mvp/#/blog/guide-reading-sda-ase-table`
  - Fallingwater 模型与全部研究结果：Blog 里的 Fallingwater 技术说明
  - 医院疏散研究报告（已有）
- 视频（720×720，无声，8 秒）：`mvp/media/demo/` 下的 sunhours.mp4、wind.mp4、fire-evacuation.mp4，录制时间和 commit 在 `clips.json`。
- 分享图：`mvp/img/og/simusite-og.png`（医院示例的采光自主度平面图，标为 screening estimate）。
- 截图：Fallingwater 22 张研究图在 `mvp/img/research/fallingwater/`；医院案例的图和 CSV 在文章的 Data availability 里。

### 英文一页介绍（可直接用于邮件或社媒，按需删改）

> **SimuSite — building simulation in the browser, for early design.**
>
> Bring the model you already have (Rhino .3dm, OBJ, STL, glTF, or a DXF plan) and run sun hours, solar radiation, daylight (sDA/ASE screening), quality views, wind, outdoor thermal comfort, fire evacuation, acoustics and more — 27 studies, no install.
>
> Every result is tied to the model version, level, settings, method and time it was run, so you can compare options on the same basis and see when a result is out of date. Reports export as PDF, with SVG figures and CSV tables for your own layouts.
>
> Results are screening estimates for design decisions, not certification or code compliance. Each study page states its method, sources and limits.
>
> Try the worked examples free — a hospital inpatient building and Frank Lloyd Wright's Fallingwater traced from the HABS measured drawings: https://simusites.com

## 回来后待办

需要你的账号或决定（预计 1–2 小时）：

1. **Stripe**：建账号和价格（CAD 16.99），用 `request_credential` 提供密钥，用测试卡走通，再把 `CARD_CHECKOUT` 打开。步骤见 `docs/launch-setup.md`。
2. **Resend SMTP** 和 `hello@` 邮箱。
3. **确认法律文本草稿** `docs/legal-drafts-2027-01.md`，确认后再发布。
4. **是否切换 Cloudflare Pages**：按 `docs/cloudflare-pages-migration.md` 操作；DNS 由你改。
5. **统计**：建 Cloudflare Web Analytics（或你选的方案），把 token 给我，打开代码里预留的开关。
6. **LEED v4.1/v5 原文**：提供后才能加分数档；现在只是筛查。
7. **About 页**：真实的创始人信息、评价或客户（如果有）。

需要你看一眼：

8. **Blog 文章人工审读**：三篇新文章都是 AI 辅助起草，推广前请读一遍。
9. **离开 Workspace 的停顿**：CI（无 GPU）上重度运行后离开 Workspace 会停 18–48 秒。请在你有显卡的电脑上跑一次大模型研究再离开页面，看是否能感觉到。
10. **Fallingwater 重跑后变化的数字**：原因已查清（研究范围改为建筑尺寸的倍数、通风风压系数、遮阳收益改用 UTCI 判据、采光计入百叶、结构改为框架分析），见日志 2026-12-06 “遗留”一条。审读文章时知道这些即可。
11. **演示动画与计划的差别**：日照那段录的是完成的结果图加相机摆动，不是逐时累积（云端软件渲染跟不上）。如果要逐时累积版本，需要在有 GPU 的电脑上录。
12. **走查的 P2 问题**：两项都已修好上线（PR 107、PR 110）。剩下一个已知限制：一栋楼分几个文件导入时，第二个及之后的文件要用 Move 面板放到位。

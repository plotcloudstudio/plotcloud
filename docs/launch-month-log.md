# 推广前一个月：进度日志

每次定时运行在末尾追加一条（最新的在最下面）。格式：

```
## YYYY-MM-DD · 项 N · 短标题
- 改了什么：
- 测了什么：单元 / 浏览器 / 全量回归（n 项，失败 0）
- PR：链接；合并 SHA
- 线上：版本号 …，核对方式与结果
- 遗留：
```

周日加一条 `## YYYY-MM-DD · 周报`，内容包括：本周完成、未完成及原因、下周计划、需要 owner 的事。

## 2026-12-05 · Day 0 · 准备
- 改了什么：
  - 提交本计划（`docs/launch-month-plan.md`）和本日志；
  - 回归脚本 `tests/run-regression.sh` 和测试清单 `tests/regression-list.txt`（102 项）；
  - 版本号脚本 `tools/bump-tokens.py`。
- 同日上线的另一项：报告图第 2 轮。包括矢量平面图（ZIP 里的 SVG、PDF 里的矢量格网）、报告色带 viridis 选项、采光与 Quality Views 的逐空间筛查表。PR 与线上核对结果见下一条。
- 定时任务：每天温哥华时间 22:13 开一个新会话，按 `docs/launch-month-plan.md` 的每日流程推进。

## 2026-12-05 · Day 0 · 报告图第 2 轮上线
- 改了什么：
  - 矢量平面图：ZIP 里多一个 SVG，PDF 用矢量格网；
  - 报告色带 viridis 选项；
  - 采光与 Quality Views 的逐空间筛查表：PDF、CSV、`report.json`，卡片上一行摘要。
- 测了什么：
  - 全量回归 102 项，首轮 99 项通过。另外 3 项：
    - workspace-interior 是真实问题：新加的 Spaces 行排在卡片第一行，PDF 标题读成了它。已移到最后（2855bd1）。
    - workspace-fire-code 最后截图失败，单独重跑通过。
    - pro-batch1 是并行时的偶发失败，单独重跑通过。
  - 修复后单独重跑这 3 项和 report-spaces，全部通过。report-spaces 测试改为从结果卡片的行里读 Spaces（e82ff50）。
- PR：https://github.com/plotcloudstudio/plotcloud/pull/92，合并 SHA 63cb646；计划与日志 https://github.com/plotcloudstudio/plotcloud/pull/93，合并 SHA 22c4c9d。
- 线上：simusites.com 出现版本号 `fig2-20261205-1`。
  - report-spaces 对线上运行 4 项通过：卡片 Spaces 行“22 of 22 counted · 21 named”；ZIP 7 个文件；PDF 含表；色带切换。
  - workspace-export-list 线上通过；Natural ventilation 停在会员限制处，这是预期行为。
- 遗留：`main` 的 CI 仍有多项失败，第 1 项继续处理。

## 2026-12-05 · 项 2–6、6b、9、10、11、13、17–20 · 一次合并上线
- 改了什么（每项一个提交，同一个 PR 合并，避免网站在新文件和旧版本号之间的中间状态上线）：
  - 2 About：示例人物、引言和 logo 只在 Founder 编辑器里显示，并标为 Sample；公开页只显示真实内容。线上核对时，公开页只有 owner 已填的创始人卡片。
  - 3 首页描述改为 27 个研究，有测试保持同步；付款说明与 Pricing 一致。
  - 4 未知地址显示 Page not found 和链接；根目录有 `404.html`。
  - 5 canonical、Open Graph（真实结果预览图）、`robots.txt`、`sitemap.xml`。
  - 6/6b 八个可收录的研究页，由脚本根据研究清单、方法报告和 Fallingwater 真实运行结果生成。
  - 9 对比报告改用 Letter 纸张，加图号、“Page i of N”页脚和统一文件名。
  - 10 对比报告加 B − A 差值图和图例；只在两次运行网格相同、点位一致时才画。
  - 11 导入指南页（CAD、Rhino、Revit），只写已支持的路径。
  - 13 学生上手指南页。
  - 17 Account › Plan 的“Manage card subscription”按钮，放在 `CARD_CHECKOUT` 后面，仍为关闭。
  - 18 法律文本草稿 `docs/legal-drafts-2027-01.md`，不发布，等 owner 确认。
  - 19 Cloudflare Pages：打包脚本、`_headers`、手动部署 workflow、切换与回退指南。未切换。
  - 20 统计：Cloudflare Web Analytics 只在设置 `ANALYTICS_TOKEN` 后加载，目前为空。
  - 1（部分）drift-wall 测试、已删除的 render server 测试、engine validation 的两个已记录差距（KNOWN_GAPS）。
- 测了什么：
  - 单元测试 106 通过，0 失败，3 个是已记录的 TODO。
  - 全量回归 105 项（加入 not-found、card-checkout-ui、compare-diff-map），全部通过。首轮 2 项失败：
    - founder-live-preview：测试仍按旧行为要求预览与公开页完全一致，已改测试。
    - workspace-export-list：等待 OpenStreetMap 超时，重跑通过。
- PR：https://github.com/plotcloudstudio/plotcloud/pull/94，合并 SHA d2b6a68。
- 线上：版本号 `lm1-20261205-1`。
  - robots.txt、sitemap.xml、/simulations/、研究页、两个指南页都返回 200；未知地址返回 404 页“Page not found”。
  - og 图 200；首页描述是 27 个研究。
  - not-found 测试对线上通过；About 公开页没有 Sample 内容。
- 遗留：第 1 项的浏览器 CI 还在修（见下一条）。

## 2026-12-05 · 项 1 · 修 `main` 的 CI（基本完成，等最后一次 main 全绿后勾选）
- 改了什么：
  - browser-smoke 只跑仍有页面的测试；9 个只针对已移除页面（`#eng` 独立研究页、旧 `#grid` 目录、`#/home-classic`）的测试退出 CI，每个都写明现在由哪些测试覆盖（`docs/retired-tests.md`）。没有用跳过来变绿。
  - 新增 `regression.yml`：每个 PR 和 main 都跑完整回归清单（105 项），分 8 个并行任务；装上导出测试需要的 poppler-utils 和 unzip。
  - CI 机器只有 2 核、没有 GPU（软件 WebGL），比桌面慢几倍：只在 CI 上把 Playwright 默认时限放到 120 秒、固定等待乘 3（`tests/ci-slow-runner.cjs`，不改任何断言）；失败的测试再跑一次，需要重跑的会在日志和 `retried.txt` 里列出，两次都失败才算失败。
  - 修了一批依赖桌面速度的测试（固定等待、点击后立刻读页面、字段 fill 和 change 分两步），以及 mvp-dashboard、acoustics、ui-unification、日照验证（墙长 80 m，见 `mvp/VALIDATION.md` §2）。
  - 合并后才跑的 5 个 workflow 一直卡在“等网站上线”这一步：它们查的是 github.io 地址，现在会 301 跳到 simusites.com，curl 不跟随。改为直接查 simusites.com。study-unified 等的是页面已不用的 CSS 版本号，改为比对 index.html。
  - structural-study 的线上检查在未登录状态下跑：结构研究在示例项目以外需要会员，这是设计如此。线上改为检查这一点（courtyard 示例可以跑，teaching frame 打开会员页并写明示例项目免费）；会员流程仍在本地副本上完整跑。
- 测了什么：PR 95、97 的全部检查通过；main 在 eda22f5 上，合并后才跑的 workflow（laptop-layout、local-compute、structural-study、environment-studies、study-unified、simulation entries、pages 部署）全部通过，回归 8 个分片中 7 个通过；第 8 个是 workspace-water-objects 的字段竞态，PR 98 修复。
- 补充（PR 98）：workspace-large-import 在 CI 上点不到 Cancel：读取进度框居中且宽度随百分比文字变化，Cancel 按钮一直在移动。改为固定宽度、等宽数字（真实的界面问题，按钮不再跳动）；本地按慢速 runner 设置复测通过。
- PR：https://github.com/plotcloudstudio/plotcloud/pull/95（32f41b4）、https://github.com/plotcloudstudio/plotcloud/pull/97（eda22f5）、https://github.com/plotcloudstudio/plotcloud/pull/98（f0baf18）。
- 完成核对：main 在 f0baf18 上全部通过，包括 8 个回归分片、4 个 smoke、合并后才跑的 workflow（laptop-layout、local-compute、simulation entries、study-unified、browser smoke、full regression）和 pages 部署。项 1 勾选。
- 线上：只改测试和 CI，网站内容不变。
- 留给后续：
  - workspace-fire-evacuation 在 PR 96 的一次运行中需要重跑（显式 30 秒等待）；如再出现就修。
  - 第 16 项：CI 的软件渲染下，重度运行后离开 Workspace 页面会停 18–48 秒（释放 WebGL 时等待排队的 GPU 工作）。需要在有真实 GPU 的电脑上量一下用户是否会感觉到。

## 2026-12-05 · 项 7 · 研究卡片里的逐空间表
- 改了什么：采光和 Quality Views 结果卡片里加了折叠的 “Space by space (N spaces)” 表，和导出清单、PDF 里是同一张表（`mvp/js/space-table.js`），导出前可以在屏幕上核对房间。默认折叠，卡片重绘时保持展开。表注仍写明是筛查估算，不是 LEED 提交。
- 测了什么：`tests/report-spaces.cjs` 检查折叠表（默认折叠、行数与导出表一致、合计行、重绘后保持展开）。CI 首次运行发现一个真问题：toggle 事件在点击之后才到，紧接着的重绘会把表收起；已改为重绘前读取当前状态。PR 全部检查通过（105 项回归，1 项无关测试重跑后通过）。
- PR：https://github.com/plotcloudstudio/plotcloud/pull/96，合并 SHA d73897b。
- 线上：版本号 `lm7-20261205-1`，合并后约 5 分钟上线；`tests/report-spaces.cjs` 对 simusites.com 运行通过。

## 2026-12-05 · 项 8 · LEED 筛查文档包（采光、Quality Views）
- 谁用、为什么：准备 LEED 采光或视野评审的建筑师，需要在一页上看到每项指标的阈值、出处、本模型数值和是否达到。报告原有的方法、输入、逐空间表和局限说明不变，只补上这张“按引用阈值筛查”的表。
- 改了什么：
  - `mvp/js/space-table.js` 新增 `daylightScreen`、`viewScreen`，表头为 Criterion | Value cited | Cited from | This model | Status。
  - 采光：sDA300/50% 对照 ≥ 55% 和 ≥ 75%，ASE1000,250h 对照 ≤ 10%，出处为 IES LM-83-12 和 LEED v4.1 Option 1（按方法引用）；另列 sDA ≥ 55% 的空间数和 9:00/15:00 的 300–3,000 lux 检查，这两项不设阈值。
  - Quality Views：视线 ≥ 75%、质量视野 ≥ 75%，以及质量视野达到自身面积 75% 的空间数。
  - 导出清单里这张表排在逐空间表之前，进入 PDF 续页、ZIP 的 CSV 和 `report.json`；另加一条 “Not assessed here” 局限说明。
  - 表内只写 “Reaches / Below / Within / Over it (screening)”，不出现分数、认证或合规字样（有测试检查）；表注提示按现行 IES、LEED 原文核对阈值。分数档等业主提供 LEED 原文。
- 测了什么：`node --test tests/space-table.test.mjs` 5/5 通过；`tests/report-spaces.cjs`（医院示例）通过：两张筛查表都在导出清单里，ZIP 有 `table-1-1-daylight-against-the-cited…` CSV，PDF 文字含 “Value cited” 和 “Not assessed here”，22 个空间的行都在续页上，没有被截断。
- PR：https://github.com/plotcloudstudio/plotcloud/pull/99
- 修正（PR 99 内）：合并 PR 98 时我用脚本处理版本号冲突，脚本把 `mvp/index.html` 导入映射里 16 个旧版本别名键（例如 `./js/data.js?v=founder-20261102-1`）改成了新版本号，产生重复键、丢了别名。现有代码已不再引用这些旧网址，所以线上没有可见影响；本 PR 按合并前（d73897b）的导入映射恢复了全部 66 个键（66 个唯一），只更新实际改过的文件的版本号。以后合并版本号冲突时逐行核对导入映射，不再用正则批量替换。
- 线上（补记）：PR 99 合并为 86aeb67，部署后 main 的全部 workflow 通过；`tests/report-spaces.cjs` 对 simusites.com 运行通过，`tests/importmap.test.mjs` 对线上 `index.html` 通过（键唯一，别名指向当前版本）。项 8 勾选。

## 2026-12-05 · 项 12 · 新用户第一份报告
- 怎么做的：按新访客的样子，只用页面上能看到的按钮走一遍：首页 → Try an example → 选 Daylight → Create example and start → ▶ Start → Add to Export list → 导出 PDF，逐步记录点击和时间。
- 发现并修了三个问题：
  - 加入导出清单后，卡片上没有去清单的入口，只能在左侧图标栏里找。现在按钮旁边出现 “Open the list →”。
  - 导出清单打开后最上面是 27 个研究的 “Generate pictures” 勾选列表，刚加入的项目和 Report (PDF) 按钮在 900 px 高的屏幕上看不到。现在清单和导出按钮在上，Generate pictures 在下；空清单的提示也改为先说明 “Add to Export list”。
  - 示例里 “Studio room” 的名字落在家具上，逐空间表把它写成 “Unnamed space 1”。现在名字点不在任何房间时，向外每 25 cm 一圈、最远 2 m 找最近的房间（`roomNear`，有单元测试）。
- 结果：从首页到下载 PDF 共 7 次操作，本地约 16–21 秒；打开清单时 PDF 按钮在视野内；PDF 中两个房间都有名字。
- 测了什么：新增 `tests/first-report-path.cjs`（加入回归清单），检查操作数 ≤ 7、PDF 按钮在视野内、PDF 含采光章节和两个房间名、没有页面错误；`space-table` 单元测试 6/6；本地跑了导出相关的旧测试（export-list、figsets、export-area、plan-picture-sunpath、report-spaces、first-study-report）全部通过。`mvp-workspace-panes` 在本机两边（main 和本分支）都超过 10 分钟没跑完，以 CI 结果为准。
- PR：https://github.com/plotcloudstudio/plotcloud/pull/100，合并为 ff5f9bf（`batch3-options` 一次外部天气服务 504，重跑后全部通过）。
- 线上：部署到 `lm12-20261205-2` 后，`TEST_BASE=https://simusites.com node tests/first-report-path.cjs` 通过：7 次操作、17 秒到 PDF。项 12 勾选。

## 2026-12-05 · 项 14 · Blog：医院采光与视野案例、sDA/ASE 筛查表读法
- 谁用、为什么：推广时给建筑师和学生看的第一批英文内容。案例说明 SimuSite 在一个真实示例上算出了什么、能得出什么结论、不能得出什么；读法指南解释报告里那张筛查表的每一行。
- 数据来源（不编数字）：新脚本 `tools/case-hospital-daylight.cjs` 在无头浏览器里打开医院示例，在 Level 1 的 2D 平面跑采光和 Quality Views，加入导出清单并导出 ZIP；图、4 张 CSV、`report.json` 和 `provenance.json`（时间、commit 86aeb67、浏览器）存到 `mvp/research/cases/hospital-daylight-views/`，随文章公开下载。文章里的数字都来自这些文件：sDA 12%（有遮阳帘，下限）/ 22%（无遮阳帘，上限），ASE 7%，平均 DF 0.93%，300–3,000 lux 19%，视线 58%，质量视野 11%，22 个空间，644 m²。
- 我自己算的部分已标明：去掉楼梯、机电和储藏间后按面积加权重算（不是重新模拟，按四舍五入后的表计算，误差约 1 个百分点）：sDA 约 19%，ASE 约 13%，超过 10%。用来说明“哪些空间算作经常使用”会改变结论；这个选择 SimuSite 不替用户做。
- 改了什么：
  - 两篇文章：`mvp/research/articles/case-hospital-daylight-views.md`（Case study）、`guide-reading-sda-ase-table.md`（Guide）。
  - `tools/build-simulation-reports.py` 也读 `mvp/research/articles/`。之所以单独放一个目录：`reports/` 目录是每个研究一篇方法报告，有测试要求两者一一对应。文章的 Data availability 列出运行的数据文件链接。
  - 文章写明是筛查，不是 LEED 提交，不评估分数、经常使用空间的选择、空间类型排除；测试检查文章里没有 “LEED compliant / 得分 / certified” 字样。
- 测了什么：新测试 `tests/blog-case-articles.cjs`（加入回归列表）：两篇都在 Blog 列表里、能打开；文章表格和导出的 CSV 逐行一致；两张 SVG 图加载；数据文件都能下载；`report.json` 的关键数字和文中一致；指南链接到案例。`tests/workspace-help.test.mjs`、`tests/study-pages.test.mjs` 通过（方法报告的对应关系没变）。
- 留给后续：
  - `batch3-options` 在 PR 100 的 CI 上失败过一次，原因是外部天气下载返回 HTTP 504（`Weather download returned HTTP 504`），重跑后通过。这个测试依赖在线 EPW 服务，应改用仓库里的固定天气文件。
  - 文章由 AI 辅助起草，页面上写明“human review pending”；建议你回来后读一遍再推广。
- PR：https://github.com/plotcloudstudio/plotcloud/pull/101，CI 全部通过，合并为 f4e9232。
- 线上：部署后 `TEST_BASE=https://simusites.com node tests/blog-case-articles.cjs` 通过（两篇文章可打开，表格与 CSV 一致，图和数据文件可下载）。项 14 勾选。

## 2026-12-05 · 项 14b · 不另写，现有文章已覆盖
- 判断：Blog 上已有用真实运行写成的 Fallingwater 模型文章（第 5 节逐个研究，Fig. 2 日照、Fig. 6 风），以及疏散的准确度研究文章和两篇方法报告（Fire Evacuation、Everyday circulation），内容已覆盖“Fallingwater 风与日照”和“疏散方法与局限”。再写一遍只会重复，不增加可信度（AGENTS.md：内容数量不算进展）。勾选并跳过；推广时直接引用这些文章。

## 2026-12-05 · 项 15 · 首页和研究页的演示动画
- 谁用、为什么：推广时访客在首页和研究落地页上，几秒内看到研究的结果是什么样子。
- 怎么做的（不做假动画）：新脚本 `tools/demo-clips.cjs` 打开示例项目运行研究，用 Workspace 自带的 motion clip 录制器录 8 秒，再用 ffmpeg 转成 720×720、无声、循环的 H.264（每段 130–190 kB），并截一张封面图。三段：
  - Fallingwater 日照时数：结果图加相机摆动；
  - Fallingwater 风（粒子轨迹）；
  - 医院示例火灾疏散（人员沿计算出的路线移动）。
  录制时间、commit 和每段的说明写在 `mvp/media/demo/clips.json`。
- 与计划的差别：
  - 日照这段不是“逐时累积”。原因是 Play the day 每 80 ms 重算一次阴影，云端无 GPU 的软件渲染跟不上实时录制，录出来只有 1 帧。所以改为录完成的结果图，说明文字也照实写。如果你在有 GPU 的电脑上点 Play the day 再录，可以换成累积版。
  - 风的录像里隐藏了 upright slice。相机从侧面经过时，这个竖向剖面看起来像一根柱子，所以用卡片上自带的按钮先隐藏它。
  - 日照这段关了太阳轨迹，因为太阳圆盘会挡在前景。用的是项目自己的显示设置。
- 页面：
  - 首页新增 “Results in motion”。每段都标 “Illustrative animation”，并写明“动态是示意，画面上的数值来自那次运行”。
  - 视频只在进入屏幕时播放，离开就暂停；系统设为减少动态时不自动播放，改为显示控件。
  - Sun hours 和 Wind flow 两个研究落地页加上对应的视频，带同样的标注。疏散的落地页是 Everyday circulation，不是火灾疏散，所以没放。
- 顺带修的产品问题：motion clip 图例两端的文字太长时会重叠，例如火灾疏散的 “Outside to the assembly point” 和 “Main route”。现在每端最多占图例宽度的一半（`emb/modeler.html`），用户自己导出的视频也一样受益。
- 测了什么：新测试 `tests/home-motion-clips.cjs`（加入回归列表）检查：
  - 三段都显示，且都有标注；
  - 不在屏幕内时不播放，滚动到后开始播放、视频为 720 宽，滚走后暂停；
  - 减少动态时不播放、有控件；
  - 两个研究页有视频，daylight 页没有；
  - 所有 mp4 和 jpg 都按正确类型返回。
  `tests/study-pages.test.mjs` 通过（页面由脚本重新生成）。
- PR：https://github.com/plotcloudstudio/plotcloud/pull/102，合并为 cb384dd。CI 第一轮 `workspace-large-import`、第二轮 `workspace-quality` 两处测试时序问题已修（见项 16）；第三轮 5 个任务因外部天气服务 HTTP 504 失败，重跑后全部通过。
- 线上：PR 102 部署后 `TEST_BASE=https://simusites.com node tests/home-motion-clips.cjs` 通过（三段动画都有标注、进屏播放、离屏暂停，研究页视频正确）。

## 2026-12-05 · 项 16 · 加载速度和笔记本布局
- 先测再改：在本地服务器上用无头 Chromium 统计首页和 Workspace 首次打开时下载了什么、各多大（软件渲染，绝对时间只能相对比较，主要看下载量）。脚本思路记在本条日志里，没有提交成工具。
  - 首页：88 个请求，3.83 MB。其中约 3.7 MB 是首页滚动墙的 30 张研究图：每张原图 1672×941，但每块只显示约 200×148。
  - Workspace：207 个请求，8.18 MB。`emb/modeler.html`（未压缩 1.2 MB）下载了 3 次，平面、3D、属性三个窗格各一次：只有 `?ws=` 参数不同，浏览器缓存把它们当成三个文件。另外 `furniture/models.js` 一次带版本号、一次不带，加载了两份。
- 修了三处：
  1. 滚动墙改用 480 px 宽的缩略图（`tools/make-home-thumbs.py` 生成到 `mvp/img/home/thumbs/`，共 255 kB）。原图不变，研究页等其他地方仍用原图。
  2. 三个窗格的角色参数从 `?ws=plan` 改到 `#ws=plan`：三个 iframe 请求同一个地址，1.2 MB 只下载一次，其余从缓存读取（已核对：4 次请求中 1 次真正下载）。旧的 `?ws=` 写法仍然有效。
  3. `mvp/js/diff.js` 引用 `models.js` 时补上版本号，不再加载第二份（同一页面里两份模块各有各的状态）。
- 结果：首页从 3.83 MB 降到 1.13 MB；Workspace 从 8.18 MB 降到 4.61 MB。
- 没改、记下来的：
  - Workspace 打开时会下载气象站列表（574 kB）和一份在线天气（399 kB）；
  - 父页面和 iframe 各用一份 three.js（CDN 0.170 和本地压缩版）。
  这些改动风险较大，留到之后再处理。
- 笔记本布局：
  - Workspace 的笔记本测试（`tests/laptop-layout.cjs`）原有 1536、1366、1280、1093、1024 五种尺寸，加上了 1440×900，通过。
  - 新测试 `tests/public-laptop-layout.cjs`（加入回归列表）：11 个公开页面（首页、Pricing、About、Blog 及一篇文章、Resources、Legal、研究索引页和一个研究页、两个指南）在 1366×768 和 1440×900 下，都没有横向滚动，标题和 Pricing 导航在屏幕上，没有文字溢出，也没有报错。全部通过，没有发现需要修的布局问题。
- 没做到的：第 1 项记下的 “离开 Workspace 时停顿 18–48 秒” 只在无 GPU 的 CI 上出现，这里同样没有 GPU，无法量出真实用户的情况。列入回来后待办：在有独立显卡或集成显卡的电脑上，跑完一次重的研究后离开 Workspace，看是否有明显停顿。
- 顺带修的 CI 问题（同一 PR）：
  - 天气下载经业主的天气代理到外部发布方，后者偶尔几分钟内返回 HTTP 502/503/504，一次就让 5 个无关的 CI 任务同时失败（PR 102 第二轮）。新文件 `tests/ci-weather-retry.cjs`，只在 CI 预加载（regression、browser-smoke、handoff-review 三个 workflow）：5xx 或断线时最多重试 4 次（间隔 5、15、30 秒），成功下载的压缩包在本次运行内缓存到磁盘，同一站点只下载一次。页面拿到的是发布方原始字节，测试的断言不变。本地验证：`shared-conditions` 带预加载通过；第二次请求从缓存返回，字节数相同（405,498）；模拟 504 和断线会重试，404 立即返回。
  - PR 102 上两处测试时序问题：`workspace-large-import` 等 Cancel 按钮“稳定”时读取已结束，改为进度框出现就点；`workspace-quality` 在慢机器上运行条已显示 “taking longer than estimated”，测试改为也接受这一真实状态。
  - CI 第一轮 `first-report-path` 失败（两次都失败）：合并 main 时 `workspace-chrome.js` 的版本号冲突整行取了本分支，把第 12 项“导出清单在 Generate pictures 上方”的改动退回了，所以加入清单后 Open the list 不在视野里。改为取 main 的文件、只换版本号；逐文件核对其余文件与 main 的差别只剩第 16 项本身的改动。本地 `first-report-path`、`workspace-export-list` 通过。
- PR：https://github.com/plotcloudstudio/plotcloud/pull/103，修好后 CI 全部通过，合并为 c385324。
- 线上：几分钟后 simusites.com 出现 `lm16-20261205-2`，线上 `workspace-chrome.js` 是修好的版本（清单在 Generate pictures 上方）。
  - `TEST_BASE=https://simusites.com node tests/public-laptop-layout.cjs` 通过：11 个公开页面在 1366 和 1440 宽都放得下。
  - `first-report-path` 对线上通过：7 次操作，23 秒到 PDF。
  - Workspace 三个 iframe 都用 `modeler.html?v=lm16-20261205-1#ws=…`，只有一次请求传了页面本体（压缩后 393 KB），另两次只有响应头（706 B，来自 HTTP 缓存）。原来是三次完整下载。

## 2026-12-06 · 项 21 · 上线前走查
- 谁用、为什么：推广前按计划的 6 个真实任务，在桌面端（1440×900）对 simusites.com 走一遍，确认入口能找到、输入能用、能算完、结果看得懂、能导出。
- 走查结果：
  - T1 访客：研究页 → Pricing → Get started。**P1**：所有 Get started 链接都写不带值的 `?signup`，`login.js` 用 `get()` 读到空字符串，于是打开 Log in。改为 `has()`。`tests/auth-forms.cjs` 加了这一步；去掉修复时测试失败，修复后通过。
  - T2 建筑师：导入 OBJ → 采光 → PDF。导入和预览正常；采光等室内研究在导入模型上不能算，这是已知限制（`docs/imported-model-fidelity.md`）。**P1**：原来只提示 “No walls on this level”。现在项目有导入模型时，提示写明室内研究读的是 Plan Studio 的墙和窗，以及两条办法（Draw room 描房间、导入该层 DXF 转墙）；日照、辐射、室外热舒适、风、雨水可直接在导入模型上算。没有导入模型时提示不变。导入指南（Bring your model）加了 “Which studies run on an imported model” 一节；`tests/study-pages.test.mjs` 核对指南与提示说法一致。
  - T3 DXF → 墙：`dxf-import` 对线上通过（吸附、撤销、DWG 提示、刷新后保留）。
  - T4 两个方案比较：`workspace-compare` 对线上通过。
  - T5 医院火灾疏散 → 简报：`workspace-fire-code` 对线上通过，简报 21 kB。`workspace-fire-evacuation` 在线上停在 Fire Evacuation 菜单项被锁：这个测试会改示例模型，改过的示例不再免费，是设计如此。
  - T6 学生作品集：`report-spaces` 对线上通过（ZIP 含 SVG 和 CSV，PDF 含表）；`workspace-export-area` 对线上通过。
- 另外修的可信度问题：
  - **P1** 首页研究图墙没说明是示意图。现在写 “Illustrations of each study, not computed results”，选中的图块加 “· illustration”。
  - **P1** Fallingwater 文章和 5 个研究页的图是 11-16 的旧截图，采光和 Quality Views 卡片上还写着 “LEED v4.1 option 1 (sDA) 3 points”、“met”。用 `tests/example-fallingwater.cjs` 在当前代码上重跑 24 个研究（全部完成），再用 `tools/build-fallingwater-article.mjs`、`tools/fallingwater-figures.py`、`tools/build-study-pages.mjs` 重新生成。新图写 “screening, not a LEED submission”。图的版本号改为 `fw-20261206-1`（也是缓存版本，否则浏览器可能继续显示旧图），研究页图注随之写 “run of 6 December 2026”。文章历史加了一条修订说明（Version 2）。
  - 重跑后数字变了，表格由脚本从运行结果读出，没有手改：采光 sDA 82% → 36%（现在按 IES LM-83 计入百叶操作，不计百叶时 77%）；自然通风 9,943 → 5,414 L/s；雨水径流 3,764 → 1,511 m³；结构最重柱 2,886 → 341 kN；遮阳收益 −93.1 → −254.7 K·h。原因：采光是 LM-83 百叶；结构现在是框架分析，85 of 121 道墙按承重墙分担荷载，所以柱子受力小得多（旧值对一栋住宅的柱子明显偏大）。雨水的降雨总量本身也变了（7,481 → 2,979 m³），遮阳收益和通风的变化我没有逐一追溯到具体提交，列入回来后待办，请审读文章时留意。文章正文没有引用旧数字。
- 记下但没修（P2，列入回来后待办）：
  - 导入的模型放在项目原点，可能落在周边建筑里面，相机也不会自动对准它。
  - 新建项目页的页头（“Start free”，深绿色）与公开导航（“Get started”）不一致。
- 合并 main 时：三个版本号冲突的文件取 main 的版本，再用脚本按本分支的改动重打版本号 `lm21-20261206-2`；逐文件核对与 main 的差别，只剩本项改动（吸取了项 16 合并的教训）。
- 测了什么：单元测试 110 项通过；`auth-forms`、`blog-events`、`site-focus`、`page-policy`、`home-motion-clips`、`first-report-path` 本地通过；全量串行回归见 PR。
- PR：https://github.com/plotcloudstudio/plotcloud/pull/104，CI 全部通过（含 8 个分片的全量回归）。本地串行回归同时在跑，到 2 小时上限时停在 110 项中的第 86 项，已跑的 86 项无失败，合并为 b025a6b。
- 线上：几分钟后出现 `lm21-20261206-2`。`auth-forms`（不带值的 `?signup` 打开 Sign up）、`home-motion-clips`、`first-report-path` 对线上通过；线上导入指南有新的一节，daylight 研究页图注是 “run of 6 December 2026”，线上 daylight.jpg 与新图逐字节一致，线上 `workspace-chrome.js` 含新的提示。

## 2026-12-06 · 项 22 · 总报告
- 写在 `docs/launch-month-report.md`：四种状态分开的总表、走查结果、推广素材清单（研究页、指南、文章、视频、分享图和一页英文介绍）、回来后待办。

## 2026-12-06 · 遗留 · Fallingwater 重跑后数字变化的原因（只查不改）
- 项 21 记下的待查项。按提交历史逐项对应（11-16 文章生成之后、已上线的改动）：
  - 雨水：降雨总量 = 雨量 × 网格面积。3aa6bf9（11-18）把研究范围改为建筑尺寸的倍数（之后默认 5×，可在 Simulation quality 里改），网格面积变小，所以降雨总量 7,481 → 2,979 m³、径流 3,764 → 1,511 m³；径流系数大致相同（50% → 51%）。3c3425b（11-21）修了洼地汇水和屋面采样，也影响流向水面的比例（28% → 44%）。
  - 自然通风：3c3425b（11-21）改为按地形取 AIVC 低层建筑风压系数、气象站风速换算到场地、无风时求中和面；edbbdbb（11-23）加了 Swami–Chandra 风压系数选项。9,943 → 5,414 L/s 与风压系数变小的方向一致。
  - 遮阳收益：db883d5（11-23）改为以“阳光下的 UTCI”作判据，所以 −93.1 → −254.7 K·h 不能与旧值直接比较。
  - 结构和采光的原因已写在项 21。
- 结论：这些变化都能对应到已上线、有测试和方法报告的改动，不是重跑出错。文章表格已是新方法的结果。这一条从回来后待办里拿掉，只保留“审读文章”。

## 2026-12-06 · 周报（第 1 周，12-05 → 12-06）
- 计划 22 项（含 6b、14b）全部完成。需要上线的都已合并上线，并对 simusites.com 复测。各项的 PR 链接写在上面对应的条目里。
- 线上状态：版本号 `lm21-20261206-2`；main 的全部 workflow 通过。
- 本周出过的问题和处理：
  - CI 上天气代理偶发 504，加了只在 CI 生效的重试和缓存。
  - 合并 main 时版本号冲突整行取一边，曾两次退回别人的改动（报告图版本别名、导出清单顺序），都由 CI 或测试发现并修好；以后冲突文件一律取 main、再用脚本重打版本号、逐文件核对。
  - 项 21 的本地串行回归到 2 小时上限停在 86/110（全部通过），全量回归在 CI 上通过。
- 下周：没有新的计划项。每日运行按计划处理日志里的遗留问题（走查的两个 P2），不开新方向；付款开关保持关闭。
- 回来后待办：见 `docs/launch-month-report.md` 末尾。


## 2026-12-06 · 遗留 · P2 新建项目页页头
- 页头改为与公开导航一致的 “Get started”；顺带修了 `workspace-series` 测试。
- PR：https://github.com/plotcloudstudio/plotcloud/pull/107，合并为 82d27ee；线上版本号 `fix-20261206-1`，页头显示 “Get started”。

## 2026-12-06 · 用户要求 · 一个账号同一时间只在一台电脑登录
- 在另一台电脑登录后，旧的那台退出并提示原因。
- PR：https://github.com/plotcloudstudio/plotcloud/pull/108，合并为 ea42a4a；线上版本号 `ss-20261206-2`，线上 `cloud.js` 含新的 RPC，登录页提示正常、无报错。
- 限制：两台电脑互相顶替只在模拟的登录服务上测过，没有用真实账号在两台电脑上测。

## 2026-12-06 · 用户要求 · 人物模型
- 换成 Quaternius 的 CC0 人物（男、女，各站立和行走两种姿势），按用户要求不带衣服颜色，统一为灰色；疏散模拟里人物仍按组着色（颜色就是结果）。
- PR：https://github.com/plotcloudstudio/plotcloud/pull/109，合并为 6f93e51；线上版本号 `hf-20261206-4`，线上人物模块加载正常（男 1.77 m / 1,060 个三角面，女 1.67 m / 1,732 个），CC0 许可文件可访问。
- 待做：树木也换成 CC0 来源的模型（目前是中性灰白色的旧树）。

## 2026-12-07 · 遗留 · P2 导入模型落在周边建筑里
- 原因：在地图上新建的项目，原点是研究范围的中心；导入预览把每个文件最低的角放在原点，所以模型可能落在邻居的房子上，而不在用户的地块上。
- 改动：项目有地块时，第一个导入的模型按平面外框中心放到地块中心（与 Revit 首次链接模型 “中心到中心” 的做法一致），导入提示写明移动了多少米，可用 Move 面板或 Undo 改回。之后再导入的文件不移动；没有地块的项目不变。
- 相机：3D 视图本来就会对准导入的模型；场地项目的 2D 平面仍显示整个研究范围，模型在地块上、看起来较小，没有改。
- 已知限制：一栋楼分几个文件导入时，各文件不保持相对位置（每个文件都以自己的最低角放到原点），第二个文件要用 Move 面板放到位。这是原有行为，没有在这一项里改。
- 测了什么：单元测试 114 项通过；新浏览器测试 `tests/import-on-plot.cjs`（第一个模型放到地块中心、第二个不动、无地块不变、无报错）；本地串行全量回归 114/114 通过（分两次跑完，第一次到 2 小时上限）；CI 14 项通过（`workspace-large-import` 第一次在 CI 上超时，与本改动无关——失败在读取进度框出现之前，重跑通过）。
- PR：https://github.com/plotcloudstudio/plotcloud/pull/110，合并为 0c63498。
- 线上：出现版本号 `lmp2-20261207-1`；`import-on-plot` 对 simusites.com 通过。

## 2026-12-08 · 用户要求 · 树木模型
- 参照：人物用的 Quaternius CC0 包（同一作者的 CommonTree_1、CommonTree_2），许可文件放在 `assets/trees/quaternius/License.txt`；没有使用只限其他软件内部使用的素材库。
- 改动：新工具 `tools/build-trees.mjs` 保留原树干和枝条，把贴图叶片卡片转成实际叶片形状（每棵约 1.2 万个三角面），按用户要求统一为灰色。Furniture › Plants 的 Tree 新增 Form（Round crown / Spreading），已放置的旧树按 Round crown 打开；平面图画树冠轮廓。
- 没有改：Fallingwater 的林地仍是旧的体量树，因为它参与已发布的结果；示例项目没有用到 Tree 组件，所以已发布结果不变。
- 已知：Plan Studio 多加载约 278 kB 的树木数据；`emb/studio-geometry.js` 的 404 在 main 上本来就有，与本改动无关。
- 测了什么：单元测试 117 项通过（含新的 `tests/tree-model.test.mjs`）；新浏览器测试 `tests/tree-entourage.cjs`；`furniture-geometry`（含导出往返）通过；本地串行全量回归 114/114 通过；CI 全部通过。
- PR：https://github.com/plotcloudstudio/plotcloud/pull/112，合并为 9ba742e。
- 线上：出现版本号 `trees-20261208-1`；`tree-entourage` 对 simusites.com 通过（圆冠 12,025 个三角面，切换 Spreading 后 12,338 个）。

## 2026-12-09 · 每日检查 · 没有可处理的遗留
- 计划 22 项都已勾选；走查的两个 P2 已在 12-06、12-07 修完；12-08 的树木已上线。
- main（ba0d7af）合并后的 workflow 全部通过：browser smoke、full regression、simulation entries、pages 部署。
- 仍未处理的都不在今天能做的范围内：
  - 天气服务 504：12-05 已加只在 CI 生效的重试和缓存，之后没再出现。
  - `workspace-fire-evacuation` 的 30 秒等待：之后没再失败，按原记录“再出现就修”。
  - 第 16 项离开 Workspace 时的停顿：需要在有真实 GPU 的电脑上量，列在回来后待办。
  - Fallingwater 重跑后数字变化：等 owner 审读文章，列在回来后待办。
- 今天没有改网站。

## 2026-12-13 · 周报（第 2 周，12-07 → 12-13）
- 本周完成（都已合并上线，并对 simusites.com 复测）：
  - 12-07 遗留 P2：第一个导入的模型放到地块中心（PR 110）。
  - 12-08 用户要求：树木换成 Quaternius CC0 模型，灰色，新增 Round crown / Spreading 两种树形（PR 112）。
  - 12-06 起的用户要求：人物模型（PR 109）、一个账号同一时间只在一台电脑登录（PR 108）、新建项目页页头（PR 107）——上周末合并，记在上面。
- 12-09 → 12-13 每日检查：main 停在 74f2a54，合并后的 workflow 全部通过；线上首页和 `/mvp/` 正常，版本号 `trees-20261208-1`。没有可处理的遗留，所以 12-10 → 12-12 没有改动，也没有为空日开 PR（记在这一条里）。
- 未完成及原因：
  - 第 16 项离开 Workspace 时的停顿：要在有真实 GPU 的电脑上量。
  - Fallingwater 重跑后数字变化：等 owner 审读文章。
  - 两台电脑互相顶替登录：只在模拟登录服务上测过，需要真实账号。
- 下周：没有新的计划项。每日运行只检查 main、CI 和线上，有问题就修；不开新方向；付款开关保持关闭，价格 CAD 16.99 不变。
- 需要 owner 的事：见 `docs/launch-month-report.md` 末尾的回来后待办，加上上面三项。

## 2026-12-20 · 周报（第 3 周，12-14 → 12-20）
- 本周没有新的计划项，也没有代码或网站改动；main 一直停在 fb73b45（上周周报的合并）。
- 每日检查（12-14 → 12-20）：合并后的 workflow 全部通过；线上首页和 `/mvp/` 正常，版本号仍是 `trees-20261208-1`。
- 本周出过的问题：
  - 12-20 周报 PR 116 的 catalog 检查连续两次失败：CI 每次装最新的 Playwright，现在是 1.66.1（Chrome 161）。新版 Chrome 对还没开始下载的懒加载图片调用 `decode()` 会直接报错，所以第一张卡片（acoustics）在滚到可见后立刻 decode 就失败了；图片随后正常加载，用户看到的页面没有问题。在本机用同一版本复现，`tests/simulation-entry-resources.cjs` 改为先等图片加载完成再 decode；在 Chrome 161 上连跑 3 次、在旧版 Chrome 上各通过。另外两个调用 `decode()` 的测试（simulation-art、workspace-section）在 Chrome 161 上通过。
  - 同一 PR 第二轮，回归分片 2 的 `workspace-motion5` 连续两次失败：导出动态视频（Motion clip）一直没有下载。在本机用同一版本复现并查明：Playwright 默认用的精简版浏览器（headless shell，Chrome 161）里，录制器创建后从不开始；完整版 Chrome 161 录制正常（8 秒 MP4，约 110 kB）。所以用户的浏览器不受影响，网站代码不用改。测试改为在没有指定浏览器路径时用完整版 Chrome（CI 已经装了），在 Playwright 1.66 和旧版 Chrome 上都通过。
  - 12-14 main 上 browser smoke 的 core 分片失败。原因不在代码：GitHub 测试机安装浏览器依赖时，packages.microsoft.com 返回 403，测试没有开始；同一分片在 PR 115 上通过。重跑后通过。只出现一次，没有改 workflow；如再出现，就让安装步骤跳过这个源。
- 未完成及原因（与上周相同）：
  - 第 16 项离开 Workspace 时的停顿：要在有真实 GPU 的电脑上量。
  - Fallingwater 重跑后数字变化：等 owner 审读文章。
  - 两台电脑互相顶替登录：只在模拟登录服务上测过，需要真实账号。
- 下周：没有新的计划项。每日运行只检查 main、CI 和线上，有问题就修；不开新方向；付款开关保持关闭，价格 CAD 16.99 不变。
- 需要 owner 的事：见 `docs/launch-month-report.md` 末尾的回来后待办，加上上面三项。

## 2026-12-27 · 周报（第 4 周，12-21 → 12-27）
- 本周没有新的计划项，也没有网站改动；线上首页和 `/mvp/` 每天检查都正常，版本号仍是 `trees-20261208-1`。
- 12-21 合并 PR 116（上周周报 + 两个测试修复），之后 main 停在 f9fc5a0，合并后的 workflow（含全量回归和封面图检查，CI 上已是 Chrome 161）每天都通过。两个修复记在上周周报里：封面图测试先等图片加载完成再检查；动态视频测试改用完整版 Chrome。两处都只改测试，用户浏览器不受影响。
- 未完成及原因（与前两周相同）：
  - 第 16 项离开 Workspace 时的停顿：要在有真实 GPU 的电脑上量。
  - Fallingwater 重跑后数字变化：等 owner 审读文章。
  - 两台电脑互相顶替登录：只在模拟登录服务上测过，需要真实账号。
- 下周：owner 预计 2027-01-04 回来。每日运行照常只检查 main、CI 和线上；01-03（周日）写最后一份周报；01-04 起按计划停用这个每日任务。付款开关保持关闭，价格 CAD 16.99 不变。
- 需要 owner 的事：见 `docs/launch-month-report.md` 末尾的回来后待办，加上上面三项。

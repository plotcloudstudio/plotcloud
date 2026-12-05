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

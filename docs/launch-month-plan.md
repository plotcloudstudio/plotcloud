# 推广前一个月计划（2026-12-06 → 2027-01-04）

这份文件是每日定时会话的工作清单。Owner 离开一个月，回来后开始推广。每天取第一个未勾选的项（`- [ ]`）做完、上线、勾选，并在 `docs/launch-month-log.md` 记录。

**Owner 的决定（2026-12-05）：**
- 按计划定时自动推进；每项做完跑全量回归，通过后合并上线。
- 付款准备好但不开启。
- 推广对象：执业建筑师和事务所、建筑学生、国际英文市场。

**原则：** 这个月不加新的模拟种类。重点是让访客信任、能找到网站、上手快，并拿到可交付的成果。同时遵守 `AGENTS.md`。

## 每日流程（每次运行照做）
1. **读清单和现状。**
   - 读本文件、`docs/launch-month-log.md`（看最后几条）和 `AGENTS.md`。
   - 取第一个未勾选、也未标“等 owner”的项。
   - 如果是星期日，最后还要写周报（见第 7 步）。
2. **开分支。** 从最新 `origin/main` 开 `claude/lm-<项号>-<短名>`。先读相关代码，再动手；不要把已有能力说成缺失。
3. **实现。**
   - 每项一个 PR，一天内能完成。太大就拆，只做第一部分，在本文件里把剩余部分写成新的子项。
   - 给改动写或更新测试：纯逻辑写 `tests/<name>.test.mjs`；界面写 `tests/<name>.cjs`（Playwright，读 `TEST_BASE`，图存到 `SHOT_DIR`）。
   - 新测试加入 `tests/regression-list.txt`。
4. **版本号。** 改了 `mvp/` 或 `emb/` 下的 js、css 或 html 时：
   - 提交后运行 `NEW=lm<项号>-<YYYYMMDD>-1 BASE=origin/main python3 tools/bump-tokens.py`，每次提交其改动，直到输出 `edited 0 files`。它只看已提交的改动。
   - 若改了 `emb/modeler.html`，还要手工改两处：`mvp/js/pages/workspace-v2.js` 里 `fsrc` 的 `&v=…`，和 `mvp/js/studio-bridge.js` 里的 `modeler.html?workspace=1&v=…`。
5. **回归。**
   - 运行 `bash tests/run-regression.sh /tmp/lm-reg`，全部通过才能合并。用后台运行，约 1–2 小时。
   - 失败时，先判断是本次改动引起，还是测试本身计时不稳；能修就修，绝不跳过或删测试。
   - 当天修不好：不合并，写日志，第二天继续。同一项连续 2 天失败：标“等 owner”，跳到下一项。
6. **合并与线上核对。**
   - 推送分支。
   - 建 PR：`gh api repos/plotcloudstudio/plotcloud/pulls -f title=… -f head=<分支> -f base=main -F body=@<文件>`。正文末尾附 Claude Code 署名。
   - 合并：`gh api -X PUT repos/plotcloudstudio/plotcloud/pulls/<N>/merge -f sha=<完整 SHA> -f merge_method=merge`。
   - 轮询 `curl -s https://simusites.com/mvp/` 及相关 js，直到出现新版本号（GitHub Pages 通常需要 1–10 分钟）。
   - 用 `TEST_BASE=https://simusites.com` 对该项的测试做线上复测。会员限制导致的跳过可以接受，但要在日志写明。
7. **记录。**
   - 勾选本项，在 `docs/launch-month-log.md` 追加一条：日期、项号、PR 链接、改了什么、测了什么、是否上线及线上核对证据、遗留问题。
   - 周日加写周报：本周完成、未完成及原因、下周计划、需要 owner 的事。
   - 日志改动随本项 PR 一起合并；若本项没合并，单独开一个只改日志的 PR 合并。

## 护栏（不可违反）
- **禁止事项：**
  - 不虚构评价、客户、人数、数据或案例；示意图和动画必须标明是示意。
  - 筛查结果不写成 LEED 认证或规范合规结论。
  - 价格保持 CAD 16.99。
  - 不开启 Stripe live（`CARD_CHECKOUT` 保持 `false`），不改 DNS 或域名，不切换托管。
  - 不 force-push，不改写 main 的历史，不删除用户数据、已有工具、路由或资源。
- **密钥：** 不把任何密钥写进代码或对话。需要 owner 账号的事（Stripe、Resend、统计服务、Cloudflare、Supabase 生产迁移）只做准备，列入“回来后待办”。
- **法律文本：** 只写草稿文件，不发布到 `mvp/legal-content.json`。
- **主工作流和电脑端优先：** 主工作流是 Site analysis → Plan Studio → Simulation → Reports；不新增渲染或排版板功能。

## 第 1 周：修基础、清除不可信内容
- [x] **1. 修 `main` 的 CI。**
  - 看 `.github/workflows/` 里每个失败 workflow 的最近日志（`gh api repos/plotcloudstudio/plotcloud/actions/runs?branch=main`）。
  - 修过时的路径和测试，例如 `browser-smoke.yml` 引用了不存在的 `server/render-api.test.mjs`。
  - 目标：所有 workflow 在 main 上通过。不靠跳过测试来变绿。
- [x] **2. About 页诚实化。**
  - `mvp/js/site-content.js` 里的 Sample 人物、引言和 logo，在公开页面不显示，只在 Founder 编辑器（`#/founder`）里提示待填。
  - 公开页改放真实、可核对的内容：方法、来源、验证报告和 Blog 研究链接。
- [x] **3. 修正事实性文案。**
  - `mvp/index.html` 的 meta 写的是 “22 simulations”，实际 `SIMS` 有 27 个；改为由代码计数，或写不含数字的描述。
  - 更新 `docs/beta-payments.md`，使它与 Pricing 和 `FREE_STUDIES`（`mvp/js/beta-access.js`）一致。
  - 全站搜索数量和宣称，逐一核对。
- [x] **4. 404 页。** 未知路由显示 “Page not found” 和导航（现在静默回到首页）；再加根目录 `404.html`。
- [x] **5. SEO 基础。**
  - 加 `robots.txt`、`sitemap.xml`、canonical 和 og/Twitter 标签。
  - 分享图用示例项目的真实计算结果图，标明 “screening estimate”。
- [x] **6. 研究落地页（第一批 4 个：daylight、sunhours、views、wind）。**
  - 纯静态 HTML，放在 `/simulations/<id>/index.html`，可被收录，由 `tools/` 下的脚本从现有数据和示例结果生成。
  - 内容：用途、输入、方法和来源、真实结果图（医院或 Fallingwater 示例，注明运行设置和版本）、局限、进入工作区的按钮。
  - 加入 sitemap。
- [x] **6b. 研究落地页（第二批 4 个：utci、radiation、evac、acoustics）。**

## 第 2 周：执业建筑师的交付成果
- [x] **7. 研究卡片里的逐空间表。** 在采光和 Quality Views 卡片的 Spaces 行下加可折叠表，复用 `mvp/js/space-table.js` 的 `table`。
- [x] **8. LEED 筛查文档包（筛查名义）。**
  - 采光和 Quality Views 的报告章节包括：方法、输入、逐空间表、阈值来源、局限说明。
  - 分数档等 owner 提供 LEED 原文后再加，不在这一项里。
- [x] **9. 统一两种报告的版式。** export-list 报告（`mvp/js/export-list.js`）和对比报告（`mvp/js/comparison-report.js`）使用相同的纸张（Letter）、字体、图表编号、目录和页脚版本信息。
- [x] **10. 方案比较图。** 两个方案共用色标，并加差值图；标明两者的基准条件（气候、网格、设置）是否一致。
- [x] **11. 核对导入链路。**
  - 用样例回归 DXF、OBJ 和 STL：多楼层、单位识别、大文件。
  - 写一页 “Bring your model from CAD / Rhino / Revit” 指南，只写已支持的路径。
- [x] **12. 新用户首次上手。**
  - 一条引导路径：用示例或导入 → 跑采光 → 加入导出清单 → 导出 PDF。
  - 用测试测量点击数，减少不必要的步骤。

## 第 3 周：学生和英文内容
- [x] **13. 学生快速上手。**
  - 示例项目画廊；
  - 作品集友好的导出：高分辨率 PNG 和 SVG、干净图框；
  - “Getting started for students” 页面。
- [x] **14. Blog 文章（2 篇）：** 医院采光与视野筛查；如何读懂 sDA/ASE 筛查表。全部用站内真实计算结果和引用。
- [x] **14b. Blog 文章（2 篇）：** Fallingwater 风与日照；疏散模拟的方法与局限。（不另写：现有文章已覆盖，见日志）
- [x] **15. 演示素材。** 用已有 motion export 生成 3 段短视频或 GIF（日照累积、风迹线、疏散），放到首页和落地页，标明为示意动画。
- [x] **16. 性能和桌面布局。**
  - 测首页和工作区的首次加载时间，以及大模型下的帧率，修掉最慢的 2–3 处。
  - 覆盖笔记本宽度 1366 和 1440 的布局回归。

## 第 4 周：付款与上线准备（不开启）
- [x] **17. 付款流程准备。**
  - Pricing 和 Account 的订阅按钮与“管理订阅”入口做完，但放在 `CARD_CHECKOUT` 开关之后；
  - 用 `tests/stripe-billing.cjs` 和假 Supabase 走通；
  - e-transfer 说明更清楚。
- [x] **18. 法律文本草稿（不发布）。** Terms 和 Privacy 补上 Stripe、浏览器本地存储、邮件服务、适用法律和退款，写在 `docs/legal-drafts-2027-01.md`。
- [x] **19. 托管迁移准备。**
  - Cloudflare Pages 所需的 `_headers`、`_redirects` 和构建说明（放 `docs/`，不影响 GitHub Pages）；
  - 中文的切换和回退步骤；
  - 不切换。
- [x] **20. 统计准备。** 选一个隐私友好的方案（例如 Cloudflare Web Analytics），代码里预留关闭状态的开关；Privacy 草稿里写明。
- [x] **21. 上线前全面走查。** 6 个真实任务在桌面端端到端走一遍：入口可发现、输入可用、处理可完成、结果可理解、成果可导出。修 P0 和 P1。
- [x] **22. 总报告（中文）。** 写在 `docs/launch-month-report.md`，包括：
  - 已实现、已测试、已合并、已上线各是什么；
  - 线上核对证据；
  - 推广素材清单（截图、视频、落地页链接、英文一页介绍）；
  - 回来后待办。

做完全部项且还有时间时：修日志里记下的遗留问题，或者补更多研究落地页（radiation 以外的常用研究）。不开新方向。

## 回来后需要 owner 做的
- Stripe：建账号和价格，提供密钥（经 `request_credential`），用测试卡走通，再切换到 live。
- Resend SMTP 和 `hello@` 邮箱。
- 确认法律文本草稿。
- 决定是否切换 Cloudflare Pages。
- 配置统计账号。
- 提供 LEED v4.1/v5 原文。
- 提供 About 页的真实创始人信息、评价或客户。

## 延后（不在本月）
新的模拟种类、手机端专项、服务端计算队列、HB-Radiance/Energy/CFD 接入、LEED v5、托管分享链接。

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

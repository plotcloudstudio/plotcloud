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

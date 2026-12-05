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

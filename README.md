<p align="right"><strong>中文</strong> · <a href="README_EN.md">English</a></p>

# AI Signal · 信号

**计划每天北京时间 10:00 发出，一封几分钟读完的 AI 简报。**

> AI 的消息每天成百上千。难的不是看到，是分清哪些可信、哪些值得看；GitHub 上的好项目，我也想第一时间知道它能解决什么问题。所以我让它每天替我读一遍。
> —— 秦徐俊

🌐 **[qinxujunai.github.io/ai-signal](https://qinxujunai.github.io/ai-signal/)** · [今天这期](https://qinxujunai.github.io/ai-signal/latest/) · [往期](https://qinxujunai.github.io/ai-signal/archive/) · [RSS](https://qinxujunai.github.io/ai-signal/feed.xml) · [更新日志](CHANGELOG.md)

## 每天读什么
X 上的 AI builder、Hacker News、Techmeme、Reddit（经 [AINews](https://www.latent.space/s/ainews) 汇总）、Hugging Face 论文热榜和热门模型、GitHub 趋势、Product Hunt、OpenAI / Anthropic / Google DeepMind / Qwen 等官方博客、量子位和 36氪。抓取与筛选数量因信源和当天内容变化，以每期实际标注为准。

## 一期里有什么
| 栏目 | 内容 |
|---|---|
| 报头 | 期号、今天最重要的一件事、主编一句话说清今天的走向 |
| 30 秒读完 | 三条带出处的事实，按顺序对应头条和前两条要闻 |
| 头条 | 发生了什么 + 为什么重要 |
| 要闻 | 2–4 条；每条下面一行：分类、信号强度（●●○）、来源、讨论 |
| 社区在聊 | 有新信息的 Reddit 帖子 |
| 观点 | X 上值得听的判断，写明身份 |
| 新模型 / 新产品 | Hugging Face 热门的新权重，Product Hunt 的新 AI 产品 |
| 论文 / 开源 | 论文热榜、GitHub 今日趋势里的 AI 项目 |
| 快讯 | 一行一条 |

**信号强度**：几个独立来源报道了同一件事，或这一条在社区里有多热（HN 300 分、Reddit 热度 1000 以上等），最多三个点。

## 为什么可信
- **程序还原链接、分数和星标。** 每条素材有编号（H3、R1、M2…），模型只能引用编号；链接、分数、star 数由代码从原始数据回填。检查中文、编号、重复链接和关键数字。数值匹配不能保证语义正确。
- **不重复。** 发过的链接记在 `data/seen.json`，保留 60 天。
- **发布前检查。** 模型不可用或稿件未过检查时保留素材，停止发送和发布，保留上次完整的简报。某个信源挂了，页脚写「今天没取到：…」。调度、发送或发布本身仍可能失败，不保证每日一定发出。

额外跟踪 Qwen3-ASR、sherpa-onnx、whisper.cpp、Codex、Claude Code 和 yt-dlp 的正式发布。先合并重复报道，再按证据和读者能采取的行动选稿。可选栏目没有配额。

## 修订与恢复

- 余额不足或认证异常先检查平台，网络中断且扣款状态不明时停止，临时服务错误或内容未过检查最多再试一次。
- 从运行附件取脱敏的 `feed.json`，保留原始生成日期。按 `--dump-prompt` 的编号整理内容，在隔离副本执行 `node remix-digest.js --file feed.json --content editor.json --repair YYYY-MM-DD --web-dir ../docs --seen ../data/seen.json`。核对归档、最新页和订阅源再一起合并。历史修订不回退最新页。
- 工作流的 correction 模式只给原收件人发送一封已上线的修订版，for_day 填最近七天内的修订日期。投递前保留日期标记，若 SMTP 结果不明，先查已收邮件再处理。模型被拒时暂停当天自动编辑，可在排障后用 now 手动补齐未发布的一期。

## 怎么做到准点
GitHub 的定时任务在高峰期会晚好几个小时（2026-10-22 定在 09:41 的任务 14:32 才开始），还常被丢掉（每天 22 次只启动 3–5 次，2026-11-03 上午一次都没启动）。所以：
- **前一天定闹钟**：每天的定时任务在北京时间 09:35 到 11:29 之间结束时检查明天的任务，缺少时才补上。即使当天没有通过验稿，也会保留次日安排。它的第一个任务停在环境 `daily-wake` 里，等待计时器 22 小时 10 分，约 08:10 醒来；等待时不占运行机器。
- **定时任务作后备**：北京时间 04:07 到 09:47 每 20 分钟排一次；闹钟和定时任务谁先启动谁认领当天。
- 认领的任务等到 09:35 收集素材、编辑，再等到 **10:00:00** 发送；后面启动的任务看到当天已发就退出；10:00 之后才启动的任务立刻补发。
- 要停掉闹钟，在 Actions 里取消正在等待的「relay for 日期」那次运行。

## 怎么工作
```
prepare-digest.js   收集素材（36 小时内，去掉已发过的）            sources.js 里是各信源的解析
remix-digest.js     编号 → DeepSeek 编辑（JSON）→ 回填链接与数字 → render.js 排版
publish.js          网站：主页（site.js）、latest/、archive/、feed.xml、latest.json，GitHub Pages 从 docs/ 发布
rebuild-home.js     不出新一期，按 latest.json 重建主页（改了主页设计时用）
deliver.js          QQ SMTP 发送，主题是当天的标题
clock.js            北京时间：等到 09:35、等到 10:00
```

## 配置
仓库 Settings → Secrets and variables → Actions：

| Secret | 说明 |
|---|---|
| `DEEPSEEK_API_KEY` | DeepSeek API key |
| `QQ_EMAIL` | 发件 QQ 邮箱 |
| `QQ_SMTP_AUTH` | QQ 邮箱 SMTP 授权码 |
| `AI_SIGNAL_CONFIG` | `config.example.json` 的内容：收件邮箱，选稿规则见编辑脚本 |

邮箱只放在 Secret 里，代码和运行日志都不打印邮箱地址。

本地运行：
```bash
cd scripts && npm ci && npm test
node prepare-digest.js --out /tmp/feed.json --seen ../data/seen.json
node remix-digest.js --file /tmp/feed.json --dump-prompt          # 模型看到的编号素材
node remix-digest.js --file /tmp/feed.json --out /tmp/email.html --web-dir /tmp/web
node deliver.js --file /tmp/email.html --dry-run
```
本地加 `--preview` 离线预览排版，不会更新网站、投递或写入去重记录。

## 成本
模型是 `deepseek-flash`（`deepseek-chat` 已于 2026-07-24 退役）。按实际用量计费，详见[官方定价](https://api-docs.deepseek.com/quick_start/pricing)。GitHub Actions 对公开仓库免费。

## 致谢
[follow-builders](https://github.com/zarazhangrui/follow-builders) · [AINews / Latent Space](https://www.latent.space/s/ainews) · [Techmeme](https://www.techmeme.com/) · [Hacker News Algolia API](https://hn.algolia.com/api) · [Hugging Face](https://huggingface.co/papers) · [DeepSeek](https://platform.deepseek.com/)

[MIT](LICENSE)

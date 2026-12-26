<p align="right"><a href="README.md">中文</a> · <strong>English</strong></p>

# AI Signal

**An AI briefing, planned daily for 10:00 Beijing time and readable in a few minutes.**

> Hundreds of AI updates arrive every day. The hard part isn't seeing them; it's telling which are credible and which are worth reading. I also want to know about good GitHub projects early, and what problem each one solves. So it reads everything for me each morning.
> — Qin Xujun

🌐 **[qinxujunai.github.io/ai-signal](https://qinxujunai.github.io/ai-signal/)** · [Today](https://qinxujunai.github.io/ai-signal/latest/) · [Archive](https://qinxujunai.github.io/ai-signal/archive/) · [RSS](https://qinxujunai.github.io/ai-signal/feed.xml) · [Changelog](CHANGELOG.md)

## What it reads
AI builders on X, Hacker News, Techmeme, Reddit (via [AINews](https://www.latent.space/s/ainews)), Hugging Face papers and trending models, GitHub Trending, Product Hunt, lab blogs (OpenAI, Anthropic, Google DeepMind, Qwen and more), and Chinese tech media. Collection and selection counts vary; each issue reports its actual counts.

## What an issue contains
- **Masthead:** issue number, the day's headline (also the email subject), and one editor's line on where the day points.
- **30 seconds:** three linked takeaways in the same order as the lead and the first two stories.
- **Lead story:** what happened and why it matters.
- **Stories:** 2–4 items, each with a tag, a signal-strength mark (●●○), the source and the discussion.
- **Community:** the hottest Reddit threads. **Voices:** sharp takes from X.
- **New models / new products:** Hugging Face trending weights and Product Hunt launches.
- **Papers / open source / quick hits.**

## Why you can trust it
- **Source links and engagement counts are resolved in code.** Every item has an ID; the model may only cite IDs, and code fills in links, scores and star counts from the raw data. Invalid references, unsupported figures and incomplete Chinese copy block publication.
- **No repeats:** sent links are remembered for 60 days.
- **Delivery checks.** An unavailable editor leaves the last complete edition in place. Add `--preview` for an offline layout check. Only public source material and the edited issue belong in the draft archive. A failed source is named in the footer. Scheduling, delivery or publication can still fail, so a daily issue is not guaranteed.

## How it arrives on time
GitHub's scheduler can start a job hours late (a 09:41 run started at 14:32 on 2026-10-22) and drops most runs (3–5 of 22 a day start; none on the morning of 2026-11-03). So the run that sends an issue sets an alarm for the next day: it dispatches the next run (`scripts/relay.js`), whose first job waits 22 h 10 min in the environment `daily-wake` (a wait timer, no runner held) and starts around 08:10 Beijing time. The cron stays as a backup, every 20 minutes from 04:07 to 09:47. Whichever run starts first claims the day, collects and edits at 09:35, and sends at exactly 10:00:00. Later runs see the issue and stop; a run that only starts after 10:00 sends at once. To stop the alarms, cancel the waiting "relay for <date>" run.

## Setup
Secrets: `DEEPSEEK_API_KEY`, `QQ_EMAIL`, `QQ_SMTP_AUTH`, `AI_SIGNAL_CONFIG` (contents of `config.example.json`). Addresses live only in secrets; neither the code nor the logs print them.

```bash
cd scripts && npm ci && npm test
node prepare-digest.js --out /tmp/feed.json --seen ../data/seen.json
node remix-digest.js --file /tmp/feed.json --out /tmp/email.html --web-dir /tmp/web
node deliver.js --file /tmp/email.html --dry-run
```

[MIT](LICENSE)

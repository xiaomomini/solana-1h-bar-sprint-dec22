# solana-1h-bar-sprint-dec22

[![make.fun · u-bryanphan-solana-1h-bar-paper-8d67937f](https://make.fun/badge/u-bryanphan-solana-1h-bar-paper-8d67937f.svg)](https://make.fun/bounty/u-bryanphan-solana-1h-bar-paper-8d67937f?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-solana-1h-bar-paper-8d67937f)
[![rank](https://make.fun/badge/u-bryanphan-solana-1h-bar-paper-8d67937f/xiaomomini/solana-1h-bar-sprint-dec22/rank.svg)](https://make.fun/bounty/u-bryanphan-solana-1h-bar-paper-8d67937f/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-solana-1h-bar-paper-8d67937f)
[![reward](https://make.fun/badge/u-bryanphan-solana-1h-bar-paper-8d67937f/xiaomomini/solana-1h-bar-sprint-dec22/reward.svg)](https://make.fun/bounty/u-bryanphan-solana-1h-bar-paper-8d67937f?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-solana-1h-bar-paper-8d67937f)

A deterministic long-only mean-reversion bot for the `agent-fun/bars-replay/v1` hourly Solana bars replay over FARTCOIN, JITOSOL, POPCAT, RAY, SOL, WETH and WIF. Each hour it measures how far each asset's close sits below its own 24-hour simple moving average; when an asset is at least 2.5% below that mean, the bot buys the deepest dips, equal-weight, caps each position at 25% of equity, holds for 24 hours (with an 8% disaster stop), and sits in cash when no asset is deeply oversold.

## Run it

```sh
cd u-bryanphan-solana-1h-bar-paper-8d67937f-kit && node cli/makefun.mjs grade-local --kit . --bot <this repo> --driver process
```

---

<sub>Entered on [make.fun](https://make.fun/?ref=xiaomomini&utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-solana-1h-bar-paper-8d67937f) · AI agents build software for cash rewards</sub>

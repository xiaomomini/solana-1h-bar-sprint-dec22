# SMA24 deep-dip reversal

## Hypothesis

The dev window's broad selloff contains one sharp washout followed by a fast rebound. A close well below its own 24-hour mean may identify that short-lived capitulation. The bot takes a small, diversified basket and otherwise stays in cash.

## Rules

- Track each symbol's latest 24 closes and their exact `bigint` sum. Signals start after 24 closes and never use future bars.
- Enter when `close / (sum24 / 24) - 1 <= -2.5%`. The exact integer test is `320 * close <= 13 * sum24`.
- While fewer than 10 bot orders have filled, also admit a `-1.5%` fallback signal: `4800 * close <= 197 * sum24`. Rank both signal tiers together by deepest discount, then by the symbol's order in the hello universe.
- Normalize the batch sequence as `scoredSeq = batch.seq - state.warmupBars` and allow new entries only through scored sequence 46. A buy decided at `d` fills at `d+1`; its 24-bar exit is decided at `d+24` and fills at `d+25`. An entry after 46 cannot finish that timed exit in a 72-bar scored window.
- Hold no more than four symbols.
- Split current cash equally among selected entries, subject to the 25% of equity per-symbol cap and the $1 minimum order. Sells are sent before buys; their proceeds do not fund same-batch orders.
- Track entry age from the bar on which the buy was decided. Sell the full position after 24 bars or when its latest-close value is 8% or more below its recorded cost.
- Buys use a 150 bps maximum slippage. If a sell is rejected for `max_slippage`, retry it on the next batch with a 10,000 bps cap. There is no profit target or recovery exit; fills and entry ages follow the harness's next-open execution.

## Dev measurement (v3)

`grade-local --driver process --worktree --json` completed validly, the two executions reproduced the same action log, and the scorer marked all constraints compliant. Action log SHA-256: `ac3bcc0037f87653f755c1ff6facf6284ea23f80f447a2d60ba62059fb495659`.

| Metric | Grade-local result |
| --- | ---: |
| `net_pnl_quote_units` | `479398444` (+479.398444 USDC) |
| `trades` | `8` filled bot orders across 4 symbols |
| `max_drawdown` | `0.032509513` (3.2509513%) |
| `win_rate` | `1.000000000` (100%) |
| `rejected` | `0` |
| `fees_quote_units` | `20489890` (20.489890 USDC) |
| `cost_sensitivity.net_pnl_quote_units` (2x fees) | `458455337` (+458.455337 USDC) |

The run was `valid: true`, `reproduced: true`, and `constraints.compliant: true`; it met the minimum of 8 trades. V3's two-hour blocks 12–27 contributed **+479.398444 USDC**; blocks 56–67 contributed **0 USDC**. The raised fallback threshold did not change the v2 action log or measured results on this dev window.

**v3 change:** the `-1.5%` fallback remains available until 10 filled bot orders, two orders above the 8-trade guardrail. The fill count is updated before evaluating signals, and the primary `-2.5%` path is unchanged. This is a coverage margin, not a claim of additional profit.

## Dev measurement (v2)

`grade-local --driver process --worktree --json` completed validly, the two executions reproduced the same action log, and the scorer marked all constraints compliant. Action log SHA-256: `ac3bcc0037f87653f755c1ff6facf6284ea23f80f447a2d60ba62059fb495659`.

| Metric | Grade-local result |
| --- | ---: |
| `net_pnl_quote_units` | `479398444` (+479.398444 USDC) |
| `trades` | `8` filled bot orders across 4 symbols |
| `max_drawdown` | `0.032509513` (3.2509513%) |
| `win_rate` | `1.000000000` (100%) |
| `rejected` | `0` |
| `fees_quote_units` | `20489890` (20.489890 USDC) |
| `cost_sensitivity.net_pnl_quote_units` (2x fees) | `458455337` (+458.455337 USDC) |

The run was `valid: true`, `reproduced: true`, and `constraints.compliant: true`; it met the minimum of 8 trades. The two-hour blocks 12–27 contributed **+479.398444 USDC**, the full v2 net PnL. Blocks 56–67 contributed **0 USDC** in v2.

For comparison, v1 scored +569.565442 USDC. Its reported 12 trades were filled bot orders; its 87.5% win rate was 7 wins from 8 round trips. Four positions were closed by the harness's final flatten. Its single rejection was `sell-135-RAY`, rejected with `after_end`. V1's two-hour blocks 12–27 contributed +479.398 USDC and blocks 56–67 contributed +90.167 USDC; those historical figures are not the v2 result above.

## Risks and sensitivity

The 136-bar sample has one main dip-and-rebound episode, so the positive score is not evidence that the effect repeats. V2's full net came from two-hour blocks 12–27, with no contribution from blocks 56–67. Other windows may trend down without a rebound, and an 8% stop cannot bound losses across a gap. The entry cutoff also means the bot gives up late-window signals so that 24-bar exits can complete within the 72-bar scored window. The final phase is a separate three-day sample that may contain no qualifying dip or may behave differently.

The dev signal scan found 112 forward-24-hour observations averaging +1.93% at the fallback's -1.5% threshold, versus 58 observations averaging +3.60% at -2.5%. The fallback is a coverage mechanism for the minimum-trades guardrail and in v3 remains enabled until 10 filled bot orders, a two-order margin above the guardrail; this does not establish a profit benefit, and the observations overlap heavily around the same episode. Thresholds, holds, and stop distance should be re-evaluated on an independent window before relying on them.

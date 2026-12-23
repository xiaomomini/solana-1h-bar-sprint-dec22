# SMA24 deep-dip reversal

## Hypothesis

The dev window's broad selloff contains one sharp washout followed by a fast rebound. A close well below its own 24-hour mean may identify that short-lived capitulation. The bot takes a small, diversified basket and otherwise stays in cash.

## Rules

- Track each symbol's latest 24 closes and their exact `bigint` sum. Signals start after 24 closes and never use future bars.
- Enter when `close / (sum24 / 24) - 1 <= -2.5%`. The exact integer test is `320 * close <= 13 * sum24`.
- Rank entries by deepest discount, then by the symbol's order in the hello universe. Hold no more than four symbols.
- Split current cash equally among selected entries, subject to the 25% of equity per-symbol cap and the $1 minimum order. Sells are sent before buys; their proceeds do not fund same-batch orders.
- Track entry age from the bar on which the buy was decided. Sell the full position after 24 bars or when its latest-close value is 8% or more below its recorded cost.
- Orders use a 150 bps maximum slippage. There is no profit target or recovery exit; fills and entry ages follow the harness's next-open execution.

## Dev measurement

`grade-local --driver process --worktree --json` completed validly, and the two executions reproduced the same action log (`d2cc0ff92a7ccd486b50277cb0a72501d63705ed819aa7d7e91c1b9569b36f58`).

- Net PnL: **+569.565442 USDC** (`569565442` quote units); return **+5.6956544%**.
- Trades: **12** across four symbols; win rate **87.5%**; one rejected order.
- Maximum drawdown: **3.2509513%**. The scorer marked all constraints compliant.
- Fees: **41.485684 USDC**. At 2x fees, net PnL remained **+527.461864 USDC**.
- The published dev buy-and-hold result was **-869.338396 USDC**, so this run beat it by **1,438.903838 USDC**.

## Risks and sensitivity

The 136-bar sample has one main dip-and-rebound episode, so the positive score is not evidence that the effect repeats. Other windows may trend down without a rebound, and an 8% stop cannot bound losses across a gap; slippage rejections can also delay exits. The final phase is a separate three-day sample that may contain no qualifying dip or may behave differently.

The feature scan favored deep discounts: on dev, discounts of at least 2.5%, 3.0%, and 3.5% had 58, 46, and 41 forward-24-hour observations, with mean returns of +3.60%, +4.15%, and +4.43%. Those observations overlap heavily around the same episode. In a preliminary Python engine mirror, 12-, 24-, and 36-hour holds returned about +294, +603, and +536 USDC respectively; these are exploratory sensitivity figures, not the scored TypeScript result above. Thresholds, holds, and stop distance should be re-evaluated on an independent window before relying on them.

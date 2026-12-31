# What the record says

Made 2026-12-31 17:37 UTC by `node cabbge-bot.mjs --outcomes-report data`. A record is the past, not the future.

```
Recorded 2026-11-30 12:40 UTC to 2026-12-31 17:36 UTC: 8,814 snapshots, 41,287 outcomes seen, 41,020 settled.
Scored: 4,337 settled outcomes in 2,221 events (outcomes on the same price at the same time, or in one question, count as one event: they rise and fall together).
15 minutes before the end, 3,617 outcomes in 2,037 events: the market's Brier score 0.078 (0 is perfect; always saying the average scores 0.250); the yardstick's 0.085 against the market's 0.078 on the same 3,613 outcomes: the market was closer by 0.007 (90% range 0.005 to 0.009).
1 hour before the end, 1,441 outcomes in 564 events: the market's Brier score 0.052 (0 is perfect; always saying the average scores 0.249); the yardstick's 0.056 against the market's 0.052 on the same 1,438 outcomes: the market was closer by 0.004 (90% range 0.002 to 0.006).
6 hours before the end, 1,123 outcomes in 526 events: the market's Brier score 0.098 (0 is perfect; always saying the average scores 0.250); the yardstick's 0.104 against the market's 0.098 on the same 1,120 outcomes: the market was closer by 0.006 (90% range 0.004 to 0.009).
24 hours before the end, 247 outcomes in 73 events: the market's Brier score 0.087 (0 is perfect; always saying the average scores 0.249); the yardstick's 0.086 against the market's 0.088 on the same 244 outcomes: the yardstick was closer by 0.002 (90% range -0.001 to 0.005), so neither is clearly better.
1 hour before the end, when the market said:
  0% to 10%, it happened 1% of the time (514 outcomes, 3% said on average)
  10% to 20%, it happened 16% of the time (58 outcomes, 15% said on average)
  20% to 30%, it happened 19% of the time (43 outcomes, 25% said on average)
  30% to 40%, it happened 32% of the time (47 outcomes, 35% said on average)
  40% to 50%, it happened 58% of the time (31 outcomes, 46% said on average)
  50% to 60%, it happened 68% of the time (40 outcomes, 54% said on average)
  60% to 70%, it happened 58% of the time (33 outcomes, 66% said on average)
  70% to 80%, it happened 87% of the time (39 outcomes, 75% said on average)
  80% to 90%, it happened 85% of the time (52 outcomes, 85% said on average)
  90% to 100%, it happened 99% of the time (584 outcomes, 97% said on average)
Buying whichever side the yardstick called at least 5 points cheaper than its best offer, $10 a time, held to the end, after Cabbge's fee and Hyperliquid's settlement fee:
  15 minutes before the end: 534 trades, 217 paid, -$544.79 on $5340.00 (-10.2%; 90% range -20.9% to +0.1%). 388 more signals had too little at the best offer.
  1 hour before the end: 107 trades, 40 paid, -$57.92 on $1070.00 (-5.4%; 90% range -44.1% to +45.1%). 116 more signals had too little at the best offer.
  6 hours before the end: 155 trades, 83 paid, -$359.07 on $1550.00 (-23.2%; 90% range -34.6% to -10.5%). 41 more signals had too little at the best offer.
  24 hours before the end: 6 trades, 3 paid, -$1.10 on $60.00 (-1.8%; 90% range -76.0% to +106.8%). 10 more signals had too little at the best offer.
4 moments were tried: the best of them looks better than it is. The yardstick is a driftless walk at the last week's volatility; it knows nothing of news, funding or the settling window. A gap is a question, not a trade.
Cabbge's reading of the rules gave Hyperliquid's own result on all 217 outcomes where Hyperliquid said the settling price.
3,216 settled ranges not scored: a range pays in proportion, not all or nothing.

The whole report, with every trade of the gap rule: data/report.json
```

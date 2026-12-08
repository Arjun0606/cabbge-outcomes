# What the record says

Made 2026-12-08 04:22 UTC by `node cabbge-bot.mjs --outcomes-report data`. A record is the past, not the future.

```
Recorded 2026-11-30 12:40 UTC to 2026-12-08 04:21 UTC: 2,123 snapshots, 9,641 outcomes seen, 9,471 settled.
Scored: 563 settled outcomes in 441 events (outcomes on the same price at the same time, or in one question, count as one event: they rise and fall together).
15 minutes before the end, 480 outcomes in 392 events: the market's Brier score 0.100 (0 is perfect; always saying the average scores 0.248); the yardstick's 0.103 against the market's 0.101 on the same 479 outcomes: the market was closer by 0.003 (90% range -0.002 to 0.007), so neither is clearly better.
1 hour before the end, 197 outcomes in 116 events: the market's Brier score 0.050 (0 is perfect; always saying the average scores 0.248); the yardstick's 0.052 against the market's 0.050 on the same 197 outcomes: the market was closer by 0.002 (90% range -0.001 to 0.005), so neither is clearly better.
6 hours before the end, 178 outcomes in 117 events: the market's Brier score 0.089 (0 is perfect; always saying the average scores 0.249); the yardstick's 0.089 against the market's 0.089 on the same 178 outcomes: the market was closer by 0.000 (90% range -0.005 to 0.006), so neither is clearly better.
24 hours before the end, 52 outcomes in 17 events: the market's Brier score 0.110 (0 is perfect; always saying the average scores 0.250); the yardstick's 0.106 against the market's 0.110 on the same 52 outcomes: the yardstick was closer by 0.003, over too few events to judge.
1 hour before the end, when the market said:
  0% to 10%, it happened 0% of the time (80 outcomes, 2% said on average)
  10% to 20%, it happened 25% of the time (8 outcomes, 15% said on average)
  20% to 30%, it happened 43% of the time (7 outcomes, 26% said on average)
  30% to 40%, it happened 0% of the time (7 outcomes, 35% said on average)
  40% to 50%, it happened 33% of the time (6 outcomes, 48% said on average)
  50% to 60%, it happened 63% of the time (8 outcomes, 51% said on average)
  90% to 100%, it happened 100% of the time (73 outcomes, 98% said on average)
Buying whichever side the yardstick called at least 5 points cheaper than its best offer, $10 a time, held to the end, after Cabbge's fee and Hyperliquid's settlement fee:
  15 minutes before the end: 96 trades, 46 paid, $44.63 on $960.00 (+4.6%; 90% range -18.5% to +31.5%). 52 more signals had too little at the best offer.
  1 hour before the end: 8 trades, 3 paid, -$43.42 on $80.00 (-54.3%; 90% range -86.9% to -18.3%). 10 more signals had too little at the best offer.
  6 hours before the end: 34 trades, 20 paid, -$25.18 on $340.00 (-7.4%; 90% range -37.0% to +23.6%). 2 more signals had too little at the best offer.
4 moments were tried: the best of them looks better than it is. The yardstick is a driftless walk at the last week's volatility; it knows nothing of news, funding or the settling window. A gap is a question, not a trade.
Cabbge's reading of the rules gave Hyperliquid's own result on all 49 outcomes where Hyperliquid said the settling price.
535 settled ranges not scored: a range pays in proportion, not all or nothing.

The whole report, with every trade of the gap rule: data/report.json
```

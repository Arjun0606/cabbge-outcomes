# What the record says

Made 2026-12-24 21:03 UTC by `node cabbge-bot.mjs --outcomes-report data`. A record is the past, not the future.

```
Recorded 2026-11-30 12:40 UTC to 2026-12-24 21:01 UTC: 6,864 snapshots, 31,807 outcomes seen, 31,546 settled.
Scored: 2,943 settled outcomes in 1,715 events (outcomes on the same price at the same time, or in one question, count as one event: they rise and fall together).
15 minutes before the end, 2,457 outcomes in 1,569 events: the market's Brier score 0.083 (0 is perfect; always saying the average scores 0.250); the yardstick's 0.089 against the market's 0.083 on the same 2,453 outcomes: the market was closer by 0.006 (90% range 0.004 to 0.008).
1 hour before the end, 943 outcomes in 423 events: the market's Brier score 0.054 (0 is perfect; always saying the average scores 0.250); the yardstick's 0.061 against the market's 0.055 on the same 940 outcomes: the market was closer by 0.006 (90% range 0.004 to 0.009).
6 hours before the end, 712 outcomes in 404 events: the market's Brier score 0.103 (0 is perfect; always saying the average scores 0.250); the yardstick's 0.109 against the market's 0.103 on the same 709 outcomes: the market was closer by 0.006 (90% range 0.003 to 0.009).
24 hours before the end, 182 outcomes in 54 events: the market's Brier score 0.089 (0 is perfect; always saying the average scores 0.250); the yardstick's 0.089 against the market's 0.090 on the same 179 outcomes: the yardstick was closer by 0.002 (90% range -0.002 to 0.006), so neither is clearly better.
1 hour before the end, when the market said:
  0% to 10%, it happened 1% of the time (337 outcomes, 3% said on average)
  10% to 20%, it happened 16% of the time (43 outcomes, 15% said on average)
  20% to 30%, it happened 17% of the time (36 outcomes, 25% said on average)
  30% to 40%, it happened 28% of the time (29 outcomes, 35% said on average)
  40% to 50%, it happened 62% of the time (21 outcomes, 46% said on average)
  50% to 60%, it happened 67% of the time (30 outcomes, 54% said on average)
  60% to 70%, it happened 54% of the time (26 outcomes, 66% said on average)
  70% to 80%, it happened 90% of the time (30 outcomes, 76% said on average)
  80% to 90%, it happened 82% of the time (33 outcomes, 85% said on average)
  90% to 100%, it happened 99% of the time (358 outcomes, 97% said on average)
Buying whichever side the yardstick called at least 5 points cheaper than its best offer, $10 a time, held to the end, after Cabbge's fee and Hyperliquid's settlement fee:
  15 minutes before the end: 413 trades, 175 paid, -$215.99 on $4130.00 (-5.2%; 90% range -16.2% to +7.7%). 261 more signals had too little at the best offer.
  1 hour before the end: 71 trades, 25 paid, -$252.17 on $710.00 (-35.5%; 90% range -57.2% to -14.4%). 87 more signals had too little at the best offer.
  6 hours before the end: 106 trades, 58 paid, -$249.97 on $1060.00 (-23.6%; 90% range -36.6% to -8.7%). 26 more signals had too little at the best offer.
  24 hours before the end: 4 trades, 3 paid, $18.90 on $40.00 (+47.2%; 90% range -34.4% to +128.9%). 5 more signals had too little at the best offer.
4 moments were tried: the best of them looks better than it is. The yardstick is a driftless walk at the last week's volatility; it knows nothing of news, funding or the settling window. A gap is a question, not a trade.
Cabbge's reading of the rules gave Hyperliquid's own result on all 168 outcomes where Hyperliquid said the settling price.
2,165 settled ranges not scored: a range pays in proportion, not all or nothing.

The whole report, with every trade of the gap rule: data/report.json
```

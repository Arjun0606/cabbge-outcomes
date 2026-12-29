# What the record says

Made 2026-12-29 09:42 UTC by `node cabbge-bot.mjs --outcomes-report data`. A record is the past, not the future.

```
Recorded 2026-11-30 12:40 UTC to 2026-12-29 09:41 UTC: 8,144 snapshots, 37,963 outcomes seen, 37,718 settled.
Scored: 3,859 settled outcomes in 2,044 events (outcomes on the same price at the same time, or in one question, count as one event: they rise and fall together).
15 minutes before the end, 3,226 outcomes in 1,874 events: the market's Brier score 0.078 (0 is perfect; always saying the average scores 0.250); the yardstick's 0.086 against the market's 0.078 on the same 3,222 outcomes: the market was closer by 0.007 (90% range 0.005 to 0.009).
1 hour before the end, 1,284 outcomes in 522 events: the market's Brier score 0.053 (0 is perfect; always saying the average scores 0.249); the yardstick's 0.057 against the market's 0.053 on the same 1,281 outcomes: the market was closer by 0.004 (90% range 0.002 to 0.007).
6 hours before the end, 982 outcomes in 488 events: the market's Brier score 0.091 (0 is perfect; always saying the average scores 0.249); the yardstick's 0.097 against the market's 0.091 on the same 979 outcomes: the market was closer by 0.006 (90% range 0.004 to 0.009).
24 hours before the end, 241 outcomes in 71 events: the market's Brier score 0.088 (0 is perfect; always saying the average scores 0.249); the yardstick's 0.087 against the market's 0.089 on the same 238 outcomes: the yardstick was closer by 0.002 (90% range -0.001 to 0.006), so neither is clearly better.
1 hour before the end, when the market said:
  0% to 10%, it happened 1% of the time (453 outcomes, 3% said on average)
  10% to 20%, it happened 16% of the time (51 outcomes, 15% said on average)
  20% to 30%, it happened 19% of the time (42 outcomes, 25% said on average)
  30% to 40%, it happened 32% of the time (41 outcomes, 35% said on average)
  40% to 50%, it happened 65% of the time (26 outcomes, 46% said on average)
  50% to 60%, it happened 64% of the time (36 outcomes, 54% said on average)
  60% to 70%, it happened 59% of the time (29 outcomes, 66% said on average)
  70% to 80%, it happened 86% of the time (37 outcomes, 75% said on average)
  80% to 90%, it happened 85% of the time (46 outcomes, 85% said on average)
  90% to 100%, it happened 99% of the time (523 outcomes, 97% said on average)
Buying whichever side the yardstick called at least 5 points cheaper than its best offer, $10 a time, held to the end, after Cabbge's fee and Hyperliquid's settlement fee:
  15 minutes before the end: 493 trades, 193 paid, -$524.92 on $4930.00 (-10.6%; 90% range -21.7% to +0.6%). 378 more signals had too little at the best offer.
  1 hour before the end: 98 trades, 32 paid, -$58.57 on $980.00 (-6.0%; 90% range -46.6% to +44.8%). 116 more signals had too little at the best offer.
  6 hours before the end: 134 trades, 67 paid, -$345.18 on $1340.00 (-25.8%; 90% range -37.8% to -11.0%). 41 more signals had too little at the best offer.
  24 hours before the end: 6 trades, 3 paid, -$1.10 on $60.00 (-1.8%; 90% range -76.0% to +106.8%). 10 more signals had too little at the best offer.
4 moments were tried: the best of them looks better than it is. The yardstick is a driftless walk at the last week's volatility; it knows nothing of news, funding or the settling window. A gap is a question, not a trade.
Cabbge's reading of the rules gave Hyperliquid's own result on all 203 outcomes where Hyperliquid said the settling price.
2,782 settled ranges not scored: a range pays in proportion, not all or nothing.

The whole report, with every trade of the gap rule: data/report.json
```

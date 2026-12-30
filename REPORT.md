# What the record says

Made 2026-12-30 14:07 UTC by `node cabbge-bot.mjs --outcomes-report data`. A record is the past, not the future.

```
Recorded 2026-11-30 12:40 UTC to 2026-12-30 14:06 UTC: 8,484 snapshots, 39,640 outcomes seen, 39,380 settled.
Scored: 4,108 settled outcomes in 2,143 events (outcomes on the same price at the same time, or in one question, count as one event: they rise and fall together).
15 minutes before the end, 3,431 outcomes in 1,965 events: the market's Brier score 0.078 (0 is perfect; always saying the average scores 0.250); the yardstick's 0.086 against the market's 0.078 on the same 3,427 outcomes: the market was closer by 0.007 (90% range 0.005 to 0.009).
1 hour before the end, 1,357 outcomes in 543 events: the market's Brier score 0.053 (0 is perfect; always saying the average scores 0.249); the yardstick's 0.057 against the market's 0.053 on the same 1,354 outcomes: the market was closer by 0.004 (90% range 0.002 to 0.006).
6 hours before the end, 1,046 outcomes in 508 events: the market's Brier score 0.096 (0 is perfect; always saying the average scores 0.250); the yardstick's 0.102 against the market's 0.096 on the same 1,043 outcomes: the market was closer by 0.006 (90% range 0.004 to 0.009).
24 hours before the end, 241 outcomes in 71 events: the market's Brier score 0.088 (0 is perfect; always saying the average scores 0.249); the yardstick's 0.087 against the market's 0.089 on the same 238 outcomes: the yardstick was closer by 0.002 (90% range -0.001 to 0.006), so neither is clearly better.
1 hour before the end, when the market said:
  0% to 10%, it happened 1% of the time (485 outcomes, 3% said on average)
  10% to 20%, it happened 15% of the time (54 outcomes, 15% said on average)
  20% to 30%, it happened 19% of the time (43 outcomes, 25% said on average)
  30% to 40%, it happened 32% of the time (44 outcomes, 35% said on average)
  40% to 50%, it happened 59% of the time (29 outcomes, 46% said on average)
  50% to 60%, it happened 65% of the time (37 outcomes, 54% said on average)
  60% to 70%, it happened 59% of the time (32 outcomes, 66% said on average)
  70% to 80%, it happened 87% of the time (38 outcomes, 75% said on average)
  80% to 90%, it happened 84% of the time (49 outcomes, 85% said on average)
  90% to 100%, it happened 99% of the time (546 outcomes, 97% said on average)
Buying whichever side the yardstick called at least 5 points cheaper than its best offer, $10 a time, held to the end, after Cabbge's fee and Hyperliquid's settlement fee:
  15 minutes before the end: 519 trades, 206 paid, -$527.75 on $5190.00 (-10.2%; 90% range -21.0% to +0.7%). 386 more signals had too little at the best offer.
  1 hour before the end: 101 trades, 35 paid, -$55.99 on $1010.00 (-5.5%; 90% range -47.4% to +48.9%). 116 more signals had too little at the best offer.
  6 hours before the end: 139 trades, 70 paid, -$360.78 on $1390.00 (-26.0%; 90% range -37.5% to -13.0%). 41 more signals had too little at the best offer.
  24 hours before the end: 6 trades, 3 paid, -$1.10 on $60.00 (-1.8%; 90% range -76.0% to +106.8%). 10 more signals had too little at the best offer.
4 moments were tried: the best of them looks better than it is. The yardstick is a driftless walk at the last week's volatility; it knows nothing of news, funding or the settling window. A gap is a question, not a trade.
Cabbge's reading of the rules gave Hyperliquid's own result on all 210 outcomes where Hyperliquid said the settling price.
3,005 settled ranges not scored: a range pays in proportion, not all or nothing.

The whole report, with every trade of the gap rule: data/report.json
```

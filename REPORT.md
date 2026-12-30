# What the record says

Made 2026-12-30 16:52 UTC by `node cabbge-bot.mjs --outcomes-report data`. A record is the past, not the future.

```
Recorded 2026-11-30 12:40 UTC to 2026-12-30 16:51 UTC: 8,517 snapshots, 39,795 outcomes seen, 39,527 settled.
Scored: 4,121 settled outcomes in 2,149 events (outcomes on the same price at the same time, or in one question, count as one event: they rise and fall together).
15 minutes before the end, 3,441 outcomes in 1,971 events: the market's Brier score 0.079 (0 is perfect; always saying the average scores 0.250); the yardstick's 0.086 against the market's 0.079 on the same 3,437 outcomes: the market was closer by 0.007 (90% range 0.006 to 0.009).
1 hour before the end, 1,360 outcomes in 544 events: the market's Brier score 0.053 (0 is perfect; always saying the average scores 0.249); the yardstick's 0.058 against the market's 0.053 on the same 1,357 outcomes: the market was closer by 0.004 (90% range 0.002 to 0.006).
6 hours before the end, 1,046 outcomes in 508 events: the market's Brier score 0.096 (0 is perfect; always saying the average scores 0.250); the yardstick's 0.102 against the market's 0.096 on the same 1,043 outcomes: the market was closer by 0.006 (90% range 0.004 to 0.009).
24 hours before the end, 241 outcomes in 71 events: the market's Brier score 0.088 (0 is perfect; always saying the average scores 0.249); the yardstick's 0.087 against the market's 0.089 on the same 238 outcomes: the yardstick was closer by 0.002 (90% range -0.001 to 0.006), so neither is clearly better.
1 hour before the end, when the market said:
  0% to 10%, it happened 1% of the time (485 outcomes, 3% said on average)
  10% to 20%, it happened 15% of the time (54 outcomes, 15% said on average)
  20% to 30%, it happened 19% of the time (43 outcomes, 25% said on average)
  30% to 40%, it happened 32% of the time (44 outcomes, 35% said on average)
  40% to 50%, it happened 59% of the time (29 outcomes, 46% said on average)
  50% to 60%, it happened 65% of the time (37 outcomes, 54% said on average)
  60% to 70%, it happened 58% of the time (33 outcomes, 66% said on average)
  70% to 80%, it happened 87% of the time (38 outcomes, 75% said on average)
  80% to 90%, it happened 84% of the time (50 outcomes, 85% said on average)
  90% to 100%, it happened 99% of the time (547 outcomes, 97% said on average)
Buying whichever side the yardstick called at least 5 points cheaper than its best offer, $10 a time, held to the end, after Cabbge's fee and Hyperliquid's settlement fee:
  15 minutes before the end: 524 trades, 209 paid, -$543.91 on $5240.00 (-10.4%; 90% range -21.2% to -0.1%). 386 more signals had too little at the best offer.
  1 hour before the end: 102 trades, 35 paid, -$65.99 on $1020.00 (-6.5%; 90% range -44.4% to +47.5%). 116 more signals had too little at the best offer.
  6 hours before the end: 139 trades, 70 paid, -$360.78 on $1390.00 (-26.0%; 90% range -37.5% to -13.0%). 41 more signals had too little at the best offer.
  24 hours before the end: 6 trades, 3 paid, -$1.10 on $60.00 (-1.8%; 90% range -76.0% to +106.8%). 10 more signals had too little at the best offer.
4 moments were tried: the best of them looks better than it is. The yardstick is a driftless walk at the last week's volatility; it knows nothing of news, funding or the settling window. A gap is a question, not a trade.
Cabbge's reading of the rules gave Hyperliquid's own result on all 210 outcomes where Hyperliquid said the settling price.
3,023 settled ranges not scored: a range pays in proportion, not all or nothing.

The whole report, with every trade of the gap rule: data/report.json
```

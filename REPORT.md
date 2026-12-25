# What the record says

Made 2026-12-25 23:47 UTC by `node cabbge-bot.mjs --outcomes-report data`. A record is the past, not the future.

```
Recorded 2026-11-30 12:40 UTC to 2026-12-25 23:46 UTC: 7,185 snapshots, 33,345 outcomes seen, 33,139 settled.
Scored: 3,216 settled outcomes in 1,809 events (outcomes on the same price at the same time, or in one question, count as one event: they rise and fall together).
15 minutes before the end, 2,686 outcomes in 1,656 events: the market's Brier score 0.081 (0 is perfect; always saying the average scores 0.250); the yardstick's 0.087 against the market's 0.081 on the same 2,682 outcomes: the market was closer by 0.006 (90% range 0.004 to 0.008).
1 hour before the end, 1,063 outcomes in 452 events: the market's Brier score 0.050 (0 is perfect; always saying the average scores 0.249); the yardstick's 0.056 against the market's 0.050 on the same 1,060 outcomes: the market was closer by 0.006 (90% range 0.004 to 0.008).
6 hours before the end, 819 outcomes in 430 events: the market's Brier score 0.093 (0 is perfect; always saying the average scores 0.249); the yardstick's 0.100 against the market's 0.094 on the same 816 outcomes: the market was closer by 0.006 (90% range 0.003 to 0.008).
24 hours before the end, 215 outcomes in 63 events: the market's Brier score 0.086 (0 is perfect; always saying the average scores 0.249); the yardstick's 0.085 against the market's 0.087 on the same 212 outcomes: the yardstick was closer by 0.002 (90% range -0.002 to 0.006), so neither is clearly better.
1 hour before the end, when the market said:
  0% to 10%, it happened 1% of the time (371 outcomes, 3% said on average)
  10% to 20%, it happened 16% of the time (43 outcomes, 15% said on average)
  20% to 30%, it happened 17% of the time (36 outcomes, 25% said on average)
  30% to 40%, it happened 24% of the time (33 outcomes, 35% said on average)
  40% to 50%, it happened 62% of the time (21 outcomes, 46% said on average)
  50% to 60%, it happened 67% of the time (30 outcomes, 54% said on average)
  60% to 70%, it happened 54% of the time (26 outcomes, 66% said on average)
  70% to 80%, it happened 90% of the time (31 outcomes, 76% said on average)
  80% to 90%, it happened 83% of the time (35 outcomes, 85% said on average)
  90% to 100%, it happened 100% of the time (437 outcomes, 97% said on average)
Buying whichever side the yardstick called at least 5 points cheaper than its best offer, $10 a time, held to the end, after Cabbge's fee and Hyperliquid's settlement fee:
  15 minutes before the end: 434 trades, 177 paid, -$363.01 on $4340.00 (-8.4%; 90% range -19.5% to +3.1%). 284 more signals had too little at the best offer.
  1 hour before the end: 79 trades, 26 paid, -$56.69 on $790.00 (-7.2%; 90% range -55.5% to +60.1%). 96 more signals had too little at the best offer.
  6 hours before the end: 113 trades, 60 paid, -$275.80 on $1130.00 (-24.4%; 90% range -38.3% to -9.4%). 31 more signals had too little at the best offer.
  24 hours before the end: 6 trades, 3 paid, -$1.10 on $60.00 (-1.8%; 90% range -76.0% to +106.8%). 8 more signals had too little at the best offer.
4 moments were tried: the best of them looks better than it is. The yardstick is a driftless walk at the last week's volatility; it knows nothing of news, funding or the settling window. A gap is a question, not a trade.
Cabbge's reading of the rules gave Hyperliquid's own result on all 175 outcomes where Hyperliquid said the settling price.
2,271 settled ranges not scored: a range pays in proportion, not all or nothing.

The whole report, with every trade of the gap rule: data/report.json
```

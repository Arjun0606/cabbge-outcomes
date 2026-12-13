# What the record says

Made 2026-12-13 21:17 UTC by `node cabbge-bot.mjs --outcomes-report data`. A record is the past, not the future.

```
Recorded 2026-11-30 12:40 UTC to 2026-12-13 21:16 UTC: 3,740 snapshots, 16,868 outcomes seen, 16,708 settled.
Scored: 1,099 settled outcomes in 806 events (outcomes on the same price at the same time, or in one question, count as one event: they rise and fall together).
15 minutes before the end, 909 outcomes in 727 events: the market's Brier score 0.093 (0 is perfect; always saying the average scores 0.250); the yardstick's 0.096 against the market's 0.093 on the same 905 outcomes: the market was closer by 0.003 (90% range -0.001 to 0.007), so neither is clearly better.
1 hour before the end, 425 outcomes in 222 events: the market's Brier score 0.058 (0 is perfect; always saying the average scores 0.250); the yardstick's 0.065 against the market's 0.059 on the same 422 outcomes: the market was closer by 0.006 (90% range 0.002 to 0.011).
6 hours before the end, 345 outcomes in 214 events: the market's Brier score 0.115 (0 is perfect; always saying the average scores 0.250); the yardstick's 0.122 against the market's 0.116 on the same 342 outcomes: the market was closer by 0.006 (90% range 0.002 to 0.011).
24 hours before the end, 91 outcomes in 29 events: the market's Brier score 0.100 (0 is perfect; always saying the average scores 0.234); the yardstick's 0.099 against the market's 0.103 on the same 88 outcomes: the yardstick was closer by 0.004 (90% range -0.000 to 0.010), so neither is clearly better.
1 hour before the end, when the market said:
  0% to 10%, it happened 0% of the time (148 outcomes, 2% said on average)
  10% to 20%, it happened 25% of the time (20 outcomes, 15% said on average)
  20% to 30%, it happened 31% of the time (16 outcomes, 25% said on average)
  30% to 40%, it happened 0% of the time (13 outcomes, 34% said on average)
  40% to 50%, it happened 43% of the time (7 outcomes, 47% said on average)
  50% to 60%, it happened 67% of the time (18 outcomes, 53% said on average)
  60% to 70%, it happened 43% of the time (14 outcomes, 66% said on average)
  70% to 80%, it happened 75% of the time (12 outcomes, 75% said on average)
  80% to 90%, it happened 88% of the time (16 outcomes, 86% said on average)
  90% to 100%, it happened 99% of the time (161 outcomes, 97% said on average)
Buying whichever side the yardstick called at least 5 points cheaper than its best offer, $10 a time, held to the end, after Cabbge's fee and Hyperliquid's settlement fee:
  15 minutes before the end: 203 trades, 92 paid, -$12.82 on $2030.00 (-0.6%; 90% range -16.7% to +16.8%). 117 more signals had too little at the best offer.
  1 hour before the end: 32 trades, 13 paid, -$44.02 on $320.00 (-13.8%; 90% range -48.5% to +20.5%). 59 more signals had too little at the best offer.
  6 hours before the end: 64 trades, 30 paid, -$171.57 on $640.00 (-26.8%; 90% range -45.0% to -5.2%). 14 more signals had too little at the best offer.
  24 hours before the end: 1 trade, 1 paid, $3.12 on $10.00 (+31.2%). 2 more signals had too little at the best offer.
4 moments were tried: the best of them looks better than it is. The yardstick is a driftless walk at the last week's volatility; it knows nothing of news, funding or the settling window. A gap is a question, not a trade.
Cabbge's reading of the rules gave Hyperliquid's own result on all 91 outcomes where Hyperliquid said the settling price.
1,101 settled ranges not scored: a range pays in proportion, not all or nothing.

The whole report, with every trade of the gap rule: data/report.json
```

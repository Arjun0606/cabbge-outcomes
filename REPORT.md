# What the record says

Made 2026-12-07 05:02 UTC by `node cabbge-bot.mjs --outcomes-report data`. A record is the past, not the future.

```
Recorded 2026-11-30 12:40 UTC to 2026-12-07 05:01 UTC: 1,885 snapshots, 8,521 outcomes seen, 8,364 settled.
Scored: 468 settled outcomes in 388 events (outcomes on the same price at the same time, or in one question, count as one event: they rise and fall together).
15 minutes before the end, 415 outcomes in 352 events: the market's Brier score 0.108 (0 is perfect; always saying the average scores 0.249); the yardstick's 0.111 against the market's 0.108 on the same 414 outcomes: the market was closer by 0.003 (90% range -0.003 to 0.008), so neither is clearly better.
1 hour before the end, 155 outcomes in 103 events: the market's Brier score 0.044 (0 is perfect; always saying the average scores 0.250); the yardstick's 0.044 against the market's 0.044 on the same 155 outcomes: the market was closer by 0.000 (90% range -0.002 to 0.003), so neither is clearly better.
6 hours before the end, 141 outcomes in 99 events: the market's Brier score 0.104 (0 is perfect; always saying the average scores 0.250); the yardstick's 0.107 against the market's 0.104 on the same 141 outcomes: the market was closer by 0.003 (90% range -0.004 to 0.010), so neither is clearly better.
24 hours before the end, 37 outcomes in 12 events: the market's Brier score 0.118 (0 is perfect; always saying the average scores 0.228); the yardstick's 0.117 against the market's 0.118 on the same 37 outcomes: the yardstick was closer by 0.001, over too few events to judge.
1 hour before the end, when the market said:
  0% to 10%, it happened 0% of the time (62 outcomes, 2% said on average)
  30% to 40%, it happened 0% of the time (6 outcomes, 36% said on average)
  40% to 50%, it happened 40% of the time (5 outcomes, 48% said on average)
  50% to 60%, it happened 67% of the time (6 outcomes, 51% said on average)
  90% to 100%, it happened 100% of the time (61 outcomes, 97% said on average)
Buying whichever side the yardstick called at least 5 points cheaper than its best offer, $10 a time, held to the end, after Cabbge's fee and Hyperliquid's settlement fee:
  15 minutes before the end: 89 trades, 44 paid, $59.56 on $890.00 (+6.7%; 90% range -19.2% to +34.2%). 44 more signals had too little at the best offer.
  1 hour before the end: 8 trades, 3 paid, -$43.42 on $80.00 (-54.3%; 90% range -86.9% to -18.3%). 3 more signals had too little at the best offer.
  6 hours before the end: 29 trades, 15 paid, -$39.14 on $290.00 (-13.5%; 90% range -47.0% to +25.7%). 1 more signal had too little at the best offer.
4 moments were tried: the best of them looks better than it is. The yardstick is a driftless walk at the last week's volatility; it knows nothing of news, funding or the settling window. A gap is a question, not a trade.
Cabbge's reading of the rules gave Hyperliquid's own result on all 42 outcomes where Hyperliquid said the settling price.
447 settled ranges not scored: a range pays in proportion, not all or nothing.

The whole report, with every trade of the gap rule: data/report.json
```

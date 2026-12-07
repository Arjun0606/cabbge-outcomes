# What the record says

Made 2026-12-07 12:22 UTC by `node cabbge-bot.mjs --outcomes-report data`. A record is the past, not the future.

```
Recorded 2026-11-30 12:40 UTC to 2026-12-07 12:21 UTC: 1,973 snapshots, 8,943 outcomes seen, 8,780 settled.
Scored: 511 settled outcomes in 407 events (outcomes on the same price at the same time, or in one question, count as one event: they rise and fall together).
15 minutes before the end, 455 outcomes in 370 events: the market's Brier score 0.102 (0 is perfect; always saying the average scores 0.249); the yardstick's 0.105 against the market's 0.102 on the same 454 outcomes: the market was closer by 0.003 (90% range -0.002 to 0.008), so neither is clearly better.
1 hour before the end, 184 outcomes in 111 events: the market's Brier score 0.038 (0 is perfect; always saying the average scores 0.249); the yardstick's 0.038 against the market's 0.038 on the same 184 outcomes: the market was closer by 0.001 (90% range -0.001 to 0.004), so neither is clearly better.
6 hours before the end, 161 outcomes in 106 events: the market's Brier score 0.093 (0 is perfect; always saying the average scores 0.250); the yardstick's 0.095 against the market's 0.093 on the same 161 outcomes: the market was closer by 0.003 (90% range -0.003 to 0.009), so neither is clearly better.
24 hours before the end, 45 outcomes in 14 events: the market's Brier score 0.097 (0 is perfect; always saying the average scores 0.249); the yardstick's 0.096 against the market's 0.097 on the same 45 outcomes: the yardstick was closer by 0.001, over too few events to judge.
1 hour before the end, when the market said:
  0% to 10%, it happened 0% of the time (77 outcomes, 2% said on average)
  10% to 20%, it happened 20% of the time (5 outcomes, 14% said on average)
  30% to 40%, it happened 0% of the time (7 outcomes, 35% said on average)
  40% to 50%, it happened 40% of the time (5 outcomes, 48% said on average)
  50% to 60%, it happened 67% of the time (6 outcomes, 51% said on average)
  90% to 100%, it happened 100% of the time (73 outcomes, 98% said on average)
Buying whichever side the yardstick called at least 5 points cheaper than its best offer, $10 a time, held to the end, after Cabbge's fee and Hyperliquid's settlement fee:
  15 minutes before the end: 93 trades, 45 paid, $62.15 on $930.00 (+6.7%; 90% range -17.1% to +33.5%). 47 more signals had too little at the best offer.
  1 hour before the end: 8 trades, 3 paid, -$43.42 on $80.00 (-54.3%; 90% range -86.9% to -18.3%). 5 more signals had too little at the best offer.
  6 hours before the end: 29 trades, 15 paid, -$39.14 on $290.00 (-13.5%; 90% range -47.0% to +25.7%). 1 more signal had too little at the best offer.
4 moments were tried: the best of them looks better than it is. The yardstick is a driftless walk at the last week's volatility; it knows nothing of news, funding or the settling window. A gap is a question, not a trade.
Cabbge's reading of the rules gave Hyperliquid's own result on all 49 outcomes where Hyperliquid said the settling price.
481 settled ranges not scored: a range pays in proportion, not all or nothing.

The whole report, with every trade of the gap rule: data/report.json
```

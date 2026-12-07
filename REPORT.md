# What the record says

Made 2026-12-07 17:52 UTC by `node cabbge-bot.mjs --outcomes-report data`. A record is the past, not the future.

```
Recorded 2026-11-30 12:40 UTC to 2026-12-07 17:51 UTC: 2,039 snapshots, 9,226 outcomes seen, 9,065 settled.
Scored: 525 settled outcomes in 417 events (outcomes on the same price at the same time, or in one question, count as one event: they rise and fall together).
15 minutes before the end, 466 outcomes in 380 events: the market's Brier score 0.100 (0 is perfect; always saying the average scores 0.248); the yardstick's 0.103 against the market's 0.100 on the same 465 outcomes: the market was closer by 0.003 (90% range -0.002 to 0.008), so neither is clearly better.
1 hour before the end, 188 outcomes in 113 events: the market's Brier score 0.045 (0 is perfect; always saying the average scores 0.249); the yardstick's 0.047 against the market's 0.045 on the same 188 outcomes: the market was closer by 0.002 (90% range -0.001 to 0.005), so neither is clearly better.
6 hours before the end, 161 outcomes in 106 events: the market's Brier score 0.093 (0 is perfect; always saying the average scores 0.250); the yardstick's 0.095 against the market's 0.093 on the same 161 outcomes: the market was closer by 0.003 (90% range -0.003 to 0.009), so neither is clearly better.
24 hours before the end, 45 outcomes in 14 events: the market's Brier score 0.097 (0 is perfect; always saying the average scores 0.249); the yardstick's 0.096 against the market's 0.097 on the same 45 outcomes: the yardstick was closer by 0.001, over too few events to judge.
1 hour before the end, when the market said:
  0% to 10%, it happened 0% of the time (78 outcomes, 2% said on average)
  10% to 20%, it happened 33% of the time (6 outcomes, 15% said on average)
  20% to 30%, it happened 60% of the time (5 outcomes, 26% said on average)
  30% to 40%, it happened 0% of the time (7 outcomes, 35% said on average)
  40% to 50%, it happened 33% of the time (6 outcomes, 48% said on average)
  50% to 60%, it happened 67% of the time (6 outcomes, 51% said on average)
  90% to 100%, it happened 100% of the time (73 outcomes, 98% said on average)
Buying whichever side the yardstick called at least 5 points cheaper than its best offer, $10 a time, held to the end, after Cabbge's fee and Hyperliquid's settlement fee:
  15 minutes before the end: 94 trades, 46 paid, $64.63 on $940.00 (+6.9%; 90% range -19.4% to +31.8%). 48 more signals had too little at the best offer.
  1 hour before the end: 8 trades, 3 paid, -$43.42 on $80.00 (-54.3%; 90% range -86.9% to -18.3%). 5 more signals had too little at the best offer.
  6 hours before the end: 29 trades, 15 paid, -$39.14 on $290.00 (-13.5%; 90% range -47.0% to +25.7%). 1 more signal had too little at the best offer.
4 moments were tried: the best of them looks better than it is. The yardstick is a driftless walk at the last week's volatility; it knows nothing of news, funding or the settling window. A gap is a question, not a trade.
Cabbge's reading of the rules gave Hyperliquid's own result on all 49 outcomes where Hyperliquid said the settling price.
499 settled ranges not scored: a range pays in proportion, not all or nothing.

The whole report, with every trade of the gap rule: data/report.json
```

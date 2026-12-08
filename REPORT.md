# What the record says

Made 2026-12-08 19:57 UTC by `node cabbge-bot.mjs --outcomes-report data`. A record is the past, not the future.

```
Recorded 2026-11-30 12:40 UTC to 2026-12-08 19:56 UTC: 2,310 snapshots, 10,468 outcomes seen, 10,297 settled.
Scored: 606 settled outcomes in 469 events (outcomes on the same price at the same time, or in one question, count as one event: they rise and fall together).
15 minutes before the end, 516 outcomes in 419 events: the market's Brier score 0.099 (0 is perfect; always saying the average scores 0.247); the yardstick's 0.103 against the market's 0.099 on the same 515 outcomes: the market was closer by 0.004 (90% range -0.001 to 0.009), so neither is clearly better.
1 hour before the end, 215 outcomes in 123 events: the market's Brier score 0.052 (0 is perfect; always saying the average scores 0.248); the yardstick's 0.054 against the market's 0.052 on the same 215 outcomes: the market was closer by 0.002 (90% range -0.002 to 0.006), so neither is clearly better.
6 hours before the end, 187 outcomes in 122 events: the market's Brier score 0.090 (0 is perfect; always saying the average scores 0.248); the yardstick's 0.090 against the market's 0.090 on the same 187 outcomes: the market was closer by 0.000 (90% range -0.005 to 0.006), so neither is clearly better.
24 hours before the end, 52 outcomes in 17 events: the market's Brier score 0.110 (0 is perfect; always saying the average scores 0.250); the yardstick's 0.106 against the market's 0.110 on the same 52 outcomes: the yardstick was closer by 0.003, over too few events to judge.
1 hour before the end, when the market said:
  0% to 10%, it happened 0% of the time (87 outcomes, 2% said on average)
  10% to 20%, it happened 27% of the time (11 outcomes, 15% said on average)
  20% to 30%, it happened 38% of the time (8 outcomes, 25% said on average)
  30% to 40%, it happened 0% of the time (7 outcomes, 35% said on average)
  40% to 50%, it happened 43% of the time (7 outcomes, 47% said on average)
  50% to 60%, it happened 67% of the time (9 outcomes, 52% said on average)
  70% to 80%, it happened 60% of the time (5 outcomes, 75% said on average)
  90% to 100%, it happened 100% of the time (76 outcomes, 97% said on average)
Buying whichever side the yardstick called at least 5 points cheaper than its best offer, $10 a time, held to the end, after Cabbge's fee and Hyperliquid's settlement fee:
  15 minutes before the end: 105 trades, 46 paid, -$45.37 on $1050.00 (-4.3%; 90% range -27.1% to +19.9%). 59 more signals had too little at the best offer.
  1 hour before the end: 10 trades, 3 paid, -$63.42 on $100.00 (-63.4%; 90% range -89.5% to -34.6%). 15 more signals had too little at the best offer.
  6 hours before the end: 35 trades, 20 paid, -$35.18 on $350.00 (-10.1%; 90% range -39.0% to +18.9%). 2 more signals had too little at the best offer.
4 moments were tried: the best of them looks better than it is. The yardstick is a driftless walk at the last week's volatility; it knows nothing of news, funding or the settling window. A gap is a question, not a trade.
Cabbge's reading of the rules gave Hyperliquid's own result on all 56 outcomes where Hyperliquid said the settling price.
596 settled ranges not scored: a range pays in proportion, not all or nothing.

The whole report, with every trade of the gap rule: data/report.json
```

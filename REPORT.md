# What the record says

Made 2026-12-09 15:12 UTC by `node cabbge-bot.mjs --outcomes-report data`. A record is the past, not the future.

```
Recorded 2026-11-30 12:40 UTC to 2026-12-09 15:11 UTC: 2,541 snapshots, 11,491 outcomes seen, 11,331 settled.
Scored: 668 settled outcomes in 506 events (outcomes on the same price at the same time, or in one question, count as one event: they rise and fall together).
15 minutes before the end, 562 outcomes in 451 events: the market's Brier score 0.102 (0 is perfect; always saying the average scores 0.249); the yardstick's 0.103 against the market's 0.103 on the same 561 outcomes: the market was closer by 0.001 (90% range -0.005 to 0.006), so neither is clearly better.
1 hour before the end, 249 outcomes in 139 events: the market's Brier score 0.058 (0 is perfect; always saying the average scores 0.249); the yardstick's 0.061 against the market's 0.058 on the same 249 outcomes: the market was closer by 0.004 (90% range -0.000 to 0.007), so neither is clearly better.
6 hours before the end, 213 outcomes in 139 events: the market's Brier score 0.104 (0 is perfect; always saying the average scores 0.249); the yardstick's 0.106 against the market's 0.104 on the same 213 outcomes: the market was closer by 0.002 (90% range -0.003 to 0.006), so neither is clearly better.
24 hours before the end, 52 outcomes in 17 events: the market's Brier score 0.110 (0 is perfect; always saying the average scores 0.250); the yardstick's 0.106 against the market's 0.110 on the same 52 outcomes: the yardstick was closer by 0.003, over too few events to judge.
1 hour before the end, when the market said:
  0% to 10%, it happened 0% of the time (92 outcomes, 2% said on average)
  10% to 20%, it happened 29% of the time (14 outcomes, 15% said on average)
  20% to 30%, it happened 27% of the time (11 outcomes, 25% said on average)
  30% to 40%, it happened 0% of the time (10 outcomes, 35% said on average)
  40% to 50%, it happened 43% of the time (7 outcomes, 47% said on average)
  50% to 60%, it happened 69% of the time (13 outcomes, 52% said on average)
  70% to 80%, it happened 75% of the time (8 outcomes, 75% said on average)
  90% to 100%, it happened 100% of the time (87 outcomes, 97% said on average)
Buying whichever side the yardstick called at least 5 points cheaper than its best offer, $10 a time, held to the end, after Cabbge's fee and Hyperliquid's settlement fee:
  15 minutes before the end: 119 trades, 55 paid, $101.41 on $1190.00 (+8.5%; 90% range -14.8% to +34.3%). 64 more signals had too little at the best offer.
  1 hour before the end: 14 trades, 5 paid, -$23.47 on $140.00 (-16.8%; 90% range -74.0% to +35.2%). 24 more signals had too little at the best offer.
  6 hours before the end: 42 trades, 24 paid, -$42.85 on $420.00 (-10.2%; 90% range -36.8% to +18.7%). 3 more signals had too little at the best offer.
4 moments were tried: the best of them looks better than it is. The yardstick is a driftless walk at the last week's volatility; it knows nothing of news, funding or the settling window. A gap is a question, not a trade.
Cabbge's reading of the rules gave Hyperliquid's own result on all 63 outcomes where Hyperliquid said the settling price.
685 settled ranges not scored: a range pays in proportion, not all or nothing.

The whole report, with every trade of the gap rule: data/report.json
```

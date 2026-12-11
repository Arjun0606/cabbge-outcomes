# What the record says

Made 2026-12-11 11:32 UTC by `node cabbge-bot.mjs --outcomes-report data`. A record is the past, not the future.

```
Recorded 2026-11-30 12:40 UTC to 2026-12-11 11:31 UTC: 3,048 snapshots, 13,777 outcomes seen, 13,617 settled.
Scored: 851 settled outcomes in 636 events (outcomes on the same price at the same time, or in one question, count as one event: they rise and fall together).
15 minutes before the end, 715 outcomes in 571 events: the market's Brier score 0.100 (0 is perfect; always saying the average scores 0.248); the yardstick's 0.100 against the market's 0.100 on the same 711 outcomes: the yardstick was closer by 0.000 (90% range -0.004 to 0.004), so neither is clearly better.
1 hour before the end, 318 outcomes in 174 events: the market's Brier score 0.061 (0 is perfect; always saying the average scores 0.248); the yardstick's 0.064 against the market's 0.062 on the same 315 outcomes: the market was closer by 0.003 (90% range -0.000 to 0.006), so neither is clearly better.
6 hours before the end, 274 outcomes in 172 events: the market's Brier score 0.116 (0 is perfect; always saying the average scores 0.248); the yardstick's 0.118 against the market's 0.117 on the same 271 outcomes: the market was closer by 0.001 (90% range -0.003 to 0.006), so neither is clearly better.
24 hours before the end, 66 outcomes in 22 events: the market's Brier score 0.103 (0 is perfect; always saying the average scores 0.244); the yardstick's 0.102 against the market's 0.108 on the same 63 outcomes: the yardstick was closer by 0.006 (90% range 0.001 to 0.013).
1 hour before the end, when the market said:
  0% to 10%, it happened 0% of the time (119 outcomes, 3% said on average)
  10% to 20%, it happened 24% of the time (17 outcomes, 15% said on average)
  20% to 30%, it happened 29% of the time (14 outcomes, 25% said on average)
  30% to 40%, it happened 0% of the time (12 outcomes, 35% said on average)
  40% to 50%, it happened 43% of the time (7 outcomes, 47% said on average)
  50% to 60%, it happened 69% of the time (16 outcomes, 53% said on average)
  60% to 70%, it happened 29% of the time (7 outcomes, 66% said on average)
  70% to 80%, it happened 67% of the time (9 outcomes, 75% said on average)
  80% to 90%, it happened 71% of the time (7 outcomes, 87% said on average)
  90% to 100%, it happened 100% of the time (110 outcomes, 97% said on average)
Buying whichever side the yardstick called at least 5 points cheaper than its best offer, $10 a time, held to the end, after Cabbge's fee and Hyperliquid's settlement fee:
  15 minutes before the end: 164 trades, 83 paid, $149.83 on $1640.00 (+9.1%; 90% range -10.4% to +29.4%). 88 more signals had too little at the best offer.
  1 hour before the end: 20 trades, 9 paid, -$31.71 on $200.00 (-15.9%; 90% range -57.0% to +26.9%). 30 more signals had too little at the best offer.
  6 hours before the end: 51 trades, 30 paid, -$41.57 on $510.00 (-8.2%; 90% range -30.2% to +16.8%). 4 more signals had too little at the best offer.
  24 hours before the end: 0 trades, 0 paid, $0.00 on $0.00 (+0.0%). 2 more signals had too little at the best offer.
4 moments were tried: the best of them looks better than it is. The yardstick is a driftless walk at the last week's volatility; it knows nothing of news, funding or the settling window. A gap is a question, not a trade.
Cabbge's reading of the rules gave Hyperliquid's own result on all 77 outcomes where Hyperliquid said the settling price.
868 settled ranges not scored: a range pays in proportion, not all or nothing.

The whole report, with every trade of the gap rule: data/report.json
```

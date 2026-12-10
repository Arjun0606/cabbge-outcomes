# What the record says

Made 2026-12-10 04:57 UTC by `node cabbge-bot.mjs --outcomes-report data`. A record is the past, not the future.

```
Recorded 2026-11-30 12:40 UTC to 2026-12-10 04:56 UTC: 2,706 snapshots, 12,188 outcomes seen, 12,025 settled.
Scored: 724 settled outcomes in 541 events (outcomes on the same price at the same time, or in one question, count as one event: they rise and fall together).
15 minutes before the end, 611 outcomes in 485 events: the market's Brier score 0.103 (0 is perfect; always saying the average scores 0.249); the yardstick's 0.103 against the market's 0.104 on the same 607 outcomes: the yardstick was closer by 0.001 (90% range -0.004 to 0.006), so neither is clearly better.
1 hour before the end, 277 outcomes in 153 events: the market's Brier score 0.060 (0 is perfect; always saying the average scores 0.250); the yardstick's 0.064 against the market's 0.060 on the same 274 outcomes: the market was closer by 0.004 (90% range -0.000 to 0.008), so neither is clearly better.
6 hours before the end, 238 outcomes in 152 events: the market's Brier score 0.101 (0 is perfect; always saying the average scores 0.250); the yardstick's 0.103 against the market's 0.103 on the same 235 outcomes: the yardstick was closer by 0.000 (90% range -0.005 to 0.005), so neither is clearly better.
24 hours before the end, 60 outcomes in 20 events: the market's Brier score 0.097 (0 is perfect; always saying the average scores 0.248); the yardstick's 0.098 against the market's 0.102 on the same 57 outcomes: the yardstick was closer by 0.004, over too few events to judge.
1 hour before the end, when the market said:
  0% to 10%, it happened 0% of the time (100 outcomes, 2% said on average)
  10% to 20%, it happened 29% of the time (14 outcomes, 15% said on average)
  20% to 30%, it happened 33% of the time (12 outcomes, 25% said on average)
  30% to 40%, it happened 0% of the time (10 outcomes, 35% said on average)
  40% to 50%, it happened 43% of the time (7 outcomes, 47% said on average)
  50% to 60%, it happened 71% of the time (14 outcomes, 52% said on average)
  70% to 80%, it happened 67% of the time (9 outcomes, 75% said on average)
  80% to 90%, it happened 83% of the time (6 outcomes, 88% said on average)
  90% to 100%, it happened 100% of the time (101 outcomes, 97% said on average)
Buying whichever side the yardstick called at least 5 points cheaper than its best offer, $10 a time, held to the end, after Cabbge's fee and Hyperliquid's settlement fee:
  15 minutes before the end: 131 trades, 65 paid, $168.91 on $1310.00 (+12.9%; 90% range -8.5% to +37.6%). 67 more signals had too little at the best offer.
  1 hour before the end: 18 trades, 8 paid, -$24.90 on $180.00 (-13.8%; 90% range -56.5% to +30.1%). 25 more signals had too little at the best offer.
  6 hours before the end: 47 trades, 29 paid, -$19.55 on $470.00 (-4.2%; 90% range -27.9% to +21.8%). 3 more signals had too little at the best offer.
4 moments were tried: the best of them looks better than it is. The yardstick is a driftless walk at the last week's volatility; it knows nothing of news, funding or the settling window. A gap is a question, not a trade.
Cabbge's reading of the rules gave Hyperliquid's own result on all 63 outcomes where Hyperliquid said the settling price.
736 settled ranges not scored: a range pays in proportion, not all or nothing.

The whole report, with every trade of the gap rule: data/report.json
```

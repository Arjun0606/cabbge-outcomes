# What the record says

Made 2026-12-11 01:21 UTC by `node cabbge-bot.mjs --outcomes-report data`. A record is the past, not the future.

```
Recorded 2026-11-30 12:40 UTC to 2026-12-11 01:20 UTC: 2,926 snapshots, 13,197 outcomes seen, 13,036 settled.
Scored: 800 settled outcomes in 601 events (outcomes on the same price at the same time, or in one question, count as one event: they rise and fall together).
15 minutes before the end, 674 outcomes in 539 events: the market's Brier score 0.102 (0 is perfect; always saying the average scores 0.249); the yardstick's 0.102 against the market's 0.103 on the same 670 outcomes: the yardstick was closer by 0.001 (90% range -0.004 to 0.006), so neither is clearly better.
1 hour before the end, 298 outcomes in 166 events: the market's Brier score 0.060 (0 is perfect; always saying the average scores 0.250); the yardstick's 0.064 against the market's 0.060 on the same 295 outcomes: the market was closer by 0.003 (90% range -0.000 to 0.007), so neither is clearly better.
6 hours before the end, 264 outcomes in 169 events: the market's Brier score 0.119 (0 is perfect; always saying the average scores 0.249); the yardstick's 0.121 against the market's 0.120 on the same 261 outcomes: the market was closer by 0.001 (90% range -0.004 to 0.007), so neither is clearly better.
24 hours before the end, 60 outcomes in 20 events: the market's Brier score 0.097 (0 is perfect; always saying the average scores 0.248); the yardstick's 0.098 against the market's 0.102 on the same 57 outcomes: the yardstick was closer by 0.004, over too few events to judge.
1 hour before the end, when the market said:
  0% to 10%, it happened 0% of the time (106 outcomes, 2% said on average)
  10% to 20%, it happened 25% of the time (16 outcomes, 15% said on average)
  20% to 30%, it happened 31% of the time (13 outcomes, 25% said on average)
  30% to 40%, it happened 0% of the time (11 outcomes, 35% said on average)
  40% to 50%, it happened 43% of the time (7 outcomes, 47% said on average)
  50% to 60%, it happened 73% of the time (15 outcomes, 53% said on average)
  60% to 70%, it happened 33% of the time (6 outcomes, 66% said on average)
  70% to 80%, it happened 67% of the time (9 outcomes, 75% said on average)
  80% to 90%, it happened 83% of the time (6 outcomes, 88% said on average)
  90% to 100%, it happened 100% of the time (109 outcomes, 97% said on average)
Buying whichever side the yardstick called at least 5 points cheaper than its best offer, $10 a time, held to the end, after Cabbge's fee and Hyperliquid's settlement fee:
  15 minutes before the end: 152 trades, 80 paid, $201.51 on $1520.00 (+13.3%; 90% range -6.7% to +35.8%). 77 more signals had too little at the best offer.
  1 hour before the end: 20 trades, 9 paid, -$31.71 on $200.00 (-15.9%; 90% range -57.0% to +26.9%). 25 more signals had too little at the best offer.
  6 hours before the end: 50 trades, 30 paid, -$31.57 on $500.00 (-6.3%; 90% range -30.3% to +18.6%). 4 more signals had too little at the best offer.
4 moments were tried: the best of them looks better than it is. The yardstick is a driftless walk at the last week's volatility; it knows nothing of news, funding or the settling window. A gap is a question, not a trade.
Cabbge's reading of the rules gave Hyperliquid's own result on all 70 outcomes where Hyperliquid said the settling price.
818 settled ranges not scored: a range pays in proportion, not all or nothing.

The whole report, with every trade of the gap rule: data/report.json
```

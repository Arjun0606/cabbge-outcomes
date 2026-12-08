# What the record says

Made 2026-12-08 22:42 UTC by `node cabbge-bot.mjs --outcomes-report data`. A record is the past, not the future.

```
Recorded 2026-11-30 12:40 UTC to 2026-12-08 22:41 UTC: 2,343 snapshots, 10,631 outcomes seen, 10,461 settled.
Scored: 629 settled outcomes in 483 events (outcomes on the same price at the same time, or in one question, count as one event: they rise and fall together).
15 minutes before the end, 531 outcomes in 428 events: the market's Brier score 0.099 (0 is perfect; always saying the average scores 0.247); the yardstick's 0.103 against the market's 0.100 on the same 530 outcomes: the market was closer by 0.003 (90% range -0.002 to 0.008), so neither is clearly better.
1 hour before the end, 230 outcomes in 131 events: the market's Brier score 0.053 (0 is perfect; always saying the average scores 0.248); the yardstick's 0.056 against the market's 0.053 on the same 230 outcomes: the market was closer by 0.002 (90% range -0.001 to 0.006), so neither is clearly better.
6 hours before the end, 204 outcomes in 134 events: the market's Brier score 0.101 (0 is perfect; always saying the average scores 0.248); the yardstick's 0.102 against the market's 0.101 on the same 204 outcomes: the market was closer by 0.001 (90% range -0.004 to 0.006), so neither is clearly better.
24 hours before the end, 52 outcomes in 17 events: the market's Brier score 0.110 (0 is perfect; always saying the average scores 0.250); the yardstick's 0.106 against the market's 0.110 on the same 52 outcomes: the yardstick was closer by 0.003, over too few events to judge.
1 hour before the end, when the market said:
  0% to 10%, it happened 0% of the time (89 outcomes, 2% said on average)
  10% to 20%, it happened 25% of the time (12 outcomes, 15% said on average)
  20% to 30%, it happened 33% of the time (9 outcomes, 25% said on average)
  30% to 40%, it happened 0% of the time (9 outcomes, 35% said on average)
  40% to 50%, it happened 43% of the time (7 outcomes, 47% said on average)
  50% to 60%, it happened 64% of the time (11 outcomes, 52% said on average)
  70% to 80%, it happened 60% of the time (5 outcomes, 75% said on average)
  90% to 100%, it happened 100% of the time (82 outcomes, 97% said on average)
Buying whichever side the yardstick called at least 5 points cheaper than its best offer, $10 a time, held to the end, after Cabbge's fee and Hyperliquid's settlement fee:
  15 minutes before the end: 110 trades, 50 paid, $21.83 on $1100.00 (+2.0%; 90% range -22.6% to +27.8%). 59 more signals had too little at the best offer.
  1 hour before the end: 11 trades, 3 paid, -$73.42 on $110.00 (-66.7%; 90% range -90.4% to -39.5%). 15 more signals had too little at the best offer.
  6 hours before the end: 38 trades, 23 paid, -$30.09 on $380.00 (-7.9%; 90% range -34.4% to +19.6%). 2 more signals had too little at the best offer.
4 moments were tried: the best of them looks better than it is. The yardstick is a driftless walk at the last week's volatility; it knows nothing of news, funding or the settling window. A gap is a question, not a trade.
Cabbge's reading of the rules gave Hyperliquid's own result on all 56 outcomes where Hyperliquid said the settling price.
608 settled ranges not scored: a range pays in proportion, not all or nothing.

The whole report, with every trade of the gap rule: data/report.json
```

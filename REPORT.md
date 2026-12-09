# What the record says

Made 2026-12-09 05:07 UTC by `node cabbge-bot.mjs --outcomes-report data`. A record is the past, not the future.

```
Recorded 2026-11-30 12:40 UTC to 2026-12-09 05:06 UTC: 2,420 snapshots, 10,977 outcomes seen, 10,807 settled.
Scored: 640 settled outcomes in 490 events (outcomes on the same price at the same time, or in one question, count as one event: they rise and fall together).
15 minutes before the end, 539 outcomes in 435 events: the market's Brier score 0.100 (0 is perfect; always saying the average scores 0.248); the yardstick's 0.103 against the market's 0.100 on the same 538 outcomes: the market was closer by 0.003 (90% range -0.001 to 0.008), so neither is clearly better.
1 hour before the end, 234 outcomes in 133 events: the market's Brier score 0.055 (0 is perfect; always saying the average scores 0.248); the yardstick's 0.058 against the market's 0.055 on the same 234 outcomes: the market was closer by 0.003 (90% range -0.001 to 0.006), so neither is clearly better.
6 hours before the end, 204 outcomes in 134 events: the market's Brier score 0.101 (0 is perfect; always saying the average scores 0.248); the yardstick's 0.102 against the market's 0.101 on the same 204 outcomes: the market was closer by 0.001 (90% range -0.004 to 0.006), so neither is clearly better.
24 hours before the end, 52 outcomes in 17 events: the market's Brier score 0.110 (0 is perfect; always saying the average scores 0.250); the yardstick's 0.106 against the market's 0.110 on the same 52 outcomes: the yardstick was closer by 0.003, over too few events to judge.
1 hour before the end, when the market said:
  0% to 10%, it happened 0% of the time (90 outcomes, 2% said on average)
  10% to 20%, it happened 23% of the time (13 outcomes, 15% said on average)
  20% to 30%, it happened 33% of the time (9 outcomes, 25% said on average)
  30% to 40%, it happened 0% of the time (10 outcomes, 35% said on average)
  40% to 50%, it happened 43% of the time (7 outcomes, 47% said on average)
  50% to 60%, it happened 64% of the time (11 outcomes, 52% said on average)
  70% to 80%, it happened 60% of the time (5 outcomes, 75% said on average)
  90% to 100%, it happened 100% of the time (82 outcomes, 97% said on average)
Buying whichever side the yardstick called at least 5 points cheaper than its best offer, $10 a time, held to the end, after Cabbge's fee and Hyperliquid's settlement fee:
  15 minutes before the end: 112 trades, 51 paid, $39.41 on $1120.00 (+3.5%; 90% range -19.1% to +30.9%). 62 more signals had too little at the best offer.
  1 hour before the end: 12 trades, 4 paid, -$54.40 on $120.00 (-45.3%; 90% range -81.5% to -5.7%). 17 more signals had too little at the best offer.
  6 hours before the end: 38 trades, 23 paid, -$30.09 on $380.00 (-7.9%; 90% range -34.4% to +19.6%). 2 more signals had too little at the best offer.
4 moments were tried: the best of them looks better than it is. The yardstick is a driftless walk at the last week's volatility; it knows nothing of news, funding or the settling window. A gap is a question, not a trade.
Cabbge's reading of the rules gave Hyperliquid's own result on all 56 outcomes where Hyperliquid said the settling price.
635 settled ranges not scored: a range pays in proportion, not all or nothing.

The whole report, with every trade of the gap rule: data/report.json
```

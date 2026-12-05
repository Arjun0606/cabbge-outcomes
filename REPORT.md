# What the record says

Made 2026-12-05 21:52 UTC by `node cabbge-bot.mjs --outcomes-report data`. A record is the past, not the future.

```
Recorded 2026-11-30 12:40 UTC to 2026-12-05 21:51 UTC: 1,511 snapshots, 6,845 outcomes seen, 6,685 settled.
Scored: 386 settled outcomes in 318 events (outcomes on the same price at the same time, or in one question, count as one event: they rise and fall together).
15 minutes before the end, 341 outcomes in 289 events: the market's Brier score 0.113 (0 is perfect; always saying the average scores 0.248); the yardstick's 0.113 against the market's 0.113 on the same 340 outcomes: the yardstick was closer by 0.000 (90% range -0.005 to 0.006), so neither is clearly better.
1 hour before the end, 136 outcomes in 90 events: the market's Brier score 0.041 (0 is perfect; always saying the average scores 0.250); the yardstick's 0.040 against the market's 0.041 on the same 136 outcomes: the yardstick was closer by 0.001 (90% range -0.001 to 0.004), so neither is clearly better.
6 hours before the end, 119 outcomes in 81 events: the market's Brier score 0.107 (0 is perfect; always saying the average scores 0.250); the yardstick's 0.106 against the market's 0.107 on the same 119 outcomes: the yardstick was closer by 0.001 (90% range -0.007 to 0.009), so neither is clearly better.
24 hours before the end, 36 outcomes in 11 events: the market's Brier score 0.115 (0 is perfect; always saying the average scores 0.231); the yardstick's 0.113 against the market's 0.115 on the same 36 outcomes: the yardstick was closer by 0.002, over too few events to judge.
1 hour before the end, when the market said:
  0% to 10%, it happened 0% of the time (55 outcomes, 2% said on average)
  50% to 60%, it happened 67% of the time (6 outcomes, 51% said on average)
  90% to 100%, it happened 100% of the time (54 outcomes, 97% said on average)
Buying whichever side the yardstick called at least 5 points cheaper than its best offer, $10 a time, held to the end, after Cabbge's fee and Hyperliquid's settlement fee:
  15 minutes before the end: 68 trades, 38 paid, $48.49 on $680.00 (+7.1%; 90% range -18.2% to +35.8%). 29 more signals had too little at the best offer.
  1 hour before the end: 6 trades, 3 paid, -$23.42 on $60.00 (-39.0%; 90% range -80.6% to +4.4%). 2 more signals had too little at the best offer.
  6 hours before the end: 22 trades, 15 paid, $30.86 on $220.00 (+14.0%; 90% range -23.6% to +60.1%). 1 more signal had too little at the best offer.
4 moments were tried: the best of them looks better than it is. The yardstick is a driftless walk at the last week's volatility; it knows nothing of news, funding or the settling window. A gap is a question, not a trade.
Cabbge's reading of the rules gave Hyperliquid's own result on all 35 outcomes where Hyperliquid said the settling price.
320 settled ranges not scored: a range pays in proportion, not all or nothing.

The whole report, with every trade of the gap rule: data/report.json
```

# What the record says

Made 2026-12-05 01:42 UTC by `node cabbge-bot.mjs --outcomes-report data`. A record is the past, not the future.

```
Recorded 2026-11-30 12:40 UTC to 2026-12-05 01:41 UTC: 1,269 snapshots, 5,758 outcomes seen, 5,602 settled.
Scored: 333 settled outcomes in 269 events (outcomes on the same price at the same time, or in one question, count as one event: they rise and fall together).
15 minutes before the end, 294 outcomes in 245 events: the market's Brier score 0.113 (0 is perfect; always saying the average scores 0.248); the yardstick's 0.110 against the market's 0.113 on the same 294 outcomes: the yardstick was closer by 0.002 (90% range -0.004 to 0.008), so neither is clearly better.
1 hour before the end, 126 outcomes in 80 events: the market's Brier score 0.044 (0 is perfect; always saying the average scores 0.250); the yardstick's 0.042 against the market's 0.044 on the same 126 outcomes: the yardstick was closer by 0.002 (90% range -0.000 to 0.005), so neither is clearly better.
6 hours before the end, 108 outcomes in 70 events: the market's Brier score 0.108 (0 is perfect; always saying the average scores 0.249); the yardstick's 0.108 against the market's 0.108 on the same 108 outcomes: the yardstick was closer by 0.000 (90% range -0.008 to 0.008), so neither is clearly better.
24 hours before the end, 36 outcomes in 11 events: the market's Brier score 0.115 (0 is perfect; always saying the average scores 0.231); the yardstick's 0.113 against the market's 0.115 on the same 36 outcomes: the yardstick was closer by 0.002, over too few events to judge.
1 hour before the end, when the market said:
  0% to 10%, it happened 0% of the time (48 outcomes, 2% said on average)
  50% to 60%, it happened 67% of the time (6 outcomes, 51% said on average)
  90% to 100%, it happened 100% of the time (52 outcomes, 97% said on average)
Buying whichever side the yardstick called at least 5 points cheaper than its best offer, $10 a time, held to the end, after Cabbge's fee and Hyperliquid's settlement fee:
  15 minutes before the end: 52 trades, 30 paid, $65.38 on $520.00 (+12.6%; 90% range -17.4% to +44.9%). 27 more signals had too little at the best offer.
  1 hour before the end: 5 trades, 3 paid, -$13.42 on $50.00 (-26.8%; 90% range -76.7% to +20.7%). 2 more signals had too little at the best offer.
  6 hours before the end: 19 trades, 14 paid, $16.49 on $190.00 (+8.7%; 90% range -23.8% to +50.9%). 1 more signal had too little at the best offer.
4 moments were tried: the best of them looks better than it is. The yardstick is a driftless walk at the last week's volatility; it knows nothing of news, funding or the settling window. A gap is a question, not a trade.
Cabbge's reading of the rules gave Hyperliquid's own result on all 28 outcomes where Hyperliquid said the settling price.
238 settled ranges not scored: a range pays in proportion, not all or nothing.

The whole report, with every trade of the gap rule: data/report.json
```

# What the record says

Made 2026-12-06 00:37 UTC by `node cabbge-bot.mjs --outcomes-report data`. A record is the past, not the future.

```
Recorded 2026-11-30 12:40 UTC to 2026-12-06 00:36 UTC: 1,544 snapshots, 6,996 outcomes seen, 6,836 settled.
Scored: 393 settled outcomes in 325 events (outcomes on the same price at the same time, or in one question, count as one event: they rise and fall together).
15 minutes before the end, 347 outcomes in 295 events: the market's Brier score 0.112 (0 is perfect; always saying the average scores 0.247); the yardstick's 0.112 against the market's 0.113 on the same 346 outcomes: the yardstick was closer by 0.000 (90% range -0.005 to 0.006), so neither is clearly better.
1 hour before the end, 137 outcomes in 91 events: the market's Brier score 0.043 (0 is perfect; always saying the average scores 0.250); the yardstick's 0.041 against the market's 0.043 on the same 137 outcomes: the yardstick was closer by 0.002 (90% range -0.001 to 0.004), so neither is clearly better.
6 hours before the end, 122 outcomes in 84 events: the market's Brier score 0.107 (0 is perfect; always saying the average scores 0.250); the yardstick's 0.108 against the market's 0.107 on the same 122 outcomes: the market was closer by 0.001 (90% range -0.008 to 0.008), so neither is clearly better.
24 hours before the end, 36 outcomes in 11 events: the market's Brier score 0.115 (0 is perfect; always saying the average scores 0.231); the yardstick's 0.113 against the market's 0.115 on the same 36 outcomes: the yardstick was closer by 0.002, over too few events to judge.
1 hour before the end, when the market said:
  0% to 10%, it happened 0% of the time (55 outcomes, 2% said on average)
  40% to 50%, it happened 40% of the time (5 outcomes, 48% said on average)
  50% to 60%, it happened 67% of the time (6 outcomes, 51% said on average)
  90% to 100%, it happened 100% of the time (54 outcomes, 97% said on average)
Buying whichever side the yardstick called at least 5 points cheaper than its best offer, $10 a time, held to the end, after Cabbge's fee and Hyperliquid's settlement fee:
  15 minutes before the end: 70 trades, 39 paid, $53.03 on $700.00 (+7.6%; 90% range -17.0% to +34.8%). 29 more signals had too little at the best offer.
  1 hour before the end: 6 trades, 3 paid, -$23.42 on $60.00 (-39.0%; 90% range -80.6% to +4.4%). 2 more signals had too little at the best offer.
  6 hours before the end: 24 trades, 15 paid, $10.86 on $240.00 (+4.5%; 90% range -32.0% to +48.0%). 1 more signal had too little at the best offer.
4 moments were tried: the best of them looks better than it is. The yardstick is a driftless walk at the last week's volatility; it knows nothing of news, funding or the settling window. A gap is a question, not a trade.
Cabbge's reading of the rules gave Hyperliquid's own result on all 35 outcomes where Hyperliquid said the settling price.
332 settled ranges not scored: a range pays in proportion, not all or nothing.

The whole report, with every trade of the gap rule: data/report.json
```

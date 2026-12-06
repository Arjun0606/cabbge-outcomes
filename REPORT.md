# What the record says

Made 2026-12-06 09:47 UTC by `node cabbge-bot.mjs --outcomes-report data`. A record is the past, not the future.

```
Recorded 2026-11-30 12:40 UTC to 2026-12-06 09:46 UTC: 1,654 snapshots, 7,497 outcomes seen, 7,337 settled.
Scored: 414 settled outcomes in 340 events (outcomes on the same price at the same time, or in one question, count as one event: they rise and fall together).
15 minutes before the end, 367 outcomes in 309 events: the market's Brier score 0.109 (0 is perfect; always saying the average scores 0.248); the yardstick's 0.110 against the market's 0.109 on the same 366 outcomes: the market was closer by 0.000 (90% range -0.004 to 0.006), so neither is clearly better.
1 hour before the end, 146 outcomes in 96 events: the market's Brier score 0.046 (0 is perfect; always saying the average scores 0.249); the yardstick's 0.046 against the market's 0.046 on the same 146 outcomes: the yardstick was closer by 0.000 (90% range -0.003 to 0.003), so neither is clearly better.
6 hours before the end, 131 outcomes in 89 events: the market's Brier score 0.109 (0 is perfect; always saying the average scores 0.250); the yardstick's 0.109 against the market's 0.109 on the same 131 outcomes: the market was closer by 0.000 (90% range -0.007 to 0.008), so neither is clearly better.
24 hours before the end, 36 outcomes in 11 events: the market's Brier score 0.115 (0 is perfect; always saying the average scores 0.231); the yardstick's 0.113 against the market's 0.115 on the same 36 outcomes: the yardstick was closer by 0.002, over too few events to judge.
1 hour before the end, when the market said:
  0% to 10%, it happened 0% of the time (59 outcomes, 2% said on average)
  30% to 40%, it happened 0% of the time (6 outcomes, 36% said on average)
  40% to 50%, it happened 40% of the time (5 outcomes, 48% said on average)
  50% to 60%, it happened 67% of the time (6 outcomes, 51% said on average)
  90% to 100%, it happened 100% of the time (56 outcomes, 97% said on average)
Buying whichever side the yardstick called at least 5 points cheaper than its best offer, $10 a time, held to the end, after Cabbge's fee and Hyperliquid's settlement fee:
  15 minutes before the end: 71 trades, 40 paid, $88.41 on $710.00 (+12.5%; 90% range -13.0% to +41.4%). 36 more signals had too little at the best offer.
  1 hour before the end: 8 trades, 3 paid, -$43.42 on $80.00 (-54.3%; 90% range -86.9% to -18.3%). 2 more signals had too little at the best offer.
  6 hours before the end: 24 trades, 15 paid, $10.86 on $240.00 (+4.5%; 90% range -32.0% to +48.0%). 1 more signal had too little at the best offer.
4 moments were tried: the best of them looks better than it is. The yardstick is a driftless walk at the last week's volatility; it knows nothing of news, funding or the settling window. A gap is a question, not a trade.
Cabbge's reading of the rules gave Hyperliquid's own result on all 42 outcomes where Hyperliquid said the settling price.
372 settled ranges not scored: a range pays in proportion, not all or nothing.

The whole report, with every trade of the gap rule: data/report.json
```

# What the record says

Made 2026-12-06 21:42 UTC by `node cabbge-bot.mjs --outcomes-report data`. A record is the past, not the future.

```
Recorded 2026-11-30 12:40 UTC to 2026-12-06 21:41 UTC: 1,797 snapshots, 8,126 outcomes seen, 7,965 settled.
Scored: 445 settled outcomes in 369 events (outcomes on the same price at the same time, or in one question, count as one event: they rise and fall together).
15 minutes before the end, 394 outcomes in 335 events: the market's Brier score 0.108 (0 is perfect; always saying the average scores 0.249); the yardstick's 0.110 against the market's 0.108 on the same 393 outcomes: the market was closer by 0.003 (90% range -0.003 to 0.008), so neither is clearly better.
1 hour before the end, 150 outcomes in 100 events: the market's Brier score 0.045 (0 is perfect; always saying the average scores 0.250); the yardstick's 0.045 against the market's 0.045 on the same 150 outcomes: the market was closer by 0.000 (90% range -0.003 to 0.003), so neither is clearly better.
6 hours before the end, 138 outcomes in 96 events: the market's Brier score 0.105 (0 is perfect; always saying the average scores 0.250); the yardstick's 0.106 against the market's 0.105 on the same 138 outcomes: the market was closer by 0.001 (90% range -0.006 to 0.008), so neither is clearly better.
24 hours before the end, 37 outcomes in 12 events: the market's Brier score 0.118 (0 is perfect; always saying the average scores 0.228); the yardstick's 0.117 against the market's 0.118 on the same 37 outcomes: the yardstick was closer by 0.001, over too few events to judge.
1 hour before the end, when the market said:
  0% to 10%, it happened 0% of the time (60 outcomes, 2% said on average)
  30% to 40%, it happened 0% of the time (6 outcomes, 36% said on average)
  40% to 50%, it happened 40% of the time (5 outcomes, 48% said on average)
  50% to 60%, it happened 67% of the time (6 outcomes, 51% said on average)
  90% to 100%, it happened 100% of the time (59 outcomes, 97% said on average)
Buying whichever side the yardstick called at least 5 points cheaper than its best offer, $10 a time, held to the end, after Cabbge's fee and Hyperliquid's settlement fee:
  15 minutes before the end: 80 trades, 41 paid, $36.66 on $800.00 (+4.6%; 90% range -19.2% to +30.3%). 43 more signals had too little at the best offer.
  1 hour before the end: 8 trades, 3 paid, -$43.42 on $80.00 (-54.3%; 90% range -86.9% to -18.3%). 3 more signals had too little at the best offer.
  6 hours before the end: 27 trades, 15 paid, -$19.14 on $270.00 (-7.1%; 90% range -42.2% to +32.9%). 1 more signal had too little at the best offer.
4 moments were tried: the best of them looks better than it is. The yardstick is a driftless walk at the last week's volatility; it knows nothing of news, funding or the settling window. A gap is a question, not a trade.
Cabbge's reading of the rules gave Hyperliquid's own result on all 42 outcomes where Hyperliquid said the settling price.
417 settled ranges not scored: a range pays in proportion, not all or nothing.

The whole report, with every trade of the gap rule: data/report.json
```

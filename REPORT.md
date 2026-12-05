# What the record says

Made 2026-12-05 06:17 UTC by `node cabbge-bot.mjs --outcomes-report data`. A record is the past, not the future.

```
Recorded 2026-11-30 12:40 UTC to 2026-12-05 06:16 UTC: 1,324 snapshots, 6,012 outcomes seen, 5,856 settled.
Scored: 347 settled outcomes in 282 events (outcomes on the same price at the same time, or in one question, count as one event: they rise and fall together).
15 minutes before the end, 307 outcomes in 257 events: the market's Brier score 0.114 (0 is perfect; always saying the average scores 0.248); the yardstick's 0.112 against the market's 0.114 on the same 307 outcomes: the yardstick was closer by 0.002 (90% range -0.003 to 0.008), so neither is clearly better.
1 hour before the end, 130 outcomes in 84 events: the market's Brier score 0.043 (0 is perfect; always saying the average scores 0.250); the yardstick's 0.041 against the market's 0.043 on the same 130 outcomes: the yardstick was closer by 0.002 (90% range -0.000 to 0.004), so neither is clearly better.
6 hours before the end, 111 outcomes in 73 events: the market's Brier score 0.106 (0 is perfect; always saying the average scores 0.250); the yardstick's 0.106 against the market's 0.106 on the same 111 outcomes: the yardstick was closer by 0.000 (90% range -0.008 to 0.008), so neither is clearly better.
24 hours before the end, 36 outcomes in 11 events: the market's Brier score 0.115 (0 is perfect; always saying the average scores 0.231); the yardstick's 0.113 against the market's 0.115 on the same 36 outcomes: the yardstick was closer by 0.002, over too few events to judge.
1 hour before the end, when the market said:
  0% to 10%, it happened 0% of the time (52 outcomes, 2% said on average)
  50% to 60%, it happened 67% of the time (6 outcomes, 51% said on average)
  90% to 100%, it happened 100% of the time (52 outcomes, 97% said on average)
Buying whichever side the yardstick called at least 5 points cheaper than its best offer, $10 a time, held to the end, after Cabbge's fee and Hyperliquid's settlement fee:
  15 minutes before the end: 57 trades, 34 paid, $64.11 on $570.00 (+11.2%; 90% range -16.3% to +39.2%). 27 more signals had too little at the best offer.
  1 hour before the end: 5 trades, 3 paid, -$13.42 on $50.00 (-26.8%; 90% range -76.7% to +20.7%). 2 more signals had too little at the best offer.
  6 hours before the end: 19 trades, 14 paid, $16.49 on $190.00 (+8.7%; 90% range -23.8% to +50.9%). 1 more signal had too little at the best offer.
4 moments were tried: the best of them looks better than it is. The yardstick is a driftless walk at the last week's volatility; it knows nothing of news, funding or the settling window. A gap is a question, not a trade.
Cabbge's reading of the rules gave Hyperliquid's own result on all 35 outcomes where Hyperliquid said the settling price.
256 settled ranges not scored: a range pays in proportion, not all or nothing.

The whole report, with every trade of the gap rule: data/report.json
```

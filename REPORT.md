# What the record says

Made 2026-12-21 21:27 UTC by `node cabbge-bot.mjs --outcomes-report data`. A record is the past, not the future.

```
Recorded 2026-11-30 12:40 UTC to 2026-12-21 21:26 UTC: 6,005 snapshots, 27,595 outcomes seen, 27,361 settled.
Scored: 2,318 settled outcomes in 1,450 events (outcomes on the same price at the same time, or in one question, count as one event: they rise and fall together).
15 minutes before the end, 1,915 outcomes in 1,324 events: the market's Brier score 0.086 (0 is perfect; always saying the average scores 0.250); the yardstick's 0.093 against the market's 0.086 on the same 1,911 outcomes: the market was closer by 0.007 (90% range 0.004 to 0.009).
1 hour before the end, 767 outcomes in 372 events: the market's Brier score 0.056 (0 is perfect; always saying the average scores 0.250); the yardstick's 0.063 against the market's 0.056 on the same 764 outcomes: the market was closer by 0.007 (90% range 0.004 to 0.010).
6 hours before the end, 593 outcomes in 351 events: the market's Brier score 0.105 (0 is perfect; always saying the average scores 0.250); the yardstick's 0.112 against the market's 0.106 on the same 590 outcomes: the market was closer by 0.006 (90% range 0.003 to 0.010).
24 hours before the end, 176 outcomes in 52 events: the market's Brier score 0.092 (0 is perfect; always saying the average scores 0.250); the yardstick's 0.092 against the market's 0.094 on the same 173 outcomes: the yardstick was closer by 0.002 (90% range -0.002 to 0.006), so neither is clearly better.
1 hour before the end, when the market said:
  0% to 10%, it happened 0% of the time (269 outcomes, 3% said on average)
  10% to 20%, it happened 15% of the time (39 outcomes, 15% said on average)
  20% to 30%, it happened 16% of the time (31 outcomes, 25% said on average)
  30% to 40%, it happened 20% of the time (25 outcomes, 34% said on average)
  40% to 50%, it happened 53% of the time (17 outcomes, 46% said on average)
  50% to 60%, it happened 66% of the time (29 outcomes, 54% said on average)
  60% to 70%, it happened 52% of the time (25 outcomes, 66% said on average)
  70% to 80%, it happened 88% of the time (24 outcomes, 76% said on average)
  80% to 90%, it happened 79% of the time (29 outcomes, 85% said on average)
  90% to 100%, it happened 100% of the time (279 outcomes, 97% said on average)
Buying whichever side the yardstick called at least 5 points cheaper than its best offer, $10 a time, held to the end, after Cabbge's fee and Hyperliquid's settlement fee:
  15 minutes before the end: 366 trades, 152 paid, -$221.15 on $3660.00 (-6.0%; 90% range -18.5% to +7.7%). 212 more signals had too little at the best offer.
  1 hour before the end: 63 trades, 25 paid, -$172.17 on $630.00 (-27.3%; 90% range -50.2% to -4.2%). 77 more signals had too little at the best offer.
  6 hours before the end: 99 trades, 52 paid, -$254.75 on $990.00 (-25.7%; 90% range -39.5% to -11.2%). 22 more signals had too little at the best offer.
  24 hours before the end: 4 trades, 3 paid, $18.90 on $40.00 (+47.2%; 90% range -34.4% to +128.9%). 5 more signals had too little at the best offer.
4 moments were tried: the best of them looks better than it is. The yardstick is a driftless walk at the last week's volatility; it knows nothing of news, funding or the settling window. A gap is a question, not a trade.
Cabbge's reading of the rules gave Hyperliquid's own result on all 147 outcomes where Hyperliquid said the settling price.
1,877 settled ranges not scored: a range pays in proportion, not all or nothing.

The whole report, with every trade of the gap rule: data/report.json
```

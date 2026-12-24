# What the record says

Made 2026-12-24 04:32 UTC by `node cabbge-bot.mjs --outcomes-report data`. A record is the past, not the future.

```
Recorded 2026-11-30 12:40 UTC to 2026-12-24 04:31 UTC: 6,666 snapshots, 30,834 outcomes seen, 30,591 settled.
Scored: 2,796 settled outcomes in 1,655 events (outcomes on the same price at the same time, or in one question, count as one event: they rise and fall together).
15 minutes before the end, 2,322 outcomes in 1,514 events: the market's Brier score 0.084 (0 is perfect; always saying the average scores 0.250); the yardstick's 0.090 against the market's 0.084 on the same 2,318 outcomes: the market was closer by 0.006 (90% range 0.004 to 0.008).
1 hour before the end, 887 outcomes in 409 events: the market's Brier score 0.056 (0 is perfect; always saying the average scores 0.250); the yardstick's 0.063 against the market's 0.056 on the same 884 outcomes: the market was closer by 0.007 (90% range 0.004 to 0.009).
6 hours before the end, 667 outcomes in 389 events: the market's Brier score 0.102 (0 is perfect; always saying the average scores 0.250); the yardstick's 0.109 against the market's 0.103 on the same 664 outcomes: the market was closer by 0.006 (90% range 0.003 to 0.009).
24 hours before the end, 182 outcomes in 54 events: the market's Brier score 0.089 (0 is perfect; always saying the average scores 0.250); the yardstick's 0.089 against the market's 0.090 on the same 179 outcomes: the yardstick was closer by 0.002 (90% range -0.002 to 0.006), so neither is clearly better.
1 hour before the end, when the market said:
  0% to 10%, it happened 1% of the time (311 outcomes, 3% said on average)
  10% to 20%, it happened 14% of the time (42 outcomes, 15% said on average)
  20% to 30%, it happened 15% of the time (34 outcomes, 25% said on average)
  30% to 40%, it happened 28% of the time (29 outcomes, 35% said on average)
  40% to 50%, it happened 62% of the time (21 outcomes, 46% said on average)
  50% to 60%, it happened 67% of the time (30 outcomes, 54% said on average)
  60% to 70%, it happened 54% of the time (26 outcomes, 66% said on average)
  70% to 80%, it happened 89% of the time (27 outcomes, 76% said on average)
  80% to 90%, it happened 82% of the time (33 outcomes, 85% said on average)
  90% to 100%, it happened 99% of the time (334 outcomes, 97% said on average)
Buying whichever side the yardstick called at least 5 points cheaper than its best offer, $10 a time, held to the end, after Cabbge's fee and Hyperliquid's settlement fee:
  15 minutes before the end: 403 trades, 169 paid, -$230.79 on $4030.00 (-5.7%; 90% range -17.9% to +7.6%). 248 more signals had too little at the best offer.
  1 hour before the end: 68 trades, 25 paid, -$222.17 on $680.00 (-32.7%; 90% range -55.0% to -13.4%). 81 more signals had too little at the best offer.
  6 hours before the end: 102 trades, 54 paid, -$260.01 on $1020.00 (-25.5%; 90% range -39.2% to -10.8%). 23 more signals had too little at the best offer.
  24 hours before the end: 4 trades, 3 paid, $18.90 on $40.00 (+47.2%; 90% range -34.4% to +128.9%). 5 more signals had too little at the best offer.
4 moments were tried: the best of them looks better than it is. The yardstick is a driftless walk at the last week's volatility; it knows nothing of news, funding or the settling window. A gap is a question, not a trade.
Cabbge's reading of the rules gave Hyperliquid's own result on all 161 outcomes where Hyperliquid said the settling price.
2,098 settled ranges not scored: a range pays in proportion, not all or nothing.

The whole report, with every trade of the gap rule: data/report.json
```

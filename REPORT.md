# What the record says

Made 2026-12-08 08:02 UTC by `node cabbge-bot.mjs --outcomes-report data`. A record is the past, not the future.

```
Recorded 2026-11-30 12:40 UTC to 2026-12-08 08:01 UTC: 2,167 snapshots, 9,837 outcomes seen, 9,671 settled.
Scored: 579 settled outcomes in 452 events (outcomes on the same price at the same time, or in one question, count as one event: they rise and fall together).
15 minutes before the end, 494 outcomes in 402 events: the market's Brier score 0.099 (0 is perfect; always saying the average scores 0.247); the yardstick's 0.103 against the market's 0.099 on the same 493 outcomes: the market was closer by 0.004 (90% range -0.001 to 0.008), so neither is clearly better.
1 hour before the end, 205 outcomes in 121 events: the market's Brier score 0.049 (0 is perfect; always saying the average scores 0.247); the yardstick's 0.051 against the market's 0.049 on the same 205 outcomes: the market was closer by 0.003 (90% range -0.001 to 0.006), so neither is clearly better.
6 hours before the end, 186 outcomes in 122 events: the market's Brier score 0.089 (0 is perfect; always saying the average scores 0.248); the yardstick's 0.089 against the market's 0.089 on the same 186 outcomes: the market was closer by 0.001 (90% range -0.005 to 0.006), so neither is clearly better.
24 hours before the end, 52 outcomes in 17 events: the market's Brier score 0.110 (0 is perfect; always saying the average scores 0.250); the yardstick's 0.106 against the market's 0.110 on the same 52 outcomes: the yardstick was closer by 0.003, over too few events to judge.
1 hour before the end, when the market said:
  0% to 10%, it happened 0% of the time (86 outcomes, 2% said on average)
  10% to 20%, it happened 22% of the time (9 outcomes, 15% said on average)
  20% to 30%, it happened 43% of the time (7 outcomes, 26% said on average)
  30% to 40%, it happened 0% of the time (7 outcomes, 35% said on average)
  40% to 50%, it happened 33% of the time (6 outcomes, 48% said on average)
  50% to 60%, it happened 67% of the time (9 outcomes, 52% said on average)
  90% to 100%, it happened 100% of the time (73 outcomes, 98% said on average)
Buying whichever side the yardstick called at least 5 points cheaper than its best offer, $10 a time, held to the end, after Cabbge's fee and Hyperliquid's settlement fee:
  15 minutes before the end: 99 trades, 46 paid, $14.63 on $990.00 (+1.5%; 90% range -20.7% to +27.5%). 57 more signals had too little at the best offer.
  1 hour before the end: 9 trades, 3 paid, -$53.42 on $90.00 (-59.4%; 90% range -88.3% to -29.1%). 11 more signals had too little at the best offer.
  6 hours before the end: 35 trades, 20 paid, -$35.18 on $350.00 (-10.1%; 90% range -39.0% to +18.9%). 2 more signals had too little at the best offer.
4 moments were tried: the best of them looks better than it is. The yardstick is a driftless walk at the last week's volatility; it knows nothing of news, funding or the settling window. A gap is a question, not a trade.
Cabbge's reading of the rules gave Hyperliquid's own result on all 56 outcomes where Hyperliquid said the settling price.
544 settled ranges not scored: a range pays in proportion, not all or nothing.

The whole report, with every trade of the gap rule: data/report.json
```

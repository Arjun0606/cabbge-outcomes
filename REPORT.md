# What the record says

Made 2026-12-03 04:47 UTC by `node cabbge-bot.mjs --outcomes-report data`. A record is the past, not the future.

```
Recorded 2026-11-30 12:40 UTC to 2026-12-03 04:46 UTC: 730 snapshots, 3,286 outcomes seen, 3,129 settled.
Scored: 185 settled outcomes in 152 events (outcomes on the same price at the same time, or in one question, count as one event: they rise and fall together).
15 minutes before the end, 164 outcomes in 138 events: the market's Brier score 0.128 (0 is perfect; always saying the average scores 0.249); the yardstick's 0.127 against the market's 0.128 on the same 164 outcomes: the yardstick was closer by 0.001 (90% range -0.008 to 0.009), so neither is clearly better.
1 hour before the end, 69 outcomes in 44 events: the market's Brier score 0.043 (0 is perfect; always saying the average scores 0.250); the yardstick's 0.042 against the market's 0.043 on the same 69 outcomes: the yardstick was closer by 0.001 (90% range -0.001 to 0.003), so neither is clearly better.
6 hours before the end, 50 outcomes in 34 events: the market's Brier score 0.083 (0 is perfect; always saying the average scores 0.250); the yardstick's 0.079 against the market's 0.083 on the same 50 outcomes: the yardstick was closer by 0.004 (90% range -0.001 to 0.011), so neither is clearly better.
24 hours before the end, 6 outcomes in 2 events: the market's Brier score 0.001 (0 is perfect; always saying the average scores 0.000); the yardstick's 0.001 against the market's 0.001 on the same 6 outcomes: the market was closer by 0.000, over too few events to judge.
1 hour before the end, when the market said:
  0% to 10%, it happened 0% of the time (28 outcomes, 2% said on average)
  90% to 100%, it happened 100% of the time (28 outcomes, 97% said on average)
Buying whichever side the yardstick called at least 5 points cheaper than its best offer, $10 a time, held to the end, after Cabbge's fee and Hyperliquid's settlement fee:
  15 minutes before the end: 27 trades, 12 paid, $59.56 on $270.00 (+22.1%; 90% range -31.6% to +77.7%). 23 more signals had too little at the best offer.
  1 hour before the end: 1 trade, 0 paid, -$10.00 on $10.00 (-100.0%). 1 more signal had too little at the best offer.
  6 hours before the end: 3 trades, 3 paid, $39.38 on $30.00 (+131.3%; 90% range +17.2% to +245.3%).
4 moments were tried: the best of them looks better than it is. The yardstick is a driftless walk at the last week's volatility; it knows nothing of news, funding or the settling window. A gap is a question, not a trade.
Cabbge's reading of the rules gave Hyperliquid's own result on all 14 outcomes where Hyperliquid said the settling price.
49 settled ranges not scored: a range pays in proportion, not all or nothing.

The whole report, with every trade of the gap rule: data/report.json
```

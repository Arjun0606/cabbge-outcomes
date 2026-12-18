# What the record says

Made 2026-12-18 15:52 UTC by `node cabbge-bot.mjs --outcomes-report data`. A record is the past, not the future.

```
Recorded 2026-11-30 12:40 UTC to 2026-12-18 15:51 UTC: 5,115 snapshots, 23,173 outcomes seen, 23,005 settled.
Scored: 1,784 settled outcomes in 1,193 events (outcomes on the same price at the same time, or in one question, count as one event: they rise and fall together).
15 minutes before the end, 1,476 outcomes in 1,084 events: the market's Brier score 0.087 (0 is perfect; always saying the average scores 0.250); the yardstick's 0.089 against the market's 0.087 on the same 1,472 outcomes: the market was closer by 0.002 (90% range -0.001 to 0.005), so neither is clearly better.
1 hour before the end, 622 outcomes in 306 events: the market's Brier score 0.058 (0 is perfect; always saying the average scores 0.250); the yardstick's 0.063 against the market's 0.058 on the same 619 outcomes: the market was closer by 0.005 (90% range 0.002 to 0.008).
6 hours before the end, 490 outcomes in 295 events: the market's Brier score 0.110 (0 is perfect; always saying the average scores 0.250); the yardstick's 0.116 against the market's 0.110 on the same 487 outcomes: the market was closer by 0.005 (90% range 0.002 to 0.009).
24 hours before the end, 129 outcomes in 39 events: the market's Brier score 0.095 (0 is perfect; always saying the average scores 0.236); the yardstick's 0.093 against the market's 0.097 on the same 126 outcomes: the yardstick was closer by 0.004 (90% range 0.001 to 0.008).
1 hour before the end, when the market said:
  0% to 10%, it happened 0% of the time (227 outcomes, 3% said on average)
  10% to 20%, it happened 19% of the time (26 outcomes, 15% said on average)
  20% to 30%, it happened 21% of the time (24 outcomes, 25% said on average)
  30% to 40%, it happened 15% of the time (20 outcomes, 34% said on average)
  40% to 50%, it happened 50% of the time (14 outcomes, 46% said on average)
  50% to 60%, it happened 57% of the time (23 outcomes, 53% said on average)
  60% to 70%, it happened 45% of the time (22 outcomes, 66% said on average)
  70% to 80%, it happened 83% of the time (18 outcomes, 76% said on average)
  80% to 90%, it happened 77% of the time (26 outcomes, 86% said on average)
  90% to 100%, it happened 100% of the time (222 outcomes, 97% said on average)
Buying whichever side the yardstick called at least 5 points cheaper than its best offer, $10 a time, held to the end, after Cabbge's fee and Hyperliquid's settlement fee:
  15 minutes before the end: 272 trades, 133 paid, $194.74 on $2720.00 (+7.2%; 90% range -8.1% to +21.9%). 151 more signals had too little at the best offer.
  1 hour before the end: 46 trades, 21 paid, -$88.79 on $460.00 (-19.3%; 90% range -45.1% to +8.1%). 62 more signals had too little at the best offer.
  6 hours before the end: 81 trades, 45 paid, -$159.11 on $810.00 (-19.6%; 90% range -35.8% to -3.1%). 15 more signals had too little at the best offer.
  24 hours before the end: 2 trades, 2 paid, $24.51 on $20.00 (+122.6%; 90% range +31.2% to +213.9%). 4 more signals had too little at the best offer.
4 moments were tried: the best of them looks better than it is. The yardstick is a driftless walk at the last week's volatility; it knows nothing of news, funding or the settling window. A gap is a question, not a trade.
Cabbge's reading of the rules gave Hyperliquid's own result on all 126 outcomes where Hyperliquid said the settling price.
1,562 settled ranges not scored: a range pays in proportion, not all or nothing.

The whole report, with every trade of the gap rule: data/report.json
```

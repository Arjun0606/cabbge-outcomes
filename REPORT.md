# What the record says

Made 2026-12-17 16:02 UTC by `node cabbge-bot.mjs --outcomes-report data`. A record is the past, not the future.

```
Recorded 2026-11-30 12:40 UTC to 2026-12-17 16:01 UTC: 4,829 snapshots, 21,830 outcomes seen, 21,664 settled.
Scored: 1,596 settled outcomes in 1,111 events (outcomes on the same price at the same time, or in one question, count as one event: they rise and fall together).
15 minutes before the end, 1,317 outcomes in 1,012 events: the market's Brier score 0.090 (0 is perfect; always saying the average scores 0.250); the yardstick's 0.093 against the market's 0.091 on the same 1,313 outcomes: the market was closer by 0.002 (90% range -0.001 to 0.005), so neither is clearly better.
1 hour before the end, 584 outcomes in 291 events: the market's Brier score 0.057 (0 is perfect; always saying the average scores 0.249); the yardstick's 0.063 against the market's 0.057 on the same 581 outcomes: the market was closer by 0.006 (90% range 0.003 to 0.009).
6 hours before the end, 455 outcomes in 275 events: the market's Brier score 0.114 (0 is perfect; always saying the average scores 0.250); the yardstick's 0.121 against the market's 0.115 on the same 452 outcomes: the market was closer by 0.006 (90% range 0.002 to 0.010).
24 hours before the end, 116 outcomes in 36 events: the market's Brier score 0.101 (0 is perfect; always saying the average scores 0.233); the yardstick's 0.100 against the market's 0.104 on the same 113 outcomes: the yardstick was closer by 0.004 (90% range 0.000 to 0.008).
1 hour before the end, when the market said:
  0% to 10%, it happened 0% of the time (217 outcomes, 3% said on average)
  10% to 20%, it happened 21% of the time (24 outcomes, 15% said on average)
  20% to 30%, it happened 22% of the time (23 outcomes, 25% said on average)
  30% to 40%, it happened 11% of the time (18 outcomes, 34% said on average)
  40% to 50%, it happened 46% of the time (13 outcomes, 46% said on average)
  50% to 60%, it happened 59% of the time (22 outcomes, 53% said on average)
  60% to 70%, it happened 45% of the time (20 outcomes, 66% said on average)
  70% to 80%, it happened 83% of the time (18 outcomes, 76% said on average)
  80% to 90%, it happened 79% of the time (24 outcomes, 85% said on average)
  90% to 100%, it happened 100% of the time (205 outcomes, 97% said on average)
Buying whichever side the yardstick called at least 5 points cheaper than its best offer, $10 a time, held to the end, after Cabbge's fee and Hyperliquid's settlement fee:
  15 minutes before the end: 258 trades, 125 paid, $197.52 on $2580.00 (+7.7%; 90% range -7.8% to +23.0%). 140 more signals had too little at the best offer.
  1 hour before the end: 44 trades, 19 paid, -$90.73 on $440.00 (-20.6%; 90% range -47.3% to +6.1%). 62 more signals had too little at the best offer.
  6 hours before the end: 76 trades, 40 paid, -$168.39 on $760.00 (-22.2%; 90% range -39.3% to -3.4%). 15 more signals had too little at the best offer.
  24 hours before the end: 2 trades, 2 paid, $24.51 on $20.00 (+122.6%; 90% range +31.2% to +213.9%). 4 more signals had too little at the best offer.
4 moments were tried: the best of them looks better than it is. The yardstick is a driftless walk at the last week's volatility; it knows nothing of news, funding or the settling window. A gap is a question, not a trade.
Cabbge's reading of the rules gave Hyperliquid's own result on all 119 outcomes where Hyperliquid said the settling price.
1,471 settled ranges not scored: a range pays in proportion, not all or nothing.

The whole report, with every trade of the gap rule: data/report.json
```

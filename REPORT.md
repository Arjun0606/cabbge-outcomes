# What the record says

Made 2026-12-19 08:22 UTC by `node cabbge-bot.mjs --outcomes-report data`. A record is the past, not the future.

```
Recorded 2026-11-30 12:40 UTC to 2026-12-19 08:21 UTC: 5,311 snapshots, 24,190 outcomes seen, 23,970 settled.
Scored: 1,924 settled outcomes in 1,257 events (outcomes on the same price at the same time, or in one question, count as one event: they rise and fall together).
15 minutes before the end, 1,577 outcomes in 1,141 events: the market's Brier score 0.086 (0 is perfect; always saying the average scores 0.250); the yardstick's 0.089 against the market's 0.086 on the same 1,573 outcomes: the market was closer by 0.003 (90% range -0.000 to 0.006), so neither is clearly better.
1 hour before the end, 671 outcomes in 326 events: the market's Brier score 0.057 (0 is perfect; always saying the average scores 0.250); the yardstick's 0.062 against the market's 0.057 on the same 668 outcomes: the market was closer by 0.005 (90% range 0.002 to 0.008).
6 hours before the end, 532 outcomes in 315 events: the market's Brier score 0.105 (0 is perfect; always saying the average scores 0.250); the yardstick's 0.111 against the market's 0.106 on the same 529 outcomes: the market was closer by 0.005 (90% range 0.002 to 0.009).
24 hours before the end, 157 outcomes in 47 events: the market's Brier score 0.097 (0 is perfect; always saying the average scores 0.249); the yardstick's 0.097 against the market's 0.098 on the same 154 outcomes: the yardstick was closer by 0.002 (90% range -0.003 to 0.006), so neither is clearly better.
1 hour before the end, when the market said:
  0% to 10%, it happened 0% of the time (233 outcomes, 3% said on average)
  10% to 20%, it happened 19% of the time (27 outcomes, 15% said on average)
  20% to 30%, it happened 20% of the time (25 outcomes, 25% said on average)
  30% to 40%, it happened 14% of the time (21 outcomes, 34% said on average)
  40% to 50%, it happened 50% of the time (16 outcomes, 46% said on average)
  50% to 60%, it happened 58% of the time (24 outcomes, 53% said on average)
  60% to 70%, it happened 48% of the time (23 outcomes, 66% said on average)
  70% to 80%, it happened 84% of the time (19 outcomes, 76% said on average)
  80% to 90%, it happened 79% of the time (28 outcomes, 85% said on average)
  90% to 100%, it happened 100% of the time (255 outcomes, 97% said on average)
Buying whichever side the yardstick called at least 5 points cheaper than its best offer, $10 a time, held to the end, after Cabbge's fee and Hyperliquid's settlement fee:
  15 minutes before the end: 291 trades, 138 paid, $107.47 on $2910.00 (+3.7%; 90% range -10.8% to +18.2%). 158 more signals had too little at the best offer.
  1 hour before the end: 48 trades, 23 paid, -$80.68 on $480.00 (-16.8%; 90% range -42.3% to +8.6%). 64 more signals had too little at the best offer.
  6 hours before the end: 88 trades, 50 paid, -$168.13 on $880.00 (-19.1%; 90% range -34.4% to -3.0%). 16 more signals had too little at the best offer.
  24 hours before the end: 4 trades, 3 paid, $18.90 on $40.00 (+47.2%; 90% range -34.4% to +128.9%). 5 more signals had too little at the best offer.
4 moments were tried: the best of them looks better than it is. The yardstick is a driftless walk at the last week's volatility; it knows nothing of news, funding or the settling window. A gap is a question, not a trade.
Cabbge's reading of the rules gave Hyperliquid's own result on all 133 outcomes where Hyperliquid said the settling price.
1,635 settled ranges not scored: a range pays in proportion, not all or nothing.

The whole report, with every trade of the gap rule: data/report.json
```

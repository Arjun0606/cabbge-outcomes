# What the record says

Made 2026-12-19 20:17 UTC by `node cabbge-bot.mjs --outcomes-report data`. A record is the past, not the future.

```
Recorded 2026-11-30 12:40 UTC to 2026-12-19 20:16 UTC: 5,454 snapshots, 24,839 outcomes seen, 24,608 settled.
Scored: 1,964 settled outcomes in 1,290 events (outcomes on the same price at the same time, or in one question, count as one event: they rise and fall together).
15 minutes before the end, 1,612 outcomes in 1,174 events: the market's Brier score 0.086 (0 is perfect; always saying the average scores 0.250); the yardstick's 0.091 against the market's 0.086 on the same 1,608 outcomes: the market was closer by 0.004 (90% range 0.001 to 0.007).
1 hour before the end, 678 outcomes in 329 events: the market's Brier score 0.057 (0 is perfect; always saying the average scores 0.250); the yardstick's 0.062 against the market's 0.057 on the same 675 outcomes: the market was closer by 0.005 (90% range 0.002 to 0.008).
6 hours before the end, 532 outcomes in 315 events: the market's Brier score 0.105 (0 is perfect; always saying the average scores 0.250); the yardstick's 0.111 against the market's 0.106 on the same 529 outcomes: the market was closer by 0.005 (90% range 0.002 to 0.009).
24 hours before the end, 157 outcomes in 47 events: the market's Brier score 0.097 (0 is perfect; always saying the average scores 0.249); the yardstick's 0.097 against the market's 0.098 on the same 154 outcomes: the yardstick was closer by 0.002 (90% range -0.003 to 0.006), so neither is clearly better.
1 hour before the end, when the market said:
  0% to 10%, it happened 0% of the time (236 outcomes, 3% said on average)
  10% to 20%, it happened 17% of the time (29 outcomes, 15% said on average)
  20% to 30%, it happened 20% of the time (25 outcomes, 25% said on average)
  30% to 40%, it happened 14% of the time (21 outcomes, 34% said on average)
  40% to 50%, it happened 50% of the time (16 outcomes, 46% said on average)
  50% to 60%, it happened 58% of the time (24 outcomes, 53% said on average)
  60% to 70%, it happened 50% of the time (24 outcomes, 66% said on average)
  70% to 80%, it happened 85% of the time (20 outcomes, 76% said on average)
  80% to 90%, it happened 79% of the time (28 outcomes, 85% said on average)
  90% to 100%, it happened 100% of the time (255 outcomes, 97% said on average)
Buying whichever side the yardstick called at least 5 points cheaper than its best offer, $10 a time, held to the end, after Cabbge's fee and Hyperliquid's settlement fee:
  15 minutes before the end: 306 trades, 140 paid, $22.96 on $3060.00 (+0.8%; 90% range -13.1% to +15.0%). 169 more signals had too little at the best offer.
  1 hour before the end: 50 trades, 23 paid, -$100.68 on $500.00 (-20.1%; 90% range -44.2% to +4.7%). 66 more signals had too little at the best offer.
  6 hours before the end: 88 trades, 50 paid, -$168.13 on $880.00 (-19.1%; 90% range -34.4% to -3.0%). 16 more signals had too little at the best offer.
  24 hours before the end: 4 trades, 3 paid, $18.90 on $40.00 (+47.2%; 90% range -34.4% to +128.9%). 5 more signals had too little at the best offer.
4 moments were tried: the best of them looks better than it is. The yardstick is a driftless walk at the last week's volatility; it knows nothing of news, funding or the settling window. A gap is a question, not a trade.
Cabbge's reading of the rules gave Hyperliquid's own result on all 133 outcomes where Hyperliquid said the settling price.
1,680 settled ranges not scored: a range pays in proportion, not all or nothing.

The whole report, with every trade of the gap rule: data/report.json
```

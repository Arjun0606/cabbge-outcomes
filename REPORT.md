# What the record says

Made 2026-12-22 10:17 UTC by `node cabbge-bot.mjs --outcomes-report data`. A record is the past, not the future.

```
Recorded 2026-11-30 12:40 UTC to 2026-12-22 10:16 UTC: 6,159 snapshots, 28,326 outcomes seen, 28,086 settled.
Scored: 2,411 settled outcomes in 1,496 events (outcomes on the same price at the same time, or in one question, count as one event: they rise and fall together).
15 minutes before the end, 1,996 outcomes in 1,368 events: the market's Brier score 0.087 (0 is perfect; always saying the average scores 0.250); the yardstick's 0.093 against the market's 0.087 on the same 1,992 outcomes: the market was closer by 0.006 (90% range 0.004 to 0.009).
1 hour before the end, 786 outcomes in 380 events: the market's Brier score 0.054 (0 is perfect; always saying the average scores 0.250); the yardstick's 0.062 against the market's 0.055 on the same 783 outcomes: the market was closer by 0.007 (90% range 0.005 to 0.010).
6 hours before the end, 605 outcomes in 359 events: the market's Brier score 0.104 (0 is perfect; always saying the average scores 0.250); the yardstick's 0.111 against the market's 0.104 on the same 602 outcomes: the market was closer by 0.006 (90% range 0.003 to 0.010).
24 hours before the end, 176 outcomes in 52 events: the market's Brier score 0.092 (0 is perfect; always saying the average scores 0.250); the yardstick's 0.092 against the market's 0.094 on the same 173 outcomes: the yardstick was closer by 0.002 (90% range -0.002 to 0.006), so neither is clearly better.
1 hour before the end, when the market said:
  0% to 10%, it happened 0% of the time (280 outcomes, 3% said on average)
  10% to 20%, it happened 15% of the time (40 outcomes, 15% said on average)
  20% to 30%, it happened 16% of the time (32 outcomes, 25% said on average)
  30% to 40%, it happened 20% of the time (25 outcomes, 34% said on average)
  40% to 50%, it happened 53% of the time (17 outcomes, 46% said on average)
  50% to 60%, it happened 66% of the time (29 outcomes, 54% said on average)
  60% to 70%, it happened 52% of the time (25 outcomes, 66% said on average)
  70% to 80%, it happened 88% of the time (26 outcomes, 76% said on average)
  80% to 90%, it happened 79% of the time (29 outcomes, 85% said on average)
  90% to 100%, it happened 100% of the time (283 outcomes, 97% said on average)
Buying whichever side the yardstick called at least 5 points cheaper than its best offer, $10 a time, held to the end, after Cabbge's fee and Hyperliquid's settlement fee:
  15 minutes before the end: 373 trades, 154 paid, -$174.44 on $3730.00 (-4.7%; 90% range -17.8% to +8.9%). 219 more signals had too little at the best offer.
  1 hour before the end: 65 trades, 25 paid, -$192.17 on $650.00 (-29.6%; 90% range -49.7% to -5.6%). 77 more signals had too little at the best offer.
  6 hours before the end: 101 trades, 53 paid, -$261.35 on $1010.00 (-25.9%; 90% range -39.0% to -11.2%). 23 more signals had too little at the best offer.
  24 hours before the end: 4 trades, 3 paid, $18.90 on $40.00 (+47.2%; 90% range -34.4% to +128.9%). 5 more signals had too little at the best offer.
4 moments were tried: the best of them looks better than it is. The yardstick is a driftless walk at the last week's volatility; it knows nothing of news, funding or the settling window. A gap is a question, not a trade.
Cabbge's reading of the rules gave Hyperliquid's own result on all 154 outcomes where Hyperliquid said the settling price.
1,932 settled ranges not scored: a range pays in proportion, not all or nothing.

The whole report, with every trade of the gap rule: data/report.json
```

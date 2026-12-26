# What the record says

Made 2026-12-26 21:47 UTC by `node cabbge-bot.mjs --outcomes-report data`. A record is the past, not the future.

```
Recorded 2026-11-30 12:40 UTC to 2026-12-26 21:46 UTC: 7,449 snapshots, 34,592 outcomes seen, 34,390 settled.
Scored: 3,404 settled outcomes in 1,880 events (outcomes on the same price at the same time, or in one question, count as one event: they rise and fall together).
15 minutes before the end, 2,846 outcomes in 1,721 events: the market's Brier score 0.080 (0 is perfect; always saying the average scores 0.250); the yardstick's 0.087 against the market's 0.080 on the same 2,842 outcomes: the market was closer by 0.007 (90% range 0.005 to 0.009).
1 hour before the end, 1,129 outcomes in 471 events: the market's Brier score 0.050 (0 is perfect; always saying the average scores 0.249); the yardstick's 0.056 against the market's 0.050 on the same 1,126 outcomes: the market was closer by 0.006 (90% range 0.004 to 0.008).
6 hours before the end, 864 outcomes in 445 events: the market's Brier score 0.092 (0 is perfect; always saying the average scores 0.249); the yardstick's 0.098 against the market's 0.092 on the same 861 outcomes: the market was closer by 0.006 (90% range 0.004 to 0.008).
24 hours before the end, 227 outcomes in 66 events: the market's Brier score 0.083 (0 is perfect; always saying the average scores 0.248); the yardstick's 0.083 against the market's 0.084 on the same 224 outcomes: the yardstick was closer by 0.001 (90% range -0.003 to 0.005), so neither is clearly better.
1 hour before the end, when the market said:
  0% to 10%, it happened 1% of the time (392 outcomes, 3% said on average)
  10% to 20%, it happened 15% of the time (46 outcomes, 15% said on average)
  20% to 30%, it happened 21% of the time (39 outcomes, 25% said on average)
  30% to 40%, it happened 24% of the time (33 outcomes, 35% said on average)
  40% to 50%, it happened 59% of the time (22 outcomes, 46% said on average)
  50% to 60%, it happened 65% of the time (31 outcomes, 54% said on average)
  60% to 70%, it happened 57% of the time (28 outcomes, 66% said on average)
  70% to 80%, it happened 88% of the time (34 outcomes, 76% said on average)
  80% to 90%, it happened 82% of the time (38 outcomes, 85% said on average)
  90% to 100%, it happened 100% of the time (466 outcomes, 97% said on average)
Buying whichever side the yardstick called at least 5 points cheaper than its best offer, $10 a time, held to the end, after Cabbge's fee and Hyperliquid's settlement fee:
  15 minutes before the end: 456 trades, 180 paid, -$461.90 on $4560.00 (-10.1%; 90% range -21.3% to +2.2%). 330 more signals had too little at the best offer.
  1 hour before the end: 86 trades, 29 paid, -$24.80 on $860.00 (-2.9%; 90% range -47.4% to +59.2%). 103 more signals had too little at the best offer.
  6 hours before the end: 119 trades, 62 paid, -$280.30 on $1190.00 (-23.6%; 90% range -38.0% to -8.9%). 35 more signals had too little at the best offer.
  24 hours before the end: 6 trades, 3 paid, -$1.10 on $60.00 (-1.8%; 90% range -76.0% to +106.8%). 10 more signals had too little at the best offer.
4 moments were tried: the best of them looks better than it is. The yardstick is a driftless walk at the last week's volatility; it knows nothing of news, funding or the settling window. A gap is a question, not a trade.
Cabbge's reading of the rules gave Hyperliquid's own result on all 182 outcomes where Hyperliquid said the settling price.
2,362 settled ranges not scored: a range pays in proportion, not all or nothing.

The whole report, with every trade of the gap rule: data/report.json
```

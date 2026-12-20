# What the record says

Made 2026-12-20 21:21 UTC by `node cabbge-bot.mjs --outcomes-report data`. A record is the past, not the future.

```
Recorded 2026-11-30 12:40 UTC to 2026-12-20 21:19 UTC: 5,744 snapshots, 26,253 outcomes seen, 26,000 settled.
Scored: 2,125 settled outcomes in 1,370 events (outcomes on the same price at the same time, or in one question, count as one event: they rise and fall together).
15 minutes before the end, 1,752 outcomes in 1,246 events: the market's Brier score 0.084 (0 is perfect; always saying the average scores 0.250); the yardstick's 0.091 against the market's 0.084 on the same 1,748 outcomes: the market was closer by 0.007 (90% range 0.004 to 0.009).
1 hour before the end, 716 outcomes in 353 events: the market's Brier score 0.056 (0 is perfect; always saying the average scores 0.250); the yardstick's 0.064 against the market's 0.056 on the same 713 outcomes: the market was closer by 0.007 (90% range 0.004 to 0.010).
6 hours before the end, 556 outcomes in 335 events: the market's Brier score 0.105 (0 is perfect; always saying the average scores 0.250); the yardstick's 0.112 against the market's 0.106 on the same 553 outcomes: the market was closer by 0.007 (90% range 0.003 to 0.010).
24 hours before the end, 157 outcomes in 47 events: the market's Brier score 0.097 (0 is perfect; always saying the average scores 0.249); the yardstick's 0.097 against the market's 0.098 on the same 154 outcomes: the yardstick was closer by 0.002 (90% range -0.003 to 0.006), so neither is clearly better.
1 hour before the end, when the market said:
  0% to 10%, it happened 0% of the time (248 outcomes, 3% said on average)
  10% to 20%, it happened 14% of the time (36 outcomes, 15% said on average)
  20% to 30%, it happened 20% of the time (25 outcomes, 25% said on average)
  30% to 40%, it happened 17% of the time (24 outcomes, 34% said on average)
  40% to 50%, it happened 50% of the time (16 outcomes, 46% said on average)
  50% to 60%, it happened 64% of the time (28 outcomes, 54% said on average)
  60% to 70%, it happened 50% of the time (24 outcomes, 66% said on average)
  70% to 80%, it happened 87% of the time (23 outcomes, 76% said on average)
  80% to 90%, it happened 79% of the time (29 outcomes, 85% said on average)
  90% to 100%, it happened 100% of the time (263 outcomes, 97% said on average)
Buying whichever side the yardstick called at least 5 points cheaper than its best offer, $10 a time, held to the end, after Cabbge's fee and Hyperliquid's settlement fee:
  15 minutes before the end: 340 trades, 143 paid, -$211.21 on $3400.00 (-6.2%; 90% range -19.1% to +6.7%). 201 more signals had too little at the best offer.
  1 hour before the end: 58 trades, 23 paid, -$180.68 on $580.00 (-31.2%; 90% range -53.5% to -9.5%). 76 more signals had too little at the best offer.
  6 hours before the end: 95 trades, 51 paid, -$225.70 on $950.00 (-23.8%; 90% range -39.1% to -8.5%). 22 more signals had too little at the best offer.
  24 hours before the end: 4 trades, 3 paid, $18.90 on $40.00 (+47.2%; 90% range -34.4% to +128.9%). 5 more signals had too little at the best offer.
4 moments were tried: the best of them looks better than it is. The yardstick is a driftless walk at the last week's volatility; it knows nothing of news, funding or the settling window. A gap is a question, not a trade.
Cabbge's reading of the rules gave Hyperliquid's own result on all 140 outcomes where Hyperliquid said the settling price.
1,777 settled ranges not scored: a range pays in proportion, not all or nothing.

The whole report, with every trade of the gap rule: data/report.json
```

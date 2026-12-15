# What the record says

Made 2026-12-15 18:12 UTC by `node cabbge-bot.mjs --outcomes-report data`. A record is the past, not the future.

```
Recorded 2026-11-30 12:40 UTC to 2026-12-15 18:11 UTC: 4,279 snapshots, 19,307 outcomes seen, 19,143 settled.
Scored: 1,340 settled outcomes in 958 events (outcomes on the same price at the same time, or in one question, count as one event: they rise and fall together).
15 minutes before the end, 1,110 outcomes in 874 events: the market's Brier score 0.091 (0 is perfect; always saying the average scores 0.249); the yardstick's 0.093 against the market's 0.091 on the same 1,106 outcomes: the market was closer by 0.002 (90% range -0.002 to 0.006), so neither is clearly better.
1 hour before the end, 500 outcomes in 253 events: the market's Brier score 0.060 (0 is perfect; always saying the average scores 0.248); the yardstick's 0.066 against the market's 0.060 on the same 497 outcomes: the market was closer by 0.006 (90% range 0.002 to 0.009).
6 hours before the end, 398 outcomes in 241 events: the market's Brier score 0.115 (0 is perfect; always saying the average scores 0.248); the yardstick's 0.123 against the market's 0.116 on the same 395 outcomes: the market was closer by 0.007 (90% range 0.003 to 0.012).
24 hours before the end, 110 outcomes in 34 events: the market's Brier score 0.101 (0 is perfect; always saying the average scores 0.236); the yardstick's 0.100 against the market's 0.104 on the same 107 outcomes: the yardstick was closer by 0.004 (90% range 0.001 to 0.009).
1 hour before the end, when the market said:
  0% to 10%, it happened 0% of the time (190 outcomes, 2% said on average)
  10% to 20%, it happened 22% of the time (23 outcomes, 15% said on average)
  20% to 30%, it happened 24% of the time (21 outcomes, 25% said on average)
  30% to 40%, it happened 0% of the time (14 outcomes, 34% said on average)
  40% to 50%, it happened 45% of the time (11 outcomes, 46% said on average)
  50% to 60%, it happened 57% of the time (21 outcomes, 53% said on average)
  60% to 70%, it happened 47% of the time (17 outcomes, 66% said on average)
  70% to 80%, it happened 75% of the time (12 outcomes, 75% said on average)
  80% to 90%, it happened 75% of the time (20 outcomes, 86% said on average)
  90% to 100%, it happened 99% of the time (171 outcomes, 97% said on average)
Buying whichever side the yardstick called at least 5 points cheaper than its best offer, $10 a time, held to the end, after Cabbge's fee and Hyperliquid's settlement fee:
  15 minutes before the end: 233 trades, 110 paid, $98.52 on $2330.00 (+4.2%; 90% range -11.0% to +21.5%). 131 more signals had too little at the best offer.
  1 hour before the end: 38 trades, 16 paid, -$67.31 on $380.00 (-17.7%; 90% range -47.9% to +14.7%). 62 more signals had too little at the best offer.
  6 hours before the end: 67 trades, 32 paid, -$176.88 on $670.00 (-26.4%; 90% range -45.0% to -6.2%). 15 more signals had too little at the best offer.
  24 hours before the end: 2 trades, 2 paid, $24.51 on $20.00 (+122.6%; 90% range +31.2% to +213.9%). 4 more signals had too little at the best offer.
4 moments were tried: the best of them looks better than it is. The yardstick is a driftless walk at the last week's volatility; it knows nothing of news, funding or the settling window. A gap is a question, not a trade.
Cabbge's reading of the rules gave Hyperliquid's own result on all 105 outcomes where Hyperliquid said the settling price.
1,283 settled ranges not scored: a range pays in proportion, not all or nothing.

The whole report, with every trade of the gap rule: data/report.json
```

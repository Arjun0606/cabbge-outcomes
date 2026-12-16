# What the record says

Made 2026-12-16 14:22 UTC by `node cabbge-bot.mjs --outcomes-report data`. A record is the past, not the future.

```
Recorded 2026-11-30 12:40 UTC to 2026-12-16 14:21 UTC: 4,521 snapshots, 20,404 outcomes seen, 20,240 settled.
Scored: 1,458 settled outcomes in 1,031 events (outcomes on the same price at the same time, or in one question, count as one event: they rise and fall together).
15 minutes before the end, 1,209 outcomes in 941 events: the market's Brier score 0.090 (0 is perfect; always saying the average scores 0.249); the yardstick's 0.092 against the market's 0.090 on the same 1,205 outcomes: the market was closer by 0.002 (90% range -0.001 to 0.006), so neither is clearly better.
1 hour before the end, 537 outcomes in 272 events: the market's Brier score 0.058 (0 is perfect; always saying the average scores 0.249); the yardstick's 0.064 against the market's 0.058 on the same 534 outcomes: the market was closer by 0.006 (90% range 0.002 to 0.009).
6 hours before the end, 423 outcomes in 257 events: the market's Brier score 0.116 (0 is perfect; always saying the average scores 0.249); the yardstick's 0.124 against the market's 0.117 on the same 420 outcomes: the market was closer by 0.007 (90% range 0.002 to 0.011).
24 hours before the end, 110 outcomes in 34 events: the market's Brier score 0.101 (0 is perfect; always saying the average scores 0.236); the yardstick's 0.100 against the market's 0.104 on the same 107 outcomes: the yardstick was closer by 0.004 (90% range 0.001 to 0.009).
1 hour before the end, when the market said:
  0% to 10%, it happened 0% of the time (205 outcomes, 3% said on average)
  10% to 20%, it happened 22% of the time (23 outcomes, 15% said on average)
  20% to 30%, it happened 22% of the time (23 outcomes, 25% said on average)
  30% to 40%, it happened 7% of the time (15 outcomes, 34% said on average)
  40% to 50%, it happened 42% of the time (12 outcomes, 46% said on average)
  50% to 60%, it happened 59% of the time (22 outcomes, 53% said on average)
  60% to 70%, it happened 47% of the time (17 outcomes, 66% said on average)
  70% to 80%, it happened 77% of the time (13 outcomes, 76% said on average)
  80% to 90%, it happened 77% of the time (22 outcomes, 85% said on average)
  90% to 100%, it happened 99% of the time (185 outcomes, 97% said on average)
Buying whichever side the yardstick called at least 5 points cheaper than its best offer, $10 a time, held to the end, after Cabbge's fee and Hyperliquid's settlement fee:
  15 minutes before the end: 244 trades, 114 paid, $128.52 on $2440.00 (+5.3%; 90% range -10.6% to +21.3%). 133 more signals had too little at the best offer.
  1 hour before the end: 38 trades, 16 paid, -$67.31 on $380.00 (-17.7%; 90% range -47.9% to +14.7%). 62 more signals had too little at the best offer.
  6 hours before the end: 70 trades, 34 paid, -$179.59 on $700.00 (-25.7%; 90% range -43.6% to -6.6%). 15 more signals had too little at the best offer.
  24 hours before the end: 2 trades, 2 paid, $24.51 on $20.00 (+122.6%; 90% range +31.2% to +213.9%). 4 more signals had too little at the best offer.
4 moments were tried: the best of them looks better than it is. The yardstick is a driftless walk at the last week's volatility; it knows nothing of news, funding or the settling window. A gap is a question, not a trade.
Cabbge's reading of the rules gave Hyperliquid's own result on all 112 outcomes where Hyperliquid said the settling price.
1,365 settled ranges not scored: a range pays in proportion, not all or nothing.

The whole report, with every trade of the gap rule: data/report.json
```

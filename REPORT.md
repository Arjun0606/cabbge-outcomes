# What the record says

Made 2026-12-14 20:12 UTC by `node cabbge-bot.mjs --outcomes-report data`. A record is the past, not the future.

```
Recorded 2026-11-30 12:40 UTC to 2026-12-14 20:11 UTC: 4,015 snapshots, 18,110 outcomes seen, 17,946 settled.
Scored: 1,213 settled outcomes in 878 events (outcomes on the same price at the same time, or in one question, count as one event: they rise and fall together).
15 minutes before the end, 1,005 outcomes in 796 events: the market's Brier score 0.093 (0 is perfect; always saying the average scores 0.249); the yardstick's 0.097 against the market's 0.094 on the same 1,001 outcomes: the market was closer by 0.003 (90% range -0.001 to 0.007), so neither is clearly better.
1 hour before the end, 461 outcomes in 234 events: the market's Brier score 0.060 (0 is perfect; always saying the average scores 0.250); the yardstick's 0.067 against the market's 0.061 on the same 458 outcomes: the market was closer by 0.006 (90% range 0.003 to 0.010).
6 hours before the end, 365 outcomes in 223 events: the market's Brier score 0.111 (0 is perfect; always saying the average scores 0.249); the yardstick's 0.119 against the market's 0.112 on the same 362 outcomes: the market was closer by 0.007 (90% range 0.002 to 0.012).
24 hours before the end, 98 outcomes in 30 events: the market's Brier score 0.100 (0 is perfect; always saying the average scores 0.235); the yardstick's 0.099 against the market's 0.103 on the same 95 outcomes: the yardstick was closer by 0.004 (90% range -0.000 to 0.009), so neither is clearly better.
1 hour before the end, when the market said:
  0% to 10%, it happened 0% of the time (162 outcomes, 3% said on average)
  10% to 20%, it happened 23% of the time (22 outcomes, 15% said on average)
  20% to 30%, it happened 25% of the time (20 outcomes, 25% said on average)
  30% to 40%, it happened 0% of the time (14 outcomes, 34% said on average)
  40% to 50%, it happened 50% of the time (10 outcomes, 47% said on average)
  50% to 60%, it happened 57% of the time (21 outcomes, 53% said on average)
  60% to 70%, it happened 50% of the time (16 outcomes, 66% said on average)
  70% to 80%, it happened 75% of the time (12 outcomes, 75% said on average)
  80% to 90%, it happened 83% of the time (18 outcomes, 86% said on average)
  90% to 100%, it happened 99% of the time (166 outcomes, 97% said on average)
Buying whichever side the yardstick called at least 5 points cheaper than its best offer, $10 a time, held to the end, after Cabbge's fee and Hyperliquid's settlement fee:
  15 minutes before the end: 220 trades, 100 paid, $37.52 on $2200.00 (+1.7%; 90% range -15.2% to +19.0%). 125 more signals had too little at the best offer.
  1 hour before the end: 36 trades, 14 paid, -$71.02 on $360.00 (-19.7%; 90% range -49.8% to +14.4%). 62 more signals had too little at the best offer.
  6 hours before the end: 65 trades, 30 paid, -$181.57 on $650.00 (-27.9%; 90% range -47.3% to -6.3%). 15 more signals had too little at the best offer.
  24 hours before the end: 2 trades, 2 paid, $24.51 on $20.00 (+122.6%; 90% range +31.2% to +213.9%). 4 more signals had too little at the best offer.
4 moments were tried: the best of them looks better than it is. The yardstick is a driftless walk at the last week's volatility; it knows nothing of news, funding or the settling window. A gap is a question, not a trade.
Cabbge's reading of the rules gave Hyperliquid's own result on all 98 outcomes where Hyperliquid said the settling price.
1,195 settled ranges not scored: a range pays in proportion, not all or nothing.

The whole report, with every trade of the gap rule: data/report.json
```

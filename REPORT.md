# What the record says

Made 2026-12-13 10:17 UTC by `node cabbge-bot.mjs --outcomes-report data`. A record is the past, not the future.

```
Recorded 2026-11-30 12:40 UTC to 2026-12-13 10:16 UTC: 3,608 snapshots, 16,293 outcomes seen, 16,132 settled.
Scored: 1,055 settled outcomes in 773 events (outcomes on the same price at the same time, or in one question, count as one event: they rise and fall together).
15 minutes before the end, 873 outcomes in 697 events: the market's Brier score 0.095 (0 is perfect; always saying the average scores 0.249); the yardstick's 0.097 against the market's 0.095 on the same 869 outcomes: the market was closer by 0.002 (90% range -0.003 to 0.006), so neither is clearly better.
1 hour before the end, 408 outcomes in 211 events: the market's Brier score 0.058 (0 is perfect; always saying the average scores 0.250); the yardstick's 0.064 against the market's 0.059 on the same 405 outcomes: the market was closer by 0.005 (90% range 0.001 to 0.009).
6 hours before the end, 337 outcomes in 206 events: the market's Brier score 0.116 (0 is perfect; always saying the average scores 0.250); the yardstick's 0.121 against the market's 0.117 on the same 334 outcomes: the market was closer by 0.004 (90% range 0.000 to 0.009).
24 hours before the end, 91 outcomes in 29 events: the market's Brier score 0.100 (0 is perfect; always saying the average scores 0.234); the yardstick's 0.099 against the market's 0.103 on the same 88 outcomes: the yardstick was closer by 0.004 (90% range -0.000 to 0.010), so neither is clearly better.
1 hour before the end, when the market said:
  0% to 10%, it happened 0% of the time (144 outcomes, 2% said on average)
  10% to 20%, it happened 25% of the time (20 outcomes, 15% said on average)
  20% to 30%, it happened 31% of the time (16 outcomes, 25% said on average)
  30% to 40%, it happened 0% of the time (13 outcomes, 34% said on average)
  40% to 50%, it happened 43% of the time (7 outcomes, 47% said on average)
  50% to 60%, it happened 71% of the time (17 outcomes, 53% said on average)
  60% to 70%, it happened 42% of the time (12 outcomes, 66% said on average)
  70% to 80%, it happened 70% of the time (10 outcomes, 75% said on average)
  80% to 90%, it happened 87% of the time (15 outcomes, 86% said on average)
  90% to 100%, it happened 99% of the time (154 outcomes, 97% said on average)
Buying whichever side the yardstick called at least 5 points cheaper than its best offer, $10 a time, held to the end, after Cabbge's fee and Hyperliquid's settlement fee:
  15 minutes before the end: 195 trades, 91 paid, $43.43 on $1950.00 (+2.2%; 90% range -15.3% to +21.1%). 112 more signals had too little at the best offer.
  1 hour before the end: 27 trades, 13 paid, $5.98 on $270.00 (+2.2%; 90% range -37.7% to +40.1%). 56 more signals had too little at the best offer.
  6 hours before the end: 60 trades, 30 paid, -$131.57 on $600.00 (-21.9%; 90% range -42.2% to +0.9%). 12 more signals had too little at the best offer.
  24 hours before the end: 1 trade, 1 paid, $3.12 on $10.00 (+31.2%). 2 more signals had too little at the best offer.
4 moments were tried: the best of them looks better than it is. The yardstick is a driftless walk at the last week's volatility; it knows nothing of news, funding or the settling window. A gap is a question, not a trade.
Cabbge's reading of the rules gave Hyperliquid's own result on all 91 outcomes where Hyperliquid said the settling price.
1,059 settled ranges not scored: a range pays in proportion, not all or nothing.

The whole report, with every trade of the gap rule: data/report.json
```

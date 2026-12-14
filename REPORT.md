# What the record says

Made 2026-12-14 06:27 UTC by `node cabbge-bot.mjs --outcomes-report data`. A record is the past, not the future.

```
Recorded 2026-11-30 12:40 UTC to 2026-12-14 06:26 UTC: 3,850 snapshots, 17,351 outcomes seen, 17,191 settled.
Scored: 1,139 settled outcomes in 838 events (outcomes on the same price at the same time, or in one question, count as one event: they rise and fall together).
15 minutes before the end, 943 outcomes in 757 events: the market's Brier score 0.092 (0 is perfect; always saying the average scores 0.249); the yardstick's 0.096 against the market's 0.093 on the same 939 outcomes: the market was closer by 0.003 (90% range -0.001 to 0.007), so neither is clearly better.
1 hour before the end, 436 outcomes in 229 events: the market's Brier score 0.060 (0 is perfect; always saying the average scores 0.250); the yardstick's 0.068 against the market's 0.061 on the same 433 outcomes: the market was closer by 0.007 (90% range 0.003 to 0.011).
6 hours before the end, 353 outcomes in 222 events: the market's Brier score 0.114 (0 is perfect; always saying the average scores 0.250); the yardstick's 0.122 against the market's 0.115 on the same 350 outcomes: the market was closer by 0.007 (90% range 0.002 to 0.012).
24 hours before the end, 91 outcomes in 29 events: the market's Brier score 0.100 (0 is perfect; always saying the average scores 0.234); the yardstick's 0.099 against the market's 0.103 on the same 88 outcomes: the yardstick was closer by 0.004 (90% range -0.000 to 0.010), so neither is clearly better.
1 hour before the end, when the market said:
  0% to 10%, it happened 0% of the time (150 outcomes, 2% said on average)
  10% to 20%, it happened 24% of the time (21 outcomes, 15% said on average)
  20% to 30%, it happened 28% of the time (18 outcomes, 25% said on average)
  30% to 40%, it happened 0% of the time (14 outcomes, 34% said on average)
  40% to 50%, it happened 38% of the time (8 outcomes, 46% said on average)
  50% to 60%, it happened 63% of the time (19 outcomes, 53% said on average)
  60% to 70%, it happened 47% of the time (15 outcomes, 66% said on average)
  70% to 80%, it happened 75% of the time (12 outcomes, 75% said on average)
  80% to 90%, it happened 82% of the time (17 outcomes, 86% said on average)
  90% to 100%, it happened 99% of the time (162 outcomes, 97% said on average)
Buying whichever side the yardstick called at least 5 points cheaper than its best offer, $10 a time, held to the end, after Cabbge's fee and Hyperliquid's settlement fee:
  15 minutes before the end: 207 trades, 94 paid, $17.53 on $2070.00 (+0.8%; 90% range -15.8% to +18.0%). 122 more signals had too little at the best offer.
  1 hour before the end: 35 trades, 13 paid, -$74.02 on $350.00 (-21.1%; 90% range -52.3% to +13.9%). 61 more signals had too little at the best offer.
  6 hours before the end: 65 trades, 30 paid, -$181.57 on $650.00 (-27.9%; 90% range -47.3% to -6.3%). 15 more signals had too little at the best offer.
  24 hours before the end: 1 trade, 1 paid, $3.12 on $10.00 (+31.2%). 2 more signals had too little at the best offer.
4 moments were tried: the best of them looks better than it is. The yardstick is a driftless walk at the last week's volatility; it knows nothing of news, funding or the settling window. A gap is a question, not a trade.
Cabbge's reading of the rules gave Hyperliquid's own result on all 98 outcomes where Hyperliquid said the settling price.
1,134 settled ranges not scored: a range pays in proportion, not all or nothing.

The whole report, with every trade of the gap rule: data/report.json
```

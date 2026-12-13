# What the record says

Made 2026-12-13 01:07 UTC by `node cabbge-bot.mjs --outcomes-report data`. A record is the past, not the future.

```
Recorded 2026-11-30 12:40 UTC to 2026-12-13 01:06 UTC: 3,498 snapshots, 15,803 outcomes seen, 15,642 settled.
Scored: 1,018 settled outcomes in 747 events (outcomes on the same price at the same time, or in one question, count as one event: they rise and fall together).
15 minutes before the end, 836 outcomes in 671 events: the market's Brier score 0.094 (0 is perfect; always saying the average scores 0.249); the yardstick's 0.097 against the market's 0.094 on the same 832 outcomes: the market was closer by 0.003 (90% range -0.001 to 0.007), so neither is clearly better.
1 hour before the end, 394 outcomes in 206 events: the market's Brier score 0.059 (0 is perfect; always saying the average scores 0.250); the yardstick's 0.064 against the market's 0.059 on the same 391 outcomes: the market was closer by 0.005 (90% range 0.001 to 0.009).
6 hours before the end, 328 outcomes in 201 events: the market's Brier score 0.110 (0 is perfect; always saying the average scores 0.249); the yardstick's 0.116 against the market's 0.111 on the same 325 outcomes: the market was closer by 0.006 (90% range 0.001 to 0.010).
24 hours before the end, 91 outcomes in 29 events: the market's Brier score 0.100 (0 is perfect; always saying the average scores 0.234); the yardstick's 0.099 against the market's 0.103 on the same 88 outcomes: the yardstick was closer by 0.004 (90% range -0.000 to 0.010), so neither is clearly better.
1 hour before the end, when the market said:
  0% to 10%, it happened 0% of the time (144 outcomes, 2% said on average)
  10% to 20%, it happened 25% of the time (20 outcomes, 15% said on average)
  20% to 30%, it happened 27% of the time (15 outcomes, 25% said on average)
  30% to 40%, it happened 0% of the time (13 outcomes, 34% said on average)
  40% to 50%, it happened 43% of the time (7 outcomes, 47% said on average)
  50% to 60%, it happened 71% of the time (17 outcomes, 53% said on average)
  60% to 70%, it happened 42% of the time (12 outcomes, 66% said on average)
  70% to 80%, it happened 70% of the time (10 outcomes, 75% said on average)
  80% to 90%, it happened 85% of the time (13 outcomes, 86% said on average)
  90% to 100%, it happened 99% of the time (143 outcomes, 97% said on average)
Buying whichever side the yardstick called at least 5 points cheaper than its best offer, $10 a time, held to the end, after Cabbge's fee and Hyperliquid's settlement fee:
  15 minutes before the end: 192 trades, 89 paid, $12.47 on $1920.00 (+0.6%; 90% range -17.1% to +19.8%). 104 more signals had too little at the best offer.
  1 hour before the end: 26 trades, 12 paid, -$23.01 on $260.00 (-8.9%; 90% range -42.4% to +27.1%). 50 more signals had too little at the best offer.
  6 hours before the end: 59 trades, 30 paid, -$121.57 on $590.00 (-20.6%; 90% range -41.3% to +1.8%). 10 more signals had too little at the best offer.
  24 hours before the end: 1 trade, 1 paid, $3.12 on $10.00 (+31.2%). 2 more signals had too little at the best offer.
4 moments were tried: the best of them looks better than it is. The yardstick is a driftless walk at the last week's volatility; it knows nothing of news, funding or the settling window. A gap is a question, not a trade.
Cabbge's reading of the rules gave Hyperliquid's own result on all 84 outcomes where Hyperliquid said the settling price.
1,019 settled ranges not scored: a range pays in proportion, not all or nothing.

The whole report, with every trade of the gap rule: data/report.json
```

# What the record says

Made 2026-12-27 08:52 UTC by `node cabbge-bot.mjs --outcomes-report data`. A record is the past, not the future.

```
Recorded 2026-11-30 12:40 UTC to 2026-12-27 08:51 UTC: 7,580 snapshots, 35,173 outcomes seen, 34,965 settled.
Scored: 3,476 settled outcomes in 1,906 events (outcomes on the same price at the same time, or in one question, count as one event: they rise and fall together).
15 minutes before the end, 2,905 outcomes in 1,744 events: the market's Brier score 0.079 (0 is perfect; always saying the average scores 0.250); the yardstick's 0.087 against the market's 0.079 on the same 2,901 outcomes: the market was closer by 0.008 (90% range 0.005 to 0.009).
1 hour before the end, 1,149 outcomes in 480 events: the market's Brier score 0.051 (0 is perfect; always saying the average scores 0.249); the yardstick's 0.057 against the market's 0.052 on the same 1,146 outcomes: the market was closer by 0.006 (90% range 0.003 to 0.008).
6 hours before the end, 876 outcomes in 453 events: the market's Brier score 0.093 (0 is perfect; always saying the average scores 0.249); the yardstick's 0.099 against the market's 0.093 on the same 873 outcomes: the market was closer by 0.006 (90% range 0.004 to 0.009).
24 hours before the end, 227 outcomes in 66 events: the market's Brier score 0.083 (0 is perfect; always saying the average scores 0.248); the yardstick's 0.083 against the market's 0.084 on the same 224 outcomes: the yardstick was closer by 0.001 (90% range -0.003 to 0.005), so neither is clearly better.
1 hour before the end, when the market said:
  0% to 10%, it happened 2% of the time (398 outcomes, 3% said on average)
  10% to 20%, it happened 17% of the time (47 outcomes, 15% said on average)
  20% to 30%, it happened 21% of the time (39 outcomes, 25% said on average)
  30% to 40%, it happened 29% of the time (35 outcomes, 35% said on average)
  40% to 50%, it happened 61% of the time (23 outcomes, 46% said on average)
  50% to 60%, it happened 65% of the time (31 outcomes, 54% said on average)
  60% to 70%, it happened 59% of the time (29 outcomes, 66% said on average)
  70% to 80%, it happened 88% of the time (34 outcomes, 76% said on average)
  80% to 90%, it happened 82% of the time (39 outcomes, 85% said on average)
  90% to 100%, it happened 100% of the time (474 outcomes, 97% said on average)
Buying whichever side the yardstick called at least 5 points cheaper than its best offer, $10 a time, held to the end, after Cabbge's fee and Hyperliquid's settlement fee:
  15 minutes before the end: 464 trades, 183 paid, -$422.71 on $4640.00 (-9.1%; 90% range -20.4% to +2.7%). 349 more signals had too little at the best offer.
  1 hour before the end: 89 trades, 29 paid, -$54.80 on $890.00 (-6.2%; 90% range -50.7% to +56.1%). 111 more signals had too little at the best offer.
  6 hours before the end: 122 trades, 62 paid, -$310.30 on $1220.00 (-25.4%; 90% range -38.5% to -10.0%). 37 more signals had too little at the best offer.
  24 hours before the end: 6 trades, 3 paid, -$1.10 on $60.00 (-1.8%; 90% range -76.0% to +106.8%). 10 more signals had too little at the best offer.
4 moments were tried: the best of them looks better than it is. The yardstick is a driftless walk at the last week's volatility; it knows nothing of news, funding or the settling window. A gap is a question, not a trade.
Cabbge's reading of the rules gave Hyperliquid's own result on all 189 outcomes where Hyperliquid said the settling price.
2,411 settled ranges not scored: a range pays in proportion, not all or nothing.

The whole report, with every trade of the gap rule: data/report.json
```

# What the record says

Made 2026-12-23 19:17 UTC by `node cabbge-bot.mjs --outcomes-report data`. A record is the past, not the future.

```
Recorded 2026-11-30 12:40 UTC to 2026-12-23 19:16 UTC: 6,555 snapshots, 30,245 outcomes seen, 30,001 settled.
Scored: 2,695 settled outcomes in 1,618 events (outcomes on the same price at the same time, or in one question, count as one event: they rise and fall together).
15 minutes before the end, 2,245 outcomes in 1,481 events: the market's Brier score 0.085 (0 is perfect; always saying the average scores 0.250); the yardstick's 0.091 against the market's 0.085 on the same 2,241 outcomes: the market was closer by 0.006 (90% range 0.004 to 0.008).
1 hour before the end, 846 outcomes in 395 events: the market's Brier score 0.058 (0 is perfect; always saying the average scores 0.250); the yardstick's 0.064 against the market's 0.058 on the same 843 outcomes: the market was closer by 0.007 (90% range 0.004 to 0.009).
6 hours before the end, 632 outcomes in 377 events: the market's Brier score 0.100 (0 is perfect; always saying the average scores 0.250); the yardstick's 0.106 against the market's 0.100 on the same 629 outcomes: the market was closer by 0.006 (90% range 0.003 to 0.009).
24 hours before the end, 176 outcomes in 52 events: the market's Brier score 0.092 (0 is perfect; always saying the average scores 0.250); the yardstick's 0.092 against the market's 0.094 on the same 173 outcomes: the yardstick was closer by 0.002 (90% range -0.002 to 0.006), so neither is clearly better.
1 hour before the end, when the market said:
  0% to 10%, it happened 1% of the time (303 outcomes, 3% said on average)
  10% to 20%, it happened 14% of the time (42 outcomes, 15% said on average)
  20% to 30%, it happened 16% of the time (32 outcomes, 25% said on average)
  30% to 40%, it happened 25% of the time (28 outcomes, 35% said on average)
  40% to 50%, it happened 60% of the time (20 outcomes, 46% said on average)
  50% to 60%, it happened 66% of the time (29 outcomes, 54% said on average)
  60% to 70%, it happened 54% of the time (26 outcomes, 66% said on average)
  70% to 80%, it happened 88% of the time (26 outcomes, 76% said on average)
  80% to 90%, it happened 81% of the time (31 outcomes, 85% said on average)
  90% to 100%, it happened 99% of the time (309 outcomes, 97% said on average)
Buying whichever side the yardstick called at least 5 points cheaper than its best offer, $10 a time, held to the end, after Cabbge's fee and Hyperliquid's settlement fee:
  15 minutes before the end: 395 trades, 168 paid, -$183.52 on $3950.00 (-4.6%; 90% range -16.9% to +7.2%). 233 more signals had too little at the best offer.
  1 hour before the end: 65 trades, 25 paid, -$192.17 on $650.00 (-29.6%; 90% range -49.7% to -5.6%). 79 more signals had too little at the best offer.
  6 hours before the end: 102 trades, 54 paid, -$260.01 on $1020.00 (-25.5%; 90% range -39.2% to -10.8%). 23 more signals had too little at the best offer.
  24 hours before the end: 4 trades, 3 paid, $18.90 on $40.00 (+47.2%; 90% range -34.4% to +128.9%). 5 more signals had too little at the best offer.
4 moments were tried: the best of them looks better than it is. The yardstick is a driftless walk at the last week's volatility; it knows nothing of news, funding or the settling window. A gap is a question, not a trade.
Cabbge's reading of the rules gave Hyperliquid's own result on all 161 outcomes where Hyperliquid said the settling price.
2,062 settled ranges not scored: a range pays in proportion, not all or nothing.

The whole report, with every trade of the gap rule: data/report.json
```

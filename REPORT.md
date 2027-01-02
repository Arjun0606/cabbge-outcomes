# What the record says

Made 2027-01-02 07:27 UTC by `node cabbge-bot.mjs --outcomes-report data`. A record is the past, not the future.

```
Recorded 2026-11-30 12:40 UTC to 2027-01-02 07:26 UTC: 9,268 snapshots, 43,621 outcomes seen, 43,352 settled.
Scored: 4,700 settled outcomes in 2,326 events (outcomes on the same price at the same time, or in one question, count as one event: they rise and fall together).
15 minutes before the end, 3,885 outcomes in 2,125 events: the market's Brier score 0.075 (0 is perfect; always saying the average scores 0.250); the yardstick's 0.082 against the market's 0.075 on the same 3,881 outcomes: the market was closer by 0.007 (90% range 0.005 to 0.009).
1 hour before the end, 1,596 outcomes in 603 events: the market's Brier score 0.049 (0 is perfect; always saying the average scores 0.250); the yardstick's 0.052 against the market's 0.049 on the same 1,593 outcomes: the market was closer by 0.003 (90% range 0.001 to 0.005).
6 hours before the end, 1,271 outcomes in 566 events: the market's Brier score 0.093 (0 is perfect; always saying the average scores 0.250); the yardstick's 0.098 against the market's 0.093 on the same 1,268 outcomes: the market was closer by 0.005 (90% range 0.003 to 0.008).
24 hours before the end, 274 outcomes in 81 events: the market's Brier score 0.083 (0 is perfect; always saying the average scores 0.250); the yardstick's 0.082 against the market's 0.084 on the same 271 outcomes: the yardstick was closer by 0.003 (90% range -0.001 to 0.006), so neither is clearly better.
1 hour before the end, when the market said:
  0% to 10%, it happened 1% of the time (582 outcomes, 3% said on average)
  10% to 20%, it happened 14% of the time (64 outcomes, 14% said on average)
  20% to 30%, it happened 19% of the time (43 outcomes, 25% said on average)
  30% to 40%, it happened 31% of the time (48 outcomes, 35% said on average)
  40% to 50%, it happened 56% of the time (32 outcomes, 46% said on average)
  50% to 60%, it happened 64% of the time (45 outcomes, 55% said on average)
  60% to 70%, it happened 56% of the time (34 outcomes, 66% said on average)
  70% to 80%, it happened 86% of the time (42 outcomes, 75% said on average)
  80% to 90%, it happened 85% of the time (54 outcomes, 85% said on average)
  90% to 100%, it happened 99% of the time (652 outcomes, 97% said on average)
Buying whichever side the yardstick called at least 5 points cheaper than its best offer, $10 a time, held to the end, after Cabbge's fee and Hyperliquid's settlement fee:
  15 minutes before the end: 554 trades, 224 paid, -$627.02 on $5540.00 (-11.3%; 90% range -21.4% to -1.3%). 398 more signals had too little at the best offer.
  1 hour before the end: 112 trades, 44 paid, -$56.92 on $1120.00 (-5.1%; 90% range -40.4% to +44.3%). 120 more signals had too little at the best offer.
  6 hours before the end: 174 trades, 100 paid, -$307.22 on $1740.00 (-17.7%; 90% range -29.4% to -6.1%). 49 more signals had too little at the best offer.
  24 hours before the end: 7 trades, 4 paid, $14.50 on $70.00 (+20.7%; 90% range -54.2% to +107.7%). 10 more signals had too little at the best offer.
4 moments were tried: the best of them looks better than it is. The yardstick is a driftless walk at the last week's volatility; it knows nothing of news, funding or the settling window. A gap is a question, not a trade.
Cabbge's reading of the rules gave Hyperliquid's own result on all 231 outcomes where Hyperliquid said the settling price.
3,505 settled ranges not scored: a range pays in proportion, not all or nothing.

The whole report, with every trade of the gap rule: data/report.json
```

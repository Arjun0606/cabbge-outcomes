# What the record says

Made 2026-12-26 18:07 UTC by `node cabbge-bot.mjs --outcomes-report data`. A record is the past, not the future.

```
Recorded 2026-11-30 12:40 UTC to 2026-12-26 18:06 UTC: 7,405 snapshots, 34,363 outcomes seen, 34,159 settled.
Scored: 3,351 settled outcomes in 1,865 events (outcomes on the same price at the same time, or in one question, count as one event: they rise and fall together).
15 minutes before the end, 2,801 outcomes in 1,711 events: the market's Brier score 0.081 (0 is perfect; always saying the average scores 0.250); the yardstick's 0.088 against the market's 0.081 on the same 2,797 outcomes: the market was closer by 0.007 (90% range 0.005 to 0.009).
1 hour before the end, 1,091 outcomes in 462 events: the market's Brier score 0.050 (0 is perfect; always saying the average scores 0.249); the yardstick's 0.056 against the market's 0.050 on the same 1,088 outcomes: the market was closer by 0.006 (90% range 0.004 to 0.008).
6 hours before the end, 834 outcomes in 435 events: the market's Brier score 0.093 (0 is perfect; always saying the average scores 0.249); the yardstick's 0.099 against the market's 0.094 on the same 831 outcomes: the market was closer by 0.006 (90% range 0.003 to 0.008).
24 hours before the end, 227 outcomes in 66 events: the market's Brier score 0.083 (0 is perfect; always saying the average scores 0.248); the yardstick's 0.083 against the market's 0.084 on the same 224 outcomes: the yardstick was closer by 0.001 (90% range -0.003 to 0.005), so neither is clearly better.
1 hour before the end, when the market said:
  0% to 10%, it happened 1% of the time (379 outcomes, 3% said on average)
  10% to 20%, it happened 16% of the time (44 outcomes, 15% said on average)
  20% to 30%, it happened 21% of the time (39 outcomes, 25% said on average)
  30% to 40%, it happened 24% of the time (33 outcomes, 35% said on average)
  40% to 50%, it happened 62% of the time (21 outcomes, 46% said on average)
  50% to 60%, it happened 65% of the time (31 outcomes, 54% said on average)
  60% to 70%, it happened 56% of the time (27 outcomes, 66% said on average)
  70% to 80%, it happened 91% of the time (32 outcomes, 76% said on average)
  80% to 90%, it happened 84% of the time (37 outcomes, 85% said on average)
  90% to 100%, it happened 100% of the time (448 outcomes, 97% said on average)
Buying whichever side the yardstick called at least 5 points cheaper than its best offer, $10 a time, held to the end, after Cabbge's fee and Hyperliquid's settlement fee:
  15 minutes before the end: 453 trades, 180 paid, -$431.90 on $4530.00 (-9.5%; 90% range -21.2% to +2.6%). 325 more signals had too little at the best offer.
  1 hour before the end: 82 trades, 28 paid, -$24.26 on $820.00 (-3.0%; 90% range -52.0% to +67.3%). 98 more signals had too little at the best offer.
  6 hours before the end: 115 trades, 61 paid, -$265.58 on $1150.00 (-23.1%; 90% range -36.8% to -8.4%). 31 more signals had too little at the best offer.
  24 hours before the end: 6 trades, 3 paid, -$1.10 on $60.00 (-1.8%; 90% range -76.0% to +106.8%). 10 more signals had too little at the best offer.
4 moments were tried: the best of them looks better than it is. The yardstick is a driftless walk at the last week's volatility; it knows nothing of news, funding or the settling window. A gap is a question, not a trade.
Cabbge's reading of the rules gave Hyperliquid's own result on all 182 outcomes where Hyperliquid said the settling price.
2,350 settled ranges not scored: a range pays in proportion, not all or nothing.

The whole report, with every trade of the gap rule: data/report.json
```

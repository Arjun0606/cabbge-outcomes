# What the record says

Made 2026-12-28 04:07 UTC by `node cabbge-bot.mjs --outcomes-report data`. A record is the past, not the future.

```
Recorded 2026-11-30 12:40 UTC to 2026-12-28 04:06 UTC: 7,811 snapshots, 36,251 outcomes seen, 36,037 settled.
Scored: 3,622 settled outcomes in 1,957 events (outcomes on the same price at the same time, or in one question, count as one event: they rise and fall together).
15 minutes before the end, 3,024 outcomes in 1,790 events: the market's Brier score 0.079 (0 is perfect; always saying the average scores 0.250); the yardstick's 0.087 against the market's 0.079 on the same 3,020 outcomes: the market was closer by 0.008 (90% range 0.006 to 0.010).
1 hour before the end, 1,194 outcomes in 497 events: the market's Brier score 0.053 (0 is perfect; always saying the average scores 0.249); the yardstick's 0.058 against the market's 0.053 on the same 1,191 outcomes: the market was closer by 0.005 (90% range 0.003 to 0.007).
6 hours before the end, 912 outcomes in 466 events: the market's Brier score 0.091 (0 is perfect; always saying the average scores 0.249); the yardstick's 0.098 against the market's 0.091 on the same 909 outcomes: the market was closer by 0.006 (90% range 0.004 to 0.009).
24 hours before the end, 227 outcomes in 66 events: the market's Brier score 0.083 (0 is perfect; always saying the average scores 0.248); the yardstick's 0.083 against the market's 0.084 on the same 224 outcomes: the yardstick was closer by 0.001 (90% range -0.003 to 0.005), so neither is clearly better.
1 hour before the end, when the market said:
  0% to 10%, it happened 1% of the time (412 outcomes, 3% said on average)
  10% to 20%, it happened 17% of the time (48 outcomes, 15% said on average)
  20% to 30%, it happened 21% of the time (39 outcomes, 25% said on average)
  30% to 40%, it happened 28% of the time (36 outcomes, 35% said on average)
  40% to 50%, it happened 61% of the time (23 outcomes, 46% said on average)
  50% to 60%, it happened 63% of the time (35 outcomes, 54% said on average)
  60% to 70%, it happened 59% of the time (29 outcomes, 66% said on average)
  70% to 80%, it happened 88% of the time (34 outcomes, 76% said on average)
  80% to 90%, it happened 83% of the time (42 outcomes, 85% said on average)
  90% to 100%, it happened 99% of the time (496 outcomes, 97% said on average)
Buying whichever side the yardstick called at least 5 points cheaper than its best offer, $10 a time, held to the end, after Cabbge's fee and Hyperliquid's settlement fee:
  15 minutes before the end: 478 trades, 187 paid, -$465.21 on $4780.00 (-9.7%; 90% range -19.9% to +1.0%). 361 more signals had too little at the best offer.
  1 hour before the end: 94 trades, 30 paid, -$42.40 on $940.00 (-4.5%; 90% range -48.5% to +49.1%). 116 more signals had too little at the best offer.
  6 hours before the end: 127 trades, 63 paid, -$326.46 on $1270.00 (-25.7%; 90% range -38.8% to -11.4%). 41 more signals had too little at the best offer.
  24 hours before the end: 6 trades, 3 paid, -$1.10 on $60.00 (-1.8%; 90% range -76.0% to +106.8%). 10 more signals had too little at the best offer.
4 moments were tried: the best of them looks better than it is. The yardstick is a driftless walk at the last week's volatility; it knows nothing of news, funding or the settling window. A gap is a question, not a trade.
Cabbge's reading of the rules gave Hyperliquid's own result on all 189 outcomes where Hyperliquid said the settling price.
2,552 settled ranges not scored: a range pays in proportion, not all or nothing.

The whole report, with every trade of the gap rule: data/report.json
```

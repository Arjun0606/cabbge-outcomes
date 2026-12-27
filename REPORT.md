# What the record says

Made 2026-12-27 21:42 UTC by `node cabbge-bot.mjs --outcomes-report data`. A record is the past, not the future.

```
Recorded 2026-11-30 12:40 UTC to 2026-12-27 21:41 UTC: 7,734 snapshots, 35,908 outcomes seen, 35,692 settled.
Scored: 3,581 settled outcomes in 1,941 events (outcomes on the same price at the same time, or in one question, count as one event: they rise and fall together).
15 minutes before the end, 2,991 outcomes in 1,775 events: the market's Brier score 0.079 (0 is perfect; always saying the average scores 0.250); the yardstick's 0.087 against the market's 0.079 on the same 2,987 outcomes: the market was closer by 0.008 (90% range 0.006 to 0.010).
1 hour before the end, 1,185 outcomes in 492 events: the market's Brier score 0.053 (0 is perfect; always saying the average scores 0.248); the yardstick's 0.058 against the market's 0.053 on the same 1,182 outcomes: the market was closer by 0.005 (90% range 0.002 to 0.007).
6 hours before the end, 909 outcomes in 463 events: the market's Brier score 0.091 (0 is perfect; always saying the average scores 0.249); the yardstick's 0.097 against the market's 0.091 on the same 906 outcomes: the market was closer by 0.006 (90% range 0.004 to 0.009).
24 hours before the end, 227 outcomes in 66 events: the market's Brier score 0.083 (0 is perfect; always saying the average scores 0.248); the yardstick's 0.083 against the market's 0.084 on the same 224 outcomes: the yardstick was closer by 0.001 (90% range -0.003 to 0.005), so neither is clearly better.
1 hour before the end, when the market said:
  0% to 10%, it happened 1% of the time (406 outcomes, 3% said on average)
  10% to 20%, it happened 17% of the time (48 outcomes, 15% said on average)
  20% to 30%, it happened 21% of the time (39 outcomes, 25% said on average)
  30% to 40%, it happened 28% of the time (36 outcomes, 35% said on average)
  40% to 50%, it happened 61% of the time (23 outcomes, 46% said on average)
  50% to 60%, it happened 64% of the time (33 outcomes, 54% said on average)
  60% to 70%, it happened 59% of the time (29 outcomes, 66% said on average)
  70% to 80%, it happened 88% of the time (34 outcomes, 76% said on average)
  80% to 90%, it happened 83% of the time (41 outcomes, 85% said on average)
  90% to 100%, it happened 99% of the time (496 outcomes, 97% said on average)
Buying whichever side the yardstick called at least 5 points cheaper than its best offer, $10 a time, held to the end, after Cabbge's fee and Hyperliquid's settlement fee:
  15 minutes before the end: 476 trades, 186 paid, -$457.09 on $4760.00 (-9.6%; 90% range -20.4% to +2.2%). 361 more signals had too little at the best offer.
  1 hour before the end: 93 trades, 30 paid, -$32.40 on $930.00 (-3.5%; 90% range -45.4% to +54.1%). 116 more signals had too little at the best offer.
  6 hours before the end: 127 trades, 63 paid, -$326.46 on $1270.00 (-25.7%; 90% range -38.8% to -11.4%). 39 more signals had too little at the best offer.
  24 hours before the end: 6 trades, 3 paid, -$1.10 on $60.00 (-1.8%; 90% range -76.0% to +106.8%). 10 more signals had too little at the best offer.
4 moments were tried: the best of them looks better than it is. The yardstick is a driftless walk at the last week's volatility; it knows nothing of news, funding or the settling window. A gap is a question, not a trade.
Cabbge's reading of the rules gave Hyperliquid's own result on all 189 outcomes where Hyperliquid said the settling price.
2,498 settled ranges not scored: a range pays in proportion, not all or nothing.

The whole report, with every trade of the gap rule: data/report.json
```

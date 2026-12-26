# What the record says

Made 2026-12-26 04:22 UTC by `node cabbge-bot.mjs --outcomes-report data`. A record is the past, not the future.

```
Recorded 2026-11-30 12:40 UTC to 2026-12-26 04:21 UTC: 7,240 snapshots, 33,604 outcomes seen, 33,401 settled.
Scored: 3,259 settled outcomes in 1,825 events (outcomes on the same price at the same time, or in one question, count as one event: they rise and fall together).
15 minutes before the end, 2,718 outcomes in 1,672 events: the market's Brier score 0.081 (0 is perfect; always saying the average scores 0.250); the yardstick's 0.088 against the market's 0.081 on the same 2,714 outcomes: the market was closer by 0.006 (90% range 0.004 to 0.008).
1 hour before the end, 1,076 outcomes in 456 events: the market's Brier score 0.050 (0 is perfect; always saying the average scores 0.249); the yardstick's 0.056 against the market's 0.050 on the same 1,073 outcomes: the market was closer by 0.006 (90% range 0.004 to 0.008).
6 hours before the end, 826 outcomes in 431 events: the market's Brier score 0.093 (0 is perfect; always saying the average scores 0.249); the yardstick's 0.099 against the market's 0.093 on the same 823 outcomes: the market was closer by 0.006 (90% range 0.003 to 0.009).
24 hours before the end, 222 outcomes in 65 events: the market's Brier score 0.084 (0 is perfect; always saying the average scores 0.249); the yardstick's 0.084 against the market's 0.086 on the same 219 outcomes: the yardstick was closer by 0.002 (90% range -0.002 to 0.005), so neither is clearly better.
1 hour before the end, when the market said:
  0% to 10%, it happened 1% of the time (375 outcomes, 3% said on average)
  10% to 20%, it happened 16% of the time (44 outcomes, 15% said on average)
  20% to 30%, it happened 17% of the time (36 outcomes, 25% said on average)
  30% to 40%, it happened 24% of the time (33 outcomes, 35% said on average)
  40% to 50%, it happened 62% of the time (21 outcomes, 46% said on average)
  50% to 60%, it happened 65% of the time (31 outcomes, 54% said on average)
  60% to 70%, it happened 54% of the time (26 outcomes, 66% said on average)
  70% to 80%, it happened 91% of the time (32 outcomes, 76% said on average)
  80% to 90%, it happened 83% of the time (35 outcomes, 85% said on average)
  90% to 100%, it happened 100% of the time (443 outcomes, 97% said on average)
Buying whichever side the yardstick called at least 5 points cheaper than its best offer, $10 a time, held to the end, after Cabbge's fee and Hyperliquid's settlement fee:
  15 minutes before the end: 440 trades, 177 paid, -$423.01 on $4400.00 (-9.6%; 90% range -21.2% to +1.6%). 293 more signals had too little at the best offer.
  1 hour before the end: 80 trades, 26 paid, -$66.69 on $800.00 (-8.3%; 90% range -53.6% to +57.5%). 96 more signals had too little at the best offer.
  6 hours before the end: 114 trades, 60 paid, -$285.80 on $1140.00 (-25.1%; 90% range -39.0% to -10.5%). 31 more signals had too little at the best offer.
  24 hours before the end: 6 trades, 3 paid, -$1.10 on $60.00 (-1.8%; 90% range -76.0% to +106.8%). 10 more signals had too little at the best offer.
4 moments were tried: the best of them looks better than it is. The yardstick is a driftless walk at the last week's volatility; it knows nothing of news, funding or the settling window. A gap is a question, not a trade.
Cabbge's reading of the rules gave Hyperliquid's own result on all 175 outcomes where Hyperliquid said the settling price.
2,292 settled ranges not scored: a range pays in proportion, not all or nothing.

The whole report, with every trade of the gap rule: data/report.json
```

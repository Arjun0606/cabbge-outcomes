# What the record says

Made 2026-12-28 14:12 UTC by `node cabbge-bot.mjs --outcomes-report data`. A record is the past, not the future.

```
Recorded 2026-11-30 12:40 UTC to 2026-12-28 14:11 UTC: 7,932 snapshots, 36,802 outcomes seen, 36,587 settled.
Scored: 3,698 settled outcomes in 1,987 events (outcomes on the same price at the same time, or in one question, count as one event: they rise and fall together).
15 minutes before the end, 3,089 outcomes in 1,820 events: the market's Brier score 0.079 (0 is perfect; always saying the average scores 0.250); the yardstick's 0.086 against the market's 0.079 on the same 3,085 outcomes: the market was closer by 0.008 (90% range 0.006 to 0.010).
1 hour before the end, 1,215 outcomes in 502 events: the market's Brier score 0.053 (0 is perfect; always saying the average scores 0.249); the yardstick's 0.058 against the market's 0.053 on the same 1,212 outcomes: the market was closer by 0.005 (90% range 0.002 to 0.007).
6 hours before the end, 926 outcomes in 469 events: the market's Brier score 0.092 (0 is perfect; always saying the average scores 0.249); the yardstick's 0.098 against the market's 0.092 on the same 923 outcomes: the market was closer by 0.006 (90% range 0.004 to 0.009).
24 hours before the end, 233 outcomes in 67 events: the market's Brier score 0.086 (0 is perfect; always saying the average scores 0.248); the yardstick's 0.085 against the market's 0.087 on the same 230 outcomes: the yardstick was closer by 0.002 (90% range -0.002 to 0.005), so neither is clearly better.
1 hour before the end, when the market said:
  0% to 10%, it happened 1% of the time (421 outcomes, 3% said on average)
  10% to 20%, it happened 17% of the time (48 outcomes, 15% said on average)
  20% to 30%, it happened 20% of the time (41 outcomes, 25% said on average)
  30% to 40%, it happened 27% of the time (37 outcomes, 35% said on average)
  40% to 50%, it happened 61% of the time (23 outcomes, 46% said on average)
  50% to 60%, it happened 63% of the time (35 outcomes, 54% said on average)
  60% to 70%, it happened 59% of the time (29 outcomes, 66% said on average)
  70% to 80%, it happened 86% of the time (35 outcomes, 76% said on average)
  80% to 90%, it happened 84% of the time (43 outcomes, 85% said on average)
  90% to 100%, it happened 99% of the time (503 outcomes, 97% said on average)
Buying whichever side the yardstick called at least 5 points cheaper than its best offer, $10 a time, held to the end, after Cabbge's fee and Hyperliquid's settlement fee:
  15 minutes before the end: 483 trades, 191 paid, -$448.53 on $4830.00 (-9.3%; 90% range -20.3% to +2.2%). 367 more signals had too little at the best offer.
  1 hour before the end: 95 trades, 30 paid, -$52.40 on $950.00 (-5.5%; 90% range -47.5% to +50.0%). 116 more signals had too little at the best offer.
  6 hours before the end: 127 trades, 63 paid, -$326.46 on $1270.00 (-25.7%; 90% range -38.8% to -11.4%). 41 more signals had too little at the best offer.
  24 hours before the end: 6 trades, 3 paid, -$1.10 on $60.00 (-1.8%; 90% range -76.0% to +106.8%). 10 more signals had too little at the best offer.
4 moments were tried: the best of them looks better than it is. The yardstick is a driftless walk at the last week's volatility; it knows nothing of news, funding or the settling window. A gap is a question, not a trade.
Cabbge's reading of the rules gave Hyperliquid's own result on all 196 outcomes where Hyperliquid said the settling price.
2,631 settled ranges not scored: a range pays in proportion, not all or nothing.

The whole report, with every trade of the gap rule: data/report.json
```

# What the record says

Made 2027-01-01 05:37 UTC by `node cabbge-bot.mjs --outcomes-report data`. A record is the past, not the future.

```
Recorded 2026-11-30 12:40 UTC to 2027-01-01 05:36 UTC: 8,958 snapshots, 42,077 outcomes seen, 41,812 settled.
Scored: 4,488 settled outcomes in 2,263 events (outcomes on the same price at the same time, or in one question, count as one event: they rise and fall together).
15 minutes before the end, 3,722 outcomes in 2,071 events: the market's Brier score 0.077 (0 is perfect; always saying the average scores 0.250); the yardstick's 0.084 against the market's 0.077 on the same 3,718 outcomes: the market was closer by 0.007 (90% range 0.005 to 0.009).
1 hour before the end, 1,515 outcomes in 580 events: the market's Brier score 0.051 (0 is perfect; always saying the average scores 0.249); the yardstick's 0.054 against the market's 0.051 on the same 1,512 outcomes: the market was closer by 0.003 (90% range 0.001 to 0.005).
6 hours before the end, 1,199 outcomes in 545 events: the market's Brier score 0.096 (0 is perfect; always saying the average scores 0.250); the yardstick's 0.102 against the market's 0.096 on the same 1,196 outcomes: the market was closer by 0.006 (90% range 0.003 to 0.008).
24 hours before the end, 261 outcomes in 78 events: the market's Brier score 0.084 (0 is perfect; always saying the average scores 0.250); the yardstick's 0.082 against the market's 0.085 on the same 258 outcomes: the yardstick was closer by 0.003 (90% range -0.000 to 0.007), so neither is clearly better.
1 hour before the end, when the market said:
  0% to 10%, it happened 1% of the time (543 outcomes, 3% said on average)
  10% to 20%, it happened 15% of the time (61 outcomes, 15% said on average)
  20% to 30%, it happened 19% of the time (43 outcomes, 25% said on average)
  30% to 40%, it happened 31% of the time (48 outcomes, 35% said on average)
  40% to 50%, it happened 58% of the time (31 outcomes, 46% said on average)
  50% to 60%, it happened 68% of the time (41 outcomes, 55% said on average)
  60% to 70%, it happened 56% of the time (34 outcomes, 66% said on average)
  70% to 80%, it happened 86% of the time (42 outcomes, 75% said on average)
  80% to 90%, it happened 85% of the time (53 outcomes, 85% said on average)
  90% to 100%, it happened 99% of the time (619 outcomes, 97% said on average)
Buying whichever side the yardstick called at least 5 points cheaper than its best offer, $10 a time, held to the end, after Cabbge's fee and Hyperliquid's settlement fee:
  15 minutes before the end: 539 trades, 218 paid, -$578.37 on $5390.00 (-10.7%; 90% range -21.1% to -0.5%). 389 more signals had too little at the best offer.
  1 hour before the end: 109 trades, 42 paid, -$48.46 on $1090.00 (-4.4%; 90% range -42.1% to +43.2%). 116 more signals had too little at the best offer.
  6 hours before the end: 170 trades, 98 paid, -$314.77 on $1700.00 (-18.5%; 90% range -30.8% to -7.4%). 41 more signals had too little at the best offer.
  24 hours before the end: 7 trades, 4 paid, $14.50 on $70.00 (+20.7%; 90% range -54.2% to +107.7%). 10 more signals had too little at the best offer.
4 moments were tried: the best of them looks better than it is. The yardstick is a driftless walk at the last week's volatility; it knows nothing of news, funding or the settling window. A gap is a question, not a trade.
Cabbge's reading of the rules gave Hyperliquid's own result on all 217 outcomes where Hyperliquid said the settling price.
3,306 settled ranges not scored: a range pays in proportion, not all or nothing.

The whole report, with every trade of the gap rule: data/report.json
```

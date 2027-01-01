# What the record says

Made 2027-01-01 00:03 UTC by `node cabbge-bot.mjs --outcomes-report data`. A record is the past, not the future.

```
Recorded 2026-11-30 12:40 UTC to 2027-01-01 00:01 UTC: 8,891 snapshots, 41,757 outcomes seen, 41,481 settled.
Scored: 4,442 settled outcomes in 2,251 events (outcomes on the same price at the same time, or in one question, count as one event: they rise and fall together).
15 minutes before the end, 3,686 outcomes in 2,061 events: the market's Brier score 0.077 (0 is perfect; always saying the average scores 0.250); the yardstick's 0.084 against the market's 0.077 on the same 3,682 outcomes: the market was closer by 0.007 (90% range 0.005 to 0.009).
1 hour before the end, 1,502 outcomes in 578 events: the market's Brier score 0.051 (0 is perfect; always saying the average scores 0.249); the yardstick's 0.054 against the market's 0.051 on the same 1,499 outcomes: the market was closer by 0.003 (90% range 0.001 to 0.005).
6 hours before the end, 1,187 outcomes in 542 events: the market's Brier score 0.097 (0 is perfect; always saying the average scores 0.250); the yardstick's 0.103 against the market's 0.097 on the same 1,184 outcomes: the market was closer by 0.006 (90% range 0.003 to 0.008).
24 hours before the end, 249 outcomes in 74 events: the market's Brier score 0.087 (0 is perfect; always saying the average scores 0.249); the yardstick's 0.085 against the market's 0.088 on the same 246 outcomes: the yardstick was closer by 0.002 (90% range -0.001 to 0.006), so neither is clearly better.
1 hour before the end, when the market said:
  0% to 10%, it happened 1% of the time (533 outcomes, 3% said on average)
  10% to 20%, it happened 15% of the time (60 outcomes, 15% said on average)
  20% to 30%, it happened 19% of the time (43 outcomes, 25% said on average)
  30% to 40%, it happened 31% of the time (48 outcomes, 35% said on average)
  40% to 50%, it happened 58% of the time (31 outcomes, 46% said on average)
  50% to 60%, it happened 68% of the time (41 outcomes, 55% said on average)
  60% to 70%, it happened 58% of the time (33 outcomes, 66% said on average)
  70% to 80%, it happened 86% of the time (42 outcomes, 75% said on average)
  80% to 90%, it happened 85% of the time (53 outcomes, 85% said on average)
  90% to 100%, it happened 99% of the time (618 outcomes, 97% said on average)
Buying whichever side the yardstick called at least 5 points cheaper than its best offer, $10 a time, held to the end, after Cabbge's fee and Hyperliquid's settlement fee:
  15 minutes before the end: 536 trades, 218 paid, -$548.37 on $5360.00 (-10.2%; 90% range -20.4% to +0.5%). 388 more signals had too little at the best offer.
  1 hour before the end: 109 trades, 42 paid, -$48.46 on $1090.00 (-4.4%; 90% range -42.1% to +43.2%). 116 more signals had too little at the best offer.
  6 hours before the end: 170 trades, 98 paid, -$314.77 on $1700.00 (-18.5%; 90% range -30.8% to -7.4%). 41 more signals had too little at the best offer.
  24 hours before the end: 6 trades, 3 paid, -$1.10 on $60.00 (-1.8%; 90% range -76.0% to +106.8%). 10 more signals had too little at the best offer.
4 moments were tried: the best of them looks better than it is. The yardstick is a driftless walk at the last week's volatility; it knows nothing of news, funding or the settling window. A gap is a question, not a trade.
Cabbge's reading of the rules gave Hyperliquid's own result on all 217 outcomes where Hyperliquid said the settling price.
3,265 settled ranges not scored: a range pays in proportion, not all or nothing.

The whole report, with every trade of the gap rule: data/report.json
```

# What the record says

Made 2026-12-25 20:02 UTC by `node cabbge-bot.mjs --outcomes-report data`. A record is the past, not the future.

```
Recorded 2026-11-30 12:40 UTC to 2026-12-25 20:01 UTC: 7,140 snapshots, 33,087 outcomes seen, 32,878 settled.
Scored: 3,135 settled outcomes in 1,787 events (outcomes on the same price at the same time, or in one question, count as one event: they rise and fall together).
15 minutes before the end, 2,630 outcomes in 1,638 events: the market's Brier score 0.082 (0 is perfect; always saying the average scores 0.250); the yardstick's 0.088 against the market's 0.082 on the same 2,626 outcomes: the market was closer by 0.006 (90% range 0.004 to 0.008).
1 hour before the end, 1,001 outcomes in 437 events: the market's Brier score 0.051 (0 is perfect; always saying the average scores 0.249); the yardstick's 0.058 against the market's 0.052 on the same 998 outcomes: the market was closer by 0.006 (90% range 0.004 to 0.009).
6 hours before the end, 754 outcomes in 413 events: the market's Brier score 0.098 (0 is perfect; always saying the average scores 0.250); the yardstick's 0.104 against the market's 0.098 on the same 751 outcomes: the market was closer by 0.005 (90% range 0.003 to 0.008).
24 hours before the end, 189 outcomes in 55 events: the market's Brier score 0.087 (0 is perfect; always saying the average scores 0.250); the yardstick's 0.087 against the market's 0.089 on the same 186 outcomes: the yardstick was closer by 0.002 (90% range -0.002 to 0.005), so neither is clearly better.
1 hour before the end, when the market said:
  0% to 10%, it happened 1% of the time (349 outcomes, 3% said on average)
  10% to 20%, it happened 16% of the time (43 outcomes, 15% said on average)
  20% to 30%, it happened 17% of the time (36 outcomes, 25% said on average)
  30% to 40%, it happened 27% of the time (30 outcomes, 35% said on average)
  40% to 50%, it happened 62% of the time (21 outcomes, 46% said on average)
  50% to 60%, it happened 67% of the time (30 outcomes, 54% said on average)
  60% to 70%, it happened 54% of the time (26 outcomes, 66% said on average)
  70% to 80%, it happened 90% of the time (31 outcomes, 76% said on average)
  80% to 90%, it happened 82% of the time (34 outcomes, 85% said on average)
  90% to 100%, it happened 100% of the time (401 outcomes, 97% said on average)
Buying whichever side the yardstick called at least 5 points cheaper than its best offer, $10 a time, held to the end, after Cabbge's fee and Hyperliquid's settlement fee:
  15 minutes before the end: 431 trades, 177 paid, -$333.01 on $4310.00 (-7.7%; 90% range -18.8% to +5.2%). 280 more signals had too little at the best offer.
  1 hour before the end: 73 trades, 25 paid, -$272.17 on $730.00 (-37.3%; 90% range -58.9% to -17.2%). 92 more signals had too little at the best offer.
  6 hours before the end: 107 trades, 59 paid, -$247.87 on $1070.00 (-23.2%; 90% range -36.3% to -8.4%). 27 more signals had too little at the best offer.
  24 hours before the end: 4 trades, 3 paid, $18.90 on $40.00 (+47.2%; 90% range -34.4% to +128.9%). 5 more signals had too little at the best offer.
4 moments were tried: the best of them looks better than it is. The yardstick is a driftless walk at the last week's volatility; it knows nothing of news, funding or the settling window. A gap is a question, not a trade.
Cabbge's reading of the rules gave Hyperliquid's own result on all 175 outcomes where Hyperliquid said the settling price.
2,262 settled ranges not scored: a range pays in proportion, not all or nothing.

The whole report, with every trade of the gap rule: data/report.json
```

# What the record says

Made 2026-12-03 12:07 UTC by `node cabbge-bot.mjs --outcomes-report data`. A record is the past, not the future.

```
Recorded 2026-11-30 12:40 UTC to 2026-12-03 12:06 UTC: 818 snapshots, 3,688 outcomes seen, 3,540 settled.
Scored: 206 settled outcomes in 172 events (outcomes on the same price at the same time, or in one question, count as one event: they rise and fall together).
15 minutes before the end, 181 outcomes in 154 events: the market's Brier score 0.128 (0 is perfect; always saying the average scores 0.247); the yardstick's 0.127 against the market's 0.128 on the same 181 outcomes: the yardstick was closer by 0.001 (90% range -0.008 to 0.009), so neither is clearly better.
1 hour before the end, 77 outcomes in 52 events: the market's Brier score 0.049 (0 is perfect; always saying the average scores 0.249); the yardstick's 0.048 against the market's 0.049 on the same 77 outcomes: the yardstick was closer by 0.000 (90% range -0.002 to 0.002), so neither is clearly better.
6 hours before the end, 55 outcomes in 39 events: the market's Brier score 0.078 (0 is perfect; always saying the average scores 0.250); the yardstick's 0.073 against the market's 0.078 on the same 55 outcomes: the yardstick was closer by 0.004 (90% range -0.000 to 0.010), so neither is clearly better.
24 hours before the end, 6 outcomes in 2 events: the market's Brier score 0.001 (0 is perfect; always saying the average scores 0.000); the yardstick's 0.001 against the market's 0.001 on the same 6 outcomes: the market was closer by 0.000, over too few events to judge.
1 hour before the end, when the market said:
  0% to 10%, it happened 0% of the time (32 outcomes, 2% said on average)
  90% to 100%, it happened 100% of the time (29 outcomes, 97% said on average)
Buying whichever side the yardstick called at least 5 points cheaper than its best offer, $10 a time, held to the end, after Cabbge's fee and Hyperliquid's settlement fee:
  15 minutes before the end: 30 trades, 12 paid, $29.56 on $300.00 (+9.9%; 90% range -35.3% to +61.3%). 25 more signals had too little at the best offer.
  1 hour before the end: 1 trade, 0 paid, -$10.00 on $10.00 (-100.0%). 1 more signal had too little at the best offer.
  6 hours before the end: 3 trades, 3 paid, $39.38 on $30.00 (+131.3%; 90% range +17.2% to +245.3%).
4 moments were tried: the best of them looks better than it is. The yardstick is a driftless walk at the last week's volatility; it knows nothing of news, funding or the settling window. A gap is a question, not a trade.
Cabbge's reading of the rules gave Hyperliquid's own result on all 21 outcomes where Hyperliquid said the settling price.
86 settled ranges not scored: a range pays in proportion, not all or nothing.

The whole report, with every trade of the gap rule: data/report.json
```

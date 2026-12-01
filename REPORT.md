# What the record says

Made 2026-12-01 21:37 UTC by `node cabbge-bot.mjs --outcomes-report data`. A record is the past, not the future.

```
Recorded 2026-11-30 12:40 UTC to 2026-12-01 21:36 UTC: 356 snapshots, 1,691 outcomes seen, 1,539 settled.
Scored: 99 settled outcomes in 75 events (outcomes on the same price at the same time, or in one question, count as one event: they rise and fall together).
15 minutes before the end, 86 outcomes in 67 events: the market's Brier score 0.124 (0 is perfect; always saying the average scores 0.249); the yardstick's 0.127 against the market's 0.124 on the same 86 outcomes: the market was closer by 0.003 (90% range -0.010 to 0.015), so neither is clearly better.
1 hour before the end, 44 outcomes in 25 events: the market's Brier score 0.035 (0 is perfect; always saying the average scores 0.248); the yardstick's 0.033 against the market's 0.035 on the same 44 outcomes: the yardstick was closer by 0.001 (90% range -0.001 to 0.004), so neither is clearly better.
6 hours before the end, 25 outcomes in 15 events: the market's Brier score 0.093 (0 is perfect; always saying the average scores 0.246); the yardstick's 0.086 against the market's 0.093 on the same 25 outcomes: the yardstick was closer by 0.007, over too few events to judge.
1 hour before the end, when the market said:
  0% to 10%, it happened 0% of the time (22 outcomes, 1% said on average)
  90% to 100%, it happened 100% of the time (17 outcomes, 97% said on average)
Buying whichever side the yardstick called at least 5 points cheaper than its best offer, $10 a time, held to the end, after Cabbge's fee and Hyperliquid's settlement fee:
  15 minutes before the end: 9 trades, 5 paid, $27.28 on $90.00 (+30.3%; 90% range -48.7% to +122.5%). 10 more signals had too little at the best offer.
  6 hours before the end: 2 trades, 2 paid, $38.03 on $20.00 (+190.2%; 90% range +24.8% to +355.5%).
4 moments were tried: the best of them looks better than it is. The yardstick is a driftless walk at the last week's volatility; it knows nothing of news, funding or the settling window. A gap is a question, not a trade.
Cabbge's reading of the rules gave Hyperliquid's own result on all 7 outcomes where Hyperliquid said the settling price.
14 settled ranges not scored: a range pays in proportion, not all or nothing.

The whole report, with every trade of the gap rule: data/report.json
```

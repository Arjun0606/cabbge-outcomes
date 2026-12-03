# What the record says

Made 2026-12-03 18:32 UTC by `node cabbge-bot.mjs --outcomes-report data`. A record is the past, not the future.

```
Recorded 2026-11-30 12:40 UTC to 2026-12-03 18:31 UTC: 895 snapshots, 4,030 outcomes seen, 3,874 settled.
Scored: 218 settled outcomes in 184 events (outcomes on the same price at the same time, or in one question, count as one event: they rise and fall together).
15 minutes before the end, 193 outcomes in 166 events: the market's Brier score 0.125 (0 is perfect; always saying the average scores 0.248); the yardstick's 0.124 against the market's 0.125 on the same 193 outcomes: the yardstick was closer by 0.001 (90% range -0.007 to 0.008), so neither is clearly better.
1 hour before the end, 78 outcomes in 53 events: the market's Brier score 0.051 (0 is perfect; always saying the average scores 0.249); the yardstick's 0.051 against the market's 0.051 on the same 78 outcomes: the yardstick was closer by 0.000 (90% range -0.002 to 0.002), so neither is clearly better.
6 hours before the end, 55 outcomes in 39 events: the market's Brier score 0.078 (0 is perfect; always saying the average scores 0.250); the yardstick's 0.073 against the market's 0.078 on the same 55 outcomes: the yardstick was closer by 0.004 (90% range -0.000 to 0.010), so neither is clearly better.
24 hours before the end, 6 outcomes in 2 events: the market's Brier score 0.001 (0 is perfect; always saying the average scores 0.000); the yardstick's 0.001 against the market's 0.001 on the same 6 outcomes: the market was closer by 0.000, over too few events to judge.
1 hour before the end, when the market said:
  0% to 10%, it happened 0% of the time (32 outcomes, 2% said on average)
  50% to 60%, it happened 60% of the time (5 outcomes, 52% said on average)
  90% to 100%, it happened 100% of the time (29 outcomes, 97% said on average)
Buying whichever side the yardstick called at least 5 points cheaper than its best offer, $10 a time, held to the end, after Cabbge's fee and Hyperliquid's settlement fee:
  15 minutes before the end: 35 trades, 17 paid, $35.97 on $350.00 (+10.3%; 90% range -31.1% to +54.3%). 25 more signals had too little at the best offer.
  1 hour before the end: 1 trade, 0 paid, -$10.00 on $10.00 (-100.0%). 1 more signal had too little at the best offer.
  6 hours before the end: 3 trades, 3 paid, $39.38 on $30.00 (+131.3%; 90% range +17.2% to +245.3%).
4 moments were tried: the best of them looks better than it is. The yardstick is a driftless walk at the last week's volatility; it knows nothing of news, funding or the settling window. A gap is a question, not a trade.
Cabbge's reading of the rules gave Hyperliquid's own result on all 21 outcomes where Hyperliquid said the settling price.
107 settled ranges not scored: a range pays in proportion, not all or nothing.

The whole report, with every trade of the gap rule: data/report.json
```

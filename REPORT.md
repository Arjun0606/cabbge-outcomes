# What the record says

Made 2026-12-01 13:22 UTC by `node cabbge-bot.mjs --outcomes-report data`. A record is the past, not the future.

```
Recorded 2026-11-30 12:40 UTC to 2026-12-01 13:21 UTC: 258 snapshots, 1,276 outcomes seen, 1,105 settled.
Scored: 72 settled outcomes in 52 events (outcomes on the same price at the same time, or in one question, count as one event: they rise and fall together).
15 minutes before the end, 64 outcomes in 47 events: the market's Brier score 0.118 (0 is perfect; always saying the average scores 0.250); the yardstick's 0.112 against the market's 0.118 on the same 64 outcomes: the yardstick was closer by 0.006 (90% range -0.004 to 0.020), so neither is clearly better.
1 hour before the end, 35 outcomes in 18 events: the market's Brier score 0.031 (0 is perfect; always saying the average scores 0.248); the yardstick's 0.031 against the market's 0.031 on the same 35 outcomes: the market was closer by 0.000, over too few events to judge.
6 hours before the end, 17 outcomes in 7 events: the market's Brier score 0.068 (0 is perfect; always saying the average scores 0.180); the yardstick's 0.058 against the market's 0.068 on the same 17 outcomes: the yardstick was closer by 0.010, over too few events to judge.
1 hour before the end, when the market said:
  0% to 10%, it happened 0% of the time (18 outcomes, 1% said on average)
  90% to 100%, it happened 100% of the time (13 outcomes, 97% said on average)
Buying whichever side the yardstick called at least 5 points cheaper than its best offer, $10 a time, held to the end, after Cabbge's fee and Hyperliquid's settlement fee:
  15 minutes before the end: 5 trades, 3 paid, $44.18 on $50.00 (+88.4%; 90% range -50.3% to +251.9%). 8 more signals had too little at the best offer.
  6 hours before the end: 2 trades, 2 paid, $38.03 on $20.00 (+190.2%; 90% range +24.8% to +355.5%).
4 moments were tried: the best of them looks better than it is. The yardstick is a driftless walk at the last week's volatility; it knows nothing of news, funding or the settling window. A gap is a question, not a trade.
Cabbge's reading of the rules gave Hyperliquid's own result on all 7 outcomes where Hyperliquid said the settling price.
7 settled ranges not scored: a range pays in proportion, not all or nothing.

The whole report, with every trade of the gap rule: data/report.json
```

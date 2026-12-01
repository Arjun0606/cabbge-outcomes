# What the record says

Made 2026-12-01 22:32 UTC by `node cabbge-bot.mjs --outcomes-report data`. A record is the past, not the future.

```
Recorded 2026-11-30 12:40 UTC to 2026-12-01 22:31 UTC: 367 snapshots, 1,740 outcomes seen, 1,589 settled.
Scored: 104 settled outcomes in 80 events (outcomes on the same price at the same time, or in one question, count as one event: they rise and fall together).
15 minutes before the end, 90 outcomes in 71 events: the market's Brier score 0.120 (0 is perfect; always saying the average scores 0.249); the yardstick's 0.123 against the market's 0.120 on the same 90 outcomes: the market was closer by 0.003 (90% range -0.009 to 0.015), so neither is clearly better.
1 hour before the end, 47 outcomes in 28 events: the market's Brier score 0.033 (0 is perfect; always saying the average scores 0.249); the yardstick's 0.033 against the market's 0.033 on the same 47 outcomes: the yardstick was closer by 0.000 (90% range -0.002 to 0.003), so neither is clearly better.
6 hours before the end, 28 outcomes in 18 events: the market's Brier score 0.088 (0 is perfect; always saying the average scores 0.249); the yardstick's 0.083 against the market's 0.088 on the same 28 outcomes: the yardstick was closer by 0.004, over too few events to judge.
1 hour before the end, when the market said:
  0% to 10%, it happened 0% of the time (23 outcomes, 2% said on average)
  90% to 100%, it happened 100% of the time (18 outcomes, 97% said on average)
Buying whichever side the yardstick called at least 5 points cheaper than its best offer, $10 a time, held to the end, after Cabbge's fee and Hyperliquid's settlement fee:
  15 minutes before the end: 10 trades, 5 paid, $17.28 on $100.00 (+17.3%; 90% range -62.5% to +110.4%). 11 more signals had too little at the best offer.
  1 hour before the end: 0 trades, 0 paid, $0.00 on $0.00 (+0.0%). 1 more signal had too little at the best offer.
  6 hours before the end: 2 trades, 2 paid, $38.03 on $20.00 (+190.2%; 90% range +24.8% to +355.5%).
4 moments were tried: the best of them looks better than it is. The yardstick is a driftless walk at the last week's volatility; it knows nothing of news, funding or the settling window. A gap is a question, not a trade.
Cabbge's reading of the rules gave Hyperliquid's own result on all 7 outcomes where Hyperliquid said the settling price.
14 settled ranges not scored: a range pays in proportion, not all or nothing.

The whole report, with every trade of the gap rule: data/report.json
```

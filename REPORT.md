# What the record says

Made 2026-12-01 04:12 UTC by `node cabbge-bot.mjs --outcomes-report data`. A record is the past, not the future.

```
Recorded 2026-11-30 12:40 UTC to 2026-12-01 04:11 UTC: 148 snapshots, 815 outcomes seen, 644 settled.
Scored: 51 settled outcomes in 32 events (outcomes on the same price at the same time, or in one question, count as one event: they rise and fall together).
15 minutes before the end, 46 outcomes in 30 events: the market's Brier score 0.089 (0 is perfect; always saying the average scores 0.246); the yardstick's 0.086 against the market's 0.089 on the same 46 outcomes: the yardstick was closer by 0.003 (90% range -0.005 to 0.013), so neither is clearly better.
1 hour before the end, 30 outcomes in 13 events: the market's Brier score 0.036 (0 is perfect; always saying the average scores 0.232); the yardstick's 0.036 against the market's 0.036 on the same 30 outcomes: the yardstick was closer by 0.000, over too few events to judge.
6 hours before the end, 13 outcomes in 3 events: the market's Brier score 0.000 (0 is perfect; always saying the average scores 0.000); the yardstick's 0.000 against the market's 0.000 on the same 13 outcomes: the yardstick was closer by 0.000, over too few events to judge.
1 hour before the end, when the market said:
  0% to 10%, it happened 0% of the time (18 outcomes, 1% said on average)
  90% to 100%, it happened 100% of the time (8 outcomes, 97% said on average)
Buying whichever side the yardstick called at least 5 points cheaper than its best offer, $10 a time, held to the end, after Cabbge's fee and Hyperliquid's settlement fee:
  15 minutes before the end: 3 trades, 2 paid, $30.10 on $30.00 (+100.3%; 90% range -58.6% to +259.3%). 1 more signal had too little at the best offer.
4 moments were tried: the best of them looks better than it is. The yardstick is a driftless walk at the last week's volatility; it knows nothing of news, funding or the settling window. A gap is a question, not a trade.
7 settled ranges not scored: a range pays in proportion, not all or nothing.

The whole report, with every trade of the gap rule: data/report.json
```

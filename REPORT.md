# What the record says

Made 2026-11-30 23:37 UTC by `node cabbge-bot.mjs --outcomes-report data`. A record is the past, not the future.

```
Recorded 2026-11-30 12:40 UTC to 2026-11-30 23:36 UTC: 93 snapshots, 569 outcomes seen, 405 settled.
Scored: 29 settled outcomes in 22 events (outcomes on the same price at the same time, or in one question, count as one event: they rise and fall together).
15 minutes before the end, 25 outcomes in 20 events: the market's Brier score 0.149 (0 is perfect; always saying the average scores 0.240); the yardstick's 0.140 against the market's 0.149 on the same 25 outcomes: the yardstick was closer by 0.009 (90% range -0.003 to 0.026), so neither is clearly better.
1 hour before the end, 16 outcomes in 10 events: the market's Brier score 0.067 (0 is perfect; always saying the average scores 0.215); the yardstick's 0.067 against the market's 0.067 on the same 16 outcomes: the yardstick was closer by 0.000, over too few events to judge.
1 hour before the end, when the market said:
  90% to 100%, it happened 100% of the time (8 outcomes, 97% said on average)
Buying whichever side the yardstick called at least 5 points cheaper than its best offer, $10 a time, held to the end, after Cabbge's fee and Hyperliquid's settlement fee:
  15 minutes before the end: 2 trades, 2 paid, $40.10 on $20.00 (+200.5%; 90% range +24.2% to +376.8%).
4 moments were tried: the best of them looks better than it is. The yardstick is a driftless walk at the last week's volatility; it knows nothing of news, funding or the settling window. A gap is a question, not a trade.
7 settled ranges not scored: a range pays in proportion, not all or nothing.

The whole report, with every trade of the gap rule: data/report.json
```

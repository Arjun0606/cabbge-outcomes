# What the record says

Made 2026-12-01 06:02 UTC by `node cabbge-bot.mjs --outcomes-report data`. A record is the past, not the future.

```
Recorded 2026-11-30 12:40 UTC to 2026-12-01 06:01 UTC: 170 snapshots, 916 outcomes seen, 745 settled.
Scored: 59 settled outcomes in 39 events (outcomes on the same price at the same time, or in one question, count as one event: they rise and fall together).
15 minutes before the end, 52 outcomes in 35 events: the market's Brier score 0.093 (0 is perfect; always saying the average scores 0.247); the yardstick's 0.092 against the market's 0.093 on the same 52 outcomes: the yardstick was closer by 0.002 (90% range -0.006 to 0.011), so neither is clearly better.
1 hour before the end, 34 outcomes in 17 events: the market's Brier score 0.032 (0 is perfect; always saying the average scores 0.247); the yardstick's 0.032 against the market's 0.032 on the same 34 outcomes: the market was closer by 0.000, over too few events to judge.
6 hours before the end, 16 outcomes in 6 events: the market's Brier score 0.070 (0 is perfect; always saying the average scores 0.152); the yardstick's 0.061 against the market's 0.070 on the same 16 outcomes: the yardstick was closer by 0.009, over too few events to judge.
1 hour before the end, when the market said:
  0% to 10%, it happened 0% of the time (18 outcomes, 1% said on average)
  90% to 100%, it happened 100% of the time (12 outcomes, 97% said on average)
Buying whichever side the yardstick called at least 5 points cheaper than its best offer, $10 a time, held to the end, after Cabbge's fee and Hyperliquid's settlement fee:
  15 minutes before the end: 4 trades, 2 paid, $20.10 on $40.00 (+50.2%; 90% range -100.0% to +257.6%). 2 more signals had too little at the best offer.
  6 hours before the end: 1 trade, 1 paid, $35.55 on $10.00 (+355.5%).
4 moments were tried: the best of them looks better than it is. The yardstick is a driftless walk at the last week's volatility; it knows nothing of news, funding or the settling window. A gap is a question, not a trade.
Cabbge's reading of the rules gave Hyperliquid's own result on all 7 outcomes where Hyperliquid said the settling price.
7 settled ranges not scored: a range pays in proportion, not all or nothing.

The whole report, with every trade of the gap rule: data/report.json
```

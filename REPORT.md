# What the record says

Made 2026-12-04 21:07 UTC by `node cabbge-bot.mjs --outcomes-report data`. A record is the past, not the future.

```
Recorded 2026-11-30 12:40 UTC to 2026-12-04 21:06 UTC: 1,214 snapshots, 5,496 outcomes seen, 5,337 settled.
Scored: 309 settled outcomes in 257 events (outcomes on the same price at the same time, or in one question, count as one event: they rise and fall together).
15 minutes before the end, 272 outcomes in 233 events: the market's Brier score 0.114 (0 is perfect; always saying the average scores 0.246); the yardstick's 0.114 against the market's 0.114 on the same 272 outcomes: the market was closer by 0.000 (90% range -0.006 to 0.006), so neither is clearly better.
1 hour before the end, 110 outcomes in 76 events: the market's Brier score 0.048 (0 is perfect; always saying the average scores 0.249); the yardstick's 0.047 against the market's 0.048 on the same 110 outcomes: the yardstick was closer by 0.001 (90% range -0.001 to 0.003), so neither is clearly better.
6 hours before the end, 92 outcomes in 66 events: the market's Brier score 0.109 (0 is perfect; always saying the average scores 0.250); the yardstick's 0.110 against the market's 0.109 on the same 92 outcomes: the market was closer by 0.002 (90% range -0.007 to 0.010), so neither is clearly better.
24 hours before the end, 23 outcomes in 9 events: the market's Brier score 0.093 (0 is perfect; always saying the average scores 0.246); the yardstick's 0.089 against the market's 0.093 on the same 23 outcomes: the yardstick was closer by 0.005, over too few events to judge.
1 hour before the end, when the market said:
  0% to 10%, it happened 0% of the time (47 outcomes, 2% said on average)
  50% to 60%, it happened 67% of the time (6 outcomes, 51% said on average)
  90% to 100%, it happened 100% of the time (41 outcomes, 97% said on average)
Buying whichever side the yardstick called at least 5 points cheaper than its best offer, $10 a time, held to the end, after Cabbge's fee and Hyperliquid's settlement fee:
  15 minutes before the end: 42 trades, 21 paid, $11.67 on $420.00 (+2.8%; 90% range -30.4% to +39.6%). 27 more signals had too little at the best offer.
  1 hour before the end: 2 trades, 1 paid, -$9.49 on $20.00 (-47.5%; 90% range -100.0% to +5.1%). 2 more signals had too little at the best offer.
  6 hours before the end: 15 trades, 11 paid, $13.15 on $150.00 (+8.8%; 90% range -29.9% to +54.9%). 1 more signal had too little at the best offer.
4 moments were tried: the best of them looks better than it is. The yardstick is a driftless walk at the last week's volatility; it knows nothing of news, funding or the settling window. A gap is a question, not a trade.
Cabbge's reading of the rules gave Hyperliquid's own result on all 28 outcomes where Hyperliquid said the settling price.
214 settled ranges not scored: a range pays in proportion, not all or nothing.

The whole report, with every trade of the gap rule: data/report.json
```

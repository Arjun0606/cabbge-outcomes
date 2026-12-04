# What the record says

Made 2026-12-04 07:22 UTC by `node cabbge-bot.mjs --outcomes-report data`. A record is the past, not the future.

```
Recorded 2026-11-30 12:40 UTC to 2026-12-04 07:21 UTC: 1,049 snapshots, 4,720 outcomes seen, 4,564 settled.
Scored: 256 settled outcomes in 220 events (outcomes on the same price at the same time, or in one question, count as one event: they rise and fall together).
15 minutes before the end, 226 outcomes in 197 events: the market's Brier score 0.122 (0 is perfect; always saying the average scores 0.247); the yardstick's 0.121 against the market's 0.122 on the same 226 outcomes: the yardstick was closer by 0.001 (90% range -0.006 to 0.008), so neither is clearly better.
1 hour before the end, 90 outcomes in 65 events: the market's Brier score 0.056 (0 is perfect; always saying the average scores 0.249); the yardstick's 0.056 against the market's 0.056 on the same 90 outcomes: the yardstick was closer by 0.000 (90% range -0.002 to 0.002), so neither is clearly better.
6 hours before the end, 71 outcomes in 55 events: the market's Brier score 0.102 (0 is perfect; always saying the average scores 0.250); the yardstick's 0.104 against the market's 0.102 on the same 71 outcomes: the market was closer by 0.002 (90% range -0.005 to 0.010), so neither is clearly better.
24 hours before the end, 6 outcomes in 2 events: the market's Brier score 0.001 (0 is perfect; always saying the average scores 0.000); the yardstick's 0.001 against the market's 0.001 on the same 6 outcomes: the market was closer by 0.000, over too few events to judge.
1 hour before the end, when the market said:
  0% to 10%, it happened 0% of the time (36 outcomes, 2% said on average)
  50% to 60%, it happened 60% of the time (5 outcomes, 52% said on average)
  90% to 100%, it happened 100% of the time (33 outcomes, 97% said on average)
Buying whichever side the yardstick called at least 5 points cheaper than its best offer, $10 a time, held to the end, after Cabbge's fee and Hyperliquid's settlement fee:
  15 minutes before the end: 37 trades, 18 paid, $28.01 on $370.00 (+7.6%; 90% range -30.0% to +53.4%). 26 more signals had too little at the best offer.
  1 hour before the end: 1 trade, 0 paid, -$10.00 on $10.00 (-100.0%). 1 more signal had too little at the best offer.
  6 hours before the end: 7 trades, 5 paid, $23.25 on $70.00 (+33.2%; 90% range -47.1% to +143.4%).
4 moments were tried: the best of them looks better than it is. The yardstick is a driftless walk at the last week's volatility; it knows nothing of news, funding or the settling window. A gap is a question, not a trade.
Cabbge's reading of the rules gave Hyperliquid's own result on all 28 outcomes where Hyperliquid said the settling price.
155 settled ranges not scored: a range pays in proportion, not all or nothing.

The whole report, with every trade of the gap rule: data/report.json
```

# What the record says

Made 2026-12-04 13:47 UTC by `node cabbge-bot.mjs --outcomes-report data`. A record is the past, not the future.

```
Recorded 2026-11-30 12:40 UTC to 2026-12-04 13:46 UTC: 1,126 snapshots, 5,100 outcomes seen, 4,935 settled.
Scored: 273 settled outcomes in 233 events (outcomes on the same price at the same time, or in one question, count as one event: they rise and fall together).
15 minutes before the end, 238 outcomes in 209 events: the market's Brier score 0.121 (0 is perfect; always saying the average scores 0.247); the yardstick's 0.120 against the market's 0.121 on the same 238 outcomes: the yardstick was closer by 0.001 (90% range -0.005 to 0.008), so neither is clearly better.
1 hour before the end, 91 outcomes in 66 events: the market's Brier score 0.055 (0 is perfect; always saying the average scores 0.249); the yardstick's 0.055 against the market's 0.055 on the same 91 outcomes: the yardstick was closer by 0.000 (90% range -0.002 to 0.002), so neither is clearly better.
6 hours before the end, 72 outcomes in 56 events: the market's Brier score 0.101 (0 is perfect; always saying the average scores 0.250); the yardstick's 0.103 against the market's 0.101 on the same 72 outcomes: the market was closer by 0.002 (90% range -0.005 to 0.010), so neither is clearly better.
24 hours before the end, 11 outcomes in 4 events: the market's Brier score 0.043 (0 is perfect; always saying the average scores 0.248); the yardstick's 0.037 against the market's 0.043 on the same 11 outcomes: the yardstick was closer by 0.006, over too few events to judge.
1 hour before the end, when the market said:
  0% to 10%, it happened 0% of the time (36 outcomes, 2% said on average)
  50% to 60%, it happened 60% of the time (5 outcomes, 52% said on average)
  90% to 100%, it happened 100% of the time (34 outcomes, 97% said on average)
Buying whichever side the yardstick called at least 5 points cheaper than its best offer, $10 a time, held to the end, after Cabbge's fee and Hyperliquid's settlement fee:
  15 minutes before the end: 38 trades, 19 paid, $28.90 on $380.00 (+7.6%; 90% range -32.6% to +47.1%). 26 more signals had too little at the best offer.
  1 hour before the end: 1 trade, 0 paid, -$10.00 on $10.00 (-100.0%). 1 more signal had too little at the best offer.
  6 hours before the end: 7 trades, 5 paid, $23.25 on $70.00 (+33.2%; 90% range -47.1% to +143.4%).
4 moments were tried: the best of them looks better than it is. The yardstick is a driftless walk at the last week's volatility; it knows nothing of news, funding or the settling window. A gap is a question, not a trade.
Cabbge's reading of the rules gave Hyperliquid's own result on all 28 outcomes where Hyperliquid said the settling price.
186 settled ranges not scored: a range pays in proportion, not all or nothing.

The whole report, with every trade of the gap rule: data/report.json
```

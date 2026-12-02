# What the record says

Made 2026-12-02 12:17 UTC by `node cabbge-bot.mjs --outcomes-report data`. A record is the past, not the future.

```
Recorded 2026-11-30 12:40 UTC to 2026-12-02 12:16 UTC: 532 snapshots, 2,427 outcomes seen, 2,276 settled.
Scored: 137 settled outcomes in 112 events (outcomes on the same price at the same time, or in one question, count as one event: they rise and fall together).
15 minutes before the end, 122 outcomes in 102 events: the market's Brier score 0.143 (0 is perfect; always saying the average scores 0.248); the yardstick's 0.141 against the market's 0.143 on the same 122 outcomes: the yardstick was closer by 0.002 (90% range -0.008 to 0.012), so neither is clearly better.
1 hour before the end, 53 outcomes in 34 events: the market's Brier score 0.034 (0 is perfect; always saying the average scores 0.246); the yardstick's 0.035 against the market's 0.034 on the same 53 outcomes: the market was closer by 0.000 (90% range -0.002 to 0.002), so neither is clearly better.
6 hours before the end, 33 outcomes in 23 events: the market's Brier score 0.077 (0 is perfect; always saying the average scores 0.244); the yardstick's 0.074 against the market's 0.077 on the same 33 outcomes: the yardstick was closer by 0.003 (90% range -0.003 to 0.012), so neither is clearly better.
1 hour before the end, when the market said:
  0% to 10%, it happened 0% of the time (26 outcomes, 2% said on average)
  90% to 100%, it happened 100% of the time (19 outcomes, 97% said on average)
Buying whichever side the yardstick called at least 5 points cheaper than its best offer, $10 a time, held to the end, after Cabbge's fee and Hyperliquid's settlement fee:
  15 minutes before the end: 18 trades, 9 paid, $82.21 on $180.00 (+45.7%; 90% range -23.4% to +116.4%). 17 more signals had too little at the best offer.
  1 hour before the end: 1 trade, 0 paid, -$10.00 on $10.00 (-100.0%). 1 more signal had too little at the best offer.
  6 hours before the end: 3 trades, 3 paid, $39.38 on $30.00 (+131.3%; 90% range +17.2% to +245.3%).
4 moments were tried: the best of them looks better than it is. The yardstick is a driftless walk at the last week's volatility; it knows nothing of news, funding or the settling window. A gap is a question, not a trade.
Cabbge's reading of the rules gave Hyperliquid's own result on all 14 outcomes where Hyperliquid said the settling price.
14 settled ranges not scored: a range pays in proportion, not all or nothing.

The whole report, with every trade of the gap rule: data/report.json
```

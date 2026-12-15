# What the record says

Made 2026-12-15 09:57 UTC by `node cabbge-bot.mjs --outcomes-report data`. A record is the past, not the future.

```
Recorded 2026-11-30 12:40 UTC to 2026-12-15 09:56 UTC: 4,180 snapshots, 18,866 outcomes seen, 18,704 settled.
Scored: 1,304 settled outcomes in 931 events (outcomes on the same price at the same time, or in one question, count as one event: they rise and fall together).
15 minutes before the end, 1,076 outcomes in 847 events: the market's Brier score 0.091 (0 is perfect; always saying the average scores 0.249); the yardstick's 0.094 against the market's 0.092 on the same 1,072 outcomes: the market was closer by 0.003 (90% range -0.001 to 0.006), so neither is clearly better.
1 hour before the end, 497 outcomes in 252 events: the market's Brier score 0.060 (0 is perfect; always saying the average scores 0.248); the yardstick's 0.066 against the market's 0.060 on the same 494 outcomes: the market was closer by 0.006 (90% range 0.002 to 0.010).
6 hours before the end, 398 outcomes in 241 events: the market's Brier score 0.115 (0 is perfect; always saying the average scores 0.248); the yardstick's 0.123 against the market's 0.116 on the same 395 outcomes: the market was closer by 0.007 (90% range 0.003 to 0.012).
24 hours before the end, 110 outcomes in 34 events: the market's Brier score 0.101 (0 is perfect; always saying the average scores 0.236); the yardstick's 0.100 against the market's 0.104 on the same 107 outcomes: the yardstick was closer by 0.004 (90% range 0.001 to 0.009).
1 hour before the end, when the market said:
  0% to 10%, it happened 0% of the time (190 outcomes, 2% said on average)
  10% to 20%, it happened 23% of the time (22 outcomes, 15% said on average)
  20% to 30%, it happened 25% of the time (20 outcomes, 25% said on average)
  30% to 40%, it happened 0% of the time (14 outcomes, 34% said on average)
  40% to 50%, it happened 50% of the time (10 outcomes, 47% said on average)
  50% to 60%, it happened 57% of the time (21 outcomes, 53% said on average)
  60% to 70%, it happened 47% of the time (17 outcomes, 66% said on average)
  70% to 80%, it happened 75% of the time (12 outcomes, 75% said on average)
  80% to 90%, it happened 75% of the time (20 outcomes, 86% said on average)
  90% to 100%, it happened 99% of the time (171 outcomes, 97% said on average)
Buying whichever side the yardstick called at least 5 points cheaper than its best offer, $10 a time, held to the end, after Cabbge's fee and Hyperliquid's settlement fee:
  15 minutes before the end: 227 trades, 104 paid, $82.08 on $2270.00 (+3.6%; 90% range -12.2% to +21.3%). 129 more signals had too little at the best offer.
  1 hour before the end: 36 trades, 14 paid, -$71.02 on $360.00 (-19.7%; 90% range -49.8% to +14.4%). 62 more signals had too little at the best offer.
  6 hours before the end: 67 trades, 32 paid, -$176.88 on $670.00 (-26.4%; 90% range -45.0% to -6.2%). 15 more signals had too little at the best offer.
  24 hours before the end: 2 trades, 2 paid, $24.51 on $20.00 (+122.6%; 90% range +31.2% to +213.9%). 4 more signals had too little at the best offer.
4 moments were tried: the best of them looks better than it is. The yardstick is a driftless walk at the last week's volatility; it knows nothing of news, funding or the settling window. A gap is a question, not a trade.
Cabbge's reading of the rules gave Hyperliquid's own result on all 105 outcomes where Hyperliquid said the settling price.
1,250 settled ranges not scored: a range pays in proportion, not all or nothing.

The whole report, with every trade of the gap rule: data/report.json
```

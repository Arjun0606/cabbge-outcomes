# What the record says

Made 2026-12-10 17:47 UTC by `node cabbge-bot.mjs --outcomes-report data`. A record is the past, not the future.

```
Recorded 2026-11-30 12:40 UTC to 2026-12-10 17:46 UTC: 2,860 snapshots, 12,877 outcomes seen, 12,715 settled.
Scored: 766 settled outcomes in 575 events (outcomes on the same price at the same time, or in one question, count as one event: they rise and fall together).
15 minutes before the end, 650 outcomes in 518 events: the market's Brier score 0.102 (0 is perfect; always saying the average scores 0.249); the yardstick's 0.102 against the market's 0.103 on the same 646 outcomes: the yardstick was closer by 0.001 (90% range -0.004 to 0.006), so neither is clearly better.
1 hour before the end, 288 outcomes in 160 events: the market's Brier score 0.059 (0 is perfect; always saying the average scores 0.250); the yardstick's 0.064 against the market's 0.060 on the same 285 outcomes: the market was closer by 0.004 (90% range -0.000 to 0.007), so neither is clearly better.
6 hours before the end, 248 outcomes in 158 events: the market's Brier score 0.100 (0 is perfect; always saying the average scores 0.250); the yardstick's 0.101 against the market's 0.102 on the same 245 outcomes: the yardstick was closer by 0.000 (90% range -0.004 to 0.005), so neither is clearly better.
24 hours before the end, 60 outcomes in 20 events: the market's Brier score 0.097 (0 is perfect; always saying the average scores 0.248); the yardstick's 0.098 against the market's 0.102 on the same 57 outcomes: the yardstick was closer by 0.004, over too few events to judge.
1 hour before the end, when the market said:
  0% to 10%, it happened 0% of the time (101 outcomes, 2% said on average)
  10% to 20%, it happened 29% of the time (14 outcomes, 15% said on average)
  20% to 30%, it happened 33% of the time (12 outcomes, 25% said on average)
  30% to 40%, it happened 0% of the time (11 outcomes, 35% said on average)
  40% to 50%, it happened 43% of the time (7 outcomes, 47% said on average)
  50% to 60%, it happened 71% of the time (14 outcomes, 52% said on average)
  60% to 70%, it happened 40% of the time (5 outcomes, 67% said on average)
  70% to 80%, it happened 67% of the time (9 outcomes, 75% said on average)
  80% to 90%, it happened 83% of the time (6 outcomes, 88% said on average)
  90% to 100%, it happened 100% of the time (109 outcomes, 97% said on average)
Buying whichever side the yardstick called at least 5 points cheaper than its best offer, $10 a time, held to the end, after Cabbge's fee and Hyperliquid's settlement fee:
  15 minutes before the end: 146 trades, 76 paid, $173.37 on $1460.00 (+11.9%; 90% range -8.3% to +33.1%). 74 more signals had too little at the best offer.
  1 hour before the end: 19 trades, 8 paid, -$34.90 on $190.00 (-18.4%; 90% range -59.5% to +26.1%). 25 more signals had too little at the best offer.
  6 hours before the end: 48 trades, 29 paid, -$29.55 on $480.00 (-6.2%; 90% range -28.9% to +18.9%). 4 more signals had too little at the best offer.
4 moments were tried: the best of them looks better than it is. The yardstick is a driftless walk at the last week's volatility; it knows nothing of news, funding or the settling window. A gap is a question, not a trade.
Cabbge's reading of the rules gave Hyperliquid's own result on all 70 outcomes where Hyperliquid said the settling price.
791 settled ranges not scored: a range pays in proportion, not all or nothing.

The whole report, with every trade of the gap rule: data/report.json
```

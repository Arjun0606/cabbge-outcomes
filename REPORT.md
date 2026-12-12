# What the record says

Made 2026-12-12 06:47 UTC by `node cabbge-bot.mjs --outcomes-report data`. A record is the past, not the future.

```
Recorded 2026-11-30 12:40 UTC to 2026-12-12 06:46 UTC: 3,279 snapshots, 14,830 outcomes seen, 14,668 settled.
Scored: 951 settled outcomes in 699 events (outcomes on the same price at the same time, or in one question, count as one event: they rise and fall together).
15 minutes before the end, 783 outcomes in 628 events: the market's Brier score 0.097 (0 is perfect; always saying the average scores 0.249); the yardstick's 0.098 against the market's 0.098 on the same 779 outcomes: the market was closer by 0.000 (90% range -0.004 to 0.005), so neither is clearly better.
1 hour before the end, 367 outcomes in 194 events: the market's Brier score 0.056 (0 is perfect; always saying the average scores 0.249); the yardstick's 0.060 against the market's 0.057 on the same 364 outcomes: the market was closer by 0.003 (90% range 0.000 to 0.007).
6 hours before the end, 313 outcomes in 190 events: the market's Brier score 0.113 (0 is perfect; always saying the average scores 0.248); the yardstick's 0.116 against the market's 0.114 on the same 310 outcomes: the market was closer by 0.002 (90% range -0.002 to 0.006), so neither is clearly better.
24 hours before the end, 91 outcomes in 29 events: the market's Brier score 0.100 (0 is perfect; always saying the average scores 0.234); the yardstick's 0.099 against the market's 0.103 on the same 88 outcomes: the yardstick was closer by 0.004 (90% range -0.000 to 0.010), so neither is clearly better.
1 hour before the end, when the market said:
  0% to 10%, it happened 0% of the time (141 outcomes, 2% said on average)
  10% to 20%, it happened 28% of the time (18 outcomes, 15% said on average)
  20% to 30%, it happened 29% of the time (14 outcomes, 25% said on average)
  30% to 40%, it happened 0% of the time (12 outcomes, 35% said on average)
  40% to 50%, it happened 43% of the time (7 outcomes, 47% said on average)
  50% to 60%, it happened 69% of the time (16 outcomes, 53% said on average)
  60% to 70%, it happened 50% of the time (10 outcomes, 65% said on average)
  70% to 80%, it happened 70% of the time (10 outcomes, 75% said on average)
  80% to 90%, it happened 82% of the time (11 outcomes, 87% said on average)
  90% to 100%, it happened 100% of the time (128 outcomes, 97% said on average)
Buying whichever side the yardstick called at least 5 points cheaper than its best offer, $10 a time, held to the end, after Cabbge's fee and Hyperliquid's settlement fee:
  15 minutes before the end: 179 trades, 88 paid, $108.17 on $1790.00 (+6.0%; 90% range -12.3% to +25.1%). 93 more signals had too little at the best offer.
  1 hour before the end: 21 trades, 10 paid, -$25.98 on $210.00 (-12.4%; 90% range -51.3% to +26.0%). 38 more signals had too little at the best offer.
  6 hours before the end: 52 trades, 30 paid, -$51.57 on $520.00 (-9.9%; 90% range -31.3% to +15.5%). 4 more signals had too little at the best offer.
  24 hours before the end: 1 trade, 1 paid, $3.12 on $10.00 (+31.2%). 2 more signals had too little at the best offer.
4 moments were tried: the best of them looks better than it is. The yardstick is a driftless walk at the last week's volatility; it knows nothing of news, funding or the settling window. A gap is a question, not a trade.
Cabbge's reading of the rules gave Hyperliquid's own result on all 84 outcomes where Hyperliquid said the settling price.
940 settled ranges not scored: a range pays in proportion, not all or nothing.

The whole report, with every trade of the gap rule: data/report.json
```

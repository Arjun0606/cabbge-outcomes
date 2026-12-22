# What the record says

Made 2026-12-22 01:07 UTC by `node cabbge-bot.mjs --outcomes-report data`. A record is the past, not the future.

```
Recorded 2026-11-30 12:40 UTC to 2026-12-22 01:06 UTC: 6,049 snapshots, 27,807 outcomes seen, 27,565 settled.
Scored: 2,343 settled outcomes in 1,465 events (outcomes on the same price at the same time, or in one question, count as one event: they rise and fall together).
15 minutes before the end, 1,936 outcomes in 1,338 events: the market's Brier score 0.086 (0 is perfect; always saying the average scores 0.250); the yardstick's 0.093 against the market's 0.087 on the same 1,932 outcomes: the market was closer by 0.006 (90% range 0.004 to 0.009).
1 hour before the end, 771 outcomes in 374 events: the market's Brier score 0.055 (0 is perfect; always saying the average scores 0.250); the yardstick's 0.063 against the market's 0.056 on the same 768 outcomes: the market was closer by 0.007 (90% range 0.004 to 0.010).
6 hours before the end, 596 outcomes in 354 events: the market's Brier score 0.105 (0 is perfect; always saying the average scores 0.250); the yardstick's 0.112 against the market's 0.105 on the same 593 outcomes: the market was closer by 0.006 (90% range 0.003 to 0.010).
24 hours before the end, 176 outcomes in 52 events: the market's Brier score 0.092 (0 is perfect; always saying the average scores 0.250); the yardstick's 0.092 against the market's 0.094 on the same 173 outcomes: the yardstick was closer by 0.002 (90% range -0.002 to 0.006), so neither is clearly better.
1 hour before the end, when the market said:
  0% to 10%, it happened 0% of the time (270 outcomes, 3% said on average)
  10% to 20%, it happened 15% of the time (39 outcomes, 15% said on average)
  20% to 30%, it happened 16% of the time (31 outcomes, 25% said on average)
  30% to 40%, it happened 20% of the time (25 outcomes, 34% said on average)
  40% to 50%, it happened 53% of the time (17 outcomes, 46% said on average)
  50% to 60%, it happened 66% of the time (29 outcomes, 54% said on average)
  60% to 70%, it happened 52% of the time (25 outcomes, 66% said on average)
  70% to 80%, it happened 88% of the time (25 outcomes, 76% said on average)
  80% to 90%, it happened 79% of the time (29 outcomes, 85% said on average)
  90% to 100%, it happened 100% of the time (281 outcomes, 97% said on average)
Buying whichever side the yardstick called at least 5 points cheaper than its best offer, $10 a time, held to the end, after Cabbge's fee and Hyperliquid's settlement fee:
  15 minutes before the end: 369 trades, 153 paid, -$179.40 on $3690.00 (-4.9%; 90% range -17.9% to +8.7%). 214 more signals had too little at the best offer.
  1 hour before the end: 64 trades, 25 paid, -$182.17 on $640.00 (-28.5%; 90% range -51.4% to -4.8%). 77 more signals had too little at the best offer.
  6 hours before the end: 100 trades, 53 paid, -$251.35 on $1000.00 (-25.1%; 90% range -39.0% to -10.3%). 22 more signals had too little at the best offer.
  24 hours before the end: 4 trades, 3 paid, $18.90 on $40.00 (+47.2%; 90% range -34.4% to +128.9%). 5 more signals had too little at the best offer.
4 moments were tried: the best of them looks better than it is. The yardstick is a driftless walk at the last week's volatility; it knows nothing of news, funding or the settling window. A gap is a question, not a trade.
Cabbge's reading of the rules gave Hyperliquid's own result on all 147 outcomes where Hyperliquid said the settling price.
1,892 settled ranges not scored: a range pays in proportion, not all or nothing.

The whole report, with every trade of the gap rule: data/report.json
```

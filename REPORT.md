# What the record says

Made 2026-12-21 04:02 UTC by `node cabbge-bot.mjs --outcomes-report data`. A record is the past, not the future.

```
Recorded 2026-11-30 12:40 UTC to 2026-12-21 04:01 UTC: 5,796 snapshots, 26,543 outcomes seen, 26,299 settled.
Scored: 2,164 settled outcomes in 1,386 events (outcomes on the same price at the same time, or in one question, count as one event: they rise and fall together).
15 minutes before the end, 1,786 outcomes in 1,261 events: the market's Brier score 0.085 (0 is perfect; always saying the average scores 0.250); the yardstick's 0.091 against the market's 0.085 on the same 1,782 outcomes: the market was closer by 0.006 (90% range 0.004 to 0.009).
1 hour before the end, 722 outcomes in 357 events: the market's Brier score 0.056 (0 is perfect; always saying the average scores 0.250); the yardstick's 0.064 against the market's 0.056 on the same 719 outcomes: the market was closer by 0.008 (90% range 0.005 to 0.010).
6 hours before the end, 559 outcomes in 338 events: the market's Brier score 0.105 (0 is perfect; always saying the average scores 0.250); the yardstick's 0.113 against the market's 0.106 on the same 556 outcomes: the market was closer by 0.007 (90% range 0.004 to 0.010).
24 hours before the end, 157 outcomes in 47 events: the market's Brier score 0.097 (0 is perfect; always saying the average scores 0.249); the yardstick's 0.097 against the market's 0.098 on the same 154 outcomes: the yardstick was closer by 0.002 (90% range -0.003 to 0.006), so neither is clearly better.
1 hour before the end, when the market said:
  0% to 10%, it happened 0% of the time (251 outcomes, 3% said on average)
  10% to 20%, it happened 14% of the time (37 outcomes, 15% said on average)
  20% to 30%, it happened 19% of the time (26 outcomes, 25% said on average)
  30% to 40%, it happened 17% of the time (24 outcomes, 34% said on average)
  40% to 50%, it happened 50% of the time (16 outcomes, 46% said on average)
  50% to 60%, it happened 64% of the time (28 outcomes, 54% said on average)
  60% to 70%, it happened 50% of the time (24 outcomes, 66% said on average)
  70% to 80%, it happened 88% of the time (24 outcomes, 76% said on average)
  80% to 90%, it happened 79% of the time (29 outcomes, 85% said on average)
  90% to 100%, it happened 100% of the time (263 outcomes, 97% said on average)
Buying whichever side the yardstick called at least 5 points cheaper than its best offer, $10 a time, held to the end, after Cabbge's fee and Hyperliquid's settlement fee:
  15 minutes before the end: 346 trades, 146 paid, -$131.75 on $3460.00 (-3.8%; 90% range -16.9% to +10.2%). 203 more signals had too little at the best offer.
  1 hour before the end: 62 trades, 24 paid, -$209.71 on $620.00 (-33.8%; 90% range -54.6% to -13.6%). 76 more signals had too little at the best offer.
  6 hours before the end: 97 trades, 51 paid, -$245.70 on $970.00 (-25.3%; 90% range -39.5% to -11.3%). 22 more signals had too little at the best offer.
  24 hours before the end: 4 trades, 3 paid, $18.90 on $40.00 (+47.2%; 90% range -34.4% to +128.9%). 5 more signals had too little at the best offer.
4 moments were tried: the best of them looks better than it is. The yardstick is a driftless walk at the last week's volatility; it knows nothing of news, funding or the settling window. A gap is a question, not a trade.
Cabbge's reading of the rules gave Hyperliquid's own result on all 140 outcomes where Hyperliquid said the settling price.
1,807 settled ranges not scored: a range pays in proportion, not all or nothing.

The whole report, with every trade of the gap rule: data/report.json
```

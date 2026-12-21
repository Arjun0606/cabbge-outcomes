# What the record says

Made 2026-12-21 12:17 UTC by `node cabbge-bot.mjs --outcomes-report data`. A record is the past, not the future.

```
Recorded 2026-11-30 12:40 UTC to 2026-12-21 12:16 UTC: 5,895 snapshots, 27,024 outcomes seen, 26,781 settled.
Scored: 2,232 settled outcomes in 1,411 events (outcomes on the same price at the same time, or in one question, count as one event: they rise and fall together).
15 minutes before the end, 1,846 outcomes in 1,285 events: the market's Brier score 0.085 (0 is perfect; always saying the average scores 0.250); the yardstick's 0.091 against the market's 0.085 on the same 1,842 outcomes: the market was closer by 0.006 (90% range 0.004 to 0.009).
1 hour before the end, 744 outcomes in 363 events: the market's Brier score 0.055 (0 is perfect; always saying the average scores 0.250); the yardstick's 0.063 against the market's 0.055 on the same 741 outcomes: the market was closer by 0.008 (90% range 0.005 to 0.010).
6 hours before the end, 575 outcomes in 343 events: the market's Brier score 0.105 (0 is perfect; always saying the average scores 0.250); the yardstick's 0.112 against the market's 0.105 on the same 572 outcomes: the market was closer by 0.007 (90% range 0.003 to 0.010).
24 hours before the end, 164 outcomes in 48 events: the market's Brier score 0.097 (0 is perfect; always saying the average scores 0.248); the yardstick's 0.096 against the market's 0.098 on the same 161 outcomes: the yardstick was closer by 0.002 (90% range -0.002 to 0.006), so neither is clearly better.
1 hour before the end, when the market said:
  0% to 10%, it happened 0% of the time (263 outcomes, 3% said on average)
  10% to 20%, it happened 14% of the time (37 outcomes, 15% said on average)
  20% to 30%, it happened 17% of the time (29 outcomes, 25% said on average)
  30% to 40%, it happened 17% of the time (24 outcomes, 34% said on average)
  40% to 50%, it happened 50% of the time (16 outcomes, 46% said on average)
  50% to 60%, it happened 64% of the time (28 outcomes, 54% said on average)
  60% to 70%, it happened 52% of the time (25 outcomes, 66% said on average)
  70% to 80%, it happened 88% of the time (24 outcomes, 76% said on average)
  80% to 90%, it happened 79% of the time (29 outcomes, 85% said on average)
  90% to 100%, it happened 100% of the time (269 outcomes, 97% said on average)
Buying whichever side the yardstick called at least 5 points cheaper than its best offer, $10 a time, held to the end, after Cabbge's fee and Hyperliquid's settlement fee:
  15 minutes before the end: 352 trades, 146 paid, -$191.75 on $3520.00 (-5.4%; 90% range -18.7% to +8.7%). 211 more signals had too little at the best offer.
  1 hour before the end: 62 trades, 24 paid, -$209.71 on $620.00 (-33.8%; 90% range -54.6% to -13.6%). 77 more signals had too little at the best offer.
  6 hours before the end: 97 trades, 51 paid, -$245.70 on $970.00 (-25.3%; 90% range -39.5% to -11.3%). 22 more signals had too little at the best offer.
  24 hours before the end: 4 trades, 3 paid, $18.90 on $40.00 (+47.2%; 90% range -34.4% to +128.9%). 5 more signals had too little at the best offer.
4 moments were tried: the best of them looks better than it is. The yardstick is a driftless walk at the last week's volatility; it knows nothing of news, funding or the settling window. A gap is a question, not a trade.
Cabbge's reading of the rules gave Hyperliquid's own result on all 147 outcomes where Hyperliquid said the settling price.
1,844 settled ranges not scored: a range pays in proportion, not all or nothing.

The whole report, with every trade of the gap rule: data/report.json
```

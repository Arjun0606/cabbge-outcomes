# What the record says

Made 2026-12-18 21:22 UTC by `node cabbge-bot.mjs --outcomes-report data`. A record is the past, not the future.

```
Recorded 2026-11-30 12:40 UTC to 2026-12-18 21:21 UTC: 5,180 snapshots, 23,572 outcomes seen, 23,351 settled.
Scored: 1,859 settled outcomes in 1,218 events (outcomes on the same price at the same time, or in one question, count as one event: they rise and fall together).
15 minutes before the end, 1,522 outcomes in 1,106 events: the market's Brier score 0.086 (0 is perfect; always saying the average scores 0.250); the yardstick's 0.089 against the market's 0.087 on the same 1,518 outcomes: the market was closer by 0.002 (90% range -0.001 to 0.005), so neither is clearly better.
1 hour before the end, 652 outcomes in 317 events: the market's Brier score 0.058 (0 is perfect; always saying the average scores 0.250); the yardstick's 0.063 against the market's 0.058 on the same 649 outcomes: the market was closer by 0.005 (90% range 0.002 to 0.008).
6 hours before the end, 520 outcomes in 306 events: the market's Brier score 0.107 (0 is perfect; always saying the average scores 0.250); the yardstick's 0.113 against the market's 0.108 on the same 517 outcomes: the market was closer by 0.005 (90% range 0.002 to 0.009).
24 hours before the end, 152 outcomes in 46 events: the market's Brier score 0.090 (0 is perfect; always saying the average scores 0.247); the yardstick's 0.088 against the market's 0.091 on the same 149 outcomes: the yardstick was closer by 0.003 (90% range -0.001 to 0.007), so neither is clearly better.
1 hour before the end, when the market said:
  0% to 10%, it happened 0% of the time (232 outcomes, 3% said on average)
  10% to 20%, it happened 19% of the time (26 outcomes, 15% said on average)
  20% to 30%, it happened 21% of the time (24 outcomes, 25% said on average)
  30% to 40%, it happened 14% of the time (21 outcomes, 34% said on average)
  40% to 50%, it happened 53% of the time (15 outcomes, 46% said on average)
  50% to 60%, it happened 58% of the time (24 outcomes, 53% said on average)
  60% to 70%, it happened 45% of the time (22 outcomes, 66% said on average)
  70% to 80%, it happened 84% of the time (19 outcomes, 76% said on average)
  80% to 90%, it happened 78% of the time (27 outcomes, 85% said on average)
  90% to 100%, it happened 100% of the time (242 outcomes, 97% said on average)
Buying whichever side the yardstick called at least 5 points cheaper than its best offer, $10 a time, held to the end, after Cabbge's fee and Hyperliquid's settlement fee:
  15 minutes before the end: 278 trades, 137 paid, $188.24 on $2780.00 (+6.8%; 90% range -7.0% to +21.7%). 152 more signals had too little at the best offer.
  1 hour before the end: 48 trades, 23 paid, -$80.68 on $480.00 (-16.8%; 90% range -42.3% to +8.6%). 62 more signals had too little at the best offer.
  6 hours before the end: 87 trades, 49 paid, -$171.80 on $870.00 (-19.7%; 90% range -35.6% to -4.2%). 16 more signals had too little at the best offer.
  24 hours before the end: 4 trades, 3 paid, $18.90 on $40.00 (+47.2%; 90% range -34.4% to +128.9%). 5 more signals had too little at the best offer.
4 moments were tried: the best of them looks better than it is. The yardstick is a driftless walk at the last week's volatility; it knows nothing of news, funding or the settling window. A gap is a question, not a trade.
Cabbge's reading of the rules gave Hyperliquid's own result on all 126 outcomes where Hyperliquid said the settling price.
1,586 settled ranges not scored: a range pays in proportion, not all or nothing.

The whole report, with every trade of the gap rule: data/report.json
```

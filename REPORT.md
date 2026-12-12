# What the record says

Made 2026-12-12 20:32 UTC by `node cabbge-bot.mjs --outcomes-report data`. A record is the past, not the future.

```
Recorded 2026-11-30 12:40 UTC to 2026-12-12 20:31 UTC: 3,443 snapshots, 15,555 outcomes seen, 15,394 settled.
Scored: 993 settled outcomes in 727 events (outcomes on the same price at the same time, or in one question, count as one event: they rise and fall together).
15 minutes before the end, 819 outcomes in 656 events: the market's Brier score 0.094 (0 is perfect; always saying the average scores 0.249); the yardstick's 0.098 against the market's 0.095 on the same 815 outcomes: the market was closer by 0.003 (90% range -0.002 to 0.007), so neither is clearly better.
1 hour before the end, 384 outcomes in 198 events: the market's Brier score 0.056 (0 is perfect; always saying the average scores 0.249); the yardstick's 0.062 against the market's 0.057 on the same 381 outcomes: the market was closer by 0.005 (90% range 0.002 to 0.009).
6 hours before the end, 318 outcomes in 191 events: the market's Brier score 0.111 (0 is perfect; always saying the average scores 0.249); the yardstick's 0.115 against the market's 0.112 on the same 315 outcomes: the market was closer by 0.003 (90% range -0.001 to 0.008), so neither is clearly better.
24 hours before the end, 91 outcomes in 29 events: the market's Brier score 0.100 (0 is perfect; always saying the average scores 0.234); the yardstick's 0.099 against the market's 0.103 on the same 88 outcomes: the yardstick was closer by 0.004 (90% range -0.000 to 0.010), so neither is clearly better.
1 hour before the end, when the market said:
  0% to 10%, it happened 0% of the time (144 outcomes, 2% said on average)
  10% to 20%, it happened 25% of the time (20 outcomes, 15% said on average)
  20% to 30%, it happened 27% of the time (15 outcomes, 25% said on average)
  30% to 40%, it happened 0% of the time (12 outcomes, 35% said on average)
  40% to 50%, it happened 43% of the time (7 outcomes, 47% said on average)
  50% to 60%, it happened 71% of the time (17 outcomes, 53% said on average)
  60% to 70%, it happened 45% of the time (11 outcomes, 66% said on average)
  70% to 80%, it happened 70% of the time (10 outcomes, 75% said on average)
  80% to 90%, it happened 83% of the time (12 outcomes, 86% said on average)
  90% to 100%, it happened 100% of the time (136 outcomes, 97% said on average)
Buying whichever side the yardstick called at least 5 points cheaper than its best offer, $10 a time, held to the end, after Cabbge's fee and Hyperliquid's settlement fee:
  15 minutes before the end: 187 trades, 88 paid, $28.17 on $1870.00 (+1.5%; 90% range -15.8% to +19.8%). 100 more signals had too little at the best offer.
  1 hour before the end: 22 trades, 11 paid, -$7.13 on $220.00 (-3.2%; 90% range -43.1% to +36.3%). 46 more signals had too little at the best offer.
  6 hours before the end: 53 trades, 30 paid, -$61.57 on $530.00 (-11.6%; 90% range -33.3% to +13.3%). 7 more signals had too little at the best offer.
  24 hours before the end: 1 trade, 1 paid, $3.12 on $10.00 (+31.2%). 2 more signals had too little at the best offer.
4 moments were tried: the best of them looks better than it is. The yardstick is a driftless walk at the last week's volatility; it knows nothing of news, funding or the settling window. A gap is a question, not a trade.
Cabbge's reading of the rules gave Hyperliquid's own result on all 84 outcomes where Hyperliquid said the settling price.
1,001 settled ranges not scored: a range pays in proportion, not all or nothing.

The whole report, with every trade of the gap rule: data/report.json
```

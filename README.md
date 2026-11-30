# Hyperliquid's outcome markets, recorded

Hyperliquid's outcome markets (HIP-4) as they trade. Hyperliquid keeps every result for good but none
of the prices once an outcome settles, so nobody can backtest these markets from its data alone; this
repository keeps them. Every 5 minutes a GitHub workflow takes one snapshot with Cabbge's runner
(`cabbge-bot.mjs`, 0.56.0, committed here) and commits it. It reads Hyperliquid's public data only:
no key, no account, nothing that can trade.

## What is in `data/`

- `outcomes.csv`: each outcome once, when first seen: its kind, the price it settles on, its level
  or band, when it ends, how a price exactly at the level settles, who listed it, and Hyperliquid's
  fee multiplier there.
- `quotes-<day>.csv`: every snapshot: each open outcome's best bid and offer with their sizes, the
  price it settles on, that price's last week of volatility, and Cabbge's yardstick (a driftless walk
  at that volatility), all as known at that moment and nothing from later.
- `candles-<month>.csv`: each outcome's trades in 5-minute bars, bars with trades only.
- `settled.csv`: each result as Hyperliquid gives it, beside Cabbge's own reading of the rules where
  Hyperliquid says the settling price.
- `report.json`, and `REPORT.md` at the top: what the record says, made again about hourly.

Times are UTC. Prices are the first side's (Yes); the second side's book is its mirror.

## Read it

```
node cabbge-bot.mjs --outcomes-report data      # how well prices called the results, and the yardstick's gaps after every fee
```

```python
import cabbge                                   # Cabbge's Python package
rec = cabbge.outcome_record("data")             # every file as rows: pandas.DataFrame(rec["quotes"])
```

## How it runs

`.github/workflows/record.yml`, every 5 minutes. GitHub starts scheduled runs late when it is busy
and sometimes skips one; the report allows for that. To record on a machine of your own instead:
`node cabbge-bot.mjs --record-outcomes data`.

A record is the past, not the future. Nothing here is advice to trade.

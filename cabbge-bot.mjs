#!/usr/bin/env node
var __defProp = Object.defineProperty;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __esm = (fn, res) => function __init() {
  return fn && (res = (0, fn[__getOwnPropNames(fn)[0]])(fn = 0)), res;
};
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};

// src/lib/hl.ts
function requestWeight(body) {
  const type = String(body.type);
  if (["l2Book", "allMids", "clearinghouseState", "orderStatus", "spotClearinghouseState", "exchangeStatus"].includes(type)) return 2;
  if (type === "userRole") return 60;
  return 20;
}
function extraWeight(body, answer) {
  const items = Array.isArray(answer) ? answer.length : 0;
  const type = String(body.type);
  if (["recentTrades", "historicalOrders", "userFills", "userFillsByTime", "fundingHistory", "userFunding", "nonUserFundingUpdates"].includes(type)) return Math.floor(items / 20);
  if (type === "candleSnapshot") return Math.floor(items / 60);
  return 0;
}
function limiterFor(base) {
  const host = new URL(base).host;
  if (!limiters.has(host)) limiters.set(host, new WeightLimiter());
  return limiters.get(host);
}
async function fetchFills(post, user, startTime, endTime, maxPages = 6, giveUp) {
  let fills = [];
  let from = startTime;
  for (let page = 0; page < maxPages; page++) {
    const batch = await post({ type: "userFillsByTime", user, startTime: from, endTime, aggregateByTime: true }) ?? [];
    if (!batch.length) return { fills, truncated: false };
    fills = fills.concat(batch.filter(isPerpFill));
    if (batch.length < PAGE) return { fills, truncated: false };
    if (giveUp?.(fills)) return { fills, truncated: true };
    from = batch[batch.length - 1].time + 1;
  }
  return { fills, truncated: true };
}
function readMarkets(raw, venue) {
  const [meta, ctxs] = raw ?? [];
  const markets = [];
  (meta?.universe ?? []).forEach((asset, i) => {
    const ctx = ctxs?.[i];
    if (!ctx || asset.isDelisted || !plainMarketName(asset.name)) return;
    const markPx = Number(ctx.markPx ?? ctx.oraclePx);
    if (!(markPx > 0)) return;
    markets.push({
      asset: venue ? 1e5 + venue.index * 1e4 + i : i,
      name: asset.name,
      dex: venue?.dex ?? "",
      venue: venue?.name ?? "Hyperliquid",
      szDecimals: asset.szDecimals,
      maxLeverage: asset.maxLeverage,
      markPx,
      midPx: Number(ctx.midPx ?? markPx),
      prevDayPx: Number(ctx.prevDayPx),
      funding: Number(ctx.funding),
      dayVolume: Number(ctx.dayNtlVlm),
      openInterest: Number(ctx.openInterest ?? 0) * markPx,
      // Seen live: "noCross" and "strictIsolated" (both isolated only), or the older onlyIsolated flag.
      isolatedOnly: Boolean(asset.onlyIsolated) || asset.marginMode === "noCross" || asset.marginMode === "strictIsolated",
      feeScale: venue ? Number(asset.deployerFeeScale ?? 0) : 0,
      growthMode: venue ? asset.growthMode === "enabled" : false
    });
  });
  return markets;
}
async function fetchMarkets(post) {
  return readMarkets(await post({ type: "metaAndAssetCtxs" }), null).sort((a, b) => b.dayVolume - a.dayVolume);
}
function marketFeeRates(rates, market) {
  const discounted = (rate2) => rate2 > 0 ? rate2 * (1 - rates.referralDiscount) : rate2;
  const taker = discounted(rates.taker);
  const maker = discounted(rates.maker);
  if (!market || !market.dex) return { taker, maker };
  const share2 = market.feeScale <= 1 ? 1 + market.feeScale : 2 * market.feeScale;
  const growth = market.growthMode ? 0.1 : 1;
  return { taker: taker * share2 * growth, maker: maker > 0 ? maker * share2 * growth : maker * growth };
}
async function fetchCandleRange(post, coin, interval, startTime, endTime) {
  const raw = await post({ type: "candleSnapshot", req: { coin, interval, startTime, endTime } }) ?? [];
  return raw.map(toCandle);
}
function toCandle(raw) {
  return { time: Math.floor(raw.t / 1e3), open: Number(raw.o), high: Number(raw.h), low: Number(raw.l), close: Number(raw.c), volume: Number(raw.v ?? 0) };
}
function toBook(raw) {
  const side = (levels) => (levels ?? []).map((l) => ({ px: Number(l.px), sz: Number(l.sz) }));
  const time2 = Number(raw?.time);
  return { bids: side(raw?.levels?.[0]), asks: side(raw?.levels?.[1]), ...Number.isFinite(time2) && time2 > 0 ? { time: time2 } : {} };
}
function accountModeOf(raw) {
  if (raw === "unifiedAccount") return "unified";
  if (raw === "portfolioMargin") return "portfolio";
  return "separate";
}
async function accountMode(post, user, fresh) {
  const cache = modeCache.get(post) ?? /* @__PURE__ */ new Map();
  modeCache.set(post, cache);
  const key = user.toLowerCase();
  const hit = cache.get(key);
  if (!fresh && hit && Date.now() - hit.at < ACCOUNT_MODE_RECHECK) return hit.mode;
  const mode = accountModeOf(await post({ type: "userAbstraction", user }).catch(() => null));
  cache.set(key, { at: Date.now(), mode });
  return mode;
}
async function fetchAccount(post, user, dexes = [], opts = {}) {
  const all = ["", ...dexes.filter((d) => d)];
  const [mode, ...states] = await Promise.all([
    accountMode(post, user, Boolean(opts.fresh)),
    ...all.map((dex) => post(dex ? { type: "clearinghouseState", user, dex } : { type: "clearinghouseState", user }))
  ]);
  const venues = {};
  const positions = [];
  let perpValue = 0;
  let marginUsed = 0;
  let perpFree = 0;
  states.forEach((state, i) => {
    const dex = all[i];
    const value = Number(state?.marginSummary?.accountValue ?? 0);
    venues[dex] = value;
    perpValue += value;
    marginUsed += Number(state?.marginSummary?.totalMarginUsed ?? 0);
    perpFree += Number(state?.withdrawable ?? 0);
    for (const entry of state?.assetPositions ?? []) {
      const p = entry.position;
      if (!p || Number(p.szi) === 0) continue;
      positions.push({
        coin: p.coin,
        dex,
        size: Number(p.szi),
        entryPx: Number(p.entryPx ?? 0),
        value: Number(p.positionValue),
        unrealizedPnl: Number(p.unrealizedPnl),
        liquidationPx: p.liquidationPx == null ? null : Number(p.liquidationPx),
        leverage: Number(p.leverage?.value ?? 0),
        isolated: p.leverage?.type === "isolated"
      });
    }
  });
  if (mode === "separate") return { mode, accountValue: perpValue, marginUsed, withdrawable: perpFree, positions, venues };
  const spot = await post({ type: "spotClearinghouseState", user });
  const usdc = (spot?.balances ?? []).find((b) => Number(b.token) === 0);
  const free = (spot?.tokenToAvailableAfterMaintenance ?? []).find((t) => Number(t?.[0]) === 0);
  let accountValue = Number(usdc?.total ?? perpValue);
  if (mode === "portfolio") {
    const portfolio = await post({ type: "portfolio", user }) ?? [];
    const day2 = portfolio.find((p) => p?.[0] === "day")?.[1]?.accountValueHistory ?? [];
    const latest = Number(day2[day2.length - 1]?.[1]);
    if (Number.isFinite(latest)) accountValue = latest;
  }
  return { mode, accountValue, marginUsed, withdrawable: Math.max(0, Number(free?.[1] ?? 0)), positions, venues };
}
async function fetchOpenOrders(post, user, dexes = []) {
  const lists = await Promise.all(["", ...new Set(dexes.filter((d) => d))].map((dex) => post(dex ? { type: "frontendOpenOrders", user, dex } : { type: "frontendOpenOrders", user })));
  const orders = lists.flatMap((list) => Array.isArray(list) ? list : []).filter((o) => typeof o?.coin === "string" && isPerpFill(o));
  return orders.map((o) => {
    const wholePosition = Boolean(o.isPositionTpsl) || o.isTrigger && Number(o.sz) === 0;
    const type = String(o.orderType ?? "");
    return {
      coin: o.coin,
      oid: Number(o.oid),
      side: o.side,
      kind: o.isTrigger && /stop/i.test(type) ? "stop" : o.isTrigger && /take profit/i.test(type) ? "target" : "entry",
      orderType: type,
      size: wholePosition ? Infinity : Number(o.sz),
      limitPx: Number(o.limitPx),
      triggerPx: o.isTrigger ? Number(o.triggerPx) : null,
      reduceOnly: Boolean(o.reduceOnly),
      wholePosition,
      time: Number(o.timestamp ?? 0),
      // Checked live (28 Nov 2026): a stop sent with an entry waits in the entry's "children" until it fills.
      stopPx: (() => {
        const child = (Array.isArray(o.children) ? o.children : []).find((c) => /stop/i.test(String(c.orderType ?? "")));
        return child ? Number(child.triggerPx) : null;
      })()
    };
  });
}
function entriesFrom(orders) {
  return orders.filter((o) => o.kind === "entry" && !o.reduceOnly && o.triggerPx == null).map((o) => ({ coin: o.coin, buy: o.side === "B", size: o.size, limitPx: o.limitPx, stopPx: o.stopPx }));
}
var NETWORKS, API_URL, WS_URL, WEIGHT_PER_MINUTE, WeightLimiter, limiters, createFetcher, liveFetcher, PAGE, isPerpFill, plainMarketName, IDLE_VENUE_RECHECK, modeCache, ACCOUNT_MODE_RECHECK, SENDING_ALLOWED;
var init_hl = __esm({
  "src/lib/hl.ts"() {
    "use strict";
    NETWORKS = {
      mainnet: { api: "https://api.hyperliquid.xyz", ws: "wss://api.hyperliquid.xyz/ws", label: "Main network", chain: "Mainnet" },
      testnet: { api: "https://api.hyperliquid-testnet.xyz", ws: "wss://api.hyperliquid-testnet.xyz/ws", label: "Test network", chain: "Testnet" },
      practice: { api: "https://api.hyperliquid.xyz", ws: "wss://api.hyperliquid.xyz/ws", label: "Practice", chain: "Mainnet" }
    };
    API_URL = NETWORKS.mainnet.api;
    WS_URL = NETWORKS.mainnet.ws;
    WEIGHT_PER_MINUTE = 1e3;
    WeightLimiter = class {
      log = [];
      queue = Promise.resolve();
      cap;
      windowMs;
      /** Told when a request has to wait for room, with how long. The runner's backtest says so instead of sitting silent. */
      onWait;
      constructor(cap = WEIGHT_PER_MINUTE, windowMs = 6e4) {
        this.cap = cap;
        this.windowMs = windowMs;
      }
      used(now = Date.now()) {
        this.log = this.log.filter((entry) => now - entry.at < this.windowMs);
        return this.log.reduce((sum, entry) => sum + entry.weight, 0);
      }
      /** Waits until `weight` fits, then records it. Requests are served in the order they asked. */
      take(weight) {
        const turn = this.queue.then(async () => {
          const w = Math.min(weight, this.cap);
          for (; ; ) {
            const now = Date.now();
            if (this.used(now) + w <= this.cap) {
              this.log.push({ at: now, weight: w });
              return;
            }
            const oldest = this.log[0];
            const wait = Math.max(25, oldest.at + this.windowMs - now + 1);
            this.onWait?.(wait);
            await new Promise((resolve2) => setTimeout(resolve2, wait));
          }
        });
        this.queue = turn.catch(() => void 0);
        return turn;
      }
      /** Weight learned only from the answer is booked when it is known. */
      add(weight) {
        if (weight > 0) this.log.push({ at: Date.now(), weight });
      }
    };
    limiters = /* @__PURE__ */ new Map();
    createFetcher = (base, limiter = limiterFor(base)) => async (body) => {
      for (let attempt = 0; ; attempt++) {
        await limiter.take(requestWeight(body));
        const response = await fetch(`${base}/info`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(body)
        });
        if (response.status === 429 && attempt < 2) {
          await new Promise((resolve2) => setTimeout(resolve2, 1e4 * (attempt + 1)));
          continue;
        }
        if (response.status === 429) throw new Error("Hyperliquid is limiting requests from this connection, probably because another tab or app is using it too. Wait a minute and try again.");
        if (!response.ok) throw new Error(`Hyperliquid answered with status ${response.status}.`);
        const answer = await response.json();
        limiter.add(extraWeight(body, answer));
        return answer;
      }
    };
    liveFetcher = createFetcher(API_URL);
    PAGE = 2e3;
    isPerpFill = (f) => !f.coin.startsWith("@") && !f.coin.includes("/");
    plainMarketName = (name) => typeof name === "string" && /^([A-Za-z0-9]{1,12}:)?[A-Za-z0-9][A-Za-z0-9._-]{0,23}$/.test(name);
    IDLE_VENUE_RECHECK = 10 * 6e4;
    modeCache = /* @__PURE__ */ new WeakMap();
    ACCOUNT_MODE_RECHECK = 5 * 6e4;
    SENDING_ALLOWED = ["testnet", "practice"];
  }
});

// src/lib/format.ts
function usd(value, opts = {}) {
  const abs = Math.abs(value);
  const cents = opts.cents ?? abs < 100;
  const body = abs.toLocaleString("en-US", {
    minimumFractionDigits: cents ? 2 : 0,
    maximumFractionDigits: cents ? 2 : 0
  });
  const nothing = Number(abs.toFixed(cents ? 2 : 0)) === 0;
  const sign2 = nothing ? "" : value < 0 ? "\u2212" : opts.sign && value > 0 ? "+" : "";
  return `${sign2}$${body}`;
}
function utcTime(ms) {
  const d = new Date(ms);
  return `${String(d.getUTCHours()).padStart(2, "0")}:${String(d.getUTCMinutes()).padStart(2, "0")} UTC`;
}
function duration(minutes) {
  const total = Math.max(1, Math.ceil(minutes - 1e-9));
  if (total < 60) return `${total} min`;
  const hours = Math.floor(total / 60);
  const rest = total % 60;
  return rest ? `${hours} h ${rest} min` : `${hours} h`;
}
function listOf(items) {
  if (items.length <= 2) return items.join(" and ");
  return `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;
}
function roundPrice(price, szDecimals) {
  if (!(price > 0)) return 0;
  if (magnitudeOf(price) > 5) return Math.round(price);
  const rounded = Number(price.toFixed(priceDecimals(price, szDecimals)));
  return Number(rounded.toFixed(priceDecimals(rounded, szDecimals)));
}
function roundPriceToward(price, szDecimals, direction) {
  if (!(price > 0)) return 0;
  const decimals = priceDecimals(price, szDecimals);
  const factor = 10 ** decimals;
  const scaled2 = price * factor;
  const whole = direction === "down" ? Math.floor(scaled2 + 1e-9) : Math.ceil(scaled2 - 1e-9);
  return Number((whole / factor).toFixed(decimals));
}
function priceDecimals(price, szDecimals) {
  if (!(price > 0)) return 2;
  const maxDecimals = Math.max(0, 6 - szDecimals);
  return Math.max(0, Math.min(maxDecimals, 5 - magnitudeOf(price)));
}
function magnitudeOf(price) {
  let m = Math.floor(Math.log10(price)) + 1;
  if (10 ** (m - 1) > price) m -= 1;
  else if (10 ** m <= price) m += 1;
  return m;
}
function floorTo(value, decimals) {
  const factor = 10 ** decimals;
  return Math.floor(value * factor + 1e-9) / factor;
}
var init_format = __esm({
  "src/lib/format.ts"() {
    "use strict";
  }
});

// src/lib/sizing.ts
function safeIsolatedLeverage(stopReach, maxLeverage) {
  const wanted = Math.max(2 * stopReach, stopReach + LIQUIDATION_CUSHION);
  return Math.min(maxLeverage, Math.floor(1 / (wanted + 1 / (2 * maxLeverage)) + 1e-9));
}
function marketLimitPrice(best, side, szDecimals, slippage = MARKET_SLIPPAGE) {
  return side === "long" ? roundPriceToward(best * (1 + slippage), szDecimals, "down") : roundPriceToward(best * (1 - slippage), szDecimals, "up");
}
function averageFill(levels, size2, limit) {
  let left2 = size2;
  let cost = 0;
  for (const level of levels) {
    if (limit != null && (limit >= levels[0].px ? level.px > limit : level.px < limit)) break;
    const take = Math.min(left2, level.sz);
    cost += take * level.px;
    left2 -= take;
    if (left2 <= 1e-12) break;
  }
  const filled = size2 - Math.max(0, left2);
  return { price: filled > 0 ? cost / filled : 0, filled };
}
function sizeTrade(raw) {
  const px = (value) => value != null && value > 0 ? roundPrice(value, raw.szDecimals) : value;
  const input = { ...raw, entry: raw.entryIsMarket ? raw.entry : px(raw.entry) ?? 0, stop: px(raw.stop), target: px(raw.target) };
  const { side, stop, target, risk } = input;
  let entry = input.entry;
  const long = side === "long";
  const problems = [];
  const notes = [];
  if (!(entry > 0)) problems.push("Waiting for a price.");
  if (!(risk > 0)) problems.push("Enter how much you accept losing on this trade.");
  if (stop == null || !(stop > 0)) problems.push("Enter a stop price. The size is worked out from it.");
  else if (entry > 0 && (long ? stop >= entry : stop <= entry)) {
    problems.push(long ? "For a long, the stop goes below the entry price." : "For a short, the stop goes above the entry price.");
  }
  if (target != null && target > 0 && entry > 0 && (long ? target <= entry : target >= entry)) {
    problems.push(long ? "For a long, the target goes above the entry price." : "For a short, the target goes below the entry price.");
  }
  const held = input.holding && Math.abs(input.holding.size) > 0 ? input.holding : null;
  if (held && held.size > 0 !== long) {
    const heldSide = held.size > 0 ? "long" : "short";
    problems.push(
      `You hold a ${heldSide} of ${Math.abs(held.size).toLocaleString("en-US", { maximumFractionDigits: 8 })} ${held.coin} here. On Hyperliquid a ${side} order would close it first rather than open a ${side}. Close the ${heldSide} first, then open a ${side} if you still want one.`
    );
  }
  const waiting = input.waitingEntry && input.waitingEntry.buy !== long ? input.waitingEntry : null;
  if (waiting) {
    problems.push(`An entry to ${waiting.buy ? "buy" : "sell"} ${waiting.coin} is waiting in the book. A ${side} now would net against it when it fills. Cancel it first, then try again.`);
  }
  if (problems.length || stop == null) return { ...EMPTY, problems };
  const best = input.book?.[0]?.px;
  const marketable = !input.entryIsMarket && best != null && (long ? entry >= best : entry <= best);
  if (marketable && input.postOnly) {
    return { ...EMPTY, problems: [`Post only: at this price the order would fill at once, so the exchange would cancel it. Put it ${long ? "below the best ask" : "above the best bid"}, or turn post only off.`] };
  }
  if (marketable) notes.push("This price is past the current price, so the order fills at once, like a market order.");
  const entryPaysTaker = input.entryIsMarket || marketable || Boolean(input.worstCaseEntry);
  if (input.worstCaseEntry && input.entryIsMarket) entry = marketLimitPrice(entry, side, input.szDecimals, LOCKED_MARKET_SLIPPAGE);
  const rested = isRested(input);
  const cabbgeRate = rested ? Math.min(input.cabbgeRate, RESTED_RATE) : input.cabbgeRate;
  const entryRate = (entryPaysTaker ? input.takerRate : input.makerRate) + cabbgeRate;
  const stopRate = input.takerRate + cabbgeRate + (input.stopSlippage ?? 0);
  const sizeAt = (price) => floorTo(risk / (Math.abs(price - stop) + price * entryRate + stop * stopRate), input.szDecimals);
  let size2 = sizeAt(entry);
  if (input.entryIsMarket && !input.worstCaseEntry && input.book?.length && size2 > 0) {
    const book = input.book;
    const limitPx = marketLimitPrice(entry, side, input.szDecimals);
    const step = 10 ** -input.szDecimals;
    const lossFor = (units) => {
      const fill = averageFill(book, units * step, limitPx);
      if (fill.filled + 1e-12 < units * step) return Infinity;
      return units * step * (Math.abs(fill.price - stop) + fill.price * entryRate + stop * stopRate);
    };
    let low = 0;
    let high = Math.round(size2 / step);
    while (low < high) {
      const mid = Math.ceil((low + high) / 2);
      if (lossFor(mid) <= risk) low = mid;
      else high = mid - 1;
    }
    const depthLimited = low < Math.round(size2 / step) && lossFor(low + 1) === Infinity;
    size2 = Number((low * step).toFixed(input.szDecimals));
    if (size2 > 0) entry = averageFill(book, size2, limitPx).price;
    if (depthLimited) {
      notes.push("The order book is thin within 1% of the price, so the size is cut to what it can fill. This trade risks less than you entered.");
    }
  }
  if (input.worstCaseEntry && input.entryIsMarket && input.book?.length && size2 > 0 && averageFill(input.book, size2, entry).filled + 1e-12 < size2) {
    notes.push(`The order book holds less than this within ${(LOCKED_MARKET_SLIPPAGE * 100).toFixed(2)}% of the price, so the entry may fill only in part. The stop covers whatever fills.`);
  }
  const notional = size2 * entry;
  if (size2 <= 0 || notional < MIN_ORDER_VALUE) {
    const needed = MIN_ORDER_VALUE / entry * (Math.abs(entry - stop) + entry * entryRate + stop * stopRate);
    return {
      ...EMPTY,
      problems: [
        `Hyperliquid's smallest order is $${MIN_ORDER_VALUE}. With this stop that needs about $${needed.toFixed(2)} of risk. Raise the risk or move the stop closer.`
      ]
    };
  }
  const money2 = (value) => `$${value.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  const priceLossAtStop = size2 * Math.abs(entry - stop);
  const exchangeFeesIfStopped = size2 * entry * (entryRate - cabbgeRate) + size2 * stop * input.takerRate;
  const cabbgeFeesIfStopped = size2 * (entry + stop) * cabbgeRate;
  const feesIfStopped = exchangeFeesIfStopped + cabbgeFeesIfStopped;
  const slippageAllowance = size2 * stop * (input.stopSlippage ?? 0);
  const lossAtStop = priceLossAtStop + feesIfStopped + slippageAllowance;
  if (held) {
    const pnl = held.unrealizedPnl;
    notes.push(
      `${pnl < 0 ? "This adds to a losing position: your" : "This adds to your"} ${long ? "long" : "short"} of ${Math.abs(held.size).toLocaleString("en-US", { maximumFractionDigits: 8 })} ${held.coin}, ${pnl < 0 ? "down" : "up"} ${money2(Math.abs(pnl))} now. The new stop covers the ${size2} added; the stop already on the position stays where it is.`
    );
  }
  const lossAtWorstFill = priceLossAtStop + feesIfStopped + size2 * stop * Math.max(input.worstStopFill ?? 0, input.stopSlippage ?? 0);
  if (lossAtWorstFill > lossAtStop * 1.5) {
    notes.push(
      `If the stop filled as late as the worst real stop measured on markets like this (${((input.worstStopFill ?? 0) * 100).toFixed(2)}% past its price), this trade would lose $${lossAtWorstFill.toFixed(2)}. A stop further away, with a smaller size, narrows that gap.`
    );
  }
  let gainAtTarget = null;
  let feesIfTarget = null;
  if (target != null && target > 0) {
    feesIfTarget = size2 * entry * entryRate + size2 * target * (input.takerRate + cabbgeRate);
    gainAtTarget = size2 * Math.abs(target - entry) - feesIfTarget;
  }
  const fundingPerDay = notional * input.fundingPerHour * 24 * (long ? 1 : -1);
  const feesCovered = entry * entryRate + entry * (input.takerRate + cabbgeRate);
  const leverage = input.accountValue && input.accountValue > 0 ? ((input.openNotional ?? 0) + notional) / input.accountValue : null;
  const stopDistance = Math.abs(entry - stop) / entry;
  const breakevenPrice = long ? entry + feesCovered : entry - feesCovered;
  if (stopDistance > 0.5) notes.push(`This stop is ${(stopDistance * 100).toFixed(0)}% away from the entry price. If you did not mean that, check the number.`);
  const maintenance = 1 / (2 * input.maxLeverage);
  const stopReach = stopDistance + (input.stopSlippage ?? 0);
  const isolated = input.leverageSetting?.isolated || input.isolatedOnly || false;
  const setLeverage = input.leverageSetting && input.leverageSetting.value > 0 ? Math.min(input.leverageSetting.value, input.maxLeverage) : null;
  let liquidationBeforeStop = false;
  let liquidationDistance = null;
  let marginNeeded = null;
  if (isolated) {
    const used = setLeverage ?? input.maxLeverage;
    marginNeeded = notional / used;
    liquidationDistance = 1 / used - maintenance;
    liquidationBeforeStop = stopReach >= liquidationDistance;
  } else {
    const collateral = input.crossCollateral ?? input.accountValue;
    if (collateral && collateral > 0) {
      liquidationDistance = collateral / notional - maintenance;
      liquidationBeforeStop = stopReach >= liquidationDistance;
    }
    if (setLeverage) marginNeeded = notional / setLeverage;
  }
  const levText = (value) => `${Number(value.toFixed(1))}x`;
  const pctText = (share2) => `${(Math.max(0, share2) * 100).toFixed(1)}%`;
  const free = input.marginAvailable;
  const current = setLeverage ?? input.maxLeverage;
  let leverageAdvice = null;
  let noLeverageFits = false;
  const marginFloor = free != null && free > 0 ? Math.max(1, Math.ceil(notional / free - 1e-9)) : free != null ? Infinity : 1;
  if (isolated) {
    const safeMax = safeIsolatedLeverage(stopReach, input.maxLeverage);
    const tooClose = current > safeMax;
    const tooLittleMargin = free != null && notional / current > free + 5e-3;
    if (tooClose || tooLittleMargin) {
      if (safeMax >= 1 && marginFloor <= safeMax) leverageAdvice = { leverage: safeMax, isolated: true, why: tooClose ? "liquidation" : "margin" };
      else noLeverageFits = true;
    }
  } else if (setLeverage && free != null && notional / setLeverage > free + 5e-3) {
    if (marginFloor <= input.maxLeverage) leverageAdvice = { leverage: marginFloor, isolated: false, why: "margin" };
    else noLeverageFits = true;
  }
  const fix = leverageAdvice ? `Set this market to ${levText(leverageAdvice.leverage)} ${leverageAdvice.isolated ? "isolated" : "cross"}` : null;
  if (input.accountValue != null && input.accountValue <= 0) {
    problems.push("There is no money in this account yet. Add funds on the Money page, or choose Practice at the top to try this with pretend money.");
  } else if (input.accountValue != null && lossAtStop > input.accountValue) {
    problems.push(`This risks ${money2(lossAtStop)} and the account holds ${money2(input.accountValue)}. Lower the risk.`);
  } else if (leverage != null && leverage > input.maxLeverage) {
    problems.push(
      `This size needs ${leverage.toFixed(1)}x leverage and this market allows ${input.maxLeverage}x. Lower the risk or move the stop further away.`
    );
  } else if (liquidationBeforeStop) {
    problems.push(
      isolated && liquidationDistance != null ? `At ${levText(current)} isolated leverage this position would be liquidated about ${pctText(liquidationDistance)} from the entry, before the stop fills (${pctText(stopDistance)} away${stopReach > stopDistance ? `, up to ${pctText(stopReach)} if it fills late` : ""}). ${fix ? `${fix}, or move the stop closer.` : "Move the stop closer, or lower the risk."}` : "At this size the account would be liquidated before the stop is reached. Lower the risk or move the stop closer."
    );
  } else if (marginNeeded != null && free != null && marginNeeded > free + 5e-3) {
    problems.push(
      `This trade needs $${marginNeeded.toFixed(2)} of margin at your ${levText(current)} ${isolated ? "isolated" : "cross"} leverage here, and Hyperliquid has $${Math.max(0, free).toFixed(2)} free for it. ${fix ? `${fix}, lower the risk, or add funds.` : "Lower the risk, move the stop further away, or add funds."}`
    );
  } else if (noLeverageFits && isolated && liquidationDistance != null) {
    notes.push(
      `At ${levText(current)} isolated, liquidation would come ${pctText(liquidationDistance)} from the entry, close behind your stop, and no lower leverage fits the $${Math.max(0, free ?? 0).toFixed(2)} of margin Hyperliquid has free. A smaller risk or more funds would leave more room.`
    );
  } else if (leverageAdvice && leverageAdvice.why === "liquidation" && liquidationDistance != null) {
    notes.push(
      `At ${levText(current)} isolated, liquidation would come ${pctText(liquidationDistance)} from the entry, close behind your stop: a fast move past the stop could end in liquidation instead. ${fix} to keep it at least ${pctText(Math.max(2 * stopReach, stopReach + LIQUIDATION_CUSHION))} away.`
    );
  }
  if (isolated && marginNeeded != null && liquidationDistance != null && !liquidationBeforeStop && !leverageAdvice) {
    notes.push(
      `Isolated margin: $${marginNeeded.toFixed(2)} is set aside at ${levText(current)}${setLeverage ? "" : " (this market's top leverage, assumed until your wallet is connected)"}. Liquidation would come about ${pctText(liquidationDistance)} from the entry, past your stop.`
    );
  }
  return {
    ok: problems.length === 0,
    problems,
    notes,
    size: size2,
    entryPrice: entry,
    stopPrice: stop,
    targetPrice: target != null && target > 0 ? target : null,
    entryPaysTaker,
    notional,
    lossAtStop,
    priceLossAtStop,
    feesIfStopped,
    exchangeFeesIfStopped,
    cabbgeFeesIfStopped,
    rested,
    cabbgeRate,
    slippageAllowance,
    lossAtWorstFill,
    gainAtTarget,
    feesIfTarget,
    rewardToRisk: gainAtTarget != null && lossAtStop > 0 ? gainAtTarget / lossAtStop : null,
    fundingPerDay,
    leverage,
    stopDistance,
    breakevenPrice,
    liquidationBeforeStop,
    leverageAdvice
  };
}
function wireNumber(value, decimals = 8) {
  const text2 = value.toFixed(decimals);
  const trimmed = text2.includes(".") ? text2.replace(/\.?0+$/, "") : text2;
  return trimmed === "-0" ? "0" : trimmed;
}
function planOrder(args) {
  const { coin, assetIndex, input, sizing } = args;
  const long = input.side === "long";
  const px = (value) => roundPrice(value, input.szDecimals);
  const size2 = wireNumber(sizing.size, input.szDecimals);
  const price = (value) => wireNumber(value, priceDecimals(value, input.szDecimals));
  const entryPx = input.entryIsMarket ? marketLimitPrice(input.entry, input.side, input.szDecimals, entrySlippage(input)) : px(input.entry);
  const stopPx = sizing.stopPrice;
  const orders = [
    { a: assetIndex, b: long, p: price(entryPx), s: size2, r: false, t: { limit: { tif: input.entryIsMarket ? "Ioc" : input.postOnly ? "Alo" : "Gtc" } } },
    { a: assetIndex, b: !long, p: price(stopPx), s: size2, r: true, t: { trigger: { isMarket: true, triggerPx: price(stopPx), tpsl: "sl" } } }
  ];
  const shown = (value) => {
    const wire = price(value);
    const decimals = (wire.split(".")[1] ?? "").length;
    return Number(wire).toLocaleString("en-US", { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
  };
  const lines = [
    input.entryIsMarket ? `${long ? "Buy" : "Sell"} ${size2} ${coin} now, at no worse than ${shown(entryPx)}. Expected average price: ${shown(px(sizing.entryPrice))}.` : `${long ? "Buy" : "Sell"} ${size2} ${coin} at ${shown(entryPx)} or better. The order waits in the book until it fills${input.postOnly ? "; post only, so it never takes from the book and always pays the maker fee" : ""}.`,
    `Stop: if the price reaches ${shown(stopPx)}, close all ${size2} ${coin} at market.`
  ];
  if (sizing.targetPrice != null) {
    const targetPx = sizing.targetPrice;
    orders.push({ a: assetIndex, b: !long, p: price(targetPx), s: size2, r: true, t: { trigger: { isMarket: true, triggerPx: price(targetPx), tpsl: "tp" } } });
    lines.push(`Target: if the price reaches ${shown(targetPx)}, close all ${size2} ${coin} at market.`);
  }
  lines.push(
    sizing.targetPrice != null ? "The stop and target are tied to the entry. When one of them closes the trade, the other is cancelled." : "The stop is tied to the entry, so it is in place from the moment the entry fills."
  );
  const action = { type: "order", orders, grouping: "normalTpsl" };
  const fee = args.builder ? isRested(input) ? Math.min(args.builder.fee, feeTenths(RESTED_RATE)) : args.builder.fee : 0;
  if (args.builder && fee > 0) action.builder = { b: args.builder.address.toLowerCase(), f: fee };
  if (input.cabbgeRate > 0 && isRested(input)) {
    const rate2 = Math.min(input.cabbgeRate, RESTED_RATE);
    lines.push(rate2 > 0 ? `Cabbge's fee on this trade is ${Number((rate2 * 100).toFixed(4))}% in and out, less than usual, because the entry rests.` : "No Cabbge fee on this trade, in or out, because the entry rests.");
  }
  return { lines, action };
}
var MIN_ORDER_VALUE, CABBGE_RATE, CABBGE_FEE, RESTED_RATE, isRested, feeTenths, MARKET_SLIPPAGE, STOP_SLIPPAGE, WORST_STOP_FILL, worstStopFillFor, MAJORS, stopSlippageFor, LIQUIDATION_CUSHION, EMPTY, LOCKED_MARKET_SLIPPAGE, entrySlippage;
var init_sizing = __esm({
  "src/lib/sizing.ts"() {
    "use strict";
    init_format();
    MIN_ORDER_VALUE = 10;
    CABBGE_RATE = 25e-5;
    CABBGE_FEE = { tenthsOfBp: 25, text: "0.025%" };
    RESTED_RATE = 1e-4;
    isRested = (input) => !input.entryIsMarket && Boolean(input.postOnly);
    feeTenths = (rate2) => Math.round(rate2 * 1e5);
    MARKET_SLIPPAGE = 0.01;
    STOP_SLIPPAGE = { majors: 15e-4, others: 3e-3 };
    WORST_STOP_FILL = { majors: 74e-4, builder: 0.0144, others: 0.022 };
    worstStopFillFor = (coin) => MAJORS.has(coin) ? WORST_STOP_FILL.majors : coin.includes(":") ? WORST_STOP_FILL.builder : WORST_STOP_FILL.others;
    MAJORS = /* @__PURE__ */ new Set(["BTC", "ETH", "SOL", "HYPE"]);
    stopSlippageFor = (coin) => MAJORS.has(coin) ? STOP_SLIPPAGE.majors : STOP_SLIPPAGE.others;
    LIQUIDATION_CUSHION = 0.03;
    EMPTY = {
      ok: false,
      problems: [],
      notes: [],
      size: 0,
      entryPrice: 0,
      stopPrice: 0,
      targetPrice: null,
      entryPaysTaker: false,
      notional: 0,
      lossAtStop: 0,
      priceLossAtStop: 0,
      feesIfStopped: 0,
      exchangeFeesIfStopped: 0,
      cabbgeFeesIfStopped: 0,
      rested: false,
      cabbgeRate: 0,
      slippageAllowance: 0,
      lossAtWorstFill: 0,
      gainAtTarget: null,
      feesIfTarget: null,
      rewardToRisk: null,
      fundingPerDay: 0,
      leverage: null,
      stopDistance: 0,
      breakevenPrice: 0,
      liquidationBeforeStop: false,
      leverageAdvice: null
    };
    LOCKED_MARKET_SLIPPAGE = 25e-4;
    entrySlippage = (input) => input.worstCaseEntry ? LOCKED_MARKET_SLIPPAGE : MARKET_SLIPPAGE;
  }
});

// src/bot/remote.ts
function remoteStrategy(o) {
  const send2 = o.fetch ?? fetch;
  return {
    name: o.name ?? `Model at ${o.url}`,
    async decide(view) {
      const response = await send2(o.url, {
        method: "POST",
        headers: { "content-type": "application/json", ...o.headers },
        body: JSON.stringify({ version: PROTOCOL_VERSION, ...view, ...o.params ? { params: o.params } : {}, ...o.backtest ? { backtest: true } : {} })
      });
      if (!response.ok) throw new Error(`the model answered with status ${response.status}`);
      const text2 = await response.text();
      if (text2.length > 2e5) throw new Error("the model's answer was too long");
      let body;
      try {
        body = JSON.parse(text2);
      } catch {
        throw new Error("the model's answer was not JSON");
      }
      const intents = body?.intents;
      if (!Array.isArray(intents)) throw new Error(`the model's answer had no "intents" list`);
      return intents;
    }
  };
}
var PROTOCOL_VERSION;
var init_remote = __esm({
  "src/bot/remote.ts"() {
    "use strict";
    PROTOCOL_VERSION = 1;
  }
});

// src/bot/formula.ts
function marketsIn(node, out = /* @__PURE__ */ new Set()) {
  if (node.t === "id") {
    const m = OTHER.exec(node.name);
    if (m) out.add(m[1]);
  } else if (node.t === "un") marketsIn(node.a, out);
  else if (node.t === "bin") {
    marketsIn(node.a, out);
    marketsIn(node.b, out);
  } else if (node.t === "call") node.args.forEach((a) => marketsIn(a, out));
  return out;
}
function tokens(text2) {
  const out = [];
  const re = /\s*(?:(\d+\.?\d*(?:[eE][-+]?\d+)?|\.\d+)|([A-Za-z_][A-Za-z0-9_]*(?:\.[A-Za-z_][A-Za-z0-9_]*)*)|(<=|>=|==|!=|&&|\|\||[-+*/^(),<>!?:]))/y;
  let i = 0;
  while (i < text2.length) {
    if (/^\s*$/.test(text2.slice(i))) break;
    re.lastIndex = i;
    const m = re.exec(text2);
    if (!m) throw new FormulaError(`Cannot read "${text2.slice(i).trim().slice(0, 12)}" at position ${i + 1}. Use numbers, names, functions and + - * / ^ < > and or not.`);
    const at2 = m.index + m[0].length - (m[1] ?? m[2] ?? m[3]).length;
    if (m[1] != null) out.push({ kind: "num", text: m[1], at: at2 });
    else if (m[2] != null) out.push(/^(and|or|not)$/i.test(m[2]) ? { kind: "op", text: m[2].toLowerCase(), at: at2 } : { kind: "id", text: m[2], at: at2 });
    else out.push({ kind: "op", text: m[3] === "&&" ? "and" : m[3] === "||" ? "or" : m[3] === "!" ? "not" : m[3], at: at2 });
    i = re.lastIndex;
  }
  return out;
}
function parseFormula(text2) {
  const ts = tokens(text2);
  let i = 0;
  const peek = () => ts[i];
  const isOp = (s) => ts[i]?.kind === "op" && ts[i].text === s;
  const where = () => ts[i] ? `at "${ts[i].text}" (position ${ts[i].at + 1})` : "at the end";
  function level(n) {
    if (n === LEVELS.length) return unary();
    let a = level(n + 1);
    while (ts[i]?.kind === "op" && LEVELS[n].includes(ts[i].text)) {
      const op = ts[i++].text;
      a = { t: "bin", op, a, b: level(n + 1) };
    }
    return a;
  }
  function ternary() {
    const c = level(LOWEST);
    if (!isOp("?")) return c;
    i++;
    const yes = ternary();
    if (!isOp(":")) throw new FormulaError(`A "?" needs its ":" ${where()}: condition ? then : otherwise.`);
    i++;
    return { t: "call", name: "if", args: [c, yes, ternary()], at: 0 };
  }
  function unary() {
    if (isOp("-")) {
      i++;
      return { t: "un", op: "-", a: unary() };
    }
    if (isOp("not")) {
      i++;
      return { t: "un", op: "not", a: unary() };
    }
    const base = primary();
    if (isOp("^")) {
      i++;
      return { t: "bin", op: "^", a: base, b: unary() };
    }
    return base;
  }
  function primary() {
    const t = peek();
    if (!t) throw new FormulaError("The formula stops where a value was expected.");
    if (t.kind === "num") {
      i++;
      return { t: "num", v: Number(t.text) };
    }
    if (t.kind === "id") {
      i++;
      if (!isOp("(")) return { t: "id", name: /^[A-Z]+$/.test(t.text) && SERIES.includes(t.text.toLowerCase()) ? t.text.toLowerCase() : t.text, at: t.at };
      i++;
      const args = [];
      if (!isOp(")")) {
        args.push(ternary());
        while (isOp(",")) {
          i++;
          args.push(ternary());
        }
      }
      if (!isOp(")")) throw new FormulaError(`${t.text}( is not closed: a ")" is missing ${where()}.`);
      i++;
      const fn = functionNamed(t.text) ?? t.text;
      return { t: "call", name: fn, args: fn === "neutralize" ? args.slice(0, 1) : args, at: t.at };
    }
    if (t.text === "(") {
      i++;
      const inner = ternary();
      if (!isOp(")")) throw new FormulaError(`A ")" is missing ${where()}.`);
      i++;
      return inner;
    }
    throw new FormulaError(`A value was expected ${where()}.`);
  }
  if (!ts.length) throw new FormulaError("The formula is empty.");
  const tree = ternary();
  if (i < ts.length) throw new FormulaError(`Unexpected "${ts[i].text}" at position ${ts[i].at + 1}.`);
  return tree;
}
function nearest(name, known) {
  const distance = (a, b) => {
    const d = Array.from({ length: a.length + 1 }, (_, x) => [x, ...Array(b.length).fill(0)]);
    for (let y = 1; y <= b.length; y++) d[0][y] = y;
    for (let x = 1; x <= a.length; x++) for (let y = 1; y <= b.length; y++) d[x][y] = Math.min(d[x - 1][y] + 1, d[x][y - 1] + 1, d[x - 1][y - 1] + (a[x - 1] === b[y - 1] ? 0 : 1));
    return d[a.length][b.length];
  };
  const best = known.map((k) => [k, distance(name.toLowerCase(), k.toLowerCase())]).sort((a, b) => a[1] - b[1])[0];
  return best && best[1] <= 2 ? best[0] : null;
}
function checkFormula(tree, params) {
  const names = [...SERIES, ...SCALARS, ...params];
  const walk3 = (n) => {
    if (n.t === "id") {
      if (names.includes(n.name) || OTHER.test(n.name) || ADV.test(n.name)) return;
      if (n.name in FUNCTIONS) throw new FormulaError(`${n.name} is a function: write ${FUNCTIONS[n.name].use}.`);
      const guess = nearest(n.name, names);
      throw new FormulaError(`Nothing is called "${n.name}"${guess ? `. Did you mean ${guess}?` : `. There are ${[...SERIES, ...SCALARS].join(", ")}${params.length ? ` and your parameters (${params.join(", ")})` : ""}.`}`);
    }
    if (n.t === "call") {
      const f = FUNCTIONS[n.name];
      if (!f) {
        const guess = nearest(n.name, Object.keys(FUNCTIONS));
        throw new FormulaError(`There is no function called "${n.name}"${guess ? `. Did you mean ${guess}?` : "."}`);
      }
      if (!f.args.includes(n.args.length)) throw new FormulaError(`${n.name} takes ${f.args.join(" or ")} ${f.args.at(-1) === 1 ? "value" : "values"}: ${f.use}.`);
      n.args.forEach(walk3);
      return;
    }
    if (n.t === "un") return walk3(n.a);
    if (n.t === "bin") {
      walk3(n.a);
      walk3(n.b);
    }
  };
  walk3(tree);
}
function envOf(bars, funding, params, others, held, me) {
  return {
    n: bars.length,
    bars,
    others,
    held,
    me,
    series: { open: bars.map((b) => b.o), high: bars.map((b) => b.h), low: bars.map((b) => b.l), close: bars.map((b) => b.c), volume: bars.map((b) => b.v ?? 0), returns: bars.map((b, i) => i ? b.c / bars[i - 1].c - 1 : NaN), vwap: bars.map((b) => (b.h + b.l + b.c) / 3) },
    funding: funding ?? 0,
    params
  };
}
function count(v, fn) {
  if (typeof v !== "number") throw new FormulaError(`In ${fn}, the number of bars must be a plain number or a parameter, not a series.`);
  const n = Math.round(v);
  if (!(n >= 1 && n <= 998)) throw new FormulaError(`In ${fn}, the number of bars must be from 1 to 998 (it is ${Number.isFinite(v) ? v : "not a number"}).`);
  return n;
}
function rolling(x, n, kind2) {
  const out = new Array(x.length).fill(NaN);
  if (kind2 === "highest" || kind2 === "lowest") {
    const better = kind2 === "highest" ? (a, b) => a >= b : (a, b) => a <= b;
    const q = [];
    let bad2 = -1;
    for (let i = 0; i < x.length; i++) {
      if (!Number.isFinite(x[i])) bad2 = i;
      while (q.length && better(x[i], x[q[q.length - 1]])) q.pop();
      q.push(i);
      if (q[0] <= i - n) q.shift();
      if (i >= n - 1 && bad2 <= i - n) out[i] = x[q[0]];
    }
    return out;
  }
  let sum = 0;
  let squares = 0;
  let bad = 0;
  for (let i = 0; i < x.length; i++) {
    const v = x[i];
    if (Number.isFinite(v)) {
      sum += v;
      squares += v * v;
    } else bad++;
    if (i >= n) {
      const old = x[i - n];
      if (Number.isFinite(old)) {
        sum -= old;
        squares -= old * old;
      } else bad--;
    }
    if (i >= n - 1 && bad === 0) {
      const mean2 = sum / n;
      out[i] = kind2 === "sma" ? mean2 : Math.sqrt(Math.max(0, squares / n - mean2 * mean2));
    }
  }
  return out;
}
function ema(x, n) {
  const out = new Array(x.length).fill(NaN);
  const a = 2 / (n + 1);
  let e = NaN;
  for (let i = 0; i < x.length; i++) {
    if (!Number.isFinite(x[i])) continue;
    e = Number.isFinite(e) ? e + a * (x[i] - e) : x[i];
    out[i] = e;
  }
  return out;
}
function rsi(x, n) {
  const out = new Array(x.length).fill(NaN);
  let gain = 0;
  let loss = 0;
  let seen = 0;
  for (let i = 1; i < x.length; i++) {
    const d = x[i] - x[i - 1];
    if (!Number.isFinite(d)) continue;
    seen++;
    if (seen <= n) {
      gain += Math.max(d, 0) / n;
      loss += Math.max(-d, 0) / n;
    } else {
      gain = (gain * (n - 1) + Math.max(d, 0)) / n;
      loss = (loss * (n - 1) + Math.max(-d, 0)) / n;
    }
    if (seen >= n) out[i] = loss === 0 ? gain === 0 ? 50 : 100 : 100 - 100 / (1 + gain / loss);
  }
  return out;
}
function atr(bars, n) {
  const tr = bars.map((b, i) => i === 0 ? NaN : Math.max(b.h - b.l, Math.abs(b.h - bars[i - 1].c), Math.abs(b.l - bars[i - 1].c)));
  return rolling(tr, n, "sma");
}
function evaluate(node, env2) {
  switch (node.t) {
    case "num":
      return node.v;
    case "id":
      if (node.name in env2.series) return env2.series[node.name];
      if (node.name === "funding") return env2.funding;
      {
        const adv = ADV.exec(node.name);
        if (adv && !(node.name in env2.params)) return rolling(env2.bars.map((b) => b.c * (b.v ?? 0)), Math.max(1, Number(adv[1])), "sma");
      }
      if (node.name === "position" && !("position" in env2.params)) return env2.held?.position ?? 0;
      if (node.name === "entry_price" && !("entry_price" in env2.params)) return env2.held?.entryPrice ?? NaN;
      if (node.name === "bars_held" && !("bars_held" in env2.params)) return env2.held?.barsHeld ?? NaN;
      {
        const other = OTHER.exec(node.name);
        if (other && !(node.name in env2.params)) {
          const theirs = new Map((env2.others?.[other[1]] ?? []).map((b) => [b.t, b]));
          const field = FIELD[other[2]];
          return env2.bars.map((b) => theirs.get(b.t)?.[field] ?? NaN);
        }
      }
      return env2.params[node.name] ?? NaN;
    case "un": {
      const a = evaluate(node.a, env2);
      return node.op === "-" ? map1(a, (x) => -x) : map1(a, (x) => truth(x) ? 0 : 1);
    }
    case "bin": {
      const a = evaluate(node.a, env2);
      const b = evaluate(node.b, env2);
      const cmp = (f) => map2(a, b, (x, y) => Number.isFinite(x) && Number.isFinite(y) && f(x, y) ? 1 : 0);
      switch (node.op) {
        case "+":
          return map2(a, b, (x, y) => x + y);
        case "-":
          return map2(a, b, (x, y) => x - y);
        case "*":
          return map2(a, b, (x, y) => x * y);
        case "/":
          return map2(a, b, (x, y) => y === 0 ? NaN : x / y);
        case "^":
          return map2(a, b, (x, y) => x ** y);
        case "<":
          return cmp((x, y) => x < y);
        case ">":
          return cmp((x, y) => x > y);
        case "<=":
          return cmp((x, y) => x <= y);
        case ">=":
          return cmp((x, y) => x >= y);
        case "==":
          return cmp((x, y) => x === y);
        case "!=":
          return cmp((x, y) => x !== y);
        case "and":
          return map2(a, b, (x, y) => truth(x) && truth(y) ? 1 : 0);
        default:
          return map2(a, b, (x, y) => truth(x) || truth(y) ? 1 : 0);
      }
    }
    case "call": {
      if (node.name === "tf") return higherTimeframe(node, env2);
      if (node.name === "rank" || node.name === "neutralize" || node.name === "scale") return acrossMarkets(node, env2, node.name);
      const v = node.args.map((a) => evaluate(a, env2));
      const s = (i) => lift(v[i], env2.n);
      switch (node.name) {
        case "ema":
          return ema(s(0), count(v[1], "ema"));
        case "sma":
          return rolling(s(0), count(v[1], "sma"), "sma");
        case "stdev":
          return rolling(s(0), count(v[1], "stdev"), "stdev");
        case "highest":
          return rolling(s(0), count(v[1], "highest"), "highest");
        case "lowest":
          return rolling(s(0), count(v[1], "lowest"), "lowest");
        case "zscore": {
          const n = count(v[1], "zscore");
          const mean2 = rolling(s(0), n, "sma");
          const sd2 = rolling(s(0), n, "stdev");
          return s(0).map((x, i) => sd2[i] > 0 ? (x - mean2[i]) / sd2[i] : NaN);
        }
        case "rsi":
          return rsi(s(0), count(v[1], "rsi"));
        case "atr":
          return atr(env2.bars, count(v[0], "atr"));
        case "prev":
          return shifted(s(0), v.length > 1 ? count(v[1], "prev") : 1);
        case "change": {
          const before = shifted(s(0), v.length > 1 ? count(v[1], "change") : 1);
          return s(0).map((x, i) => x - before[i]);
        }
        case "roc": {
          const before = shifted(s(0), v.length > 1 ? count(v[1], "roc") : 1);
          return s(0).map((x, i) => before[i] ? x / before[i] - 1 : NaN);
        }
        case "crossover":
        case "crossunder": {
          const a = s(0);
          const b = s(1);
          const up = node.name === "crossover";
          return a.map((x, i) => i > 0 && Number.isFinite(x + b[i] + a[i - 1] + b[i - 1]) && (up ? x > b[i] && a[i - 1] <= b[i - 1] : x < b[i] && a[i - 1] >= b[i - 1]) ? 1 : 0);
        }
        case "sum":
          return windowed(s(0), count(v[1], "sum"), (w) => w.reduce((a, b) => a + b, 0));
        case "product":
          return windowed(s(0), count(v[1], "product"), (w) => w.reduce((a, b) => a * b, 1));
        case "decay_linear":
          return windowed(s(0), count(v[1], "decay_linear"), (w) => w.reduce((a, x, k) => a + x * (k + 1), 0) / (w.length * (w.length + 1) / 2));
        case "ts_rank":
          return windowed(s(0), count(v[1], "ts_rank"), (w) => standing(w[w.length - 1], w));
        case "ts_argmax":
          return windowed(s(0), count(v[1], "ts_argmax"), (w) => w.indexOf(Math.max(...w)) + 1);
        case "ts_argmin":
          return windowed(s(0), count(v[1], "ts_argmin"), (w) => w.indexOf(Math.min(...w)) + 1);
        case "slope":
          return windowed(s(0), count(v[1], "slope"), (w) => cov(w.map((_, k) => k), w) / variance(w.map((_, k) => k)));
        case "correlation":
          return windowed2(s(0), s(1), count(v[2], "correlation"), (a, b) => cov(a, b) / Math.sqrt(variance(a) * variance(b)));
        case "covariance":
          return windowed2(s(0), s(1), count(v[2], "covariance"), cov);
        case "beta":
          return windowed2(s(0), s(1), count(v[2], "beta"), (y, x) => cov(y, x) / variance(x));
        case "halflife":
          return windowed(s(0), count(v[1], "halflife") + 1, (w) => {
            const level = w.slice(0, -1);
            const b = cov(w.slice(1).map((x, k) => x - w[k]), level) / variance(level);
            return b < 0 ? -Math.LN2 / b : NaN;
          });
        case "rvwap": {
          const n = count(v[0], "rvwap");
          const money2 = windowed(env2.bars.map((b) => (b.h + b.l + b.c) / 3 * (b.v ?? 0)), n, (w) => w.reduce((a, x) => a + x, 0));
          const coins = windowed(env2.bars.map((b) => b.v ?? 0), n, (w) => w.reduce((a, x) => a + x, 0));
          return money2.map((m, i) => coins[i] > 0 ? m / coins[i] : NaN);
        }
        case "kalman_beta":
        case "kalman_resid": {
          const d = v[2] == null ? 1e-4 : Number(v[2]);
          if (!(d > 0 && d < 1)) throw new FormulaError(`In ${node.name}, delta must be between 0 and 1 (it is ${d}); 0.0001 is usual.`);
          const k = kalmanLine(s(0), s(1), d);
          return node.name === "kalman_beta" ? k.beta : k.resid;
        }
        case "sign":
          return map1(v[0], Math.sign);
        case "signedpower":
          return map2(v[0], v[1], (x, a) => Math.sign(x) * Math.abs(x) ** a);
        case "barssince": {
          let since = NaN;
          return s(0).map((x) => since = truth(x) ? 0 : since + 1);
        }
        case "abs":
          return map1(v[0], Math.abs);
        case "sqrt":
          return map1(v[0], (x) => x >= 0 ? Math.sqrt(x) : NaN);
        case "log":
          return map1(v[0], (x) => x > 0 ? Math.log(x) : NaN);
        case "exp":
          return map1(v[0], Math.exp);
        case "min":
          return map2(v[0], v[1], Math.min);
        case "max":
          return map2(v[0], v[1], Math.max);
        default: {
          const c = s(0);
          const yes = s(1);
          const no = s(2);
          return c.map((x, i) => truth(x) ? yes[i] : no[i]);
        }
      }
    }
  }
}
function higherTimeframe(node, env2) {
  const k = count(evaluate(node.args[0], env2), "tf");
  if (k === 1 || env2.n < 2) return evaluate(node.args[1], env2);
  const step = Math.min(...env2.bars.slice(1).map((b, i) => b.t - env2.bars[i].t).filter((d) => d > 0));
  if (!Number.isFinite(step)) return new Array(env2.n).fill(NaN);
  const group = (t) => Math.floor(t / (k * step));
  const squash = (bars) => {
    const out = [];
    for (const b of bars) {
      const g = group(b.t);
      const last = out[out.length - 1];
      if (last && last.g === g) {
        last.h = Math.max(last.h, b.h);
        last.l = Math.min(last.l, b.l);
        last.c = b.c;
        last.v = (last.v ?? 0) + (b.v ?? 0);
        last.count++;
      } else out.push({ ...b, t: g * k * step, v: b.v ?? 0, g, count: 1 });
    }
    return out.length && out[0].count < k && bars[0].t !== out[0].t ? out.slice(1) : out;
  };
  const long = squash(env2.bars);
  const others = env2.others ? Object.fromEntries(Object.entries(env2.others).map(([name, bars]) => [name, squash(bars)])) : void 0;
  const inner = lift(evaluate(node.args[1], envOf(long, env2.funding, env2.params, others, env2.held, env2.me)), long.length);
  const indexOf = new Map(long.map((b, i) => [b.g, i]));
  return env2.bars.map((b) => {
    const g = group(b.t);
    const closed = group(b.t + step) !== g;
    const i = indexOf.get(closed ? g : g - 1);
    return i == null ? NaN : inner[i];
  });
}
function windowed(x, n, f) {
  return x.map((_, i) => {
    if (i < n - 1) return NaN;
    const w = x.slice(i - n + 1, i + 1);
    return w.every(Number.isFinite) ? f(w) : NaN;
  });
}
function windowed2(a, b, n, f) {
  return a.map((_, i) => {
    if (i < n - 1) return NaN;
    const x = a.slice(i - n + 1, i + 1);
    const y = b.slice(i - n + 1, i + 1);
    return x.every(Number.isFinite) && y.every(Number.isFinite) ? f(x, y) : NaN;
  });
}
function kalmanLine(y, x, delta) {
  const q = delta / (1 - delta);
  const r = 1e-3;
  let a = 0;
  let b = 0;
  let p = [1, 0, 0, 1];
  const beta = [];
  const resid = [];
  for (let i = 0; i < y.length; i++) {
    if (!Number.isFinite(y[i]) || !Number.isFinite(x[i])) {
      beta.push(NaN);
      resid.push(NaN);
      continue;
    }
    p = [p[0] + q, p[1], p[2], p[3] + q];
    const e = y[i] - (a + b * x[i]);
    const s = p[0] + x[i] * (p[1] + p[2]) + x[i] * x[i] * p[3] + r;
    const ka = (p[0] + p[1] * x[i]) / s;
    const kb = (p[2] + p[3] * x[i]) / s;
    a += ka * e;
    b += kb * e;
    p = [p[0] - ka * (p[0] + x[i] * p[2]), p[1] - ka * (p[1] + x[i] * p[3]), p[2] - kb * (p[0] + x[i] * p[2]), p[3] - kb * (p[1] + x[i] * p[3])];
    beta.push(b);
    resid.push(e);
  }
  return { beta, resid };
}
function acrossMarkets(node, env2, how = "rank") {
  const own = lift(evaluate(node.args[0], env2), env2.n);
  const rivals = Object.entries(env2.others ?? {}).filter(([name]) => name !== env2.me).map(([name, bars]) => {
    const theirs = lift(evaluate(node.args[0], envOf(bars, env2.funding, env2.params, env2.others, null, name)), bars.length);
    return new Map(bars.map((b, k) => [b.t, theirs[k]]));
  });
  return env2.bars.map((b, i) => {
    if (!Number.isFinite(own[i])) return NaN;
    const others = rivals.map((r) => r.get(b.t)).filter((x) => Number.isFinite(x));
    if (how === "neutralize") return own[i] - (own[i] + others.reduce((a, x) => a + x, 0)) / (others.length + 1);
    if (how === "scale") {
      const total = Math.abs(own[i]) + others.reduce((a, x) => a + Math.abs(x), 0);
      return total > 0 ? own[i] / total : 0;
    }
    if (!others.length) return 0.5;
    return (others.filter((y) => y < own[i]).length + others.filter((y) => y === own[i]).length / 2) / others.length;
  });
}
function reach(node, params) {
  const plain = (n) => {
    try {
      const v = evaluate(n, { n: 0, series: { open: [], high: [], low: [], close: [], volume: [], returns: [], vwap: [] }, bars: [], funding: 0, params });
      return typeof v === "number" && Number.isFinite(v) ? Math.min(998, Math.max(1, Math.round(v))) : 50;
    } catch {
      return 50;
    }
  };
  if (node.t === "id") return ADV.test(node.name) ? Number(ADV.exec(node.name)[1]) + 1 : node.name === "returns" ? 2 : 1;
  if (node.t === "num") return 1;
  if (node.t === "un") return reach(node.a, params);
  if (node.t === "bin") return Math.max(reach(node.a, params), reach(node.b, params));
  if (node.name === "kalman_beta" || node.name === "kalman_resid") return Math.min(MAX_REACH - 2, Math.max(1, ...node.args.map((a) => reach(a, params))) + 300);
  if (node.name === "barssince") return Math.min(MAX_REACH - 2, reach(node.args[0], params) + 200);
  if (node.name === "tf") return Math.min(5e3, (reach(node.args[1], params) + 2) * (node.args[0] ? plain(node.args[0]) : 1));
  const f = FUNCTIONS[node.name];
  const inner = Math.max(1, ...node.args.map((a) => reach(a, params)));
  if (f?.bars == null) return inner + (node.name.startsWith("cross") ? 1 : 0);
  const bars = node.args[f.bars] ? plain(node.args[f.bars]) : 1;
  return inner + bars * (f.settle ?? 1) + 1;
}
function paramsOf(p) {
  if (Array.isArray(p)) return Object.fromEntries(p.filter((x) => x && typeof x.name === "string" && x.name.trim()).map((x) => [x.name.trim(), Number(x.value)]));
  return p && typeof p === "object" ? Object.fromEntries(Object.entries(p).map(([k, v]) => [k, Number(v)])) : {};
}
function formulaMarkets(f) {
  const out = /* @__PURE__ */ new Set();
  for (const [key] of PARTS) {
    try {
      const text2 = String(f?.[key] ?? "").trim();
      if (text2) marketsIn(parseFormula(text2), out);
    } catch {
    }
  }
  try {
    if (f?.hedge?.ratio) marketsIn(parseFormula(String(f.hedge.ratio)), out);
  } catch {
  }
  if (f?.hedge?.market) out.add(String(f.hedge.market).toLowerCase().replace(/[^a-z0-9]/g, ""));
  return [...out];
}
function formulaProblems(f) {
  const s = { ...FORMULA_DEFAULTS, ...f ?? {} };
  const out = {};
  const rows = Array.isArray(s.params) ? s.params.map((x) => [String(x?.name ?? "").trim(), Number(x?.value)]) : Object.entries(s.params ?? {}).map(([k, v]) => [k, Number(v)]);
  const seen = /* @__PURE__ */ new Set();
  for (const [name, value] of rows) {
    if (!name) out.params ??= "A parameter needs a name.";
    else if (!NAME.test(name)) out.params ??= `"${name}" cannot be a parameter's name: use letters, digits and _ and start with a letter.`;
    else if (OTHER.test(name)) out.params ??= `"${name}" reads as another market's ${OTHER.exec(name)[2]}. Call the parameter something else.`;
    else if (RESERVED.has(name)) out.params ??= `"${name}" is already the name of ${name in FUNCTIONS ? "a function" : "something Cabbge provides"}. Call the parameter something else.`;
    else if (seen.has(name)) out.params ??= `Two parameters are called "${name}".`;
    else if (!Number.isFinite(value)) out.params ??= `The parameter ${name} needs a number.`;
    seen.add(name);
  }
  const params = paramsOf(s.params);
  for (const [key] of PARTS) {
    const text2 = String(s[key] ?? "").trim();
    if (!text2) continue;
    try {
      const tree = parseFormula(text2);
      checkFormula(tree, Object.keys(params));
      const bars = Array.from({ length: 12 }, (_, i) => ({ t: i, o: 100 + i, h: 101 + i, l: 99 + i, c: 100 + i, v: 1 }));
      evaluate(tree, envOf(bars, 0, params));
      const need = reach(tree, params);
      if (need > MAX_REACH) throw new FormulaError(`This reaches ${need.toLocaleString("en-US")} bars back, and a strategy sees at most ${MAX_REACH + 2}. Use fewer bars, or run the bot on longer bars.`);
    } catch (e) {
      out[key] = e instanceof FormulaError ? e.message : "This formula could not be read.";
    }
  }
  if (!String(s.long ?? "").trim() && !String(s.short ?? "").trim()) out.long ??= "Write when to go long, when to go short, or both.";
  if (s.hedge) {
    const h = s.hedge;
    try {
      if (!String(h.ratio ?? "").trim()) throw new FormulaError("The hedge needs its ratio: a number such as 1, or a formula such as beta(log(close), log(btc_close), 200).");
      const tree = parseFormula(String(h.ratio));
      checkFormula(tree, Object.keys(params));
      if (!(typeof h.market === "string" && h.market.trim())) throw new FormulaError('The hedge needs "market": the other leg, such as "BTC".');
      if (!(typeof h.notionalPct === "number" && h.notionalPct > 0 && h.notionalPct <= 500)) throw new FormulaError("hedge.notionalPct is each leg's size as a percent of the account: above 0 and at most 500.");
    } catch (e) {
      out.stop ??= e instanceof FormulaError ? `The hedge: ${e.message}` : "The hedge could not be read.";
    }
  }
  if (!s.hedge && !String(s.stop ?? "").trim()) out.stop ??= "Every trade needs a stop: write how far it is from the price, such as atr(14) * 3 or close * 0.02.";
  if (!(typeof s.riskPct === "number" && s.riskPct > 0 && s.riskPct <= 5)) out.riskPct = "riskPct must be above 0 and at most 5.";
  return out;
}
function formulaBars(f, overrides = {}) {
  const params = { ...paramsOf(f.params), ...overrides };
  let need = 2;
  for (const [key] of PARTS) {
    const text2 = String(f[key] ?? "").trim();
    if (!text2) continue;
    try {
      need = Math.max(need, reach(parseFormula(text2), params));
    } catch {
    }
  }
  try {
    if (f.hedge?.ratio) need = Math.max(need, reach(parseFormula(String(f.hedge.ratio)), params));
  } catch {
  }
  return Math.min(998, need + 1);
}
function formulaStrategy(f, overrides = {}) {
  const params = { ...paramsOf(f.params), ...overrides };
  const tree = (key) => {
    const text2 = String(f[key] ?? "").trim();
    if (!text2) return null;
    const t = parseFormula(text2);
    checkFormula(t, Object.keys(params));
    return t;
  };
  const parts = { long: tree("long"), short: tree("short"), exitLong: tree("exitLong"), exitShort: tree("exitShort"), stop: tree("stop"), target: tree("target") };
  const need = formulaBars(f, overrides);
  const riskShare = (overrides.riskPct ?? f.riskPct) / 100;
  const hedgeTree = (() => {
    const text2 = String(f.hedge?.ratio ?? "").trim();
    if (!text2) return null;
    const t = parseFormula(text2);
    checkFormula(t, Object.keys(params));
    return t;
  })();
  const sizeTree = (() => {
    const text2 = String(f.size ?? "").trim();
    if (!text2) return null;
    const t = parseFormula(text2);
    checkFormula(t, Object.keys(params));
    return t;
  })();
  const brief = (text2) => text2.length > 60 ? `${text2.slice(0, 57)}...` : text2;
  const seenAt = /* @__PURE__ */ new Map();
  return {
    name: "Your formulas",
    decide(view) {
      const out = [];
      for (const { market, bars, price, funding } of view.markets) {
        if (f.trade?.length && !f.trade.includes(market.name)) continue;
        if (f.hedge && market.name === f.hedge.market) continue;
        if (bars.length < Math.min(need, 3)) continue;
        const others = Object.fromEntries(view.markets.map((x) => [x.market.name.toLowerCase().replace(/[^a-z0-9]/g, ""), x.bars]));
        const mine = view.account.positions.find((p) => p.coin === market.name);
        if (!mine) seenAt.delete(market.name);
        else if (!seenAt.has(market.name)) seenAt.set(market.name, bars[bars.length - 1].t);
        const since = seenAt.get(market.name);
        const env2 = envOf(bars, funding, params, others, mine && since != null ? { position: mine.size > 0 ? 1 : -1, entryPrice: mine.entryPx, barsHeld: bars.filter((b) => b.t > since).length } : null, market.name.toLowerCase().replace(/[^a-z0-9]/g, ""));
        const value = (n) => n ? lastOf(evaluate(n, env2)) : NaN;
        const yes = (n) => truth(value(n)) === 1;
        const distance = value(parts.stop);
        const held = view.account.positions.find((p) => p.coin === market.name);
        if (f.hedge && hedgeTree) {
          const other = view.markets.find((x) => x.market.name === f.hedge.market);
          const otherHeld = view.account.positions.find((p) => p.coin === f.hedge.market);
          if (held) {
            const long = held.size > 0;
            if (yes(long ? parts.exitLong : parts.exitShort)) {
              out.push({ kind: "close", coin: market.name, why: `Pair out: ${brief(String(long ? f.exitLong : f.exitShort).trim())}` });
              if (otherHeld) out.push({ kind: "close", coin: f.hedge.market, why: `Pair out: the ${f.hedge.market} leg with it` });
            } else if (!otherHeld && other) {
              out.push({ kind: "close", coin: market.name, why: `The ${f.hedge.market} leg is not there, so the ${market.name} leg is closed rather than left unhedged` });
            }
            continue;
          }
          if (otherHeld) {
            out.push({ kind: "close", coin: f.hedge.market, why: `The ${market.name} leg is gone, so its hedge is closed` });
            continue;
          }
          if (!other || view.orders.some((x) => (x.coin === market.name || x.coin === f.hedge.market) && x.kind === "entry")) continue;
          const goLong2 = yes(parts.long);
          const goShort2 = yes(parts.short);
          const ratio = value(hedgeTree);
          if (goLong2 === goShort2 || !(ratio > 0) || !(ratio < 20)) continue;
          const leg = view.account.accountValue * f.hedge.notionalPct / 100;
          if (!(leg >= 10) || !(leg * ratio >= 10)) continue;
          const why = `Pair ${goLong2 ? "long" : "short"} ${market.name} against ${f.hedge.market} at ${ratio.toFixed(3)}: ${brief(String(goLong2 ? f.long : f.short).trim())}`;
          out.push({ kind: "order", coin: market.name, side: goLong2 ? "buy" : "sell", notional: leg, why });
          out.push({ kind: "order", coin: f.hedge.market, side: goLong2 ? "sell" : "buy", notional: leg * ratio, why });
          continue;
        }
        if (held) {
          const long = held.size > 0;
          if (yes(long ? parts.exitLong : parts.exitShort)) {
            out.push({ kind: "close", coin: market.name, why: `${long ? "Close a long" : "Close a short"}: ${brief(String(long ? f.exitLong : f.exitShort).trim())}` });
            continue;
          }
          if (f.trail && distance > 0) {
            const last = bars[bars.length - 1].c;
            const trail = long ? last - distance : last + distance;
            const stops = view.orders.filter((x) => x.coin === market.name && x.kind === "stop" && x.triggerPx != null).map((x) => x.triggerPx);
            const tighter = stops.length > 0 && stops.every((st) => long ? trail > st * 1.0005 : trail < st * 0.9995) && (long ? trail < price * 0.998 : trail > price * 1.002);
            if (tighter) out.push({ kind: "moveStop", coin: market.name, to: trail, why: "Trailing the stop at its distance behind the close" });
          }
          continue;
        }
        if (view.orders.some((x) => x.coin === market.name && x.kind === "entry")) continue;
        const goLong = yes(parts.long);
        const goShort = yes(parts.short);
        if (goLong === goShort || !(distance > 0) || !(distance < price)) continue;
        const stop = goLong ? price - distance : price + distance;
        const reward = value(parts.target);
        const target = parts.target && reward > 0 ? goLong ? price + reward : price - reward : null;
        const share2 = sizeTree ? Math.min(5, value(sizeTree)) / 100 : riskShare;
        if (!(share2 > 0)) continue;
        const risk = Math.round(view.account.accountValue * share2 * 100) / 100;
        out.push({ kind: "open", coin: market.name, side: goLong ? "long" : "short", stop, risk, target, why: `${goLong ? "Long" : "Short"}: ${brief(String(goLong ? f.long : f.short).trim())}` });
      }
      return out;
    }
  };
}
var FormulaError, SERIES, SCALARS, FUNCTIONS, ALIASES, functionNamed, ADV, OTHER, FIELD, FORMULA_NAMES, LOWEST, LEVELS, lift, map2, map1, truth, shifted, meanOf, cov, variance, standing, lastOf, FORMULA_DEFAULTS, PARTS, MAX_REACH, FORMULA_PARTS, NAME, RESERVED;
var init_formula = __esm({
  "src/bot/formula.ts"() {
    "use strict";
    FormulaError = class extends Error {
    };
    SERIES = ["open", "high", "low", "close", "volume", "returns", "vwap"];
    SCALARS = ["funding", "position", "entry_price", "bars_held"];
    FUNCTIONS = {
      ema: { args: [2], bars: 1, settle: 4, use: "ema(series, bars)" },
      sma: { args: [2], bars: 1, use: "sma(series, bars)" },
      rsi: { args: [2], bars: 1, settle: 6, use: "rsi(series, bars)" },
      atr: { args: [1], bars: 0, use: "atr(bars)" },
      highest: { args: [2], bars: 1, use: "highest(series, bars)" },
      lowest: { args: [2], bars: 1, use: "lowest(series, bars)" },
      stdev: { args: [2], bars: 1, use: "stdev(series, bars)" },
      zscore: { args: [2], bars: 1, use: "zscore(series, bars)" },
      prev: { args: [1, 2], bars: 1, use: "prev(series, bars)" },
      change: { args: [1, 2], bars: 1, use: "change(series, bars)" },
      roc: { args: [1, 2], bars: 1, use: "roc(series, bars)" },
      crossover: { args: [2], use: "crossover(a, b)" },
      crossunder: { args: [2], use: "crossunder(a, b)" },
      abs: { args: [1], use: "abs(x)" },
      sqrt: { args: [1], use: "sqrt(x)" },
      log: { args: [1], use: "log(x)" },
      exp: { args: [1], use: "exp(x)" },
      min: { args: [2], use: "min(a, b)" },
      max: { args: [2], use: "max(a, b)" },
      if: { args: [3], use: "if(condition, then, else)" },
      tf: { args: [2], use: "tf(bars, formula)" },
      barssince: { args: [1], use: "barssince(condition)" },
      // The vocabulary of published formulaic alphas ("101 Formulaic Alphas" and the code that followed it), so one can be pasted in.
      sum: { args: [2], bars: 1, use: "sum(series, bars)" },
      product: { args: [2], bars: 1, use: "product(series, bars)" },
      correlation: { args: [3], bars: 2, use: "correlation(a, b, bars)" },
      covariance: { args: [3], bars: 2, use: "covariance(a, b, bars)" },
      ts_rank: { args: [2], bars: 1, use: "ts_rank(series, bars)" },
      ts_argmax: { args: [2], bars: 1, use: "ts_argmax(series, bars)" },
      ts_argmin: { args: [2], bars: 1, use: "ts_argmin(series, bars)" },
      decay_linear: { args: [2], bars: 1, use: "decay_linear(series, bars)" },
      sign: { args: [1], use: "sign(x)" },
      signedpower: { args: [2], use: "signedpower(x, power)" },
      rank: { args: [1], use: "rank(formula)" },
      neutralize: { args: [1], use: "neutralize(formula)" },
      // The volume-weighted average price over the last bars, from each bar's typical price and volume. On fine bars this is
      // close to the traded average of the longer bar they make up, which Hyperliquid does not publish.
      rvwap: { args: [1], bars: 0, use: "rvwap(bars)" },
      scale: { args: [1], use: "scale(formula)" },
      // A hedge ratio that moves with the market: a Kalman filter on y = a + b * x. delta is how fast it may move (0.0001 unless given).
      kalman_beta: { args: [2, 3], use: "kalman_beta(y, x, delta)" },
      kalman_resid: { args: [2, 3], use: "kalman_resid(y, x, delta)" },
      // For spreads and pairs: the line through the last bars, the hedge ratio of one series on another, and how fast a spread comes back.
      slope: { args: [2], bars: 1, use: "slope(series, bars)" },
      beta: { args: [3], bars: 2, use: "beta(y, x, bars)" },
      halflife: { args: [2], bars: 1, use: "halflife(series, bars)" }
    };
    ALIASES = {
      delay: "prev",
      ref: "prev",
      delta: "change",
      ts_min: "lowest",
      tsmin: "lowest",
      ts_max: "highest",
      tsmax: "highest",
      stddev: "stdev",
      std: "stdev",
      ts_sum: "sum",
      corr: "correlation",
      cov: "covariance",
      tsrank: "ts_rank",
      decaylinear: "decay_linear",
      wma: "decay_linear",
      mean: "sma",
      ts_mean: "sma",
      ts_zscore: "zscore",
      tsargmax: "ts_argmax",
      tsargmin: "ts_argmin",
      cs_rank: "rank",
      csrank: "rank",
      ln: "log",
      // Crypto has no industries: neutralising is taking out what all the bot's markets share, their average.
      indneutralize: "neutralize",
      demean: "neutralize",
      cs_demean: "neutralize",
      kalman_spread: "kalman_resid"
    };
    functionNamed = (text2) => {
      const low = text2.toLowerCase();
      return low in FUNCTIONS ? low : ALIASES[low] ?? null;
    };
    ADV = /^adv(\d{1,3})$/;
    OTHER = /^([a-z0-9]+)_(open|high|low|close|volume)$/;
    FIELD = { open: "o", high: "h", low: "l", close: "c", volume: "v" };
    FORMULA_NAMES = { series: [...SERIES], scalars: [...SCALARS], functions: Object.values(FUNCTIONS).map((f) => f.use) };
    LOWEST = 0;
    LEVELS = [["or"], ["and"], ["<", ">", "<=", ">=", "==", "!="], ["+", "-"], ["*", "/"]];
    lift = (v, n) => typeof v === "number" ? new Array(n).fill(v) : v;
    map2 = (a, b, f) => {
      if (typeof a === "number" && typeof b === "number") return f(a, b);
      const n = typeof a === "number" ? b.length : a.length;
      const x = lift(a, n);
      const y = lift(b, n);
      const out = new Array(n);
      for (let i = 0; i < n; i++) out[i] = f(x[i], y[i]);
      return out;
    };
    map1 = (a, f) => typeof a === "number" ? f(a) : a.map(f);
    truth = (x) => Number.isFinite(x) && x !== 0 ? 1 : 0;
    shifted = (x, n) => x.map((_, i) => i >= n ? x[i - n] : NaN);
    meanOf = (w) => w.reduce((a, b) => a + b, 0) / w.length;
    cov = (a, b) => {
      const ma = meanOf(a);
      const mb = meanOf(b);
      return a.reduce((acc, x, k) => acc + (x - ma) * (b[k] - mb), 0) / Math.max(1, a.length - 1);
    };
    variance = (a) => cov(a, a);
    standing = (x, among) => (among.filter((y) => y < x).length + (among.filter((y) => y === x).length + 1) / 2) / among.length;
    lastOf = (v) => typeof v === "number" ? v : v[v.length - 1] ?? NaN;
    FORMULA_DEFAULTS = {
      long: "zscore(close, window) < -entry and close > ema(close, trendBars)",
      short: "zscore(close, window) > entry and close < ema(close, trendBars)",
      exitLong: "zscore(close, window) > 0",
      exitShort: "zscore(close, window) < 0",
      stop: "atr(14) * stopRanges",
      target: "",
      size: "",
      trail: false,
      params: [
        { name: "window", value: 20 },
        { name: "entry", value: 2 },
        { name: "trendBars", value: 200 },
        { name: "stopRanges", value: 3 }
      ],
      riskPct: 0.3
    };
    PARTS = [
      ["long", "Go long when"],
      ["short", "Go short when"],
      ["exitLong", "Close a long when"],
      ["exitShort", "Close a short when"],
      ["stop", "Stop distance"],
      ["target", "Target distance"],
      ["size", "Percent of the account to risk (optional)"]
    ];
    MAX_REACH = 998;
    FORMULA_PARTS = PARTS;
    NAME = /^[A-Za-z_][A-Za-z0-9_]*$/;
    RESERVED = /* @__PURE__ */ new Set([...SERIES, ...SCALARS, ...Object.keys(FUNCTIONS), ...Object.keys(ALIASES), "and", "or", "not"]);
  }
});

// src/bot/strategies.ts
function breakout(o = {}) {
  const lookback = o.lookback ?? 20;
  const exitLookback = o.exitLookback ?? 10;
  const riskShare = o.riskShare ?? 4e-3;
  const targetR = o.targetR ?? null;
  return {
    name: `Breakout ${lookback}/${exitLookback}`,
    decide(view) {
      const out = [];
      for (const { market, bars, price } of view.markets) {
        if (o.markets && !o.markets.includes(market.name)) continue;
        if (bars.length < lookback + 1) continue;
        const last = bars[bars.length - 1];
        const before = bars.slice(-lookback - 1, -1);
        const exit = bars.slice(-exitLookback);
        const held = view.account.positions.find((p) => p.coin === market.name);
        const waiting = view.orders.some((x) => x.coin === market.name && x.kind === "entry");
        if (held) {
          const long = held.size > 0;
          const trail = long ? lowest(exit) : highest(exit);
          const stops = view.orders.filter((x) => x.coin === market.name && x.kind === "stop" && x.triggerPx != null).map((x) => x.triggerPx);
          const tighter = stops.length > 0 && stops.every((s) => long ? trail > s * 1.0005 : trail < s * 0.9995) && (long ? trail < price * 0.998 : trail > price * 1.002);
          if (tighter) out.push({ kind: "moveStop", coin: market.name, to: trail, why: `Trailing the ${exitLookback}-bar ${long ? "low" : "high"}` });
          continue;
        }
        if (waiting) continue;
        const risk = Math.round(view.account.accountValue * riskShare * 100) / 100;
        if (last.c > highest(before)) {
          const stop = lowest(exit);
          out.push({ kind: "open", coin: market.name, side: "long", stop, risk, target: targetR ? last.c + (last.c - stop) * targetR : null, why: `Closed above the ${lookback}-bar high` });
        } else if (last.c < lowest(before)) {
          const stop = highest(exit);
          out.push({ kind: "open", coin: market.name, side: "short", stop, risk, target: targetR ? last.c - (stop - last.c) * targetR : null, why: `Closed below the ${lookback}-bar low` });
        }
      }
      return out;
    }
  };
}
function atr2(bars, n) {
  if (bars.length < n + 1) return null;
  let sum = 0;
  for (let i = bars.length - n; i < bars.length; i++) {
    const b = bars[i];
    const prev = bars[i - 1].c;
    sum += Math.max(b.h - b.l, Math.abs(b.h - prev), Math.abs(b.l - prev));
  }
  return sum / n;
}
function emaPair(bars, n) {
  if (bars.length < n + 1) return null;
  const a = 2 / (n + 1);
  let e = bars.slice(0, n).reduce((x, b) => x + b.c, 0) / n;
  let before = e;
  for (let i = n; i < bars.length; i++) {
    before = e;
    e += a * (bars[i].c - e);
  }
  return [before, e];
}
function trend(o = {}) {
  const fast = o.fast ?? 20;
  const slow = o.slow ?? 100;
  const atrMult = o.atrMult ?? 3;
  const riskShare = o.riskShare ?? 4e-3;
  return {
    name: `Trend ${fast}/${slow}`,
    decide(view) {
      const out = [];
      for (const { market, bars, price } of view.markets) {
        const f = emaPair(bars, fast);
        const sl = emaPair(bars, slow);
        const range = atr2(bars, ATR_BARS);
        if (!f || !sl || range == null || !(range > 0)) continue;
        const up = f[1] > sl[1];
        const crossed = f[0] > sl[0] !== up;
        const held = view.account.positions.find((p) => p.coin === market.name);
        if (held) {
          const long = held.size > 0;
          if (long !== up) {
            out.push({ kind: "close", coin: market.name, why: `The ${fast}-bar average crossed back ${up ? "above" : "below"} the ${slow}-bar` });
            continue;
          }
          const trail = long ? bars[bars.length - 1].c - atrMult * range : bars[bars.length - 1].c + atrMult * range;
          const stops = view.orders.filter((x) => x.coin === market.name && x.kind === "stop" && x.triggerPx != null).map((x) => x.triggerPx);
          const tighter = stops.length > 0 && stops.every((st) => long ? trail > st * 1.0005 : trail < st * 0.9995) && (long ? trail < price * 0.998 : trail > price * 1.002);
          if (tighter) out.push({ kind: "moveStop", coin: market.name, to: trail, why: `Trailing ${atrMult} average ranges behind the close` });
          continue;
        }
        if (!crossed || view.orders.some((x) => x.coin === market.name && x.kind === "entry")) continue;
        const risk = Math.round(view.account.accountValue * riskShare * 100) / 100;
        const stop = up ? price - atrMult * range : price + atrMult * range;
        out.push({ kind: "open", coin: market.name, side: up ? "long" : "short", stop, risk, why: `The ${fast}-bar average crossed ${up ? "above" : "below"} the ${slow}-bar` });
      }
      return out;
    }
  };
}
function carry(o = {}) {
  const threshold = o.threshold ?? 5e-5;
  const atrMult = o.atrMult ?? 4;
  const riskShare = o.riskShare ?? 3e-3;
  const pct4 = (r) => `${(r * 100).toFixed(4)}% an hour`;
  return {
    name: `Funding carry over ${pct4(threshold)}`,
    decide(view) {
      const out = [];
      for (const { market, bars, price, funding } of view.markets) {
        if (funding == null) continue;
        const held = view.account.positions.find((p) => p.coin === market.name);
        if (held) {
          const short2 = held.size < 0;
          const collecting = short2 ? funding : -funding;
          if (collecting < threshold / 2) out.push({ kind: "close", coin: market.name, why: `Funding is down to ${pct4(funding)}` });
          continue;
        }
        if (Math.abs(funding) < threshold || view.orders.some((x) => x.coin === market.name && x.kind === "entry")) continue;
        const range = atr2(bars, ATR_BARS);
        if (range == null || !(range > 0)) continue;
        const short = funding > 0;
        const risk = Math.round(view.account.accountValue * riskShare * 100) / 100;
        out.push({ kind: "open", coin: market.name, side: short ? "short" : "long", stop: short ? price + atrMult * range : price - atrMult * range, risk, why: `${short ? "Longs" : "Shorts"} pay ${pct4(Math.abs(funding))}` });
      }
      return out;
    }
  };
}
function rsiPair(bars, n) {
  if (bars.length < n + 2) return null;
  let gain = 0;
  let loss = 0;
  for (let i = 1; i <= n; i++) {
    const d = bars[i].c - bars[i - 1].c;
    if (d > 0) gain += d;
    else loss -= d;
  }
  gain /= n;
  loss /= n;
  const value = () => loss === 0 ? gain === 0 ? 50 : 100 : 100 - 100 / (1 + gain / loss);
  let before = value();
  let now = before;
  for (let i = n + 1; i < bars.length; i++) {
    const d = bars[i].c - bars[i - 1].c;
    gain = (gain * (n - 1) + Math.max(d, 0)) / n;
    loss = (loss * (n - 1) + Math.max(-d, 0)) / n;
    before = now;
    now = value();
  }
  return [before, now];
}
function recipeBars(r) {
  const need = [ATR_BARS + 1, r.stop === "swing" ? r.stopBars : 0];
  if (r.enter === "cross") need.push(r.slow, r.fast);
  if (r.enter === "breakout") need.push(r.lookback);
  if (r.enter === "rsi" || r.enter === "pullback") need.push(r.rsiBars * 6);
  if (r.enter === "pullback") need.push(r.slow);
  return Math.max(...need) + 2;
}
function recipeWords(r) {
  const both = r.sides === "both";
  const side = (long, short) => r.sides === "long" ? `Long when ${long}.` : r.sides === "short" ? `Short when ${short}.` : `Long when ${long}; short when ${short}.`;
  const enter = r.enter === "cross" ? side(`the ${r.fast}-bar average crosses above the ${r.slow}-bar`, "it crosses below") : r.enter === "breakout" ? side(`a bar closes above the highest high of the ${r.lookback} before it`, `one closes below their lowest low`) : r.enter === "rsi" ? side(`the ${r.rsiBars}-bar RSI comes back up through ${r.rsiLow}`, `it comes back down through ${r.rsiHigh}`) : side(`the price is above its ${r.slow}-bar average and the ${r.rsiBars}-bar RSI comes back up through ${r.rsiLow}`, `the price is below that average and the RSI comes back down through ${r.rsiHigh}`);
  const stop = r.stop === "atr" ? `The stop goes ${r.stopAtr} average ranges away` : `The stop goes beyond the ${r.stopBars}-bar ${both ? "low or high" : r.sides === "long" ? "low" : "high"}`;
  const exit = r.exit === "trail" ? " and trails behind the price; the stop is the only way out." : r.exit === "opposite" ? " and stays there; the trade also closes on the opposite signal." : ` and stays there; the trade also closes at ${r.targetR} times what it risks.`;
  return `${enter} ${stop}${exit}`;
}
function recipe(o = {}) {
  const r = { ...RECIPE_DEFAULTS, ...o };
  const allowed = (side) => r.sides === "both" || r.sides === side;
  return {
    name: `Your own: ${r.enter}, ${r.stop} stop, ${r.exit}`,
    decide(view) {
      const out = [];
      for (const { market, bars, price } of view.markets) {
        if (bars.length < recipeBars(r) - 1) continue;
        const range = atr2(bars, ATR_BARS);
        if (range == null || !(range > 0)) continue;
        const last = bars[bars.length - 1];
        let signal = null;
        let standing2 = null;
        let why = "";
        if (r.enter === "cross") {
          const f = emaPair(bars, r.fast);
          const s = emaPair(bars, r.slow);
          if (!f || !s) continue;
          const up = f[1] > s[1];
          standing2 = up ? "long" : f[1] < s[1] ? "short" : null;
          if (f[0] <= s[0] && f[1] > s[1]) signal = "long";
          else if (f[0] >= s[0] && f[1] < s[1]) signal = "short";
          why = `The ${r.fast}-bar average crossed ${up ? "above" : "below"} the ${r.slow}-bar`;
        } else if (r.enter === "breakout") {
          const before = bars.slice(-r.lookback - 1, -1);
          if (last.c > highest(before)) signal = "long";
          else if (last.c < lowest(before)) signal = "short";
          why = `Closed ${signal === "long" ? "above" : "below"} the ${r.lookback}-bar ${signal === "long" ? "high" : "low"}`;
        } else {
          const x = rsiPair(bars, r.rsiBars);
          if (!x) continue;
          const upThroughLow = x[0] < r.rsiLow && x[1] >= r.rsiLow;
          const downThroughHigh = x[0] > r.rsiHigh && x[1] <= r.rsiHigh;
          if (r.enter === "rsi") signal = upThroughLow ? "long" : downThroughHigh ? "short" : null;
          else {
            const s = emaPair(bars, r.slow);
            if (!s) continue;
            signal = upThroughLow && last.c > s[1] ? "long" : downThroughHigh && last.c < s[1] ? "short" : null;
          }
          why = `RSI came back ${signal === "long" ? `up through ${r.rsiLow}` : `down through ${r.rsiHigh}`}${r.enter === "pullback" ? `, ${signal === "long" ? "above" : "below"} the ${r.slow}-bar average` : ""}`;
        }
        const held = view.account.positions.find((p) => p.coin === market.name);
        if (held) {
          const long2 = held.size > 0;
          const against = r.enter === "cross" ? standing2 === (long2 ? "short" : "long") : signal === (long2 ? "short" : "long");
          if (r.exit === "opposite" && against) {
            out.push({ kind: "close", coin: market.name, why: `The opposite signal: ${why.charAt(0).toLowerCase()}${why.slice(1)}` });
            continue;
          }
          if (r.exit === "trail") {
            const exitBars = bars.slice(-r.stopBars);
            const trail = r.stop === "atr" ? long2 ? last.c - r.stopAtr * range : last.c + r.stopAtr * range : long2 ? lowest(exitBars) : highest(exitBars);
            const stops = view.orders.filter((x) => x.coin === market.name && x.kind === "stop" && x.triggerPx != null).map((x) => x.triggerPx);
            const tighter = stops.length > 0 && stops.every((st) => long2 ? trail > st * 1.0005 : trail < st * 0.9995) && (long2 ? trail < price * 0.998 : trail > price * 1.002);
            if (tighter) out.push({ kind: "moveStop", coin: market.name, to: trail, why: r.stop === "atr" ? `Trailing ${r.stopAtr} average ranges behind the close` : `Trailing the ${r.stopBars}-bar ${long2 ? "low" : "high"}` });
          }
          continue;
        }
        if (!signal || !allowed(signal) || view.orders.some((x) => x.coin === market.name && x.kind === "entry")) continue;
        const long = signal === "long";
        const swing = bars.slice(-r.stopBars);
        const stop = r.stop === "atr" ? long ? price - r.stopAtr * range : price + r.stopAtr * range : long ? lowest(swing) : highest(swing);
        if (!(stop > 0) || (long ? stop > price * 0.999 : stop < price * 1.001)) continue;
        const risk = Math.round(view.account.accountValue * r.riskShare * 100) / 100;
        const target = r.exit === "target" ? long ? price + (price - stop) * r.targetR : price - (stop - price) * r.targetR : null;
        out.push({ kind: "open", coin: market.name, side: signal, stop, risk, target, why });
      }
      return out;
    }
  };
}
var highest, lowest, ATR_BARS, RECIPE_DEFAULTS;
var init_strategies = __esm({
  "src/bot/strategies.ts"() {
    "use strict";
    highest = (bars) => Math.max(...bars.map((b) => b.h));
    lowest = (bars) => Math.min(...bars.map((b) => b.l));
    ATR_BARS = 14;
    RECIPE_DEFAULTS = { enter: "cross", fast: 20, slow: 100, rsiBars: 14, rsiLow: 30, rsiHigh: 70, lookback: 20, sides: "both", stop: "atr", stopAtr: 3, stopBars: 10, exit: "trail", targetR: 2, riskShare: 3e-3 };
  }
});

// src/bot/builtin.ts
function formulaOverrides(p) {
  return Object.fromEntries(Object.entries(p).filter(([k, v]) => !(k in FORMULA_DEFAULTS) && typeof v === "number"));
}
function builtinStrategy(source, p) {
  if (source === "recipe") return recipe(recipeOf(p));
  if (source === "formula") {
    const overrides = formulaOverrides(p);
    return formulaStrategy(formulaOf(p), overrides);
  }
  if (source === "trend") {
    const t = p;
    return trend({ fast: t.fast, slow: t.slow, atrMult: t.atrMult, riskShare: t.riskPct / 100 });
  }
  if (source === "carry") {
    const c = p;
    return carry({ threshold: c.thresholdPct / 100, atrMult: c.atrMult, riskShare: c.riskPct / 100 });
  }
  const b = p;
  return breakout({ lookback: b.lookback, exitLookback: b.exitLookback, riskShare: b.riskPct / 100 });
}
function builtinName(source, p) {
  if (source === "formula") {
    const f = formulaOf(p);
    const named = Object.entries(paramsOf(f.params)).map(([k, v]) => `${k} ${v}`);
    return `your formulas (${named.length ? `${named.join(", ")}; ` : ""}${f.riskPct}% a trade)`;
  }
  if (source === "recipe") {
    const r = recipeOf(p);
    return `your own strategy (${recipeWords(r)} ${p.riskPct ?? BUILTIN_DEFAULTS.recipe.riskPct}% a trade)`;
  }
  if (source === "trend") {
    const t = p;
    return `Cabbge's trend (${t.fast}/${t.slow} bars, stop ${t.atrMult} ranges, ${t.riskPct}% a trade)`;
  }
  if (source === "carry") {
    const c = p;
    return `Cabbge's funding carry (over ${c.thresholdPct}% an hour, stop ${c.atrMult} ranges, ${c.riskPct}% a trade)`;
  }
  const b = p;
  return `Cabbge's breakout (${b.lookback}/${b.exitLookback} bars, ${b.riskPct}% a trade)`;
}
function builtinBars(source, p) {
  if (source === "recipe") return recipeBars(recipeOf(p));
  if (source === "formula") return formulaBars(formulaOf(p), formulaOverrides(p));
  if (source === "trend") return p.slow + 2;
  if (source === "carry") return 16;
  const b = p;
  return Math.max(b.lookback, b.exitLookback) + 2;
}
function builtinProblems(source, p) {
  const x = p ?? {};
  if (source === "formula") {
    const found = formulaProblems(x);
    const label = { long: "Go long when", short: "Go short when", exitLong: "Close a long when", exitShort: "Close a short when", stop: "Stop distance", target: "Target distance", params: "Parameters", riskPct: "Risk" };
    return Object.entries(found).map(([k, v]) => `${label[k] ?? k}: ${v}`);
  }
  if (source === "recipe") {
    const r = { ...BUILTIN_DEFAULTS.recipe, ...x };
    const out = [];
    const one2 = (key, options) => options.includes(r[key]) || out.push(`Your own strategy's "${key}" must be one of: ${options.join(", ")}.`);
    one2("enter", ["cross", "rsi", "breakout", "pullback"]);
    one2("sides", ["both", "long", "short"]);
    one2("stop", ["atr", "swing"]);
    one2("exit", ["trail", "opposite", "target"]);
    if (out.length) return out;
    const whole = (key, min, max) => isNum(r[key], min) && r[key] <= max && Number.isInteger(r[key]) || out.push(`"${key}" must be a whole number of bars from ${min} to ${max}.`);
    if (r.enter === "cross" || r.enter === "pullback") whole("slow", 3, 998);
    if (r.enter === "cross") {
      whole("fast", 2, 997);
      if (isNum(r.fast) && isNum(r.slow) && r.fast >= r.slow) out.push("The fast average needs fewer bars than the slow one.");
    }
    if (r.enter === "breakout") whole("lookback", 2, 998);
    if (r.enter === "rsi" || r.enter === "pullback") {
      whole("rsiBars", 2, 100);
      if (!(isNum(r.rsiLow, 1) && isNum(r.rsiHigh, 1) && r.rsiLow < r.rsiHigh && r.rsiHigh <= 99)) out.push("The RSI levels must be between 1 and 99, with the low one under the high one.");
    }
    if (r.stop === "atr" && !(isNum(r.stopAtr, 0.1) && r.stopAtr <= 50)) out.push('"stopAtr" (average ranges to the stop) must be from 0.1 to 50.');
    if (r.stop === "swing") whole("stopBars", 2, 998);
    if (r.exit === "target" && !(isNum(r.targetR, 0.1) && r.targetR <= 100)) out.push('"targetR" (the target, in times the risk) must be from 0.1 to 100.');
    if (!(isNum(r.riskPct, 1e-4) && r.riskPct <= 5)) out.push("riskPct must be above 0 and at most 5.");
    return out;
  }
  if (source === "trend") {
    if (!(isNum(x.fast, 2) && isNum(x.slow, 3) && x.fast < x.slow && x.slow <= 998 && isNum(x.atrMult, 0.1) && isNum(x.riskPct, 1e-4) && x.riskPct <= 5))
      return ["The trend needs fast and slow averages of at least 2 bars with fast under slow (slow at most 998), an atrMult above 0, and a riskPct above 0 and at most 5."];
    return [];
  }
  if (source === "carry") {
    if (!(isNum(x.thresholdPct, 1e-4) && x.thresholdPct <= 1 && isNum(x.atrMult, 0.1) && isNum(x.riskPct, 1e-4) && x.riskPct <= 5))
      return ["The funding carry needs a thresholdPct (percent an hour) above 0 and at most 1, an atrMult above 0, and a riskPct above 0 and at most 5."];
    return [];
  }
  if (!(isNum(x.lookback, 2) && isNum(x.exitLookback, 2) && isNum(x.riskPct, 1e-4))) return ["The breakout needs lookback and exitLookback of at least 2 bars and a riskPct above zero."];
  return [];
}
var BUILTINS, isBuiltin, BUILTIN_DEFAULTS, formulaOf, formulaKeys, recipeOf, BUILTIN_KEYS, BUILTIN_TITLES, isNum;
var init_builtin = __esm({
  "src/bot/builtin.ts"() {
    "use strict";
    init_formula();
    init_strategies();
    BUILTINS = ["breakout", "trend", "carry", "recipe", "formula"];
    isBuiltin = (source) => BUILTINS.includes(source);
    BUILTIN_DEFAULTS = {
      breakout: { lookback: 20, exitLookback: 10, riskPct: 0.3 },
      trend: { fast: 20, slow: 100, atrMult: 3, riskPct: 0.3 },
      carry: { thresholdPct: 5e-3, atrMult: 4, riskPct: 0.3 },
      recipe: { enter: "cross", fast: 20, slow: 100, rsiBars: 14, rsiLow: 30, rsiHigh: 70, lookback: 20, sides: "both", stop: "atr", stopAtr: 3, stopBars: 10, exit: "trail", targetR: 2, riskPct: 0.3 },
      formula: FORMULA_DEFAULTS
    };
    formulaOf = (p) => ({ ...FORMULA_DEFAULTS, ...p });
    formulaKeys = (p) => [...Object.keys(paramsOf(formulaOf(p ?? FORMULA_DEFAULTS).params)), "riskPct"];
    recipeOf = (p) => {
      const { riskPct, ...rest } = { ...BUILTIN_DEFAULTS.recipe, ...p };
      return { ...rest, riskShare: riskPct / 100 };
    };
    BUILTIN_KEYS = {
      breakout: ["lookback", "exitLookback", "riskPct"],
      trend: ["fast", "slow", "atrMult", "riskPct"],
      carry: ["thresholdPct", "atrMult", "riskPct"],
      recipe: ["fast", "slow", "rsiBars", "rsiLow", "rsiHigh", "lookback", "stopAtr", "stopBars", "targetR", "riskPct"],
      formula: ["riskPct"]
      // and its own parameters: see formulaKeys
    };
    BUILTIN_TITLES = { breakout: "Breakout", trend: "Trend", carry: "Funding carry", recipe: "Build your own", formula: "Write your own formulas" };
    isNum = (v, min = 0) => typeof v === "number" && Number.isFinite(v) && v >= min;
  }
});

// src/lib/time.ts
function startOfUtcDay(ms) {
  return Math.floor(ms / DAY) * DAY;
}
function startOfUtcWeek(ms) {
  const day2 = startOfUtcDay(ms);
  const weekday = (new Date(day2).getUTCDay() + 6) % 7;
  return day2 - weekday * DAY;
}
var MINUTE, HOUR4, DAY;
var init_time = __esm({
  "src/lib/time.ts"() {
    "use strict";
    MINUTE = 6e4;
    HOUR4 = 60 * MINUTE;
    DAY = 24 * HOUR4;
  }
});

// src/lib/report.ts
function perpFills(fills) {
  return fills.filter((f) => isPerp(f.coin)).sort((a, b) => a.time - b.time);
}
function tripsFrom(fills) {
  const trips = [];
  const open = /* @__PURE__ */ new Map();
  const fresh = (coin, side, t0, partial) => ({
    coin,
    side,
    t0,
    pnl: 0,
    fee: 0,
    maxNotional: 0,
    maxSize: 0,
    entryCost: 0,
    entrySize: 0,
    partial
  });
  for (const f of perpFills(fills)) {
    const sz = Number(f.sz);
    const px = Number(f.px);
    const fee = Number(f.fee);
    const before = Number(f.startPosition);
    const after = before + (f.side === "B" ? sz : -sz);
    let trip = open.get(f.coin);
    if (!trip) {
      const partial = Math.abs(before) > EPS;
      trip = fresh(f.coin, (partial ? before : after) > 0 ? "long" : "short", f.time, partial);
      open.set(f.coin, trip);
    }
    const flat = Math.abs(after) < EPS;
    const flipped = !flat && Math.abs(before) > EPS && Math.sign(after) !== Math.sign(before);
    const closingShare = flipped ? Math.abs(before) / sz : 1;
    trip.pnl += Number(f.closedPnl);
    trip.fee += fee * closingShare;
    trip.maxNotional = Math.max(trip.maxNotional, Math.abs(flipped ? 0 : after) * px, Math.abs(before) * px);
    trip.maxSize = Math.max(trip.maxSize, Math.abs(flipped ? 0 : after), Math.abs(before));
    if (!flipped && Math.abs(after) > Math.abs(before)) {
      trip.entryCost += (Math.abs(after) - Math.abs(before)) * px;
      trip.entrySize += Math.abs(after) - Math.abs(before);
    }
    if (flat || flipped) {
      trips.push({ ...trip, t1: f.time, net: trip.pnl - trip.fee });
      open.delete(f.coin);
      if (flipped) {
        const next = fresh(f.coin, after > 0 ? "long" : "short", f.time, false);
        next.fee = fee * (1 - closingShare);
        next.maxNotional = Math.abs(after) * px;
        next.maxSize = Math.abs(after);
        next.entryCost = Math.abs(after) * px;
        next.entrySize = Math.abs(after);
        open.set(f.coin, next);
      }
    }
  }
  return trips;
}
var EPS, isPerp;
var init_report = __esm({
  "src/lib/report.ts"() {
    "use strict";
    init_hl();
    init_time();
    EPS = 1e-9;
    isPerp = (coin) => !coin.startsWith("@") && !coin.includes("/");
  }
});

// src/lib/rules.ts
function withDefaults(state) {
  const stored = state !== null && typeof state === "object" ? state : {};
  const from = stored.rules !== null && typeof stored.rules === "object" ? stored.rules : {};
  const fit = (key, value) => typeof NO_RULES[key] === "boolean" ? typeof value === "boolean" ? value : NO_RULES[key] : typeof value === "number" && Number.isFinite(value) && value > 0 ? value : null;
  const rules = Object.fromEntries(Object.keys(NO_RULES).map((key) => [key, fit(key, from[key])]));
  const pending = (Array.isArray(stored.pending) ? stored.pending : []).filter((p) => p !== null && typeof p === "object" && p.key in NO_RULES && typeof p.effectiveAt === "number" && Number.isFinite(p.effectiveAt)).map((p) => ({ key: p.key, value: fit(p.key, p.value), effectiveAt: p.effectiveAt }));
  return { rules, pending };
}
function compare(key, from, to) {
  if (from === to) return "same";
  if (key === "stopRequired" || key === "noAddingToLosers") return to ? "tighter" : "looser";
  if (to == null) return "looser";
  if (from == null) return "tighter";
  const bigger = Number(to) > Number(from);
  return bigger === BIGGER_IS_TIGHTER.includes(key) ? "tighter" : "looser";
}
function loosenAt(now) {
  return Math.ceil((now + 12 * HOUR4) / DAY) * DAY;
}
function invalid(key, value) {
  if (key === "stopRequired" || key === "noAddingToLosers") return typeof value === "boolean" ? null : "Choose on or off.";
  if (value == null) return null;
  if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) return "Enter a number above zero.";
  if (key === "maxTradesPerDay" && !Number.isInteger(value)) return "Enter a whole number of trades.";
  if (key === "maxLeverage" && value < 1) return "Leverage cannot be set below 1x.";
  if (key === "maxLeverage" && value > 50) return "No market on Hyperliquid allows more than 50x, so a limit above that would never stop anything. Enter 50 or less.";
  if (key === "pauseAfterLossMinutes" && value > 1440) return "A pause is at most 1,440 minutes (a day). To stay out for longer, use Lock me out.";
  return null;
}
function proposeChange(state, key, value, now) {
  const problem = invalid(key, value);
  if (problem) return { state, outcome: "refused", message: problem };
  const others = state.pending.filter((p) => p.key !== key);
  const direction = compare(key, state.rules[key], value);
  if (direction === "same") return { state: { ...state, pending: others }, outcome: "unchanged" };
  if (direction === "tighter") {
    return { state: { rules: { ...state.rules, [key]: value }, pending: others }, outcome: "applied" };
  }
  if (key === "lockedUntil") {
    return { state, outcome: "refused", message: "A lockout cannot be shortened or removed. It ends on its own." };
  }
  const effectiveAt = loosenAt(now);
  return { state: { ...state, pending: [...others, { key, value, effectiveAt }] }, outcome: "scheduled", effectiveAt };
}
function settle(state, now) {
  const due = state.pending.filter((p) => p.effectiveAt <= now);
  const lockOver = state.rules.lockedUntil != null && state.rules.lockedUntil <= now;
  if (!due.length && !lockOver) return state;
  const rules = { ...state.rules };
  for (const change of due) rules[change.key] = change.value;
  if (lockOver) rules.lockedUntil = null;
  return { rules, pending: state.pending.filter((p) => p.effectiveAt > now) };
}
function pendingOutcome(entries, rateOrFn) {
  const rate2 = typeof rateOrFn === "function" ? rateOrFn : () => rateOrFn;
  let pendingRisk = 0;
  const pendingUnprotected = [];
  for (const e of entries) {
    if (e.stopPx == null || !(e.stopPx > 0)) {
      if (!pendingUnprotected.includes(e.coin)) pendingUnprotected.push(e.coin);
      continue;
    }
    const wrongSide = e.buy ? e.stopPx >= e.limitPx : e.stopPx <= e.limitPx;
    pendingRisk += wrongSide ? 0 : e.size * Math.abs(e.limitPx - e.stopPx) + e.size * (e.limitPx + e.stopPx) * rate2(e.coin);
  }
  return { pendingRisk, pendingUnprotected };
}
function openStopsOutcome(account, stops, rateOrFn) {
  const rateFor = (coin) => typeof rateOrFn === "number" ? rateOrFn : rateOrFn(coin);
  let atStops = 0;
  const unprotected = [];
  for (const p of account.positions) {
    const long = p.size > 0;
    const own = stops.filter((s) => s.coin === p.coin && s.size > 0 && (!s.side || s.side === (long ? "A" : "B"))).sort((a, b) => long ? b.triggerPx - a.triggerPx : a.triggerPx - b.triggerPx);
    let left2 = Math.abs(p.size);
    let outcome = 0;
    for (const stop of own) {
      if (left2 <= 1e-12) break;
      const take = Math.min(left2, stop.size);
      outcome += (long ? 1 : -1) * take * (stop.triggerPx - p.entryPx) - take * stop.triggerPx * rateFor(p.coin);
      left2 -= take;
    }
    if (left2 > Math.abs(p.size) * 1e-9) unprotected.push(p.coin);
    atStops += outcome;
  }
  return { atStops, unprotected };
}
function contextFrom(fills, account, now, open) {
  const perps = perpFills(fills).filter((f) => f.time <= now);
  const day2 = startOfUtcDay(now);
  const week = startOfUtcWeek(now);
  const net = (f) => Number(f.closedPnl) - Number(f.fee);
  const opensTrade = (f) => {
    const before = Number(f.startPosition);
    const after = before + (f.side === "B" ? Number(f.sz) : -Number(f.sz));
    return Math.abs(before) < 1e-9 || Math.abs(after) > 1e-9 && Math.sign(after) !== Math.sign(before);
  };
  const losses = tripsFrom(perps).filter((t) => t.net < 0);
  return {
    now,
    accountValue: account ? account.accountValue : null,
    realizedToday: perps.filter((f) => f.time >= day2).reduce((a, f) => a + net(f), 0),
    realizedWeek: perps.filter((f) => f.time >= week).reduce((a, f) => a + net(f), 0),
    unrealized: account ? account.positions.reduce((a, p) => a + p.unrealizedPnl, 0) : 0,
    openNotional: account ? account.positions.reduce((a, p) => a + Math.abs(p.value), 0) : 0,
    tradesOpenedToday: perps.filter((f) => f.time >= day2 && opensTrade(f)).length,
    lastLossClosedAt: losses.length ? Math.max(...losses.map((t) => t.t1)) : null,
    ...account && open ? { stopsKnown: true, ...openStopsOutcome(account, open.stops, open.rate) } : { stopsKnown: !account?.positions.length, atStops: 0, unprotected: [] },
    ...open?.entries ? pendingOutcome(open.entries, open.rate) : { pendingRisk: 0, pendingUnprotected: [] }
  };
}
function worstCase(realized, ctx) {
  return Math.max(downBy(realized, ctx.unrealized), -(realized + ctx.atStops) + ctx.pendingRisk, -ctx.atStops + ctx.pendingRisk, 0);
}
function downBy(realized, unrealized) {
  return Math.max(0, -(realized + Math.min(0, unrealized)));
}
function evaluate2(order, rules, ctx) {
  if (order.reduceOnly) return { allowed: true, refusals: [], notes: [], maxRisk: null };
  const refusals = [];
  const notes = [];
  const nextDay = startOfUtcDay(ctx.now) + DAY;
  const nextWeek = startOfUtcWeek(ctx.now) + 7 * DAY;
  let maxRisk = null;
  const capRisk = (value) => {
    maxRisk = maxRisk == null ? value : Math.min(maxRisk, value);
  };
  if (rules.lockedUntil != null && rules.lockedUntil > ctx.now) {
    refusals.push({
      rule: "lockedUntil",
      message: `You locked yourself out until ${utcTime(rules.lockedUntil)} (${duration((rules.lockedUntil - ctx.now) / MINUTE)} left). You can still close positions.`
    });
  }
  if (rules.noAddingToLosers && order.adding && order.adding.unrealizedPnl < 0) {
    refusals.push({
      rule: "noAddingToLosers",
      message: `Your rules do not let you add to a losing position, and your ${order.adding.coin} ${order.adding.long ? "long" : "short"} is down ${usd(-order.adding.unrealizedPnl, { cents: true })}. Close it, or wait until it is not losing.`
    });
  }
  if (rules.stopRequired && !order.hasStop) {
    refusals.push({ rule: "stopRequired", message: "Your rules need a stop on every order. Add a stop price." });
  }
  const positionsOpen = ctx.openNotional > 0 || ctx.unprotected.length > 0 || ctx.pendingRisk > 0;
  const anyLossLimit = rules.dailyLossLimit != null || rules.weeklyLossLimit != null;
  if (anyLossLimit && ctx.unprotected.length) {
    refusals.push({
      rule: rules.dailyLossLimit != null ? "dailyLossLimit" : "weeklyLossLimit",
      message: `Your ${listOf(ctx.unprotected)} ${ctx.unprotected.length === 1 ? "position has" : "positions have"} no stop, so Cabbge cannot tell how much more you could lose. Add a stop or close it, then try again.`
    });
  } else if (anyLossLimit && ctx.pendingUnprotected.length) {
    refusals.push({
      rule: rules.dailyLossLimit != null ? "dailyLossLimit" : "weeklyLossLimit",
      message: `Your waiting ${listOf(ctx.pendingUnprotected)} ${ctx.pendingUnprotected.length === 1 ? "order has" : "orders have"} no stop, so if it fills Cabbge cannot tell how much you could lose. Add a stop to it or cancel it, then try again.`
    });
  } else if (anyLossLimit && !ctx.stopsKnown) {
    notes.push("Cabbge could not read the stops on your open positions, so only their current result counts against your loss limits.");
  }
  const lossLimit = (rule, realized, period, reopens) => {
    const limit = rules[rule];
    if (limit == null) return;
    const down = downBy(realized, ctx.unrealized);
    const reopensIn = duration((reopens - ctx.now) / MINUTE);
    if (down >= limit) {
      refusals.push({
        rule,
        message: `You are down ${usd(down)} ${period} and your limit is ${usd(limit)}. New trades open again in ${reopensIn}. You can still close positions.`
      });
      capRisk(0);
      return;
    }
    const endOfPeriod = -(realized + ctx.atStops) + ctx.pendingRisk;
    const carried = -ctx.atStops + ctx.pendingRisk;
    const worst = Math.max(down, endOfPeriod, carried);
    const room = Math.max(0, limit - worst);
    capRisk(room);
    if (worst >= limit - 5e-3) {
      refusals.push({
        rule,
        message: `If every stop on your open positions is hit you would be down ${usd(worst)} ${period}, already at or past your ${usd(limit)} limit. Close a position or move a stop closer to open a new trade.`
      });
      return;
    }
    if (order.lossAtStop == null) {
      notes.push(`This order has no stop, so its possible loss cannot be checked against your ${period === "today" ? "daily" : "weekly"} limit.`);
    } else if (order.lossAtStop > room + 5e-3) {
      const name = period === "today" ? "daily" : "weekly";
      let message;
      if (positionsOpen && carried >= endOfPeriod && carried > down + 5e-3) {
        message = `Your open positions and this trade could lose ${usd(carried + order.lossAtStop)} together if every stop is hit. Positions can stay open past ${period === "today" ? "00:00 UTC" : "the end of the week"}, so that has to fit inside your ${usd(limit)} ${name} limit. The most this trade can risk is ${mostText(room)}.`;
      } else if (positionsOpen && worst > down + 5e-3) {
        message = `If this stop and the stops on your open positions are all hit, you would be down ${usd(worst + order.lossAtStop)} ${period}. Your limit is ${usd(limit)}, so the most this trade can risk is ${mostText(room)}.`;
      } else {
        message = `If this stop is hit you would be down ${usd(worst + order.lossAtStop)} ${period}. Your limit is ${usd(limit)}, so the most this trade can risk is ${mostText(room)}.`;
      }
      refusals.push({ rule, message });
    }
  };
  lossLimit("dailyLossLimit", ctx.realizedToday, "today", nextDay);
  lossLimit("weeklyLossLimit", ctx.realizedWeek, "this week", nextWeek);
  if (rules.maxLossPerTrade != null) {
    capRisk(rules.maxLossPerTrade);
    if (order.lossAtStop != null && order.lossAtStop > rules.maxLossPerTrade + 5e-3) {
      refusals.push({
        rule: "maxLossPerTrade",
        message: `This trade loses ${usd(order.lossAtStop)} if the stop is hit. Your limit for one trade is ${usd(rules.maxLossPerTrade)}.`
      });
    }
  }
  if (rules.maxLeverage != null) {
    if (ctx.accountValue && ctx.accountValue > 0) {
      const leverage = (ctx.openNotional + order.notional) / ctx.accountValue;
      if (leverage > rules.maxLeverage + 1e-9) {
        refusals.push({
          rule: "maxLeverage",
          message: `This would put the account at ${leverage.toFixed(1)}x leverage. Your limit is ${rules.maxLeverage}x.`
        });
      }
    } else if (ctx.accountValue == null) {
      notes.push("The account's value is not known, so the leverage limit cannot be checked.");
    }
  }
  if (rules.maxTradesPerDay != null && ctx.tradesOpenedToday >= rules.maxTradesPerDay) {
    refusals.push({
      rule: "maxTradesPerDay",
      message: `You have opened ${ctx.tradesOpenedToday} trades today and your limit is ${rules.maxTradesPerDay}. New trades open again in ${duration((nextDay - ctx.now) / MINUTE)}.`
    });
  }
  if (rules.pauseAfterLossMinutes != null && ctx.lastLossClosedAt != null) {
    const until = ctx.lastLossClosedAt + rules.pauseAfterLossMinutes * MINUTE;
    if (until > ctx.now) {
      refusals.push({
        rule: "pauseAfterLossMinutes",
        message: `Your last trade closed at a loss ${duration((ctx.now - ctx.lastLossClosedAt) / MINUTE)} ago. Your rule is a ${rules.pauseAfterLossMinutes}-minute pause, so new trades open in ${duration((until - ctx.now) / MINUTE)}.`
      });
    }
  }
  return { allowed: refusals.length === 0, refusals, notes, maxRisk };
}
function checkStopChange(args) {
  const { rules, ctx, account, stops, coin, from, to, rate: rate2 } = args;
  const position = account.positions.find((p) => p.coin === coin);
  if (!position) return { allowed: true, refusals: [], tighter: false };
  const long = position.size > 0;
  const tighter = to != null && (long ? to > from : to < from);
  if (tighter) return { allowed: true, refusals: [], tighter };
  const limits = ["dailyLossLimit", "weeklyLossLimit"].filter((key) => rules[key] != null);
  if (!limits.length) return { allowed: true, refusals: [], tighter };
  if (to == null) {
    return {
      allowed: false,
      tighter,
      refusals: [
        {
          rule: limits[0],
          message: `This stop protects your ${coin} position, and your ${limits[0] === "dailyLossLimit" ? "daily" : "weekly"} loss limit cannot hold without it. Move it instead, or close the position.`
        }
      ]
    };
  }
  const moved = stops.map((s) => s.coin === coin && s.triggerPx === from ? { ...s, triggerPx: to } : s);
  const after = { ...ctx, ...openStopsOutcome(account, moved, rate2) };
  const refusals = [];
  for (const key of limits) {
    const limit = rules[key];
    const realized = key === "dailyLossLimit" ? ctx.realizedToday : ctx.realizedWeek;
    const worst = worstCase(realized, after);
    if (worst > limit + 5e-3) {
      refusals.push({
        rule: key,
        message: `With the stop at ${to}, every stop hit would put you down ${usd(worst)} ${key === "dailyLossLimit" ? "today" : "this week"}, past your ${usd(limit)} limit. Keep the stop closer, or close part of the position.`
      });
    }
  }
  return { allowed: refusals.length === 0, refusals, tighter };
}
var mostText, NO_RULES, BIGGER_IS_TIGHTER;
var init_rules = __esm({
  "src/lib/rules.ts"() {
    "use strict";
    init_format();
    init_report();
    init_time();
    mostText = (room) => {
      const down = Math.floor(room * 100 + 1e-6) / 100;
      return usd(down, { cents: !Number.isInteger(down) });
    };
    NO_RULES = {
      dailyLossLimit: null,
      weeklyLossLimit: null,
      stopRequired: true,
      maxLossPerTrade: null,
      maxLeverage: null,
      maxTradesPerDay: null,
      pauseAfterLossMinutes: null,
      lockedUntil: null,
      noAddingToLosers: false
    };
    BIGGER_IS_TIGHTER = ["pauseAfterLossMinutes", "lockedUntil"];
  }
});

// src/lib/actions.ts
function closeAction(args) {
  return {
    type: "order",
    orders: [{ a: args.assetIndex, b: args.isBuy, p: args.price, s: args.size, r: true, t: { limit: { tif: "Ioc" } } }],
    grouping: "na"
  };
}
function cancelAction(assetIndex, oid) {
  return { type: "cancel", cancels: [{ a: assetIndex, o: oid }] };
}
function wholePositionStopAction(args) {
  return {
    type: "order",
    orders: [{ a: args.assetIndex, b: args.closingIsBuy, p: args.limitPx, s: args.size, r: true, t: { trigger: { isMarket: true, triggerPx: args.triggerPx, tpsl: "sl" } } }],
    grouping: "positionTpsl"
  };
}
var init_actions = __esm({
  "src/lib/actions.ts"() {
    "use strict";
  }
});

// src/lib/guardian.ts
function worstLoss(args) {
  const taker = marketFeeRates(args.rates, args.market).taker + args.builderFee / 1e5;
  return args.size * Math.abs(args.entryPx - args.stopPx) + args.size * args.entryPx * taker + args.size * args.stopPx * (taker + stopSlippageFor(args.market.name));
}
function judgeOrder(action, g) {
  const orders = action.orders ?? [];
  if (!orders.length) return { decision: "refuse", reason: "An order with nothing in it." };
  for (const o of orders) {
    if (!g.markets.some((m) => m.asset === o.a)) return { decision: "refuse", reason: `Market number ${o.a} is not one Cabbge knows, so its risk cannot be checked.` };
  }
  if (orders.every((o) => o.r)) return { decision: "sign", reason: "Closing or protecting a position is always allowed." };
  const [entry, ...rest] = orders;
  const market = g.markets.find((m) => m.asset === entry.a);
  const stop = rest.find((o) => o.a === entry.a && o.r && o.b !== entry.b && trigger(o)?.tpsl === "sl");
  if (entry.r || rest.some((o) => !o.r) || action.grouping !== "normalTpsl" || !stop) {
    return { decision: "refuse", reason: `A new ${market.name} position has to be sent with its stop, in one request. Nothing else opens a position on a locked account.` };
  }
  const held = g.account.positions.find((p) => p.coin === market.name);
  if (held && held.size > 0 !== entry.b) {
    return { decision: "refuse", reason: `The account holds a ${held.size > 0 ? "long" : "short"} of ${market.name}: this order would close it rather than open a new position. A close is signed on its own, as a reduce-only order.` };
  }
  const waitingOther = g.openOrders.find((x) => x.coin === market.name && x.kind === "entry" && !x.reduceOnly && x.side === "B" !== entry.b);
  if (waitingOther) {
    return { decision: "refuse", reason: `An entry to ${waitingOther.side === "B" ? "buy" : "sell"} ${market.name} is waiting in the book: this order would net against it when it fills, and leave stops on the wrong side.` };
  }
  const size2 = Number(entry.s);
  const entryPx = Number(entry.p);
  const stopPx = Number(trigger(stop).triggerPx);
  if (!(size2 > 0 && entryPx > 0 && stopPx > 0) || Number(stop.s) + 1e-12 < size2) {
    return { decision: "refuse", reason: `The ${market.name} stop has to cover the whole entry.` };
  }
  if (entry.b ? stopPx >= entryPx : stopPx <= entryPx) return { decision: "refuse", reason: `The ${market.name} stop is on the wrong side of the entry.` };
  const lossAtStop = worstLoss({ size: size2, entryPx, stopPx, market, rates: g.rates, builderFee: action.builder?.f ?? 0 });
  const adding = held ? { coin: held.coin, long: held.size > 0, unrealizedPnl: held.unrealizedPnl } : void 0;
  const verdict = evaluate2({ reduceOnly: false, hasStop: true, lossAtStop, notional: size2 * entryPx, adding }, g.rules, g.ctx);
  return verdict.allowed ? { decision: "sign", reason: `Within the rules: loses at most $${lossAtStop.toFixed(2)} at the stop.` } : { decision: "refuse", reason: verdict.refusals.map((r) => r.message).join(" ") };
}
function judgeCancel(action, g) {
  for (const c of action.cancels ?? []) {
    const order = g.openOrders.find((o) => o.oid === c.o);
    if (!order || order.kind !== "stop" || !order.reduceOnly || order.triggerPx == null) continue;
    const check2 = checkStopChange({ rules: g.rules, ctx: g.ctx, account: g.account, stops: g.stops, coin: order.coin, from: order.triggerPx, to: null, rate: (coin) => marketFeeRates(g.rates, g.markets.find((m) => m.name === coin)).taker + stopSlippageFor(coin) });
    if (!check2.allowed) return { decision: "refuse", reason: check2.refusals.map((r) => r.message).join(" ") };
  }
  return { decision: "sign", reason: "Cancelling these orders adds no risk the rules forbid." };
}
function judge(action, g) {
  const type = String(action.type);
  if (type === "order") return judgeOrder(action, g);
  if (type === "cancel") return judgeCancel(action, g);
  if (type === "updateLeverage") return { decision: "sign", reason: "Leverage changes how much margin is set aside, not how much a trade can lose at its stop." };
  if (type === "approveAgent" && g.guardianAgent && String(action.agentAddress).toLowerCase() === g.guardianAgent.toLowerCase()) {
    return { decision: "sign", reason: "This is the lock's own trading key." };
  }
  if (DELAYED_ACTIONS.has(type)) {
    const until = loosenAt(g.now);
    return { decision: "wait", until, reason: "Moving money out, adding a key, or changing the lock waits like loosening a rule: it can be signed from 00:00 UTC at least 12 hours from now." };
  }
  return { decision: "refuse", reason: `The lock does not sign "${type}" actions.` };
}
var DELAYED_ACTIONS, trigger;
var init_guardian = __esm({
  "src/lib/guardian.ts"() {
    "use strict";
    init_hl();
    init_rules();
    init_sizing();
    DELAYED_ACTIONS = /* @__PURE__ */ new Set([
      "withdraw3",
      "usdSend",
      "spotSend",
      "sendAsset",
      "usdClassTransfer",
      "vaultTransfer",
      "subAccountTransfer",
      "subAccountSpotTransfer",
      "convertToMultiSigUser",
      "approveAgent",
      "approveBuilderFee",
      "userSetAbstraction",
      "userDexAbstraction",
      "tokenDelegate",
      "cDeposit",
      "cWithdraw"
    ]);
    trigger = (o) => "trigger" in o.t ? o.t.trigger : void 0;
  }
});

// src/bot/bot.ts
var infoOf, MAX_LOG, BotRunner;
var init_bot = __esm({
  "src/bot/bot.ts"() {
    "use strict";
    init_actions();
    init_format();
    init_guardian();
    init_hl();
    init_rules();
    init_sizing();
    init_time();
    infoOf = (m) => ({ asset: m.asset, name: m.name, dex: m.dex, venue: m.venue, szDecimals: m.szDecimals, maxLeverage: m.maxLeverage, isolatedOnly: m.isolatedOnly, feeScale: m.feeScale, growthMode: m.growthMode });
    MAX_LOG = 5e3;
    BotRunner = class _BotRunner {
      halted = null;
      log = [];
      /** Every action the bot sent, with the time: what the tests check the promises against. */
      sent = [];
      peak;
      o;
      sentTimes = [];
      /** Patient entries waiting in the book, by market: the instruction they came from and when it was sent. */
      resting = /* @__PURE__ */ new Map();
      /** Markets whose patient entry ran out of time: the next entry there is taken at the market. */
      hurry = /* @__PURE__ */ new Set();
      fillStart = 0;
      nextSeq = 1;
      constructor(o) {
        this.o = o;
        this.peak = o.exchange.account().accountValue;
      }
      /** The trader's own rules, made no looser than the bot's limits. */
      get rules() {
        const { rules, limits } = this.o;
        const min = (a, b) => a == null ? b : Math.min(a, b);
        return { ...rules, stopRequired: true, dailyLossLimit: min(rules.dailyLossLimit, limits.dailyLossStop), maxLossPerTrade: min(rules.maxLossPerTrade, limits.maxRiskPerTrade) };
      }
      /** What the bot itself remembers between passes, as plain JSON. */
      snapshot() {
        return { version: 1, halted: this.halted, log: this.log.slice(-2e3), peak: this.peak, sentTimes: this.sentTimes.slice(), fillStart: this.fillStart, nextSeq: this.nextSeq };
      }
      static restore(state, o) {
        if (state.version !== 1) throw new Error(`unknown bot state version ${state.version}`);
        const b = new _BotRunner(o);
        b.halted = state.halted;
        b.log = state.log.slice();
        b.peak = state.peak;
        b.sentTimes = state.sentTimes.slice();
        b.fillStart = state.fillStart;
        b.nextSeq = state.nextSeq ?? (state.log.at(-1)?.seq ?? 0) + 1;
        return b;
      }
      resume(now) {
        if (!this.halted) return;
        this.note(now, { intent: "resume", outcome: "done", reason: "Restarted by the trader." });
        this.halted = null;
        this.peak = this.o.exchange.account().accountValue;
      }
      /** Stopped from outside (the trader, or an assistant the trader allowed to): everything is closed, and it waits to be started again. */
      stopByHand(now, who) {
        if (this.halted) return false;
        this.halted = { at: now, reason: `Stopped by ${who}.`, why: "manual" };
        this.note(now, { intent: "halt", outcome: "done", reason: `Stopped by ${who}. Every waiting entry is cancelled and every position closed. Nothing new opens until the bot is started again.` });
        return true;
      }
      /** One pass for a strategy that answers at once: check the limits, ask it, carry out what passes. */
      tick(now, history) {
        const view = this.prepare(now, history);
        if (!view) return;
        let intents;
        try {
          intents = this.o.strategy.decide(view);
        } catch (e) {
          this.note(now, { intent: "halt", outcome: "done", reason: `The strategy failed: ${String(e).slice(0, 160)}. Nothing was sent.` });
          return;
        }
        if (intents instanceof Promise) {
          intents.catch(() => {
          });
          this.note(now, { intent: "halt", outcome: "done", reason: "The strategy answers later; run it with tickAsync. Nothing was sent." });
          return;
        }
        this.act(now, intents);
      }
      /**
       * One pass for a model that answers over the network. The limits are checked, and a stopped bot
       * flattened, before the model is asked, so nothing protective waits on it. A late, failed or
       * malformed answer sends nothing. What the model asked for is checked against the account as it
       * is when the answer arrives, not as it was when the question went out.
       */
      async tickAsync(now, history, opts) {
        const view = this.prepare(now, history);
        if (!view) return;
        let timer;
        const late = new Promise((done) => timer = setTimeout(() => done("late"), opts.deadlineMs));
        let answer;
        try {
          answer = await Promise.race([Promise.resolve().then(() => this.o.strategy.decide(view)), late]);
        } catch (e) {
          clearTimeout(timer);
          this.note(now, { intent: "halt", outcome: "done", reason: `The model failed: ${String(e).slice(0, 160)}. Nothing was sent.` });
          return;
        }
        clearTimeout(timer);
        if (answer === "late") {
          this.note(now, { intent: "halt", outcome: "done", reason: `The model did not answer within ${opts.deadlineMs} ms. Nothing was sent.` });
          return;
        }
        const at2 = opts.clock ? opts.clock() : now;
        if (!this.prepare(at2, history)) return;
        this.act(at2, answer);
      }
      /** Checks the limits and builds what the strategy may see; null when it should not be asked. */
      prepare(now, history) {
        const ex = this.o.exchange;
        const account = ex.account();
        this.peak = Math.max(this.peak, account.accountValue);
        const ctx = this.context(now, account);
        if (this.halted?.why === "day" && this.o.limits.restart === "nextDay" && startOfUtcDay(now) > startOfUtcDay(this.halted.at) && this.flat(account)) {
          this.note(now, { intent: "resume", outcome: "done", reason: "A new day: the daily stop resets." });
          this.halted = null;
          this.peak = account.accountValue;
        }
        if (!this.halted) {
          const down = -(ctx.realizedToday + ctx.unrealized);
          const fromPeak = this.peak - account.accountValue;
          if (down >= this.o.limits.dailyLossStop - 5e-3) this.halt(now, "day", `The day is down ${usd(down)}, at the bot's daily stop of ${usd(this.o.limits.dailyLossStop)}.`);
          else if (this.o.limits.drawdownStop != null && fromPeak >= this.o.limits.drawdownStop - 5e-3)
            this.halt(now, "drawdown", `The account is ${usd(fromPeak)} below its high of ${usd(this.peak)}, at the bot's drawdown stop of ${usd(this.o.limits.drawdownStop)}.`);
        }
        if (this.halted) {
          this.flatten(now, account);
          return null;
        }
        return {
          now,
          account: structuredClone(account),
          orders: structuredClone(ex.openOrders()),
          markets: this.o.markets.filter((m) => ex.price(m.name) != null).map((m) => ({ market: infoOf(m), price: ex.price(m.name), bars: (history.get(m.name) ?? []).map((b) => ({ ...b })), funding: ex.funding?.(m.name) ?? null }))
        };
      }
      /** Carries out what the strategy asked for, each against the account as it stands now. */
      act(now, intents) {
        if (!Array.isArray(intents)) {
          this.note(now, { intent: "halt", outcome: "done", reason: "The strategy's answer was not a list of instructions. Nothing was sent." });
          return;
        }
        const account = this.o.exchange.account();
        const ctx = this.context(now, account);
        const inFlight = { risk: 0, notional: 0, coins: /* @__PURE__ */ new Set() };
        const again = this.chase(now, account);
        for (const intent of again) this.carryOut(now, intent, account, ctx, inFlight);
        const chased = new Set(again.map((i) => i.coin));
        for (const intent of intents.slice(0, 50)) {
          if (intent?.kind === "open" && chased.has(intent.coin)) continue;
          this.carryOut(now, intent, account, ctx, inFlight);
        }
      }
      context(now, account) {
        const ex = this.o.exchange;
        const from = Math.min(startOfUtcWeek(now), now - 2 * DAY);
        while (this.fillStart < ex.fills.length && ex.fills[this.fillStart].time < from) this.fillStart++;
        if (this.fillStart > ex.fills.length) this.fillStart = 0;
        return contextFrom(this.fillStart ? ex.fills.slice(this.fillStart) : ex.fills, account, now, { stops: ex.stops(), rate: (coin) => this.exitRate(coin), entries: entriesFrom(ex.openOrders()) });
      }
      exitRate(coin) {
        const m = this.o.markets.find((x) => x.name === coin);
        return marketFeeRates(this.o.rates, m).taker + (this.o.perTrade ? CABBGE_RATE : 0) + stopSlippageFor(coin);
      }
      flat(account) {
        return account.positions.length === 0 && !this.o.exchange.openOrders().some((x) => x.kind === "entry");
      }
      halt(now, why, reason2) {
        this.halted = { at: now, reason: reason2, why };
        this.note(now, { intent: "halt", outcome: "done", reason: `${reason2} Every waiting entry is cancelled and every position closed. Nothing new opens until ${why === "day" && this.o.limits.restart === "nextDay" ? "00:00 UTC" : "you restart the bot"}.` });
      }
      /** Cancels waiting entries and closes positions; called every pass until nothing is left. */
      flatten(now, account) {
        const ex = this.o.exchange;
        for (const order of ex.openOrders().filter((x) => x.kind === "entry")) {
          const m = this.market(order.coin);
          if (m) this.send(now, cancelAction(m.asset, order.oid), { intent: "flatten", coin: order.coin, reason: "Cancelled a waiting entry." }, false);
        }
        for (const p of account.positions) {
          const m = this.market(p.coin);
          if (m) this.send(now, this.closeOrder(m, p.size), { intent: "flatten", coin: p.coin, reason: `Closing the ${p.size > 0 ? "long" : "short"}.` }, false);
        }
      }
      closeOrder(m, size2) {
        const mark = this.o.exchange.price(m.name);
        const buy = size2 < 0;
        const limit = buy ? roundPriceToward(mark * 1.01, m.szDecimals, "down") : roundPriceToward(mark * 0.99, m.szDecimals, "up");
        return closeAction({ assetIndex: m.asset, isBuy: buy, price: wireNumber(limit, priceDecimals(limit, m.szDecimals)), size: wireNumber(Math.abs(size2), m.szDecimals) });
      }
      market(coin) {
        return this.o.markets.find((m) => m.name === coin);
      }
      carryOut(now, intent, account, ctx, inFlight) {
        const ex = this.o.exchange;
        const refuse = (reason2) => this.note(now, { intent: intent?.kind ?? "open", coin: intent?.coin, outcome: "refused", reason: reason2 });
        if (!intent || typeof intent !== "object") return;
        const m = this.market(String(intent.coin));
        if (!m) return refuse(`There is no market called ${String(intent.coin)}.`);
        const held = account.positions.find((p) => p.coin === m.name) ?? null;
        if (intent.kind === "close") {
          if (!held) return refuse(`There is no ${m.name} position to close.`);
          return this.send(now, this.closeOrder(m, held.size), { intent: "close", coin: m.name, reason: intent.why ?? "Closed by the strategy." }, false);
        }
        if (!this.withinRate(now)) return refuse(`More than ${this.o.limits.maxOrdersPerMinute} orders in a minute is past the bot's limit.`);
        if (intent.kind === "cancel") {
          const order = ex.openOrders().find((x) => x.oid === intent.oid && x.coin === m.name);
          if (!order) return refuse(`No open ${m.name} order ${intent.oid}.`);
          if (order.kind === "stop" && held && !this.o.limits.freeHand) return refuse(`The stop on the ${m.name} position stays. The bot can move a stop closer, never take it off.`);
          return this.send(now, cancelAction(m.asset, order.oid), { intent: "cancel", coin: m.name, reason: intent.why ?? `Cancelled ${order.kind} ${order.oid}.` }, true);
        }
        if (intent.kind === "moveStop") {
          if (!held) return refuse(`There is no ${m.name} position whose stop could move.`);
          if (inFlight.coins.has(m.name)) return refuse(`The ${m.name} stop was already changed, or an order sent, in this pass.`);
          const long2 = held.size > 0;
          const price = ex.price(m.name);
          const to = roundPrice(Number(intent.to), m.szDecimals);
          const stops = ex.openOrders().filter((x) => x.coin === m.name && x.kind === "stop" && x.triggerPx != null);
          if (!Number.isFinite(to) || to <= 0) return refuse("That stop price is not a price.");
          if (long2 ? to >= price * 0.999 : to <= price * 1.001) return refuse(`A stop at ${to} is at or past the price (${price}); it would close the position at once. Close it instead.`);
          if (!this.o.limits.freeHand && stops.some((s) => long2 ? to <= s.triggerPx : to >= s.triggerPx)) return refuse(`The bot can only move the ${m.name} stop closer to the price, not further away.`);
          const wire = (v) => wireNumber(v, priceDecimals(v, m.szDecimals));
          const placed = this.send(now, wholePositionStopAction({ assetIndex: m.asset, closingIsBuy: !long2, triggerPx: wire(to), limitPx: wire(roundPrice(to * (long2 ? 0.9 : 1.1), m.szDecimals)), size: wireNumber(Math.abs(held.size), m.szDecimals) }), { intent: "moveStop", coin: m.name, reason: intent.why ?? `Stop moved to ${to}.` }, true);
          if (placed) {
            inFlight.coins.add(m.name);
            for (const s of stops) this.send(now, cancelAction(m.asset, s.oid), { intent: "moveStop", coin: m.name, reason: `The old stop at ${s.triggerPx} is replaced.` }, false);
          }
          return;
        }
        if (intent.kind === "order") return this.plainOrder(now, intent, m, held, account, ctx, inFlight);
        if (intent.kind !== "open") return refuse("Unknown instruction.");
        const allowed = this.o.limits.markets;
        if (allowed && !allowed.includes(m.name)) return refuse(`${m.name} is not one of the bot's markets (${allowed.join(", ")}).`);
        const long = intent.side === "long";
        if (intent.side !== "long" && intent.side !== "short") return refuse("Choose long or short.");
        if (held && held.size > 0 !== long) return refuse(`The account holds a ${held.size > 0 ? "long" : "short"} of ${m.name}; an order the other way would close it rather than open a ${intent.side}.`);
        if (inFlight.coins.has(m.name)) return refuse(`An order for ${m.name} already went out in this pass.`);
        const waitingOther = ex.openOrders().find((x) => x.coin === m.name && x.kind === "entry" && x.side === "B" !== long);
        if (waitingOther) return refuse(`An entry to ${waitingOther.side === "B" ? "buy" : "sell"} ${m.name} is waiting in the book; an order the other way would net against it when it fills. Cancel it first.`);
        const waitingCoins = new Set(ex.openOrders().filter((x) => x.kind === "entry").map((x) => x.coin));
        const used = /* @__PURE__ */ new Set([...account.positions.map((p) => p.coin), ...waitingCoins, ...inFlight.coins]);
        if (!used.has(m.name) && used.size >= this.o.limits.maxPositions) return refuse(`The bot is at its limit of ${this.o.limits.maxPositions} positions and waiting entries.`);
        const risk = Number(intent.risk);
        if (!Number.isFinite(risk) || risk <= 0) return refuse("The risk must be a number of dollars above zero.");
        const quote = ex.quote(m.name);
        if (!quote) return refuse(`No price for ${m.name}.`);
        const rates = marketFeeRates(this.o.rates, m);
        const patient = Boolean(this.o.limits.patient) && intent.limit == null && !this.hurry.has(m.name);
        this.hurry.delete(m.name);
        const limit = patient ? long ? quote.bid : quote.ask : intent.limit == null ? null : Number(intent.limit);
        const atMarket = limit == null;
        const best = long ? quote.ask : quote.bid;
        const input = {
          side: intent.side,
          entry: atMarket ? best : roundPrice(limit, m.szDecimals),
          entryIsMarket: atMarket,
          book: [{ px: roundPrice(best, m.szDecimals), sz: 1e12 }],
          stop: Number(intent.stop),
          target: intent.target == null ? null : Number(intent.target),
          risk,
          szDecimals: m.szDecimals,
          maxLeverage: m.maxLeverage,
          takerRate: rates.taker,
          makerRate: rates.maker,
          cabbgeRate: this.o.perTrade ? CABBGE_RATE : 0,
          fundingPerHour: 0,
          accountValue: account.accountValue,
          openNotional: ctx.openNotional + inFlight.notional,
          stopSlippage: this.o.limits.sizeForWorstFill === false ? stopSlippageFor(m.name) : worstStopFillFor(m.name),
          worstCaseEntry: this.o.locked,
          holding: held ? { coin: held.coin, size: held.size, unrealizedPnl: held.unrealizedPnl } : null
        };
        if (!atMarket && !(limit > 0)) return refuse("That limit price is not a price.");
        let sizing = sizeTrade(input);
        if (!sizing.ok) return refuse(sizing.problems.join(" "));
        const counted = { ...ctx, pendingRisk: ctx.pendingRisk + inFlight.risk, openNotional: ctx.openNotional + inFlight.notional };
        const adding = held ? { coin: held.coin, long: held.size > 0, unrealizedPnl: held.unrealizedPnl } : void 0;
        const check2 = () => evaluate2({ reduceOnly: false, hasStop: true, lossAtStop: sizing.lossAtStop, notional: sizing.notional, adding }, this.rules, counted);
        let verdict = check2();
        let cut = "";
        const RISK_RULES = /* @__PURE__ */ new Set(["dailyLossLimit", "weeklyLossLimit", "maxLossPerTrade"]);
        if (!verdict.allowed && verdict.maxRisk != null && verdict.maxRisk >= 1 && verdict.refusals.every((x) => RISK_RULES.has(x.rule))) {
          const most = Math.floor(verdict.maxRisk * 100 + 1e-6) / 100;
          input.risk = Math.min(risk, most);
          sizing = sizeTrade(input);
          if (!sizing.ok) return refuse(sizing.problems.join(" "));
          verdict = check2();
          cut = ` Risk cut from ${usd(risk, { cents: true })} to ${usd(input.risk, { cents: true })} to fit your limits.`;
        }
        if (!verdict.allowed) return refuse(verdict.refusals.map((r) => r.message).join(" "));
        const plan = planOrder({ coin: m.name, assetIndex: m.asset, input, sizing, builder: this.o.perTrade ? { address: "0x0000000000000000000000000000000000000001", fee: Math.round(CABBGE_RATE * 1e5) } : void 0 });
        const action = plan.action;
        if (patient) {
          action.orders[0].t = { limit: { tif: "Alo" } };
          if (action.builder && RESTED_RATE > 0) action.builder.f = feeTenths(Math.min(RESTED_RATE, CABBGE_RATE));
          else delete action.builder;
        }
        if (this.o.locked) {
          const g = { now, rules: this.rules, ctx: counted, account, stops: ex.stops(), openOrders: ex.openOrders(), markets: this.o.markets, rates: this.o.rates };
          const v = judge(action, g);
          if (v.decision !== "sign") return refuse(`The lock's second key would not sign it: ${v.reason}`);
        }
        const ok = this.send(now, action, { intent: "open", coin: m.name, reason: `${patient ? "Resting at the best price for one bar; taken at the market after that if it has not filled. " : ""}${intent.why ? `${intent.why}. ` : ""}${intent.side === "long" ? "Long" : "Short"} ${sizing.size} ${m.name}, stop ${sizing.stopPrice}, losing ${usd(sizing.lossAtStop, { cents: true })} if it is hit.${cut}` }, true);
        if (ok) {
          inFlight.risk += sizing.lossAtStop;
          inFlight.notional += sizing.notional;
          inFlight.coins.add(m.name);
          if (patient) this.resting.set(m.name, { intent, at: now });
        }
      }
      /** Patient entries a bar old: filled ones are forgotten; the rest are cancelled and handed back to be taken at the market. */
      chase(now, account) {
        const out = [];
        for (const [coin, r] of [...this.resting]) {
          if (now <= r.at) continue;
          this.resting.delete(coin);
          const m = this.o.markets.find((x) => x.name === coin);
          const waiting = this.o.exchange.openOrders().filter((x) => x.coin === coin && x.kind === "entry");
          const held = account.positions.some((p) => p.coin === coin);
          if (!m || !waiting.length) continue;
          for (const w of waiting) this.send(now, cancelAction(m.asset, w.oid), { intent: "cancel", coin, reason: held ? "The rest of the patient entry did not fill in its bar; what filled stays, with its stop." : "The patient entry did not fill in its bar. It is taken at the market instead." }, false);
          if (!held) {
            this.hurry.add(coin);
            out.push({ ...r.intent, limit: null, why: `${r.intent.why ? `${r.intent.why}. ` : ""}Taken after resting a bar` });
          }
        }
        return out;
      }
      /** A plain order from a strategy with a free hand: no stop, sized by the strategy itself. */
      plainOrder(now, intent, m, held, account, ctx, inFlight) {
        const ex = this.o.exchange;
        const refuse = (reason2) => this.note(now, { intent: "order", coin: m.name, outcome: "refused", reason: reason2 });
        if (this.o.locked && !intent.reduceOnly) return refuse('This account is locked: its second key signs a new trade only with a stop. Send it as an "open".');
        if (!this.o.limits.freeHand) return refuse(`Plain orders need "freeHand": true in the bot's limits. Without it, every trade is opened with a stop and sized by its risk (an "open").`);
        const allowed = this.o.limits.markets;
        if (allowed && !allowed.includes(m.name)) return refuse(`${m.name} is not one of the bot's markets (${allowed.join(", ")}).`);
        if (intent.side !== "buy" && intent.side !== "sell") return refuse('A plain order says "buy" or "sell".');
        const buy = intent.side === "buy";
        const quote = ex.quote(m.name);
        if (!quote) return refuse(`No price for ${m.name}.`);
        const best = buy ? quote.ask : quote.bid;
        const atMarket = intent.limit == null;
        const limit = atMarket ? null : roundPrice(Number(intent.limit), m.szDecimals);
        if (!atMarket && !(limit > 0)) return refuse("That limit price is not a price.");
        const px = limit ?? (buy ? roundPriceToward(best * 1.01, m.szDecimals, "down") : roundPriceToward(best * 0.99, m.szDecimals, "up"));
        const asked = intent.size != null ? Number(intent.size) : Number(intent.notional) / (limit ?? best);
        if (!Number.isFinite(asked) || asked <= 0) return refuse('A plain order needs a "size" in coins or a "notional" in dollars, above zero.');
        let size2 = Math.floor(asked * 10 ** m.szDecimals + 1e-9) / 10 ** m.szDecimals;
        const reduceOnly = Boolean(intent.reduceOnly);
        const signed2 = held?.size ?? 0;
        if (reduceOnly) {
          if (!held || signed2 > 0 === buy) return refuse(`There is no ${m.name} ${buy ? "short" : "long"} for a reduce-only ${intent.side} to shrink.`);
          size2 = Math.min(size2, Math.abs(signed2));
        }
        if (!(size2 > 0)) return refuse(`That is less than the smallest ${m.name} order.`);
        const after = signed2 + (buy ? size2 : -size2);
        const flipped = Math.abs(signed2) > 1e-12 && Math.abs(after) > 1e-12 && Math.sign(after) !== Math.sign(signed2);
        const growth = Math.max(0, Math.abs(after) - Math.abs(signed2));
        const opened = flipped ? Math.abs(after) : growth;
        if (!reduceOnly && size2 * px < 10) return refuse(`Hyperliquid's smallest order is $10; this is ${usd(size2 * px, { cents: true })}.`);
        if (opened > 0) {
          const waitingCoins = new Set(ex.openOrders().filter((x) => x.kind === "entry" && !x.reduceOnly).map((x) => x.coin));
          const used = /* @__PURE__ */ new Set([...account.positions.map((p) => p.coin), ...waitingCoins, ...inFlight.coins]);
          if (!used.has(m.name) && used.size >= this.o.limits.maxPositions) return refuse(`The bot is at its limit of ${this.o.limits.maxPositions} positions and waiting entries.`);
          const cap = this.o.limits.maxLeverage;
          const open = ctx.openNotional + inFlight.notional + growth * px;
          if (cap != null && account.accountValue > 0 && open / account.accountValue > cap + 1e-9) {
            return refuse(`That would put the account at ${(open / account.accountValue).toFixed(1)}x; the bot's limit is ${cap}x.`);
          }
          const counted = { ...ctx, pendingRisk: ctx.pendingRisk + inFlight.risk, openNotional: ctx.openNotional + inFlight.notional };
          const adding = held && !flipped ? { coin: held.coin, long: held.size > 0, unrealizedPnl: held.unrealizedPnl } : void 0;
          const own = this.o.rules;
          if (own.maxLossPerTrade != null) return refuse(`Your rules cap one trade's loss at ${usd(own.maxLossPerTrade)}. A plain order has no stop to hold that cap: send it as an "open" with a stop, or take the cap out of this bot's rules.`);
          for (const [limit2, realized, word2] of [[own.dailyLossLimit, ctx.realizedToday, "day"], [own.weeklyLossLimit, ctx.realizedWeek, "week"]]) {
            const down = Math.max(0, -(realized + Math.min(0, ctx.unrealized)));
            if (limit2 != null && down >= limit2) return refuse(`The ${word2} is down ${usd(down)}, at your limit of ${usd(limit2)}.`);
          }
          const verdict = evaluate2({ reduceOnly: false, hasStop: false, lossAtStop: null, notional: opened * px, adding }, { ...own, stopRequired: false, dailyLossLimit: null, weeklyLossLimit: null, maxLossPerTrade: null }, counted);
          if (!verdict.allowed) return refuse(verdict.refusals.map((r) => r.message).join(" "));
        }
        const wire = (v) => wireNumber(v, priceDecimals(v, m.szDecimals));
        const tif = atMarket ? "Ioc" : intent.postOnly ? "Alo" : "Gtc";
        const action = { type: "order", orders: [{ a: m.asset, b: buy, p: wire(px), s: wireNumber(size2, m.szDecimals), r: reduceOnly, t: { limit: { tif } } }], grouping: "na" };
        const rate2 = intent.postOnly && !atMarket ? Math.min(RESTED_RATE, CABBGE_RATE) : CABBGE_RATE;
        if (this.o.perTrade && rate2 > 0) action.builder = { b: "0x0000000000000000000000000000000000000001", f: feeTenths(rate2) };
        const how = atMarket ? "at the market" : `at ${px}${intent.postOnly ? ", resting only" : ""}`;
        const ok = this.send(now, action, { intent: "order", coin: m.name, reason: `${intent.why ? `${intent.why}. ` : ""}${buy ? "Buy" : "Sell"} ${size2} ${m.name} ${how}${reduceOnly ? ", reduce-only" : ""}. No stop: the strategy manages this one itself.` }, true);
        if (ok) inFlight.notional += growth * px;
      }
      withinRate(now) {
        this.sentTimes = this.sentTimes.filter((t) => now - t < 6e4);
        return this.sentTimes.length < this.o.limits.maxOrdersPerMinute;
      }
      send(now, action, d, counts) {
        const ex = this.o.exchange;
        this.sent.push({ time: now, action, account: ex.account(), orders: ex.openOrders(), halted: this.halted != null });
        if (this.sent.length > 5e4) this.sent.splice(0, 1e4);
        const result = ex.send(action, now);
        if (counts) this.sentTimes.push(now);
        this.note(now, { ...d, outcome: result.ok ? "sent" : "rejected", reason: result.ok ? d.reason : `${d.reason} The exchange refused it: ${result.reason}` });
        return result.ok;
      }
      note(now, d) {
        this.log.push({ seq: this.nextSeq++, time: now, ...d });
        if (this.log.length > MAX_LOG) this.log.splice(0, MAX_LOG / 5);
      }
    };
  }
});

// src/sim/engine.ts
var IMPACT, IMPACT_BARS, IMPACT_CAP, validPrice, validSize, Engine;
var init_engine = __esm({
  "src/sim/engine.ts"() {
    "use strict";
    IMPACT = 0.7;
    IMPACT_BARS = 30;
    IMPACT_CAP = 0.05;
    validPrice = (wire, szDecimals) => {
      if (!/^\d+(\.\d+)?$/.test(wire)) return false;
      const [whole, frac = ""] = wire.split(".");
      if (!frac) return true;
      return frac.length <= 6 - szDecimals && (whole + frac).replace(/^0+/, "").length <= 5;
    };
    validSize = (wire, szDecimals) => /^\d+(\.\d+)?$/.test(wire) && (wire.split(".")[1] ?? "").length <= szDecimals && Number(wire) > 0;
    Engine = class _Engine {
      fills = [];
      rejections = [];
      iocMissed = 0;
      // market entries whose limit the next price had already passed
      cash;
      positions = /* @__PURE__ */ new Map();
      triggers = [];
      resting = [];
      nextOid = 1;
      nextGroup = 1;
      bar = /* @__PURE__ */ new Map();
      opts;
      /** Prices waiting for the next bar: an order sent now fills at the next price seen, not this one. */
      pending = [];
      /** Stops that filled, with how far past their trigger and whether the price jumped over them. */
      stopFills = [];
      /** Dollars paid for size: how much worse fills were than the spread alone would have made them. */
      impactPaid = 0;
      /** σ and volume per bar for each market, averaged over the bars seen so far. */
      liq = /* @__PURE__ */ new Map();
      /** Each market's hourly funding rate now, where known: what a strategy is shown. */
      fundingNow = /* @__PURE__ */ new Map();
      constructor(opts) {
        this.opts = opts;
        this.cash = opts.cash;
      }
      market(asset) {
        return this.opts.markets.find((m) => m.asset === asset);
      }
      marketNamed(coin) {
        return this.opts.markets.find((m) => m.name === coin);
      }
      rates(m) {
        return this.opts.feeFor ? this.opts.feeFor(m) : { taker: this.opts.taker, maker: this.opts.maker };
      }
      /** Checks an action as Hyperliquid would on arrival; a valid one is filled from the next bar. */
      send(action, now) {
        const reject = (reason2) => {
          this.rejections.push(reason2);
          return { ok: false, reason: reason2 };
        };
        if (action.type === "cancel") {
          for (const c of action.cancels) {
            this.triggers = this.triggers.filter((t) => t.oid !== c.o);
            this.resting = this.resting.filter((r) => r.oid !== c.o);
          }
          return { ok: true };
        }
        if (action.type !== "order") return reject(`unknown action ${String(action.type)}`);
        const orders = action.orders;
        for (const o of orders) {
          const m = this.market(o.a);
          if (!m) return reject(`unknown asset ${o.a}`);
          if (!validPrice(o.p, m.szDecimals)) return reject(`${m.name}: price ${o.p} not allowed`);
          if (!validSize(o.s, m.szDecimals)) return reject(`${m.name}: size ${o.s} not allowed`);
          if (o.t.trigger && !validPrice(o.t.trigger.triggerPx, m.szDecimals)) return reject(`${m.name}: trigger ${o.t.trigger.triggerPx} not allowed`);
          if (!o.r && Number(o.p) * Number(o.s) < 10) return reject(`${m.name}: under $10`);
        }
        this.pending.push({ action, at: now });
        return { ok: true };
      }
      /** Moves the market on by one bar for each coin given, filling what was sent and what triggers. */
      step(bars, barMs) {
        for (const [coin, b] of bars) this.bar.set(coin, b);
        const pending = this.pending;
        this.pending = [];
        for (const p of pending) this.execute(p.action, bars, barMs);
        for (const [coin, b] of bars) this.processBar(coin, b, barMs);
        for (const [coin, b] of bars) this.learn(coin, b);
      }
      learn(coin, b) {
        if (!(b.v != null && b.v > 0 && b.h > 0 && b.l > 0)) return;
        const sigma = Math.log(b.h / b.l) / (2 * Math.sqrt(Math.LN2));
        const was = this.liq.get(coin);
        const a = was ? Math.max(2 / (IMPACT_BARS + 1), 1 / (was.n + 1)) : 1;
        this.liq.set(coin, was ? { sigma: was.sigma + a * (sigma - was.sigma), vol: was.vol + a * (b.v - was.vol), n: was.n + 1 } : { sigma, vol: b.v, n: 1 });
      }
      /** How much worse than the quoted price an order taking `size` from the book fills, as a share. */
      impactShare(coin, size2) {
        const k = this.opts.impact ?? 0;
        const l = this.liq.get(coin);
        if (!k || !l || l.n < 10 || !(l.vol > 0)) return 0;
        return Math.min(IMPACT_CAP, k * l.sigma * Math.sqrt(Math.abs(size2) / l.vol));
      }
      /** Whether the cost of size could be worked out for a market (its bars came with volume). */
      sizeCostKnown(coin) {
        return Boolean(this.opts.impact) && (this.liq.get(coin)?.n ?? 0) >= 10;
      }
      /** A taker's price after the cost of size, and that cost counted. */
      taking(coin, buy, size2, px) {
        const share2 = this.impactShare(coin, size2);
        if (!share2) return px;
        this.impactPaid += Math.abs(size2) * px * share2;
        return buy ? px * (1 + share2) : px * (1 - share2);
      }
      setFunding(coin, rate2) {
        if (rate2 == null || !Number.isFinite(rate2)) this.fundingNow.delete(coin);
        else this.fundingNow.set(coin, rate2);
      }
      /** The hourly funding rate now, where known: positive means longs pay shorts. */
      funding(coin) {
        return this.fundingNow.get(coin) ?? null;
      }
      execute(action, bars, barMs) {
        const orders = action.orders;
        const builderRate = (action.builder?.f ?? 0) / 1e5;
        const grouping = action.grouping;
        if (grouping === "positionTpsl") {
          for (const o of orders) {
            const m2 = this.market(o.a);
            if (!this.positions.get(m2.name)) continue;
            this.triggers.push({ oid: this.nextOid++, coin: m2.name, closeBuys: o.b, triggerPx: Number(o.t.trigger.triggerPx), kind: o.t.trigger.tpsl, size: Infinity, group: null });
          }
          return;
        }
        const [first, ...rest] = orders;
        const m = this.market(first.a);
        const b = bars.get(m.name);
        if (!b) {
          this.rejections.push(`${m.name}: no price to fill at`);
          return;
        }
        if (first.r && first.t.limit?.tif === "Ioc") {
          const pos = this.positions.get(m.name);
          if (!pos) return;
          const size3 = Math.min(Number(first.s), Math.abs(pos.size));
          const px = this.taking(m.name, first.b, size3, first.b ? b.o * (1 + this.opts.halfSpread(m)) : b.o * (1 - this.opts.halfSpread(m)));
          if (first.b ? px > Number(first.p) : px < Number(first.p)) return;
          this.fill(m.name, first.b, size3, px, b.t, true, builderRate);
          return;
        }
        const children = rest.filter((o) => o.t.trigger).map((o) => ({ coin: m.name, closeBuys: o.b, triggerPx: Number(o.t.trigger.triggerPx), kind: o.t.trigger.tpsl }));
        const size2 = Number(first.s);
        const limit = Number(first.p);
        if (first.t.limit?.tif === "Ioc") {
          const quoted2 = first.b ? b.o * (1 + this.opts.halfSpread(m)) : b.o * (1 - this.opts.halfSpread(m));
          const share2 = this.impactShare(m.name, size2);
          const px = first.b ? quoted2 * (1 + share2) : quoted2 * (1 - share2);
          if (first.b ? px > limit : px < limit) {
            this.iocMissed++;
            return;
          }
          this.impactPaid += size2 * quoted2 * share2;
          this.fill(m.name, first.b, size2, px, b.t, true, builderRate);
          this.addChildren(children, size2);
        } else {
          if (first.t.limit?.tif === "Alo") {
            const best = first.b ? b.o * (1 + this.opts.halfSpread(m)) : b.o * (1 - this.opts.halfSpread(m));
            if (first.b ? limit >= best : limit <= best) {
              this.rejections.push(`${m.name}: post only order would have immediately matched`);
              return;
            }
          }
          this.resting.push({ oid: this.nextOid++, coin: m.name, buy: first.b, px: limit, size: size2, children, builderRate, reduceOnly: Boolean(first.r) });
        }
      }
      addChildren(children, size2) {
        const group = this.nextGroup++;
        for (const c of children) this.triggers.push({ ...c, oid: this.nextOid++, size: size2, group });
      }
      processBar(coin, b, barMs) {
        const m = this.marketNamed(coin);
        for (const r of this.resting.filter((x) => x.coin === coin)) {
          if (r.reduceOnly) {
            const held = this.positions.get(coin);
            if (!held || held.size > 0 === r.buy) {
              this.resting = this.resting.filter((x) => x !== r);
              continue;
            }
            r.size = Math.min(r.size, Math.abs(held.size));
          }
          const touched = r.buy ? b.l <= r.px : b.h >= r.px;
          if (!touched) continue;
          const px = r.buy ? Math.min(r.px, b.o) : Math.max(r.px, b.o);
          const opensPast = r.buy ? b.o <= r.px : b.o >= r.px;
          this.resting = this.resting.filter((x) => x !== r);
          this.fill(coin, r.buy, r.size, px, b.t + (opensPast ? 0 : barMs / 2), opensPast, r.builderRate);
          this.addChildren(r.children, r.size);
        }
        const live = this.triggers.filter((t) => t.coin === coin).sort((a, c) => a.kind === c.kind ? 0 : a.kind === "sl" ? -1 : 1);
        for (const t of live) {
          if (!this.triggers.includes(t)) continue;
          const pos = this.positions.get(coin);
          if (!pos) {
            this.triggers = this.triggers.filter((x) => x.coin !== coin);
            break;
          }
          if (t.closeBuys !== pos.size < 0) {
            this.triggers = this.triggers.filter((x) => x !== t);
            continue;
          }
          const falling = t.kind === "sl" === !t.closeBuys;
          const hit = falling ? b.l <= t.triggerPx : b.h >= t.triggerPx;
          if (!hit) continue;
          const gapped = falling ? b.o <= t.triggerPx : b.o >= t.triggerPx;
          let px;
          if (t.kind === "sl") {
            const from = gapped ? b.o : t.triggerPx;
            const slip = this.opts.stopSlip(m, this.opts.random);
            px = this.taking(coin, t.closeBuys, Math.min(t.size, Math.abs(pos.size)), t.closeBuys ? from * (1 + slip) : from * (1 - slip));
            this.stopFills.push({ coin, past: t.closeBuys ? px / t.triggerPx - 1 : 1 - px / t.triggerPx, gapped, time: b.t });
          } else {
            px = gapped ? b.o : t.triggerPx;
          }
          const size2 = Math.min(t.size, Math.abs(pos.size));
          this.fill(coin, t.closeBuys, size2, px, b.t + barMs / 2, true, 0);
          this.triggers = this.triggers.filter((x) => x !== t && (t.group == null || x.group !== t.group));
        }
      }
      fill(coin, buy, size2, px, time2, taker, builderRate) {
        const m = this.marketNamed(coin);
        const rates = this.rates(m);
        const pos = this.positions.get(coin) ?? { size: 0, entry: 0 };
        const signed2 = buy ? size2 : -size2;
        const start = pos.size;
        let closedPnl = 0;
        const closing = start !== 0 && Math.sign(signed2) !== Math.sign(start);
        if (closing) {
          const closed = Math.min(Math.abs(signed2), Math.abs(start));
          closedPnl = closed * (px - pos.entry) * Math.sign(start);
        }
        const after = start + signed2;
        const fee = size2 * px * ((taker ? rates.taker : rates.maker) + builderRate);
        this.cash += closedPnl - fee;
        if (Math.abs(after) < 1e-12) this.positions.delete(coin);
        else if (!closing) this.positions.set(coin, { size: after, entry: (Math.abs(start) * pos.entry + size2 * px) / Math.abs(after) });
        else this.positions.set(coin, { size: after, entry: Math.sign(after) === Math.sign(start) ? pos.entry : px });
        const long = closing ? start > 0 : buy;
        this.fills.push({
          coin,
          px: String(px),
          sz: String(size2),
          side: buy ? "B" : "A",
          time: Math.round(time2),
          startPosition: String(start),
          dir: `${closing ? "Close" : "Open"} ${long ? "Long" : "Short"}`,
          closedPnl: String(closedPnl),
          fee: String(fee),
          // the total, as on Hyperliquid: the builder fee is inside it and also given on its own
          ...builderRate > 0 ? { builderFee: String(size2 * px * builderRate) } : {},
          feeToken: "USDC"
        });
        if (!this.positions.has(coin)) this.triggers = this.triggers.filter((t) => t.coin !== coin);
      }
      /** Money added to the account (practice top-ups). */
      deposit(amount) {
        this.cash += amount;
      }
      /** Realized result between two times, from the engine's own ledger. */
      realized(from, to) {
        return this.fills.filter((f) => f.time >= from && f.time < to).reduce((a, f) => a + Number(f.closedPnl) - Number(f.fee), 0);
      }
      account() {
        const positions = [...this.positions].map(([coin, p]) => {
          const mark = this.bar.get(coin)?.c ?? p.entry;
          return { coin, dex: coin.includes(":") ? coin.split(":")[0] : "", size: p.size, entryPx: p.entry, value: Math.abs(p.size) * mark, unrealizedPnl: p.size * (mark - p.entry), liquidationPx: null, leverage: 1, isolated: false };
        });
        const value = this.cash + positions.reduce((a, p) => a + p.unrealizedPnl, 0);
        return { mode: "separate", accountValue: value, marginUsed: 0, withdrawable: value, positions, venues: { "": value } };
      }
      openOrders() {
        const entries = this.resting.map((r) => ({
          coin: r.coin,
          oid: r.oid,
          side: r.buy ? "B" : "A",
          kind: "entry",
          orderType: "Limit",
          size: r.size,
          limitPx: r.px,
          triggerPx: null,
          reduceOnly: Boolean(r.reduceOnly),
          wholePosition: false,
          time: 0,
          stopPx: r.children.find((c) => c.kind === "sl")?.triggerPx ?? null
        }));
        return [...entries, ...this.triggers.map((t) => ({
          coin: t.coin,
          oid: t.oid,
          side: t.closeBuys ? "B" : "A",
          kind: t.kind === "sl" ? "stop" : "target",
          orderType: t.kind === "sl" ? "Stop Market" : "Take Profit Market",
          size: t.size,
          limitPx: t.triggerPx,
          triggerPx: t.triggerPx,
          reduceOnly: true,
          wholePosition: t.size === Infinity,
          time: 0,
          stopPx: null
        }))];
      }
      stops() {
        return this.triggers.filter((t) => t.kind === "sl").map((t) => ({ coin: t.coin, size: t.size, triggerPx: t.triggerPx, side: t.closeBuys ? "B" : "A" }));
      }
      price(coin) {
        return this.bar.get(coin)?.c ?? null;
      }
      /** The best bid and ask now: the last price, a half spread either side. */
      quote(coin) {
        const px = this.price(coin);
        if (px == null) return null;
        const half = this.opts.halfSpread(this.marketNamed(coin));
        return { bid: px * (1 - half), ask: px * (1 + half) };
      }
      hasPending() {
        return this.pending.length > 0;
      }
      /** Everything the exchange holds, as plain JSON, so a run can stop and pick up again. */
      snapshot() {
        const size2 = (n) => n === Infinity ? -1 : n;
        return {
          version: 1,
          cash: this.cash,
          positions: [...this.positions],
          triggers: this.triggers.map((t) => ({ ...t, size: size2(t.size) })),
          resting: this.resting.map((r) => ({ ...r, children: r.children.map((c) => ({ ...c })) })),
          nextOid: this.nextOid,
          nextGroup: this.nextGroup,
          bar: [...this.bar],
          pending: this.pending.map((p) => ({ ...p })),
          fills: this.fills.map((f) => ({ ...f })),
          iocMissed: this.iocMissed,
          stopFills: this.stopFills.slice(-5e3),
          impactPaid: this.impactPaid,
          liq: [...this.liq]
        };
      }
      static restore(state, opts) {
        if (state.version !== 1) throw new Error(`unknown exchange state version ${state.version}`);
        const e = new _Engine({ ...opts, cash: state.cash });
        e.positions = new Map(state.positions);
        e.triggers = state.triggers.map((t) => ({ ...t, size: t.size === -1 ? Infinity : t.size }));
        e.resting = state.resting.map((r) => ({ ...r, children: r.children.map((c) => ({ ...c })) }));
        e.nextOid = state.nextOid;
        e.nextGroup = state.nextGroup;
        e.bar = new Map(state.bar);
        e.pending = state.pending.map((p) => ({ ...p }));
        e.fills = state.fills.map((f) => ({ ...f }));
        e.iocMissed = state.iocMissed;
        e.stopFills = state.stopFills.slice();
        e.impactPaid = state.impactPaid ?? 0;
        e.liq = new Map(state.liq ?? []);
        return e;
      }
    };
  }
});

// src/sim/roundtrip.ts
function stopSlip(m, random) {
  const [p50, p90, max] = MAJORS2.has(m.name) ? [3e-4, 15e-4, 74e-4] : m.dex ? [4e-4, 28e-4, 0.0144] : [4e-4, 3e-3, 0.022];
  const u = random();
  if (u < 0.5) return u / 0.5 * p50;
  if (u < 0.9) return p50 + (u - 0.5) / 0.4 * (p90 - p50);
  return p90 + ((u - 0.9) / 0.1) ** 3 * (max - p90);
}
var MAJORS2, halfSpread;
var init_roundtrip = __esm({
  "src/sim/roundtrip.ts"() {
    "use strict";
    init_actions();
    init_format();
    init_guardian();
    init_hl();
    init_rules();
    init_sizing();
    init_time();
    init_engine();
    MAJORS2 = /* @__PURE__ */ new Set(["BTC", "ETH", "SOL", "HYPE"]);
    halfSpread = (m) => MAJORS2.has(m.name) ? 5e-5 : m.dex ? 1e-4 : 2e-4;
  }
});

// src/sim/botsession.ts
async function loadFunding(post, markets, from, to, maxPages = 20) {
  const funding = /* @__PURE__ */ new Map();
  let complete = true;
  for (const m of markets) {
    const list = [];
    let start = from;
    for (let page = 0; page < maxPages && start < to; page++) {
      const raw = await post({ type: "fundingHistory", coin: m.name, startTime: start, endTime: to }) ?? [];
      if (!Array.isArray(raw) || !raw.length) break;
      for (const r of raw) if (r.time >= start && r.time <= to) list.push({ t: Number(r.time), rate: Number(r.fundingRate) });
      const last = Number(raw[raw.length - 1].time);
      if (raw.length < 500 || last <= start) {
        start = to;
        break;
      }
      start = last + 1;
    }
    if (start < to) complete = false;
    funding.set(m.name, list.sort((a, b) => a.t - b.t));
  }
  return { funding, complete };
}
var Random, HOUR5, BOT_INTERVALS, firstSentence, kindOf, BotSession;
var init_botsession = __esm({
  "src/sim/botsession.ts"() {
    "use strict";
    init_bot();
    init_hl();
    init_report();
    init_time();
    init_engine();
    init_roundtrip();
    Random = class {
      state;
      constructor(state) {
        this.state = state;
      }
      next = () => {
        this.state = this.state + 1831565813 >>> 0;
        let t = this.state;
        t = Math.imul(t ^ t >>> 15, t | 1);
        t ^= t + Math.imul(t ^ t >>> 7, t | 61);
        return ((t ^ t >>> 14) >>> 0) / 4294967296;
      };
    };
    HOUR5 = 36e5;
    BOT_INTERVALS = { "1m": 1, "5m": 5, "15m": 15, "1h": 60, "4h": 240 };
    firstSentence = (reason2) => reason2.split(/(?<=\.)\s/)[0] ?? reason2;
    kindOf = (reason2) => firstSentence(reason2).replace(/\$?[\d][\d,]*(\.\d+)?%?/g, "#");
    BotSession = class _BotSession {
      engine;
      bot;
      o;
      random;
      missed = 0;
      history = /* @__PURE__ */ new Map();
      equity = [];
      first = null;
      last = null;
      bars = 0;
      dayStart = null;
      daysPast = 0;
      worstDay = 0;
      stopCounts = { day: 0, drawdown: 0 };
      lastHaltAt = null;
      funding = 0;
      fundingAt = /* @__PURE__ */ new Map();
      // per market: the next funding event not yet applied
      prevBarT = null;
      constructor(o, saved) {
        this.o = o;
        this.random = new Random(saved ? saved.random : (o.seed ?? 1) >>> 0);
        const engineOpts = { markets: o.markets, cash: o.account, taker: o.rates.taker, maker: o.rates.maker, feeFor: (m) => marketFeeRates(o.rates, m), halfSpread, stopSlip, random: this.random.next, impact: o.impact ?? IMPACT };
        this.engine = saved ? Engine.restore(saved.engine, engineOpts) : new Engine(engineOpts);
        const botOpts = { strategy: o.strategy, exchange: this.engine, markets: o.markets, rates: o.rates, rules: o.rules, limits: o.limits, perTrade: o.perTrade ?? true, now: o.start };
        this.bot = saved ? BotRunner.restore(saved.bot, botOpts) : new BotRunner(botOpts);
        if (saved) {
          this.history = new Map(saved.history);
          this.equity = saved.equity.slice();
          this.first = saved.first;
          this.last = saved.last;
          this.bars = saved.bars;
          this.missed = saved.missed;
          this.dayStart = saved.dayStart;
          this.daysPast = saved.daysPast;
          this.worstDay = saved.worstDay;
          this.stopCounts = { ...saved.stopCounts };
          this.lastHaltAt = saved.lastHaltAt;
          this.funding = saved.funding ?? 0;
          this.prevBarT = saved.prevBarT ?? null;
          for (const [coin, rate2] of saved.fundingNow ?? []) this.engine.setFunding(coin, rate2);
        }
      }
      /** The whole run as plain JSON. Settings (markets, rules, limits, strategy) are not in it: they come from the settings file. */
      save(now = Date.now()) {
        return {
          version: 1,
          savedAt: now,
          account: this.o.account,
          barMs: this.o.barMs,
          random: this.random.state,
          engine: this.engine.snapshot(),
          bot: this.bot.snapshot(),
          history: [...this.history],
          equity: this.equity.slice(-2e4),
          first: this.first,
          last: this.last,
          bars: this.bars,
          missed: this.missed,
          dayStart: this.dayStart,
          daysPast: this.daysPast,
          worstDay: this.worstDay,
          stopCounts: { ...this.stopCounts },
          lastHaltAt: this.lastHaltAt,
          funding: this.funding,
          prevBarT: this.prevBarT,
          fundingNow: this.o.markets.flatMap((m) => {
            const r = this.engine.funding(m.name);
            return r == null ? [] : [[m.name, r]];
          })
        };
      }
      static restore(state, o) {
        if (state.version !== 1) throw new Error(`unknown run state version ${state.version}`);
        if (state.barMs !== o.barMs) throw new Error("the saved run used a different bar length");
        return new _BotSession({ ...o, account: state.account }, state);
      }
      /** Recent bars to start from, so a strategy that looks back has something to look at. */
      prime(bars) {
        for (const [coin, list] of bars) this.history.set(coin, list.slice(-this.keep));
      }
      /** How many recent bars per market the strategy sees. */
      get keep() {
        return Math.min(1e3, Math.max(60, this.o.lookback ?? 60));
      }
      get lastBar() {
        return this.last;
      }
      /** One closed bar for each market: the exchange moves, then the bot takes its pass. */
      async step(bars) {
        const now = this.advance(bars);
        if (this.o.deadlineMs != null) await this.bot.tickAsync(now, this.history, { deadlineMs: this.o.deadlineMs });
        else this.bot.tick(now, this.history);
        this.after(bars);
      }
      /**
       * A bar from while the bot was not running: the exchange still moves through it (stops and
       * targets fire, waiting entries fill, as they would on Hyperliquid), but the bot does not act on
       * it, because it was not there to.
       */
      stepMissed(bars) {
        this.advance(bars);
        this.missed++;
        this.after(bars);
      }
      advance(bars) {
        const t = Math.max(...[...bars.values()].map((b) => b.t));
        const now = t + this.o.barMs;
        if (this.first == null) this.first = t;
        this.last = t;
        this.bars++;
        const day2 = startOfUtcDay(t);
        if (this.dayStart !== day2) {
          this.closeDay();
          this.dayStart = day2;
        }
        this.applyFunding(t);
        this.engine.step(bars, this.o.barMs);
        const keep = this.keep;
        for (const [coin, b] of bars) {
          const h = this.history.get(coin) ?? this.history.set(coin, []).get(coin);
          h.push(b);
          if (h.length > keep) h.shift();
        }
        return now;
      }
      /**
       * Funding since the last bar, on what was held over it, at the last price seen. In a backtest it
       * comes from Hyperliquid's record, hour by hour, and the latest rate is what the strategy is
       * shown. Live, it is the rate the exchange shows now (setFunding), paid on each hour it settles.
       */
      applyFunding(t) {
        const from = this.prevBarT ?? t;
        this.prevBarT = t;
        const held = new Map(this.engine.account().positions.map((p) => [p.coin, p.size]));
        const pay = (coin, rate2) => {
          const size2 = held.get(coin) ?? 0;
          const px = this.history.get(coin)?.at(-1)?.c;
          if (!size2 || !px) return;
          const paid = size2 * px * rate2;
          this.engine.deposit(-paid);
          this.funding -= paid;
        };
        const all = this.o.funding;
        if (all) {
          for (const [coin, list] of all) {
            let i = this.fundingAt.get(coin) ?? 0;
            while (i < list.length && list[i].t <= from) i++;
            while (i < list.length && list[i].t <= t) pay(coin, list[i++].rate);
            this.fundingAt.set(coin, i);
            this.engine.setFunding(coin, i > 0 && list[i - 1].t <= t ? list[i - 1].rate : null);
          }
          return;
        }
        const hours = Math.floor(t / HOUR5) - Math.floor(from / HOUR5);
        if (hours <= 0) return;
        for (const m of this.o.markets) {
          const rate2 = this.engine.funding(m.name);
          if (rate2 != null) for (let h = 0; h < hours; h++) pay(m.name, rate2);
        }
      }
      /** Live: the funding rate the exchange shows now, for the strategy to see and for the next settlement. */
      setFunding(coin, rate2) {
        this.engine.setFunding(coin, rate2);
      }
      after(bars) {
        const t = Math.max(...[...bars.values()].map((b) => b.t));
        if (this.bot.halted && this.bot.halted.at !== this.lastHaltAt) {
          this.stopCounts[this.bot.halted.why === "drawdown" ? "drawdown" : "day"]++;
          this.lastHaltAt = this.bot.halted.at;
        }
        const value = this.engine.account().accountValue;
        if (!this.equity.length || t - this.equity[this.equity.length - 1].t >= 15 * 6e4) this.equity.push({ t, value });
      }
      closeDay() {
        if (this.dayStart == null) return;
        const result = this.engine.realized(this.dayStart, this.dayStart + 864e5);
        this.worstDay = Math.min(this.worstDay, result);
        if (-result > this.o.limits.dailyLossStop + 5e-3) this.daysPast++;
      }
      summary() {
        const account = this.engine.account();
        const log = this.bot.log;
        const refused = /* @__PURE__ */ new Map();
        for (const d of log) {
          if (d.outcome !== "refused") continue;
          const kind2 = kindOf(d.reason);
          const r = refused.get(kind2) ?? { reason: "", count: 0 };
          refused.set(kind2, { reason: d.reason, count: r.count + 1 });
        }
        const trips = tripsFrom(this.engine.fills);
        const today = this.dayStart == null ? 0 : this.engine.realized(this.dayStart, this.dayStart + 864e5);
        const from = this.first ?? this.o.start;
        const to = (this.last ?? this.o.start) + this.o.barMs;
        return {
          from,
          to,
          bars: this.bars,
          missed: this.missed,
          days: (to - from) / 864e5,
          startValue: this.o.account,
          value: account.accountValue,
          result: account.accountValue - this.o.account,
          fees: this.engine.fills.reduce((a, f) => a + Number(f.fee), 0),
          opened: log.filter((d) => d.intent === "open" && d.outcome === "sent").length,
          closedTrades: trips.length,
          won: trips.filter((t) => t.net > 0).length,
          worstDay: Math.min(this.worstDay, today),
          daysPastStop: this.daysPast + (-today > this.o.limits.dailyLossStop + 5e-3 ? 1 : 0),
          stops: { ...this.stopCounts },
          refused: [...refused.values()].sort((a, b) => b.count - a.count),
          modelProblems: log.filter((d) => d.intent === "halt" && /^The (model|strategy)/.test(d.reason)).length,
          equity: [...this.equity, { t: to, value: account.accountValue }],
          positions: account.positions.map((p) => ({ coin: p.coin, size: p.size, entryPx: p.entryPx, unrealizedPnl: p.unrealizedPnl })),
          halted: this.bot.halted?.reason ?? null,
          haltedAt: this.bot.halted?.at ?? null,
          trades: trips.map((t) => ({ coin: t.coin, side: t.side, t0: t.t0, t1: t.t1, net: t.net })),
          funding: this.funding,
          sizeCost: this.engine.impactPaid,
          sizeCostKnown: this.o.markets.every((m) => this.engine.sizeCostKnown(m.name))
        };
      }
      decisions(count2 = 60) {
        return this.bot.log.slice(-count2).reverse();
      }
    };
  }
});

// src/sim/stats.ts
function betacf(a, b, x) {
  const EPS3 = 3e-14;
  const FPMIN = 1e-300;
  let c = 1;
  let d = 1 - (a + b) * x / (a + 1);
  if (Math.abs(d) < FPMIN) d = FPMIN;
  d = 1 / d;
  let h = d;
  for (let m = 1; m <= 300; m++) {
    const m2 = 2 * m;
    let aa = m * (b - m) * x / ((a + m2 - 1) * (a + m2));
    d = 1 + aa * d;
    if (Math.abs(d) < FPMIN) d = FPMIN;
    c = 1 + aa / c;
    if (Math.abs(c) < FPMIN) c = FPMIN;
    d = 1 / d;
    h *= d * c;
    aa = -(a + m) * (a + b + m) * x / ((a + m2) * (a + m2 + 1));
    d = 1 + aa * d;
    if (Math.abs(d) < FPMIN) d = FPMIN;
    c = 1 + aa / c;
    if (Math.abs(c) < FPMIN) c = FPMIN;
    d = 1 / d;
    const del = d * c;
    h *= del;
    if (Math.abs(del - 1) < EPS3) break;
  }
  return h;
}
function lnGamma(z) {
  const g = 7;
  const c = [0.9999999999998099, 676.5203681218851, -1259.1392167224028, 771.3234287776531, -176.6150291621406, 12.507343278686905, -0.13857109526572012, 9984369578019572e-21, 15056327351493116e-23];
  if (z < 0.5) return Math.log(Math.PI / Math.sin(Math.PI * z)) - lnGamma(1 - z);
  z -= 1;
  let x = c[0];
  for (let i = 1; i < g + 2; i++) x += c[i] / (z + i);
  const t = z + g + 0.5;
  return 0.5 * Math.log(2 * Math.PI) + (z + 0.5) * Math.log(t) - t + Math.log(x);
}
function incompleteBeta(x, a, b) {
  if (x <= 0) return 0;
  if (x >= 1) return 1;
  const bt = Math.exp(lnGamma(a + b) - lnGamma(a) - lnGamma(b) + a * Math.log(x) + b * Math.log(1 - x));
  return x < (a + 1) / (a + b + 2) ? bt * betacf(a, b, x) / a : 1 - bt * betacf(b, a, 1 - x) / b;
}
function tUpperTail(t, df) {
  const x = df / (df + t * t);
  const tail = 0.5 * incompleteBeta(x, df / 2, 0.5);
  return t >= 0 ? tail : 1 - tail;
}
function dailyReturns(equity, startValue) {
  if (!equity.length) return [];
  const closes = /* @__PURE__ */ new Map();
  for (const p of equity) closes.set(Math.floor(p.t / 864e5), p.value);
  const days = [...closes.keys()].sort((a, b) => a - b);
  const out = [];
  let prev = startValue;
  for (let d = days[0]; d <= days[days.length - 1]; d++) {
    const v = closes.get(d) ?? prev;
    out.push(prev > 0 ? v / prev - 1 : 0);
    prev = v;
  }
  return out;
}
function generator(seed) {
  let s = seed >>> 0 || 1;
  return () => {
    s = s + 1831565813 >>> 0;
    let t = s;
    t = Math.imul(t ^ t >>> 15, t | 1);
    t ^= t + Math.imul(t ^ t >>> 7, t | 61);
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
function monteCarlo(nets, startValue, runs = 2e3, seed = 7) {
  if (nets.length < 5) return null;
  const random = generator(seed);
  const results = [];
  const drawdowns = [];
  for (let r = 0; r < runs; r++) {
    let value = startValue;
    let peak = startValue;
    let worst = 0;
    for (let i = 0; i < nets.length; i++) {
      value += nets[Math.floor(random() * nets.length)];
      peak = Math.max(peak, value);
      worst = Math.max(worst, peak > 0 ? (peak - value) / peak : 0);
    }
    results.push(value - startValue);
    drawdowns.push(worst);
  }
  return {
    runs,
    result: { p5: pct2(results, 0.05), p50: pct2(results, 0.5), p95: pct2(results, 0.95) },
    drawdown: { p50: pct2(drawdowns, 0.5), p95: pct2(drawdowns, 0.95) },
    chanceOfLoss: results.filter((x) => x < 0).length / runs
  };
}
function backtestStats(run, o = {}) {
  const trials = Math.max(1, o.trials ?? 1);
  const days = Math.max(0, (run.to - run.from) / 864e5);
  const nets = run.trades.map((t) => t.net);
  const wins = nets.filter((n) => n > 0);
  const losses = nets.filter((n) => n < 0);
  const grossWin = wins.reduce((a, n) => a + n, 0);
  const grossLoss = -losses.reduce((a, n) => a + n, 0);
  const daily = dailyReturns(run.equity, run.startValue);
  const vol = sd(daily);
  const down = Math.sqrt(daily.reduce((a, r) => a + Math.min(0, r) ** 2, 0) / (daily.length || 1));
  const m = mean(daily);
  let peak = run.startValue;
  let peakAt = run.from;
  let maxDd = 0;
  let longest = 0;
  for (const p of [{ t: run.from, value: run.startValue }, ...run.equity]) {
    if (p.value >= peak) {
      peak = p.value;
      peakAt = p.t;
    } else {
      maxDd = Math.max(maxDd, (peak - p.value) / peak);
      longest = Math.max(longest, p.t - peakAt);
    }
  }
  const spans = run.trades.map((t) => [t.t0, t.t1]).sort((a, b) => a[0] - b[0]);
  let covered = 0;
  let end = -Infinity;
  for (const [a, b] of spans) {
    if (b <= end) continue;
    covered += b - Math.max(a, end);
    end = b;
  }
  const totalReturn = run.startValue > 0 ? run.value / run.startValue - 1 : 0;
  const annualReturn = days >= 30 && run.value > 0 ? (run.value / run.startValue) ** (365 / days) - 1 : null;
  const enough = daily.length >= 14 && vol > 0;
  const tStat = enough ? m / vol * Math.sqrt(daily.length) : null;
  const p1 = tStat == null ? null : tUpperTail(tStat, daily.length - 1);
  return {
    days,
    trades: nets.length,
    winRate: nets.length ? wins.length / nets.length : 0,
    profitFactor: grossLoss > 0 ? grossWin / grossLoss : null,
    expectancy: mean(nets),
    payoff: wins.length && losses.length ? grossWin / wins.length / (grossLoss / losses.length) : null,
    totalReturn,
    annualReturn,
    annualVol: vol * Math.sqrt(365),
    sharpe: enough ? m / vol * Math.sqrt(365) : null,
    sortino: enough && down > 0 ? m / down * Math.sqrt(365) : null,
    maxDrawdown: maxDd,
    maxDrawdownDays: longest / 864e5,
    calmar: annualReturn != null && maxDd > 0 ? annualReturn / maxDd : null,
    exposure: run.to > run.from ? Math.min(1, covered / (run.to - run.from)) : 0,
    tStat,
    // Šidák: the chance that the best of `trials` settings with no edge does this well.
    pValue: p1 == null ? null : 1 - (1 - p1) ** trials,
    trials,
    monteCarlo: monteCarlo(nets, run.startValue, 2e3, o.seed)
  };
}
function luckVerdict(s) {
  if (s.trades === 0) return { tone: "unsure", text: "No trades closed, so there is nothing to judge yet." };
  if (s.totalReturn <= 0) return { tone: "bad", text: `It lost money after costs over ${s.trades} ${s.trades === 1 ? "trade" : "trades"}. Nothing here suggests an edge.` };
  if (s.trades < 30 || s.days < 14 || s.pValue == null) {
    return { tone: "unsure", text: `Too little to tell skill from luck: ${s.trades} trades over ${Math.round(s.days)} days. Aim for 100 trades over a few months.` };
  }
  const odds2 = s.pValue < 1e-3 ? "less than 1 in 1,000" : `about ${s.pValue < 0.01 ? "1 in " + Math.round(1 / s.pValue).toLocaleString("en-US") : `${Math.round(s.pValue * 100)}%`}`;
  const tried = s.trials > 1 ? `, counting the ${s.trials} settings tried` : "";
  if (s.pValue < 0.05) return { tone: "good", text: `Unlikely to be luck alone: a strategy with no edge would do this well ${odds2} of the time${tried}. Recorded prices are not the future; run it with pretend money next.` };
  return { tone: "unsure", text: `Could well be luck: a strategy with no edge would do this well ${odds2} of the time${tried}.` };
}
var mean, sd, pct2;
var init_stats = __esm({
  "src/sim/stats.ts"() {
    "use strict";
    mean = (xs) => xs.reduce((a, x) => a + x, 0) / (xs.length || 1);
    sd = (xs) => {
      if (xs.length < 2) return 0;
      const m = mean(xs);
      return Math.sqrt(xs.reduce((a, x) => a + (x - m) ** 2, 0) / (xs.length - 1));
    };
    pct2 = (xs, q) => {
      const s = [...xs].sort((a, b) => a - b);
      if (!s.length) return 0;
      const i = (s.length - 1) * q;
      const lo = Math.floor(i);
      return s[lo] + (s[Math.min(s.length - 1, lo + 1)] - s[lo]) * (i - lo);
    };
  }
});

// src/runner/backtest.ts
var backtest_exports = {};
__export(backtest_exports, {
  EXCHANGE_BARS: () => EXCHANGE_BARS,
  MAX_RUNS: () => MAX_RUNS,
  combinations: () => combinations,
  describeReport: () => describeReport,
  exportData: () => exportData,
  paramText: () => paramText,
  parseShare: () => parseShare,
  parseSweep: () => parseSweep,
  readBacktestArgs: () => readBacktestArgs,
  runBacktest: () => runBacktest,
  scaled: () => scaled,
  sweepProblems: () => sweepProblems
});
function parseSweep(text2) {
  const sweep = {};
  const problems = [];
  for (const part of text2.trim().split(/\s+/).filter(Boolean)) {
    const m = /^([A-Za-z_][\w.]*)=(.+)$/.exec(part);
    if (!m) {
      problems.push(`"${part}" is not name=values, such as lookback=10,20,40 or lookback=10:60:10.`);
      continue;
    }
    const [, name, spec] = m;
    let values = [];
    const range = /^(-?[\d.]+):(-?[\d.]+):([\d.]+)$/.exec(spec);
    if (range) {
      const [a, b, step] = range.slice(1).map(Number);
      if (!(step > 0) || b < a || (b - a) / step > 1e3) {
        problems.push(`${name}: a range is start:end:step with end at least start and a step above zero, under 1,000 steps.`);
        continue;
      }
      const digits = Math.max(...range.slice(1).map((x) => (x.split(".")[1] ?? "").length));
      for (let v = a; v <= b + step / 1e9; v += step) values.push(Number(v.toFixed(digits)));
    } else values = spec.split(",").map((x) => Number(x.trim()));
    if (!values.length || values.some((v) => !Number.isFinite(v))) {
      problems.push(`${name}: "${spec}" has something that is not a number.`);
      continue;
    }
    sweep[name] = [...new Set(values)];
  }
  return { sweep, problems };
}
function combinations(sweep) {
  let out = [{}];
  for (const [name, values] of Object.entries(sweep)) out = out.flatMap((o) => values.map((v) => ({ ...o, [name]: v })));
  return out;
}
function parseShare(text2) {
  const n = Number(text2.replace("%", "").trim());
  if (!Number.isFinite(n) || n < 0) return null;
  const share2 = text2.includes("%") || n > 1 ? n / 100 : n;
  return share2 <= 0.6 ? share2 : null;
}
function sweepProblems(settings, sweep) {
  const p = [];
  if (settings.source === "signals") p.push("TradingView alerts cannot be backtested here: there is no record of the alerts. Backtest the strategy in TradingView, then run it with pretend money.");
  if (isBuiltin(settings.source)) {
    const src = settings.source;
    const keys = src === "formula" ? formulaKeys(settings.formula) : BUILTIN_KEYS[src];
    const title = src === "recipe" ? "strategy you built" : src === "formula" ? "formula strategy" : BUILTIN_TITLES[src].toLowerCase();
    for (const name of Object.keys(sweep)) if (!keys.includes(name)) p.push(`The ${title} has no setting called ${name}. It has ${keys.join(", ")}.`);
    for (const k of ["lookback", "exitLookback", "fast", "slow"]) for (const v of sweep[k] ?? []) if (!(v >= 2 && v <= 998)) p.push(`${k} ${v}: from 2 to 998 bars.`);
    for (const v of sweep.riskPct ?? []) if (!(v > 0 && v <= 5)) p.push(`riskPct ${v}: above 0 and at most 5.`);
    for (const v of sweep.atrMult ?? []) if (!(v > 0 && v <= 50)) p.push(`atrMult ${v}: above 0 and at most 50.`);
    for (const v of sweep.thresholdPct ?? []) if (!(v > 0 && v <= 1)) p.push(`thresholdPct ${v}: above 0 and at most 1 (percent an hour).`);
    if (src === "trend" && combinations(sweep).some((c) => (c.fast ?? settings.trend?.fast ?? BUILTIN_DEFAULTS.trend.fast) >= (c.slow ?? settings.trend?.slow ?? BUILTIN_DEFAULTS.trend.slow))) p.push("Some combinations put the fast average at or above the slow one; keep every fast value under every slow one.");
  }
  const runs = combinations(sweep).length;
  if (runs > MAX_RUNS) p.push(`That is ${runs.toLocaleString("en-US")} combinations; the most is ${MAX_RUNS.toLocaleString("en-US")}. Fewer values, or a wider step.`);
  return p;
}
function readBacktestArgs(a) {
  const p = [];
  const interval = a.interval == null ? void 0 : String(a.interval);
  if (interval != null && !(interval in BOT_INTERVALS)) p.push(`The interval must be one of ${Object.keys(BOT_INTERVALS).join(", ")}.`);
  const bars = a.bars == null ? void 0 : Number(a.bars);
  if (bars != null && !(Number.isInteger(bars) && bars >= 100 && bars <= 1e5)) p.push("Bars must be a whole number from 100 to 100,000.");
  const sweep = a.sweep ? parseSweep(String(a.sweep)) : { sweep: {}, problems: [] };
  p.push(...sweep.problems);
  const holdout = a.holdout == null || a.holdout === "" ? 0 : parseShare(String(a.holdout));
  if (holdout == null) p.push("The holdout must be a share from 0 to 60%, such as 30%.");
  const folds = a.folds == null ? 0 : Number(a.folds);
  if (!(Number.isInteger(folds) && folds >= 0 && folds <= 12)) p.push("Folds must be a whole number from 0 to 12.");
  const rankBy = a.rankBy == null ? "sharpe" : String(a.rankBy);
  if (!["sharpe", "sortino", "return", "profitFactor"].includes(rankBy)) p.push("Rank by sharpe, sortino, return or profitFactor.");
  const capacity = a.capacity == null || a.capacity === "" || a.capacity === false ? void 0 : a.capacity === true ? [10, 100] : (Array.isArray(a.capacity) ? a.capacity : String(a.capacity).split(",")).map(Number);
  if (capacity && !(capacity.length <= 5 && capacity.every((k) => Number.isFinite(k) && k > 0 && k <= 1e4))) p.push("Capacity takes up to five sizes, each above 0 and at most 10,000 times, such as 10,100.");
  if (p.length) throw new Error(p.join(" "));
  return { interval, bars, sweep: sweep.sweep, holdout: holdout ?? 0, folds, rankBy, capacity };
}
function readJson(files2, path, fallback) {
  const text2 = files2?.read(path);
  if (!text2) return fallback;
  try {
    return JSON.parse(text2);
  } catch {
    return fallback;
  }
}
async function barsFor(o, market, interval, from, last) {
  const step = BOT_INTERVALS[interval] * 6e4;
  const path = o.cache ? `${o.cache.dir}/${fileName(market.name)}-${interval}.json` : "";
  const cached = readJson(o.cache?.files, path, []);
  const byT = new Map(cached.map(([t, op, h, l, c, v]) => [t, { t, o: op, h, l, c, v }]));
  const oldest = cached.length ? cached[0][0] : Infinity;
  const newest = cached.length ? cached[cached.length - 1][0] : -Infinity;
  const reach2 = Math.max(from, last - (EXCHANGE_BARS - 1) * step);
  const spans = cached.length ? [[reach2, Math.min(last, oldest - step)], [Math.max(reach2, newest + step), last]] : [[reach2, last]];
  const before = byT.size;
  for (const [a, b] of spans) {
    for (let start = a; start <= b; ) {
      const end = Math.min(b, start + (EXCHANGE_BARS - 1) * step);
      const raw = await fetchCandleRange(o.post, market.name, interval, start, end + step - 1);
      for (const c of raw) {
        const t = c.time * 1e3;
        if (t <= last) byT.set(t, { t, o: c.open, h: c.high, l: c.low, c: c.close, v: c.volume });
      }
      start = end + step;
    }
  }
  const all = [...byT.values()].sort((a, b) => a.t - b.t);
  if (o.cache && all.length > before) o.cache.files.write(path, JSON.stringify(all.map((b) => [b.t, b.o, b.h, b.l, b.c, b.v ?? 0])));
  return all.filter((b) => b.t >= from && b.t <= last);
}
async function fundingFor(o, market, from, to) {
  const path = o.cache ? `${o.cache.dir}/${fileName(market.name)}-funding.json` : "";
  const cached = readJson(o.cache?.files, path, []);
  const byT = new Map(cached.map(([t, r]) => [t, r]));
  const newest = cached.length ? cached[cached.length - 1][0] : -Infinity;
  const oldest = cached.length ? cached[0][0] : Infinity;
  const spans = [];
  if (!cached.length) spans.push([from, to]);
  else {
    if (from < oldest) spans.push([from, Math.min(to, oldest - 1)]);
    if (to > newest) spans.push([Math.max(from, newest + 1), to]);
  }
  const before = byT.size;
  for (const [a, b] of spans) {
    if (b <= a) continue;
    const { funding } = await loadFunding(o.post, [market], a, b, 200);
    for (const f of funding.get(market.name) ?? []) byT.set(f.t, f.rate);
  }
  const all = [...byT.entries()].sort((a, b) => a[0] - b[0]);
  if (o.cache && all.length > before) o.cache.files.write(path, JSON.stringify(all));
  return all.filter(([t]) => t >= from && t <= to).map(([t, rate2]) => ({ t, rate: rate2 }));
}
function strategyOf(s, params, modelFetch) {
  if (s.source === "model") {
    const all = { ...s.model.params, ...params };
    return { strategy: remoteStrategy({ url: s.model.url, fetch: modelFetch, params: Object.keys(all).length ? all : void 0, backtest: true, headers: s.model.headers }), deadlineMs: s.model.deadlineMs, lookback: s.lookback ?? 60, label: `your model at ${s.model.url}` };
  }
  const src = isBuiltin(s.source) ? s.source : "breakout";
  const p = { ...s[src] ?? BUILTIN_DEFAULTS[src], ...params };
  return { strategy: builtinStrategy(src, p), lookback: Math.min(1e3, Math.max(s.lookback ?? 60, builtinBars(src, p))), label: src === "recipe" ? "Your own strategy" : src === "formula" ? "Your formulas" : `Cabbge's ${BUILTIN_TITLES[src].toLowerCase()}` };
}
function scaled(s, k) {
  const x = (v) => v == null ? v : v * k;
  const rules = s.rules ? { ...s.rules, dailyLossLimit: x(s.rules.dailyLossLimit), weeklyLossLimit: x(s.rules.weeklyLossLimit), maxLossPerTrade: x(s.rules.maxLossPerTrade) } : s.rules;
  return { ...s, account: s.account * k, limits: { ...s.limits, dailyLossStop: s.limits.dailyLossStop * k, drawdownStop: x(s.limits.drawdownStop) ?? null, maxRiskPerTrade: s.limits.maxRiskPerTrade * k }, rules };
}
async function runOn(o, markets, params, times, byTime, warm, funding, barMs, settings = o.settings) {
  const s = settings;
  const { strategy, deadlineMs, lookback } = strategyOf(s, params, o.modelFetch);
  const session = new BotSession({ markets, rates: RATES, rules: { ...NO_RULES, ...s.limits.freeHand ? { stopRequired: false } : {}, ...s.rules, lockedUntil: null }, limits: s.limits, strategy, account: s.account, barMs, deadlineMs, start: times[0], funding, lookback });
  if (warm) session.prime(warm);
  for (const t of times) await session.step(byTime.get(t));
  return session.summary();
}
async function exportData(o, coins, interval, bars) {
  const step = BOT_INTERVALS[interval] * 6e4;
  const all = await fetchMarkets(o.post);
  const unknown = coins.filter((c) => !all.some((m) => m.name === c));
  if (unknown.length) throw new Error(`Hyperliquid has no market called ${unknown.join(" or ")}.`);
  const last = Math.floor((o.now ?? Date.now()) / step) * step - step;
  const from = last - (Math.max(1, Math.round(bars ?? EXCHANGE_BARS - 1)) - 1) * step;
  const out = [];
  for (const coin of coins) {
    const market = all.find((m) => m.name === coin);
    o.say?.(`Reading ${interval} prices and funding for ${coin}.`);
    const opts = { ...o, settings: null };
    const list = await barsFor(opts, market, interval, from, last);
    const funding = list.length ? await fundingFor(opts, market, list[0].t, last + step).catch(() => []) : [];
    const byHour = new Map(funding.map((f) => [Math.floor(f.t / 36e5), f.rate]));
    const lines = ["time_utc,t_ms,open,high,low,close,volume,funding_hourly"];
    for (const b of list) lines.push([new Date(b.t).toISOString().slice(0, 19).replace("T", " "), b.t, b.o, b.h, b.l, b.c, b.v ?? "", byHour.get(Math.floor(b.t / 36e5)) ?? ""].join(","));
    out.push({ coin, rows: list.length, csv: lines.join("\n") + "\n" });
  }
  return out;
}
async function runBacktest(o) {
  const s = o.settings;
  const say = o.say ?? (() => {
  });
  const interval = o.interval ?? s.interval ?? "1h";
  const step = BOT_INTERVALS[interval] * 6e4;
  const want = Math.max(100, Math.round(o.bars ?? EXCHANGE_BARS - 1));
  const sweep = o.sweep ?? {};
  const problems = sweepProblems(s, sweep);
  if (problems.length) throw new Error(problems.join("\n"));
  const holdout = o.holdout ?? 0;
  const folds = Math.max(0, Math.round(o.folds ?? 0));
  const rankBy = o.rankBy ?? "sharpe";
  const now = o.now ?? Date.now();
  const notes = [];
  const all = await fetchMarkets(o.post);
  const markets = s.limits.markets.map((name) => all.find((m) => m.name === name)).filter((m) => Boolean(m));
  const unknown = s.limits.markets.filter((name) => !markets.some((m) => m.name === name));
  if (unknown.length) throw new Error(`Hyperliquid has no market called ${unknown.join(" or ")}.`);
  const last = Math.floor(now / step) * step - step;
  const from = last - (want - 1) * step;
  const paths = [];
  for (const m of markets) {
    say(`Reading ${interval} prices for ${m.name}.`);
    paths.push({ market: m, bars: await barsFor(o, m, interval, from, last) });
  }
  const common = paths.map((p) => new Set(p.bars.map((b) => b.t))).reduce((a, b) => new Set([...a].filter((t) => b.has(t))));
  const times = [...common].sort((a, b) => a - b);
  if (times.length < 100) throw new Error(`Only ${times.length} bars that every market has; at least 100 are needed. Fewer markets, or a longer interval.`);
  if (times.length < want * 0.99) notes.push(`Asked for ${want.toLocaleString("en-US")} bars; ${times.length.toLocaleString("en-US")} were there for every market. Hyperliquid keeps the latest ${EXCHANGE_BARS.toLocaleString("en-US")}; ${o.cache ? "the cache adds to that each time this runs." : "keep a cache (--cache) to build up more."}`);
  const gaps = times.slice(1).filter((t, i) => t - times[i] > step).length;
  if (gaps) notes.push(`${gaps} ${gaps === 1 ? "gap" : "gaps"} in the prices, where a market had no bar or the cache was not run for longer than Hyperliquid keeps; the bot goes straight across them.`);
  const byTime = /* @__PURE__ */ new Map();
  for (const p of paths) for (const b of p.bars) if (common.has(b.t)) (byTime.get(b.t) ?? byTime.set(b.t, /* @__PURE__ */ new Map()).get(b.t)).set(p.market.name, b);
  say("Reading funding history.");
  const funding = /* @__PURE__ */ new Map();
  for (const m of markets) funding.set(m.name, await fundingFor(o, m, times[0], times[times.length - 1] + step));
  const warmFor = (params, upto) => {
    const keep = strategyOf(s, params).lookback;
    const startAt = Math.max(0, upto - keep);
    return new Map(paths.map((p) => [p.market.name, times.slice(startAt, upto).map((t) => byTime.get(t).get(p.market.name))]));
  };
  const grid = combinations(sweep);
  const trials = grid.length;
  const label = strategyOf(s, {}).label;
  const costs = `Hyperliquid's base fees (${(RATES.taker * 100).toFixed(3)}% taker, ${(RATES.maker * 100).toFixed(3)}% maker) plus Cabbge's ${CABBGE_FEE.text}, stops filled late the way real Hyperliquid stops were, a cost for size from each market's volume (the square-root rule), and hourly funding on what was held.`;
  const search = async (a, b, what) => {
    const span = times.slice(a, b);
    const results = [];
    for (const [i, params] of grid.entries()) {
      const summary = await runOn(o, markets, params, span, byTime, a > 0 ? warmFor(params, a) : null, funding, step);
      results.push({ params, summary, stats: backtestStats(summary, { trials }) });
      if (grid.length > 1 && ((i + 1) % 10 === 0 || i + 1 === grid.length)) say(`${what}: ${i + 1} of ${grid.length} settings tried.`);
    }
    return results.sort((x, y) => score(y.stats, rankBy) - score(x.stats, rankBy));
  };
  const report = (r) => ({ params: r.params, stats: r.stats, result: r.summary.result, fees: r.summary.fees, funding: r.summary.funding, sizeCost: r.summary.sizeCost, modelProblems: r.summary.modelProblems });
  const split3 = holdout > 0 ? Math.floor(times.length * (1 - holdout)) : times.length;
  if (holdout > 0 && times.length - split3 < 50) throw new Error(`Holding back ${Math.round(holdout * 100)}% leaves ${times.length - split3} bars to judge on; at least 50 are needed. More bars, or a larger share.`);
  say(`Testing ${label} on ${split3.toLocaleString("en-US")} bars${holdout ? `, holding back the latest ${(times.length - split3).toLocaleString("en-US")}` : ""}${trials > 1 ? `, ${trials} settings` : ""}.`);
  const ranked = await search(0, split3, holdout ? "Picking on the earlier prices" : "Testing");
  const best = ranked[0];
  const out = {
    version: 1,
    generatedAt: new Date(now).toISOString(),
    strategy: label,
    interval,
    markets: markets.map((m) => m.name),
    bars: times.length,
    from: iso2(times[0]),
    to: iso2(times[times.length - 1] + step),
    costs,
    rankBy,
    trials,
    runs: ranked.map(report),
    best: { params: best.params, inSample: best.stats, verdict: luckVerdict(best.stats).text },
    notes
  };
  let trades = best.summary.trades;
  const modelProblems = ranked.reduce((a, r) => a + r.summary.modelProblems, 0);
  if (modelProblems) notes.push(`${modelProblems.toLocaleString("en-US")} passes across all runs had no usable answer from the model in time; nothing was sent on those. A model can see "backtest": true in the request and skip slow work.`);
  if (holdout > 0) {
    const oos = await runOn(o, markets, best.params, times.slice(split3), byTime, warmFor(best.params, split3), funding, step);
    const st = backtestStats(oos, { trials: 1 });
    out.outOfSample = { from: iso2(times[split3]), to: out.to, stats: st, verdict: luckVerdict(st).text, result: oos.result };
    trades = oos.trades;
  }
  if (o.capacity?.length) {
    out.capacity = [];
    for (const k of [1, ...o.capacity.filter((k2) => k2 !== 1)]) {
      const run = k === 1 ? best.summary : await runOn(o, markets, best.params, times.slice(0, split3), byTime, null, funding, step, scaled(s, k));
      const st = k === 1 ? best.stats : backtestStats(run, { trials });
      out.capacity.push({ times: k, account: s.account * k, result: run.result, totalReturn: st.totalReturn, sizeCost: run.sizeCost, trades: st.trades, sharpe: st.sharpe });
    }
    if (!markets.every((m) => paths.find((p) => p.market.name === m.name)?.bars.some((b) => (b.v ?? 0) > 0) ?? false)) notes.push("Some prices came without volume, so the cost of size is not counted for them and larger sizes look better than they would be.");
  }
  if (folds > 0) {
    const startAt = Math.floor(times.length / 2);
    const size2 = Math.floor((times.length - startAt) / folds);
    if (size2 < 50) throw new Error(`${folds} parts of the latest half are ${size2} bars each; at least 50 are needed. Fewer parts, or more bars.`);
    out.folds = [];
    for (let k = 0; k < folds; k++) {
      const a = startAt + k * size2;
      const b = k === folds - 1 ? times.length : a + size2;
      const pick = trials > 1 ? (await search(0, a, `Part ${k + 1} of ${folds}`))[0].params : grid[0];
      const run = await runOn(o, markets, pick, times.slice(a, b), byTime, warmFor(pick, a), funding, step);
      out.folds.push({ from: iso2(times[a]), to: iso2(times[b - 1] + step), params: pick, stats: backtestStats(run, { trials: 1 }), result: run.result });
    }
  }
  return { report: out, trades };
}
function describeReport(r, top = 10) {
  const lines = [];
  lines.push(`${r.strategy} on ${r.markets.join(", ")}: ${r.bars.toLocaleString("en-US")} ${r.interval} bars, ${r.from} to ${r.to}.`);
  lines.push(`Costs: ${r.costs}`);
  lines.push("");
  const rows = r.runs.slice(0, top);
  const width = Math.max(10, ...rows.map((x) => paramText(x.params).length));
  lines.push(`${"Settings".padEnd(width)}  Trades  Return  Sharpe  Worst fall  Profit f.  Luck odds`);
  for (const x of rows) lines.push(`${paramText(x.params).padEnd(width)}  ${String(x.stats.trades).padStart(6)}  ${pct3(x.stats.totalReturn).padStart(6)}  ${num2(x.stats.sharpe).padStart(6)}  ${pct3(-x.stats.maxDrawdown).padStart(10)}  ${num2(x.stats.profitFactor).padStart(9)}  ${odds(x.stats.pValue).padStart(9)}`);
  if (r.runs.length > top) lines.push(`... and ${r.runs.length - top} more in the report file.`);
  lines.push("");
  lines.push(`Best by ${r.rankBy}: ${paramText(r.best.params)}. ${r.best.verdict}`);
  if (r.trials > 1) lines.push(`The luck odds count all ${r.trials} settings tried.`);
  if (r.outOfSample) {
    const st = r.outOfSample.stats;
    lines.push("");
    lines.push(`On the held-back prices (${r.outOfSample.from} to ${r.outOfSample.to}), which it was not picked on:`);
    lines.push(`  ${usd(r.outOfSample.result, { cents: false, sign: true })} (${pct3(st.totalReturn).trim()}), ${st.trades} trades, Sharpe ${num2(st.sharpe)}, worst fall ${pct3(-st.maxDrawdown).trim()}.`);
    lines.push(`  ${r.outOfSample.verdict}`);
  }
  if (r.folds?.length) {
    lines.push("");
    lines.push("Walking forward: picked on everything before each part, then traded it.");
    for (const f of r.folds) lines.push(`  ${f.from} to ${f.to}: ${paramText(f.params)}, ${usd(f.result, { cents: false, sign: true })}, ${f.stats.trades} trades, Sharpe ${num2(f.stats.sharpe)}.`);
    const won = r.folds.filter((f) => f.result > 0).length;
    lines.push(`  Made money in ${won} of ${r.folds.length} parts.`);
  }
  if (r.capacity?.length) {
    lines.push("");
    lines.push("With more money behind the best setting, on the same prices:");
    for (const c of r.capacity) lines.push(`  ${usd(c.account, { cents: false }).padStart(14)}: ${pct3(c.totalReturn).trim().padStart(7)}, Sharpe ${num2(c.sharpe)}, size cost ${usd(c.sizeCost, { cents: false })}.`);
  }
  for (const n of r.notes) lines.push(`Note: ${n}`);
  return lines.join("\n");
}
var RATES, EXCHANGE_BARS, MAX_RUNS, fileName, score, iso2, paramText, pct3, num2, odds;
var init_backtest = __esm({
  "src/runner/backtest.ts"() {
    "use strict";
    init_remote();
    init_builtin();
    init_format();
    init_hl();
    init_rules();
    init_sizing();
    init_botsession();
    init_stats();
    RATES = { taker: 45e-5, maker: 15e-5, referralDiscount: 0 };
    EXCHANGE_BARS = 5e3;
    MAX_RUNS = 1e3;
    fileName = (coin) => coin.replace(/[^A-Za-z0-9_-]/g, "_");
    score = (st, by) => {
      const v = by === "return" ? st.totalReturn : by === "profitFactor" ? st.profitFactor : by === "sortino" ? st.sortino : st.sharpe;
      return v == null || !Number.isFinite(v) ? -Infinity : v;
    };
    iso2 = (t) => new Date(t).toISOString().slice(0, 16).replace("T", " ") + " UTC";
    paramText = (p) => Object.entries(p).map(([k, v]) => `${k}=${v}`).join(" ") || "as set";
    pct3 = (v) => v == null || !Number.isFinite(v) ? "  n/a" : `${v >= 0 ? " " : "\u2212"}${Math.abs(v * 100).toFixed(1)}%`;
    num2 = (v, d = 2) => v == null || !Number.isFinite(v) ? "n/a" : v.toFixed(d).replace("-", "\u2212");
    odds = (p) => p == null ? "n/a" : p < 1e-3 ? "<0.001" : p.toFixed(3);
  }
});

// src/runner/cli.ts
import { appendFileSync, chmodSync, existsSync, mkdirSync, readdirSync, readFileSync, renameSync, unlinkSync, writeFileSync } from "node:fs";

// node_modules/@noble/curves/node_modules/@noble/hashes/esm/cryptoNode.js
import * as nc from "node:crypto";
var crypto = nc && typeof nc === "object" && "webcrypto" in nc ? nc.webcrypto : nc && typeof nc === "object" && "randomBytes" in nc ? nc : void 0;

// node_modules/@noble/curves/node_modules/@noble/hashes/esm/utils.js
function isBytes(a) {
  return a instanceof Uint8Array || ArrayBuffer.isView(a) && a.constructor.name === "Uint8Array";
}
function anumber(n) {
  if (!Number.isSafeInteger(n) || n < 0)
    throw new Error("positive integer expected, got " + n);
}
function abytes(b, ...lengths) {
  if (!isBytes(b))
    throw new Error("Uint8Array expected");
  if (lengths.length > 0 && !lengths.includes(b.length))
    throw new Error("Uint8Array expected of length " + lengths + ", got length=" + b.length);
}
function ahash(h) {
  if (typeof h !== "function" || typeof h.create !== "function")
    throw new Error("Hash should be wrapped by utils.createHasher");
  anumber(h.outputLen);
  anumber(h.blockLen);
}
function aexists(instance, checkFinished = true) {
  if (instance.destroyed)
    throw new Error("Hash instance has been destroyed");
  if (checkFinished && instance.finished)
    throw new Error("Hash#digest() has already been called");
}
function aoutput(out, instance) {
  abytes(out);
  const min = instance.outputLen;
  if (out.length < min) {
    throw new Error("digestInto() expects output buffer of length at least " + min);
  }
}
function clean(...arrays) {
  for (let i = 0; i < arrays.length; i++) {
    arrays[i].fill(0);
  }
}
function createView(arr) {
  return new DataView(arr.buffer, arr.byteOffset, arr.byteLength);
}
function rotr(word2, shift) {
  return word2 << 32 - shift | word2 >>> shift;
}
function utf8ToBytes(str) {
  if (typeof str !== "string")
    throw new Error("string expected");
  return new Uint8Array(new TextEncoder().encode(str));
}
function toBytes(data) {
  if (typeof data === "string")
    data = utf8ToBytes(data);
  abytes(data);
  return data;
}
function concatBytes(...arrays) {
  let sum = 0;
  for (let i = 0; i < arrays.length; i++) {
    const a = arrays[i];
    abytes(a);
    sum += a.length;
  }
  const res = new Uint8Array(sum);
  for (let i = 0, pad2 = 0; i < arrays.length; i++) {
    const a = arrays[i];
    res.set(a, pad2);
    pad2 += a.length;
  }
  return res;
}
var Hash = class {
};
function createHasher(hashCons) {
  const hashC = (msg) => hashCons().update(toBytes(msg)).digest();
  const tmp = hashCons();
  hashC.outputLen = tmp.outputLen;
  hashC.blockLen = tmp.blockLen;
  hashC.create = () => hashCons();
  return hashC;
}
function randomBytes(bytesLength = 32) {
  if (crypto && typeof crypto.getRandomValues === "function") {
    return crypto.getRandomValues(new Uint8Array(bytesLength));
  }
  if (crypto && typeof crypto.randomBytes === "function") {
    return Uint8Array.from(crypto.randomBytes(bytesLength));
  }
  throw new Error("crypto.getRandomValues must be defined");
}

// node_modules/@noble/curves/esm/abstract/utils.js
var _0n = /* @__PURE__ */ BigInt(0);
var _1n = /* @__PURE__ */ BigInt(1);
function isBytes2(a) {
  return a instanceof Uint8Array || ArrayBuffer.isView(a) && a.constructor.name === "Uint8Array";
}
function abytes2(item) {
  if (!isBytes2(item))
    throw new Error("Uint8Array expected");
}
function abool(title, value) {
  if (typeof value !== "boolean")
    throw new Error(title + " boolean expected, got " + value);
}
function numberToHexUnpadded(num4) {
  const hex = num4.toString(16);
  return hex.length & 1 ? "0" + hex : hex;
}
function hexToNumber(hex) {
  if (typeof hex !== "string")
    throw new Error("hex string expected, got " + typeof hex);
  return hex === "" ? _0n : BigInt("0x" + hex);
}
var hasHexBuiltin = (
  // @ts-ignore
  typeof Uint8Array.from([]).toHex === "function" && typeof Uint8Array.fromHex === "function"
);
var hexes = /* @__PURE__ */ Array.from({ length: 256 }, (_, i) => i.toString(16).padStart(2, "0"));
function bytesToHex(bytes) {
  abytes2(bytes);
  if (hasHexBuiltin)
    return bytes.toHex();
  let hex = "";
  for (let i = 0; i < bytes.length; i++) {
    hex += hexes[bytes[i]];
  }
  return hex;
}
var asciis = { _0: 48, _9: 57, A: 65, F: 70, a: 97, f: 102 };
function asciiToBase16(ch) {
  if (ch >= asciis._0 && ch <= asciis._9)
    return ch - asciis._0;
  if (ch >= asciis.A && ch <= asciis.F)
    return ch - (asciis.A - 10);
  if (ch >= asciis.a && ch <= asciis.f)
    return ch - (asciis.a - 10);
  return;
}
function hexToBytes(hex) {
  if (typeof hex !== "string")
    throw new Error("hex string expected, got " + typeof hex);
  if (hasHexBuiltin)
    return Uint8Array.fromHex(hex);
  const hl = hex.length;
  const al = hl / 2;
  if (hl % 2)
    throw new Error("hex string expected, got unpadded hex of length " + hl);
  const array2 = new Uint8Array(al);
  for (let ai = 0, hi = 0; ai < al; ai++, hi += 2) {
    const n1 = asciiToBase16(hex.charCodeAt(hi));
    const n2 = asciiToBase16(hex.charCodeAt(hi + 1));
    if (n1 === void 0 || n2 === void 0) {
      const char = hex[hi] + hex[hi + 1];
      throw new Error('hex string expected, got non-hex character "' + char + '" at index ' + hi);
    }
    array2[ai] = n1 * 16 + n2;
  }
  return array2;
}
function bytesToNumberBE(bytes) {
  return hexToNumber(bytesToHex(bytes));
}
function bytesToNumberLE(bytes) {
  abytes2(bytes);
  return hexToNumber(bytesToHex(Uint8Array.from(bytes).reverse()));
}
function numberToBytesBE(n, len) {
  return hexToBytes(n.toString(16).padStart(len * 2, "0"));
}
function numberToBytesLE(n, len) {
  return numberToBytesBE(n, len).reverse();
}
function ensureBytes(title, hex, expectedLength) {
  let res;
  if (typeof hex === "string") {
    try {
      res = hexToBytes(hex);
    } catch (e) {
      throw new Error(title + " must be hex string or Uint8Array, cause: " + e);
    }
  } else if (isBytes2(hex)) {
    res = Uint8Array.from(hex);
  } else {
    throw new Error(title + " must be hex string or Uint8Array");
  }
  const len = res.length;
  if (typeof expectedLength === "number" && len !== expectedLength)
    throw new Error(title + " of length " + expectedLength + " expected, got " + len);
  return res;
}
function concatBytes2(...arrays) {
  let sum = 0;
  for (let i = 0; i < arrays.length; i++) {
    const a = arrays[i];
    abytes2(a);
    sum += a.length;
  }
  const res = new Uint8Array(sum);
  for (let i = 0, pad2 = 0; i < arrays.length; i++) {
    const a = arrays[i];
    res.set(a, pad2);
    pad2 += a.length;
  }
  return res;
}
var isPosBig = (n) => typeof n === "bigint" && _0n <= n;
function inRange(n, min, max) {
  return isPosBig(n) && isPosBig(min) && isPosBig(max) && min <= n && n < max;
}
function aInRange(title, n, min, max) {
  if (!inRange(n, min, max))
    throw new Error("expected valid " + title + ": " + min + " <= n < " + max + ", got " + n);
}
function bitLen(n) {
  let len;
  for (len = 0; n > _0n; n >>= _1n, len += 1)
    ;
  return len;
}
var bitMask = (n) => (_1n << BigInt(n)) - _1n;
var u8n = (len) => new Uint8Array(len);
var u8fr = (arr) => Uint8Array.from(arr);
function createHmacDrbg(hashLen, qByteLen, hmacFn) {
  if (typeof hashLen !== "number" || hashLen < 2)
    throw new Error("hashLen must be a number");
  if (typeof qByteLen !== "number" || qByteLen < 2)
    throw new Error("qByteLen must be a number");
  if (typeof hmacFn !== "function")
    throw new Error("hmacFn must be a function");
  let v = u8n(hashLen);
  let k = u8n(hashLen);
  let i = 0;
  const reset = () => {
    v.fill(1);
    k.fill(0);
    i = 0;
  };
  const h = (...b) => hmacFn(k, v, ...b);
  const reseed = (seed = u8n(0)) => {
    k = h(u8fr([0]), seed);
    v = h();
    if (seed.length === 0)
      return;
    k = h(u8fr([1]), seed);
    v = h();
  };
  const gen2 = () => {
    if (i++ >= 1e3)
      throw new Error("drbg: tried 1000 values");
    let len = 0;
    const out = [];
    while (len < qByteLen) {
      v = h();
      const sl = v.slice();
      out.push(sl);
      len += v.length;
    }
    return concatBytes2(...out);
  };
  const genUntil = (seed, pred) => {
    reset();
    reseed(seed);
    let res = void 0;
    while (!(res = pred(gen2())))
      reseed();
    reset();
    return res;
  };
  return genUntil;
}
var validatorFns = {
  bigint: (val) => typeof val === "bigint",
  function: (val) => typeof val === "function",
  boolean: (val) => typeof val === "boolean",
  string: (val) => typeof val === "string",
  stringOrUint8Array: (val) => typeof val === "string" || isBytes2(val),
  isSafeInteger: (val) => Number.isSafeInteger(val),
  array: (val) => Array.isArray(val),
  field: (val, object2) => object2.Fp.isValid(val),
  hash: (val) => typeof val === "function" && Number.isSafeInteger(val.outputLen)
};
function validateObject(object2, validators, optValidators = {}) {
  const checkField = (fieldName, type, isOptional) => {
    const checkVal = validatorFns[type];
    if (typeof checkVal !== "function")
      throw new Error("invalid validator function");
    const val = object2[fieldName];
    if (isOptional && val === void 0)
      return;
    if (!checkVal(val, object2)) {
      throw new Error("param " + String(fieldName) + " is invalid. Expected " + type + ", got " + val);
    }
  };
  for (const [fieldName, type] of Object.entries(validators))
    checkField(fieldName, type, false);
  for (const [fieldName, type] of Object.entries(optValidators))
    checkField(fieldName, type, true);
  return object2;
}
function memoized(fn) {
  const map = /* @__PURE__ */ new WeakMap();
  return (arg, ...args) => {
    const val = map.get(arg);
    if (val !== void 0)
      return val;
    const computed = fn(arg, ...args);
    map.set(arg, computed);
    return computed;
  };
}

// node_modules/@noble/curves/esm/abstract/modular.js
var _0n2 = BigInt(0);
var _1n2 = BigInt(1);
var _2n = /* @__PURE__ */ BigInt(2);
var _3n = /* @__PURE__ */ BigInt(3);
var _4n = /* @__PURE__ */ BigInt(4);
var _5n = /* @__PURE__ */ BigInt(5);
var _8n = /* @__PURE__ */ BigInt(8);
function mod(a, b) {
  const result = a % b;
  return result >= _0n2 ? result : b + result;
}
function pow2(x, power, modulo) {
  let res = x;
  while (power-- > _0n2) {
    res *= res;
    res %= modulo;
  }
  return res;
}
function invert(number2, modulo) {
  if (number2 === _0n2)
    throw new Error("invert: expected non-zero number");
  if (modulo <= _0n2)
    throw new Error("invert: expected positive modulus, got " + modulo);
  let a = mod(number2, modulo);
  let b = modulo;
  let x = _0n2, y = _1n2, u = _1n2, v = _0n2;
  while (a !== _0n2) {
    const q = b / a;
    const r = b % a;
    const m = x - u * q;
    const n = y - v * q;
    b = a, a = r, x = u, y = v, u = m, v = n;
  }
  const gcd = b;
  if (gcd !== _1n2)
    throw new Error("invert: does not exist");
  return mod(x, modulo);
}
function sqrt3mod4(Fp, n) {
  const p1div4 = (Fp.ORDER + _1n2) / _4n;
  const root = Fp.pow(n, p1div4);
  if (!Fp.eql(Fp.sqr(root), n))
    throw new Error("Cannot find square root");
  return root;
}
function sqrt5mod8(Fp, n) {
  const p5div8 = (Fp.ORDER - _5n) / _8n;
  const n2 = Fp.mul(n, _2n);
  const v = Fp.pow(n2, p5div8);
  const nv = Fp.mul(n, v);
  const i = Fp.mul(Fp.mul(nv, _2n), v);
  const root = Fp.mul(nv, Fp.sub(i, Fp.ONE));
  if (!Fp.eql(Fp.sqr(root), n))
    throw new Error("Cannot find square root");
  return root;
}
function tonelliShanks(P) {
  if (P < BigInt(3))
    throw new Error("sqrt is not defined for small field");
  let Q = P - _1n2;
  let S = 0;
  while (Q % _2n === _0n2) {
    Q /= _2n;
    S++;
  }
  let Z = _2n;
  const _Fp = Field(P);
  while (FpLegendre(_Fp, Z) === 1) {
    if (Z++ > 1e3)
      throw new Error("Cannot find square root: probably non-prime P");
  }
  if (S === 1)
    return sqrt3mod4;
  let cc = _Fp.pow(Z, Q);
  const Q1div2 = (Q + _1n2) / _2n;
  return function tonelliSlow(Fp, n) {
    if (Fp.is0(n))
      return n;
    if (FpLegendre(Fp, n) !== 1)
      throw new Error("Cannot find square root");
    let M = S;
    let c = Fp.mul(Fp.ONE, cc);
    let t = Fp.pow(n, Q);
    let R = Fp.pow(n, Q1div2);
    while (!Fp.eql(t, Fp.ONE)) {
      if (Fp.is0(t))
        return Fp.ZERO;
      let i = 1;
      let t_tmp = Fp.sqr(t);
      while (!Fp.eql(t_tmp, Fp.ONE)) {
        i++;
        t_tmp = Fp.sqr(t_tmp);
        if (i === M)
          throw new Error("Cannot find square root");
      }
      const exponent = _1n2 << BigInt(M - i - 1);
      const b = Fp.pow(c, exponent);
      M = i;
      c = Fp.sqr(b);
      t = Fp.mul(t, c);
      R = Fp.mul(R, b);
    }
    return R;
  };
}
function FpSqrt(P) {
  if (P % _4n === _3n)
    return sqrt3mod4;
  if (P % _8n === _5n)
    return sqrt5mod8;
  return tonelliShanks(P);
}
var FIELD_FIELDS = [
  "create",
  "isValid",
  "is0",
  "neg",
  "inv",
  "sqrt",
  "sqr",
  "eql",
  "add",
  "sub",
  "mul",
  "pow",
  "div",
  "addN",
  "subN",
  "mulN",
  "sqrN"
];
function validateField(field) {
  const initial = {
    ORDER: "bigint",
    MASK: "bigint",
    BYTES: "isSafeInteger",
    BITS: "isSafeInteger"
  };
  const opts = FIELD_FIELDS.reduce((map, val) => {
    map[val] = "function";
    return map;
  }, initial);
  return validateObject(field, opts);
}
function FpPow(Fp, num4, power) {
  if (power < _0n2)
    throw new Error("invalid exponent, negatives unsupported");
  if (power === _0n2)
    return Fp.ONE;
  if (power === _1n2)
    return num4;
  let p = Fp.ONE;
  let d = num4;
  while (power > _0n2) {
    if (power & _1n2)
      p = Fp.mul(p, d);
    d = Fp.sqr(d);
    power >>= _1n2;
  }
  return p;
}
function FpInvertBatch(Fp, nums, passZero = false) {
  const inverted = new Array(nums.length).fill(passZero ? Fp.ZERO : void 0);
  const multipliedAcc = nums.reduce((acc, num4, i) => {
    if (Fp.is0(num4))
      return acc;
    inverted[i] = acc;
    return Fp.mul(acc, num4);
  }, Fp.ONE);
  const invertedAcc = Fp.inv(multipliedAcc);
  nums.reduceRight((acc, num4, i) => {
    if (Fp.is0(num4))
      return acc;
    inverted[i] = Fp.mul(acc, inverted[i]);
    return Fp.mul(acc, num4);
  }, invertedAcc);
  return inverted;
}
function FpLegendre(Fp, n) {
  const p1mod2 = (Fp.ORDER - _1n2) / _2n;
  const powered = Fp.pow(n, p1mod2);
  const yes = Fp.eql(powered, Fp.ONE);
  const zero = Fp.eql(powered, Fp.ZERO);
  const no = Fp.eql(powered, Fp.neg(Fp.ONE));
  if (!yes && !zero && !no)
    throw new Error("invalid Legendre symbol result");
  return yes ? 1 : zero ? 0 : -1;
}
function nLength(n, nBitLength) {
  if (nBitLength !== void 0)
    anumber(nBitLength);
  const _nBitLength = nBitLength !== void 0 ? nBitLength : n.toString(2).length;
  const nByteLength = Math.ceil(_nBitLength / 8);
  return { nBitLength: _nBitLength, nByteLength };
}
function Field(ORDER, bitLen2, isLE3 = false, redef = {}) {
  if (ORDER <= _0n2)
    throw new Error("invalid field: expected ORDER > 0, got " + ORDER);
  const { nBitLength: BITS, nByteLength: BYTES } = nLength(ORDER, bitLen2);
  if (BYTES > 2048)
    throw new Error("invalid field: expected ORDER of <= 2048 bytes");
  let sqrtP;
  const f = Object.freeze({
    ORDER,
    isLE: isLE3,
    BITS,
    BYTES,
    MASK: bitMask(BITS),
    ZERO: _0n2,
    ONE: _1n2,
    create: (num4) => mod(num4, ORDER),
    isValid: (num4) => {
      if (typeof num4 !== "bigint")
        throw new Error("invalid field element: expected bigint, got " + typeof num4);
      return _0n2 <= num4 && num4 < ORDER;
    },
    is0: (num4) => num4 === _0n2,
    isOdd: (num4) => (num4 & _1n2) === _1n2,
    neg: (num4) => mod(-num4, ORDER),
    eql: (lhs, rhs) => lhs === rhs,
    sqr: (num4) => mod(num4 * num4, ORDER),
    add: (lhs, rhs) => mod(lhs + rhs, ORDER),
    sub: (lhs, rhs) => mod(lhs - rhs, ORDER),
    mul: (lhs, rhs) => mod(lhs * rhs, ORDER),
    pow: (num4, power) => FpPow(f, num4, power),
    div: (lhs, rhs) => mod(lhs * invert(rhs, ORDER), ORDER),
    // Same as above, but doesn't normalize
    sqrN: (num4) => num4 * num4,
    addN: (lhs, rhs) => lhs + rhs,
    subN: (lhs, rhs) => lhs - rhs,
    mulN: (lhs, rhs) => lhs * rhs,
    inv: (num4) => invert(num4, ORDER),
    sqrt: redef.sqrt || ((n) => {
      if (!sqrtP)
        sqrtP = FpSqrt(ORDER);
      return sqrtP(f, n);
    }),
    toBytes: (num4) => isLE3 ? numberToBytesLE(num4, BYTES) : numberToBytesBE(num4, BYTES),
    fromBytes: (bytes) => {
      if (bytes.length !== BYTES)
        throw new Error("Field.fromBytes: expected " + BYTES + " bytes, got " + bytes.length);
      return isLE3 ? bytesToNumberLE(bytes) : bytesToNumberBE(bytes);
    },
    // TODO: we don't need it here, move out to separate fn
    invertBatch: (lst) => FpInvertBatch(f, lst),
    // We can't move this out because Fp6, Fp12 implement it
    // and it's unclear what to return in there.
    cmov: (a, b, c) => c ? b : a
  });
  return Object.freeze(f);
}
function getFieldBytesLength(fieldOrder) {
  if (typeof fieldOrder !== "bigint")
    throw new Error("field order must be bigint");
  const bitLength = fieldOrder.toString(2).length;
  return Math.ceil(bitLength / 8);
}
function getMinHashLength(fieldOrder) {
  const length2 = getFieldBytesLength(fieldOrder);
  return length2 + Math.ceil(length2 / 2);
}
function mapHashToField(key, fieldOrder, isLE3 = false) {
  const len = key.length;
  const fieldLen = getFieldBytesLength(fieldOrder);
  const minLen = getMinHashLength(fieldOrder);
  if (len < 16 || len < minLen || len > 1024)
    throw new Error("expected " + minLen + "-1024 bytes of input, got " + len);
  const num4 = isLE3 ? bytesToNumberLE(key) : bytesToNumberBE(key);
  const reduced = mod(num4, fieldOrder - _1n2) + _1n2;
  return isLE3 ? numberToBytesLE(reduced, fieldLen) : numberToBytesBE(reduced, fieldLen);
}

// node_modules/@noble/curves/node_modules/@noble/hashes/esm/_md.js
function setBigUint64(view, byteOffset, value, isLE3) {
  if (typeof view.setBigUint64 === "function")
    return view.setBigUint64(byteOffset, value, isLE3);
  const _32n3 = BigInt(32);
  const _u32_max = BigInt(4294967295);
  const wh = Number(value >> _32n3 & _u32_max);
  const wl = Number(value & _u32_max);
  const h = isLE3 ? 4 : 0;
  const l = isLE3 ? 0 : 4;
  view.setUint32(byteOffset + h, wh, isLE3);
  view.setUint32(byteOffset + l, wl, isLE3);
}
function Chi(a, b, c) {
  return a & b ^ ~a & c;
}
function Maj(a, b, c) {
  return a & b ^ a & c ^ b & c;
}
var HashMD = class extends Hash {
  constructor(blockLen, outputLen, padOffset, isLE3) {
    super();
    this.finished = false;
    this.length = 0;
    this.pos = 0;
    this.destroyed = false;
    this.blockLen = blockLen;
    this.outputLen = outputLen;
    this.padOffset = padOffset;
    this.isLE = isLE3;
    this.buffer = new Uint8Array(blockLen);
    this.view = createView(this.buffer);
  }
  update(data) {
    aexists(this);
    data = toBytes(data);
    abytes(data);
    const { view, buffer, blockLen } = this;
    const len = data.length;
    for (let pos = 0; pos < len; ) {
      const take = Math.min(blockLen - this.pos, len - pos);
      if (take === blockLen) {
        const dataView = createView(data);
        for (; blockLen <= len - pos; pos += blockLen)
          this.process(dataView, pos);
        continue;
      }
      buffer.set(data.subarray(pos, pos + take), this.pos);
      this.pos += take;
      pos += take;
      if (this.pos === blockLen) {
        this.process(view, 0);
        this.pos = 0;
      }
    }
    this.length += data.length;
    this.roundClean();
    return this;
  }
  digestInto(out) {
    aexists(this);
    aoutput(out, this);
    this.finished = true;
    const { buffer, view, blockLen, isLE: isLE3 } = this;
    let { pos } = this;
    buffer[pos++] = 128;
    clean(this.buffer.subarray(pos));
    if (this.padOffset > blockLen - pos) {
      this.process(view, 0);
      pos = 0;
    }
    for (let i = pos; i < blockLen; i++)
      buffer[i] = 0;
    setBigUint64(view, blockLen - 8, BigInt(this.length * 8), isLE3);
    this.process(view, 0);
    const oview = createView(out);
    const len = this.outputLen;
    if (len % 4)
      throw new Error("_sha2: outputLen should be aligned to 32bit");
    const outLen = len / 4;
    const state = this.get();
    if (outLen > state.length)
      throw new Error("_sha2: outputLen bigger than state");
    for (let i = 0; i < outLen; i++)
      oview.setUint32(4 * i, state[i], isLE3);
  }
  digest() {
    const { buffer, outputLen } = this;
    this.digestInto(buffer);
    const res = buffer.slice(0, outputLen);
    this.destroy();
    return res;
  }
  _cloneInto(to) {
    to || (to = new this.constructor());
    to.set(...this.get());
    const { blockLen, buffer, length: length2, finished, destroyed, pos } = this;
    to.destroyed = destroyed;
    to.finished = finished;
    to.length = length2;
    to.pos = pos;
    if (length2 % blockLen)
      to.buffer.set(buffer);
    return to;
  }
  clone() {
    return this._cloneInto();
  }
};
var SHA256_IV = /* @__PURE__ */ Uint32Array.from([
  1779033703,
  3144134277,
  1013904242,
  2773480762,
  1359893119,
  2600822924,
  528734635,
  1541459225
]);

// node_modules/@noble/curves/node_modules/@noble/hashes/esm/sha2.js
var SHA256_K = /* @__PURE__ */ Uint32Array.from([
  1116352408,
  1899447441,
  3049323471,
  3921009573,
  961987163,
  1508970993,
  2453635748,
  2870763221,
  3624381080,
  310598401,
  607225278,
  1426881987,
  1925078388,
  2162078206,
  2614888103,
  3248222580,
  3835390401,
  4022224774,
  264347078,
  604807628,
  770255983,
  1249150122,
  1555081692,
  1996064986,
  2554220882,
  2821834349,
  2952996808,
  3210313671,
  3336571891,
  3584528711,
  113926993,
  338241895,
  666307205,
  773529912,
  1294757372,
  1396182291,
  1695183700,
  1986661051,
  2177026350,
  2456956037,
  2730485921,
  2820302411,
  3259730800,
  3345764771,
  3516065817,
  3600352804,
  4094571909,
  275423344,
  430227734,
  506948616,
  659060556,
  883997877,
  958139571,
  1322822218,
  1537002063,
  1747873779,
  1955562222,
  2024104815,
  2227730452,
  2361852424,
  2428436474,
  2756734187,
  3204031479,
  3329325298
]);
var SHA256_W = /* @__PURE__ */ new Uint32Array(64);
var SHA256 = class extends HashMD {
  constructor(outputLen = 32) {
    super(64, outputLen, 8, false);
    this.A = SHA256_IV[0] | 0;
    this.B = SHA256_IV[1] | 0;
    this.C = SHA256_IV[2] | 0;
    this.D = SHA256_IV[3] | 0;
    this.E = SHA256_IV[4] | 0;
    this.F = SHA256_IV[5] | 0;
    this.G = SHA256_IV[6] | 0;
    this.H = SHA256_IV[7] | 0;
  }
  get() {
    const { A, B: B2, C, D, E, F, G, H } = this;
    return [A, B2, C, D, E, F, G, H];
  }
  // prettier-ignore
  set(A, B2, C, D, E, F, G, H) {
    this.A = A | 0;
    this.B = B2 | 0;
    this.C = C | 0;
    this.D = D | 0;
    this.E = E | 0;
    this.F = F | 0;
    this.G = G | 0;
    this.H = H | 0;
  }
  process(view, offset) {
    for (let i = 0; i < 16; i++, offset += 4)
      SHA256_W[i] = view.getUint32(offset, false);
    for (let i = 16; i < 64; i++) {
      const W15 = SHA256_W[i - 15];
      const W2 = SHA256_W[i - 2];
      const s0 = rotr(W15, 7) ^ rotr(W15, 18) ^ W15 >>> 3;
      const s1 = rotr(W2, 17) ^ rotr(W2, 19) ^ W2 >>> 10;
      SHA256_W[i] = s1 + SHA256_W[i - 7] + s0 + SHA256_W[i - 16] | 0;
    }
    let { A, B: B2, C, D, E, F, G, H } = this;
    for (let i = 0; i < 64; i++) {
      const sigma1 = rotr(E, 6) ^ rotr(E, 11) ^ rotr(E, 25);
      const T1 = H + sigma1 + Chi(E, F, G) + SHA256_K[i] + SHA256_W[i] | 0;
      const sigma0 = rotr(A, 2) ^ rotr(A, 13) ^ rotr(A, 22);
      const T2 = sigma0 + Maj(A, B2, C) | 0;
      H = G;
      G = F;
      F = E;
      E = D + T1 | 0;
      D = C;
      C = B2;
      B2 = A;
      A = T1 + T2 | 0;
    }
    A = A + this.A | 0;
    B2 = B2 + this.B | 0;
    C = C + this.C | 0;
    D = D + this.D | 0;
    E = E + this.E | 0;
    F = F + this.F | 0;
    G = G + this.G | 0;
    H = H + this.H | 0;
    this.set(A, B2, C, D, E, F, G, H);
  }
  roundClean() {
    clean(SHA256_W);
  }
  destroy() {
    this.set(0, 0, 0, 0, 0, 0, 0, 0);
    clean(this.buffer);
  }
};
var sha256 = /* @__PURE__ */ createHasher(() => new SHA256());

// node_modules/@noble/curves/node_modules/@noble/hashes/esm/hmac.js
var HMAC = class extends Hash {
  constructor(hash, _key) {
    super();
    this.finished = false;
    this.destroyed = false;
    ahash(hash);
    const key = toBytes(_key);
    this.iHash = hash.create();
    if (typeof this.iHash.update !== "function")
      throw new Error("Expected instance of class which extends utils.Hash");
    this.blockLen = this.iHash.blockLen;
    this.outputLen = this.iHash.outputLen;
    const blockLen = this.blockLen;
    const pad2 = new Uint8Array(blockLen);
    pad2.set(key.length > blockLen ? hash.create().update(key).digest() : key);
    for (let i = 0; i < pad2.length; i++)
      pad2[i] ^= 54;
    this.iHash.update(pad2);
    this.oHash = hash.create();
    for (let i = 0; i < pad2.length; i++)
      pad2[i] ^= 54 ^ 92;
    this.oHash.update(pad2);
    clean(pad2);
  }
  update(buf) {
    aexists(this);
    this.iHash.update(buf);
    return this;
  }
  digestInto(out) {
    aexists(this);
    abytes(out, this.outputLen);
    this.finished = true;
    this.iHash.digestInto(out);
    this.oHash.update(out);
    this.oHash.digestInto(out);
    this.destroy();
  }
  digest() {
    const out = new Uint8Array(this.oHash.outputLen);
    this.digestInto(out);
    return out;
  }
  _cloneInto(to) {
    to || (to = Object.create(Object.getPrototypeOf(this), {}));
    const { oHash, iHash, finished, destroyed, blockLen, outputLen } = this;
    to = to;
    to.finished = finished;
    to.destroyed = destroyed;
    to.blockLen = blockLen;
    to.outputLen = outputLen;
    to.oHash = oHash._cloneInto(to.oHash);
    to.iHash = iHash._cloneInto(to.iHash);
    return to;
  }
  clone() {
    return this._cloneInto();
  }
  destroy() {
    this.destroyed = true;
    this.oHash.destroy();
    this.iHash.destroy();
  }
};
var hmac = (hash, key, message) => new HMAC(hash, key).update(message).digest();
hmac.create = (hash, key) => new HMAC(hash, key);

// node_modules/@noble/curves/esm/abstract/curve.js
var _0n3 = BigInt(0);
var _1n3 = BigInt(1);
function constTimeNegate(condition, item) {
  const neg = item.negate();
  return condition ? neg : item;
}
function validateW(W, bits) {
  if (!Number.isSafeInteger(W) || W <= 0 || W > bits)
    throw new Error("invalid window size, expected [1.." + bits + "], got W=" + W);
}
function calcWOpts(W, scalarBits) {
  validateW(W, scalarBits);
  const windows = Math.ceil(scalarBits / W) + 1;
  const windowSize = 2 ** (W - 1);
  const maxNumber = 2 ** W;
  const mask = bitMask(W);
  const shiftBy = BigInt(W);
  return { windows, windowSize, mask, maxNumber, shiftBy };
}
function calcOffsets(n, window, wOpts) {
  const { windowSize, mask, maxNumber, shiftBy } = wOpts;
  let wbits = Number(n & mask);
  let nextN = n >> shiftBy;
  if (wbits > windowSize) {
    wbits -= maxNumber;
    nextN += _1n3;
  }
  const offsetStart = window * windowSize;
  const offset = offsetStart + Math.abs(wbits) - 1;
  const isZero = wbits === 0;
  const isNeg = wbits < 0;
  const isNegF = window % 2 !== 0;
  const offsetF = offsetStart;
  return { nextN, offset, isZero, isNeg, isNegF, offsetF };
}
function validateMSMPoints(points, c) {
  if (!Array.isArray(points))
    throw new Error("array expected");
  points.forEach((p, i) => {
    if (!(p instanceof c))
      throw new Error("invalid point at index " + i);
  });
}
function validateMSMScalars(scalars, field) {
  if (!Array.isArray(scalars))
    throw new Error("array of scalars expected");
  scalars.forEach((s, i) => {
    if (!field.isValid(s))
      throw new Error("invalid scalar at index " + i);
  });
}
var pointPrecomputes = /* @__PURE__ */ new WeakMap();
var pointWindowSizes = /* @__PURE__ */ new WeakMap();
function getW(P) {
  return pointWindowSizes.get(P) || 1;
}
function wNAF(c, bits) {
  return {
    constTimeNegate,
    hasPrecomputes(elm) {
      return getW(elm) !== 1;
    },
    // non-const time multiplication ladder
    unsafeLadder(elm, n, p = c.ZERO) {
      let d = elm;
      while (n > _0n3) {
        if (n & _1n3)
          p = p.add(d);
        d = d.double();
        n >>= _1n3;
      }
      return p;
    },
    /**
     * Creates a wNAF precomputation window. Used for caching.
     * Default window size is set by `utils.precompute()` and is equal to 8.
     * Number of precomputed points depends on the curve size:
     * 2^(𝑊−1) * (Math.ceil(𝑛 / 𝑊) + 1), where:
     * - 𝑊 is the window size
     * - 𝑛 is the bitlength of the curve order.
     * For a 256-bit curve and window size 8, the number of precomputed points is 128 * 33 = 4224.
     * @param elm Point instance
     * @param W window size
     * @returns precomputed point tables flattened to a single array
     */
    precomputeWindow(elm, W) {
      const { windows, windowSize } = calcWOpts(W, bits);
      const points = [];
      let p = elm;
      let base = p;
      for (let window = 0; window < windows; window++) {
        base = p;
        points.push(base);
        for (let i = 1; i < windowSize; i++) {
          base = base.add(p);
          points.push(base);
        }
        p = base.double();
      }
      return points;
    },
    /**
     * Implements ec multiplication using precomputed tables and w-ary non-adjacent form.
     * @param W window size
     * @param precomputes precomputed tables
     * @param n scalar (we don't check here, but should be less than curve order)
     * @returns real and fake (for const-time) points
     */
    wNAF(W, precomputes, n) {
      let p = c.ZERO;
      let f = c.BASE;
      const wo = calcWOpts(W, bits);
      for (let window = 0; window < wo.windows; window++) {
        const { nextN, offset, isZero, isNeg, isNegF, offsetF } = calcOffsets(n, window, wo);
        n = nextN;
        if (isZero) {
          f = f.add(constTimeNegate(isNegF, precomputes[offsetF]));
        } else {
          p = p.add(constTimeNegate(isNeg, precomputes[offset]));
        }
      }
      return { p, f };
    },
    /**
     * Implements ec unsafe (non const-time) multiplication using precomputed tables and w-ary non-adjacent form.
     * @param W window size
     * @param precomputes precomputed tables
     * @param n scalar (we don't check here, but should be less than curve order)
     * @param acc accumulator point to add result of multiplication
     * @returns point
     */
    wNAFUnsafe(W, precomputes, n, acc = c.ZERO) {
      const wo = calcWOpts(W, bits);
      for (let window = 0; window < wo.windows; window++) {
        if (n === _0n3)
          break;
        const { nextN, offset, isZero, isNeg } = calcOffsets(n, window, wo);
        n = nextN;
        if (isZero) {
          continue;
        } else {
          const item = precomputes[offset];
          acc = acc.add(isNeg ? item.negate() : item);
        }
      }
      return acc;
    },
    getPrecomputes(W, P, transform2) {
      let comp = pointPrecomputes.get(P);
      if (!comp) {
        comp = this.precomputeWindow(P, W);
        if (W !== 1)
          pointPrecomputes.set(P, transform2(comp));
      }
      return comp;
    },
    wNAFCached(P, n, transform2) {
      const W = getW(P);
      return this.wNAF(W, this.getPrecomputes(W, P, transform2), n);
    },
    wNAFCachedUnsafe(P, n, transform2, prev) {
      const W = getW(P);
      if (W === 1)
        return this.unsafeLadder(P, n, prev);
      return this.wNAFUnsafe(W, this.getPrecomputes(W, P, transform2), n, prev);
    },
    // We calculate precomputes for elliptic curve point multiplication
    // using windowed method. This specifies window size and
    // stores precomputed values. Usually only base point would be precomputed.
    setWindowSize(P, W) {
      validateW(W, bits);
      pointWindowSizes.set(P, W);
      pointPrecomputes.delete(P);
    }
  };
}
function pippenger(c, fieldN, points, scalars) {
  validateMSMPoints(points, c);
  validateMSMScalars(scalars, fieldN);
  const plength = points.length;
  const slength = scalars.length;
  if (plength !== slength)
    throw new Error("arrays of points and scalars must have equal length");
  const zero = c.ZERO;
  const wbits = bitLen(BigInt(plength));
  let windowSize = 1;
  if (wbits > 12)
    windowSize = wbits - 3;
  else if (wbits > 4)
    windowSize = wbits - 2;
  else if (wbits > 0)
    windowSize = 2;
  const MASK = bitMask(windowSize);
  const buckets = new Array(Number(MASK) + 1).fill(zero);
  const lastBits = Math.floor((fieldN.BITS - 1) / windowSize) * windowSize;
  let sum = zero;
  for (let i = lastBits; i >= 0; i -= windowSize) {
    buckets.fill(zero);
    for (let j = 0; j < slength; j++) {
      const scalar = scalars[j];
      const wbits2 = Number(scalar >> BigInt(i) & MASK);
      buckets[wbits2] = buckets[wbits2].add(points[j]);
    }
    let resI = zero;
    for (let j = buckets.length - 1, sumI = zero; j > 0; j--) {
      sumI = sumI.add(buckets[j]);
      resI = resI.add(sumI);
    }
    sum = sum.add(resI);
    if (i !== 0)
      for (let j = 0; j < windowSize; j++)
        sum = sum.double();
  }
  return sum;
}
function validateBasic(curve) {
  validateField(curve.Fp);
  validateObject(curve, {
    n: "bigint",
    h: "bigint",
    Gx: "field",
    Gy: "field"
  }, {
    nBitLength: "isSafeInteger",
    nByteLength: "isSafeInteger"
  });
  return Object.freeze({
    ...nLength(curve.n, curve.nBitLength),
    ...curve,
    ...{ p: curve.Fp.ORDER }
  });
}

// node_modules/@noble/curves/esm/abstract/weierstrass.js
function validateSigVerOpts(opts) {
  if (opts.lowS !== void 0)
    abool("lowS", opts.lowS);
  if (opts.prehash !== void 0)
    abool("prehash", opts.prehash);
}
function validatePointOpts(curve) {
  const opts = validateBasic(curve);
  validateObject(opts, {
    a: "field",
    b: "field"
  }, {
    allowInfinityPoint: "boolean",
    allowedPrivateKeyLengths: "array",
    clearCofactor: "function",
    fromBytes: "function",
    isTorsionFree: "function",
    toBytes: "function",
    wrapPrivateKey: "boolean"
  });
  const { endo, Fp, a } = opts;
  if (endo) {
    if (!Fp.eql(a, Fp.ZERO)) {
      throw new Error("invalid endo: CURVE.a must be 0");
    }
    if (typeof endo !== "object" || typeof endo.beta !== "bigint" || typeof endo.splitScalar !== "function") {
      throw new Error('invalid endo: expected "beta": bigint and "splitScalar": function');
    }
  }
  return Object.freeze({ ...opts });
}
var DERErr = class extends Error {
  constructor(m = "") {
    super(m);
  }
};
var DER = {
  // asn.1 DER encoding utils
  Err: DERErr,
  // Basic building block is TLV (Tag-Length-Value)
  _tlv: {
    encode: (tag, data) => {
      const { Err: E } = DER;
      if (tag < 0 || tag > 256)
        throw new E("tlv.encode: wrong tag");
      if (data.length & 1)
        throw new E("tlv.encode: unpadded data");
      const dataLen = data.length / 2;
      const len = numberToHexUnpadded(dataLen);
      if (len.length / 2 & 128)
        throw new E("tlv.encode: long form length too big");
      const lenLen = dataLen > 127 ? numberToHexUnpadded(len.length / 2 | 128) : "";
      const t = numberToHexUnpadded(tag);
      return t + lenLen + len + data;
    },
    // v - value, l - left bytes (unparsed)
    decode(tag, data) {
      const { Err: E } = DER;
      let pos = 0;
      if (tag < 0 || tag > 256)
        throw new E("tlv.encode: wrong tag");
      if (data.length < 2 || data[pos++] !== tag)
        throw new E("tlv.decode: wrong tlv");
      const first = data[pos++];
      const isLong = !!(first & 128);
      let length2 = 0;
      if (!isLong)
        length2 = first;
      else {
        const lenLen = first & 127;
        if (!lenLen)
          throw new E("tlv.decode(long): indefinite length not supported");
        if (lenLen > 4)
          throw new E("tlv.decode(long): byte length is too big");
        const lengthBytes = data.subarray(pos, pos + lenLen);
        if (lengthBytes.length !== lenLen)
          throw new E("tlv.decode: length bytes not complete");
        if (lengthBytes[0] === 0)
          throw new E("tlv.decode(long): zero leftmost byte");
        for (const b of lengthBytes)
          length2 = length2 << 8 | b;
        pos += lenLen;
        if (length2 < 128)
          throw new E("tlv.decode(long): not minimal encoding");
      }
      const v = data.subarray(pos, pos + length2);
      if (v.length !== length2)
        throw new E("tlv.decode: wrong value length");
      return { v, l: data.subarray(pos + length2) };
    }
  },
  // https://crypto.stackexchange.com/a/57734 Leftmost bit of first byte is 'negative' flag,
  // since we always use positive integers here. It must always be empty:
  // - add zero byte if exists
  // - if next byte doesn't have a flag, leading zero is not allowed (minimal encoding)
  _int: {
    encode(num4) {
      const { Err: E } = DER;
      if (num4 < _0n4)
        throw new E("integer: negative integers are not allowed");
      let hex = numberToHexUnpadded(num4);
      if (Number.parseInt(hex[0], 16) & 8)
        hex = "00" + hex;
      if (hex.length & 1)
        throw new E("unexpected DER parsing assertion: unpadded hex");
      return hex;
    },
    decode(data) {
      const { Err: E } = DER;
      if (data[0] & 128)
        throw new E("invalid signature integer: negative");
      if (data[0] === 0 && !(data[1] & 128))
        throw new E("invalid signature integer: unnecessary leading zero");
      return bytesToNumberBE(data);
    }
  },
  toSig(hex) {
    const { Err: E, _int: int, _tlv: tlv } = DER;
    const data = ensureBytes("signature", hex);
    const { v: seqBytes, l: seqLeftBytes } = tlv.decode(48, data);
    if (seqLeftBytes.length)
      throw new E("invalid signature: left bytes after parsing");
    const { v: rBytes, l: rLeftBytes } = tlv.decode(2, seqBytes);
    const { v: sBytes, l: sLeftBytes } = tlv.decode(2, rLeftBytes);
    if (sLeftBytes.length)
      throw new E("invalid signature: left bytes after parsing");
    return { r: int.decode(rBytes), s: int.decode(sBytes) };
  },
  hexFromSig(sig) {
    const { _tlv: tlv, _int: int } = DER;
    const rs = tlv.encode(2, int.encode(sig.r));
    const ss = tlv.encode(2, int.encode(sig.s));
    const seq = rs + ss;
    return tlv.encode(48, seq);
  }
};
function numToSizedHex(num4, size2) {
  return bytesToHex(numberToBytesBE(num4, size2));
}
var _0n4 = BigInt(0);
var _1n4 = BigInt(1);
var _2n2 = BigInt(2);
var _3n2 = BigInt(3);
var _4n2 = BigInt(4);
function weierstrassPoints(opts) {
  const CURVE = validatePointOpts(opts);
  const { Fp } = CURVE;
  const Fn = Field(CURVE.n, CURVE.nBitLength);
  const toBytes4 = CURVE.toBytes || ((_c, point, _isCompressed) => {
    const a = point.toAffine();
    return concatBytes2(Uint8Array.from([4]), Fp.toBytes(a.x), Fp.toBytes(a.y));
  });
  const fromBytes = CURVE.fromBytes || ((bytes) => {
    const tail = bytes.subarray(1);
    const x = Fp.fromBytes(tail.subarray(0, Fp.BYTES));
    const y = Fp.fromBytes(tail.subarray(Fp.BYTES, 2 * Fp.BYTES));
    return { x, y };
  });
  function weierstrassEquation(x) {
    const { a, b } = CURVE;
    const x2 = Fp.sqr(x);
    const x3 = Fp.mul(x2, x);
    return Fp.add(Fp.add(x3, Fp.mul(x, a)), b);
  }
  function isValidXY(x, y) {
    const left2 = Fp.sqr(y);
    const right = weierstrassEquation(x);
    return Fp.eql(left2, right);
  }
  if (!isValidXY(CURVE.Gx, CURVE.Gy))
    throw new Error("bad curve params: generator point");
  const _4a3 = Fp.mul(Fp.pow(CURVE.a, _3n2), _4n2);
  const _27b2 = Fp.mul(Fp.sqr(CURVE.b), BigInt(27));
  if (Fp.is0(Fp.add(_4a3, _27b2)))
    throw new Error("bad curve params: a or b");
  function isWithinCurveOrder(num4) {
    return inRange(num4, _1n4, CURVE.n);
  }
  function normPrivateKeyToScalar(key) {
    const { allowedPrivateKeyLengths: lengths, nByteLength, wrapPrivateKey, n: N } = CURVE;
    if (lengths && typeof key !== "bigint") {
      if (isBytes2(key))
        key = bytesToHex(key);
      if (typeof key !== "string" || !lengths.includes(key.length))
        throw new Error("invalid private key");
      key = key.padStart(nByteLength * 2, "0");
    }
    let num4;
    try {
      num4 = typeof key === "bigint" ? key : bytesToNumberBE(ensureBytes("private key", key, nByteLength));
    } catch (error) {
      throw new Error("invalid private key, expected hex or " + nByteLength + " bytes, got " + typeof key);
    }
    if (wrapPrivateKey)
      num4 = mod(num4, N);
    aInRange("private key", num4, _1n4, N);
    return num4;
  }
  function aprjpoint(other) {
    if (!(other instanceof Point))
      throw new Error("ProjectivePoint expected");
  }
  const toAffineMemo = memoized((p, iz) => {
    const { px: x, py: y, pz: z } = p;
    if (Fp.eql(z, Fp.ONE))
      return { x, y };
    const is0 = p.is0();
    if (iz == null)
      iz = is0 ? Fp.ONE : Fp.inv(z);
    const ax = Fp.mul(x, iz);
    const ay = Fp.mul(y, iz);
    const zz = Fp.mul(z, iz);
    if (is0)
      return { x: Fp.ZERO, y: Fp.ZERO };
    if (!Fp.eql(zz, Fp.ONE))
      throw new Error("invZ was invalid");
    return { x: ax, y: ay };
  });
  const assertValidMemo = memoized((p) => {
    if (p.is0()) {
      if (CURVE.allowInfinityPoint && !Fp.is0(p.py))
        return;
      throw new Error("bad point: ZERO");
    }
    const { x, y } = p.toAffine();
    if (!Fp.isValid(x) || !Fp.isValid(y))
      throw new Error("bad point: x or y not FE");
    if (!isValidXY(x, y))
      throw new Error("bad point: equation left != right");
    if (!p.isTorsionFree())
      throw new Error("bad point: not in prime-order subgroup");
    return true;
  });
  class Point {
    constructor(px, py, pz) {
      if (px == null || !Fp.isValid(px))
        throw new Error("x required");
      if (py == null || !Fp.isValid(py) || Fp.is0(py))
        throw new Error("y required");
      if (pz == null || !Fp.isValid(pz))
        throw new Error("z required");
      this.px = px;
      this.py = py;
      this.pz = pz;
      Object.freeze(this);
    }
    // Does not validate if the point is on-curve.
    // Use fromHex instead, or call assertValidity() later.
    static fromAffine(p) {
      const { x, y } = p || {};
      if (!p || !Fp.isValid(x) || !Fp.isValid(y))
        throw new Error("invalid affine point");
      if (p instanceof Point)
        throw new Error("projective point not allowed");
      const is0 = (i) => Fp.eql(i, Fp.ZERO);
      if (is0(x) && is0(y))
        return Point.ZERO;
      return new Point(x, y, Fp.ONE);
    }
    get x() {
      return this.toAffine().x;
    }
    get y() {
      return this.toAffine().y;
    }
    /**
     * Takes a bunch of Projective Points but executes only one
     * inversion on all of them. Inversion is very slow operation,
     * so this improves performance massively.
     * Optimization: converts a list of projective points to a list of identical points with Z=1.
     */
    static normalizeZ(points) {
      const toInv = FpInvertBatch(Fp, points.map((p) => p.pz));
      return points.map((p, i) => p.toAffine(toInv[i])).map(Point.fromAffine);
    }
    /**
     * Converts hash string or Uint8Array to Point.
     * @param hex short/long ECDSA hex
     */
    static fromHex(hex) {
      const P = Point.fromAffine(fromBytes(ensureBytes("pointHex", hex)));
      P.assertValidity();
      return P;
    }
    // Multiplies generator point by privateKey.
    static fromPrivateKey(privateKey) {
      return Point.BASE.multiply(normPrivateKeyToScalar(privateKey));
    }
    // Multiscalar Multiplication
    static msm(points, scalars) {
      return pippenger(Point, Fn, points, scalars);
    }
    // "Private method", don't use it directly
    _setWindowSize(windowSize) {
      wnaf.setWindowSize(this, windowSize);
    }
    // A point on curve is valid if it conforms to equation.
    assertValidity() {
      assertValidMemo(this);
    }
    hasEvenY() {
      const { y } = this.toAffine();
      if (Fp.isOdd)
        return !Fp.isOdd(y);
      throw new Error("Field doesn't support isOdd");
    }
    /**
     * Compare one point to another.
     */
    equals(other) {
      aprjpoint(other);
      const { px: X1, py: Y1, pz: Z1 } = this;
      const { px: X2, py: Y2, pz: Z2 } = other;
      const U1 = Fp.eql(Fp.mul(X1, Z2), Fp.mul(X2, Z1));
      const U2 = Fp.eql(Fp.mul(Y1, Z2), Fp.mul(Y2, Z1));
      return U1 && U2;
    }
    /**
     * Flips point to one corresponding to (x, -y) in Affine coordinates.
     */
    negate() {
      return new Point(this.px, Fp.neg(this.py), this.pz);
    }
    // Renes-Costello-Batina exception-free doubling formula.
    // There is 30% faster Jacobian formula, but it is not complete.
    // https://eprint.iacr.org/2015/1060, algorithm 3
    // Cost: 8M + 3S + 3*a + 2*b3 + 15add.
    double() {
      const { a, b } = CURVE;
      const b3 = Fp.mul(b, _3n2);
      const { px: X1, py: Y1, pz: Z1 } = this;
      let X3 = Fp.ZERO, Y3 = Fp.ZERO, Z3 = Fp.ZERO;
      let t0 = Fp.mul(X1, X1);
      let t1 = Fp.mul(Y1, Y1);
      let t2 = Fp.mul(Z1, Z1);
      let t3 = Fp.mul(X1, Y1);
      t3 = Fp.add(t3, t3);
      Z3 = Fp.mul(X1, Z1);
      Z3 = Fp.add(Z3, Z3);
      X3 = Fp.mul(a, Z3);
      Y3 = Fp.mul(b3, t2);
      Y3 = Fp.add(X3, Y3);
      X3 = Fp.sub(t1, Y3);
      Y3 = Fp.add(t1, Y3);
      Y3 = Fp.mul(X3, Y3);
      X3 = Fp.mul(t3, X3);
      Z3 = Fp.mul(b3, Z3);
      t2 = Fp.mul(a, t2);
      t3 = Fp.sub(t0, t2);
      t3 = Fp.mul(a, t3);
      t3 = Fp.add(t3, Z3);
      Z3 = Fp.add(t0, t0);
      t0 = Fp.add(Z3, t0);
      t0 = Fp.add(t0, t2);
      t0 = Fp.mul(t0, t3);
      Y3 = Fp.add(Y3, t0);
      t2 = Fp.mul(Y1, Z1);
      t2 = Fp.add(t2, t2);
      t0 = Fp.mul(t2, t3);
      X3 = Fp.sub(X3, t0);
      Z3 = Fp.mul(t2, t1);
      Z3 = Fp.add(Z3, Z3);
      Z3 = Fp.add(Z3, Z3);
      return new Point(X3, Y3, Z3);
    }
    // Renes-Costello-Batina exception-free addition formula.
    // There is 30% faster Jacobian formula, but it is not complete.
    // https://eprint.iacr.org/2015/1060, algorithm 1
    // Cost: 12M + 0S + 3*a + 3*b3 + 23add.
    add(other) {
      aprjpoint(other);
      const { px: X1, py: Y1, pz: Z1 } = this;
      const { px: X2, py: Y2, pz: Z2 } = other;
      let X3 = Fp.ZERO, Y3 = Fp.ZERO, Z3 = Fp.ZERO;
      const a = CURVE.a;
      const b3 = Fp.mul(CURVE.b, _3n2);
      let t0 = Fp.mul(X1, X2);
      let t1 = Fp.mul(Y1, Y2);
      let t2 = Fp.mul(Z1, Z2);
      let t3 = Fp.add(X1, Y1);
      let t4 = Fp.add(X2, Y2);
      t3 = Fp.mul(t3, t4);
      t4 = Fp.add(t0, t1);
      t3 = Fp.sub(t3, t4);
      t4 = Fp.add(X1, Z1);
      let t5 = Fp.add(X2, Z2);
      t4 = Fp.mul(t4, t5);
      t5 = Fp.add(t0, t2);
      t4 = Fp.sub(t4, t5);
      t5 = Fp.add(Y1, Z1);
      X3 = Fp.add(Y2, Z2);
      t5 = Fp.mul(t5, X3);
      X3 = Fp.add(t1, t2);
      t5 = Fp.sub(t5, X3);
      Z3 = Fp.mul(a, t4);
      X3 = Fp.mul(b3, t2);
      Z3 = Fp.add(X3, Z3);
      X3 = Fp.sub(t1, Z3);
      Z3 = Fp.add(t1, Z3);
      Y3 = Fp.mul(X3, Z3);
      t1 = Fp.add(t0, t0);
      t1 = Fp.add(t1, t0);
      t2 = Fp.mul(a, t2);
      t4 = Fp.mul(b3, t4);
      t1 = Fp.add(t1, t2);
      t2 = Fp.sub(t0, t2);
      t2 = Fp.mul(a, t2);
      t4 = Fp.add(t4, t2);
      t0 = Fp.mul(t1, t4);
      Y3 = Fp.add(Y3, t0);
      t0 = Fp.mul(t5, t4);
      X3 = Fp.mul(t3, X3);
      X3 = Fp.sub(X3, t0);
      t0 = Fp.mul(t3, t1);
      Z3 = Fp.mul(t5, Z3);
      Z3 = Fp.add(Z3, t0);
      return new Point(X3, Y3, Z3);
    }
    subtract(other) {
      return this.add(other.negate());
    }
    is0() {
      return this.equals(Point.ZERO);
    }
    wNAF(n) {
      return wnaf.wNAFCached(this, n, Point.normalizeZ);
    }
    /**
     * Non-constant-time multiplication. Uses double-and-add algorithm.
     * It's faster, but should only be used when you don't care about
     * an exposed private key e.g. sig verification, which works over *public* keys.
     */
    multiplyUnsafe(sc) {
      const { endo: endo2, n: N } = CURVE;
      aInRange("scalar", sc, _0n4, N);
      const I = Point.ZERO;
      if (sc === _0n4)
        return I;
      if (this.is0() || sc === _1n4)
        return this;
      if (!endo2 || wnaf.hasPrecomputes(this))
        return wnaf.wNAFCachedUnsafe(this, sc, Point.normalizeZ);
      let { k1neg, k1, k2neg, k2 } = endo2.splitScalar(sc);
      let k1p = I;
      let k2p = I;
      let d = this;
      while (k1 > _0n4 || k2 > _0n4) {
        if (k1 & _1n4)
          k1p = k1p.add(d);
        if (k2 & _1n4)
          k2p = k2p.add(d);
        d = d.double();
        k1 >>= _1n4;
        k2 >>= _1n4;
      }
      if (k1neg)
        k1p = k1p.negate();
      if (k2neg)
        k2p = k2p.negate();
      k2p = new Point(Fp.mul(k2p.px, endo2.beta), k2p.py, k2p.pz);
      return k1p.add(k2p);
    }
    /**
     * Constant time multiplication.
     * Uses wNAF method. Windowed method may be 10% faster,
     * but takes 2x longer to generate and consumes 2x memory.
     * Uses precomputes when available.
     * Uses endomorphism for Koblitz curves.
     * @param scalar by which the point would be multiplied
     * @returns New point
     */
    multiply(scalar) {
      const { endo: endo2, n: N } = CURVE;
      aInRange("scalar", scalar, _1n4, N);
      let point, fake;
      if (endo2) {
        const { k1neg, k1, k2neg, k2 } = endo2.splitScalar(scalar);
        let { p: k1p, f: f1p } = this.wNAF(k1);
        let { p: k2p, f: f2p } = this.wNAF(k2);
        k1p = wnaf.constTimeNegate(k1neg, k1p);
        k2p = wnaf.constTimeNegate(k2neg, k2p);
        k2p = new Point(Fp.mul(k2p.px, endo2.beta), k2p.py, k2p.pz);
        point = k1p.add(k2p);
        fake = f1p.add(f2p);
      } else {
        const { p, f } = this.wNAF(scalar);
        point = p;
        fake = f;
      }
      return Point.normalizeZ([point, fake])[0];
    }
    /**
     * Efficiently calculate `aP + bQ`. Unsafe, can expose private key, if used incorrectly.
     * Not using Strauss-Shamir trick: precomputation tables are faster.
     * The trick could be useful if both P and Q are not G (not in our case).
     * @returns non-zero affine point
     */
    multiplyAndAddUnsafe(Q, a, b) {
      const G = Point.BASE;
      const mul = (P, a2) => a2 === _0n4 || a2 === _1n4 || !P.equals(G) ? P.multiplyUnsafe(a2) : P.multiply(a2);
      const sum = mul(this, a).add(mul(Q, b));
      return sum.is0() ? void 0 : sum;
    }
    // Converts Projective point to affine (x, y) coordinates.
    // Can accept precomputed Z^-1 - for example, from invertBatch.
    // (x, y, z) ∋ (x=x/z, y=y/z)
    toAffine(iz) {
      return toAffineMemo(this, iz);
    }
    isTorsionFree() {
      const { h: cofactor, isTorsionFree } = CURVE;
      if (cofactor === _1n4)
        return true;
      if (isTorsionFree)
        return isTorsionFree(Point, this);
      throw new Error("isTorsionFree() has not been declared for the elliptic curve");
    }
    clearCofactor() {
      const { h: cofactor, clearCofactor } = CURVE;
      if (cofactor === _1n4)
        return this;
      if (clearCofactor)
        return clearCofactor(Point, this);
      return this.multiplyUnsafe(CURVE.h);
    }
    toRawBytes(isCompressed = true) {
      abool("isCompressed", isCompressed);
      this.assertValidity();
      return toBytes4(Point, this, isCompressed);
    }
    toHex(isCompressed = true) {
      abool("isCompressed", isCompressed);
      return bytesToHex(this.toRawBytes(isCompressed));
    }
  }
  Point.BASE = new Point(CURVE.Gx, CURVE.Gy, Fp.ONE);
  Point.ZERO = new Point(Fp.ZERO, Fp.ONE, Fp.ZERO);
  const { endo, nBitLength } = CURVE;
  const wnaf = wNAF(Point, endo ? Math.ceil(nBitLength / 2) : nBitLength);
  return {
    CURVE,
    ProjectivePoint: Point,
    normPrivateKeyToScalar,
    weierstrassEquation,
    isWithinCurveOrder
  };
}
function validateOpts(curve) {
  const opts = validateBasic(curve);
  validateObject(opts, {
    hash: "hash",
    hmac: "function",
    randomBytes: "function"
  }, {
    bits2int: "function",
    bits2int_modN: "function",
    lowS: "boolean"
  });
  return Object.freeze({ lowS: true, ...opts });
}
function weierstrass(curveDef) {
  const CURVE = validateOpts(curveDef);
  const { Fp, n: CURVE_ORDER, nByteLength, nBitLength } = CURVE;
  const compressedLen = Fp.BYTES + 1;
  const uncompressedLen = 2 * Fp.BYTES + 1;
  function modN(a) {
    return mod(a, CURVE_ORDER);
  }
  function invN(a) {
    return invert(a, CURVE_ORDER);
  }
  const { ProjectivePoint: Point, normPrivateKeyToScalar, weierstrassEquation, isWithinCurveOrder } = weierstrassPoints({
    ...CURVE,
    toBytes(_c, point, isCompressed) {
      const a = point.toAffine();
      const x = Fp.toBytes(a.x);
      const cat = concatBytes2;
      abool("isCompressed", isCompressed);
      if (isCompressed) {
        return cat(Uint8Array.from([point.hasEvenY() ? 2 : 3]), x);
      } else {
        return cat(Uint8Array.from([4]), x, Fp.toBytes(a.y));
      }
    },
    fromBytes(bytes) {
      const len = bytes.length;
      const head = bytes[0];
      const tail = bytes.subarray(1);
      if (len === compressedLen && (head === 2 || head === 3)) {
        const x = bytesToNumberBE(tail);
        if (!inRange(x, _1n4, Fp.ORDER))
          throw new Error("Point is not on curve");
        const y2 = weierstrassEquation(x);
        let y;
        try {
          y = Fp.sqrt(y2);
        } catch (sqrtError) {
          const suffix = sqrtError instanceof Error ? ": " + sqrtError.message : "";
          throw new Error("Point is not on curve" + suffix);
        }
        const isYOdd = (y & _1n4) === _1n4;
        const isHeadOdd = (head & 1) === 1;
        if (isHeadOdd !== isYOdd)
          y = Fp.neg(y);
        return { x, y };
      } else if (len === uncompressedLen && head === 4) {
        const x = Fp.fromBytes(tail.subarray(0, Fp.BYTES));
        const y = Fp.fromBytes(tail.subarray(Fp.BYTES, 2 * Fp.BYTES));
        return { x, y };
      } else {
        const cl = compressedLen;
        const ul = uncompressedLen;
        throw new Error("invalid Point, expected length of " + cl + ", or uncompressed " + ul + ", got " + len);
      }
    }
  });
  function isBiggerThanHalfOrder(number2) {
    const HALF = CURVE_ORDER >> _1n4;
    return number2 > HALF;
  }
  function normalizeS(s) {
    return isBiggerThanHalfOrder(s) ? modN(-s) : s;
  }
  const slcNum = (b, from, to) => bytesToNumberBE(b.slice(from, to));
  class Signature {
    constructor(r, s, recovery) {
      aInRange("r", r, _1n4, CURVE_ORDER);
      aInRange("s", s, _1n4, CURVE_ORDER);
      this.r = r;
      this.s = s;
      if (recovery != null)
        this.recovery = recovery;
      Object.freeze(this);
    }
    // pair (bytes of r, bytes of s)
    static fromCompact(hex) {
      const l = nByteLength;
      hex = ensureBytes("compactSignature", hex, l * 2);
      return new Signature(slcNum(hex, 0, l), slcNum(hex, l, 2 * l));
    }
    // DER encoded ECDSA signature
    // https://bitcoin.stackexchange.com/questions/57644/what-are-the-parts-of-a-bitcoin-transaction-input-script
    static fromDER(hex) {
      const { r, s } = DER.toSig(ensureBytes("DER", hex));
      return new Signature(r, s);
    }
    /**
     * @todo remove
     * @deprecated
     */
    assertValidity() {
    }
    addRecoveryBit(recovery) {
      return new Signature(this.r, this.s, recovery);
    }
    recoverPublicKey(msgHash) {
      const { r, s, recovery: rec } = this;
      const h = bits2int_modN(ensureBytes("msgHash", msgHash));
      if (rec == null || ![0, 1, 2, 3].includes(rec))
        throw new Error("recovery id invalid");
      const radj = rec === 2 || rec === 3 ? r + CURVE.n : r;
      if (radj >= Fp.ORDER)
        throw new Error("recovery id 2 or 3 invalid");
      const prefix = (rec & 1) === 0 ? "02" : "03";
      const R = Point.fromHex(prefix + numToSizedHex(radj, Fp.BYTES));
      const ir = invN(radj);
      const u1 = modN(-h * ir);
      const u2 = modN(s * ir);
      const Q = Point.BASE.multiplyAndAddUnsafe(R, u1, u2);
      if (!Q)
        throw new Error("point at infinify");
      Q.assertValidity();
      return Q;
    }
    // Signatures should be low-s, to prevent malleability.
    hasHighS() {
      return isBiggerThanHalfOrder(this.s);
    }
    normalizeS() {
      return this.hasHighS() ? new Signature(this.r, modN(-this.s), this.recovery) : this;
    }
    // DER-encoded
    toDERRawBytes() {
      return hexToBytes(this.toDERHex());
    }
    toDERHex() {
      return DER.hexFromSig(this);
    }
    // padded bytes of r, then padded bytes of s
    toCompactRawBytes() {
      return hexToBytes(this.toCompactHex());
    }
    toCompactHex() {
      const l = nByteLength;
      return numToSizedHex(this.r, l) + numToSizedHex(this.s, l);
    }
  }
  const utils = {
    isValidPrivateKey(privateKey) {
      try {
        normPrivateKeyToScalar(privateKey);
        return true;
      } catch (error) {
        return false;
      }
    },
    normPrivateKeyToScalar,
    /**
     * Produces cryptographically secure private key from random of size
     * (groupLen + ceil(groupLen / 2)) with modulo bias being negligible.
     */
    randomPrivateKey: () => {
      const length2 = getMinHashLength(CURVE.n);
      return mapHashToField(CURVE.randomBytes(length2), CURVE.n);
    },
    /**
     * Creates precompute table for an arbitrary EC point. Makes point "cached".
     * Allows to massively speed-up `point.multiply(scalar)`.
     * @returns cached point
     * @example
     * const fast = utils.precompute(8, ProjectivePoint.fromHex(someonesPubKey));
     * fast.multiply(privKey); // much faster ECDH now
     */
    precompute(windowSize = 8, point = Point.BASE) {
      point._setWindowSize(windowSize);
      point.multiply(BigInt(3));
      return point;
    }
  };
  function getPublicKey(privateKey, isCompressed = true) {
    return Point.fromPrivateKey(privateKey).toRawBytes(isCompressed);
  }
  function isProbPub(item) {
    if (typeof item === "bigint")
      return false;
    if (item instanceof Point)
      return true;
    const arr = ensureBytes("key", item);
    const len = arr.length;
    const fpl = Fp.BYTES;
    const compLen = fpl + 1;
    const uncompLen = 2 * fpl + 1;
    if (CURVE.allowedPrivateKeyLengths || nByteLength === compLen) {
      return void 0;
    } else {
      return len === compLen || len === uncompLen;
    }
  }
  function getSharedSecret(privateA, publicB, isCompressed = true) {
    if (isProbPub(privateA) === true)
      throw new Error("first arg must be private key");
    if (isProbPub(publicB) === false)
      throw new Error("second arg must be public key");
    const b = Point.fromHex(publicB);
    return b.multiply(normPrivateKeyToScalar(privateA)).toRawBytes(isCompressed);
  }
  const bits2int = CURVE.bits2int || function(bytes) {
    if (bytes.length > 8192)
      throw new Error("input is too large");
    const num4 = bytesToNumberBE(bytes);
    const delta = bytes.length * 8 - nBitLength;
    return delta > 0 ? num4 >> BigInt(delta) : num4;
  };
  const bits2int_modN = CURVE.bits2int_modN || function(bytes) {
    return modN(bits2int(bytes));
  };
  const ORDER_MASK = bitMask(nBitLength);
  function int2octets(num4) {
    aInRange("num < 2^" + nBitLength, num4, _0n4, ORDER_MASK);
    return numberToBytesBE(num4, nByteLength);
  }
  function prepSig(msgHash, privateKey, opts = defaultSigOpts) {
    if (["recovered", "canonical"].some((k) => k in opts))
      throw new Error("sign() legacy options not supported");
    const { hash, randomBytes: randomBytes3 } = CURVE;
    let { lowS, prehash, extraEntropy: ent } = opts;
    if (lowS == null)
      lowS = true;
    msgHash = ensureBytes("msgHash", msgHash);
    validateSigVerOpts(opts);
    if (prehash)
      msgHash = ensureBytes("prehashed msgHash", hash(msgHash));
    const h1int = bits2int_modN(msgHash);
    const d = normPrivateKeyToScalar(privateKey);
    const seedArgs = [int2octets(d), int2octets(h1int)];
    if (ent != null && ent !== false) {
      const e = ent === true ? randomBytes3(Fp.BYTES) : ent;
      seedArgs.push(ensureBytes("extraEntropy", e));
    }
    const seed = concatBytes2(...seedArgs);
    const m = h1int;
    function k2sig(kBytes) {
      const k = bits2int(kBytes);
      if (!isWithinCurveOrder(k))
        return;
      const ik = invN(k);
      const q = Point.BASE.multiply(k).toAffine();
      const r = modN(q.x);
      if (r === _0n4)
        return;
      const s = modN(ik * modN(m + r * d));
      if (s === _0n4)
        return;
      let recovery = (q.x === r ? 0 : 2) | Number(q.y & _1n4);
      let normS = s;
      if (lowS && isBiggerThanHalfOrder(s)) {
        normS = normalizeS(s);
        recovery ^= 1;
      }
      return new Signature(r, normS, recovery);
    }
    return { seed, k2sig };
  }
  const defaultSigOpts = { lowS: CURVE.lowS, prehash: false };
  const defaultVerOpts = { lowS: CURVE.lowS, prehash: false };
  function sign2(msgHash, privKey, opts = defaultSigOpts) {
    const { seed, k2sig } = prepSig(msgHash, privKey, opts);
    const C = CURVE;
    const drbg = createHmacDrbg(C.hash.outputLen, C.nByteLength, C.hmac);
    return drbg(seed, k2sig);
  }
  Point.BASE._setWindowSize(8);
  function verify(signature, msgHash, publicKey, opts = defaultVerOpts) {
    const sg = signature;
    msgHash = ensureBytes("msgHash", msgHash);
    publicKey = ensureBytes("publicKey", publicKey);
    const { lowS, prehash, format: format2 } = opts;
    validateSigVerOpts(opts);
    if ("strict" in opts)
      throw new Error("options.strict was renamed to lowS");
    if (format2 !== void 0 && format2 !== "compact" && format2 !== "der")
      throw new Error("format must be compact or der");
    const isHex2 = typeof sg === "string" || isBytes2(sg);
    const isObj = !isHex2 && !format2 && typeof sg === "object" && sg !== null && typeof sg.r === "bigint" && typeof sg.s === "bigint";
    if (!isHex2 && !isObj)
      throw new Error("invalid signature, expected Uint8Array, hex string or Signature instance");
    let _sig = void 0;
    let P;
    try {
      if (isObj)
        _sig = new Signature(sg.r, sg.s);
      if (isHex2) {
        try {
          if (format2 !== "compact")
            _sig = Signature.fromDER(sg);
        } catch (derError) {
          if (!(derError instanceof DER.Err))
            throw derError;
        }
        if (!_sig && format2 !== "der")
          _sig = Signature.fromCompact(sg);
      }
      P = Point.fromHex(publicKey);
    } catch (error) {
      return false;
    }
    if (!_sig)
      return false;
    if (lowS && _sig.hasHighS())
      return false;
    if (prehash)
      msgHash = CURVE.hash(msgHash);
    const { r, s } = _sig;
    const h = bits2int_modN(msgHash);
    const is = invN(s);
    const u1 = modN(h * is);
    const u2 = modN(r * is);
    const R = Point.BASE.multiplyAndAddUnsafe(P, u1, u2)?.toAffine();
    if (!R)
      return false;
    const v = modN(R.x);
    return v === r;
  }
  return {
    CURVE,
    getPublicKey,
    getSharedSecret,
    sign: sign2,
    verify,
    ProjectivePoint: Point,
    Signature,
    utils
  };
}

// node_modules/@noble/curves/esm/_shortw_utils.js
function getHash(hash) {
  return {
    hash,
    hmac: (key, ...msgs) => hmac(hash, key, concatBytes(...msgs)),
    randomBytes
  };
}
function createCurve(curveDef, defHash) {
  const create = (hash) => weierstrass({ ...curveDef, ...getHash(hash) });
  return { ...create(defHash), create };
}

// node_modules/@noble/curves/esm/secp256k1.js
var secp256k1P = BigInt("0xfffffffffffffffffffffffffffffffffffffffffffffffffffffffefffffc2f");
var secp256k1N = BigInt("0xfffffffffffffffffffffffffffffffebaaedce6af48a03bbfd25e8cd0364141");
var _0n5 = BigInt(0);
var _1n5 = BigInt(1);
var _2n3 = BigInt(2);
var divNearest = (a, b) => (a + b / _2n3) / b;
function sqrtMod(y) {
  const P = secp256k1P;
  const _3n3 = BigInt(3), _6n = BigInt(6), _11n = BigInt(11), _22n = BigInt(22);
  const _23n = BigInt(23), _44n = BigInt(44), _88n = BigInt(88);
  const b2 = y * y * y % P;
  const b3 = b2 * b2 * y % P;
  const b6 = pow2(b3, _3n3, P) * b3 % P;
  const b9 = pow2(b6, _3n3, P) * b3 % P;
  const b11 = pow2(b9, _2n3, P) * b2 % P;
  const b22 = pow2(b11, _11n, P) * b11 % P;
  const b44 = pow2(b22, _22n, P) * b22 % P;
  const b88 = pow2(b44, _44n, P) * b44 % P;
  const b176 = pow2(b88, _88n, P) * b88 % P;
  const b220 = pow2(b176, _44n, P) * b44 % P;
  const b223 = pow2(b220, _3n3, P) * b3 % P;
  const t1 = pow2(b223, _23n, P) * b22 % P;
  const t2 = pow2(t1, _6n, P) * b2 % P;
  const root = pow2(t2, _2n3, P);
  if (!Fpk1.eql(Fpk1.sqr(root), y))
    throw new Error("Cannot find square root");
  return root;
}
var Fpk1 = Field(secp256k1P, void 0, void 0, { sqrt: sqrtMod });
var secp256k1 = createCurve({
  a: _0n5,
  b: BigInt(7),
  Fp: Fpk1,
  n: secp256k1N,
  Gx: BigInt("55066263022277343669578718895168534326250603453777594175500187360389116729240"),
  Gy: BigInt("32670510020758816978083085130507043184471273380659243275938904335757337482424"),
  h: BigInt(1),
  lowS: true,
  // Allow only low-S signatures by default in sign() and verify()
  endo: {
    // Endomorphism, see above
    beta: BigInt("0x7ae96a2b657c07106e64479eac3434e99cf0497512f58995c1396c28719501ee"),
    splitScalar: (k) => {
      const n = secp256k1N;
      const a1 = BigInt("0x3086d221a7d46bcde86c90e49284eb15");
      const b1 = -_1n5 * BigInt("0xe4437ed6010e88286f547fa90abfe4c3");
      const a2 = BigInt("0x114ca50f7a8e2f3f657c1108d9d44cfd8");
      const b2 = a1;
      const POW_2_128 = BigInt("0x100000000000000000000000000000000");
      const c1 = divNearest(b2 * k, n);
      const c2 = divNearest(-b1 * k, n);
      let k1 = mod(k - c1 * a1 - c2 * a2, n);
      let k2 = mod(-c1 * b1 - c2 * b2, n);
      const k1neg = k1 > POW_2_128;
      const k2neg = k2 > POW_2_128;
      if (k1neg)
        k1 = n - k1;
      if (k2neg)
        k2 = n - k2;
      if (k1 > POW_2_128 || k2 > POW_2_128) {
        throw new Error("splitScalar: Endomorphism failed, k=" + k);
      }
      return { k1neg, k1, k2neg, k2 };
    }
  }
}, sha256);

// node_modules/viem/_esm/errors/version.js
var version = "2.58.8";

// node_modules/viem/_esm/errors/base.js
var errorConfig = {
  getDocsUrl: ({ docsBaseUrl, docsPath = "", docsSlug }) => docsPath ? `${docsBaseUrl ?? "https://viem.sh"}${docsPath}${docsSlug ? `#${docsSlug}` : ""}` : void 0,
  version: `viem@${version}`
};
var BaseError = class _BaseError extends Error {
  details;
  docsPath;
  metaMessages;
  shortMessage;
  version;
  name = "BaseError";
  constructor(shortMessage, args = {}) {
    const details = (() => {
      if (args.cause instanceof _BaseError)
        return args.cause.details;
      if (args.cause?.message)
        return args.cause.message;
      return args.details;
    })();
    const docsPath = (() => {
      if (args.cause instanceof _BaseError)
        return args.cause.docsPath || args.docsPath;
      return args.docsPath;
    })();
    const docsUrl = errorConfig.getDocsUrl?.({ ...args, docsPath });
    const message = [
      shortMessage || "An error occurred.",
      "",
      ...args.metaMessages ? [...args.metaMessages, ""] : [],
      ...docsUrl ? [`Docs: ${docsUrl}`] : [],
      ...details ? [`Details: ${details}`] : [],
      ...errorConfig.version ? [`Version: ${errorConfig.version}`] : []
    ].join("\n");
    super(message, args.cause ? { cause: args.cause } : void 0);
    this.details = details;
    this.docsPath = docsPath;
    this.metaMessages = args.metaMessages;
    this.name = args.name ?? this.name;
    this.shortMessage = shortMessage;
    this.version = version;
  }
  walk(fn) {
    return walk(this, fn);
  }
};
function walk(err, fn) {
  if (fn?.(err))
    return err;
  if (err && typeof err === "object" && "cause" in err && err.cause !== void 0)
    return walk(err.cause, fn);
  return fn ? null : err;
}

// node_modules/viem/_esm/errors/encoding.js
var IntegerOutOfRangeError = class extends BaseError {
  constructor({ max, min, signed: signed2, size: size2, value }) {
    super(`Number "${value}" is not in safe ${size2 ? `${size2 * 8}-bit ${signed2 ? "signed" : "unsigned"} ` : ""}integer range ${max ? `(${min} to ${max})` : `(above ${min})`}`, { name: "IntegerOutOfRangeError" });
  }
};
var SizeOverflowError = class extends BaseError {
  constructor({ givenSize, maxSize }) {
    super(`Size cannot exceed ${maxSize} bytes. Given size: ${givenSize} bytes.`, { name: "SizeOverflowError" });
  }
};

// node_modules/viem/_esm/errors/data.js
var SliceOffsetOutOfBoundsError = class extends BaseError {
  constructor({ offset, position, size: size2 }) {
    super(`Slice ${position === "start" ? "starting" : "ending"} at offset "${offset}" is out-of-bounds (size: ${size2}).`, { name: "SliceOffsetOutOfBoundsError" });
  }
};
var SizeExceedsPaddingSizeError = class extends BaseError {
  constructor({ size: size2, targetSize, type }) {
    super(`${type.charAt(0).toUpperCase()}${type.slice(1).toLowerCase()} size (${size2}) exceeds padding size (${targetSize}).`, { name: "SizeExceedsPaddingSizeError" });
  }
};

// node_modules/viem/_esm/utils/data/pad.js
function pad(hexOrBytes, { dir, size: size2 = 32 } = {}) {
  if (typeof hexOrBytes === "string")
    return padHex(hexOrBytes, { dir, size: size2 });
  return padBytes(hexOrBytes, { dir, size: size2 });
}
function padHex(hex_, { dir, size: size2 = 32 } = {}) {
  if (size2 === null)
    return hex_;
  const hex = hex_.startsWith("0x") ? hex_.slice(2) : hex_.replace("0x", "");
  if (hex.length > size2 * 2)
    throw new SizeExceedsPaddingSizeError({
      size: Math.ceil(hex.length / 2),
      targetSize: size2,
      type: "hex"
    });
  return `0x${hex[dir === "right" ? "padEnd" : "padStart"](size2 * 2, "0")}`;
}
function padBytes(bytes, { dir, size: size2 = 32 } = {}) {
  if (size2 === null)
    return bytes;
  if (bytes.length > size2)
    throw new SizeExceedsPaddingSizeError({
      size: bytes.length,
      targetSize: size2,
      type: "bytes"
    });
  const paddedBytes = new Uint8Array(size2);
  if (Number.isSafeInteger(size2)) {
    if (bytes.length > 0)
      paddedBytes.set(bytes, dir === "right" ? 0 : size2 - bytes.length);
    return paddedBytes;
  }
  for (let i = 0; i < size2; i++) {
    const padEnd = dir === "right";
    paddedBytes[padEnd ? i : size2 - i - 1] = bytes[padEnd ? i : bytes.length - i - 1];
  }
  return paddedBytes;
}

// node_modules/viem/_esm/utils/data/size.js
function size(value) {
  if (typeof value === "string" && value.startsWith("0x"))
    return Math.ceil((value.length - 2) / 2);
  return value.length;
}

// node_modules/viem/_esm/utils/data/trim.js
function trim(hexOrBytes, { dir = "left" } = {}) {
  if (typeof hexOrBytes === "string") {
    let data2 = hexOrBytes.startsWith("0x") ? hexOrBytes.slice(2) : hexOrBytes.replace("0x", "");
    let count3 = 0;
    if (dir === "left") {
      while (count3 < data2.length - 1 && data2.charCodeAt(count3) === 48)
        count3++;
      data2 = data2.slice(count3);
    } else {
      while (count3 < data2.length - 2 && data2.charCodeAt(data2.length - count3 - 1) === 48 && data2.charCodeAt(data2.length - count3 - 2) === 48)
        count3 += 2;
      data2 = data2.slice(0, data2.length - count3);
    }
    if (data2.length === 1 && dir === "right")
      data2 = `${data2}0`;
    return `0x${data2.length % 2 === 1 ? `0${data2}` : data2}`;
  }
  const data = hexOrBytes;
  let count2 = 0;
  if (dir === "left") {
    while (count2 < data.length - 1 && data[count2] === 0)
      count2++;
    return data.slice(count2);
  }
  while (count2 < data.length - 1 && data[data.length - count2 - 1] === 0)
    count2++;
  return data.slice(0, data.length - count2);
}

// node_modules/viem/_esm/utils/data/isHex.js
function isHex(value, { even = false, strict = true } = {}) {
  if (!value)
    return false;
  if (typeof value !== "string")
    return false;
  if (even && value.length % 2 !== 0)
    return false;
  return strict ? /^0x[0-9a-fA-F]*$/.test(value) : value.startsWith("0x");
}

// node_modules/viem/_esm/utils/encoding/toBytes.js
var encoder = /* @__PURE__ */ new TextEncoder();
function toBytes2(value, opts = {}) {
  if (typeof value === "number" || typeof value === "bigint")
    return numberToBytes(value, opts);
  if (typeof value === "boolean")
    return boolToBytes(value, opts);
  if (!opts.size && typeof value === "string" && value.startsWith("0x")) {
    const bytes = decodeHex(value);
    if (bytes)
      return bytes;
  }
  if (isHex(value))
    return hexToBytes2(value, opts);
  return stringToBytes(value, opts);
}
function boolToBytes(value, opts = {}) {
  const bytes = new Uint8Array(1);
  bytes[0] = Number(value);
  if (typeof opts.size === "number") {
    assertSize(bytes, { size: opts.size });
    return pad(bytes, { size: opts.size });
  }
  return bytes;
}
var nibbles = /* @__PURE__ */ (() => {
  const table = new Int8Array(128).fill(-1);
  for (let i = 0; i < 10; i++)
    table[48 + i] = i;
  for (let i = 0; i < 6; i++)
    table[65 + i] = table[97 + i] = 10 + i;
  return table;
})();
function decodeHex(hex, size2) {
  const odd = hex.length & 1;
  const length2 = hex.length - 1 >> 1;
  const bytes = new Uint8Array(size2 || length2);
  let i = 0;
  let j = 2;
  if (odd) {
    const code = hex.charCodeAt(j++);
    const nibble = code < 128 ? nibbles[code] : -1;
    if (nibble < 0)
      return void 0;
    bytes[i++] = nibble;
  }
  for (; i < length2; i++) {
    const a = hex.charCodeAt(j++);
    const b = hex.charCodeAt(j++);
    const high = a < 128 ? nibbles[a] : -1;
    const low = b < 128 ? nibbles[b] : -1;
    if ((high | low) < 0)
      return void 0;
    bytes[i] = high << 4 | low;
  }
  return bytes;
}
var charCodeMap = {
  zero: 48,
  nine: 57,
  A: 65,
  F: 70,
  a: 97,
  f: 102
};
function charCodeToBase16(char) {
  if (char >= charCodeMap.zero && char <= charCodeMap.nine)
    return char - charCodeMap.zero;
  if (char >= charCodeMap.A && char <= charCodeMap.F)
    return char - (charCodeMap.A - 10);
  if (char >= charCodeMap.a && char <= charCodeMap.f)
    return char - (charCodeMap.a - 10);
  return void 0;
}
function hexToBytes2(hex, opts = {}) {
  const size2 = opts.size;
  if (typeof hex === "string" && hex.length >= 2 && (!size2 || Number.isSafeInteger(size2) && size2 > 0)) {
    if (size2)
      assertSize(hex, { size: size2 });
    const bytes2 = decodeHex(hex, size2);
    if (bytes2)
      return bytes2;
  }
  let hexString = hex.slice(2);
  if (hexString.length % 2)
    hexString = `0${hexString}`;
  if (opts.size) {
    assertSize(hex, { size: opts.size });
    hexString = hexString.padEnd(opts.size * 2, "0");
  }
  const length2 = hexString.length / 2;
  const bytes = new Uint8Array(length2);
  for (let index = 0, j = 0; index < length2; index++) {
    const nibbleLeft = charCodeToBase16(hexString.charCodeAt(j++));
    const nibbleRight = charCodeToBase16(hexString.charCodeAt(j++));
    if (nibbleLeft === void 0 || nibbleRight === void 0) {
      throw new BaseError(`Invalid byte sequence ("${hexString[j - 2]}${hexString[j - 1]}" in "${hexString}").`);
    }
    bytes[index] = nibbleLeft * 16 + nibbleRight;
  }
  return bytes;
}
function numberToBytes(value, opts) {
  const hex = numberToHex(value, opts);
  return hexToBytes2(hex);
}
function stringToBytes(value, opts = {}) {
  const bytes = (() => {
    if (typeof value === "string" && value.length <= 64) {
      const bytes2 = new Uint8Array(value.length);
      let i = 0;
      for (; i < value.length; i++) {
        const code = value.charCodeAt(i);
        if (code > 127)
          break;
        bytes2[i] = code;
      }
      if (i === value.length)
        return bytes2;
    }
    return encoder.encode(value);
  })();
  if (typeof opts.size === "number") {
    assertSize(bytes, { size: opts.size });
    return pad(bytes, { dir: "right", size: opts.size });
  }
  return bytes;
}

// node_modules/viem/_esm/utils/encoding/fromHex.js
function assertSize(hexOrBytes, { size: size2 }) {
  if (size(hexOrBytes) > size2)
    throw new SizeOverflowError({
      givenSize: size(hexOrBytes),
      maxSize: size2
    });
}
function hexToBigInt(hex, opts = {}) {
  const { signed: signed2 } = opts;
  if (opts.size)
    assertSize(hex, { size: opts.size });
  const value = BigInt(hex);
  if (!signed2)
    return value;
  const size2 = Math.ceil((hex.length - 2) / 2);
  const max = (1n << BigInt(size2) * 8n - 1n) - 1n;
  if (value <= max)
    return value;
  if (typeof hex === "string" && hex.startsWith("0x"))
    return BigInt.asIntN(size2 * 8, value);
  return value - BigInt(`0x${"f".padStart(size2 * 2, "f")}`) - 1n;
}
function hexToNumber2(hex, opts = {}) {
  const { signed: signed2, size: size2 } = opts;
  if (!signed2 && !size2 && typeof hex === "string" && hex.startsWith("0x")) {
    const number3 = Number(hex);
    if (Number.isSafeInteger(number3))
      return number3;
  }
  const value = hexToBigInt(hex, opts);
  const number2 = Number(value);
  if (!Number.isSafeInteger(number2))
    throw new IntegerOutOfRangeError({
      max: `${Number.MAX_SAFE_INTEGER}`,
      min: `${Number.MIN_SAFE_INTEGER}`,
      signed: signed2,
      size: size2,
      value: `${value}n`
    });
  return number2;
}

// node_modules/viem/_esm/utils/encoding/toHex.js
var hexes2 = /* @__PURE__ */ Array.from({ length: 256 }, (_v, i) => i.toString(16).padStart(2, "0"));
var nativeToHex = /* @__PURE__ */ (() => Uint8Array.prototype.toHex)();
function toHex(value, opts = {}) {
  if (typeof value === "number" || typeof value === "bigint")
    return numberToHex(value, opts);
  if (typeof value === "string") {
    return stringToHex(value, opts);
  }
  if (typeof value === "boolean")
    return boolToHex(value, opts);
  return bytesToHex2(value, opts);
}
function boolToHex(value, opts = {}) {
  const hex = `0x${Number(value)}`;
  if (typeof opts.size === "number") {
    assertSize(hex, { size: opts.size });
    return pad(hex, { size: opts.size });
  }
  return hex;
}
function bytesToHex2(value, opts = {}) {
  let string2 = "";
  if (nativeToHex && value instanceof Uint8Array && value.length > 0)
    string2 = nativeToHex.call(value);
  else
    for (let i = 0; i < value.length; i++) {
      string2 += hexes2[value[i]];
    }
  const hex = `0x${string2}`;
  if (typeof opts.size === "number") {
    assertSize(hex, { size: opts.size });
    return pad(hex, { dir: "right", size: opts.size });
  }
  return hex;
}
function numberToHex(value_, opts = {}) {
  const { signed: signed2, size: size2 } = opts;
  if (!signed2 && (typeof value_ === "bigint" ? value_ >= 0n : Number.isSafeInteger(value_) && value_ >= 0)) {
    const hex2 = value_.toString(16);
    if (!size2)
      return `0x${hex2}`;
    if (Number.isSafeInteger(size2) && size2 > 0 && hex2.length <= size2 * 2)
      return `0x${hex2.padStart(size2 * 2, "0")}`;
  }
  const value = BigInt(value_);
  let maxValue2;
  if (size2) {
    if (signed2)
      maxValue2 = (1n << BigInt(size2) * 8n - 1n) - 1n;
    else
      maxValue2 = 2n ** (BigInt(size2) * 8n) - 1n;
  } else if (typeof value_ === "number") {
    maxValue2 = BigInt(Number.MAX_SAFE_INTEGER);
  }
  const minValue2 = typeof maxValue2 === "bigint" && signed2 ? -maxValue2 - 1n : 0;
  if (maxValue2 && value > maxValue2 || value < minValue2) {
    const suffix = typeof value_ === "bigint" ? "n" : "";
    throw new IntegerOutOfRangeError({
      max: maxValue2 ? `${maxValue2}${suffix}` : void 0,
      min: `${minValue2}${suffix}`,
      signed: signed2,
      size: size2,
      value: `${value_}${suffix}`
    });
  }
  const hex = `0x${(signed2 && value < 0 ? (1n << BigInt(size2 * 8)) + BigInt(value) : value).toString(16)}`;
  if (size2)
    return pad(hex, { size: size2 });
  return hex;
}
function stringToHex(value_, opts = {}) {
  return bytesToHex2(stringToBytes(value_), opts);
}

// node_modules/viem/_esm/utils/lru.js
var LruMap = class extends Map {
  maxSize;
  constructor(size2) {
    super();
    this.maxSize = size2;
  }
  get(key) {
    const value = super.get(key);
    if (super.has(key)) {
      super.delete(key);
      super.set(key, value);
    }
    return value;
  }
  set(key, value) {
    if (super.has(key))
      super.delete(key);
    super.set(key, value);
    if (this.maxSize && this.size > this.maxSize) {
      const firstKey = super.keys().next().value;
      if (firstKey !== void 0)
        super.delete(firstKey);
    }
    return this;
  }
};

// node_modules/viem/_esm/utils/signature/serializeSignature.js
function serializeSignature({ r, s, to = "hex", v, yParity }) {
  const yParity_ = (() => {
    if (yParity === 0 || yParity === 1)
      return yParity;
    if (v && (v === 27n || v === 28n || v >= 35n))
      return v % 2n === 0n ? 1 : 0;
    throw new Error("Invalid `v` or `yParity` value");
  })();
  const signature = `0x${new secp256k1.Signature(hexToBigInt(r), hexToBigInt(s)).toCompactHex()}${yParity_ === 0 ? "1b" : "1c"}`;
  if (to === "hex")
    return signature;
  return hexToBytes2(signature);
}

// node_modules/viem/_esm/accounts/generatePrivateKey.js
function generatePrivateKey() {
  return toHex(secp256k1.utils.randomPrivateKey());
}

// node_modules/viem/_esm/errors/address.js
var InvalidAddressError = class extends BaseError {
  constructor({ address }) {
    super(`Address "${address}" is invalid.`, {
      metaMessages: [
        "- Address must be a hex value of 20 bytes (40 hex characters).",
        "- Address must match its checksum counterpart."
      ],
      name: "InvalidAddressError"
    });
  }
};

// node_modules/viem/node_modules/@noble/hashes/esm/_u64.js
var U32_MASK64 = /* @__PURE__ */ BigInt(2 ** 32 - 1);
var _32n = /* @__PURE__ */ BigInt(32);
function fromBig(n, le = false) {
  if (le)
    return { h: Number(n & U32_MASK64), l: Number(n >> _32n & U32_MASK64) };
  return { h: Number(n >> _32n & U32_MASK64) | 0, l: Number(n & U32_MASK64) | 0 };
}
function split(lst, le = false) {
  const len = lst.length;
  let Ah = new Uint32Array(len);
  let Al = new Uint32Array(len);
  for (let i = 0; i < len; i++) {
    const { h, l } = fromBig(lst[i], le);
    [Ah[i], Al[i]] = [h, l];
  }
  return [Ah, Al];
}
var rotlSH = (h, l, s) => h << s | l >>> 32 - s;
var rotlSL = (h, l, s) => l << s | h >>> 32 - s;
var rotlBH = (h, l, s) => l << s - 32 | h >>> 64 - s;
var rotlBL = (h, l, s) => h << s - 32 | l >>> 64 - s;

// node_modules/viem/node_modules/@noble/hashes/esm/utils.js
function isBytes3(a) {
  return a instanceof Uint8Array || ArrayBuffer.isView(a) && a.constructor.name === "Uint8Array";
}
function anumber2(n) {
  if (!Number.isSafeInteger(n) || n < 0)
    throw new Error("positive integer expected, got " + n);
}
function abytes3(b, ...lengths) {
  if (!isBytes3(b))
    throw new Error("Uint8Array expected");
  if (lengths.length > 0 && !lengths.includes(b.length))
    throw new Error("Uint8Array expected of length " + lengths + ", got length=" + b.length);
}
function aexists2(instance, checkFinished = true) {
  if (instance.destroyed)
    throw new Error("Hash instance has been destroyed");
  if (checkFinished && instance.finished)
    throw new Error("Hash#digest() has already been called");
}
function aoutput2(out, instance) {
  abytes3(out);
  const min = instance.outputLen;
  if (out.length < min) {
    throw new Error("digestInto() expects output buffer of length at least " + min);
  }
}
function u32(arr) {
  return new Uint32Array(arr.buffer, arr.byteOffset, Math.floor(arr.byteLength / 4));
}
function clean2(...arrays) {
  for (let i = 0; i < arrays.length; i++) {
    arrays[i].fill(0);
  }
}
function createView2(arr) {
  return new DataView(arr.buffer, arr.byteOffset, arr.byteLength);
}
function rotr2(word2, shift) {
  return word2 << 32 - shift | word2 >>> shift;
}
var isLE = /* @__PURE__ */ (() => new Uint8Array(new Uint32Array([287454020]).buffer)[0] === 68)();
function byteSwap(word2) {
  return word2 << 24 & 4278190080 | word2 << 8 & 16711680 | word2 >>> 8 & 65280 | word2 >>> 24 & 255;
}
function byteSwap32(arr) {
  for (let i = 0; i < arr.length; i++) {
    arr[i] = byteSwap(arr[i]);
  }
  return arr;
}
var swap32IfBE = isLE ? (u) => u : byteSwap32;
function utf8ToBytes2(str) {
  if (typeof str !== "string")
    throw new Error("string expected");
  return new Uint8Array(new TextEncoder().encode(str));
}
function toBytes3(data) {
  if (typeof data === "string")
    data = utf8ToBytes2(data);
  abytes3(data);
  return data;
}
var Hash2 = class {
};
function createHasher2(hashCons) {
  const hashC = (msg) => hashCons().update(toBytes3(msg)).digest();
  const tmp = hashCons();
  hashC.outputLen = tmp.outputLen;
  hashC.blockLen = tmp.blockLen;
  hashC.create = () => hashCons();
  return hashC;
}

// node_modules/viem/node_modules/@noble/hashes/esm/sha3.js
var _0n6 = BigInt(0);
var _1n6 = BigInt(1);
var _2n4 = BigInt(2);
var _7n = BigInt(7);
var _256n = BigInt(256);
var _0x71n = BigInt(113);
var SHA3_PI = [];
var SHA3_ROTL = [];
var _SHA3_IOTA = [];
for (let round2 = 0, R = _1n6, x = 1, y = 0; round2 < 24; round2++) {
  [x, y] = [y, (2 * x + 3 * y) % 5];
  SHA3_PI.push(2 * (5 * y + x));
  SHA3_ROTL.push((round2 + 1) * (round2 + 2) / 2 % 64);
  let t = _0n6;
  for (let j = 0; j < 7; j++) {
    R = (R << _1n6 ^ (R >> _7n) * _0x71n) % _256n;
    if (R & _2n4)
      t ^= _1n6 << (_1n6 << /* @__PURE__ */ BigInt(j)) - _1n6;
  }
  _SHA3_IOTA.push(t);
}
var IOTAS = split(_SHA3_IOTA, true);
var SHA3_IOTA_H = IOTAS[0];
var SHA3_IOTA_L = IOTAS[1];
var rotlH = (h, l, s) => s > 32 ? rotlBH(h, l, s) : rotlSH(h, l, s);
var rotlL = (h, l, s) => s > 32 ? rotlBL(h, l, s) : rotlSL(h, l, s);
function keccakP(s, rounds = 24) {
  const B2 = new Uint32Array(5 * 2);
  for (let round2 = 24 - rounds; round2 < 24; round2++) {
    for (let x = 0; x < 10; x++)
      B2[x] = s[x] ^ s[x + 10] ^ s[x + 20] ^ s[x + 30] ^ s[x + 40];
    for (let x = 0; x < 10; x += 2) {
      const idx1 = (x + 8) % 10;
      const idx0 = (x + 2) % 10;
      const B0 = B2[idx0];
      const B1 = B2[idx0 + 1];
      const Th = rotlH(B0, B1, 1) ^ B2[idx1];
      const Tl = rotlL(B0, B1, 1) ^ B2[idx1 + 1];
      for (let y = 0; y < 50; y += 10) {
        s[x + y] ^= Th;
        s[x + y + 1] ^= Tl;
      }
    }
    let curH = s[2];
    let curL = s[3];
    for (let t = 0; t < 24; t++) {
      const shift = SHA3_ROTL[t];
      const Th = rotlH(curH, curL, shift);
      const Tl = rotlL(curH, curL, shift);
      const PI = SHA3_PI[t];
      curH = s[PI];
      curL = s[PI + 1];
      s[PI] = Th;
      s[PI + 1] = Tl;
    }
    for (let y = 0; y < 50; y += 10) {
      for (let x = 0; x < 10; x++)
        B2[x] = s[y + x];
      for (let x = 0; x < 10; x++)
        s[y + x] ^= ~B2[(x + 2) % 10] & B2[(x + 4) % 10];
    }
    s[0] ^= SHA3_IOTA_H[round2];
    s[1] ^= SHA3_IOTA_L[round2];
  }
  clean2(B2);
}
var Keccak = class _Keccak extends Hash2 {
  // NOTE: we accept arguments in bytes instead of bits here.
  constructor(blockLen, suffix, outputLen, enableXOF = false, rounds = 24) {
    super();
    this.pos = 0;
    this.posOut = 0;
    this.finished = false;
    this.destroyed = false;
    this.enableXOF = false;
    this.blockLen = blockLen;
    this.suffix = suffix;
    this.outputLen = outputLen;
    this.enableXOF = enableXOF;
    this.rounds = rounds;
    anumber2(outputLen);
    if (!(0 < blockLen && blockLen < 200))
      throw new Error("only keccak-f1600 function is supported");
    this.state = new Uint8Array(200);
    this.state32 = u32(this.state);
  }
  clone() {
    return this._cloneInto();
  }
  keccak() {
    swap32IfBE(this.state32);
    keccakP(this.state32, this.rounds);
    swap32IfBE(this.state32);
    this.posOut = 0;
    this.pos = 0;
  }
  update(data) {
    aexists2(this);
    data = toBytes3(data);
    abytes3(data);
    const { blockLen, state } = this;
    const len = data.length;
    for (let pos = 0; pos < len; ) {
      const take = Math.min(blockLen - this.pos, len - pos);
      for (let i = 0; i < take; i++)
        state[this.pos++] ^= data[pos++];
      if (this.pos === blockLen)
        this.keccak();
    }
    return this;
  }
  finish() {
    if (this.finished)
      return;
    this.finished = true;
    const { state, suffix, pos, blockLen } = this;
    state[pos] ^= suffix;
    if ((suffix & 128) !== 0 && pos === blockLen - 1)
      this.keccak();
    state[blockLen - 1] ^= 128;
    this.keccak();
  }
  writeInto(out) {
    aexists2(this, false);
    abytes3(out);
    this.finish();
    const bufferOut = this.state;
    const { blockLen } = this;
    for (let pos = 0, len = out.length; pos < len; ) {
      if (this.posOut >= blockLen)
        this.keccak();
      const take = Math.min(blockLen - this.posOut, len - pos);
      out.set(bufferOut.subarray(this.posOut, this.posOut + take), pos);
      this.posOut += take;
      pos += take;
    }
    return out;
  }
  xofInto(out) {
    if (!this.enableXOF)
      throw new Error("XOF is not possible for this instance");
    return this.writeInto(out);
  }
  xof(bytes) {
    anumber2(bytes);
    return this.xofInto(new Uint8Array(bytes));
  }
  digestInto(out) {
    aoutput2(out, this);
    if (this.finished)
      throw new Error("digest() was already called");
    this.writeInto(out);
    this.destroy();
    return out;
  }
  digest() {
    return this.digestInto(new Uint8Array(this.outputLen));
  }
  destroy() {
    this.destroyed = true;
    clean2(this.state);
  }
  _cloneInto(to) {
    const { blockLen, suffix, outputLen, rounds, enableXOF } = this;
    to || (to = new _Keccak(blockLen, suffix, outputLen, enableXOF, rounds));
    to.state32.set(this.state32);
    to.pos = this.pos;
    to.posOut = this.posOut;
    to.finished = this.finished;
    to.rounds = rounds;
    to.suffix = suffix;
    to.outputLen = outputLen;
    to.enableXOF = enableXOF;
    to.destroyed = this.destroyed;
    return to;
  }
};
var gen = (suffix, blockLen, outputLen) => createHasher2(() => new Keccak(blockLen, suffix, outputLen));
var keccak_256 = /* @__PURE__ */ (() => gen(1, 136, 256 / 8))();

// node_modules/viem/_esm/utils/hash/keccak256.js
function keccak256(value, to_) {
  const to = to_ || "hex";
  const bytes = keccak_256(isHex(value, { strict: false }) ? toBytes2(value) : value);
  if (to === "bytes")
    return bytes;
  return toHex(bytes);
}

// node_modules/viem/_esm/utils/address/getAddress.js
var checksumAddressCache = /* @__PURE__ */ new LruMap(8192);
function checksumAddress(address_, chainId) {
  const lower = address_.toLowerCase();
  const cacheKey = `${lower}.${chainId}`;
  const cached = checksumAddressCache.get(cacheKey);
  if (cached)
    return cached;
  const hexAddress = chainId ? `${chainId}${lower}` : lower.substring(2);
  const hash = keccak256(stringToBytes(hexAddress), "bytes");
  const address = (chainId ? hexAddress.substring(`${chainId}0x`.length) : hexAddress).split("");
  for (let i = 0; i < 40; i += 2) {
    if (hash[i >> 1] >> 4 >= 8 && address[i]) {
      address[i] = address[i].toUpperCase();
    }
    if ((hash[i >> 1] & 15) >= 8 && address[i + 1]) {
      address[i + 1] = address[i + 1].toUpperCase();
    }
  }
  const result = `0x${address.join("")}`;
  checksumAddressCache.set(cacheKey, result);
  return result;
}

// node_modules/viem/_esm/utils/address/isAddress.js
var addressRegex = /^0x[a-fA-F0-9]{40}$/;
var isAddressCache = /* @__PURE__ */ new LruMap(8192);
function isAddress(address, options) {
  const { strict = true } = options ?? {};
  if (!addressRegex.test(address))
    return false;
  if (!strict || address.toLowerCase() === address)
    return true;
  let result = isAddressCache.get(address);
  if (result === void 0) {
    result = checksumAddress(address) === address;
    isAddressCache.set(address, result);
  }
  return result;
}

// node_modules/viem/_esm/accounts/toAccount.js
function toAccount(source) {
  if (typeof source === "string") {
    if (!isAddress(source, { strict: false }))
      throw new InvalidAddressError({ address: source });
    return {
      address: source,
      type: "json-rpc"
    };
  }
  if (!isAddress(source.address, { strict: false }))
    throw new InvalidAddressError({ address: source.address });
  return {
    address: source.address,
    nonceManager: source.nonceManager,
    sign: source.sign,
    signAuthorization: source.signAuthorization,
    signMessage: source.signMessage,
    signTransaction: source.signTransaction,
    signTypedData: source.signTypedData,
    source: "custom",
    type: "local"
  };
}

// node_modules/viem/_esm/accounts/utils/publicKeyToAddress.js
function publicKeyToAddress(publicKey) {
  if (publicKey.length !== 132 || !publicKey.startsWith("0x04"))
    throw new InvalidPublicKeyError({ publicKey });
  const address = keccak256(`0x${publicKey.substring(4)}`).substring(26);
  return checksumAddress(`0x${address}`);
}
var InvalidPublicKeyError = class extends BaseError {
  constructor({ publicKey }) {
    super(`Public key "${publicKey}" is invalid.`, {
      metaMessages: [
        "- Public key must be uncompressed: 65 bytes with a `0x04` prefix."
      ],
      name: "publicKeyToAddress.InvalidPublicKeyError"
    });
  }
};

// node_modules/viem/_esm/accounts/utils/sign.js
var extraEntropy = false;
async function sign({ hash, privateKey, to = "object" }) {
  const { r, s, recovery } = secp256k1.sign(hash.slice(2), privateKey.slice(2), {
    lowS: true,
    extraEntropy: isHex(extraEntropy, { strict: false }) ? hexToBytes2(extraEntropy) : extraEntropy
  });
  const signature = {
    r: numberToHex(r, { size: 32 }),
    s: numberToHex(s, { size: 32 }),
    v: recovery ? 28n : 27n,
    yParity: recovery
  };
  return (() => {
    if (to === "bytes" || to === "hex")
      return serializeSignature({ ...signature, to });
    return signature;
  })();
}

// node_modules/viem/_esm/utils/data/concat.js
function concat(values) {
  if (typeof values[0] === "string")
    return concatHex(values);
  return concatBytes3(values);
}
function concatBytes3(values) {
  let length2 = 0;
  for (const arr of values) {
    length2 += arr.length;
  }
  const result = new Uint8Array(length2);
  let offset = 0;
  for (const arr of values) {
    result.set(arr, offset);
    offset += arr.length;
  }
  return result;
}
function concatHex(values) {
  let result = "";
  for (const value of values)
    result += value.startsWith("0x") ? value.slice(2) : value.replace("0x", "");
  return `0x${result}`;
}

// node_modules/viem/_esm/errors/cursor.js
var NegativeOffsetError = class extends BaseError {
  constructor({ offset }) {
    super(`Offset \`${offset}\` cannot be negative.`, {
      name: "NegativeOffsetError"
    });
  }
};
var PositionOutOfBoundsError = class extends BaseError {
  constructor({ length: length2, position }) {
    super(`Position \`${position}\` is out of bounds (\`0 < position < ${length2}\`).`, { name: "PositionOutOfBoundsError" });
  }
};
var RecursiveReadLimitExceededError = class extends BaseError {
  constructor({ count: count2, limit }) {
    super(`Recursive read limit of \`${limit}\` exceeded (recursive read count: \`${count2}\`).`, { name: "RecursiveReadLimitExceededError" });
  }
};

// node_modules/viem/_esm/utils/cursor.js
var staticCursor = {
  bytes: new Uint8Array(),
  // Created on first use: most cursors (e.g. ABI decoding) only read bytes.
  get dataView() {
    const cursor = this;
    cursor._dataView ??= new DataView(this.bytes.buffer ?? this.bytes, this.bytes.byteOffset, this.bytes.byteLength);
    return cursor._dataView;
  },
  position: 0,
  positionReads: void 0,
  recursiveReadCount: 0,
  recursiveReadLimit: Number.POSITIVE_INFINITY,
  assertReadLimit() {
    if (this.recursiveReadCount >= this.recursiveReadLimit)
      throw new RecursiveReadLimitExceededError({
        count: this.recursiveReadCount + 1,
        limit: this.recursiveReadLimit
      });
  },
  assertPosition(position) {
    if (position < 0 || position > this.bytes.length - 1)
      throw new PositionOutOfBoundsError({
        length: this.bytes.length,
        position
      });
  },
  decrementPosition(offset) {
    if (offset < 0)
      throw new NegativeOffsetError({ offset });
    const position = this.position - offset;
    this.assertPosition(position);
    this.position = position;
  },
  incrementPosition(offset) {
    if (offset < 0)
      throw new NegativeOffsetError({ offset });
    const position = this.position + offset;
    this.assertPosition(position);
    this.position = position;
  },
  inspectByte(position_) {
    const position = position_ ?? this.position;
    this.assertPosition(position);
    return this.bytes[position];
  },
  inspectBytes(length2, position_) {
    const position = position_ ?? this.position;
    this.assertPosition(position + length2 - 1);
    return this.bytes.subarray(position, position + length2);
  },
  inspectUint8(position_) {
    const position = position_ ?? this.position;
    this.assertPosition(position);
    return this.bytes[position];
  },
  inspectUint16(position_) {
    const position = position_ ?? this.position;
    this.assertPosition(position + 1);
    return this.dataView.getUint16(position);
  },
  inspectUint24(position_) {
    const position = position_ ?? this.position;
    this.assertPosition(position + 2);
    return (this.dataView.getUint16(position) << 8) + this.dataView.getUint8(position + 2);
  },
  inspectUint32(position_) {
    const position = position_ ?? this.position;
    this.assertPosition(position + 3);
    return this.dataView.getUint32(position);
  },
  pushByte(byte) {
    this.assertPosition(this.position);
    this.bytes[this.position] = byte;
    this.position++;
  },
  pushBytes(bytes) {
    this.assertPosition(this.position + bytes.length - 1);
    this.bytes.set(bytes, this.position);
    this.position += bytes.length;
  },
  pushUint8(value) {
    this.assertPosition(this.position);
    this.bytes[this.position] = value;
    this.position++;
  },
  pushUint16(value) {
    this.assertPosition(this.position + 1);
    this.dataView.setUint16(this.position, value);
    this.position += 2;
  },
  pushUint24(value) {
    this.assertPosition(this.position + 2);
    this.dataView.setUint16(this.position, value >> 8);
    this.dataView.setUint8(this.position + 2, value & ~4294967040);
    this.position += 3;
  },
  pushUint32(value) {
    this.assertPosition(this.position + 3);
    this.dataView.setUint32(this.position, value);
    this.position += 4;
  },
  readByte() {
    this.assertReadLimit();
    this._touch();
    const value = this.inspectByte();
    this.position++;
    return value;
  },
  readBytes(length2, size2) {
    this.assertReadLimit();
    this._touch();
    const value = this.inspectBytes(length2);
    this.position += size2 ?? length2;
    return value;
  },
  readUint8() {
    this.assertReadLimit();
    this._touch();
    const value = this.inspectUint8();
    this.position += 1;
    return value;
  },
  readUint16() {
    this.assertReadLimit();
    this._touch();
    const value = this.inspectUint16();
    this.position += 2;
    return value;
  },
  readUint24() {
    this.assertReadLimit();
    this._touch();
    const value = this.inspectUint24();
    this.position += 3;
    return value;
  },
  readUint32() {
    this.assertReadLimit();
    this._touch();
    const value = this.inspectUint32();
    this.position += 4;
    return value;
  },
  get remaining() {
    return this.bytes.length - this.position;
  },
  setPosition(position) {
    const oldPosition = this.position;
    this.assertPosition(position);
    this.position = position;
    return () => this.position = oldPosition;
  },
  _touch() {
    if (this.recursiveReadLimit === Number.POSITIVE_INFINITY)
      return;
    const index = this.position >>> 3;
    let reads = this.positionReads;
    if (!reads || index >= reads.length) {
      const next = new Uint8Array(Math.max(index + 1, (reads?.length ?? 8) * 2));
      if (reads)
        next.set(reads);
      reads = this.positionReads = next;
    }
    const mask = 1 << (this.position & 7);
    if (reads[index] & mask)
      this.recursiveReadCount++;
    else
      reads[index] |= mask;
  }
};
function createCursor(bytes, { recursiveReadLimit = 8192 } = {}) {
  const cursor = Object.create(staticCursor);
  cursor.bytes = bytes;
  cursor._dataView = void 0;
  cursor.positionReads = void 0;
  cursor.recursiveReadLimit = recursiveReadLimit;
  return cursor;
}

// node_modules/viem/_esm/utils/encoding/toRlp.js
function toRlp(bytes, to = "hex") {
  if (to === "hex")
    return ["0x", encodeHex(bytes)].join("");
  const encodable = getEncodable(bytes);
  const cursor = createCursor(new Uint8Array(encodable.length));
  encodable.encode(cursor);
  if (to === "hex")
    return bytesToHex2(cursor.bytes);
  return cursor.bytes;
}
var hexRegex = /^0x[0-9a-fA-F]*$/;
function encodeHex(value) {
  if (Array.isArray(value)) {
    let body2 = "";
    for (const item of value)
      body2 += encodeHex(item);
    return encodeHexPrefix(body2.length / 2, 192) + body2;
  }
  const body = (() => {
    if (typeof value === "string" && hexRegex.test(value)) {
      const hex = value.slice(2).toLowerCase();
      return hex.length % 2 ? `0${hex}` : hex;
    }
    if (value instanceof Uint8Array)
      return bytesToHex2(value).slice(2);
    return void 0;
  })();
  if (body === void 0) {
    const encodable = getEncodableBytes(value);
    const cursor = createCursor(new Uint8Array(encodable.length));
    encodable.encode(cursor);
    return bytesToHex2(cursor.bytes).slice(2);
  }
  if (body.length === 2 && body < "80")
    return body;
  return encodeHexPrefix(body.length / 2, 128) + body;
}
function encodeHexPrefix(length2, offset) {
  if (length2 <= 55)
    return (offset + length2).toString(16);
  const size2 = getSizeOfLength(length2);
  return (offset + 55 + size2).toString(16) + length2.toString(16).padStart(size2 * 2, "0");
}
function getEncodable(bytes) {
  if (Array.isArray(bytes))
    return getEncodableList(bytes.map((x) => getEncodable(x)));
  return getEncodableBytes(bytes);
}
function getEncodableList(list) {
  const bodyLength = list.reduce((acc, x) => acc + x.length, 0);
  const sizeOfBodyLength = getSizeOfLength(bodyLength);
  const length2 = (() => {
    if (bodyLength <= 55)
      return 1 + bodyLength;
    return 1 + sizeOfBodyLength + bodyLength;
  })();
  return {
    length: length2,
    encode(cursor) {
      if (bodyLength <= 55) {
        cursor.pushByte(192 + bodyLength);
      } else {
        cursor.pushByte(192 + 55 + sizeOfBodyLength);
        if (sizeOfBodyLength === 1)
          cursor.pushUint8(bodyLength);
        else if (sizeOfBodyLength === 2)
          cursor.pushUint16(bodyLength);
        else if (sizeOfBodyLength === 3)
          cursor.pushUint24(bodyLength);
        else
          cursor.pushUint32(bodyLength);
      }
      for (const { encode: encode3 } of list) {
        encode3(cursor);
      }
    }
  };
}
function getEncodableBytes(bytesOrHex) {
  const bytes = typeof bytesOrHex === "string" ? hexToBytes2(bytesOrHex) : bytesOrHex;
  const sizeOfBytesLength = getSizeOfLength(bytes.length);
  const length2 = (() => {
    if (bytes.length === 1 && bytes[0] < 128)
      return 1;
    if (bytes.length <= 55)
      return 1 + bytes.length;
    return 1 + sizeOfBytesLength + bytes.length;
  })();
  return {
    length: length2,
    encode(cursor) {
      if (bytes.length === 1 && bytes[0] < 128) {
        cursor.pushBytes(bytes);
      } else if (bytes.length <= 55) {
        cursor.pushByte(128 + bytes.length);
        cursor.pushBytes(bytes);
      } else {
        cursor.pushByte(128 + 55 + sizeOfBytesLength);
        if (sizeOfBytesLength === 1)
          cursor.pushUint8(bytes.length);
        else if (sizeOfBytesLength === 2)
          cursor.pushUint16(bytes.length);
        else if (sizeOfBytesLength === 3)
          cursor.pushUint24(bytes.length);
        else
          cursor.pushUint32(bytes.length);
        cursor.pushBytes(bytes);
      }
    }
  };
}
function getSizeOfLength(length2) {
  if (length2 < 2 ** 8)
    return 1;
  if (length2 < 2 ** 16)
    return 2;
  if (length2 < 2 ** 24)
    return 3;
  if (length2 < 2 ** 32)
    return 4;
  throw new BaseError("Length is too large.");
}

// node_modules/viem/_esm/utils/authorization/hashAuthorization.js
function hashAuthorization(parameters) {
  const { chainId, nonce, to } = parameters;
  const address = parameters.contractAddress ?? parameters.address;
  const hash = keccak256(concatHex([
    "0x05",
    toRlp([
      chainId ? numberToHex(chainId) : "0x",
      address,
      nonce ? numberToHex(nonce) : "0x"
    ])
  ]));
  if (to === "bytes")
    return hexToBytes2(hash);
  return hash;
}

// node_modules/viem/_esm/accounts/utils/signAuthorization.js
async function signAuthorization(parameters) {
  const { chainId, nonce, privateKey, to = "object" } = parameters;
  const address = parameters.contractAddress ?? parameters.address;
  const signature = await sign({
    hash: hashAuthorization({ address, chainId, nonce }),
    privateKey,
    to
  });
  if (to === "object")
    return {
      address,
      chainId,
      nonce,
      ...signature
    };
  return signature;
}

// node_modules/viem/_esm/constants/strings.js
var presignMessagePrefix = "Ethereum Signed Message:\n";

// node_modules/viem/_esm/utils/signature/toPrefixedMessage.js
function toPrefixedMessage(message_) {
  const message = (() => {
    if (typeof message_ === "string")
      return stringToHex(message_);
    if (typeof message_.raw === "string")
      return message_.raw.length % 2 ? `0x0${message_.raw.slice(2)}` : message_.raw;
    return bytesToHex2(message_.raw);
  })();
  const prefix = stringToHex(`${presignMessagePrefix}${size(message)}`);
  return concat([prefix, message]);
}

// node_modules/viem/_esm/utils/signature/hashMessage.js
function hashMessage(message, to_) {
  return keccak256(toPrefixedMessage(message), to_);
}

// node_modules/viem/_esm/accounts/utils/signMessage.js
async function signMessage({ message, privateKey }) {
  return await sign({ hash: hashMessage(message), privateKey, to: "hex" });
}

// node_modules/viem/_esm/utils/unit/Value.js
var exponents = {
  wei: 0,
  gwei: 9,
  szabo: 12,
  finney: 15,
  ether: 18
};
function format(value, decimals = 0) {
  if (!Number.isInteger(decimals) || decimals < 0)
    throw new InvalidDecimalsError({ decimals });
  let display = value.toString();
  const negative = display.startsWith("-");
  if (negative)
    display = display.slice(1);
  display = display.padStart(decimals, "0");
  const split3 = display.length - decimals;
  const integer = display.slice(0, split3);
  let end = display.length;
  while (end > split3 && display.charCodeAt(end - 1) === 48)
    end--;
  const fraction = display.slice(split3, end);
  return `${negative ? "-" : ""}${integer || "0"}${fraction ? `.${fraction}` : ""}`;
}
function formatGwei(wei, unit = "wei") {
  return format(wei, exponents.gwei - exponents[unit]);
}
var InvalidDecimalsError = class extends Error {
  name = "Value.InvalidDecimalsError";
  constructor({ decimals }) {
    super(`\`decimals\` must be a non-negative integer. Got \`${decimals}\`.`);
  }
};

// node_modules/viem/_esm/utils/unit/formatGwei.js
function formatGwei2(wei, unit = "wei") {
  return formatGwei(wei, unit);
}

// node_modules/viem/_esm/errors/transaction.js
function prettyPrint(args) {
  const entries = Object.entries(args).map(([key, value]) => {
    if (value === void 0 || value === false)
      return null;
    return [key, value];
  }).filter(Boolean);
  const maxLength2 = entries.reduce((acc, [key]) => Math.max(acc, key.length), 0);
  return entries.map(([key, value]) => `  ${`${key}:`.padEnd(maxLength2 + 1)}  ${value}`).join("\n");
}
var InvalidLegacyVError = class extends BaseError {
  constructor({ v }) {
    super(`Invalid \`v\` value "${v}". Expected 27 or 28.`, {
      name: "InvalidLegacyVError"
    });
  }
};
var InvalidSerializableTransactionError = class extends BaseError {
  constructor({ transaction }) {
    super("Cannot infer a transaction type from provided transaction.", {
      metaMessages: [
        "Provided Transaction:",
        "{",
        prettyPrint(transaction),
        "}",
        "",
        "To infer the type, either provide:",
        "- a `type` to the Transaction, or",
        "- an EIP-1559 Transaction with `maxFeePerGas`, or",
        "- an EIP-2930 Transaction with `gasPrice` & `accessList`, or",
        "- an EIP-4844 Transaction with `blobs`, `blobVersionedHashes`, `sidecars`, or",
        "- an EIP-7702 Transaction with `authorizationList`, or",
        "- a Legacy Transaction with `gasPrice`"
      ],
      name: "InvalidSerializableTransactionError"
    });
  }
};
var InvalidStorageKeySizeError = class extends BaseError {
  constructor({ storageKey }) {
    super(`Size for storage key "${storageKey}" is invalid. Expected 32 bytes. Got ${Math.floor((storageKey.length - 2) / 2)} bytes.`, { name: "InvalidStorageKeySizeError" });
  }
};

// node_modules/viem/_esm/utils/authorization/serializeAuthorizationList.js
function serializeAuthorizationList(authorizationList) {
  if (!authorizationList || authorizationList.length === 0)
    return [];
  const serializedAuthorizationList = [];
  for (const authorization of authorizationList) {
    const { chainId, nonce, ...signature } = authorization;
    const contractAddress = authorization.address;
    const signatureArray = toYParitySignatureArray({}, signature);
    if (signatureArray.length > 0 && signature.yParity)
      signatureArray[0] = toHex(signature.yParity);
    serializedAuthorizationList.push([
      chainId ? toHex(chainId) : "0x",
      contractAddress,
      nonce ? toHex(nonce) : "0x",
      ...signatureArray
    ]);
  }
  return serializedAuthorizationList;
}

// node_modules/viem/_esm/utils/blob/blobsToCommitments.js
function blobsToCommitments(parameters) {
  const { kzg } = parameters;
  const to = parameters.to ?? (typeof parameters.blobs[0] === "string" ? "hex" : "bytes");
  const blobs = typeof parameters.blobs[0] === "string" ? parameters.blobs.map((x) => hexToBytes2(x)) : parameters.blobs;
  const commitments = [];
  for (const blob of blobs)
    commitments.push(Uint8Array.from(kzg.blobToKzgCommitment(blob)));
  return to === "bytes" ? commitments : commitments.map((x) => bytesToHex2(x));
}

// node_modules/viem/_esm/utils/blob/blobsToProofs.js
function blobsToProofs(parameters) {
  const { kzg } = parameters;
  const to = parameters.to ?? (typeof parameters.blobs[0] === "string" ? "hex" : "bytes");
  const blobs = typeof parameters.blobs[0] === "string" ? parameters.blobs.map((x) => hexToBytes2(x)) : parameters.blobs;
  const commitments = typeof parameters.commitments[0] === "string" ? parameters.commitments.map((x) => hexToBytes2(x)) : parameters.commitments;
  const proofs = [];
  for (let i = 0; i < blobs.length; i++) {
    const blob = blobs[i];
    const commitment = commitments[i];
    proofs.push(Uint8Array.from(kzg.computeBlobKzgProof(blob, commitment)));
  }
  return to === "bytes" ? proofs : proofs.map((x) => bytesToHex2(x));
}

// node_modules/viem/node_modules/@noble/hashes/esm/_md.js
function setBigUint642(view, byteOffset, value, isLE3) {
  if (typeof view.setBigUint64 === "function")
    return view.setBigUint64(byteOffset, value, isLE3);
  const _32n3 = BigInt(32);
  const _u32_max = BigInt(4294967295);
  const wh = Number(value >> _32n3 & _u32_max);
  const wl = Number(value & _u32_max);
  const h = isLE3 ? 4 : 0;
  const l = isLE3 ? 0 : 4;
  view.setUint32(byteOffset + h, wh, isLE3);
  view.setUint32(byteOffset + l, wl, isLE3);
}
function Chi2(a, b, c) {
  return a & b ^ ~a & c;
}
function Maj2(a, b, c) {
  return a & b ^ a & c ^ b & c;
}
var HashMD2 = class extends Hash2 {
  constructor(blockLen, outputLen, padOffset, isLE3) {
    super();
    this.finished = false;
    this.length = 0;
    this.pos = 0;
    this.destroyed = false;
    this.blockLen = blockLen;
    this.outputLen = outputLen;
    this.padOffset = padOffset;
    this.isLE = isLE3;
    this.buffer = new Uint8Array(blockLen);
    this.view = createView2(this.buffer);
  }
  update(data) {
    aexists2(this);
    data = toBytes3(data);
    abytes3(data);
    const { view, buffer, blockLen } = this;
    const len = data.length;
    for (let pos = 0; pos < len; ) {
      const take = Math.min(blockLen - this.pos, len - pos);
      if (take === blockLen) {
        const dataView = createView2(data);
        for (; blockLen <= len - pos; pos += blockLen)
          this.process(dataView, pos);
        continue;
      }
      buffer.set(data.subarray(pos, pos + take), this.pos);
      this.pos += take;
      pos += take;
      if (this.pos === blockLen) {
        this.process(view, 0);
        this.pos = 0;
      }
    }
    this.length += data.length;
    this.roundClean();
    return this;
  }
  digestInto(out) {
    aexists2(this);
    aoutput2(out, this);
    this.finished = true;
    const { buffer, view, blockLen, isLE: isLE3 } = this;
    let { pos } = this;
    buffer[pos++] = 128;
    clean2(this.buffer.subarray(pos));
    if (this.padOffset > blockLen - pos) {
      this.process(view, 0);
      pos = 0;
    }
    for (let i = pos; i < blockLen; i++)
      buffer[i] = 0;
    setBigUint642(view, blockLen - 8, BigInt(this.length * 8), isLE3);
    this.process(view, 0);
    const oview = createView2(out);
    const len = this.outputLen;
    if (len % 4)
      throw new Error("_sha2: outputLen should be aligned to 32bit");
    const outLen = len / 4;
    const state = this.get();
    if (outLen > state.length)
      throw new Error("_sha2: outputLen bigger than state");
    for (let i = 0; i < outLen; i++)
      oview.setUint32(4 * i, state[i], isLE3);
  }
  digest() {
    const { buffer, outputLen } = this;
    this.digestInto(buffer);
    const res = buffer.slice(0, outputLen);
    this.destroy();
    return res;
  }
  _cloneInto(to) {
    to || (to = new this.constructor());
    to.set(...this.get());
    const { blockLen, buffer, length: length2, finished, destroyed, pos } = this;
    to.destroyed = destroyed;
    to.finished = finished;
    to.length = length2;
    to.pos = pos;
    if (length2 % blockLen)
      to.buffer.set(buffer);
    return to;
  }
  clone() {
    return this._cloneInto();
  }
};
var SHA256_IV2 = /* @__PURE__ */ Uint32Array.from([
  1779033703,
  3144134277,
  1013904242,
  2773480762,
  1359893119,
  2600822924,
  528734635,
  1541459225
]);

// node_modules/viem/node_modules/@noble/hashes/esm/sha2.js
var SHA256_K2 = /* @__PURE__ */ Uint32Array.from([
  1116352408,
  1899447441,
  3049323471,
  3921009573,
  961987163,
  1508970993,
  2453635748,
  2870763221,
  3624381080,
  310598401,
  607225278,
  1426881987,
  1925078388,
  2162078206,
  2614888103,
  3248222580,
  3835390401,
  4022224774,
  264347078,
  604807628,
  770255983,
  1249150122,
  1555081692,
  1996064986,
  2554220882,
  2821834349,
  2952996808,
  3210313671,
  3336571891,
  3584528711,
  113926993,
  338241895,
  666307205,
  773529912,
  1294757372,
  1396182291,
  1695183700,
  1986661051,
  2177026350,
  2456956037,
  2730485921,
  2820302411,
  3259730800,
  3345764771,
  3516065817,
  3600352804,
  4094571909,
  275423344,
  430227734,
  506948616,
  659060556,
  883997877,
  958139571,
  1322822218,
  1537002063,
  1747873779,
  1955562222,
  2024104815,
  2227730452,
  2361852424,
  2428436474,
  2756734187,
  3204031479,
  3329325298
]);
var SHA256_W2 = /* @__PURE__ */ new Uint32Array(64);
var SHA2562 = class extends HashMD2 {
  constructor(outputLen = 32) {
    super(64, outputLen, 8, false);
    this.A = SHA256_IV2[0] | 0;
    this.B = SHA256_IV2[1] | 0;
    this.C = SHA256_IV2[2] | 0;
    this.D = SHA256_IV2[3] | 0;
    this.E = SHA256_IV2[4] | 0;
    this.F = SHA256_IV2[5] | 0;
    this.G = SHA256_IV2[6] | 0;
    this.H = SHA256_IV2[7] | 0;
  }
  get() {
    const { A, B: B2, C, D, E, F, G, H } = this;
    return [A, B2, C, D, E, F, G, H];
  }
  // prettier-ignore
  set(A, B2, C, D, E, F, G, H) {
    this.A = A | 0;
    this.B = B2 | 0;
    this.C = C | 0;
    this.D = D | 0;
    this.E = E | 0;
    this.F = F | 0;
    this.G = G | 0;
    this.H = H | 0;
  }
  process(view, offset) {
    for (let i = 0; i < 16; i++, offset += 4)
      SHA256_W2[i] = view.getUint32(offset, false);
    for (let i = 16; i < 64; i++) {
      const W15 = SHA256_W2[i - 15];
      const W2 = SHA256_W2[i - 2];
      const s0 = rotr2(W15, 7) ^ rotr2(W15, 18) ^ W15 >>> 3;
      const s1 = rotr2(W2, 17) ^ rotr2(W2, 19) ^ W2 >>> 10;
      SHA256_W2[i] = s1 + SHA256_W2[i - 7] + s0 + SHA256_W2[i - 16] | 0;
    }
    let { A, B: B2, C, D, E, F, G, H } = this;
    for (let i = 0; i < 64; i++) {
      const sigma1 = rotr2(E, 6) ^ rotr2(E, 11) ^ rotr2(E, 25);
      const T1 = H + sigma1 + Chi2(E, F, G) + SHA256_K2[i] + SHA256_W2[i] | 0;
      const sigma0 = rotr2(A, 2) ^ rotr2(A, 13) ^ rotr2(A, 22);
      const T2 = sigma0 + Maj2(A, B2, C) | 0;
      H = G;
      G = F;
      F = E;
      E = D + T1 | 0;
      D = C;
      C = B2;
      B2 = A;
      A = T1 + T2 | 0;
    }
    A = A + this.A | 0;
    B2 = B2 + this.B | 0;
    C = C + this.C | 0;
    D = D + this.D | 0;
    E = E + this.E | 0;
    F = F + this.F | 0;
    G = G + this.G | 0;
    H = H + this.H | 0;
    this.set(A, B2, C, D, E, F, G, H);
  }
  roundClean() {
    clean2(SHA256_W2);
  }
  destroy() {
    this.set(0, 0, 0, 0, 0, 0, 0, 0);
    clean2(this.buffer);
  }
};
var sha2562 = /* @__PURE__ */ createHasher2(() => new SHA2562());

// node_modules/viem/node_modules/@noble/hashes/esm/sha256.js
var sha2563 = sha2562;

// node_modules/viem/_esm/utils/hash/sha256.js
function sha2564(value, to_) {
  const to = to_ || "hex";
  const bytes = sha2563(isHex(value, { strict: false }) ? toBytes2(value) : value);
  if (to === "bytes")
    return bytes;
  return toHex(bytes);
}

// node_modules/viem/_esm/utils/blob/commitmentToVersionedHash.js
function commitmentToVersionedHash(parameters) {
  const { commitment, version: version2 = 1 } = parameters;
  const to = parameters.to ?? (typeof commitment === "string" ? "hex" : "bytes");
  const versionedHash = sha2564(commitment, "bytes");
  versionedHash.set([version2], 0);
  return to === "bytes" ? versionedHash : bytesToHex2(versionedHash);
}

// node_modules/viem/_esm/utils/blob/commitmentsToVersionedHashes.js
function commitmentsToVersionedHashes(parameters) {
  const { commitments, version: version2 } = parameters;
  const to = parameters.to ?? (typeof commitments[0] === "string" ? "hex" : "bytes");
  const hashes = [];
  for (const commitment of commitments) {
    hashes.push(commitmentToVersionedHash({
      commitment,
      to,
      version: version2
    }));
  }
  return hashes;
}

// node_modules/viem/_esm/constants/blob.js
var blobsPerTransaction = 6;
var bytesPerFieldElement = 32;
var fieldElementsPerBlob = 4096;
var bytesPerBlob = bytesPerFieldElement * fieldElementsPerBlob;
var maxBytesPerTransaction = bytesPerBlob * blobsPerTransaction - // terminator byte (0x80).
1 - // zero byte (0x00) appended to each field element.
1 * fieldElementsPerBlob * blobsPerTransaction;

// node_modules/viem/_esm/constants/kzg.js
var versionedHashVersionKzg = 1;

// node_modules/viem/_esm/errors/blob.js
var BlobSizeTooLargeError = class extends BaseError {
  constructor({ maxSize, size: size2 }) {
    super("Blob size is too large.", {
      metaMessages: [`Max: ${maxSize} bytes`, `Given: ${size2} bytes`],
      name: "BlobSizeTooLargeError"
    });
  }
};
var EmptyBlobError = class extends BaseError {
  constructor() {
    super("Blob data must not be empty.", { name: "EmptyBlobError" });
  }
};
var InvalidVersionedHashSizeError = class extends BaseError {
  constructor({ hash, size: size2 }) {
    super(`Versioned hash "${hash}" size is invalid.`, {
      metaMessages: ["Expected: 32", `Received: ${size2}`],
      name: "InvalidVersionedHashSizeError"
    });
  }
};
var InvalidVersionedHashVersionError = class extends BaseError {
  constructor({ hash, version: version2 }) {
    super(`Versioned hash "${hash}" version is invalid.`, {
      metaMessages: [
        `Expected: ${versionedHashVersionKzg}`,
        `Received: ${version2}`
      ],
      name: "InvalidVersionedHashVersionError"
    });
  }
};

// node_modules/viem/_esm/utils/blob/toBlobs.js
function toBlobs(parameters) {
  const to = parameters.to ?? (typeof parameters.data === "string" ? "hex" : "bytes");
  const data = typeof parameters.data === "string" ? hexToBytes2(parameters.data) : parameters.data;
  const size_ = size(data);
  if (!size_)
    throw new EmptyBlobError();
  if (size_ > maxBytesPerTransaction)
    throw new BlobSizeTooLargeError({
      maxSize: maxBytesPerTransaction,
      size: size_
    });
  const blobs = [];
  let active = true;
  let position = 0;
  while (active) {
    const blob = createCursor(new Uint8Array(bytesPerBlob));
    let size2 = 0;
    while (size2 < fieldElementsPerBlob) {
      const bytes = data.slice(position, position + (bytesPerFieldElement - 1));
      blob.pushByte(0);
      blob.pushBytes(bytes);
      if (bytes.length < 31) {
        blob.pushByte(128);
        active = false;
        break;
      }
      size2++;
      position += 31;
    }
    blobs.push(blob);
  }
  return to === "bytes" ? blobs.map((x) => x.bytes) : blobs.map((x) => bytesToHex2(x.bytes));
}

// node_modules/viem/_esm/utils/blob/toBlobSidecars.js
function toBlobSidecars(parameters) {
  const { data, kzg, to } = parameters;
  const blobs = parameters.blobs ?? toBlobs({ data, to });
  const commitments = parameters.commitments ?? blobsToCommitments({ blobs, kzg, to });
  const proofs = parameters.proofs ?? blobsToProofs({ blobs, commitments, kzg, to });
  const sidecars = [];
  for (let i = 0; i < blobs.length; i++)
    sidecars.push({
      blob: blobs[i],
      commitment: commitments[i],
      proof: proofs[i]
    });
  return sidecars;
}

// node_modules/viem/_esm/constants/number.js
var maxInt8 = 2n ** (8n - 1n) - 1n;
var maxInt16 = 2n ** (16n - 1n) - 1n;
var maxInt24 = 2n ** (24n - 1n) - 1n;
var maxInt32 = 2n ** (32n - 1n) - 1n;
var maxInt40 = 2n ** (40n - 1n) - 1n;
var maxInt48 = 2n ** (48n - 1n) - 1n;
var maxInt56 = 2n ** (56n - 1n) - 1n;
var maxInt64 = 2n ** (64n - 1n) - 1n;
var maxInt72 = 2n ** (72n - 1n) - 1n;
var maxInt80 = 2n ** (80n - 1n) - 1n;
var maxInt88 = 2n ** (88n - 1n) - 1n;
var maxInt96 = 2n ** (96n - 1n) - 1n;
var maxInt104 = 2n ** (104n - 1n) - 1n;
var maxInt112 = 2n ** (112n - 1n) - 1n;
var maxInt120 = 2n ** (120n - 1n) - 1n;
var maxInt128 = 2n ** (128n - 1n) - 1n;
var maxInt136 = 2n ** (136n - 1n) - 1n;
var maxInt144 = 2n ** (144n - 1n) - 1n;
var maxInt152 = 2n ** (152n - 1n) - 1n;
var maxInt160 = 2n ** (160n - 1n) - 1n;
var maxInt168 = 2n ** (168n - 1n) - 1n;
var maxInt176 = 2n ** (176n - 1n) - 1n;
var maxInt184 = 2n ** (184n - 1n) - 1n;
var maxInt192 = 2n ** (192n - 1n) - 1n;
var maxInt200 = 2n ** (200n - 1n) - 1n;
var maxInt208 = 2n ** (208n - 1n) - 1n;
var maxInt216 = 2n ** (216n - 1n) - 1n;
var maxInt224 = 2n ** (224n - 1n) - 1n;
var maxInt232 = 2n ** (232n - 1n) - 1n;
var maxInt240 = 2n ** (240n - 1n) - 1n;
var maxInt248 = 2n ** (248n - 1n) - 1n;
var maxInt256 = 2n ** (256n - 1n) - 1n;
var minInt8 = -(2n ** (8n - 1n));
var minInt16 = -(2n ** (16n - 1n));
var minInt24 = -(2n ** (24n - 1n));
var minInt32 = -(2n ** (32n - 1n));
var minInt40 = -(2n ** (40n - 1n));
var minInt48 = -(2n ** (48n - 1n));
var minInt56 = -(2n ** (56n - 1n));
var minInt64 = -(2n ** (64n - 1n));
var minInt72 = -(2n ** (72n - 1n));
var minInt80 = -(2n ** (80n - 1n));
var minInt88 = -(2n ** (88n - 1n));
var minInt96 = -(2n ** (96n - 1n));
var minInt104 = -(2n ** (104n - 1n));
var minInt112 = -(2n ** (112n - 1n));
var minInt120 = -(2n ** (120n - 1n));
var minInt128 = -(2n ** (128n - 1n));
var minInt136 = -(2n ** (136n - 1n));
var minInt144 = -(2n ** (144n - 1n));
var minInt152 = -(2n ** (152n - 1n));
var minInt160 = -(2n ** (160n - 1n));
var minInt168 = -(2n ** (168n - 1n));
var minInt176 = -(2n ** (176n - 1n));
var minInt184 = -(2n ** (184n - 1n));
var minInt192 = -(2n ** (192n - 1n));
var minInt200 = -(2n ** (200n - 1n));
var minInt208 = -(2n ** (208n - 1n));
var minInt216 = -(2n ** (216n - 1n));
var minInt224 = -(2n ** (224n - 1n));
var minInt232 = -(2n ** (232n - 1n));
var minInt240 = -(2n ** (240n - 1n));
var minInt248 = -(2n ** (248n - 1n));
var minInt256 = -(2n ** (256n - 1n));
var maxUint8 = 2n ** 8n - 1n;
var maxUint16 = 2n ** 16n - 1n;
var maxUint24 = 2n ** 24n - 1n;
var maxUint32 = 2n ** 32n - 1n;
var maxUint40 = 2n ** 40n - 1n;
var maxUint48 = 2n ** 48n - 1n;
var maxUint56 = 2n ** 56n - 1n;
var maxUint64 = 2n ** 64n - 1n;
var maxUint72 = 2n ** 72n - 1n;
var maxUint80 = 2n ** 80n - 1n;
var maxUint88 = 2n ** 88n - 1n;
var maxUint96 = 2n ** 96n - 1n;
var maxUint104 = 2n ** 104n - 1n;
var maxUint112 = 2n ** 112n - 1n;
var maxUint120 = 2n ** 120n - 1n;
var maxUint128 = 2n ** 128n - 1n;
var maxUint136 = 2n ** 136n - 1n;
var maxUint144 = 2n ** 144n - 1n;
var maxUint152 = 2n ** 152n - 1n;
var maxUint160 = 2n ** 160n - 1n;
var maxUint168 = 2n ** 168n - 1n;
var maxUint176 = 2n ** 176n - 1n;
var maxUint184 = 2n ** 184n - 1n;
var maxUint192 = 2n ** 192n - 1n;
var maxUint200 = 2n ** 200n - 1n;
var maxUint208 = 2n ** 208n - 1n;
var maxUint216 = 2n ** 216n - 1n;
var maxUint224 = 2n ** 224n - 1n;
var maxUint232 = 2n ** 232n - 1n;
var maxUint240 = 2n ** 240n - 1n;
var maxUint248 = 2n ** 248n - 1n;
var maxUint256 = 2n ** 256n - 1n;

// node_modules/viem/_esm/errors/chain.js
var InvalidChainIdError = class extends BaseError {
  constructor({ chainId }) {
    super(typeof chainId === "number" ? `Chain ID "${chainId}" is invalid.` : "Chain ID is invalid.", { name: "InvalidChainIdError" });
  }
};

// node_modules/viem/_esm/errors/node.js
var FeeCapTooHighError = class extends BaseError {
  static nodeMessage = /max fee per gas higher than 2\^256-1|fee cap higher than 2\^256-1/;
  constructor({ cause, maxFeePerGas } = {}) {
    super(`The fee cap (\`maxFeePerGas\`${typeof maxFeePerGas === "bigint" ? ` = ${formatGwei2(maxFeePerGas)} gwei` : ""}) cannot be higher than the maximum allowed value (2^256-1).`, {
      cause,
      name: "FeeCapTooHighError"
    });
  }
};
var TipAboveFeeCapError = class extends BaseError {
  static nodeMessage = /max priority fee per gas higher than max fee per gas|tip higher than fee cap/;
  constructor({ cause, maxPriorityFeePerGas, maxFeePerGas } = {}) {
    super([
      `The provided tip (\`maxPriorityFeePerGas\`${typeof maxPriorityFeePerGas === "bigint" ? ` = ${formatGwei2(maxPriorityFeePerGas)} gwei` : ""}) cannot be higher than the fee cap (\`maxFeePerGas\`${typeof maxFeePerGas === "bigint" ? ` = ${formatGwei2(maxFeePerGas)} gwei` : ""}).`
    ].join("\n"), {
      cause,
      name: "TipAboveFeeCapError"
    });
  }
};

// node_modules/viem/_esm/utils/data/slice.js
function slice(value, start, end, { strict } = {}) {
  if (isHex(value, { strict: false }))
    return sliceHex(value, start, end, {
      strict
    });
  return sliceBytes(value, start, end, {
    strict
  });
}
function assertStartOffset(value, start) {
  if (typeof start === "number" && start > 0 && start > size(value) - 1)
    throw new SliceOffsetOutOfBoundsError({
      offset: start,
      position: "start",
      size: size(value)
    });
}
function assertEndOffset(value, start, end) {
  if (typeof start === "number" && typeof end === "number" && size(value) !== end - start) {
    throw new SliceOffsetOutOfBoundsError({
      offset: end,
      position: "end",
      size: size(value)
    });
  }
}
function sliceBytes(value_, start, end, { strict } = {}) {
  assertStartOffset(value_, start);
  const value = value_.slice(start, end);
  if (strict)
    assertEndOffset(value, start, end);
  return value;
}
function sliceHex(value_, start, end, { strict } = {}) {
  assertStartOffset(value_, start);
  const hex = value_.startsWith("0x") ? value_.slice(2) : value_.replace("0x", "");
  const value = `0x${hex.slice((start ?? 0) * 2, (end ?? value_.length) * 2)}`;
  if (strict)
    assertEndOffset(value, start, end);
  return value;
}

// node_modules/viem/_esm/utils/transaction/assertTransaction.js
function assertTransactionEIP7702(transaction) {
  const { authorizationList } = transaction;
  if (authorizationList) {
    for (const authorization of authorizationList) {
      const { chainId } = authorization;
      const address = authorization.address;
      if (!isAddress(address))
        throw new InvalidAddressError({ address });
      if (chainId < 0)
        throw new InvalidChainIdError({ chainId });
    }
  }
  assertTransactionEIP1559(transaction);
}
function assertTransactionEIP4844(transaction) {
  const { blobVersionedHashes } = transaction;
  if (blobVersionedHashes) {
    if (blobVersionedHashes.length === 0)
      throw new EmptyBlobError();
    for (const hash of blobVersionedHashes) {
      const size_ = size(hash);
      const version2 = hexToNumber2(slice(hash, 0, 1));
      if (size_ !== 32)
        throw new InvalidVersionedHashSizeError({ hash, size: size_ });
      if (version2 !== versionedHashVersionKzg)
        throw new InvalidVersionedHashVersionError({
          hash,
          version: version2
        });
    }
  }
  assertTransactionEIP1559(transaction);
}
function assertTransactionEIP1559(transaction) {
  const { chainId, maxPriorityFeePerGas, maxFeePerGas, to } = transaction;
  if (chainId <= 0)
    throw new InvalidChainIdError({ chainId });
  if (to && !isAddress(to))
    throw new InvalidAddressError({ address: to });
  if (maxFeePerGas && maxFeePerGas > maxUint256)
    throw new FeeCapTooHighError({ maxFeePerGas });
  if (typeof maxPriorityFeePerGas === "bigint" && typeof maxFeePerGas === "bigint" && maxPriorityFeePerGas > maxFeePerGas)
    throw new TipAboveFeeCapError({ maxFeePerGas, maxPriorityFeePerGas });
}
function assertTransactionEIP2930(transaction) {
  const { chainId, maxPriorityFeePerGas, gasPrice, maxFeePerGas, to } = transaction;
  if (chainId <= 0)
    throw new InvalidChainIdError({ chainId });
  if (to && !isAddress(to))
    throw new InvalidAddressError({ address: to });
  if (maxPriorityFeePerGas || maxFeePerGas)
    throw new BaseError("`maxFeePerGas`/`maxPriorityFeePerGas` is not a valid EIP-2930 Transaction attribute.");
  if (gasPrice && gasPrice > maxUint256)
    throw new FeeCapTooHighError({ maxFeePerGas: gasPrice });
}
function assertTransactionLegacy(transaction) {
  const { chainId, maxPriorityFeePerGas, gasPrice, maxFeePerGas, to } = transaction;
  if (to && !isAddress(to))
    throw new InvalidAddressError({ address: to });
  if (typeof chainId !== "undefined" && chainId <= 0)
    throw new InvalidChainIdError({ chainId });
  if (maxPriorityFeePerGas || maxFeePerGas)
    throw new BaseError("`maxFeePerGas`/`maxPriorityFeePerGas` is not a valid Legacy Transaction attribute.");
  if (gasPrice && gasPrice > maxUint256)
    throw new FeeCapTooHighError({ maxFeePerGas: gasPrice });
}

// node_modules/viem/_esm/utils/transaction/getTransactionType.js
function getTransactionType(transaction) {
  if (transaction.type)
    return transaction.type;
  if (typeof transaction.authorizationList !== "undefined")
    return "eip7702";
  if (typeof transaction.blobs !== "undefined" || typeof transaction.blobVersionedHashes !== "undefined" || typeof transaction.maxFeePerBlobGas !== "undefined" || typeof transaction.sidecars !== "undefined")
    return "eip4844";
  if (typeof transaction.maxFeePerGas !== "undefined" || typeof transaction.maxPriorityFeePerGas !== "undefined") {
    return "eip1559";
  }
  if (typeof transaction.gasPrice !== "undefined") {
    if (typeof transaction.accessList !== "undefined")
      return "eip2930";
    return "legacy";
  }
  throw new InvalidSerializableTransactionError({ transaction });
}

// node_modules/viem/_esm/utils/transaction/serializeAccessList.js
function serializeAccessList(accessList) {
  if (!accessList || accessList.length === 0)
    return [];
  const serializedAccessList = [];
  for (let i = 0; i < accessList.length; i++) {
    const { address, storageKeys } = accessList[i];
    for (let j = 0; j < storageKeys.length; j++) {
      if (storageKeys[j].length - 2 !== 64) {
        throw new InvalidStorageKeySizeError({ storageKey: storageKeys[j] });
      }
    }
    if (!isAddress(address, { strict: false })) {
      throw new InvalidAddressError({ address });
    }
    serializedAccessList.push([address, storageKeys]);
  }
  return serializedAccessList;
}

// node_modules/viem/_esm/utils/transaction/serializeTransaction.js
function serializeTransaction(transaction, signature) {
  const type = getTransactionType(transaction);
  if (type === "eip1559")
    return serializeTransactionEIP1559(transaction, signature);
  if (type === "eip2930")
    return serializeTransactionEIP2930(transaction, signature);
  if (type === "eip4844")
    return serializeTransactionEIP4844(transaction, signature);
  if (type === "eip7702")
    return serializeTransactionEIP7702(transaction, signature);
  return serializeTransactionLegacy(transaction, signature);
}
function serializeTransactionEIP7702(transaction, signature) {
  const { authorizationList, chainId, gas, nonce, to, value, maxFeePerGas, maxPriorityFeePerGas, accessList, data } = transaction;
  assertTransactionEIP7702(transaction);
  const serializedAccessList = serializeAccessList(accessList);
  const serializedAuthorizationList = serializeAuthorizationList(authorizationList);
  return concatHex([
    "0x04",
    toRlp([
      numberToHex(chainId),
      nonce ? numberToHex(nonce) : "0x",
      maxPriorityFeePerGas ? numberToHex(maxPriorityFeePerGas) : "0x",
      maxFeePerGas ? numberToHex(maxFeePerGas) : "0x",
      gas ? numberToHex(gas) : "0x",
      to ?? "0x",
      value ? numberToHex(value) : "0x",
      data ?? "0x",
      serializedAccessList,
      serializedAuthorizationList,
      ...toYParitySignatureArray(transaction, signature)
    ])
  ]);
}
function serializeTransactionEIP4844(transaction, signature) {
  const { chainId, gas, nonce, to, value, maxFeePerBlobGas, maxFeePerGas, maxPriorityFeePerGas, accessList, data } = transaction;
  assertTransactionEIP4844(transaction);
  let blobVersionedHashes = transaction.blobVersionedHashes;
  let sidecars = transaction.sidecars;
  if (transaction.blobs && (typeof blobVersionedHashes === "undefined" || typeof sidecars === "undefined")) {
    const blobs2 = typeof transaction.blobs[0] === "string" ? transaction.blobs : transaction.blobs.map((x) => bytesToHex2(x));
    const kzg = transaction.kzg;
    const commitments2 = blobsToCommitments({
      blobs: blobs2,
      kzg
    });
    if (typeof blobVersionedHashes === "undefined")
      blobVersionedHashes = commitmentsToVersionedHashes({
        commitments: commitments2
      });
    if (typeof sidecars === "undefined") {
      const proofs2 = blobsToProofs({ blobs: blobs2, commitments: commitments2, kzg });
      sidecars = toBlobSidecars({ blobs: blobs2, commitments: commitments2, proofs: proofs2 });
    }
  }
  const serializedAccessList = serializeAccessList(accessList);
  const serializedTransaction = [
    numberToHex(chainId),
    nonce ? numberToHex(nonce) : "0x",
    maxPriorityFeePerGas ? numberToHex(maxPriorityFeePerGas) : "0x",
    maxFeePerGas ? numberToHex(maxFeePerGas) : "0x",
    gas ? numberToHex(gas) : "0x",
    to ?? "0x",
    value ? numberToHex(value) : "0x",
    data ?? "0x",
    serializedAccessList,
    maxFeePerBlobGas ? numberToHex(maxFeePerBlobGas) : "0x",
    blobVersionedHashes ?? [],
    ...toYParitySignatureArray(transaction, signature)
  ];
  const blobs = [];
  const commitments = [];
  const proofs = [];
  if (sidecars)
    for (let i = 0; i < sidecars.length; i++) {
      const { blob, commitment, proof } = sidecars[i];
      blobs.push(blob);
      commitments.push(commitment);
      proofs.push(proof);
    }
  return concatHex([
    "0x03",
    sidecars ? (
      // If sidecars are enabled, envelope turns into a "wrapper":
      toRlp([serializedTransaction, blobs, commitments, proofs])
    ) : (
      // If sidecars are disabled, standard envelope is used:
      toRlp(serializedTransaction)
    )
  ]);
}
function serializeTransactionEIP1559(transaction, signature) {
  const { chainId, gas, nonce, to, value, maxFeePerGas, maxPriorityFeePerGas, accessList, data } = transaction;
  assertTransactionEIP1559(transaction);
  const serializedAccessList = serializeAccessList(accessList);
  const serializedTransaction = [
    numberToHex(chainId),
    nonce ? numberToHex(nonce) : "0x",
    maxPriorityFeePerGas ? numberToHex(maxPriorityFeePerGas) : "0x",
    maxFeePerGas ? numberToHex(maxFeePerGas) : "0x",
    gas ? numberToHex(gas) : "0x",
    to ?? "0x",
    value ? numberToHex(value) : "0x",
    data ?? "0x",
    serializedAccessList,
    ...toYParitySignatureArray(transaction, signature)
  ];
  return concatHex([
    "0x02",
    toRlp(serializedTransaction)
  ]);
}
function serializeTransactionEIP2930(transaction, signature) {
  const { chainId, gas, data, nonce, to, value, accessList, gasPrice } = transaction;
  assertTransactionEIP2930(transaction);
  const serializedAccessList = serializeAccessList(accessList);
  const serializedTransaction = [
    numberToHex(chainId),
    nonce ? numberToHex(nonce) : "0x",
    gasPrice ? numberToHex(gasPrice) : "0x",
    gas ? numberToHex(gas) : "0x",
    to ?? "0x",
    value ? numberToHex(value) : "0x",
    data ?? "0x",
    serializedAccessList,
    ...toYParitySignatureArray(transaction, signature)
  ];
  return concatHex([
    "0x01",
    toRlp(serializedTransaction)
  ]);
}
function serializeTransactionLegacy(transaction, signature) {
  const { chainId = 0, gas, data, nonce, to, value, gasPrice } = transaction;
  assertTransactionLegacy(transaction);
  let serializedTransaction = [
    nonce ? numberToHex(nonce) : "0x",
    gasPrice ? numberToHex(gasPrice) : "0x",
    gas ? numberToHex(gas) : "0x",
    to ?? "0x",
    value ? numberToHex(value) : "0x",
    data ?? "0x"
  ];
  if (signature) {
    const v = (() => {
      if (signature.v >= 35n) {
        const inferredChainId = (signature.v - 35n) / 2n;
        if (inferredChainId > 0)
          return signature.v;
        return 27n + (signature.v === 35n ? 0n : 1n);
      }
      if (chainId > 0)
        return BigInt(chainId * 2) + BigInt(35n + signature.v - 27n);
      const v2 = 27n + (signature.v === 27n ? 0n : 1n);
      if (signature.v !== v2)
        throw new InvalidLegacyVError({ v: signature.v });
      return v2;
    })();
    const r = trim(signature.r);
    const s = trim(signature.s);
    serializedTransaction = [
      ...serializedTransaction,
      numberToHex(v),
      r === "0x00" ? "0x" : r,
      s === "0x00" ? "0x" : s
    ];
  } else if (chainId > 0) {
    serializedTransaction = [
      ...serializedTransaction,
      numberToHex(chainId),
      "0x",
      "0x"
    ];
  }
  return toRlp(serializedTransaction);
}
function toYParitySignatureArray(transaction, signature_) {
  const signature = signature_ ?? transaction;
  const { v, yParity } = signature;
  if (typeof signature.r === "undefined")
    return [];
  if (typeof signature.s === "undefined")
    return [];
  if (typeof v === "undefined" && typeof yParity === "undefined")
    return [];
  const r = trim(signature.r);
  const s = trim(signature.s);
  const yParity_ = (() => {
    if (typeof yParity === "number")
      return yParity ? numberToHex(1) : "0x";
    if (v === 0n)
      return "0x";
    if (v === 1n)
      return numberToHex(1);
    return v === 27n ? "0x" : numberToHex(1);
  })();
  return [yParity_, r === "0x00" ? "0x" : r, s === "0x00" ? "0x" : s];
}

// node_modules/viem/_esm/accounts/utils/signTransaction.js
async function signTransaction(parameters) {
  const { privateKey, transaction, serializer = serializeTransaction } = parameters;
  const signableTransaction = (() => {
    if (transaction.type === "eip4844")
      return {
        ...transaction,
        sidecars: false
      };
    return transaction;
  })();
  const signature = await sign({
    hash: keccak256(await serializer(signableTransaction)),
    privateKey
  });
  return await serializer(transaction, signature);
}

// node_modules/viem/_esm/errors/abi.js
var AbiEncodingArrayLengthMismatchError = class extends BaseError {
  constructor({ expectedLength, givenLength, type }) {
    super([
      `ABI encoding array length mismatch for type ${type}.`,
      `Expected length: ${expectedLength}`,
      `Given length: ${givenLength}`
    ].join("\n"), { name: "AbiEncodingArrayLengthMismatchError" });
  }
};
var AbiEncodingBytesSizeMismatchError = class extends BaseError {
  constructor({ expectedSize, value }) {
    super(`Size of bytes "${value}" (bytes${size(value)}) does not match expected size (bytes${expectedSize}).`, { name: "AbiEncodingBytesSizeMismatchError" });
  }
};
var AbiEncodingLengthMismatchError = class extends BaseError {
  constructor({ expectedLength, givenLength }) {
    super([
      "ABI encoding params/values length mismatch.",
      `Expected length (params): ${expectedLength}`,
      `Given length (values): ${givenLength}`
    ].join("\n"), { name: "AbiEncodingLengthMismatchError" });
  }
};
var BytesSizeMismatchError = class extends BaseError {
  constructor({ expectedSize, givenSize }) {
    super(`Expected bytes${expectedSize}, got bytes${givenSize}.`, {
      name: "BytesSizeMismatchError"
    });
  }
};
var InvalidAbiEncodingTypeError = class extends BaseError {
  constructor(type, { docsPath }) {
    super([
      `Type "${type}" is not a valid encoding type.`,
      "Please provide a valid ABI type."
    ].join("\n"), { docsPath, name: "InvalidAbiEncodingTypeError" });
  }
};
var InvalidArrayError = class extends BaseError {
  constructor(value) {
    super([`Value "${value}" is not a valid array.`].join("\n"), {
      name: "InvalidArrayError"
    });
  }
};

// node_modules/viem/_esm/utils/regex.js
var bytesRegex = /^bytes([1-9]|1[0-9]|2[0-9]|3[0-2])?$/;
var integerRegex = /^(u?int)(8|16|24|32|40|48|56|64|72|80|88|96|104|112|120|128|136|144|152|160|168|176|184|192|200|208|216|224|232|240|248|256)?$/;

// node_modules/viem/_esm/utils/abi/encodeAbiParameters.js
function encodeAbiParameters(params, values) {
  if (params.length !== values.length)
    throw new AbiEncodingLengthMismatchError({
      expectedLength: params.length,
      givenLength: values.length
    });
  const compiled = new Array(params.length);
  const parts = new Array(params.length);
  for (let i = 0; i < params.length; i++) {
    compiled[i] = compile(params[i]);
    parts[i] = encode(compiled[i], values[i]);
  }
  return ["0x", encodeParts(compiled, parts)].join("");
}
var zeros = "0".repeat(64);
var integerBounds = /* @__PURE__ */ new Map();
function compile(param) {
  const compiled = {
    child: void 0,
    components: void 0,
    dynamic: false,
    kind: "other",
    length: null,
    max: 0n,
    min: 0n,
    param,
    signed: false,
    size: 0
  };
  if (typeof param !== "object" || param === null)
    return compiled;
  const { type } = param;
  if (typeof type !== "string")
    return compiled;
  const arrayComponents = getArrayComponents(type);
  if (arrayComponents) {
    const [length2, innerType] = arrayComponents;
    const child = compile({ ...param, type: innerType });
    compiled.kind = "array";
    compiled.length = length2;
    compiled.child = child;
    compiled.dynamic = length2 === null || child.dynamic;
    return compiled;
  }
  if (type === "tuple") {
    const { components } = param;
    if (components === void 0 || components === null)
      return compiled;
    compiled.kind = "tuple";
    compiled.components = Array.from({ length: components.length }, (_, i) => compile(components[i]));
    compiled.dynamic = compiled.components.some(({ dynamic }) => dynamic);
    return compiled;
  }
  if (type === "address")
    compiled.kind = "address";
  else if (type === "bool")
    compiled.kind = "bool";
  else if (type.startsWith("uint") || type.startsWith("int")) {
    const signed2 = type.startsWith("int");
    const [, , size2 = "256"] = integerRegex.exec(type) ?? [];
    const key = signed2 ? `i${size2}` : size2;
    let bounds = integerBounds.get(key);
    if (!bounds) {
      const max = 2n ** (BigInt(size2) - (signed2 ? 1n : 0n)) - 1n;
      bounds = [signed2 ? -max - 1n : 0n, max];
      integerBounds.set(key, bounds);
    }
    compiled.kind = "number";
    compiled.signed = signed2;
    compiled.size = Number(size2);
    compiled.min = bounds[0];
    compiled.max = bounds[1];
  } else if (type.startsWith("bytes")) {
    compiled.kind = "bytes";
    compiled.size = bytesRegex.test(type) ? Number(type.slice(5)) : -1;
    compiled.dynamic = !type.split("bytes")[1];
  } else if (type === "string") {
    compiled.kind = "string";
    compiled.dynamic = true;
  }
  return compiled;
}
function encode(compiled, value) {
  const { kind: kind2, param } = compiled;
  if (kind2 === "array")
    return encodeArrayValue(compiled, value);
  if (kind2 === "tuple")
    return encodeTupleValue(compiled, value);
  if (kind2 === "address") {
    if (!isAddress(value))
      throw new InvalidAddressError({ address: value });
    return `000000000000000000000000${value.toLowerCase().slice(2)}`;
  }
  if (kind2 === "bool") {
    if (typeof value !== "boolean")
      throw new BaseError(`Invalid boolean value: "${value}" (type: ${typeof value}). Expected: \`true\` or \`false\`.`);
    return value ? `${zeros.slice(1)}1` : zeros;
  }
  if (kind2 === "bytes") {
    const { size: size2 } = compiled;
    if (typeof value === "string" && value.length % 2 === 0 && value.startsWith("0x") && value.indexOf("0x", 2) === -1) {
      const data = value.slice(2);
      const length2 = data.length / 2;
      if (size2 === 0)
        return word(length2) + data.padEnd(Math.ceil(length2 / 32) * 64, "0");
      if (length2 === size2)
        return data.padEnd(64, "0");
    }
    return encodeBytes(value, { param }).encoded.slice(2);
  }
  if (kind2 === "number") {
    const { max, min, signed: signed2, size: size2 } = compiled;
    if (value > max || value < min)
      throw new IntegerOutOfRangeError({
        max: max.toString(),
        min: min.toString(),
        signed: signed2,
        size: size2 / 8,
        value: value.toString()
      });
    if (typeof value !== "bigint" && !(typeof value === "number" && Number.isSafeInteger(value)))
      return numberToHex(value, { size: 32, signed: signed2 }).slice(2);
    const hex = (value < 0 ? (1n << 256n) + BigInt(value) : value).toString(16);
    return zeros.slice(hex.length) + hex;
  }
  if (kind2 === "string") {
    const data = stringToHex(value).slice(2);
    const remainder = data.length % 64;
    return word(data.length / 2) + data + (remainder ? zeros.slice(remainder) : "");
  }
  const type = param.type;
  getArrayComponents(type);
  if (type === "tuple")
    param.components.length;
  throw new InvalidAbiEncodingTypeError(type, {
    docsPath: "/docs/contract/encodeAbiParameters"
  });
}
function encodeArrayValue(compiled, value) {
  const { length: length2 } = compiled;
  const child = compiled.child;
  if (!Array.isArray(value))
    throw new InvalidArrayError(value);
  if (length2 !== null && value.length !== length2)
    throw new AbiEncodingArrayLengthMismatchError({
      expectedLength: length2,
      givenLength: value.length,
      type: `${child.param.type}[${length2}]`
    });
  const dynamicChild = value.length === 0 ? isDynamicType(child.param) : child.dynamic;
  let data = "";
  if (dynamicChild) {
    let head = "";
    let offset = value.length * 32;
    for (let i = 0; i < value.length; i++) {
      const part = encode(child, value[i]);
      head += word(offset);
      data += part;
      offset += Math.ceil(part.length / 2);
    }
    data = head + data;
  } else
    for (let i = 0; i < value.length; i++)
      data += encode(child, value[i]);
  if (length2 === null)
    return word(value.length) + data;
  return data;
}
function encodeTupleValue(compiled, value) {
  const components = compiled.components;
  const isArray = Array.isArray(value);
  const parts = new Array(components.length);
  for (let i = 0; i < components.length; i++) {
    const component = components[i];
    parts[i] = encode(component, value[isArray ? i : component.param.name]);
  }
  if (compiled.dynamic)
    return encodeParts(components, parts);
  let data = "";
  for (let i = 0; i < parts.length; i++)
    data += parts[i];
  return data;
}
function encodeParts(compiled, parts) {
  let offset = 0;
  for (let i = 0; i < parts.length; i++)
    offset += compiled[i].dynamic ? 32 : Math.ceil(parts[i].length / 2);
  let head = "";
  let tail = "";
  for (let i = 0; i < parts.length; i++) {
    const part = parts[i];
    if (compiled[i].dynamic) {
      head += word(offset);
      tail += part;
      offset += Math.ceil(part.length / 2);
    } else
      head += part;
  }
  return head + tail;
}
function word(value) {
  const hex = value.toString(16);
  return zeros.slice(hex.length) + hex;
}
function encodeBytes(value, { param }) {
  const [, paramSize] = param.type.split("bytes");
  const hex = value.length % 2 ? `0x0${value.slice(2)}` : value;
  const bytesSize = size(hex);
  if (!paramSize) {
    let value_ = hex;
    if (bytesSize % 32 !== 0)
      value_ = padHex(value_, {
        dir: "right",
        size: Math.ceil(bytesSize / 32) * 32
      });
    return {
      dynamic: true,
      encoded: concatHex([
        padHex(numberToHex(bytesSize, { size: 32 })),
        value_
      ])
    };
  }
  if (bytesSize !== Number.parseInt(paramSize, 10))
    throw new AbiEncodingBytesSizeMismatchError({
      expectedSize: Number.parseInt(paramSize, 10),
      value
    });
  return { dynamic: false, encoded: padHex(hex, { dir: "right" }) };
}
function getArrayComponents(type) {
  const matches = type.match(/^(.*)\[(\d+)?\]$/);
  return matches ? (
    // Return `null` if the array is dynamic.
    [matches[2] ? Number(matches[2]) : null, matches[1]]
  ) : void 0;
}
function isDynamicType(param) {
  const { type } = param;
  if (type === "string")
    return true;
  if (type === "bytes")
    return true;
  if (type.endsWith("[]"))
    return true;
  if (type === "tuple")
    return param.components.some(isDynamicType);
  const arrayComponents = getArrayComponents(type);
  if (arrayComponents)
    return isDynamicType({ ...param, type: arrayComponents[1] });
  return false;
}

// node_modules/viem/_esm/utils/stringify.js
var stringify = (value, replacer, space) => JSON.stringify(value, (key, value_) => {
  const value2 = typeof value_ === "bigint" ? value_.toString() : value_;
  return typeof replacer === "function" ? replacer(key, value2) : value2;
}, space);

// node_modules/viem/_esm/errors/typedData.js
var InvalidDomainError = class extends BaseError {
  constructor({ domain }) {
    super(`Invalid domain "${stringify(domain)}".`, {
      metaMessages: ["Must be a valid EIP-712 domain."],
      name: "InvalidDomainError"
    });
  }
};
var InvalidPrimaryTypeError = class extends BaseError {
  constructor({ primaryType, types }) {
    super(`Invalid primary type \`${primaryType}\` must be one of \`${JSON.stringify(Object.keys(types))}\`.`, {
      docsPath: "/api/glossary/Errors#typeddatainvalidprimarytypeerror",
      metaMessages: ["Check that the primary type is a key in `types`."],
      name: "InvalidPrimaryTypeError"
    });
  }
};
var InvalidStructTypeError = class extends BaseError {
  constructor({ type }) {
    super(`Struct type "${type}" is invalid.`, {
      metaMessages: [
        'Struct type must contain only letters, digits, "_", "$" and ":", and must not be a Solidity type.'
      ],
      name: "InvalidStructTypeError"
    });
  }
};
var InvalidTypedDataTypeError = class extends BaseError {
  constructor({ type }) {
    const isAlias = /^u?int(\[[0-9]*\])*$/.test(type);
    super(`Type "${type}" is not a valid EIP-712 type.`, {
      metaMessages: isAlias ? [`Use "${type.replace(/^(u?int)/, "$&256")}" instead.`] : void 0,
      name: "InvalidTypedDataTypeError"
    });
  }
};

// node_modules/viem/_esm/utils/typedData.js
function validateTypedData(parameters) {
  const { domain, message, primaryType, types } = parameters;
  const validateData = (struct, data) => {
    for (const param of struct) {
      const { name, type } = param;
      const value = data[name];
      const integerMatch = type.match(integerRegex);
      if (integerMatch && (typeof value === "number" || typeof value === "bigint")) {
        const [_type, base, size_] = integerMatch;
        numberToHex(value, {
          signed: base === "int",
          size: Number.parseInt(size_, 10) / 8
        });
      }
      if (type === "address" && typeof value === "string" && !isAddress(value))
        throw new InvalidAddressError({ address: value });
      const bytesMatch = type.match(bytesRegex);
      if (bytesMatch) {
        const [_type, size_] = bytesMatch;
        if (size_ && size(value) !== Number.parseInt(size_, 10))
          throw new BytesSizeMismatchError({
            expectedSize: Number.parseInt(size_, 10),
            givenSize: size(value)
          });
      }
      if (Object.hasOwn(types, type))
        validateData(types[type], value);
      if (type.endsWith("]"))
        validateArray(type, value);
    }
  };
  const validateArray = (type, value) => {
    if (!Array.isArray(value))
      return;
    const inner = type.slice(0, type.lastIndexOf("["));
    const length2 = type.slice(type.lastIndexOf("[") + 1, -1);
    if (length2 && value.length !== Number.parseInt(length2, 10))
      throw new AbiEncodingArrayLengthMismatchError({
        expectedLength: Number.parseInt(length2, 10),
        givenLength: value.length,
        type
      });
    for (const item of value)
      if (inner.endsWith("]"))
        validateArray(inner, item);
      else if (Object.hasOwn(types, inner) && item)
        validateData(types[inner], item);
  };
  for (const type of Object.keys(types))
    validateReference(type);
  for (const struct of Object.values(types))
    for (const field of struct ?? [])
      validateField2(field.type, types);
  if (types.EIP712Domain && domain) {
    if (typeof domain !== "object")
      throw new InvalidDomainError({ domain });
    validateData(types.EIP712Domain, domain);
  }
  if (primaryType !== "EIP712Domain") {
    if (types[primaryType])
      validateData(types[primaryType], message);
    else
      throw new InvalidPrimaryTypeError({ primaryType, types });
  }
}
function getTypesForEIP712Domain({ domain }) {
  return [
    domain?.name != null && { name: "name", type: "string" },
    domain?.version != null && { name: "version", type: "string" },
    domain?.chainId != null && { name: "chainId", type: "uint256" },
    domain?.verifyingContract != null && {
      name: "verifyingContract",
      type: "address"
    },
    domain?.salt != null && { name: "salt", type: "bytes32" }
  ].filter(Boolean);
}
function validateField2(type, types) {
  const baseType = type.replace(/(\[[0-9]*\])+$/, "");
  if (baseType === "int" || baseType === "uint")
    throw new InvalidTypedDataTypeError({ type });
  if (!Object.hasOwn(types, baseType) && !isSolidityType(baseType))
    throw new InvalidTypedDataTypeError({ type });
}
function isSolidityType(type) {
  return type === "address" || type === "bool" || type === "string" || bytesRegex.test(type) || integerRegex.test(type);
}
function validateReference(type) {
  if (!/^[A-Za-z0-9_$:]+$/.test(type) || type === "address" || type === "bool" || type === "string" || /^(u?int|bytes)[0-9]*$/.test(type))
    throw new InvalidStructTypeError({ type });
}

// node_modules/viem/_esm/utils/signature/hashTypedData.js
function hashTypedData(parameters) {
  const { domain = {}, message, primaryType } = parameters;
  const types = {
    EIP712Domain: getTypesForEIP712Domain({ domain }),
    ...parameters.types
  };
  validateTypedData({
    domain,
    message,
    primaryType,
    types
  });
  const parts = ["0x1901"];
  if (domain)
    parts.push(hashDomain({
      domain,
      types
    }));
  if (primaryType !== "EIP712Domain")
    parts.push(hashStruct({
      data: message,
      primaryType,
      types
    }));
  return keccak256(concat(parts));
}
function hashDomain({ domain, types }) {
  return hashStruct({
    data: domain,
    primaryType: "EIP712Domain",
    types
  });
}
function hashStruct({ data, primaryType, types }) {
  const encoded = encodeData({
    data,
    primaryType,
    typeHashes: /* @__PURE__ */ new Map(),
    types
  });
  return keccak256(encoded);
}
function encodeData({ data, primaryType, typeHashes, types }) {
  const encodedTypes = [{ type: "bytes32" }];
  const encodedValues = [
    typeHashes.get(primaryType) ?? (() => {
      const hash = hashType({ primaryType, types });
      typeHashes.set(primaryType, hash);
      return hash;
    })()
  ];
  for (const field of types[primaryType]) {
    const [type, value] = encodeField({
      typeHashes,
      types,
      name: field.name,
      type: field.type,
      value: data[field.name]
    });
    encodedTypes.push(type);
    encodedValues.push(value);
  }
  return encodeAbiParameters(encodedTypes, encodedValues);
}
function hashType({ primaryType, types }) {
  const encodedHashType = toHex(encodeType({ primaryType, types }));
  return keccak256(encodedHashType);
}
function encodeType({ primaryType, types }) {
  let result = "";
  const unsortedDeps = findTypeDependencies({ primaryType, types });
  unsortedDeps.delete(primaryType);
  const deps = [primaryType, ...Array.from(unsortedDeps).sort()];
  for (const type of deps) {
    result += `${type}(${types[type].map(({ name, type: t }) => `${t} ${name}`).join(",")})`;
  }
  return result;
}
function findTypeDependencies({ primaryType: primaryType_, types }, results = /* @__PURE__ */ new Set()) {
  const primaryType = primaryType_.replace(/(\[[0-9]*\])+$/, "");
  if (results.has(primaryType) || types[primaryType] === void 0) {
    return results;
  }
  results.add(primaryType);
  for (const field of types[primaryType]) {
    findTypeDependencies({ primaryType: field.type, types }, results);
  }
  return results;
}
function encodeField({ typeHashes, types, name, type, value }) {
  if (types[type] !== void 0) {
    return [
      { type: "bytes32" },
      keccak256(encodeData({ data: value, primaryType: type, typeHashes, types }))
    ];
  }
  if (type === "bytes")
    return [{ type: "bytes32" }, keccak256(value)];
  if (type === "string")
    return [{ type: "bytes32" }, keccak256(toHex(value))];
  if (type.lastIndexOf("]") === type.length - 1) {
    const parsedType = type.slice(0, type.lastIndexOf("["));
    const typeValuePairs = value.map((item) => encodeField({
      name,
      type: parsedType,
      typeHashes,
      types,
      value: item
    }));
    return [
      { type: "bytes32" },
      keccak256(encodeAbiParameters(typeValuePairs.map(([t]) => t), typeValuePairs.map(([, v]) => v)))
    ];
  }
  return [{ type }, value];
}

// node_modules/viem/_esm/accounts/utils/signTypedData.js
async function signTypedData(parameters) {
  const { privateKey, ...typedData } = parameters;
  return await sign({
    hash: hashTypedData(typedData),
    privateKey,
    to: "hex"
  });
}

// node_modules/viem/_esm/accounts/privateKeyToAccount.js
function privateKeyToAccount(privateKey, options = {}) {
  const { nonceManager } = options;
  const publicKey = toHex(secp256k1.getPublicKey(privateKey.slice(2), false));
  const address = publicKeyToAddress(publicKey);
  const account = toAccount({
    address,
    nonceManager,
    async sign({ hash }) {
      return sign({ hash, privateKey, to: "hex" });
    },
    async signAuthorization(authorization) {
      return signAuthorization({ ...authorization, privateKey });
    },
    async signMessage({ message }) {
      return signMessage({ message, privateKey });
    },
    async signTransaction(transaction, { serializer } = {}) {
      return signTransaction({ privateKey, transaction, serializer });
    },
    async signTypedData(typedData) {
      return signTypedData({ ...typedData, privateKey });
    }
  });
  return {
    ...account,
    publicKey,
    source: "privateKey"
  };
}

// src/runner/cli.ts
init_hl();
import { dirname, join, resolve } from "node:path";
import { parseArgs } from "node:util";

// src/lib/outcomes.ts
init_sizing();
var SHOWN = ["above", "touch", "range", "bucket", "rate"];
var VENUES = { out: "Outcome.xyz", skew: "Skew", fox: "Outfox", txyz: "trade[XYZ] Events" };
var venueName = (venue) => venue ? VENUES[venue] ?? venue : "Hyperliquid";
var outcomeCoin = (id, side) => `#${10 * id + side}`;
function readFields(description) {
  const out = {};
  for (const part of description.split("|")) {
    const at2 = part.indexOf(":");
    if (at2 > 0) out[part.slice(0, at2).trim()] = part.slice(at2 + 1).trim();
  }
  return out;
}
function readTime(text2) {
  const m = /^(\d{4})(\d{2})(\d{2})-(\d{2})(\d{2})$/.exec(text2 ?? "");
  if (!m) return null;
  const ms = Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]), Number(m[4]), Number(m[5]));
  return Number.isFinite(ms) ? ms : null;
}
var positive = (text2) => {
  const n = Number(text2);
  return Number.isFinite(n) && n > 0 ? n : null;
};
var scaleOf = (raw) => {
  const n = Number(raw.deployerFeeScale);
  return raw.deployerFeeScale !== void 0 && Number.isFinite(n) && n >= 0 && n <= 10 ? n : 0;
};
function parseOutcome(raw, question) {
  const f = readFields(raw.description ?? "");
  const template = (raw.name ?? "").replace(/^template:/, "");
  const sideName = (i, fallback) => (raw.sideSpecs?.[i]?.name ?? fallback).replace(/^template:/, "") || fallback;
  const q = question ? readFields(question.description ?? "") : {};
  const base = {
    id: raw.outcome,
    kind: "other",
    underlying: f.perp ?? f.underlying ?? "",
    feed: "",
    level: null,
    low: null,
    high: null,
    atLevel: "no",
    expiry: readTime(f.time ?? f.expiry),
    priceSource: f.priceDescription ?? "",
    seconds: positive(f.seconds),
    sides: [sideName(0, "Yes"), sideName(1, "No")],
    quote: raw.quoteToken ?? "USDC",
    venue: raw.venue ?? "",
    feeScale: scaleOf(raw),
    question: question?.question ?? null,
    questionTitle: "",
    raw
  };
  const other = base;
  if (question && question.fallbackOutcome === raw.outcome) return other;
  if (/^policyRate(Decrease|Increase|NoChange|Bucket)$/.test(template)) {
    const who = [q.institution, q.decisionLabel].filter(Boolean).join(" ");
    return { ...base, kind: "rate", expiry: readTime(q.scheduledDecision), questionTitle: who ? `${who} rate decision` : "" };
  }
  if (q.class === "priceBucket") {
    const [p1, p2] = (q.priceThresholds ?? "").split(",").map((x) => positive(x));
    const index = Number(f.index);
    const expiry = readTime(q.expiry);
    if (!p1 || !p2 || p2 <= p1 || !expiry || !q.underlying || ![0, 1, 2].includes(index)) return other;
    const band = index === 0 ? { low: null, high: p1 } : index === 1 ? { low: p1, high: p2 } : { low: p2, high: null };
    return { ...base, kind: "bucket", underlying: q.underlying, expiry, ...band, priceSource: "the mark price, interpolated at the time" };
  }
  if (template === "binaryPriceExternal") {
    const level = positive(f.threshold);
    return level && base.expiry && f.shortName ? { ...base, kind: "above", underlying: f.shortName, feed: f.feed ?? "", level } : other;
  }
  if (!base.underlying) return other;
  if (f.class === "priceBinary") {
    const level = positive(f.targetPrice);
    return level && base.expiry ? { ...base, kind: "above", level, atLevel: "yes", priceSource: base.priceSource || "the mark price, interpolated at the time" } : other;
  }
  if (template === "binaryPrice") {
    const level = positive(f.threshold);
    return level && base.expiry ? { ...base, kind: "above", level } : other;
  }
  if (template === "priceTouch") {
    const level = positive(f.target);
    return level && base.expiry ? { ...base, kind: "touch", level } : other;
  }
  if (template === "scalarPrice") {
    const low = positive(f.low);
    const high = positive(f.high);
    return low && high && high > low && base.expiry ? { ...base, kind: "range", low, high } : other;
  }
  return other;
}
function parseOutcomes(meta) {
  const owner = /* @__PURE__ */ new Map();
  for (const q of meta.questions ?? []) {
    for (const id of q.namedOutcomes ?? []) owner.set(id, q);
    if (q.fallbackOutcome !== void 0) owner.set(q.fallbackOutcome, q);
  }
  return meta.outcomes.filter((raw) => raw && Number.isInteger(raw.outcome)).map((raw) => parseOutcome(raw, owner.get(raw.outcome) ?? null));
}
var OUTCOME_BASE = { taker: 7e-4, maker: 4e-4 };
var feeMultiplier = (o) => o.feeScale + Math.max(o.feeScale, 1);
var levelText = (n) => n.toLocaleString("en-US", { maximumFractionDigits: n < 10 ? 4 : n < 1e3 ? 3 : 2 });
var shortUnderlying = (u) => u.split(":").pop() ?? u;
function feedName(feed) {
  if (!feed) return "Hyperliquid";
  if (/chain\.link/i.test(feed)) return "Chainlink";
  try {
    return new URL(feed).host;
  } catch {
    return feed;
  }
}
function whenText(ms) {
  const d = new Date(ms);
  const day2 = d.toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
  const time2 = `${String(d.getUTCHours()).padStart(2, "0")}:${String(d.getUTCMinutes()).padStart(2, "0")}`;
  return `${time2} UTC, ${day2}`;
}
function bandText(o) {
  if (o.low === null) return `below ${levelText(o.high)}`;
  if (o.high === null) return `at or above ${levelText(o.low)}`;
  return `from ${levelText(o.low)} to ${levelText(o.high)}`;
}
var RATE_ANSWER = { policyRateDecrease: "a cut", policyRateIncrease: "a rise", policyRateNoChange: "no change" };
function outcomeTitle(o) {
  const u = shortUnderlying(o.underlying);
  const when2 = o.expiry ? whenText(o.expiry) : "";
  if (o.kind === "above") return `${u} above ${levelText(o.level)} at ${when2}${o.feed ? ` (${feedName(o.feed)})` : ""}`;
  if (o.kind === "touch") return `${u} touches ${levelText(o.level)} before ${when2}`;
  if (o.kind === "range") return `${u} between ${levelText(o.low)} and ${levelText(o.high)} at ${when2}`;
  if (o.kind === "bucket") return `${u} ${bandText(o)} at ${when2}`;
  if (o.kind === "rate") {
    const template = o.raw.name.replace(/^template:/, "");
    const answer = RATE_ANSWER[template] ?? (readFields(o.raw.description).bucketLabel || template.replace(/^policyRate/, "").replace(/([a-z])([A-Z])/g, "$1 $2").toLowerCase());
    return o.questionTitle ? `${o.questionTitle}: ${answer}` : `Policy rate: ${answer}`;
  }
  return o.raw.name.replace(/^template:/, "");
}
function settleFraction(o, price) {
  if (o.kind === "above") return (o.atLevel === "yes" ? price >= o.level : price > o.level) ? 1 : 0;
  if (o.kind === "range") return Math.min(1, Math.max(0, (price - o.low) / (o.high - o.low)));
  if (o.kind === "bucket") return (o.low === null || price >= o.low) && (o.high === null || price < o.high) ? 1 : 0;
  return null;
}
function normCdf(x) {
  const t = 1 / (1 + 0.3275911 * Math.abs(x) / Math.SQRT2);
  const erf = 1 - ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-(x * x) / 2);
  return x >= 0 ? 0.5 * (1 + erf) : 0.5 * (1 - erf);
}
var YEAR_MS = 365 * 24 * 3600 * 1e3;
function realisedVol(closes, barMs) {
  const moves = [];
  for (let i = 1; i < closes.length; i++) if (closes[i] > 0 && closes[i - 1] > 0) moves.push(Math.log(closes[i] / closes[i - 1]));
  if (moves.length < 20 || barMs <= 0) return null;
  const mean2 = moves.reduce((a, b) => a + b, 0) / moves.length;
  const variance2 = moves.reduce((a, b) => a + (b - mean2) ** 2, 0) / (moves.length - 1);
  const vol = Math.sqrt(variance2 * (YEAR_MS / barMs));
  return vol > 0 && Number.isFinite(vol) ? vol : null;
}
function fairValue(o, spot, vol, now) {
  if (!o.expiry || !(spot > 0) || !(vol > 0)) return null;
  const t = (o.expiry - now) / YEAR_MS;
  const sd2 = vol * Math.sqrt(Math.max(t, 0));
  const over = (k) => normCdf((Math.log(spot / k) - sd2 * sd2 / 2) / sd2);
  if (o.kind === "above") {
    if (t <= 0) return settleFraction(o, spot);
    return over(o.level);
  }
  if (o.kind === "bucket") {
    if (t <= 0) return settleFraction(o, spot);
    return (o.low === null ? 1 : over(o.low)) - (o.high === null ? 0 : over(o.high));
  }
  if (o.kind === "touch") {
    if (t <= 0) return 0;
    const distance = Math.abs(Math.log(o.level / spot));
    return Math.min(1, 2 * normCdf(-distance / (vol * Math.sqrt(t))));
  }
  if (o.kind === "range") {
    if (t <= 0) return settleFraction(o, spot);
    const s = vol * Math.sqrt(t);
    const d2 = (k) => (Math.log(spot / k) - s * s / 2) / s;
    const above = (k) => normCdf(d2(k));
    const partial = (k) => spot * normCdf(d2(k) + s);
    const [lo, hi] = [o.low, o.high];
    const between = (partial(lo) - partial(hi) - lo * (above(lo) - above(hi))) / (hi - lo);
    return Math.min(1, Math.max(0, between + above(hi)));
  }
  return null;
}
async function fetchOutcomes(post) {
  const [meta, mids] = await Promise.all([post({ type: "outcomeMeta" }), post({ type: "allMids" })]);
  if (!meta || !Array.isArray(meta.outcomes)) throw new Error("Hyperliquid did not send its list of outcomes.");
  const prices = mids ?? {};
  const quotes = parseOutcomes(meta).map((outcome) => {
    const mid = Number(prices[outcomeCoin(outcome.id, 0)]);
    return { outcome, mid: mid > 0 && mid < 1 ? mid : null };
  });
  const doubtful = quotes.filter((q) => q.mid === 0.5 && SHOWN.includes(q.outcome.kind));
  await Promise.all(
    doubtful.map(async (q) => {
      try {
        const market = quoted(await fetchOutcomeBook(post, q.outcome.id, 0));
        q.mid = market ? market.mid : null;
      } catch {
        q.mid = null;
      }
    })
  );
  return quotes;
}
async function fetchOutcomeBook(post, id, side) {
  const book = await post({ type: "l2Book", coin: outcomeCoin(id, side) });
  const read = (levels) => (levels ?? []).map((l) => ({ px: Number(l.px), sz: Number(l.sz) })).filter((l) => l.px > 0 && l.px < 1 && l.sz > 0);
  return { bids: read(book?.levels?.[0]), asks: read(book?.levels?.[1]), time: Number(book?.time) || 0 };
}
function quoted(book, maxSpread = 0.2) {
  const bid = Math.max(0, ...book.bids.map((l) => l.px));
  const ask = Math.min(1, ...book.asks.map((l) => l.px));
  if (!(bid > 0) || !(ask < 1) || ask <= bid || ask - bid > maxSpread) return null;
  return { bid, ask, mid: (bid + ask) / 2, spread: ask - bid };
}
var HOUR = 36e5;
async function fetchUnderlyings(post, names, now) {
  const dexes = [...new Set(names.map((n) => n.includes(":") ? n.split(":")[0] : ""))];
  const mids = {};
  await Promise.all(
    dexes.map(async (dex) => {
      try {
        Object.assign(mids, await post(dex ? { type: "allMids", dex } : { type: "allMids" }));
      } catch {
      }
    })
  );
  const out = {};
  await Promise.all(
    names.map(async (name) => {
      const spot = Number(mids[name]);
      let vol = null;
      try {
        const candles = await post({ type: "candleSnapshot", req: { coin: name, interval: "1h", startTime: now - 7 * 24 * HOUR, endTime: now } });
        vol = realisedVol((Array.isArray(candles) ? candles : []).map((c) => Number(c.c)), HOUR);
      } catch {
        vol = null;
      }
      out[name] = { spot: spot > 0 ? spot : null, vol };
    })
  );
  return out;
}
async function researchTable(post, now) {
  const open = (await fetchOutcomes(post)).filter((q) => SHOWN.includes(q.outcome.kind) && (q.outcome.expiry === null || q.outcome.expiry > now));
  const under = await fetchUnderlyings(post, [...new Set(open.map((q) => q.outcome.underlying).filter(Boolean))], now);
  return open.map((q) => outcomeRow(q, under[q.outcome.underlying]?.spot ?? null, under[q.outcome.underlying]?.vol ?? null, now)).sort(byTimeAndLevel);
}
function outcomeRow(q, spot, vol, now) {
  const o = q.outcome;
  const fair = spot && vol ? fairValue(o, spot, vol, now) : null;
  return {
    id: o.id,
    title: outcomeTitle(o),
    kind: o.kind,
    underlying: o.underlying,
    level: o.level,
    low: o.low,
    high: o.high,
    atLevel: o.atLevel,
    expiry: o.expiry,
    hoursLeft: o.expiry ? (o.expiry - now) / 36e5 : null,
    market: q.mid,
    fair,
    edge: fair !== null && q.mid !== null ? fair - q.mid : null,
    spot,
    vol,
    venue: o.venue,
    feeMultiplier: feeMultiplier(o),
    feed: o.feed,
    question: o.question
  };
}
function byTimeAndLevel(a, b) {
  const rank = (k) => k === "above" ? 0 : k === "bucket" ? 1 : 2;
  const at2 = (r) => r.level ?? r.low ?? -Infinity;
  return (a.expiry ?? Infinity) - (b.expiry ?? Infinity) || a.underlying.localeCompare(b.underlying) || rank(a.kind) - rank(b.kind) || (at2(a) === at2(b) ? 0 : at2(a) < at2(b) ? -1 : 1);
}
function outcomesCsv(rows) {
  const n = (x, d = 4) => x === null || !Number.isFinite(x) ? "" : String(Number(x.toFixed(d)));
  const head = "id,kind,underlying,level,low,high,at_level_settles,expiry_utc,hours_left,market,fair,edge,spot,vol_annual,venue,fee_multiplier,feed,question,title";
  const lines = rows.map(
    (r) => [
      r.id,
      r.kind,
      r.underlying,
      n(r.level, 6),
      n(r.low, 6),
      n(r.high, 6),
      r.kind === "above" ? r.atLevel : "",
      r.expiry ? new Date(r.expiry).toISOString() : "",
      n(r.hoursLeft, 2),
      n(r.market, 5),
      n(r.fair, 5),
      n(r.edge, 5),
      n(r.spot, 6),
      n(r.vol, 4),
      r.venue,
      r.feeMultiplier,
      r.feed,
      r.question ?? "",
      `"${r.title.replace(/"/g, '""')}"`
    ].join(",")
  );
  return [head, ...lines].join("\n") + "\n";
}

// src/lib/outcomeRecord.ts
init_sizing();
var MIN = 6e4;
var HOUR2 = 60 * MIN;
var RECORD_FILES = { outcomes: "outcomes.csv", settled: "settled.csv" };
var quotesFile = (t) => `quotes-${new Date(t).toISOString().slice(0, 10)}.csv`;
var isQuotesFile = (name) => /^quotes-\d{4}-\d{2}-\d{2}\.csv$/.test(name);
var candlesFile = (t) => `candles-${new Date(t).toISOString().slice(0, 7)}.csv`;
function recentCandleFiles(now) {
  const d = new Date(now);
  const last = Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - 1, 1);
  return [candlesFile(last), candlesFile(now)];
}
var RECORD_HEADS = {
  outcomes: "id,kind,underlying,level,low,high,at_level_settles,expiry_utc,venue,fee_multiplier,feed,question,seconds,first_seen_utc,title",
  quotes: "time_utc,id,bid,ask,bid_size,ask_size,spot,vol_annual,fair",
  candles: "id,time_utc,open,high,low,close,volume",
  settled: "id,expiry_utc,seen_utc,settle_fraction,settle_price,cabbge_reading,details"
};
var iso = (t) => t === null ? "" : new Date(t).toISOString();
var round = (x, digits) => x === null || !Number.isFinite(x) ? null : Number(x.toFixed(digits));
function cell(v) {
  if (v === null || v === void 0) return "";
  if (typeof v === "number") return Number.isFinite(v) ? String(v) : "";
  const s = String(v);
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}
var csvLine = (cells) => cells.map(cell).join(",") + "\n";
function parseCsv(text2) {
  if (!text2.includes('"')) {
    return text2.split(/\r?\n/).filter((line) => line !== "").map((line) => line.split(","));
  }
  const rows = [];
  let row = [];
  let field = "";
  let quoted2 = false;
  const end = () => {
    row.push(field);
    field = "";
    if (row.length > 1 || row[0] !== "") rows.push(row);
    row = [];
  };
  for (let i = 0; i < text2.length; i++) {
    const c = text2[i];
    if (quoted2) {
      if (c !== '"') field += c;
      else if (text2[i + 1] === '"') {
        field += '"';
        i++;
      } else quoted2 = false;
    } else if (c === '"') quoted2 = true;
    else if (c === ",") {
      row.push(field);
      field = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && text2[i + 1] === "\n") i++;
      end();
    } else field += c;
  }
  if (field !== "" || row.length) end();
  return rows;
}
function records(text2) {
  if (!text2) return [];
  const rows = parseCsv(text2);
  const head = rows.shift() ?? [];
  return rows.map((r) => Object.fromEntries(head.map((h, i) => [h, r[i] ?? ""])));
}
var num = (s) => {
  if (s === void 0 || s === "") return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
};
var time = (s) => {
  if (!s) return null;
  const t = Date.parse(s);
  return Number.isFinite(t) ? t : null;
};
var recordedFrom = (o, now) => ({
  id: o.id,
  kind: o.kind,
  underlying: o.underlying,
  level: o.level,
  low: o.low,
  high: o.high,
  atLevel: o.atLevel,
  expiry: o.expiry,
  venue: o.venue,
  feeMultiplier: feeMultiplier(o),
  feed: o.feed,
  question: o.question,
  seconds: o.seconds,
  firstSeen: now,
  title: outcomeTitle(o)
});
var outcomeLine = (r) => csvLine([r.id, r.kind, r.underlying, r.level, r.low, r.high, r.kind === "above" ? r.atLevel : "", iso(r.expiry), r.venue, r.feeMultiplier, r.feed, r.question, r.seconds, iso(r.firstSeen), r.title]);
var KINDS = ["above", "touch", "range", "bucket", "rate", "other"];
function readOutcomes(text2) {
  const out = /* @__PURE__ */ new Map();
  for (const r of records(text2)) {
    const id = num(r.id);
    if (id === null || !Number.isInteger(id)) continue;
    const kind2 = KINDS.includes(r.kind) ? r.kind : "other";
    out.set(id, {
      id,
      kind: kind2,
      underlying: r.underlying ?? "",
      level: num(r.level),
      low: num(r.low),
      high: num(r.high),
      atLevel: r.at_level_settles === "yes" ? "yes" : "no",
      expiry: time(r.expiry_utc),
      venue: r.venue ?? "",
      feeMultiplier: num(r.fee_multiplier) ?? 1,
      feed: r.feed ?? "",
      question: num(r.question),
      seconds: num(r.seconds),
      firstSeen: time(r.first_seen_utc) ?? 0,
      title: r.title ?? ""
    });
  }
  return out;
}
var quoteLine = (q) => csvLine([iso(q.t), q.id, q.bid, q.ask, q.bidSize, q.askSize, q.spot, round(q.vol, 4), round(q.fair, 5)]);
var barLine = (b) => csvLine([b.id, iso(b.t), b.o, b.h, b.l, b.c, b.v]);
function lastBars(text2) {
  const out = /* @__PURE__ */ new Map();
  if (!text2) return out;
  const rows = parseCsv(text2);
  const head = rows.shift() ?? [];
  const [ci, ct] = [head.indexOf("id"), head.indexOf("time_utc")];
  for (const r of rows) {
    const id = num(r[ci]);
    const t = time(r[ct]);
    if (id !== null && t !== null && t > (out.get(id) ?? -Infinity)) out.set(id, t);
  }
  return out;
}
var settledLine = (s) => csvLine([s.id, iso(s.expiry), iso(s.seen), s.fraction, s.price, s.ours, s.details]);
function settlementFrom(answer, recorded, id, now) {
  const a = answer;
  if (!a || a.settleFraction === void 0 || a.settleFraction === null) return null;
  const fraction = Number(a.settleFraction);
  if (!Number.isFinite(fraction) || fraction < 0 || fraction > 1) return null;
  const details = typeof a.details === "string" ? a.details : "";
  const said = details.match(/(?:^|\|)price:([0-9]+(?:\.[0-9]+)?(?:[eE][-+]?\d+)?)/);
  const price = said ? Number(said[1]) : null;
  const ours = recorded && price !== null && price > 0 ? settleFraction(recorded, price) : null;
  return { id, expiry: recorded?.expiry ?? null, seen: now, fraction, price, ours, details };
}
function readSettled(text2) {
  const out = /* @__PURE__ */ new Map();
  for (const r of records(text2)) {
    const id = num(r.id);
    const fraction = num(r.settle_fraction);
    if (id === null || fraction === null) continue;
    out.set(id, { id, expiry: time(r.expiry_utc), seen: time(r.seen_utc) ?? 0, fraction, price: num(r.settle_price), ours: num(r.cabbge_reading), details: r.details ?? "" });
  }
  return out;
}
var HORIZONS = [15 * MIN, HOUR2, 6 * HOUR2, 24 * HOUR2];
var SCORED = ["above", "touch", "bucket", "rate"];
var MAX_SPREAD = 0.2;
var tolerance = (h) => Math.min(h / 2, 30 * MIN);
var horizonText = (h) => h < HOUR2 ? `${Math.round(h / MIN)} minutes` : h === HOUR2 ? "1 hour" : `${Math.round(h / HOUR2)} hours`;
var eventOf = (r) => r.question !== null ? `question ${r.question}` : `${r.underlying}|${r.expiry}|${r.feed}`;
function scanQuotes(texts, ends, horizons = HORIZONS) {
  const picked = /* @__PURE__ */ new Map();
  const times = /* @__PURE__ */ new Set();
  let rows = 0;
  let from = null;
  let to = null;
  for (const text2 of texts) {
    const lines = text2.split(/\r?\n/);
    const head = (lines[0] ?? "").split(",");
    const at2 = (name) => head.indexOf(name);
    const col = { t: at2("time_utc"), id: at2("id"), bid: at2("bid"), ask: at2("ask"), bidSize: at2("bid_size"), askSize: at2("ask_size"), spot: at2("spot"), vol: at2("vol_annual"), fair: at2("fair") };
    if (col.t < 0 || col.id < 0) continue;
    for (let i = 1; i < lines.length; i++) {
      const line = lines[i];
      if (!line) continue;
      const f = line.split(",");
      const t = time(f[col.t]);
      const id = num(f[col.id]);
      if (t === null || id === null) continue;
      rows++;
      times.add(f[col.t]);
      if (from === null || t < from) from = t;
      if (to === null || t > to) to = t;
      const end = ends.get(id);
      if (end === void 0) continue;
      for (const h of horizons) {
        const want = end - h;
        if (t > want || t < want - tolerance(h)) continue;
        const key = `${id}|${h}`;
        const had = picked.get(key);
        if (had && had.t >= t) continue;
        picked.set(key, { t, id, bid: num(f[col.bid]), ask: num(f[col.ask]), bidSize: num(f[col.bidSize]), askSize: num(f[col.askSize]), spot: num(f[col.spot]), vol: num(f[col.vol]), fair: num(f[col.fair]) });
      }
    }
  }
  return { picked, rows, snapshots: times.size, from, to };
}
function forecasts(outcomes, settled, picked, horizons = HORIZONS) {
  const list = [];
  let unquoted = 0;
  let unscored = 0;
  for (const s of settled.values()) {
    const r = outcomes.get(s.id);
    if (!r || r.expiry === null) continue;
    if (!SCORED.includes(r.kind)) {
      unscored++;
      continue;
    }
    for (const h of horizons) {
      const q = picked.get(`${s.id}|${h}`);
      if (!q) continue;
      if (q.bid === null || q.ask === null || !(q.bid > 0) || !(q.ask < 1) || q.ask <= q.bid || q.ask - q.bid > MAX_SPREAD) {
        unquoted++;
        continue;
      }
      list.push({ id: s.id, event: eventOf(r), kind: r.kind, horizon: h, t: q.t, bid: q.bid, ask: q.ask, bidSize: q.bidSize, askSize: q.askSize, market: (q.bid + q.ask) / 2, fair: q.fair, result: s.fraction, feeMultiplier: r.feeMultiplier });
    }
  }
  return { list, unquoted, unscored };
}
function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = a + 1831565813 >>> 0;
    let t = a;
    t = Math.imul(t ^ t >>> 15, t | 1);
    t ^= t + Math.imul(t ^ t >>> 7, t | 61);
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
function eventRange(items, resamples = 1e3, seed = 7) {
  const groups = /* @__PURE__ */ new Map();
  for (const it of items) {
    const g = groups.get(it.event) ?? { top: 0, bottom: 0 };
    g.top += it.top;
    g.bottom += it.bottom;
    groups.set(it.event, g);
  }
  const list = [...groups.values()];
  if (list.length < 2) return null;
  const random = seeded(seed);
  const stats = [];
  for (let k = 0; k < resamples; k++) {
    let top = 0;
    let bottom = 0;
    for (let i = 0; i < list.length; i++) {
      const g = list[Math.floor(random() * list.length)];
      top += g.top;
      bottom += g.bottom;
    }
    if (bottom > 0) stats.push(top / bottom);
  }
  if (stats.length < resamples / 2) return null;
  stats.sort((a, b) => a - b);
  return [stats[Math.floor(stats.length * 0.05)], stats[Math.min(stats.length - 1, Math.ceil(stats.length * 0.95) - 1)]];
}
var clampP = (p) => Math.min(0.999, Math.max(1e-3, p));
var logLoss = (p, y) => -(y * Math.log(clampP(p)) + (1 - y) * Math.log(1 - clampP(p)));
function scoreHorizon(list, horizon) {
  const here = list.filter((f) => f.horizon === horizon);
  if (!here.length) return null;
  const mean2 = (xs) => xs.reduce((a, b) => a + b, 0) / xs.length;
  const base = mean2(here.map((f) => f.result));
  const bins = [];
  for (let b = 0; b < 10; b++) {
    const inBin = here.filter((f) => Math.min(9, Math.floor(f.market * 10)) === b);
    if (inBin.length) bins.push({ from: b / 10, to: (b + 1) / 10, n: inBin.length, said: mean2(inBin.map((f) => f.market)), happened: mean2(inBin.map((f) => f.result)) });
  }
  const priced = here.filter((f) => f.fair !== null);
  const paired = priced.length ? {
    n: priced.length,
    events: new Set(priced.map((f) => f.event)).size,
    brierMarket: mean2(priced.map((f) => (f.market - f.result) ** 2)),
    brierFair: mean2(priced.map((f) => (f.fair - f.result) ** 2)),
    logLossFair: mean2(priced.map((f) => logLoss(f.fair, f.result))),
    fairMinusMarket: mean2(priced.map((f) => (f.fair - f.result) ** 2 - (f.market - f.result) ** 2)),
    range: eventRange(priced.map((f) => ({ event: f.event, top: (f.fair - f.result) ** 2 - (f.market - f.result) ** 2, bottom: 1 })))
  } : null;
  return {
    horizon,
    n: here.length,
    events: new Set(here.map((f) => f.event)).size,
    brierMarket: mean2(here.map((f) => (f.market - f.result) ** 2)),
    brierBase: mean2(here.map((f) => (base - f.result) ** 2)),
    logLossMarket: mean2(here.map((f) => logLoss(f.market, f.result))),
    paired,
    bins
  };
}
function gapRule(list, opts = {}, horizons = HORIZONS) {
  const edge = opts.edge ?? 0.05;
  const stake = opts.stake ?? 10;
  const cabbge = opts.cabbge ?? CABBGE_RATE;
  const settleRate = opts.settleRate ?? OUTCOME_BASE.taker;
  return horizons.map((horizon) => {
    let signals = 0;
    let thin = 0;
    const trades = [];
    for (const f of list) {
      if (f.horizon !== horizon || f.fair === null) continue;
      const yes = f.fair - f.ask;
      const no = f.bid - f.fair;
      const side = yes >= edge ? 0 : no >= edge ? 1 : null;
      if (side === null) continue;
      signals++;
      const price = side === 0 ? f.ask : 1 - f.bid;
      const shares = stake / (price * (1 + cabbge));
      const room = side === 0 ? f.askSize : f.bidSize;
      if (room !== null && room < shares) {
        thin++;
        continue;
      }
      const wins = side === 0 ? f.result : 1 - f.result;
      const payout = shares * wins * (1 - settleRate * f.feeMultiplier);
      trades.push({ id: f.id, event: f.event, horizon, side, price, shares, stake, payout, pnl: payout - stake, edge: side === 0 ? yes : no });
    }
    const staked = trades.reduce((a, t) => a + t.stake, 0);
    const pnl = trades.reduce((a, t) => a + t.pnl, 0);
    return {
      horizon,
      signals,
      thin,
      trades: trades.length,
      won: trades.filter((t) => t.pnl > 0).length,
      staked,
      pnl,
      return: staked > 0 ? pnl / staked : 0,
      range: eventRange(trades.map((t) => ({ event: t.event, top: t.pnl, bottom: t.stake }))),
      list: trades
    };
  });
}
function settleCheck(outcomes, settled) {
  const differ = [];
  let checked = 0;
  for (const s of settled.values()) {
    if (s.ours === null || s.price === null) continue;
    checked++;
    if (Math.abs(s.ours - s.fraction) > 1e-9) differ.push({ id: s.id, title: outcomes.get(s.id)?.title ?? `Outcome ${s.id}`, price: s.price, fraction: s.fraction, ours: s.ours });
  }
  return { checked, agreed: checked - differ.length, differ };
}
function outcomeReport(texts, opts = {}) {
  const horizons = opts.horizons ?? HORIZONS;
  const edge = opts.edge ?? 0.05;
  const stake = opts.stake ?? 10;
  const outcomes = readOutcomes(texts.outcomes);
  const settled = readSettled(texts.settled);
  const ends = /* @__PURE__ */ new Map();
  for (const s of settled.values()) {
    const r = outcomes.get(s.id);
    if (r?.expiry != null) ends.set(s.id, r.expiry);
  }
  const scan = scanQuotes(texts.quotes, ends, horizons);
  const { list, unquoted, unscored } = forecasts(outcomes, settled, scan.picked, horizons);
  return {
    from: scan.from,
    to: scan.to,
    snapshots: scan.snapshots,
    quoteRows: scan.rows,
    outcomes: outcomes.size,
    settled: settled.size,
    scored: new Set(list.map((f) => f.id)).size,
    events: new Set(list.map((f) => f.event)).size,
    unquoted,
    unscored,
    horizons: horizons.map((h) => scoreHorizon(list, h)).filter((s) => s !== null),
    edge,
    stake,
    gap: gapRule(list, { edge, stake }, horizons),
    check: settleCheck(outcomes, settled)
  };
}
var ENOUGH_EVENTS = 20;
var day = (t) => `${new Date(t).toISOString().slice(0, 16).replace("T", " ")} UTC`;
var pts = (x) => `${(x * 100).toFixed(0)}%`;
var money = (x) => `${x < 0 ? "-" : ""}$${Math.abs(x).toFixed(2)}`;
var signedPct = (x) => `${x >= 0 ? "+" : ""}${(x * 100).toFixed(1)}%`;
var plural = (n, one2, many = `${one2}s`) => `${n.toLocaleString("en-US")} ${n === 1 ? one2 : many}`;
function describeOutcomeReport(r) {
  if (!r.snapshots) return "Nothing is recorded here yet. Start the recorder with: node cabbge-bot.mjs --record-outcomes <folder>, and leave it running.";
  const lines = [
    `Recorded ${day(r.from)} to ${day(r.to)}: ${plural(r.snapshots, "snapshot")}, ${plural(r.outcomes, "outcome")} seen, ${r.settled.toLocaleString("en-US")} settled.`
  ];
  if (!r.scored) {
    lines.push(
      r.settled ? `None of the settled outcomes had a real market (a bid and an offer under ${MAX_SPREAD * 100} points apart) at the moments measured: ${HORIZONS.map(horizonText).join(", ")} before the end. Nothing to score yet; leave the recorder running.` : "Nothing recorded has settled yet: leave the recorder running. Many outcomes end within the hour, and Hyperliquid's own daily ones at 06:00 UTC."
    );
    return lines.join("\n");
  }
  lines.push(`Scored: ${plural(r.scored, "settled outcome")} in ${plural(r.events, "event")} (outcomes on the same price at the same time, or in one question, count as one event: they rise and fall together).`);
  for (const s of r.horizons) {
    const head = `${horizonText(s.horizon)} before the end, ${plural(s.n, "outcome")} in ${plural(s.events, "event")}: the market's Brier score ${s.brierMarket.toFixed(3)} (0 is perfect; always saying the average scores ${s.brierBase.toFixed(3)})`;
    if (!s.paired) {
      lines.push(`${head}.${s.events < ENOUGH_EVENTS ? " Too few events to judge." : ""}`);
      continue;
    }
    const p = s.paired;
    const closer = p.fairMinusMarket > 0 ? "the market" : "the yardstick";
    const by = `${closer} was closer by ${Math.abs(p.fairMinusMarket).toFixed(3)}`;
    const [lo, hi] = p.range ? p.fairMinusMarket > 0 ? p.range : [-p.range[1], -p.range[0]] : [0, 0];
    const verdict = p.events < ENOUGH_EVENTS || p.range === null ? `${by}, over too few events to judge` : `${by} (90% range ${lo.toFixed(3)} to ${hi.toFixed(3)})${lo <= 0 ? ", so neither is clearly better" : ""}`;
    lines.push(`${head}; the yardstick's ${p.brierFair.toFixed(3)} against the market's ${p.brierMarket.toFixed(3)} on the same ${plural(p.n, "outcome")}: ${verdict}.`);
  }
  const hour = r.horizons.find((s) => s.horizon === HOUR2) ?? r.horizons[0];
  const shown = hour.bins.filter((b) => b.n >= 5);
  if (shown.length) {
    lines.push(`${horizonText(hour.horizon)} before the end, when the market said:`);
    for (const b of shown) lines.push(`  ${pts(b.from)} to ${pts(b.to)}, it happened ${pts(b.happened)} of the time (${plural(b.n, "outcome")}, ${pts(b.said)} said on average)`);
  }
  const traded = r.gap.filter((g) => g.signals > 0);
  if (traded.length) {
    lines.push(`Buying whichever side the yardstick called at least ${(r.edge * 100).toFixed(0)} points cheaper than its best offer, $${r.stake} a time, held to the end, after Cabbge's fee and Hyperliquid's settlement fee:`);
    for (const g of r.gap) {
      if (!g.signals) continue;
      const range = g.range ? `; 90% range ${signedPct(g.range[0])} to ${signedPct(g.range[1])}` : "";
      const thin = g.thin ? ` ${plural(g.thin, "more signal")} had too little at the best offer.` : "";
      lines.push(`  ${horizonText(g.horizon)} before the end: ${plural(g.trades, "trade")}, ${g.won} paid, ${money(g.pnl)} on ${money(g.staked)} (${signedPct(g.return)}${range}).${thin}`);
    }
    lines.push(`${r.gap.length === 1 ? "One moment was" : `${r.gap.length} moments were`} tried${r.gap.length > 1 ? ": the best of them looks better than it is" : ""}. The yardstick is a driftless walk at the last week's volatility; it knows nothing of news, funding or the settling window. A gap is a question, not a trade.`);
  } else lines.push(`The yardstick never called a side ${(r.edge * 100).toFixed(0)} points cheaper than its best offer at the moments measured.`);
  if (r.check.checked) {
    lines.push(
      r.check.differ.length ? `Cabbge's reading of the rules differed from Hyperliquid's result on ${plural(r.check.differ.length, "outcome")} of ${r.check.checked}: ${r.check.differ.slice(0, 3).map((d) => `${d.title} settled at ${d.price}, paid ${d.fraction}, Cabbge read ${d.ours}`).join("; ")}.` : `Cabbge's reading of the rules gave Hyperliquid's own result on all ${plural(r.check.checked, "outcome")} where Hyperliquid said the settling price.`
    );
  }
  if (r.unscored) lines.push(`${plural(r.unscored, "settled range")} not scored: a range pays in proportion, not all or nothing.`);
  return lines.join("\n");
}

// src/runner/outcomeRecorder.ts
var MIN2 = 6e4;
var HOUR3 = 60 * MIN2;
var BAR = 5 * MIN2;
var BAR_HISTORY = 5e3 * BAR;
var RESULTS_PER_TICK = 40;
var RESULT_PATIENCE = 3 * 24 * HOUR3;
var AT_ONCE = 8;
var RECORDER_STATE = "recorder.json";
async function inTurn(items, n, fn) {
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.min(n, items.length) }, async () => {
      while (next < items.length) await fn(items[next++]);
    })
  );
}
var OutcomeRecorder = class {
  o;
  known;
  settled;
  /** The last bar kept for each outcome (from the candle files), and the last closed bar read, traded or not (from the state file). */
  barTo;
  readTo;
  barsAsked;
  resultAsked;
  vols = /* @__PURE__ */ new Map();
  headed = /* @__PURE__ */ new Set();
  constructor(o) {
    this.o = o;
    const read = (name) => o.files.read(o.join(o.dir, name));
    this.known = readOutcomes(read(RECORD_FILES.outcomes));
    this.settled = new Set(readSettled(read(RECORD_FILES.settled)).keys());
    this.barTo = /* @__PURE__ */ new Map();
    for (const name of recentCandleFiles((o.now ?? Date.now)())) for (const [id, t] of lastBars(read(name))) if (t > (this.barTo.get(id) ?? -Infinity)) this.barTo.set(id, t);
    let state = {};
    try {
      state = JSON.parse(read(RECORDER_STATE) ?? "{}");
    } catch {
      state = {};
    }
    const map = (o2) => new Map(Object.entries(o2 ?? {}).map(([k, v]) => [Number(k), Number(v)]).filter(([k, v]) => Number.isInteger(k) && Number.isFinite(v)));
    this.barsAsked = map(state.barsAsked);
    this.readTo = map(state.readTo);
    this.resultAsked = map(state.resultAsked);
  }
  /** What the folder already held when the recorder started. */
  get carried() {
    return { outcomes: this.known.size, settled: this.settled.size };
  }
  now = () => (this.o.now ?? Date.now)();
  path = (name) => this.o.join(this.o.dir, name);
  exists = (path) => this.o.exists ? this.o.exists(path) : this.o.files.read(path) !== null;
  /** Adds lines to a file, with its header first if the file is new. */
  add(name, head, lines) {
    if (!lines.length) return;
    const path = this.path(name);
    if (!this.headed.has(path)) {
      if (!this.exists(path)) this.o.files.append(path, `${head}
`);
      this.headed.add(path);
    }
    this.o.files.append(path, lines.join(""));
  }
  /** The prices outcomes settle on, from each exchange they come from (Hyperliquid's own, and builders' such as xyz). */
  async spots(names, main2) {
    const dexes = [...new Set(names.filter((n) => n.includes(":")).map((n) => n.split(":")[0]))];
    const mids = { ...main2 };
    await Promise.all(
      dexes.map(async (dex) => {
        try {
          Object.assign(mids, await this.o.post({ type: "allMids", dex }));
        } catch {
        }
      })
    );
    const out = {};
    for (const n of names) {
      const p = Number(mids[n]);
      if (p > 0) out[n] = p;
    }
    return out;
  }
  /** Each price's last week of volatility, read again once an hour. */
  async vol(name, now) {
    const had = this.vols.get(name);
    if (had && now - had.at < HOUR3) return had.vol;
    let vol = null;
    try {
      const candles = await this.o.post({ type: "candleSnapshot", req: { coin: name, interval: "1h", startTime: now - 7 * 24 * HOUR3, endTime: now } });
      vol = realisedVol((Array.isArray(candles) ? candles : []).map((c) => Number(c.c)), HOUR3);
    } catch {
      vol = had?.vol ?? null;
    }
    this.vols.set(name, { vol, at: now });
    return vol;
  }
  /** One snapshot: new outcomes, every open book, some trades, and any results now known. */
  async tick() {
    const now = this.now();
    const [meta, mids] = await Promise.all([this.o.post({ type: "outcomeMeta" }), this.o.post({ type: "allMids" })]);
    if (!meta || !Array.isArray(meta.outcomes)) throw new Error("Hyperliquid did not send its list of outcomes.");
    const listed = parseOutcomes(meta).filter((o) => SHOWN.includes(o.kind));
    const listedIds = new Set(listed.map((o) => o.id));
    let missed = 0;
    const fresh = listed.filter((o) => !this.known.has(o.id)).map((o) => recordedFrom(o, now));
    for (const r of fresh) this.known.set(r.id, r);
    this.add(RECORD_FILES.outcomes, RECORD_HEADS.outcomes, fresh.map(outcomeLine));
    const open = listed.filter((o) => o.expiry === null || o.expiry > now);
    const names = [...new Set(open.map((o) => o.underlying).filter(Boolean))];
    const spots = await this.spots(names, mids ?? {});
    const vols = {};
    for (const n of names) vols[n] = await this.vol(n, now);
    const quotes = [];
    let marketCount = 0;
    await inTurn(open, AT_ONCE, async (o) => {
      let book;
      try {
        book = await fetchOutcomeBook(this.o.post, o.id, 0);
      } catch {
        missed++;
        return;
      }
      const best = (side, high) => side.reduce((b, l) => b === null || (high ? l.px > b.px : l.px < b.px) ? l : b, null);
      const bid = best(book.bids, true);
      const ask = best(book.asks, false);
      if (quoted(book)) marketCount++;
      const spot = spots[o.underlying] ?? null;
      const vol = vols[o.underlying] ?? null;
      quotes.push({ t: now, id: o.id, bid: bid?.px ?? null, ask: ask?.px ?? null, bidSize: bid?.sz ?? null, askSize: ask?.sz ?? null, spot, vol, fair: spot && vol ? fairValue(o, spot, vol, now) : null });
    });
    quotes.sort((a, b) => a.id - b.id);
    this.add(quotesFile(now), RECORD_HEADS.quotes, quotes.map(quoteLine));
    const bars = await this.trades(open, now).catch(() => {
      missed++;
      return 0;
    });
    const results = await this.results(listedIds, now);
    missed += results.missed;
    this.save(new Set(open.map((o) => o.id)));
    return { at: now, open: open.length, quoted: marketCount, added: fresh.length, settled: results.settled, bars, missed };
  }
  /** When each open outcome's trades, and each awaited result, were last asked for: kept for the next run (as with --once from a schedule). */
  save(openIds) {
    for (const id of [...this.barsAsked.keys()]) if (!openIds.has(id)) this.barsAsked.delete(id);
    for (const id of [...this.readTo.keys()]) if (!openIds.has(id)) this.readTo.delete(id);
    for (const id of [...this.resultAsked.keys()]) if (this.settled.has(id)) this.resultAsked.delete(id);
    const note = "When the recorder last asked for each outcome's trades and result, and how far its trades have been read. Safe to delete: it only means asking again.";
    this.o.files.write(this.path(RECORDER_STATE), JSON.stringify({ note, barsAsked: Object.fromEntries(this.barsAsked), readTo: Object.fromEntries(this.readTo), resultAsked: Object.fromEntries(this.resultAsked) }));
  }
  /**
   * Each open outcome's 5-minute trades, about hourly, and once more just before it ends. Hyperliquid
   * fills the minutes nobody traded with bars of no volume at the last price; those carry nothing the
   * quotes do not, so only bars with trades are kept, and only closed ones.
   */
  async trades(open, now) {
    const every = this.o.every ?? 5 * MIN2;
    const ending = (o) => o.expiry !== null && o.expiry - now <= every + MIN2;
    const due = open.filter((o) => ending(o) || now - (this.barsAsked.get(o.id) ?? 0) >= HOUR3).sort((a, b) => Number(ending(b)) - Number(ending(a)) || (this.barsAsked.get(a.id) ?? 0) - (this.barsAsked.get(b.id) ?? 0));
    const share2 = Math.ceil(open.length * every / HOUR3) + 2;
    const take = due.filter((o, i) => ending(o) || i < share2);
    let added = 0;
    for (const o of take) {
      const from = Math.max(this.readTo.get(o.id) ?? -Infinity, this.barTo.get(o.id) ?? -Infinity, now - BAR_HISTORY - 1) + 1;
      let candles;
      try {
        candles = await this.o.post({ type: "candleSnapshot", req: { coin: outcomeCoin(o.id, 0), interval: "5m", startTime: from, endTime: now } });
      } catch {
        continue;
      }
      this.barsAsked.set(o.id, now);
      this.readTo.set(o.id, Math.floor((now - BAR) / BAR) * BAR);
      const rows = (Array.isArray(candles) ? candles : []).map((c) => ({ id: o.id, t: Number(c.t), o: Number(c.o), h: Number(c.h), l: Number(c.l), c: Number(c.c), v: Number(c.v) })).filter((b) => b.t >= from && b.t + BAR <= now && b.c > 0 && b.v > 0).sort((a, b) => a.t - b.t);
      if (!rows.length) continue;
      this.add(candlesFile(now), RECORD_HEADS.candles, rows.map(barLine));
      this.barTo.set(o.id, rows[rows.length - 1].t);
      added += rows.length;
    }
    return added;
  }
  /** Results of outcomes that have ended, or left the list early (a touch can settle the moment it is touched). */
  async results(listedIds, now) {
    const waiting = [...this.known.values()].filter((r) => !this.settled.has(r.id) && (r.expiry !== null && r.expiry <= now || !listedIds.has(r.id))).filter((r) => {
      const since = now - (r.expiry ?? now);
      return since <= RESULT_PATIENCE && now - (this.resultAsked.get(r.id) ?? 0) >= (since < HOUR3 ? 0 : 30 * MIN2);
    }).sort((a, b) => (a.expiry ?? 0) - (b.expiry ?? 0)).slice(0, RESULTS_PER_TICK);
    let settled = 0;
    let missed = 0;
    for (const r of waiting) {
      let answer;
      try {
        answer = await this.o.post({ type: "settledOutcome", outcome: r.id });
      } catch {
        missed++;
        continue;
      }
      this.resultAsked.set(r.id, now);
      const s = settlementFrom(answer, r, r.id, now);
      if (!s) continue;
      this.settled.add(r.id);
      this.add(RECORD_FILES.settled, RECORD_HEADS.settled, [settledLine(s)]);
      settled++;
    }
    return { settled, missed };
  }
};
function describeTick(t) {
  const at2 = new Date(t.at).toISOString().slice(11, 16);
  const parts = [`${t.open} open, ${t.quoted} with a real market`];
  if (t.added) parts.push(`${t.added} new`);
  if (t.settled) parts.push(`${t.settled} settled`);
  if (t.bars) parts.push(`${t.bars.toLocaleString("en-US")} bars of trades kept`);
  if (t.missed) parts.push(`${t.missed} not read this time (tried again next)`);
  return `${at2} UTC: ${parts.join(", ")}.`;
}

// src/lib/outcomeTools.ts
var OUTCOMES_TOOL = {
  name: "outcomes",
  title: "Outcome markets",
  description: "Hyperliquid's open outcome markets on prices (HIP-4: a share pays $1 if a price ends above a level at a time, touches a level, or ends in a band; central-bank rate decisions too), soonest first. For each: the market's chance (the mid of the first side's book), Cabbge's yardstick (a driftless walk at the last week's volatility, which knows nothing of news, funding or the settling window), the gap between them in points, the time left, who listed it and Hyperliquid's fee multiplier there. Filter by market (BTC, ETH, gold) and by hours left. Read-only: nothing here places an order. Present a gap as a question to look into, never as a trade to make.",
  inputSchema: {
    type: "object",
    properties: {
      market: { type: "string", description: "The price the outcomes settle on, such as BTC, ETH or GOLD. Default: all." },
      hours: { type: "number", exclusiveMinimum: 0, maximum: 2e3, description: "Only outcomes that end within this many hours. Default 48." },
      limit: { type: "integer", minimum: 1, maximum: 100, default: 25 }
    },
    additionalProperties: false
  }
};
var OUTCOME_RECORD_TOOL = {
  name: "outcomes_record",
  title: "What the outcome recording says",
  description: "Reads the recording of Hyperliquid's outcome markets kept on this machine (node cabbge-bot.mjs --record-outcomes): how well the market's prices, and Cabbge's yardstick, called the results 15 minutes, 1, 6 and 24 hours before the end (Brier scores, and how often each chance came true), and whether buying the side the yardstick called at least `edge` points cheap, at the best offer, `stake` dollars a time, held to the end after every fee, would have paid. Ranges resample whole events (outcomes on the same price at the same time move together). Report the ranges and the event counts honestly: with few events nothing is shown, and the best of several moments tried looks better than it is. Read-only.",
  inputSchema: {
    type: "object",
    properties: {
      edge: { type: "number", exclusiveMinimum: 0, exclusiveMaximum: 50, description: "Points of chance the yardstick must see below the best offer. Default 5." },
      stake: { type: "number", minimum: 1, maximum: 1e5, description: "Dollars bought each time. Default 10." }
    },
    additionalProperties: false
  }
};
var pct = (x) => x === null ? "none" : `${(x * 100).toFixed(1)}%`;
var left = (h) => h === null ? "" : h < 1 ? `${Math.max(1, Math.round(h * 60))} min left` : h < 48 ? `${h.toFixed(1)} h left` : `${(h / 24).toFixed(1)} days left`;
function describeOutcomes(rows, args) {
  const market = String(args.market ?? "").trim().toLowerCase();
  const hours = Number(args.hours ?? 48) > 0 ? Number(args.hours ?? 48) : 48;
  const limit = Math.max(1, Math.min(100, Math.round(Number(args.limit ?? 25)) || 25));
  const chosen = rows.filter((r) => r.hoursLeft !== null && r.hoursLeft > 0 && r.hoursLeft <= hours).filter((r) => !market || r.underlying.toLowerCase() === market || shortUnderlying(r.underlying).toLowerCase() === market).sort(byTimeAndLevel);
  const shown = chosen.slice(0, limit);
  if (!shown.length) return { text: `No open outcome market${market ? ` on ${args.market}` : ""} ends within ${hours} hours.`, data: { outcomes: [] } };
  const lines = shown.map((r) => {
    const gap = r.edge === null ? "" : `, gap ${r.edge >= 0 ? "+" : ""}${(r.edge * 100).toFixed(1)} points`;
    return `${r.title}: market ${pct(r.market)}, yardstick ${pct(r.fair)}${gap}; ${left(r.hoursLeft)}; ${venueName(r.venue)}${r.feeMultiplier !== 1 ? `, fees ${r.feeMultiplier}x` : ""}.`;
  });
  if (chosen.length > shown.length) lines.push(`${chosen.length - shown.length} more; ask with a smaller window or a market.`);
  lines.push("The market is the first side's mid (none where nobody quotes it). Read-only: nothing here places an order.");
  return {
    text: lines.join("\n"),
    data: {
      outcomes: shown.map((r) => ({ id: r.id, title: r.title, kind: r.kind, underlying: r.underlying, level: r.level, low: r.low, high: r.high, atLevelSettles: r.kind === "above" ? r.atLevel : null, endsUtc: r.expiry ? new Date(r.expiry).toISOString() : null, hoursLeft: r.hoursLeft, market: r.market, yardstick: r.fair, gap: r.edge, venue: venueName(r.venue), feeMultiplier: r.feeMultiplier, feed: r.feed || null }))
    }
  };
}
var tables = /* @__PURE__ */ new WeakMap();
var FRESH_MS = 3e4;
async function outcomesNow(post, now, args) {
  const had = tables.get(post);
  let rows;
  if (had && now >= had.at && now - had.at < FRESH_MS) rows = had.rows;
  else {
    rows = researchTable(post, now);
    tables.set(post, { at: now, rows });
    rows.catch(() => tables.delete(post));
  }
  return describeOutcomes(await rows, args);
}
function recordForTool(report) {
  return { text: describeOutcomeReport(report), data: { ...report, gap: report.gap.map((g) => ({ ...g, list: g.list.slice(0, 50) })) } };
}

// src/runner/cli.ts
init_backtest();
import { randomBytes as randomBytes2 } from "node:crypto";

// src/runner/checkData.ts
init_hl();
init_backtest();
var HOUR6 = 36e5;
async function checkData(post, o = {}) {
  const coin = o.coin ?? "BTC";
  const now = o.now ?? Date.now();
  const out = [];
  const add = (c) => out.push(c);
  const markets = await fetchMarkets(post);
  const market = markets.find((m) => m.name === coin);
  if (!market) {
    add({ name: "The market exists", ok: false, found: `No market called ${coin} among ${markets.length}.`, ifNot: "Pick another with --coin." });
    return out;
  }
  const asked = 6e3;
  const hourly = await fetchCandleRange(post, coin, "1h", now - asked * HOUR6, now);
  const times = hourly.map((c) => c.time * 1e3);
  add({
    name: "Hyperliquid answers with at most 5,000 bars",
    ok: hourly.length > 0 && hourly.length <= EXCHANGE_BARS,
    found: `Asked for ${asked.toLocaleString("en-US")} hours, got ${hourly.length.toLocaleString("en-US")}.`,
    ifNot: "EXCHANGE_BARS in src/runner/backtest.ts, and the 5,000 in the Bot screen's lengths."
  });
  const last = times.at(-1) ?? 0;
  add({
    name: "The newest bar is the one still forming (a backtest leaves it out)",
    ok: last <= now && last + HOUR6 > now,
    found: `The newest bar opened ${Math.round((now - last) / 6e4)} minutes ago.`,
    ifNot: "lastClosedBar in src/runner/runner.ts and loadPaths in src/sim/botsession.ts drop the newest bar; they would drop a closed one."
  });
  const aligned = times.every((t) => t % HOUR6 === 0);
  const gaps = times.slice(1).filter((t, i) => t - times[i] !== HOUR6).length;
  add({ name: "Bars start on the hour, one after another", ok: aligned && gaps === 0, found: `${aligned ? "All" : "Not all"} on the hour; ${gaps} gaps in ${times.length.toLocaleString("en-US")} bars.`, ifNot: "The cache in src/runner/backtest.ts joins bars by their start time." });
  const day2 = hourly.filter((c) => c.time * 1e3 > now - 24 * HOUR6 - HOUR6 && c.time * 1e3 <= now - HOUR6).slice(-24);
  const inDollars = day2.reduce((a, c) => a + (c.volume ?? 0) * (c.high + c.low + c.close) / 3, 0);
  const ratio = market.dayVolume > 0 ? inDollars / market.dayVolume : 0;
  add({
    name: "Bar volume is in coins (what the cost of size assumes)",
    ok: ratio > 0.6 && ratio < 1.6,
    found: `24 hourly bars \xD7 price come to $${Math.round(inDollars).toLocaleString("en-US")}; the market says $${Math.round(market.dayVolume).toLocaleString("en-US")} for the day (${ratio.toFixed(2)}\xD7).`,
    ifNot: "learn() in src/sim/engine.ts reads bar volume as coins."
  });
  const from = now - 30 * 24 * HOUR6;
  const first = await post({ type: "fundingHistory", coin, startTime: from, endTime: now }) ?? [];
  const firstEnd = first.length ? Number(first[first.length - 1].time) : from;
  const second = await post({ type: "fundingHistory", coin, startTime: firstEnd + 1, endTime: now }) ?? [];
  const all = [...first, ...second].map((r) => Number(r.time));
  const dupes = all.length - new Set(all).size;
  const hourGaps = all.slice(1).filter((t, i) => t - all[i] > HOUR6 * 1.5).length;
  add({
    name: "Funding comes at most 500 records an answer, and the next answer carries on",
    ok: first.length > 0 && first.length <= 500 && dupes === 0 && hourGaps === 0,
    found: `First answer ${first.length}, second ${second.length}; ${dupes} repeated, ${hourGaps} gaps over an hour, ${all.length} records for 30 days (720 hours).`,
    ifNot: "loadFunding in src/sim/botsession.ts pages from the last record + 1 ms."
  });
  const onTheHour = all.filter((t) => Math.abs((t % HOUR6 + HOUR6) % HOUR6) < 6e4 || HOUR6 - (t % HOUR6 + HOUR6) % HOUR6 < 6e4).length;
  add({ name: "Funding is settled on the hour", ok: all.length > 0 && onTheHour / all.length > 0.95, found: `${onTheHour} of ${all.length} records within a minute of the hour.`, ifNot: "applyFunding in src/sim/botsession.ts pays it on the hour." });
  const latest = first.length || second.length ? Number((second.at(-1) ?? first.at(-1)).fundingRate) : NaN;
  const sameScale = Number.isFinite(latest) && Math.abs(latest - market.funding) < Math.max(1e-4, Math.abs(market.funding) * 5);
  add({
    name: "The recorded rate and the rate shown now are per hour, on the same scale",
    ok: sameScale,
    found: `Latest recorded ${(latest * 100).toFixed(5)}% an hour; shown now ${(market.funding * 100).toFixed(5)}% an hour.`,
    ifNot: "A strategy is shown the recorded rate in backtests and the shown rate live; they must mean the same thing."
  });
  const bookTime = Number((await post({ type: "l2Book", coin }))?.time);
  const gap = Number.isFinite(bookTime) ? (o.now ?? Date.now()) - bookTime : NaN;
  add({
    name: "An order book carries the exchange's time, close to this machine's clock",
    ok: Number.isFinite(gap) && Math.abs(gap) < 12e4,
    found: Number.isFinite(gap) ? `The book's time is ${(Math.abs(gap) / 1e3).toFixed(1)} seconds ${gap >= 0 ? "behind" : "ahead of"} this machine's clock.` : "The book carried no time.",
    ifNot: "Either this machine's clock is out (set it to automatic), or the book's time is not 'now': then the clock check in src/views/TradeView.tsx (clockOut) would hold orders wrongly and must go."
  });
  return out;
}
function describeChecks(checks) {
  const lines = checks.map((c) => `${c.ok ? "PASS" : "FAIL"}  ${c.name}
      ${c.found}${c.ok || !c.ifNot ? "" : `
      If not: ${c.ifNot}`}`);
  const failed = checks.filter((c) => !c.ok).length;
  lines.push("");
  lines.push(failed ? `${failed} of ${checks.length} checks failed. Send the lines above to whoever builds Cabbge before trusting a backtest.` : `All ${checks.length} checks passed: the backtests read Hyperliquid's data as it is.`);
  return lines.join("\n");
}

// src/runner/mcp.ts
init_builtin();
init_formula();
init_strategies();
init_format();
import { createInterface } from "node:readline";
var at = (t) => `${new Date(t).toISOString().slice(0, 16).replace("T", " ")} UTC`;
var signed = (n) => usd(n, { sign: true, cents: Math.abs(n) < 100 });
function describeStatus(s) {
  const sum = s.summary;
  const lines = [
    `${s.running ? "Running" : "Stopped"}: ${s.strategy}, on ${s.markets.join(", ")}, since ${at(s.startedAt)}.`,
    `Account ${usd(sum.value, { cents: false })}, ${signed(sum.result)} since it started (fees ${usd(sum.fees, { cents: false })}); ${sum.closedTrades} trades closed, ${sum.won} won; worst day ${signed(sum.worstDay)}.`,
    sum.halted ? `Stopped itself: ${sum.halted}${sum.haltedAt ? ` (${at(sum.haltedAt)})` : ""}. It waits for you.` : "Not stopped by its limits.",
    sum.positions.length ? `Open: ${sum.positions.map((p) => `${p.coin} ${p.size > 0 ? "long" : "short"} ${Math.abs(p.size)} at ${p.entryPx} (${signed(p.unrealizedPnl)})`).join("; ")}.` : "No open positions."
  ];
  if (s.lastError) lines.push(`Last problem: ${s.lastError}.`);
  if (s.behindMs > 3 * 6e4) lines.push(`It is ${Math.round(s.behindMs / 6e4)} minutes behind the market.`);
  if (sum.refused.length) lines.push(`Refused most: ${sum.refused.slice(0, 3).map((r) => `${r.count} \xD7 ${r.reason}`).join(" | ")}`);
  if (s.signalsWaiting) lines.push(`${s.signalsWaiting} signal${s.signalsWaiting === 1 ? "" : "s"} waiting for the next minute.`);
  return lines.join("\n");
}
var BOT_TOOLS = [
  {
    name: "bot_status",
    title: "Bot status",
    description: "How the trader's Cabbge bot is doing right now: running or stopped, its strategy and markets, the account and its result since it started, open positions, whether its daily or drawdown stop has fired, and what it has been refusing to do. Read-only.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false }
  },
  {
    name: "bot_decisions",
    title: "Bot's latest decisions",
    description: "The bot's latest decisions, newest first, each with its reason in words: orders sent, trades refused by the rules or limits, and stops. Read-only.",
    inputSchema: { type: "object", properties: { count: { type: "integer", minimum: 1, maximum: 40, default: 15 } }, additionalProperties: false }
  }
];
function withStrategy(settings, strategy, formulas) {
  if (strategy != null && formulas != null) throw new Error('Give "strategy" (plain choices) or "formulas" (equations), not both.');
  if (formulas != null) {
    if (typeof formulas !== "object" || Array.isArray(formulas)) throw new Error('"formulas" must be an object such as {"long": "close > ema(close, n)", "stop": "atr(14) * 3", "params": {"n": 50}}.');
    const unknown2 = Object.keys(formulas).filter((k) => !(k in FORMULA_DEFAULTS) && k !== "trade" && k !== "hedge");
    if (unknown2.length) throw new Error(`Formulas have no part called ${unknown2.join(", ")}. The parts are ${Object.keys(FORMULA_DEFAULTS).join(", ")}.`);
    const built2 = { long: "", short: "", exitLong: "", exitShort: "", stop: "", target: "", size: "", trail: false, params: {}, riskPct: FORMULA_DEFAULTS.riskPct, ...formulas };
    const problems2 = builtinProblems("formula", built2);
    if (problems2.length) throw new Error(problems2.join(" "));
    const said = FORMULA_PARTS.filter(([key]) => String(built2[key] ?? "").trim()).map(([key, label]) => `${label}: ${String(built2[key]).trim()}`);
    const named = Object.entries(paramsOf(built2.params)).map(([k, v]) => `${k} = ${v}`);
    return { settings: { ...settings, source: "formula", formula: built2 }, words: `${said.join(". ")}.${built2.trail ? " The stop trails." : ""}${named.length ? ` With ${named.join(", ")}.` : ""} ${built2.riskPct}% of the account on each trade.` };
  }
  if (strategy == null) return { settings, words: null };
  if (typeof strategy !== "object" || Array.isArray(strategy)) throw new Error('"strategy" must be an object of choices, such as {"enter": "breakout", "exit": "target"}.');
  const unknown = Object.keys(strategy).filter((k) => !(k in BUILTIN_DEFAULTS.recipe));
  if (unknown.length) throw new Error(`A strategy has no ${unknown.length === 1 ? "choice" : "choices"} called ${unknown.join(", ")}. It has ${Object.keys(BUILTIN_DEFAULTS.recipe).join(", ")}.`);
  const built = { ...BUILTIN_DEFAULTS.recipe, ...strategy };
  const problems = builtinProblems("recipe", built);
  if (problems.length) throw new Error(problems.join(" "));
  return { settings: { ...settings, source: "recipe", recipe: built }, words: `${recipeWords(recipeOf(built))} ${built.riskPct}% of the account on each trade.` };
}
var BACKTEST_TOOL = {
  name: "bot_backtest",
  title: "Backtest the bot's settings",
  description: `Tests the trader's bot settings (the settings file this server was started with) on recorded Hyperliquid prices, with the same bot, limits, fees, late stop fills and funding as live, and places no orders. Can try a grid of settings (sweep, such as "lookback=10:60:10 exitLookback=5,10,20"; for the trader's own model, any names, sent to it as params), hold back the latest prices to judge the best setting on prices it was not picked on (holdout, such as "30%"), and walk forward (folds). To try a strategy of your own instead of the file's, pass "strategy": it is built from plain choices (how it gets in, where the stop goes, how it gets out) and runs with the file's markets, account and limits; nothing is saved or traded. Describe the idea to the trader in words before and after testing it. Answers with each setting's trades, return, Sharpe, worst fall and profit factor, and the odds that a strategy with no edge would do as well, adjusted for every setting tried. Report those odds and the held-back result honestly: a good-looking best setting from a big grid is usually luck.`,
  inputSchema: {
    type: "object",
    properties: {
      interval: { type: "string", enum: ["1m", "5m", "15m", "1h", "4h"], description: "The bars. Default: the settings' own, or 1h." },
      bars: { type: "integer", minimum: 100, maximum: 1e5, description: "How many of the latest bars. Default: all Hyperliquid keeps (about 5,000), more once the cache has them." },
      sweep: { type: "string", description: 'Settings to try: name=values pairs separated by spaces; values as a list "10,20,40" or a range "10:60:10" (end included).' },
      holdout: { type: "string", description: 'The latest share of the prices to hold back, such as "30%". At most 60%.' },
      folds: { type: "integer", minimum: 0, maximum: 12, description: "Walk forward over the latest half in this many parts." },
      rankBy: { type: "string", enum: ["sharpe", "sortino", "return", "profitFactor"], description: 'What "best" means. Default sharpe.' },
      strategy: {
        type: "object",
        description: "A strategy to test in place of the settings file's own. Give only the choices that matter; the rest take their defaults. It can be swept with sweep (fast, slow, rsiBars, rsiLow, rsiHigh, lookback, stopAtr, stopBars, targetR, riskPct).",
        properties: {
          enter: { type: "string", enum: ["cross", "breakout", "rsi", "pullback"], description: "cross: a fast average crosses a slow one. breakout: a close beyond the last `lookback` bars' range. rsi: RSI comes back from an extreme (up through rsiLow: long; down through rsiHigh: short). pullback: the same RSI turn, taken only in the direction of the `slow` average." },
          fast: { type: "integer", minimum: 2, maximum: 997, description: "Bars in the fast average (cross). Default 20." },
          slow: { type: "integer", minimum: 3, maximum: 998, description: "Bars in the slow average (cross, pullback). Default 100." },
          lookback: { type: "integer", minimum: 2, maximum: 998, description: "Bars in the range (breakout). Default 20." },
          rsiBars: { type: "integer", minimum: 2, maximum: 100, description: "Bars in the RSI. Default 14." },
          rsiLow: { type: "number", minimum: 1, maximum: 98, description: "Default 30." },
          rsiHigh: { type: "number", minimum: 2, maximum: 99, description: "Default 70." },
          sides: { type: "string", enum: ["both", "long", "short"], description: "Default both." },
          stop: { type: "string", enum: ["atr", "swing"], description: "atr: stopAtr average true ranges from the price. swing: beyond the low or high of the last stopBars bars. Default atr." },
          stopAtr: { type: "number", minimum: 0.1, maximum: 50, description: "Default 3." },
          stopBars: { type: "integer", minimum: 2, maximum: 998, description: "Default 10." },
          exit: { type: "string", enum: ["trail", "opposite", "target"], description: "trail: the stop follows the price and is the only way out. opposite: the stop stays and the trade also closes on the opposite signal. target: the stop stays and the trade also closes at targetR times its risk. Default trail." },
          targetR: { type: "number", minimum: 0.1, maximum: 100, description: "Default 2." },
          riskPct: { type: "number", exclusiveMinimum: 0, maximum: 5, description: "Percent of the account risked on each trade. Default 0.3." }
        },
        additionalProperties: false
      },
      formulas: {
        type: "object",
        description: "A strategy written as equations, tested in place of the settings file's own (use this or strategy, not both). Conditions act when true on the bar that just closed. Names: open, high, low, close, volume (series), funding (hourly rate now), and your own params. Also position (1 long, -1 short, 0 flat), entry_price and bars_held (closed bars since the position was first seen), for exits such as bars_held >= 24 or close > entry_price * 1.05. Functions: " + FORMULA_NAMES.functions.join(", ") + ". Operators: + - * / ^, < > <= >= == !=, and, or, not. Another market of the settings by name: btc_close, eth_volume. A longer timeframe: tf(12, ema(close, 50)) is that formula on bars 12 times longer, seen only once each has closed. Sweep any of your params by name with sweep.",
        properties: {
          long: { type: "string", description: "Go long when this is true. Example: crossover(ema(close, fast), ema(close, slow))" },
          short: { type: "string", description: "Go short when this is true." },
          exitLong: { type: "string", description: "Optional: close a long when this is true." },
          exitShort: { type: "string", description: "Optional: close a short when this is true." },
          stop: { type: "string", description: "The stop's distance from the price (required unless the strategy is a hedged pair), in price units. Examples: atr(14) * 3, close * 0.02" },
          target: { type: "string", description: "Optional: the target's distance from the price." },
          size: { type: "string", description: "Optional: the percent of the account to risk on each trade, worked out bar by bar, in place of riskPct. Example: 0.5 * min(2, 0.01 / (atr(14) / close)). At most 5; zero or less means no trade on that bar." },
          hedge: { type: "object", description: `Optional: a pair as one trade. {"market": "BTC", "ratio": "kalman_beta(log(close), log(btc_close))", "notionalPct": 20}: when the formulas go long, the hedge market is sold short for ratio times as many dollars, and both close together. No stop on either leg; needs "freeHand" in the settings' limits.`, properties: { market: { type: "string" }, ratio: { type: "string" }, notionalPct: { type: "number" } }, required: ["market", "ratio", "notionalPct"], additionalProperties: false },
          trade: { type: "array", items: { type: "string" }, description: `Optional: the markets these formulas trade, such as ["ETH"]. The settings' other markets are then only read.` },
          trail: { type: "boolean", description: "The stop follows the price at its distance. Default false." },
          params: { type: "object", description: 'Your named numbers, such as {"fast": 20, "slow": 100}.', additionalProperties: { type: "number" } },
          riskPct: { type: "number", exclusiveMinimum: 0, maximum: 5, description: "Percent of the account risked on each trade. Default 0.3." }
        },
        additionalProperties: false
      },
      capacity: { type: "string", description: 'Run the best setting again with the account and every dollar limit this many times larger, such as "10,100", to see where the cost of size eats the result.' }
    },
    additionalProperties: false
  }
};
var OPERATE_TOOLS = [
  {
    name: "bot_stop",
    title: "Stop the bot",
    description: "Stops the trader's bot: every waiting entry is cancelled and every position closed as the next bar closes, and nothing new opens until it is started again. Use it when the trader asks, or when what you see (a strategy misbehaving, a market the trader said to stay out of) is something they told you to stop for. It cannot change the strategy, the limits or the account.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
    destructive: true
  },
  {
    name: "bot_resume",
    title: "Start the bot again",
    description: "Starts the bot again after it was stopped by you, by the trader, or by its own daily or drawdown stop. Only when the trader asks: a stop by its limits is there for a reason.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
    destructive: false
  }
];
var DEPLOY_TOOL = () => ({
  name: "bot_deploy",
  title: "Deploy a strategy to pretend money",
  description: "Puts a strategy you have tested in the running bot's hands, with pretend money on live prices: the strategy changes from the next bar, while the account, open positions, limits and rules carry on. Give it exactly the strategy or formulas you backtested. Refused for a bot on the test network or real money: there the trader changes the settings file themselves. Backtest first, keep prices back to judge it, and tell the trader what you deployed and why.",
  inputSchema: { type: "object", properties: { strategy: BACKTEST_TOOL.inputSchema.properties.strategy, formulas: BACKTEST_TOOL.inputSchema.properties.formulas }, additionalProperties: false }
});
var DRIFT_TOOL = {
  name: "bot_drift",
  title: "Live run against its backtest",
  description: "Does the running bot trade like its backtest? Compares the bot's own closed trades with a backtest of the same settings over exactly the bars it has lived through: which trades both took, which only one did, what real fills cost against the backtest's assumption, and a verdict. Use it before trusting any backtest of a strategy that is already running, and when the trader asks why live results differ. Read-only.",
  inputSchema: { type: "object", properties: {}, additionalProperties: false }
};
async function handleBotMessage(msg, read, backtest, operate, drift, outcomes) {
  const id = msg.id;
  if (msg.jsonrpc !== "2.0" || typeof msg.method !== "string") return { jsonrpc: "2.0", id: id ?? null, error: { code: -32600, message: "Not a JSON-RPC 2.0 request." } };
  if (id === void 0) return null;
  const ok = (result) => ({ jsonrpc: "2.0", id, result });
  const params = msg.params ?? {};
  switch (msg.method) {
    case "initialize":
      return ok({
        protocolVersion: String(params.protocolVersion ?? "2025-06-18"),
        capabilities: { tools: { listChanged: false } },
        serverInfo: { name: "cabbge-bot", title: "Cabbge bot", version: "0.56.2" },
        instructions: `Reads the trader's Cabbge bot running on this machine. It cannot start, stop or trade.${backtest ? " It can backtest the bot's settings on recorded prices, which places no orders." : ""}${outcomes ? ` It can read Hyperliquid's open outcome markets${outcomes.record ? ", and the recording of them kept on this machine" : ""}.` : ""}`
      });
    case "ping":
      return ok({});
    case "tools/list":
      return ok({
        tools: [
          ...BOT_TOOLS.map((t) => ({ ...t, annotations: { title: t.title, readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false } })),
          ...drift ? [{ ...DRIFT_TOOL, annotations: { title: DRIFT_TOOL.title, readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: true } }] : [],
          ...backtest ? [{ ...BACKTEST_TOOL, annotations: { title: BACKTEST_TOOL.title, readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: true } }] : [],
          ...operate ? [{ ...DEPLOY_TOOL(), annotations: { title: "Deploy a strategy to pretend money", readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: true } }] : [],
          ...operate ? OPERATE_TOOLS.map(({ destructive, ...t }) => ({ ...t, annotations: { title: t.title, readOnlyHint: false, destructiveHint: destructive, idempotentHint: true, openWorldHint: true } })) : [],
          ...outcomes ? [{ ...OUTCOMES_TOOL, annotations: { title: OUTCOMES_TOOL.title, readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: true } }] : [],
          ...outcomes?.record ? [{ ...OUTCOME_RECORD_TOOL, annotations: { title: OUTCOME_RECORD_TOOL.title, readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false } }] : []
        ]
      });
    case "tools/call": {
      if (params.name === BACKTEST_TOOL.name && backtest) {
        try {
          const { text: text2, data } = await backtest(params.arguments ?? {});
          return ok({ content: [{ type: "text", text: text2 }], structuredContent: data, isError: false });
        } catch (e) {
          return ok({ isError: true, content: [{ type: "text", text: `The backtest could not run: ${e instanceof Error ? e.message : String(e)}` }] });
        }
      }
      if (params.name === OUTCOMES_TOOL.name && outcomes) {
        try {
          const { text: text2, data } = await outcomes.now(params.arguments ?? {});
          return ok({ content: [{ type: "text", text: text2 }], structuredContent: data, isError: false });
        } catch (e) {
          return ok({ isError: true, content: [{ type: "text", text: `Hyperliquid's outcome markets could not be read: ${e instanceof Error ? e.message : String(e)}. Try again in a minute.` }] });
        }
      }
      if (params.name === OUTCOME_RECORD_TOOL.name) {
        if (!outcomes?.record) return ok({ isError: true, content: [{ type: "text", text: "This server was started without a recording. Record with: node cabbge-bot.mjs --record-outcomes <folder>, then start this server with --outcomes-folder <folder>." }] });
        try {
          const { text: text2, data } = await outcomes.record(params.arguments ?? {});
          return ok({ content: [{ type: "text", text: text2 }], structuredContent: data, isError: false });
        } catch (e) {
          return ok({ isError: true, content: [{ type: "text", text: `The recording could not be read: ${e instanceof Error ? e.message : String(e)}` }] });
        }
      }
      if (params.name === "bot_drift" && drift) {
        try {
          return ok({ content: [{ type: "text", text: await drift() }], isError: false });
        } catch (e) {
          return ok({ isError: true, content: [{ type: "text", text: `The comparison could not be made: ${e instanceof Error ? e.message : String(e)}. Is the bot running?` }] });
        }
      }
      if (params.name === "bot_deploy") {
        if (!operate) return ok({ isError: true, content: [{ type: "text", text: "This server can watch and test, not operate. To let an assistant deploy to pretend money, the trader starts the bot with --allow-control and this server with --operate." }] });
        const a = params.arguments ?? {};
        try {
          return ok({ content: [{ type: "text", text: await operate("deploy", { strategy: a.strategy, formulas: a.formulas }) }], isError: false });
        } catch (e) {
          return ok({ isError: true, content: [{ type: "text", text: `Not deployed: ${e instanceof Error ? e.message : String(e)}` }] });
        }
      }
      if (params.name === "bot_stop" || params.name === "bot_resume") {
        if (!operate) return ok({ isError: true, content: [{ type: "text", text: "This server can watch and test, not operate. To let an assistant stop and start the bot, the trader starts the bot with --allow-control and this server with --operate." }] });
        try {
          return ok({ content: [{ type: "text", text: await operate(params.name === "bot_stop" ? "stop" : "resume") }], isError: false });
        } catch (e) {
          return ok({ isError: true, content: [{ type: "text", text: `The bot did not take it: ${e instanceof Error ? e.message : String(e)}` }] });
        }
      }
      let status;
      try {
        status = await read();
      } catch (e) {
        return ok({ isError: true, content: [{ type: "text", text: `The bot is not answering at its status address (${e instanceof Error ? e.message : String(e)}). Start it with: node cabbge-bot.mjs --settings bot-settings.json` }] });
      }
      if (params.name === "bot_status") return ok({ content: [{ type: "text", text: describeStatus(status) }], structuredContent: { running: status.running, value: status.summary.value, result: status.summary.result, halted: status.summary.halted, positions: status.summary.positions }, isError: false });
      if (params.name === "bot_decisions") {
        const count2 = Math.max(1, Math.min(40, Number(params.arguments?.count ?? 15)));
        const list = status.decisions.slice(-count2).reverse();
        return ok({ content: [{ type: "text", text: list.length ? list.map((d) => `${at(d.time)} ${d.outcome}: ${d.reason}`).join("\n") : "No decisions yet." }], isError: false });
      }
      return { jsonrpc: "2.0", id, error: { code: -32602, message: `No tool called "${String(params.name)}".` } };
    }
    default:
      return { jsonrpc: "2.0", id, error: { code: -32601, message: `The bot's server does not do "${msg.method}".` } };
  }
}
function serveStdio(statusUrl, backtest, operate, outcomes) {
  const read = async () => {
    const res = await fetch(statusUrl, { signal: AbortSignal.timeout(5e3) });
    if (!res.ok) throw new Error(`status ${res.status}`);
    return await res.json();
  };
  const lines = createInterface({ input: process.stdin });
  lines.on("line", async (line) => {
    if (!line.trim()) return;
    let msg;
    try {
      msg = JSON.parse(line);
    } catch {
      process.stdout.write(JSON.stringify({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "Not JSON." } }) + "\n");
      return;
    }
    const answer = await handleBotMessage(msg, read, backtest, operate, async () => {
      const res = await fetch(statusUrl.replace(/\/status(?=\?|$)/, "/drift"), { signal: AbortSignal.timeout(12e4) });
      const body = await res.json().catch(() => null);
      if (!body?.text) throw new Error(`status ${res.status}`);
      return body.text;
    }, outcomes);
    if (answer) process.stdout.write(JSON.stringify(answer) + "\n");
  });
  process.stderr.write(`Cabbge bot's MCP server, reading ${statusUrl}${backtest ? ", with backtests" : ""}${operate ? ", and able to stop and start the bot" : ""}${outcomes?.record ? ", and the outcome recording" : ""}
`);
}

// src/lib/export.ts
function csvCell(value) {
  if (value == null) return "";
  if (typeof value === "number") return Number.isFinite(value) ? String(Number(value.toPrecision(12))) : "";
  let text2 = value;
  if (/^[=+\-@\t\r]/.test(text2)) text2 = `'${text2}`;
  return /[",\n\r]/.test(text2) ? `"${text2.replace(/"/g, '""')}"` : text2;
}
function toCsv(header, rows) {
  return [header, ...rows].map((r) => r.map((c) => csvCell(c)).join(",")).join("\r\n") + "\r\n";
}

// src/runner/tradesCsv.ts
function tradesCsv(trades) {
  return toCsv(["opened_utc", "closed_utc", "market", "side", "net_usd"], trades.map((t) => [new Date(t.t0).toISOString(), new Date(t.t1).toISOString(), t.coin, t.side, Number(t.net.toFixed(2))]));
}

// src/runner/notify.ts
var httpPost = async (url, body) => {
  const res = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body), signal: AbortSignal.timeout(8e3) });
  return { ok: res.ok, status: res.status };
};
function channel(name, url, body, post) {
  return {
    name,
    async deliver(n) {
      const r = await post(url, body(n));
      if (!r.ok) throw new Error(`${name} answered ${r.status}`);
    }
  };
}
function channelsFrom(env2, post = httpPost) {
  const channels = [];
  const problems = [];
  const token = env2.CABBGE_TELEGRAM_TOKEN?.trim();
  const chat = env2.CABBGE_TELEGRAM_CHAT?.trim();
  if (token && chat) channels.push(channel("Telegram", `https://api.telegram.org/bot${token}/sendMessage`, (n) => ({ chat_id: chat, text: n.text, disable_web_page_preview: true }), post));
  else if (token || chat) problems.push("Telegram needs both CABBGE_TELEGRAM_TOKEN and CABBGE_TELEGRAM_CHAT.");
  const discord = env2.CABBGE_DISCORD_WEBHOOK?.trim();
  if (discord) {
    if (/^https:\/\/(discord|discordapp)\.com\/api\/webhooks\//.test(discord)) channels.push(channel("Discord", discord, (n) => ({ content: n.text.slice(0, 1900), allowed_mentions: { parse: [] } }), post));
    else problems.push("CABBGE_DISCORD_WEBHOOK is not a Discord webhook address.");
  }
  const slack = env2.CABBGE_SLACK_WEBHOOK?.trim();
  if (slack) {
    if (/^https:\/\/hooks\.slack\.com\//.test(slack)) channels.push(channel("Slack", slack, (n) => ({ text: n.text }), post));
    else problems.push("CABBGE_SLACK_WEBHOOK is not a Slack incoming-webhook address.");
  }
  const hook = env2.CABBGE_WEBHOOK_URL?.trim();
  if (hook) {
    if (/^https?:\/\/\S+$/.test(hook)) channels.push(channel("Webhook", hook, (n) => ({ event: n.kind, text: n.text, time: new Date(n.time).toISOString() }), post));
    else problems.push("CABBGE_WEBHOOK_URL must start with http:// or https://.");
  }
  return { channels, problems };
}
var Notifier = class {
  channels;
  sentAt = [];
  held = 0;
  failures = /* @__PURE__ */ new Map();
  say;
  prefix;
  now;
  pending = Promise.resolve();
  log = [];
  constructor(o) {
    this.channels = o.channels;
    this.say = o.say ?? (() => {
    });
    this.prefix = o.name ? `${o.name}: ` : "Cabbge bot: ";
    this.now = o.now ?? Date.now;
  }
  get on() {
    return this.channels.length > 0;
  }
  get names() {
    return this.channels.map((c) => c.name);
  }
  notify(kind2, text2) {
    if (!this.on) return;
    const now = this.now();
    this.sentAt = this.sentAt.filter((t) => now - t < 6e4);
    if (this.sentAt.length >= 20) {
      this.held++;
      return;
    }
    this.sentAt.push(now);
    const extra = this.held ? ` (and ${this.held} more in the last minute; see the runner's log)` : "";
    this.held = 0;
    const notice = { kind: kind2, text: `${this.prefix}${text2}${extra}`, time: now };
    this.log.push(notice);
    if (this.log.length > 200) this.log.shift();
    this.pending = this.pending.then(
      () => Promise.all(
        this.channels.map(
          (c) => c.deliver(notice).then(
            () => this.failures.delete(c.name),
            (e) => {
              const n = (this.failures.get(c.name) ?? 0) + 1;
              this.failures.set(c.name, n);
              if (n === 1 || n % 20 === 0) this.say(`Could not message ${c.name}: ${e instanceof Error ? e.message : String(e)}.`);
            }
          )
        )
      ).then(() => void 0)
    );
  }
};

// src/runner/guardRun.ts
init_actions();

// node_modules/valibot/dist/index.mjs
var store$4;
var DEFAULT_CONFIG = {
  lang: void 0,
  message: void 0,
  abortEarly: void 0,
  abortPipeEarly: void 0
};
// @__NO_SIDE_EFFECTS__
function getGlobalConfig(config$1) {
  if (!config$1 && !store$4) return DEFAULT_CONFIG;
  return {
    lang: config$1?.lang ?? store$4?.lang,
    message: config$1?.message,
    abortEarly: config$1?.abortEarly ?? store$4?.abortEarly,
    abortPipeEarly: config$1?.abortPipeEarly ?? store$4?.abortPipeEarly
  };
}
var store$3;
// @__NO_SIDE_EFFECTS__
function getGlobalMessage(lang) {
  return store$3?.get(lang);
}
var store$2;
// @__NO_SIDE_EFFECTS__
function getSchemaMessage(lang) {
  return store$2?.get(lang);
}
var store$1;
// @__NO_SIDE_EFFECTS__
function getSpecificMessage(reference, lang) {
  return store$1?.get(reference)?.get(lang);
}
// @__NO_SIDE_EFFECTS__
function _stringify(input) {
  const type = typeof input;
  if (type === "string") return `"${input}"`;
  if (type === "number" || type === "bigint" || type === "boolean") return `${input}`;
  if (type === "object" || type === "function") return (input && Object.getPrototypeOf(input)?.constructor?.name) ?? "null";
  return type;
}
function _addIssue(context, label, dataset, config$1, other) {
  const input = other && "input" in other ? other.input : dataset.value;
  const expected = other?.expected ?? context.expects ?? null;
  const received = other?.received ?? /* @__PURE__ */ _stringify(input);
  const issue = {
    kind: context.kind,
    type: context.type,
    input,
    expected,
    received,
    message: `Invalid ${label}: ${expected ? `Expected ${expected} but r` : "R"}eceived ${received}`,
    requirement: context.requirement,
    path: other?.path,
    issues: other?.issues,
    lang: config$1.lang,
    abortEarly: config$1.abortEarly,
    abortPipeEarly: config$1.abortPipeEarly
  };
  const isSchema = context.kind === "schema";
  const message$1 = other?.message ?? context.message ?? /* @__PURE__ */ getSpecificMessage(context.reference, issue.lang) ?? (isSchema ? /* @__PURE__ */ getSchemaMessage(issue.lang) : null) ?? config$1.message ?? /* @__PURE__ */ getGlobalMessage(issue.lang);
  if (message$1 !== void 0) issue.message = typeof message$1 === "function" ? message$1(issue) : message$1;
  if (isSchema) dataset.typed = false;
  if (dataset.issues) dataset.issues.push(issue);
  else dataset.issues = [issue];
}
// @__NO_SIDE_EFFECTS__
function _isSameValueZero(value1, value2) {
  return value1 === value2 || Number.isNaN(value1) && Number.isNaN(value2);
}
// @__NO_SIDE_EFFECTS__
function _joinExpects(values$1, separator) {
  const list = [...new Set(values$1)];
  if (list.length > 1) return `(${list.join(` ${separator} `)})`;
  return list[0] ?? "never";
}
function _standardSchema(schema) {
  schema["~standard"] = {
    version: 1,
    vendor: "valibot",
    validate: (value$1) => schema["~run"]({ value: value$1 }, /* @__PURE__ */ getGlobalConfig())
  };
  return schema;
}
var EMOJI_REGEX = new RegExp("^(?:[\\u{1F1E6}-\\u{1F1FF}]{2}|\\u{1F3F4}[\\u{E0061}-\\u{E007A}]{2}[\\u{E0030}-\\u{E0039}\\u{E0061}-\\u{E007A}]{1,3}\\u{E007F}|(?:\\p{Emoji}\\uFE0F\\u20E3?|\\p{Emoji_Modifier_Base}\\p{Emoji_Modifier}?|(?![\\p{Emoji_Modifier_Base}\\u{1F1E6}-\\u{1F1FF}])\\p{Emoji_Presentation})(?:\\u200D(?:\\p{Emoji}\\uFE0F\\u20E3?|\\p{Emoji_Modifier_Base}\\p{Emoji_Modifier}?|(?![\\p{Emoji_Modifier_Base}\\u{1F1E6}-\\u{1F1FF}])\\p{Emoji_Presentation}))*)+$", "u");
// @__NO_SIDE_EFFECTS__
function check(requirement, message$1) {
  return {
    kind: "validation",
    type: "check",
    reference: check,
    async: false,
    expects: null,
    requirement,
    message: message$1,
    "~run"(dataset, config$1) {
      if (dataset.typed && !this.requirement(dataset.value)) _addIssue(this, "input", dataset, config$1);
      return dataset;
    }
  };
}
// @__NO_SIDE_EFFECTS__
function length(requirement, message$1) {
  return {
    kind: "validation",
    type: "length",
    reference: length,
    async: false,
    expects: `${requirement}`,
    requirement,
    message: message$1,
    "~run"(dataset, config$1) {
      if (dataset.typed && dataset.value.length !== this.requirement) _addIssue(this, "length", dataset, config$1, { received: `${dataset.value.length}` });
      return dataset;
    }
  };
}
// @__NO_SIDE_EFFECTS__
function maxLength(requirement, message$1) {
  return {
    kind: "validation",
    type: "max_length",
    reference: maxLength,
    async: false,
    expects: `<=${requirement}`,
    requirement,
    message: message$1,
    "~run"(dataset, config$1) {
      if (dataset.typed && dataset.value.length > this.requirement) _addIssue(this, "length", dataset, config$1, { received: `${dataset.value.length}` });
      return dataset;
    }
  };
}
// @__NO_SIDE_EFFECTS__
function maxValue(requirement, message$1) {
  return {
    kind: "validation",
    type: "max_value",
    reference: maxValue,
    async: false,
    expects: `<=${requirement instanceof Date ? requirement.toJSON() : /* @__PURE__ */ _stringify(requirement)}`,
    requirement,
    message: message$1,
    "~run"(dataset, config$1) {
      if (dataset.typed && !(dataset.value <= this.requirement)) _addIssue(this, "value", dataset, config$1, { received: dataset.value instanceof Date ? dataset.value.toJSON() : /* @__PURE__ */ _stringify(dataset.value) });
      return dataset;
    }
  };
}
// @__NO_SIDE_EFFECTS__
function minLength(requirement, message$1) {
  return {
    kind: "validation",
    type: "min_length",
    reference: minLength,
    async: false,
    expects: `>=${requirement}`,
    requirement,
    message: message$1,
    "~run"(dataset, config$1) {
      if (dataset.typed && dataset.value.length < this.requirement) _addIssue(this, "length", dataset, config$1, { received: `${dataset.value.length}` });
      return dataset;
    }
  };
}
// @__NO_SIDE_EFFECTS__
function minValue(requirement, message$1) {
  return {
    kind: "validation",
    type: "min_value",
    reference: minValue,
    async: false,
    expects: `>=${requirement instanceof Date ? requirement.toJSON() : /* @__PURE__ */ _stringify(requirement)}`,
    requirement,
    message: message$1,
    "~run"(dataset, config$1) {
      if (dataset.typed && !(dataset.value >= this.requirement)) _addIssue(this, "value", dataset, config$1, { received: dataset.value instanceof Date ? dataset.value.toJSON() : /* @__PURE__ */ _stringify(dataset.value) });
      return dataset;
    }
  };
}
// @__NO_SIDE_EFFECTS__
function regex(requirement, message$1) {
  return {
    kind: "validation",
    type: "regex",
    reference: regex,
    async: false,
    expects: `${requirement}`,
    requirement,
    message: message$1,
    "~run"(dataset, config$1) {
      if (dataset.typed && !this.requirement.test(dataset.value)) _addIssue(this, "format", dataset, config$1);
      return dataset;
    }
  };
}
// @__NO_SIDE_EFFECTS__
function safeInteger(message$1) {
  return {
    kind: "validation",
    type: "safe_integer",
    reference: safeInteger,
    async: false,
    expects: null,
    requirement: Number.isSafeInteger,
    message: message$1,
    "~run"(dataset, config$1) {
      if (dataset.typed && !this.requirement(dataset.value)) _addIssue(this, "safe integer", dataset, config$1);
      return dataset;
    }
  };
}
// @__NO_SIDE_EFFECTS__
function toNumber(message$1) {
  return {
    kind: "transformation",
    type: "to_number",
    reference: toNumber,
    async: false,
    message: message$1,
    "~run"(dataset, config$1) {
      try {
        dataset.value = Number(dataset.value);
        if (isNaN(dataset.value)) {
          _addIssue(this, "number", dataset, config$1);
          dataset.typed = false;
        }
      } catch {
        _addIssue(this, "number", dataset, config$1);
        dataset.typed = false;
      }
      return dataset;
    }
  };
}
// @__NO_SIDE_EFFECTS__
function toString(message$1) {
  return {
    kind: "transformation",
    type: "to_string",
    reference: toString,
    async: false,
    message: message$1,
    "~run"(dataset, config$1) {
      try {
        dataset.value = String(dataset.value);
      } catch {
        _addIssue(this, "string", dataset, config$1);
        dataset.typed = false;
      }
      return dataset;
    }
  };
}
// @__NO_SIDE_EFFECTS__
function transform(operation) {
  return {
    kind: "transformation",
    type: "transform",
    reference: transform,
    async: false,
    operation,
    "~run"(dataset) {
      dataset.value = this.operation(dataset.value);
      return dataset;
    }
  };
}
// @__NO_SIDE_EFFECTS__
function getFallback(schema, dataset, config$1) {
  return typeof schema.fallback === "function" ? schema.fallback(dataset, config$1) : schema.fallback;
}
// @__NO_SIDE_EFFECTS__
function getDefault(schema, dataset, config$1) {
  return typeof schema.default === "function" ? schema.default(dataset, config$1) : schema.default;
}
// @__NO_SIDE_EFFECTS__
function array(item, message$1) {
  return _standardSchema({
    kind: "schema",
    type: "array",
    reference: array,
    expects: "Array",
    async: false,
    item,
    message: message$1,
    "~run"(dataset, config$1) {
      const input = dataset.value;
      if (Array.isArray(input)) {
        dataset.typed = true;
        dataset.value = [];
        for (let key = 0; key < input.length; key++) {
          const value$1 = input[key];
          const itemDataset = this.item["~run"]({ value: value$1 }, config$1);
          if (itemDataset.issues) {
            const pathItem = {
              type: "array",
              origin: "value",
              input,
              key,
              value: value$1
            };
            for (const issue of itemDataset.issues) {
              if (issue.path) issue.path.unshift(pathItem);
              else issue.path = [pathItem];
              dataset.issues?.push(issue);
            }
            if (!dataset.issues) dataset.issues = itemDataset.issues;
            if (config$1.abortEarly) {
              dataset.typed = false;
              break;
            }
          }
          if (!itemDataset.typed) dataset.typed = false;
          dataset.value.push(itemDataset.value);
        }
      } else _addIssue(this, "type", dataset, config$1);
      return dataset;
    }
  });
}
// @__NO_SIDE_EFFECTS__
function boolean(message$1) {
  return _standardSchema({
    kind: "schema",
    type: "boolean",
    reference: boolean,
    expects: "boolean",
    async: false,
    message: message$1,
    "~run"(dataset, config$1) {
      if (typeof dataset.value === "boolean") dataset.typed = true;
      else _addIssue(this, "type", dataset, config$1);
      return dataset;
    }
  });
}
// @__NO_SIDE_EFFECTS__
function literal(literal_, message$1) {
  return _standardSchema({
    kind: "schema",
    type: "literal",
    reference: literal,
    expects: /* @__PURE__ */ _stringify(literal_),
    async: false,
    literal: literal_,
    message: message$1,
    "~run"(dataset, config$1) {
      if (/* @__PURE__ */ _isSameValueZero(dataset.value, this.literal)) dataset.typed = true;
      else _addIssue(this, "type", dataset, config$1);
      return dataset;
    }
  });
}
// @__NO_SIDE_EFFECTS__
function nullable(wrapped, default_) {
  return _standardSchema({
    kind: "schema",
    type: "nullable",
    reference: nullable,
    expects: `(${wrapped.expects} | null)`,
    async: false,
    wrapped,
    default: default_,
    "~run"(dataset, config$1) {
      if (dataset.value === null) {
        if (this.default !== void 0) dataset.value = /* @__PURE__ */ getDefault(this, dataset, config$1);
        if (dataset.value === null) {
          dataset.typed = true;
          return dataset;
        }
      }
      return this.wrapped["~run"](dataset, config$1);
    }
  });
}
// @__NO_SIDE_EFFECTS__
function number(message$1) {
  return _standardSchema({
    kind: "schema",
    type: "number",
    reference: number,
    expects: "number",
    async: false,
    message: message$1,
    "~run"(dataset, config$1) {
      if (typeof dataset.value === "number" && !isNaN(dataset.value)) dataset.typed = true;
      else _addIssue(this, "type", dataset, config$1);
      return dataset;
    }
  });
}
// @__NO_SIDE_EFFECTS__
function object(entries$1, message$1) {
  return _standardSchema({
    kind: "schema",
    type: "object",
    reference: object,
    expects: "Object",
    async: false,
    entries: entries$1,
    message: message$1,
    "~run"(dataset, config$1) {
      const input = dataset.value;
      if (input && typeof input === "object") {
        dataset.typed = true;
        dataset.value = {};
        for (const key in this.entries) {
          const valueSchema = this.entries[key];
          if (key in input || (valueSchema.type === "exact_optional" || valueSchema.type === "optional" || valueSchema.type === "nullish") && valueSchema.default !== void 0) {
            const value$1 = key in input ? input[key] : /* @__PURE__ */ getDefault(valueSchema);
            const valueDataset = valueSchema["~run"]({ value: value$1 }, config$1);
            if (valueDataset.issues) {
              const pathItem = {
                type: "object",
                origin: "value",
                input,
                key,
                value: value$1
              };
              for (const issue of valueDataset.issues) {
                if (issue.path) issue.path.unshift(pathItem);
                else issue.path = [pathItem];
                dataset.issues?.push(issue);
              }
              if (!dataset.issues) dataset.issues = valueDataset.issues;
              if (config$1.abortEarly) {
                dataset.typed = false;
                break;
              }
            }
            if (!valueDataset.typed) dataset.typed = false;
            dataset.value[key] = valueDataset.value;
          } else if (valueSchema.fallback !== void 0) dataset.value[key] = /* @__PURE__ */ getFallback(valueSchema);
          else if (valueSchema.type !== "exact_optional" && valueSchema.type !== "optional" && valueSchema.type !== "nullish") {
            _addIssue(this, "key", dataset, config$1, {
              input: void 0,
              expected: `"${key}"`,
              path: [{
                type: "object",
                origin: "key",
                input,
                key,
                value: input[key]
              }]
            });
            if (config$1.abortEarly) break;
          }
        }
      } else _addIssue(this, "type", dataset, config$1);
      return dataset;
    }
  });
}
// @__NO_SIDE_EFFECTS__
function optional(wrapped, default_) {
  return _standardSchema({
    kind: "schema",
    type: "optional",
    reference: optional,
    expects: `(${wrapped.expects} | undefined)`,
    async: false,
    wrapped,
    default: default_,
    "~run"(dataset, config$1) {
      if (dataset.value === void 0) {
        if (this.default !== void 0) dataset.value = /* @__PURE__ */ getDefault(this, dataset, config$1);
        if (dataset.value === void 0) {
          dataset.typed = true;
          return dataset;
        }
      }
      return this.wrapped["~run"](dataset, config$1);
    }
  });
}
// @__NO_SIDE_EFFECTS__
function picklist(options, message$1) {
  return _standardSchema({
    kind: "schema",
    type: "picklist",
    reference: picklist,
    expects: /* @__PURE__ */ _joinExpects(options.map(_stringify), "|"),
    async: false,
    options,
    message: message$1,
    "~run"(dataset, config$1) {
      if (this.options.includes(dataset.value)) dataset.typed = true;
      else _addIssue(this, "type", dataset, config$1);
      return dataset;
    }
  });
}
// @__NO_SIDE_EFFECTS__
function string(message$1) {
  return _standardSchema({
    kind: "schema",
    type: "string",
    reference: string,
    expects: "string",
    async: false,
    message: message$1,
    "~run"(dataset, config$1) {
      if (typeof dataset.value === "string") dataset.typed = true;
      else _addIssue(this, "type", dataset, config$1);
      return dataset;
    }
  });
}
// @__NO_SIDE_EFFECTS__
function _subIssues(datasets) {
  let issues;
  if (datasets) for (const dataset of datasets) if (issues) for (const issue of dataset.issues) issues.push(issue);
  else issues = dataset.issues;
  return issues;
}
// @__NO_SIDE_EFFECTS__
function union(options, message$1) {
  return _standardSchema({
    kind: "schema",
    type: "union",
    reference: union,
    expects: /* @__PURE__ */ _joinExpects(options.map((option) => option.expects), "|"),
    async: false,
    options,
    message: message$1,
    "~run"(dataset, config$1) {
      let validDataset;
      let typedDatasets;
      let untypedDatasets;
      for (const schema of this.options) {
        const optionDataset = schema["~run"]({ value: dataset.value }, config$1);
        if (optionDataset.typed) if (optionDataset.issues) if (typedDatasets) typedDatasets.push(optionDataset);
        else typedDatasets = [optionDataset];
        else {
          validDataset = optionDataset;
          break;
        }
        else if (untypedDatasets) untypedDatasets.push(optionDataset);
        else untypedDatasets = [optionDataset];
      }
      if (validDataset) return validDataset;
      if (typedDatasets) {
        if (typedDatasets.length === 1) return typedDatasets[0];
        _addIssue(this, "type", dataset, config$1, { issues: /* @__PURE__ */ _subIssues(typedDatasets) });
        dataset.typed = true;
      } else if (untypedDatasets?.length === 1) return untypedDatasets[0];
      else _addIssue(this, "type", dataset, config$1, { issues: /* @__PURE__ */ _subIssues(untypedDatasets) });
      return dataset;
    }
  });
}
// @__NO_SIDE_EFFECTS__
function pipe(...pipe$1) {
  return _standardSchema({
    ...pipe$1[0],
    pipe: pipe$1,
    "~run"(dataset, config$1) {
      for (const item of pipe$1) if (item.kind !== "metadata") {
        if (dataset.issues && (item.kind === "schema" || item.kind === "transformation")) {
          dataset.typed = false;
          break;
        }
        if (!dataset.issues || !config$1.abortEarly && !config$1.abortPipeEarly) dataset = item["~run"](dataset, config$1);
      }
      return dataset;
    }
  });
}

// node_modules/@nktkas/hyperliquid/esm/_base.js
var HyperliquidError = class extends Error {
  constructor(message, options) {
    super(message, options);
    this.name = "HyperliquidError";
  }
};

// node_modules/@nktkas/hyperliquid/esm/signing/_abstractWallet.js
var AbstractWalletError = class extends HyperliquidError {
  constructor(message, options) {
    super(message, options);
    this.name = "AbstractWalletError";
  }
};
function parseSignature(hex) {
  if (hex.length !== 132) {
    throw new AbstractWalletError(`Expected 65-byte signature (132 hex chars), got ${hex.length}`);
  }
  const r = `0x${hex.slice(2, 66)}`;
  const s = `0x${hex.slice(66, 130)}`;
  let v = parseInt(hex.slice(130, 132), 16);
  if (v === 0 || v === 1) v += 27;
  if (v !== 27 && v !== 28) {
    throw new AbstractWalletError(`Invalid signature recovery value: ${v}, expected 0/1 or 27/28`);
  }
  return {
    r,
    s,
    v
  };
}
function isEthersV6Signer(wallet) {
  return "signTypedData" in wallet && typeof wallet.signTypedData === "function" && wallet.signTypedData.length === 3 && "getAddress" in wallet && typeof wallet.getAddress === "function";
}
function adaptEthersV6(wallet) {
  return {
    kind: "ethers-v6",
    async signTypedData(args) {
      const hex = await wallet.signTypedData(args.domain, args.types, args.message);
      return parseSignature(hex);
    },
    async getAddress() {
      const address = await wallet.getAddress();
      return address.toLowerCase();
    },
    async getChainId() {
      if (!wallet.provider) return "0x1";
      const network = await wallet.provider.getNetwork();
      return `0x${network.chainId.toString(16)}`;
    }
  };
}
function isEthersV5Signer(wallet) {
  return "_signTypedData" in wallet && typeof wallet._signTypedData === "function" && wallet._signTypedData.length === 3 && "getAddress" in wallet && typeof wallet.getAddress === "function";
}
function adaptEthersV5(wallet) {
  return {
    kind: "ethers-v5",
    async signTypedData(args) {
      const hex = await wallet._signTypedData(args.domain, args.types, args.message);
      return parseSignature(hex);
    },
    async getAddress() {
      const address = await wallet.getAddress();
      return address.toLowerCase();
    },
    async getChainId() {
      if (!wallet.provider) return "0x1";
      const network = await wallet.provider.getNetwork();
      return `0x${network.chainId.toString(16)}`;
    }
  };
}
var EIP712_DOMAIN_TYPE = [
  {
    name: "name",
    type: "string"
  },
  {
    name: "version",
    type: "string"
  },
  {
    name: "chainId",
    type: "uint256"
  },
  {
    name: "verifyingContract",
    type: "address"
  }
];
function isViemJsonRpc(wallet) {
  return "signTypedData" in wallet && typeof wallet.signTypedData === "function" && (wallet.signTypedData.length === 1 || wallet.signTypedData.length === 2) && "getAddresses" in wallet && typeof wallet.getAddresses === "function" && "getChainId" in wallet && typeof wallet.getChainId === "function";
}
function adaptViemJsonRpc(wallet) {
  return {
    kind: "viem-jsonrpc",
    async signTypedData(args) {
      const hex = await wallet.signTypedData({
        domain: args.domain,
        types: {
          EIP712Domain: EIP712_DOMAIN_TYPE,
          ...args.types
        },
        primaryType: args.primaryType,
        message: args.message
      });
      return parseSignature(hex);
    },
    async getAddress() {
      const addresses = await wallet.getAddresses();
      if (!addresses.length) throw new AbstractWalletError("Wallet returned no addresses");
      return addresses[0].toLowerCase();
    },
    async getChainId() {
      const id = await wallet.getChainId();
      return `0x${id.toString(16)}`;
    }
  };
}
function isViemLocal(wallet) {
  return "signTypedData" in wallet && typeof wallet.signTypedData === "function" && (wallet.signTypedData.length === 1 || wallet.signTypedData.length === 2) && "address" in wallet && typeof wallet.address === "string";
}
function adaptViemLocal(wallet) {
  return {
    kind: "viem-local",
    async signTypedData(args) {
      const hex = await wallet.signTypedData({
        domain: args.domain,
        types: {
          EIP712Domain: EIP712_DOMAIN_TYPE,
          ...args.types
        },
        primaryType: args.primaryType,
        message: args.message
      });
      return parseSignature(hex);
    },
    getAddress() {
      return Promise.resolve(wallet.address.toLowerCase());
    },
    getChainId() {
      return Promise.resolve("0x1");
    }
  };
}
function adapt(wallet) {
  if (isViemJsonRpc(wallet)) return adaptViemJsonRpc(wallet);
  if (isViemLocal(wallet)) return adaptViemLocal(wallet);
  if (isEthersV6Signer(wallet)) return adaptEthersV6(wallet);
  if (isEthersV5Signer(wallet)) return adaptEthersV5(wallet);
  throw new AbstractWalletError("Failed to adapt wallet: unknown wallet type");
}
async function signTypedData2(args) {
  try {
    const typeFields = args.types[args.primaryType];
    const message = typeFields ? Object.fromEntries(Object.entries(args.message).filter(([k]) => typeFields.some((f) => f.name === k))) : args.message;
    return await adapt(args.wallet).signTypedData({
      domain: args.domain,
      types: args.types,
      primaryType: args.primaryType,
      message
    });
  } catch (error) {
    if (error instanceof AbstractWalletError) throw error;
    throw new AbstractWalletError(`Failed to sign the typed data using the wallet`, {
      cause: error
    });
  }
}

// node_modules/@nktkas/hyperliquid/esm/signing/_canonicalize.js
var CanonicalizeError = class extends HyperliquidError {
  constructor(message) {
    super(message);
    this.name = "CanonicalizeError";
  }
};
function canonicalize(schema, value) {
  return walk2(schema, value);
}
function walk2(schema, value) {
  const t = schema.type;
  if (t === "optional" || t === "nullable" || t === "nullish") {
    return value === null || value === void 0 ? value : walk2(schema.wrapped, value);
  }
  if (t === "object" && isRecord(value)) {
    return reorderObject(schema.entries, value);
  }
  if (t === "array" && Array.isArray(value)) {
    return value.map((item) => walk2(schema.item, item));
  }
  if (t === "tuple" && Array.isArray(value)) {
    return value.map((item, i) => walk2(schema.items[i], item));
  }
  if (t === "variant" && isRecord(value)) {
    const option = matchVariantOption(schema.key, schema.options, value);
    if (option) return walk2(option, value);
    throw new CanonicalizeError(`No variant option matches data (discriminator "${schema.key}" = ${JSON.stringify(value[schema.key])})`);
  }
  if (t === "union" && isRecord(value)) {
    const option = matchByStructure(schema.options, value);
    if (option) return walk2(option, value);
    return value;
  }
  return value;
}
function isRecord(value) {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
function reorderObject(entries, value) {
  for (const key of Object.keys(value)) {
    if (!(key in entries)) {
      throw new CanonicalizeError(`Key "${key}" exists in data but not in schema`);
    }
  }
  for (const key of Object.keys(entries)) {
    if (!(key in value)) {
      const t = entries[key].type;
      if (t !== "optional" && t !== "nullable" && t !== "nullish") {
        throw new CanonicalizeError(`Required key "${key}" exists in schema but not in data`);
      }
    }
  }
  const result = {};
  for (const key of Object.keys(entries)) {
    if (key in value) {
      result[key] = walk2(entries[key], value[key]);
    }
  }
  return result;
}
function matchVariantOption(discriminatorKey, options, value) {
  const discriminatorValue = value[discriminatorKey];
  const matching = [];
  for (const option of options) {
    if (option.type === "object" && option.entries && discriminatorKey in option.entries) {
      const keySchema = option.entries[discriminatorKey];
      if (keySchema.type === "literal" && keySchema.literal === discriminatorValue) {
        matching.push(option);
      }
    }
  }
  if (matching.length === 1) return matching[0];
  if (matching.length > 1) return matchByStructure(matching, value);
  return void 0;
}
function matchByStructure(options, value) {
  const dataKeys = new Set(Object.keys(value));
  for (const option of options) {
    if (option.type === "object" && option.entries) {
      if ([
        ...dataKeys
      ].every((k) => k in option.entries)) {
        const allRequired = Object.keys(option.entries).every((k) => {
          if (dataKeys.has(k)) return true;
          const t = option.entries[k].type;
          return t === "optional" || t === "nullable" || t === "nullish";
        });
        if (allRequired) return option;
      }
    }
  }
  return void 0;
}

// node_modules/@noble/hashes/_u64.js
var U32_MASK642 = /* @__PURE__ */ (() => BigInt(2 ** 32 - 1))();
var _32n2 = /* @__PURE__ */ BigInt(32);
function fromBig2(n, le = false) {
  if (le)
    return { h: Number(n & U32_MASK642), l: Number(n >> _32n2 & U32_MASK642) };
  return { h: Number(n >> _32n2 & U32_MASK642) | 0, l: Number(n & U32_MASK642) | 0 };
}
function split2(lst, le = false) {
  const len = lst.length;
  let Ah = new Uint32Array(len);
  let Al = new Uint32Array(len);
  for (let i = 0; i < len; i++) {
    const { h, l } = fromBig2(lst[i], le);
    [Ah[i], Al[i]] = [h, l];
  }
  return [Ah, Al];
}

// node_modules/@noble/hashes/utils.js
function isBytes4(a) {
  return a instanceof Uint8Array || ArrayBuffer.isView(a) && a.constructor.name === "Uint8Array" && "BYTES_PER_ELEMENT" in a && a.BYTES_PER_ELEMENT === 1;
}
var atitle = (title) => title ? `"${title}" ` : "";
function anumber3(n, title = "") {
  if (typeof n !== "number")
    throw new TypeError(atitle(title) + "expected number, got " + typeof n);
  if (!Number.isSafeInteger(n) || n < 0)
    throw new RangeError(atitle(title) + "expected integer >= 0, got " + n);
  return n;
}
function abool2(value, title = "") {
  if (typeof value !== "boolean")
    throw new TypeError(atitle(title) + "expected boolean, got type=" + typeof value);
  return value;
}
function abytes4(value, length2, title = "") {
  if (isBytes4(value) && (length2 === void 0 || value.length === length2))
    return value;
  if (length2 !== void 0)
    anumber3(length2, "length");
  const bytes = isBytes4(value);
  const ofLen = length2 !== void 0 ? ` of length ${length2}` : "";
  const got = bytes ? `length=${value.length}` : `type=${typeof value}`;
  const message = atitle(title) + "expected Uint8Array" + ofLen + ", got " + got;
  if (!bytes)
    throw new TypeError(message);
  throw new RangeError(message);
}
var aobject = (value, label) => {
  if (value === null || typeof value !== "object" || Array.isArray(value))
    throw new TypeError((label === "object" ? "" : `"${label}" `) + "expected object, got type=" + typeof value);
};
var aopts = (value, label) => {
  aobject(value, label);
  const proto = Object.getPrototypeOf(value);
  if (proto !== Object.prototype && proto !== null)
    throw new TypeError(`"${label}" expected plain object`);
  if (Object.hasOwn(value, "__proto__"))
    throw new TypeError(`"${label}.__proto__" is not allowed`);
};
function aexists3(instance, checkFinished = true) {
  if (instance.destroyed)
    throw new Error("hash was destroyed");
  if (checkFinished && instance.finished)
    throw new Error("digest() was already called");
}
function aoutput3(out, instance) {
  abytes4(out, void 0, "output");
  const min = instance.outputLen;
  if (!(out.length >= min)) {
    throw new RangeError('"output" expected length >= ' + min);
  }
}
function u322(arr) {
  return new Uint32Array(arr.buffer, arr.byteOffset, Math.floor(arr.byteLength / 4));
}
function clean3(...arrays) {
  for (let i = 0; i < arrays.length; i++) {
    arrays[i].fill(0);
  }
}
var isLE2 = /* @__PURE__ */ (() => new Uint8Array(new Uint32Array([287454020]).buffer)[0] === 68)();
function byteSwap2(word2) {
  return word2 << 24 & 4278190080 | word2 << 8 & 16711680 | word2 >>> 8 & 65280 | word2 >>> 24 & 255;
}
function byteSwap322(arr) {
  for (let i = 0; i < arr.length; i++) {
    arr[i] = byteSwap2(arr[i]);
  }
  return arr;
}
var swap32IfBE2 = isLE2 ? (u) => u : byteSwap322;
var hasHexBuiltin2 = /* @__PURE__ */ (() => (
  // @ts-ignore
  typeof Uint8Array.from([]).toHex === "function" && typeof Uint8Array.fromHex === "function"
))();
var hexes3 = /* @__PURE__ */ Array.from({ length: 256 }, (_, i) => i.toString(16).padStart(2, "0"));
function bytesToHex3(bytes) {
  abytes4(bytes);
  if (hasHexBuiltin2)
    return bytes.toHex();
  let hex = "";
  for (let i = 0; i < bytes.length; i++) {
    hex += hexes3[bytes[i]];
  }
  return hex;
}
function asciiToBase162(ch) {
  return ch >= 48 && ch <= 57 ? ch - 48 : ch >= 65 && ch <= 70 ? ch - (65 - 10) : ch >= 97 && ch <= 102 ? ch - (97 - 10) : void 0;
}
function hexToBytes3(hex) {
  if (typeof hex !== "string")
    throw new TypeError("hex string expected, got " + typeof hex);
  if (hasHexBuiltin2) {
    try {
      return Uint8Array.fromHex(hex);
    } catch (error) {
      if (error instanceof SyntaxError)
        throw new RangeError(error.message);
      throw error;
    }
  }
  const hl = hex.length;
  const al = hl / 2;
  if (hl % 2)
    throw new RangeError("hex string expected, got unpadded hex of length " + hl);
  const array2 = new Uint8Array(al);
  for (let ai = 0, hi = 0; ai < al; ai++, hi += 2) {
    const n1 = asciiToBase162(hex.charCodeAt(hi));
    const n2 = asciiToBase162(hex.charCodeAt(hi + 1));
    if (n1 === void 0 || n2 === void 0) {
      const char = hex[hi] + hex[hi + 1];
      throw new RangeError('hex string expected, got non-hex character "' + char + '" at index ' + hi);
    }
    array2[ai] = n1 * 16 + n2;
  }
  return array2;
}
function concatBytes4(...arrays) {
  let sum = 0;
  for (let i = 0; i < arrays.length; i++) {
    const a = arrays[i];
    abytes4(a);
    sum += a.length;
  }
  const res = new Uint8Array(sum);
  for (let i = 0, pad2 = 0; i < arrays.length; i++) {
    const a = arrays[i];
    res.set(a, pad2);
    pad2 += a.length;
  }
  return res;
}
function checkOpts(defaults, opts, title = "opts") {
  aopts(defaults, "defaults");
  if (opts !== void 0)
    aopts(opts, title);
  const merged = Object.assign(/* @__PURE__ */ Object.create(null), defaults, opts);
  return merged;
}
function createHasher3(hashCons, info = {}) {
  if (typeof hashCons !== "function")
    throw new TypeError('"hashCons" expected function, got type=' + typeof hashCons);
  info = checkOpts({}, info, "info");
  const hashC = (msg, opts) => hashCons(opts).update(msg).digest();
  const tmp = hashCons(void 0);
  hashC.outputLen = tmp.outputLen;
  hashC.blockLen = tmp.blockLen;
  hashC.canXOF = tmp.canXOF;
  hashC.create = (opts) => hashCons(opts);
  Object.assign(hashC, info);
  return Object.freeze(hashC);
}

// node_modules/@noble/hashes/sha3.js
var _0n7 = BigInt(0);
var _1n7 = BigInt(1);
var _2n5 = BigInt(2);
var _7n2 = BigInt(7);
var _256n2 = BigInt(256);
var _0x71n2 = BigInt(113);
var SHA3_PI2 = [];
var SHA3_ROTL2 = [];
var _SHA3_IOTA2 = [];
for (let round2 = 0, R = _1n7, x = 1, y = 0; round2 < 24; round2++) {
  [x, y] = [y, (2 * x + 3 * y) % 5];
  SHA3_PI2.push(2 * (5 * y + x));
  SHA3_ROTL2.push((round2 + 1) * (round2 + 2) / 2 % 64);
  let t = _0n7;
  for (let j = 0; j < 7; j++) {
    R = (R << _1n7 ^ (R >> _7n2) * _0x71n2) % _256n2;
    if (R & _2n5)
      t ^= _1n7 << (_1n7 << BigInt(j)) - _1n7;
  }
  _SHA3_IOTA2.push(t);
}
var IOTAS2 = split2(_SHA3_IOTA2, true);
var SHA3_IOTA_H2 = IOTAS2[0];
var SHA3_IOTA_L2 = IOTAS2[1];
var rotlSH2 = (h, l, s) => h << s | l >>> 32 - s;
var rotlSL2 = (h, l, s) => l << s | h >>> 32 - s;
var rotlBH2 = (h, l, s) => l << s - 32 | h >>> 64 - s;
var rotlBL2 = (h, l, s) => h << s - 32 | l >>> 64 - s;
var rotlH2 = (h, l, s) => s > 32 ? rotlBH2(h, l, s) : rotlSH2(h, l, s);
var rotlL2 = (h, l, s) => s > 32 ? rotlBL2(h, l, s) : rotlSL2(h, l, s);
var B = new Uint32Array(5 * 2);
function keccakP2(s, rounds = 24) {
  if (!(s instanceof Uint32Array))
    throw new TypeError('"s" expected Uint32Array(50), got type=' + typeof s);
  if (s.length !== 50)
    throw new RangeError('"s" expected Uint32Array(50), got length=' + s.length);
  anumber3(rounds, "rounds");
  if (rounds < 1 || rounds > 24)
    throw new Error('"rounds" expected integer 1..24');
  for (let round2 = 24 - rounds; round2 < 24; round2++) {
    for (let x = 0; x < 10; x++)
      B[x] = s[x] ^ s[x + 10] ^ s[x + 20] ^ s[x + 30] ^ s[x + 40];
    for (let x = 0; x < 10; x += 2) {
      const idx1 = (x + 8) % 10;
      const idx0 = (x + 2) % 10;
      const B0 = B[idx0];
      const B1 = B[idx0 + 1];
      const Th = rotlH2(B0, B1, 1) ^ B[idx1];
      const Tl = rotlL2(B0, B1, 1) ^ B[idx1 + 1];
      for (let y = 0; y < 50; y += 10) {
        s[x + y] ^= Th;
        s[x + y + 1] ^= Tl;
      }
    }
    let curH = s[2];
    let curL = s[3];
    for (let t = 0; t < 24; t++) {
      const shift = SHA3_ROTL2[t];
      const Th = rotlH2(curH, curL, shift);
      const Tl = rotlL2(curH, curL, shift);
      const PI = SHA3_PI2[t];
      curH = s[PI];
      curL = s[PI + 1];
      s[PI] = Th;
      s[PI + 1] = Tl;
    }
    for (let y = 0; y < 50; y += 10) {
      const b0 = s[y], b1 = s[y + 1], b2 = s[y + 2], b3 = s[y + 3];
      s[y] ^= ~s[y + 2] & s[y + 4];
      s[y + 1] ^= ~s[y + 3] & s[y + 5];
      s[y + 2] ^= ~s[y + 4] & s[y + 6];
      s[y + 3] ^= ~s[y + 5] & s[y + 7];
      s[y + 4] ^= ~s[y + 6] & s[y + 8];
      s[y + 5] ^= ~s[y + 7] & s[y + 9];
      s[y + 6] ^= ~s[y + 8] & b0;
      s[y + 7] ^= ~s[y + 9] & b1;
      s[y + 8] ^= ~b0 & b2;
      s[y + 9] ^= ~b1 & b3;
    }
    s[0] ^= SHA3_IOTA_H2[round2];
    s[1] ^= SHA3_IOTA_L2[round2];
  }
  clean3(B);
}
var Keccak2 = class _Keccak {
  state;
  pos = 0;
  posOut = 0;
  finished = false;
  state32;
  destroyed = false;
  blockLen;
  suffix;
  outputLen;
  canXOF;
  enableXOF = false;
  rounds;
  // NOTE: we accept arguments in bytes instead of bits here.
  constructor(blockLen, suffix, outputLen, enableXOF = false, rounds = 24) {
    anumber3(blockLen, "blockLen");
    anumber3(suffix, "suffix");
    anumber3(rounds, "rounds");
    abool2(enableXOF, "enableXOF");
    this.blockLen = blockLen;
    this.suffix = suffix;
    this.outputLen = outputLen;
    this.enableXOF = enableXOF;
    this.canXOF = enableXOF;
    this.rounds = rounds;
    anumber3(outputLen, "outputLen");
    if (!(0 < blockLen && blockLen < 200))
      throw new Error('"blockLen" must be 1..199');
    this.state = new Uint8Array(200);
    this.state32 = u322(this.state);
  }
  clone() {
    return this._cloneInto();
  }
  keccak() {
    swap32IfBE2(this.state32);
    keccakP2(this.state32, this.rounds);
    swap32IfBE2(this.state32);
    this.posOut = 0;
    this.pos = 0;
  }
  update(data) {
    aexists3(this);
    abytes4(data);
    const { blockLen, state, state32 } = this;
    const len = data.length;
    const canUseU32 = blockLen % 4 === 0 && data.byteOffset % 4 === 0;
    const blockLen32 = blockLen / 4;
    const data32 = canUseU32 && len >= blockLen ? u322(data) : void 0;
    for (let pos = 0; pos < len; ) {
      if (data32 !== void 0 && this.pos === 0 && pos % 4 === 0 && len - pos >= blockLen) {
        for (let i = 0, o = pos / 4; i < blockLen32; i++)
          state32[i] ^= data32[o + i];
        pos += blockLen;
        this.pos = blockLen;
        this.keccak();
        continue;
      }
      const take = Math.min(blockLen - this.pos, len - pos);
      for (let i = 0; i < take; i++)
        state[this.pos++] ^= data[pos++];
      if (this.pos === blockLen)
        this.keccak();
    }
    return this;
  }
  finish() {
    if (this.finished)
      return;
    this.finished = true;
    const { state, suffix, pos, blockLen } = this;
    state[pos] ^= suffix;
    if ((suffix & 128) !== 0 && pos === blockLen - 1)
      this.keccak();
    state[blockLen - 1] ^= 128;
    this.keccak();
  }
  writeInto(out) {
    aexists3(this, false);
    abytes4(out);
    this.finish();
    const bufferOut = this.state;
    const { blockLen } = this;
    for (let pos = 0, len = out.length; pos < len; ) {
      if (this.posOut >= blockLen)
        this.keccak();
      const take = Math.min(blockLen - this.posOut, len - pos);
      out.set(bufferOut.subarray(this.posOut, this.posOut + take), pos);
      this.posOut += take;
      pos += take;
    }
    return out;
  }
  xofInto(out) {
    if (!this.enableXOF)
      throw new Error("XOF is not enabled");
    return this.writeInto(out);
  }
  xof(bytes) {
    anumber3(bytes);
    return this.xofInto(new Uint8Array(bytes));
  }
  digestInto(out) {
    aoutput3(out, this);
    if (this.finished)
      throw new Error("digest() was already called");
    this.writeInto(out.length === this.outputLen ? out : out.subarray(0, this.outputLen));
    this.destroy();
  }
  digest() {
    const out = new Uint8Array(this.outputLen);
    this.digestInto(out);
    return out;
  }
  destroy() {
    this.destroyed = true;
    clean3(this.state);
  }
  _cloneInto(to) {
    const { blockLen, suffix, outputLen, rounds, enableXOF } = this;
    to ||= new _Keccak(blockLen, suffix, outputLen, enableXOF, rounds);
    to.blockLen = blockLen;
    to.state32.set(this.state32);
    to.pos = this.pos;
    to.posOut = this.posOut;
    to.finished = this.finished;
    to.rounds = rounds;
    to.suffix = suffix;
    to.outputLen = outputLen;
    to.enableXOF = enableXOF;
    to.canXOF = this.canXOF;
    to.destroyed = this.destroyed;
    return to;
  }
};
var genKeccak = (suffix, blockLen, outputLen, info = {}) => createHasher3(() => new Keccak2(blockLen, suffix, outputLen), info);
var keccak_2562 = /* @__PURE__ */ genKeccak(1, 136, 32);

// node_modules/@nktkas/hyperliquid/esm/_deps/jsr.io/@std/bytes/1.0.6/concat.js
function concat2(buffers) {
  let length2 = 0;
  for (const buffer of buffers) {
    length2 += buffer.length;
  }
  const output = new Uint8Array(length2);
  let index = 0;
  for (const buffer of buffers) {
    output.set(buffer, index);
    index += buffer.length;
  }
  return output;
}

// node_modules/@nktkas/hyperliquid/esm/_deps/jsr.io/@std/msgpack/1.0.3/encode.js
var FOUR_BITS = 16;
var FIVE_BITS = 32;
var SEVEN_BITS = 128;
var EIGHT_BITS = 256;
var FIFTEEN_BITS = 32768;
var SIXTEEN_BITS = 65536;
var THIRTY_ONE_BITS = 2147483648;
var THIRTY_TWO_BITS = 4294967296;
var SIXTY_THREE_BITS = 9223372036854775808n;
var SIXTY_FOUR_BITS = 18446744073709551616n;
var encoder2 = new TextEncoder();
function encode2(object2) {
  const byteParts = [];
  encodeSlice(object2, byteParts);
  return concat2(byteParts);
}
function encodeFloat64(num4) {
  const dataView = new DataView(new ArrayBuffer(9));
  dataView.setFloat64(1, num4);
  dataView.setUint8(0, 203);
  return new Uint8Array(dataView.buffer);
}
function encodeNumber(num4) {
  if (!Number.isInteger(num4)) {
    return encodeFloat64(num4);
  }
  if (num4 < 0) {
    if (num4 >= -FIVE_BITS) {
      return new Uint8Array([
        num4
      ]);
    }
    if (num4 >= -SEVEN_BITS) {
      return new Uint8Array([
        208,
        num4
      ]);
    }
    if (num4 >= -FIFTEEN_BITS) {
      const dataView = new DataView(new ArrayBuffer(3));
      dataView.setInt16(1, num4);
      dataView.setUint8(0, 209);
      return new Uint8Array(dataView.buffer);
    }
    if (num4 >= -THIRTY_ONE_BITS) {
      const dataView = new DataView(new ArrayBuffer(5));
      dataView.setInt32(1, num4);
      dataView.setUint8(0, 210);
      return new Uint8Array(dataView.buffer);
    }
    return encodeFloat64(num4);
  }
  if (num4 <= 127) {
    return new Uint8Array([
      num4
    ]);
  }
  if (num4 < EIGHT_BITS) {
    return new Uint8Array([
      204,
      num4
    ]);
  }
  if (num4 < SIXTEEN_BITS) {
    const dataView = new DataView(new ArrayBuffer(3));
    dataView.setUint16(1, num4);
    dataView.setUint8(0, 205);
    return new Uint8Array(dataView.buffer);
  }
  if (num4 < THIRTY_TWO_BITS) {
    const dataView = new DataView(new ArrayBuffer(5));
    dataView.setUint32(1, num4);
    dataView.setUint8(0, 206);
    return new Uint8Array(dataView.buffer);
  }
  return encodeFloat64(num4);
}
function encodeSlice(object2, byteParts) {
  if (object2 === null) {
    byteParts.push(new Uint8Array([
      192
    ]));
    return;
  }
  if (object2 === false) {
    byteParts.push(new Uint8Array([
      194
    ]));
    return;
  }
  if (object2 === true) {
    byteParts.push(new Uint8Array([
      195
    ]));
    return;
  }
  if (typeof object2 === "number") {
    byteParts.push(encodeNumber(object2));
    return;
  }
  if (typeof object2 === "bigint") {
    if (object2 < 0) {
      if (object2 < -SIXTY_THREE_BITS) {
        throw new Error("Cannot safely encode bigint larger than 64 bits");
      }
      const dataView2 = new DataView(new ArrayBuffer(9));
      dataView2.setBigInt64(1, object2);
      dataView2.setUint8(0, 211);
      byteParts.push(new Uint8Array(dataView2.buffer));
      return;
    }
    if (object2 >= SIXTY_FOUR_BITS) {
      throw new Error("Cannot safely encode bigint larger than 64 bits");
    }
    const dataView = new DataView(new ArrayBuffer(9));
    dataView.setBigUint64(1, object2);
    dataView.setUint8(0, 207);
    byteParts.push(new Uint8Array(dataView.buffer));
    return;
  }
  if (typeof object2 === "string") {
    const encoded = encoder2.encode(object2);
    const len = encoded.length;
    if (len < FIVE_BITS) {
      byteParts.push(new Uint8Array([
        160 | len
      ]));
    } else if (len < EIGHT_BITS) {
      byteParts.push(new Uint8Array([
        217,
        len
      ]));
    } else if (len < SIXTEEN_BITS) {
      const dataView = new DataView(new ArrayBuffer(3));
      dataView.setUint16(1, len);
      dataView.setUint8(0, 218);
      byteParts.push(new Uint8Array(dataView.buffer));
    } else if (len < THIRTY_TWO_BITS) {
      const dataView = new DataView(new ArrayBuffer(5));
      dataView.setUint32(1, len);
      dataView.setUint8(0, 219);
      byteParts.push(new Uint8Array(dataView.buffer));
    } else {
      throw new Error("Cannot safely encode string with size larger than 32 bits");
    }
    byteParts.push(encoded);
    return;
  }
  if (object2 instanceof Uint8Array) {
    if (object2.length < EIGHT_BITS) {
      byteParts.push(new Uint8Array([
        196,
        object2.length
      ]));
    } else if (object2.length < SIXTEEN_BITS) {
      const dataView = new DataView(new ArrayBuffer(3));
      dataView.setUint16(1, object2.length);
      dataView.setUint8(0, 197);
      byteParts.push(new Uint8Array(dataView.buffer));
    } else if (object2.length < THIRTY_TWO_BITS) {
      const dataView = new DataView(new ArrayBuffer(5));
      dataView.setUint32(1, object2.length);
      dataView.setUint8(0, 198);
      byteParts.push(new Uint8Array(dataView.buffer));
    } else {
      throw new Error("Cannot safely encode Uint8Array with size larger than 32 bits");
    }
    byteParts.push(object2);
    return;
  }
  if (Array.isArray(object2)) {
    if (object2.length < FOUR_BITS) {
      byteParts.push(new Uint8Array([
        144 | object2.length
      ]));
    } else if (object2.length < SIXTEEN_BITS) {
      const dataView = new DataView(new ArrayBuffer(3));
      dataView.setUint16(1, object2.length);
      dataView.setUint8(0, 220);
      byteParts.push(new Uint8Array(dataView.buffer));
    } else if (object2.length < THIRTY_TWO_BITS) {
      const dataView = new DataView(new ArrayBuffer(5));
      dataView.setUint32(1, object2.length);
      dataView.setUint8(0, 221);
      byteParts.push(new Uint8Array(dataView.buffer));
    } else {
      throw new Error("Cannot safely encode array with size larger than 32 bits");
    }
    for (const obj of object2) {
      encodeSlice(obj, byteParts);
    }
    return;
  }
  const prototype = Object.getPrototypeOf(object2);
  if (prototype === null || prototype === Object.prototype) {
    const numKeys = Object.keys(object2).length;
    if (numKeys < FOUR_BITS) {
      byteParts.push(new Uint8Array([
        128 | numKeys
      ]));
    } else if (numKeys < SIXTEEN_BITS) {
      const dataView = new DataView(new ArrayBuffer(3));
      dataView.setUint16(1, numKeys);
      dataView.setUint8(0, 222);
      byteParts.push(new Uint8Array(dataView.buffer));
    } else if (numKeys < THIRTY_TWO_BITS) {
      const dataView = new DataView(new ArrayBuffer(5));
      dataView.setUint32(1, numKeys);
      dataView.setUint8(0, 223);
      byteParts.push(new Uint8Array(dataView.buffer));
    } else {
      throw new Error("Cannot safely encode map with size larger than 32 bits");
    }
    for (const [key, value] of Object.entries(object2)) {
      encodeSlice(key, byteParts);
      encodeSlice(value, byteParts);
    }
    return;
  }
  throw new Error("Cannot safely encode value into messagepack");
}

// node_modules/@nktkas/hyperliquid/esm/signing/_l1.js
function createL1ActionHash(args) {
  const { action, nonce, vaultAddress, expiresAfter } = args;
  const actionBytes = encode2(adjust(action));
  const nonceBytes = toUint64Bytes(nonce);
  const vaultMarker = vaultAddress ? new Uint8Array([
    1
  ]) : new Uint8Array([
    0
  ]);
  const vaultBytes = vaultAddress ? hexToBytes3(vaultAddress.slice(2)) : new Uint8Array();
  const expiresMarker = expiresAfter !== void 0 ? new Uint8Array([
    0
  ]) : new Uint8Array();
  const expiresBytes = expiresAfter !== void 0 ? toUint64Bytes(expiresAfter) : new Uint8Array();
  const bytes = concatBytes4(actionBytes, nonceBytes, vaultMarker, vaultBytes, expiresMarker, expiresBytes);
  return `0x${bytesToHex3(keccak_2562(bytes))}`;
}
function adjust(value) {
  if (Array.isArray(value)) return value.map(adjust);
  if (typeof value === "object" && value !== null) {
    const result = {};
    for (const key in value) {
      const entry = value[key];
      if (entry !== void 0) result[key] = adjust(entry);
    }
    return result;
  }
  if (typeof value === "number" && Number.isInteger(value) && (value >= 4294967296 || value < -2147483648)) {
    return BigInt(value);
  }
  return value;
}
function toUint64Bytes(n) {
  const bytes = new Uint8Array(8);
  new DataView(bytes.buffer).setBigUint64(0, BigInt(n));
  return bytes;
}
async function signL1Action(args) {
  const { wallet, action, nonce, isTestnet = false, vaultAddress, expiresAfter } = args;
  const actionHash = createL1ActionHash({
    action,
    nonce,
    vaultAddress,
    expiresAfter
  });
  return await signTypedData2({
    wallet,
    domain: {
      name: "Exchange",
      version: "1",
      chainId: 1337,
      verifyingContract: "0x0000000000000000000000000000000000000000"
    },
    types: {
      Agent: [
        {
          name: "source",
          type: "string"
        },
        {
          name: "connectionId",
          type: "bytes32"
        }
      ]
    },
    primaryType: "Agent",
    message: {
      source: isTestnet ? "b" : "a",
      connectionId: actionHash
    }
  });
}

// node_modules/@nktkas/hyperliquid/esm/api/_schemas.js
var UnsignedDecimal = /* @__PURE__ */ (() => {
  return pipe(union([
    string(),
    number()
  ]), toString(), string(), transform((value) => normalizeDecimalString(value)), regex(/^[0-9]+(\.[0-9]+)?$/));
})();
var UnsignedInteger = /* @__PURE__ */ (() => {
  return pipe(union([
    string(),
    number()
  ]), toNumber(), number(), safeInteger(), minValue(0));
})();
function normalizeDecimalString(value) {
  const match = value.match(/^(-?)([0-9]*)(?:\.([0-9]*))?$/);
  if (!match) return value;
  const [, sign2, intRaw, fracRaw = ""] = match;
  if (intRaw === "" && fracRaw === "") return value;
  const int = intRaw.replace(/^0+/, "") || "0";
  let fracEnd = fracRaw.length;
  while (fracEnd > 0 && fracRaw[fracEnd - 1] === "0") fracEnd--;
  const frac = fracRaw.slice(0, fracEnd);
  const body = frac === "" ? int : `${int}.${frac}`;
  return sign2 === "-" && body !== "0" ? `-${body}` : body;
}
var Hex = /* @__PURE__ */ (() => {
  return pipe(string(), regex(/^0[xX][0-9a-fA-F]+$/), transform((value) => value.toLowerCase()));
})();
var Address = /* @__PURE__ */ (() => {
  return pipe(Hex, length(42));
})();
var Cloid = /* @__PURE__ */ (() => {
  return pipe(Hex, length(34));
})();

// node_modules/@nktkas/hyperliquid/esm/api/exchange/_methods/cancel.js
var CancelRequest = /* @__PURE__ */ (() => {
  return object({
    /** Action to perform. */
    action: object({
      /** Type of action. */
      type: literal("cancel"),
      /** Orders to cancel by asset and order ID. */
      cancels: array(object({
        /** Asset ID. */
        a: UnsignedInteger,
        /** Order ID. */
        o: UnsignedInteger
      })),
      /** Prioritize this cancel in the mempool (fast cancel). */
      f: optional(literal(true))
    }),
    /** Nonce (timestamp in ms) used to prevent replay attacks. */
    nonce: UnsignedInteger,
    /** ECDSA signature components. */
    signature: object({
      /** First 32-byte component. */
      r: pipe(Hex, length(66)),
      /** Second 32-byte component. */
      s: pipe(Hex, length(66)),
      /** Recovery identifier. */
      v: picklist([
        27,
        28
      ])
    }),
    /** Vault address (for vault trading). */
    vaultAddress: optional(Address),
    /** Expiration time of the action. */
    expiresAfter: optional(UnsignedInteger)
  });
})();

// node_modules/@nktkas/hyperliquid/esm/api/exchange/_methods/order.js
var OrderRequest = /* @__PURE__ */ (() => {
  return object({
    /** Action to perform. */
    action: object({
      /** Type of action. */
      type: literal("order"),
      /** Array of order parameters. */
      orders: array(object({
        /** Asset ID. */
        a: UnsignedInteger,
        /** Position side (`true` for long, `false` for short). */
        b: boolean(),
        /** Price. */
        p: pipe(UnsignedDecimal, check((input) => Number(input) > 0, "Value must be greater than zero")),
        /** Size (in base currency units). */
        s: UnsignedDecimal,
        /** Whether the order is reduce-only. */
        r: boolean(),
        /** Order type (`limit` for limit orders, `trigger` for stop-loss/take-profit orders). */
        t: union([
          object({
            /** Limit order parameters. */
            limit: object({
              /**
                 * Time-in-force.
                 * - `"Gtc"`: Remains active until filled or canceled.
                 * - `"Ioc"`: Fills immediately or cancels any unfilled portion.
                 * - `"Alo"`: Adds liquidity only.
                 * - `"FrontendMarket"`: Similar to Ioc, but add a note that this is market order.
                 */
              tif: picklist([
                "Gtc",
                "Ioc",
                "Alo",
                "FrontendMarket"
              ])
            })
          }),
          object({
            /** Trigger order parameters. */
            trigger: object({
              /** Whether the order is a market order. */
              isMarket: boolean(),
              /** Trigger price. */
              triggerPx: pipe(UnsignedDecimal, check((input) => Number(input) > 0, "Value must be greater than zero")),
              /** Indicates whether it is take profit or stop loss. */
              tpsl: picklist([
                "tp",
                "sl"
              ])
            })
          })
        ]),
        /** Client Order ID. */
        c: optional(Cloid)
      })),
      /**
       * Order grouping strategy:
       * - `"na"`: Standard order without grouping.
       * - `"normalTpsl"`: TP/SL order with fixed size that doesn't adjust with position changes.
       * - `"positionTpsl"`: TP/SL order that adjusts proportionally with the position size.
       * - `{ p: number }`: Order priority rate as a fraction `p / 1e8`.
       *   Only valid when every order is on a non-outcome asset and either every order is IOC
       *   or every order is a non-reduce-only ALO.
       */
      grouping: optional(union([
        picklist([
          "na",
          "normalTpsl",
          "positionTpsl"
        ]),
        object({
          /** Priority rate as a fraction `p / 1e8`. */
          p: pipe(UnsignedInteger, maxValue(1e8))
        })
      ]), "na"),
      /** Builder fee. */
      builder: optional(object({
        /** Builder address. */
        b: Address,
        /** Builder fee in 0.1bps (1 = 0.0001%). Max 100 for perps (0.1%), 1000 for spot (1%). */
        f: pipe(UnsignedInteger, maxValue(1e3))
      }))
    }),
    /** Nonce (timestamp in ms) used to prevent replay attacks. */
    nonce: UnsignedInteger,
    /** ECDSA signature components. */
    signature: object({
      /** First 32-byte component. */
      r: pipe(Hex, length(66)),
      /** Second 32-byte component. */
      s: pipe(Hex, length(66)),
      /** Recovery identifier. */
      v: picklist([
        27,
        28
      ])
    }),
    /** Vault address (for vault trading). */
    vaultAddress: optional(Address),
    /** Expiration time of the action. */
    expiresAfter: optional(UnsignedInteger)
  });
})();

// node_modules/@nktkas/hyperliquid/esm/api/exchange/_methods/setReferrer.js
var SetReferrerRequest = /* @__PURE__ */ (() => {
  return object({
    /** Action to perform. */
    action: object({
      /** Type of action. */
      type: literal("setReferrer"),
      /** Referral code. */
      code: pipe(string(), minLength(1), maxLength(20))
    }),
    /** Nonce (timestamp in ms) used to prevent replay attacks. */
    nonce: UnsignedInteger,
    /** ECDSA signature components. */
    signature: object({
      /** First 32-byte component. */
      r: pipe(Hex, length(66)),
      /** Second 32-byte component. */
      s: pipe(Hex, length(66)),
      /** Recovery identifier. */
      v: picklist([
        27,
        28
      ])
    }),
    /** Expiration time of the action. */
    expiresAfter: optional(UnsignedInteger)
  });
})();

// node_modules/@nktkas/hyperliquid/esm/api/exchange/_methods/twapCancel.js
var TwapCancelRequest = /* @__PURE__ */ (() => {
  return object({
    /** Action to perform. */
    action: object({
      /** Type of action. */
      type: literal("twapCancel"),
      /** Asset ID. */
      a: UnsignedInteger,
      /** Twap ID. */
      t: UnsignedInteger
    }),
    /** Nonce (timestamp in ms) used to prevent replay attacks. */
    nonce: UnsignedInteger,
    /** ECDSA signature components. */
    signature: object({
      /** First 32-byte component. */
      r: pipe(Hex, length(66)),
      /** Second 32-byte component. */
      s: pipe(Hex, length(66)),
      /** Recovery identifier. */
      v: picklist([
        27,
        28
      ])
    }),
    /** Vault address (for vault trading). */
    vaultAddress: optional(Address),
    /** Expiration time of the action. */
    expiresAfter: optional(UnsignedInteger)
  });
})();

// node_modules/@nktkas/hyperliquid/esm/api/exchange/_methods/twapOrder.js
var TwapOrderRequest = /* @__PURE__ */ (() => {
  return object({
    /** Action to perform. */
    action: object({
      /** Type of action. */
      type: literal("twapOrder"),
      /** Twap parameters. */
      twap: object({
        /** Asset ID. */
        a: UnsignedInteger,
        /** Position side (`true` for long, `false` for short). */
        b: boolean(),
        /** Size (in base currency units). */
        s: UnsignedDecimal,
        /** Whether the order is reduce-only. */
        r: boolean(),
        /** TWAP duration in minutes. */
        m: pipe(UnsignedInteger, minValue(5), maxValue(1440)),
        /** Enable random order timing. */
        t: boolean()
      }),
      /** Trigger and stop prices. */
      details: optional(object({
        /** Condition that activates the order. */
        t: nullable(object({
          /** Trigger price. */
          p: UnsignedDecimal,
          /** Activate when the mark price is above (`true`) or below (`false`) the trigger price. */
          a: boolean()
        })),
        /** Price at which the order is terminated. */
        s: nullable(UnsignedDecimal)
      }))
    }),
    /** Nonce (timestamp in ms) used to prevent replay attacks. */
    nonce: UnsignedInteger,
    /** ECDSA signature components. */
    signature: object({
      /** First 32-byte component. */
      r: pipe(Hex, length(66)),
      /** Second 32-byte component. */
      s: pipe(Hex, length(66)),
      /** Recovery identifier. */
      v: picklist([
        27,
        28
      ])
    }),
    /** Vault address (for vault trading). */
    vaultAddress: optional(Address),
    /** Expiration time of the action. */
    expiresAfter: optional(UnsignedInteger)
  });
})();

// node_modules/@nktkas/hyperliquid/esm/api/exchange/_methods/updateLeverage.js
var UpdateLeverageRequest = /* @__PURE__ */ (() => {
  return object({
    /** Action to perform. */
    action: object({
      /** Type of action. */
      type: literal("updateLeverage"),
      /** Asset ID. */
      asset: UnsignedInteger,
      /** `true` for cross leverage, `false` for isolated leverage. */
      isCross: boolean(),
      /** New leverage value. */
      leverage: pipe(UnsignedInteger, minValue(1))
    }),
    /** Nonce (timestamp in ms) used to prevent replay attacks. */
    nonce: UnsignedInteger,
    /** ECDSA signature components. */
    signature: object({
      /** First 32-byte component. */
      r: pipe(Hex, length(66)),
      /** Second 32-byte component. */
      s: pipe(Hex, length(66)),
      /** Recovery identifier. */
      v: picklist([
        27,
        28
      ])
    }),
    /** Vault address (for vault trading). */
    vaultAddress: optional(Address),
    /** Expiration time of the action. */
    expiresAfter: optional(UnsignedInteger)
  });
})();

// src/lib/exchange.ts
init_hl();

// src/lib/config.ts
var env = import.meta.env ?? {};
var text = (key) => String(env[key] ?? "").trim();
var CONFIG = {
  /** Who runs Cabbge, as it should appear on the terms (a person's or company's name). */
  operator: text("VITE_OPERATOR"),
  /** Where people can write to. */
  contactEmail: text("VITE_CONTACT_EMAIL"),
  /** Cabbge's fee address on the main network: an account holding at least 100 USDC on Hyperliquid. */
  builderMainnet: text("VITE_BUILDER_MAINNET"),
  /** The same on the test network, for the round trip. Can also be set in the browser on the launch check. */
  builderTestnet: text("VITE_BUILDER_TESTNET"),
  /** Cabbge's Hyperliquid referral code on the main network (made at app.hyperliquid.xyz/referrals once the account has traded $10,000). */
  referralMainnet: text("VITE_REFERRAL_MAINNET"),
  /** The same on the test network. */
  referralTestnet: text("VITE_REFERRAL_TESTNET"),
  /** From cloud.reown.com: lets phone wallets connect by QR code. */
  walletConnectProjectId: text("VITE_WALLETCONNECT_PROJECT_ID")
};
var isAddressText = (value) => /^0x[0-9a-fA-F]{40}$/.test(value);

// src/lib/exchange.ts
init_sizing();

// src/lib/store.ts
var kind = (value) => value === null ? "null" : Array.isArray(value) ? "array" : typeof value;
function load(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    const value = JSON.parse(raw);
    if (value == null) return fallback;
    return fallback == null || kind(value) === kind(fallback) ? value : fallback;
  } catch {
    return fallback;
  }
}

// src/lib/exchange.ts
init_hl();
init_actions();
var builderFrom = (address) => isAddressText(address) ? { address: address.toLowerCase(), feeTenthsOfBp: CABBGE_FEE.tenthsOfBp, maxFeeRate: CABBGE_FEE.text } : null;
var BUILDERS = {
  // From the build settings (VITE_BUILDER_MAINNET, VITE_BUILDER_TESTNET; see LAUNCH.md).
  mainnet: builderFrom(CONFIG.builderMainnet),
  testnet: builderFrom(CONFIG.builderTestnet),
  // Practice charges the same fee, so its numbers match real trading. The address is a placeholder: nothing is paid.
  practice: { address: "0x00000000000000000000000000000000000ca88e", feeTenthsOfBp: CABBGE_FEE.tenthsOfBp, maxFeeRate: CABBGE_FEE.text }
};
var TESTNET_BUILDER_KEY = "cabbge.testnetBuilder";
function builderFor(network) {
  if (BUILDERS[network]) return BUILDERS[network];
  if (network !== "testnet") return null;
  return builderFrom(load(TESTNET_BUILDER_KEY, ""));
}
async function fetchApprovedFee(post, user, builder) {
  return Number(await post({ type: "maxBuilderFee", user, builder }) ?? 0);
}
var lastNonce = 0;
function nextNonce(now = Date.now()) {
  lastNonce = Math.max(now, lastNonce + 1);
  return lastNonce;
}
function guard(network) {
  if (!SENDING_ALLOWED.includes(network)) {
    throw new Error("Sending orders is switched off on the main network in this build. Switch to the test network to try it.");
  }
}
async function signTrading(network, key, action, nonce = nextNonce()) {
  guard(network);
  const schemas = { order: OrderRequest, cancel: CancelRequest, updateLeverage: UpdateLeverageRequest, twapOrder: TwapOrderRequest, twapCancel: TwapCancelRequest, setReferrer: SetReferrerRequest };
  const schema = schemas[action.type];
  if (!schema) throw new Error(`Cabbge does not sign "${String(action.type)}" actions.`);
  const canonical = canonicalize(schema.entries.action, action);
  const signature = await signL1Action({ wallet: key, action: canonical, nonce, isTestnet: network === "testnet" });
  return { action: canonical, nonce, signature };
}
var fetchPoster = async (url, body) => {
  const response = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  let json = null;
  try {
    json = await response.json();
  } catch {
    json = null;
  }
  return { status: response.status, json };
};
var practiceSender = null;
async function send(network, request, post = fetchPoster) {
  guard(network);
  if (network === "practice") {
    if (!practiceSender) throw new Error("Practice is still starting. Try again in a moment.");
    return await practiceSender(request.action);
  }
  const { status, json } = await post(`${NETWORKS[network].api}/exchange`, request);
  if (status === 429) throw new Error("Hyperliquid is limiting requests from this connection. Wait a minute and try again.");
  if (status >= 400 && !json) throw new Error(`Hyperliquid answered with status ${status}.`);
  return json;
}
var KNOWN = [
  [/does not exist/i, "Hyperliquid does not know this account or its trading key. Deposit to the account first, then approve the trading key again."],
  [/insufficient margin/i, "Not enough free margin in the account for this order. Lower the risk, or close something first."],
  [/minimum value of \$10/i, "Hyperliquid's smallest order is $10. Raise the risk or move the stop closer."],
  [/80% away from the reference price/i, "The price is too far from the market for Hyperliquid to accept."],
  [/could not immediately match/i, "The order could not be filled at a price within 1% of the market, so nothing was bought or sold. The book may have moved; try again."],
  [/reduce only order would increase position/i, "The close would have opened a new position instead, so Hyperliquid refused it. The position may already be closed."],
  [/builder fee has not been approved|builder.*not approved/i, "Cabbge's fee has not been approved on this account yet."],
  [/invalid size/i, "Hyperliquid refused the size. This is a Cabbge bug; please report it."],
  [/invalid price|tick size/i, "Hyperliquid refused the price. This is a Cabbge bug; please report it."],
  [/must deposit before/i, "This account needs a deposit on Hyperliquid before it can approve a trading key."]
];
function plainError(raw) {
  for (const [pattern, text2] of KNOWN) if (pattern.test(raw)) return `${text2} (Hyperliquid said: "${raw.trim()}")`;
  return `Hyperliquid refused it: "${raw.trim()}"`;
}
function readablePrice(raw) {
  const n = Number(raw);
  if (!Number.isFinite(n)) return String(raw);
  return n.toLocaleString("en-US", { maximumSignificantDigits: Math.max(6, Math.floor(Math.log10(Math.abs(n) || 1)) + 1) });
}
function readOrderResponse(response, parts) {
  if (!response) return { ok: false, lines: ["Hyperliquid sent back an empty answer. Check your open orders before trying again."], orderIds: [] };
  if (response.status === "err") return { ok: false, lines: [plainError(String(response.response))], orderIds: [] };
  const statuses = response.response.data?.statuses ?? [];
  const lines = [];
  const orderIds = [];
  let ok = true;
  statuses.forEach((status, i) => {
    const part = parts[i] ?? `Order ${i + 1}`;
    if (status && typeof status === "object" && "filled" in status) {
      orderIds.push(status.filled.oid);
      lines.push(`${part}: filled, ${status.filled.totalSz} at an average of ${readablePrice(status.filled.avgPx)}.`);
    } else if (status && typeof status === "object" && "resting" in status) {
      orderIds.push(status.resting.oid);
      lines.push(`${part}: placed and waiting in the book.`);
    } else if (status && typeof status === "object" && "error" in status) {
      ok = false;
      lines.push(`${part}: ${plainError(String(status.error))}`);
    } else if (status === "success") {
      lines.push(`${part}: done.`);
    } else if (status === "waitingForFill") {
      lines.push(`${part}: set, and switches on once the entry fills.`);
    } else if (status === "waitingForTrigger") {
      lines.push(`${part}: set, waiting for its price.`);
    } else {
      lines.push(`${part}: ${JSON.stringify(status)}`);
    }
  });
  if (!statuses.length) lines.push("Hyperliquid accepted the request.");
  return { ok, lines, orderIds };
}
function readSimpleResponse(response) {
  if (!response) return { ok: false, lines: ["Hyperliquid sent back an empty answer."], orderIds: [] };
  if (response.status === "err") return { ok: false, lines: [plainError(String(response.response))], orderIds: [] };
  return { ok: true, lines: [], orderIds: [] };
}

// src/runner/guardRun.ts
init_format();

// src/lib/guard.ts
init_format();
init_report();
init_rules();
init_time();
var NEW_MEMORY = { lockSeenAt: null, undone: [], limitSeen: {} };
var LEVERAGE_SLACK = 0.03;
var EPS2 = 1e-9;
function openings(fills) {
  const out = /* @__PURE__ */ new Map();
  for (const f of perpFills(fills).slice().sort((a, b) => a.time - b.time)) {
    const sz = Number(f.sz);
    const px = Number(f.px);
    const before = Number(f.startPosition);
    const after = before + (f.side === "B" ? sz : -sz);
    const key = `${f.coin}|${f.oid ?? `t${f.time}`}`;
    if (Math.abs(after) < EPS2) {
      out.delete(f.coin);
      continue;
    }
    const flipped = Math.abs(before) > EPS2 && Math.sign(after) !== Math.sign(before);
    if (Math.abs(before) < EPS2 || flipped) {
      out.set(f.coin, { time: f.time, adds: [], avg: px, orders: /* @__PURE__ */ new Set([key]) });
      continue;
    }
    const o = out.get(f.coin);
    if (!o) continue;
    if (Math.abs(after) > Math.abs(before) + EPS2) {
      const added = Math.abs(after) - Math.abs(before);
      if (!o.orders.has(key)) {
        const losing = after > 0 ? px < o.avg * (1 - 1e-9) : px > o.avg * (1 + 1e-9);
        o.adds.push({ key, time: f.time, size: added, losing });
      } else {
        const same2 = o.adds.find((a) => a.key === key);
        if (same2) same2.size += added;
      }
      o.orders.add(key);
      o.avg = (o.avg * Math.abs(before) + px * added) / Math.abs(after);
    }
  }
  return out;
}
function stopForCap(p, cap, rate2) {
  const size2 = Math.abs(p.size);
  return p.size > 0 ? (size2 * p.entryPx - cap) / (size2 * (1 - rate2)) : (cap + size2 * p.entryPx) / (size2 * (1 + rate2));
}
var stopsOf = (orders) => orders.filter((o) => o.kind === "stop" && o.reduceOnly).map((o) => ({ coin: o.coin, size: o.wholePosition ? Infinity : o.size, triggerPx: o.triggerPx ?? 0, side: o.side }));
function coveredAt(p, orders, level) {
  const long = p.size > 0;
  let covered = 0;
  for (const o of orders) {
    if (o.coin !== p.coin || o.kind !== "stop" || !o.reduceOnly || o.triggerPx == null || o.side !== (long ? "A" : "B")) continue;
    if (level != null && (long ? o.triggerPx < level * (1 - 1e-6) : o.triggerPx > level * (1 + 1e-6))) continue;
    covered += o.wholePosition ? Infinity : o.size;
  }
  return covered >= Math.abs(p.size) * (1 - 1e-9);
}
function guard2(input) {
  const { now, rules, account, orders, markets } = input;
  const fills = perpFills(input.fills).filter((f) => f.time <= now);
  const ctx = contextFrom(fills, account, now, { stops: stopsOf(orders), rate: input.rate });
  const opened = openings(fills);
  const breaches = [];
  const cancels = /* @__PURE__ */ new Map();
  const closes = /* @__PURE__ */ new Map();
  const stops = /* @__PURE__ */ new Map();
  const known = (coin) => markets.some((m) => m.name === coin);
  const memory = { lockSeenAt: input.memory.lockSeenAt, undone: input.memory.undone.slice(-500), limitSeen: { ...input.memory.limitSeen ?? {} } };
  let shut = null;
  const shutUntil = (until, rule, why) => {
    if (!shut || until > shut.until) shut = { until, rule, why };
  };
  const close = (p, size2, rule, why) => {
    if (!known(p.coin)) return;
    const most = Math.abs(p.size);
    const want = Math.min(most, size2);
    const had = closes.get(p.coin);
    if (!had || want > had.size) closes.set(p.coin, { kind: "close", coin: p.coin, size: want, rule, why });
  };
  const cancelEntries = (rule, why, only) => {
    for (const o of orders) {
      if (o.reduceOnly || !known(o.coin) || only && !only(o)) continue;
      if (!cancels.has(o.oid)) cancels.set(o.oid, { kind: "cancel", coin: o.coin, oid: o.oid, rule, why });
    }
  };
  const openedAfter = (p, t) => (opened.get(p.coin)?.time ?? -Infinity) > t;
  const limits = [
    { rule: "dailyLossLimit", limit: rules.dailyLossLimit, realized: ctx.realizedToday, from: startOfUtcDay(now), until: startOfUtcDay(now) + DAY, word: "today" },
    { rule: "weeklyLossLimit", limit: rules.weeklyLossLimit, realized: ctx.realizedWeek, from: startOfUtcWeek(now), until: startOfUtcWeek(now) + 7 * DAY, word: "this week" }
  ];
  let flatten = false;
  for (const l of limits) {
    const down = l.limit == null ? 0 : downBy(l.realized, ctx.unrealized);
    if (l.limit == null || down < l.limit - 1e-6) {
      delete memory.limitSeen[l.rule];
      continue;
    }
    const seen = memory.limitSeen[l.rule]?.period === l.from ? memory.limitSeen[l.rule] : { period: l.from, at: now };
    memory.limitSeen[l.rule] = seen;
    let sum = 0;
    let crossed = Infinity;
    for (const f of fills.filter((x) => x.time >= l.from).sort((a, b) => a.time - b.time)) {
      sum += Number(f.closedPnl) - Number(f.fee);
      if (-sum >= l.limit - 1e-6) {
        crossed = f.time;
        break;
      }
    }
    const reachedAt = Math.min(seen.at, crossed);
    const why = `Down ${usd(down)} ${l.word}: your limit is ${usd(l.limit)}.`;
    shutUntil(l.until, l.rule, why);
    const waiting = orders.some((o) => !o.reduceOnly && known(o.coin));
    if (input.closeAllAtLimit) {
      flatten = true;
      if (account.positions.length || waiting) breaches.push({ rule: l.rule, message: `${why} Every position is closed and every waiting entry cancelled until ${utcTime(l.until)}.` });
      for (const p of account.positions) close(p, Math.abs(p.size), l.rule, why);
    } else {
      const fresh = account.positions.filter((p) => openedAfter(p, reachedAt));
      if (fresh.length || waiting) breaches.push({ rule: l.rule, message: `${why} No new trades until ${utcTime(l.until)}. ${fresh.length ? `${fresh.map((p) => p.coin).join(", ")} was opened after the limit was reached and is closed. ` : ""}${waiting ? "Waiting entries are cancelled." : ""}`.trim() });
      for (const p of fresh) close(p, Math.abs(p.size), l.rule, why);
    }
    cancelEntries(l.rule, why);
  }
  if (rules.lockedUntil != null && rules.lockedUntil > now) {
    if (memory.lockSeenAt == null) memory.lockSeenAt = now;
    const why = `You locked yourself out until ${utcTime(rules.lockedUntil)}.`;
    shutUntil(rules.lockedUntil, "lockedUntil", why);
    const fresh = account.positions.filter((p) => openedAfter(p, memory.lockSeenAt));
    const waiting = orders.some((o) => !o.reduceOnly);
    if (fresh.length || waiting) breaches.push({ rule: "lockedUntil", message: `${why} ${fresh.length ? `${fresh.map((p) => p.coin).join(", ")} was opened during the lockout and is closed. ` : ""}${waiting ? "Waiting entries are cancelled." : ""}`.trim() });
    for (const p of fresh) close(p, Math.abs(p.size), "lockedUntil", why);
    cancelEntries("lockedUntil", why);
  } else {
    memory.lockSeenAt = null;
  }
  if (rules.pauseAfterLossMinutes != null && ctx.lastLossClosedAt != null) {
    const until = ctx.lastLossClosedAt + rules.pauseAfterLossMinutes * MINUTE;
    if (until > now) {
      const why = `A losing trade closed ${duration((now - ctx.lastLossClosedAt) / MINUTE)} ago: your pause is ${rules.pauseAfterLossMinutes} minutes.`;
      shutUntil(until, "pauseAfterLossMinutes", why);
      const fresh = account.positions.filter((p) => openedAfter(p, ctx.lastLossClosedAt));
      const waiting = orders.some((o) => !o.reduceOnly);
      if (fresh.length || waiting) breaches.push({ rule: "pauseAfterLossMinutes", message: `${why} ${fresh.length ? `${fresh.map((p) => p.coin).join(", ")} was opened inside it and is closed. ` : ""}${waiting ? "Waiting entries are cancelled." : ""}`.trim() });
      for (const p of fresh) close(p, Math.abs(p.size), "pauseAfterLossMinutes", why);
      cancelEntries("pauseAfterLossMinutes", why);
    }
  }
  if (rules.maxTradesPerDay != null) {
    const day2 = startOfUtcDay(now);
    const today = [...opened.entries()].filter(([, o]) => o.time >= day2);
    const closedToday = ctx.tradesOpenedToday - today.length;
    const over = today.sort((a, b) => a[1].time - b[1].time).slice(Math.max(0, rules.maxTradesPerDay - closedToday));
    const why = `${ctx.tradesOpenedToday} trades opened today: your limit is ${rules.maxTradesPerDay}.`;
    const past = over.map(([coin]) => account.positions.find((p) => p.coin === coin)).filter((p) => Boolean(p));
    if (ctx.tradesOpenedToday >= rules.maxTradesPerDay) {
      shutUntil(day2 + DAY, "maxTradesPerDay", why);
      const opensAnother = (o) => !account.positions.some((p) => p.coin === o.coin);
      if (past.length || orders.some((o) => !o.reduceOnly && opensAnother(o))) {
        breaches.push({ rule: "maxTradesPerDay", message: `${why} ${past.length ? `${past.map((p) => p.coin).join(", ")} went past it and is closed. ` : ""}Entries that would open another trade are cancelled.`.trim() });
      }
      for (const p of past) close(p, Math.abs(p.size), "maxTradesPerDay", why);
      cancelEntries("maxTradesPerDay", why, opensAnother);
    }
  }
  if (!flatten) {
    for (const p of account.positions) {
      if (!known(p.coin) || closes.get(p.coin)?.size === Math.abs(p.size)) continue;
      const cap = rules.maxLossPerTrade;
      if (cap != null && p.unrealizedPnl <= -cap) {
        const why = `${p.coin} is down ${usd(-p.unrealizedPnl)}: your cap on one trade is ${usd(cap)}.`;
        breaches.push({ rule: "maxLossPerTrade", message: `${why} It is closed.` });
        close(p, Math.abs(p.size), "maxLossPerTrade", why);
        continue;
      }
      if (cap != null) {
        const level = stopForCap(p, cap, input.rate(p.coin));
        const mark = Math.abs(p.value / p.size);
        if (level > 0 && mark > 0 && (p.size > 0 ? level >= mark : level <= mark)) {
          const why = `${p.coin} has reached your cap on one trade, ${usd(cap)}, once the fee to close it is counted.`;
          breaches.push({ rule: "maxLossPerTrade", message: `${why} It is closed.` });
          close(p, Math.abs(p.size), "maxLossPerTrade", why);
          continue;
        }
        if (level > 0 && !coveredAt(p, orders, level)) {
          const why = `${p.coin} has no stop that keeps its loss to ${usd(cap)}, your cap on one trade.`;
          breaches.push({ rule: "maxLossPerTrade", message: `${why} A stop is added at the price where it would lose that much.` });
          stops.set(p.coin, { kind: "stop", coin: p.coin, triggerPx: level, rule: "maxLossPerTrade", why });
        }
      } else if (rules.stopRequired && !coveredAt(p, orders, null)) {
        breaches.push({ rule: "stopRequired", message: `${p.coin} has no stop covering all of it. Your rule is a stop on every trade. Add one, or set a cap on one trade's loss and the guard will place it.` });
      }
    }
    if (rules.noAddingToLosers) {
      for (const p of account.positions) {
        const o = opened.get(p.coin);
        if (!o || !known(p.coin)) continue;
        const fresh = o.adds.filter((a) => a.losing && !memory.undone.includes(a.key));
        if (!fresh.length) continue;
        const size2 = fresh.reduce((a, b) => a + b.size, 0);
        const why = `${p.coin} was added to while it was losing. Your rule is never to add to a loser.`;
        breaches.push({ rule: "noAddingToLosers", message: `${why} The added size is taken back.` });
        close(p, (closes.get(p.coin)?.size ?? 0) + size2, "noAddingToLosers", why);
        memory.undone.push(...fresh.map((a) => a.key));
      }
    }
    if (rules.maxLeverage != null && account.accountValue > 0 && ctx.openNotional > 0) {
      const lev = ctx.openNotional / account.accountValue;
      if (lev > rules.maxLeverage * (1 + LEVERAGE_SLACK)) {
        const share2 = 1 - rules.maxLeverage * (1 - LEVERAGE_SLACK) / lev;
        const why = `The account is at ${lev.toFixed(1)}x: your limit is ${rules.maxLeverage}x.`;
        breaches.push({ rule: "maxLeverage", message: `${why} Every position is trimmed by ${(share2 * 100).toFixed(0)}%.` });
        for (const p of account.positions) close(p, Math.max(closes.get(p.coin)?.size ?? 0, Math.abs(p.size) * share2), "maxLeverage", why);
      }
    }
  }
  for (const [coin, c] of closes) {
    const p = account.positions.find((x) => x.coin === coin);
    if (p && c.size >= Math.abs(p.size) * (1 - 1e-9)) stops.delete(coin);
  }
  return { breaches, steps: [...cancels.values(), ...closes.values(), ...stops.values()], memory, shut };
}

// src/runner/guardRun.ts
init_hl();
init_rules();
init_sizing();
init_time();

// src/runner/live.ts
init_report();
init_bot();
init_hl();
var LiveExchange = class {
  fills = [];
  acct = { mode: "separate", accountValue: 0, marginUsed: 0, withdrawable: 0, positions: [], venues: {} };
  orders = [];
  mids = {};
  quotes = /* @__PURE__ */ new Map();
  rates = /* @__PURE__ */ new Map();
  queue = [];
  lastFill;
  /** What each action sent came back with: the runner logs it. */
  results = [];
  o;
  constructor(o, since, fills = []) {
    this.o = o;
    this.fills = fills.slice();
    this.lastFill = fills.length ? fills[fills.length - 1].time : since;
  }
  /** Reads the account as it is now. Fills only grow: new ones are added after the last seen. */
  async refresh(now) {
    const { post, user, coins } = this.o;
    const [account, orders, fresh, mids, ...books] = await Promise.all([
      fetchAccount(post, user),
      fetchOpenOrders(post, user),
      fetchFills(post, user, this.lastFill + 1, now, 2),
      post({ type: "allMids" }),
      ...coins.map((coin) => post({ type: "l2Book", coin }))
    ]);
    this.acct = account;
    this.orders = orders;
    const seen = new Set(this.fills.map((f) => `${f.time}|${f.coin}|${f.px}|${f.sz}`));
    for (const f of fresh.fills.sort((a, b) => a.time - b.time)) {
      const k = `${f.time}|${f.coin}|${f.px}|${f.sz}`;
      if (!seen.has(k)) {
        this.fills.push(f);
        seen.add(k);
      }
    }
    if (this.fills.length) this.lastFill = this.fills[this.fills.length - 1].time;
    this.mids = Object.fromEntries(Object.entries(mids ?? {}).map(([k, v]) => [k, Number(v)]));
    coins.forEach((coin, i) => {
      const book = toBook(books[i]);
      if (book.bids.length && book.asks.length) this.quotes.set(coin, { bid: book.bids[0].px, ask: book.asks[0].px });
    });
  }
  account() {
    return this.acct;
  }
  openOrders() {
    return this.orders;
  }
  stops() {
    return this.orders.filter((o) => o.kind === "stop").map((o) => ({ coin: o.coin, size: o.wholePosition ? Infinity : o.size, triggerPx: o.triggerPx ?? 0, side: o.side }));
  }
  price(coin) {
    return this.mids[coin] ?? null;
  }
  quote(coin) {
    return this.quotes.get(coin) ?? null;
  }
  funding(coin) {
    return this.rates.get(coin) ?? null;
  }
  setFunding(coin, rate2) {
    if (rate2 == null || !Number.isFinite(rate2)) this.rates.delete(coin);
    else this.rates.set(coin, rate2);
  }
  send(action) {
    if (!["order", "cancel", "updateLeverage"].includes(String(action.type))) return { ok: false, reason: `The bot does not send "${String(action.type)}".` };
    if (action.type === "order" && "builder" in action) {
      const { builder: _standIn, ...rest } = action;
      action = this.o.builder ? { ...rest, builder: { b: this.o.builder.address.toLowerCase(), f: this.o.builder.feeTenthsOfBp } } : rest;
    }
    this.queue.push(action);
    return { ok: true };
  }
  /** Signs and sends what the bot queued, in order. A refusal is logged, and the rest still go. */
  async flush(now) {
    const queued = this.queue;
    this.queue = [];
    for (const action of queued) {
      try {
        const signed2 = await signTrading(this.o.network, this.o.key, action);
        const answer = await (this.o.send ?? send)(this.o.network, signed2);
        const outcome = action.type === "order" ? readOrderResponse(answer, ["Entry", "Stop", "Target"]) : readSimpleResponse(answer);
        this.results.push({ time: now, type: String(action.type), ok: outcome.ok, lines: outcome.lines });
      } catch (e) {
        this.results.push({ time: now, type: String(action.type), ok: false, lines: [e instanceof Error ? e.message : String(e)] });
      }
    }
    return this.results.slice(-queued.length);
  }
};
var LiveSession = class _LiveSession {
  bot;
  exchange;
  o;
  history = /* @__PURE__ */ new Map();
  equity = [];
  startValue = 0;
  first = null;
  last = null;
  bars = 0;
  missed = 0;
  constructor(o, saved) {
    this.o = o;
    this.exchange = new LiveExchange(o, o.start, saved?.fills ?? []);
    if (saved) this.exchange.results = saved.results.slice(-500);
    const botOpts = { strategy: o.strategy, exchange: this.exchange, markets: o.markets, rates: o.rates, rules: o.rules, limits: o.limits, perTrade: true, now: o.start };
    this.bot = saved ? BotRunner.restore(saved.bot, botOpts) : new BotRunner(botOpts);
    if (saved) {
      this.history = new Map(saved.history);
      this.equity = saved.equity.slice();
      this.startValue = saved.startValue;
      this.first = saved.first;
      this.last = saved.last;
      this.bars = saved.bars;
      this.missed = saved.missed;
    }
  }
  static restore(state, o) {
    return new _LiveSession(o, state);
  }
  /** Reads the account once before the first bar, so the run's result is measured from where it began. */
  async begin(now) {
    await this.exchange.refresh(now);
    this.startValue = this.exchange.account().accountValue;
    this.equity.push({ t: now, value: this.startValue });
  }
  prime(bars) {
    for (const [coin, list] of bars) this.history.set(coin, list.slice(-60));
  }
  add(bars) {
    for (const [coin, b] of bars) {
      const h = this.history.get(coin) ?? this.history.set(coin, []).get(coin);
      h.push(b);
      const keep = Math.min(1e3, Math.max(60, this.o.lookback ?? 60));
      if (h.length > keep) h.splice(0, h.length - keep);
      this.first ??= b.t;
      this.last = b.t;
    }
    this.bars++;
  }
  async step(bars) {
    this.add(bars);
    const now = (this.last ?? 0) + this.o.barMs;
    await this.exchange.refresh(now);
    if (this.o.deadlineMs != null) await this.bot.tickAsync(now, this.history, { deadlineMs: this.o.deadlineMs });
    else this.bot.tick(now, this.history);
    await this.exchange.flush(now);
    this.equity.push({ t: now, value: this.exchange.account().accountValue });
    if (this.equity.length > 2e4) this.equity.splice(0, this.equity.length - 2e4);
  }
  /** A bar that closed while the runner was off: the exchange moved through it on its own; the bot acts on none of it. */
  /** The funding rate the exchange shows now, for the bot's model to see. The exchange charges it itself. */
  setFunding(coin, rate2) {
    this.exchange.setFunding(coin, rate2);
  }
  stepMissed(bars) {
    this.add(bars);
    this.missed++;
  }
  decisions(count2 = 60) {
    return this.bot.log.slice(-count2);
  }
  summary() {
    const account = this.exchange.account();
    const fills = this.exchange.fills;
    const closing = fills.filter((f) => !/^Open/.test(f.dir));
    const byDay = /* @__PURE__ */ new Map();
    for (const f of fills) {
      const day2 = Math.floor(f.time / 864e5);
      byDay.set(day2, (byDay.get(day2) ?? 0) + Number(f.closedPnl) - Number(f.fee));
    }
    const refused = /* @__PURE__ */ new Map();
    for (const d of this.bot.log) if (d.outcome === "refused") refused.set(d.reason, (refused.get(d.reason) ?? 0) + 1);
    return {
      from: this.first ?? this.o.start,
      to: this.last ?? this.o.start,
      bars: this.bars,
      missed: this.missed,
      days: byDay.size,
      startValue: this.startValue,
      value: account.accountValue,
      result: account.accountValue - this.startValue,
      fees: fills.reduce((a, f) => a + Number(f.fee), 0),
      // the total: Hyperliquid's fee includes the builder fee
      opened: fills.filter((f) => /^Open/.test(f.dir)).length,
      closedTrades: closing.length,
      won: closing.filter((f) => Number(f.closedPnl) - Number(f.fee) > 0).length,
      worstDay: Math.min(0, ...byDay.values()),
      daysPastStop: 0,
      stops: { day: 0, drawdown: 0 },
      refused: [...refused].map(([reason2, count2]) => ({ reason: reason2, count: count2 })).slice(-10),
      haltedAt: this.bot.halted?.at ?? null,
      modelProblems: this.bot.log.filter((d) => /model/i.test(d.reason) && d.outcome === "refused").length,
      equity: this.equity.slice(-500),
      positions: account.positions.map((p) => ({ coin: p.coin, size: p.size, entryPx: p.entryPx, unrealizedPnl: p.unrealizedPnl })),
      halted: this.bot.halted?.reason ?? null,
      trades: tripsFrom(fills).map((t) => ({ coin: t.coin, side: t.side, t0: t.t0, t1: t.t1, net: t.net })),
      funding: 0,
      // the exchange charges it on the account itself; it is inside the account's value
      sizeCost: 0,
      // real fills: the cost of size is already in their prices
      sizeCostKnown: false
    };
  }
  save(now = Date.now()) {
    return {
      version: 1,
      kind: "live",
      savedAt: now,
      startValue: this.startValue,
      bot: this.bot.snapshot(),
      history: [...this.history],
      equity: this.equity.slice(-2e4),
      fills: this.exchange.fills.slice(-2e4),
      first: this.first,
      last: this.last,
      bars: this.bars,
      missed: this.missed,
      results: this.exchange.results.slice(-500)
    };
  }
};
async function keyApproved(post, user, key) {
  const agents = await post({ type: "extraAgents", user });
  return (agents ?? []).some((a) => a.address.toLowerCase() === key.toLowerCase());
}

// src/runner/guardRun.ts
function parseGuardSettings(raw) {
  const p = [];
  const s = raw !== null && typeof raw === "object" ? raw : {};
  if (!(typeof s.wallet === "string" && /^0x[0-9a-fA-F]{40}$/.test(s.wallet))) p.push('"wallet" must be the address of the account to guard.');
  const network = s.network ?? "mainnet";
  if (network !== "mainnet" && network !== "testnet") p.push('"network" must be "mainnet" or "testnet".');
  if (s.act != null && typeof s.act !== "boolean") p.push('"act" must be true or false.');
  if (s.closeAllAtLimit != null && typeof s.closeAllAtLimit !== "boolean") p.push('"closeAllAtLimit" must be true or false.');
  if (s.rules === null || typeof s.rules !== "object") p.push(`"rules" is missing: download the file from Cabbge's Rules screen.`);
  const given = s.rules ?? {};
  for (const key of Object.keys(given)) if (!(key in NO_RULES)) p.push(`"${key}" is not one of the rules.`);
  const rules = withDefaults({ rules: { ...NO_RULES, stopRequired: false, ...given }, pending: [] }).rules;
  if (!p.length && !Object.values(rules).some((v) => v != null && v !== false)) p.push("No rule is switched on in the file, so there is nothing to guard. Set at least one on Cabbge's Rules screen and download the file again.");
  if (s.act === true && network === "mainnet" && !SENDING_ALLOWED.includes("mainnet")) {
    p.push('This build watches a main-network account but does not act on it: real orders stay switched off until the test-network round trip in LAUNCH.md has passed. Set "act": false to watch and be told, or "network": "testnet" to see it act.');
  }
  if (p.length) return { settings: null, problems: p };
  return { settings: { wallet: s.wallet, network, act: s.act === true, closeAllAtLimit: s.closeAllAtLimit === true, rules }, problems: [] };
}
var RATES2 = { taker: 45e-5, maker: 15e-5, referralDiscount: 0 };
var MAX_STEPS_PER_MINUTE = 20;
var CANCELS_PER_REQUEST = 50;
var ruleNames = {
  dailyLossLimit: "Daily loss limit",
  weeklyLossLimit: "Weekly loss limit",
  stopRequired: "A stop on every trade",
  maxLossPerTrade: "Cap on one trade's loss",
  maxLeverage: "Most leverage",
  maxTradesPerDay: "Trades a day",
  pauseAfterLossMinutes: "Pause after a loss",
  lockedUntil: "Lockout",
  noAddingToLosers: "Never add to a loser"
};
function actionFor(step, market, position) {
  if (step.kind === "cancel") return cancelAction(market.asset, step.oid);
  if (!position || position.size === 0) return null;
  const long = position.size > 0;
  const held = Math.abs(position.size);
  const wire = (px) => wireNumber(px, priceDecimals(px, market.szDecimals));
  if (step.kind === "close") {
    const size2 = step.size >= held * (1 - 1e-9) ? held : floorTo(step.size, market.szDecimals);
    if (!(size2 > 0) || !(market.markPx > 0)) return null;
    const limit = long ? roundPriceToward(market.markPx * 0.99, market.szDecimals, "up") : roundPriceToward(market.markPx * 1.01, market.szDecimals, "down");
    return closeAction({ assetIndex: market.asset, isBuy: !long, price: wire(limit), size: wireNumber(size2, market.szDecimals) });
  }
  const trigger2 = roundPriceToward(step.triggerPx, market.szDecimals, long ? "up" : "down");
  if (!(trigger2 > 0)) return null;
  return wholePositionStopAction({ assetIndex: market.asset, closingIsBuy: !long, triggerPx: wire(trigger2), limitPx: wire(roundPrice(trigger2 * (long ? 0.9 : 1.1), market.szDecimals)), size: wireNumber(held, market.szDecimals) });
}
var GuardRunner = class {
  o;
  state;
  told = /* @__PURE__ */ new Map();
  sentTimes = [];
  busy = false;
  last = null;
  looks = 0;
  constructor(o) {
    this.o = o;
    this.state = this.read();
  }
  now() {
    return (this.o.now ?? Date.now)();
  }
  read() {
    const text2 = this.o.files.read(this.o.statePath);
    if (text2) {
      try {
        const s = JSON.parse(text2);
        if (s.version === 1) return { version: 1, rules: withDefaults(s.rules), memory: { ...NEW_MEMORY, ...s.memory }, done: Array.isArray(s.done) ? s.done : [] };
      } catch {
      }
    }
    return { version: 1, rules: { rules: { ...NO_RULES, stopRequired: false }, pending: [] }, memory: NEW_MEMORY, done: [] };
  }
  save() {
    this.o.files.write(this.o.statePath, JSON.stringify({ ...this.state, done: this.state.done.slice(-200) }));
  }
  /** The rules in force now. Stricter in the file: at once. Looser: from the next 00:00 UTC at least 12 hours away. */
  applyRules(now) {
    let state = settle(this.state.rules, now);
    const fresh = this.o.files.read(this.o.statePath) == null;
    for (const key of Object.keys(NO_RULES)) {
      const want = this.o.settings.rules[key];
      if (fresh) {
        state = { ...state, rules: { ...state.rules, [key]: want } };
        continue;
      }
      const waiting = state.pending.find((x) => x.key === key);
      if (waiting && waiting.value === want) continue;
      const direction = compare(key, state.rules[key], want);
      if (direction === "same") {
        if (waiting) {
          state = { ...state, pending: state.pending.filter((x) => x.key !== key) };
          this.o.say(`${ruleNames[key]}: the looser setting that was waiting is dropped.`);
        }
        continue;
      }
      const r = proposeChange(state, key, want, now);
      state = r.state;
      if (r.outcome === "applied") this.o.say(`${ruleNames[key]}: stricter in the file, and in force now.`);
      else if (r.outcome === "scheduled") this.o.say(`${ruleNames[key]}: looser in the file. The stricter one holds until ${new Date(r.effectiveAt).toISOString().slice(0, 16).replace("T", " ")} UTC.`);
      else if (r.outcome === "refused" && waiting == null) this.o.say(`${ruleNames[key]}: ${r.message}`);
    }
    this.state.rules = state;
  }
  get rules() {
    return this.state.rules.rules;
  }
  /** Checks the guard can do what the settings ask before it starts. */
  async start() {
    const s = this.o.settings;
    await fetchMarkets(this.o.post);
    if (s.act) {
      if (!SENDING_ALLOWED.includes(s.network)) throw new Error("Sending is switched off on that network in this build.");
      if (!this.o.key) throw new Error("To act, the guard needs its trading key (--key).");
      if (!await keyApproved(this.o.post, s.wallet, this.o.key.address)) {
        throw new Error(`The guard's key ${this.o.key.address} is not approved for ${s.wallet} yet. On Cabbge's Bot screen, under "Your bot on the test network", paste that address, connect the wallet and approve it. It can trade but never withdraw.`);
      }
    }
    this.applyRules(this.now());
    this.save();
    const on = Object.keys(NO_RULES).filter((k) => this.rules[k] != null && this.rules[k] !== false).map((k) => ruleNames[k]);
    if (!on.length) throw new Error("No rule is switched on in the settings file, so there is nothing to guard. Set at least one on Cabbge's Rules screen and download the file again.");
    this.o.say(`Guarding ${s.wallet} on ${s.network === "testnet" ? "the test network" : "Hyperliquid"}: ${on.join(", ")}.`);
    this.o.say(s.act ? "It acts: breaking a rule anywhere gets entries cancelled, positions closed or trimmed, or a stop added. It never opens a trade and never moves money." : "It watches and tells you. Nothing is sent, and no key is needed.");
  }
  /** One look at the account. Returns what it found; in "act" mode, what it sent is in state.done. */
  async look() {
    if (this.busy) return null;
    this.busy = true;
    try {
      const now = this.now();
      const s = this.o.settings;
      this.applyRules(now);
      const [markets, account, orders, fills] = await Promise.all([
        fetchMarkets(this.o.post),
        fetchAccount(this.o.post, s.wallet, [], { fresh: true }),
        fetchOpenOrders(this.o.post, s.wallet),
        fetchFills(this.o.post, s.wallet, startOfUtcWeek(now) - 7 * 864e5, now, 4)
      ]);
      const rates = this.o.rates ?? RATES2;
      const rate2 = (coin) => marketFeeRates(rates, markets.find((m) => m.name === coin)).taker + stopSlippageFor(coin);
      const verdict = guard2({ now, rules: this.rules, account, fills: fills.fills, orders, markets, rate: rate2, memory: this.state.memory, closeAllAtLimit: s.closeAllAtLimit });
      this.last = verdict;
      this.looks++;
      for (const b of verdict.breaches) {
        const at2 = this.told.get(b.message);
        if (at2 != null && now - at2 < 10 * 6e4) continue;
        this.told.set(b.message, now);
        this.o.say(`${utcTime(now)}  ${b.message}${s.act ? "" : " (Watching only: nothing was sent.)"}`);
        this.o.notifier?.notify("refused", b.message);
      }
      const notDone = [];
      if (s.act && this.o.key) {
        const sendables = [];
        const cancels = verdict.steps.filter((x) => x.kind === "cancel").map((step) => ({ step, market: markets.find((m) => m.name === step.coin) })).filter((c) => c.market);
        for (let i = 0; i < cancels.length; i += CANCELS_PER_REQUEST) {
          const group = cancels.slice(i, i + CANCELS_PER_REQUEST);
          const coins = [...new Set(group.map((c) => c.step.coin))];
          const named = `${group.length === 1 ? "the" : group.length} waiting ${coins.length <= 3 ? `${coins.join(", ")} ` : ""}${group.length === 1 ? "entry" : "entries"}`;
          sendables.push({ steps: group.map((c) => c.step), action: { type: "cancel", cancels: group.map((c) => ({ a: c.market.asset, o: c.step.oid })) }, what: `cancelled ${named}`, could: `cancel ${named}` });
        }
        for (const step of verdict.steps) {
          if (step.kind === "cancel") continue;
          const market = markets.find((m) => m.name === step.coin);
          const action = market ? actionFor(step, market, account.positions.find((p) => p.coin === step.coin)) : null;
          if (!action) continue;
          const wire = action.orders[0];
          sendables.push(step.kind === "close" ? { steps: [step], action, what: `closed ${wire.s} ${step.coin}`, could: `close ${wire.s} ${step.coin}` } : { steps: [step], action, what: `added a ${step.coin} stop at ${wire.t.trigger?.triggerPx}`, could: `add a ${step.coin} stop at ${wire.t.trigger?.triggerPx}` });
        }
        for (const [i, x] of sendables.entries()) {
          this.sentTimes = this.sentTimes.filter((t) => now - t < 6e4);
          if (this.sentTimes.length >= MAX_STEPS_PER_MINUTE) {
            this.o.say(`${utcTime(now)}  ${MAX_STEPS_PER_MINUTE} requests sent in the last minute: the rest wait for the next look.`);
            notDone.push(...sendables.slice(i).flatMap((y) => y.steps));
            break;
          }
          this.sentTimes.push(now);
          let ok = false;
          let lines = [];
          try {
            const signed2 = await signTrading(s.network, this.o.key, x.action);
            const answer = await (this.o.send ?? send)(s.network, signed2);
            const outcome = x.action.type === "order" ? readOrderResponse(answer, [x.steps[0].kind === "stop" ? "Stop" : "Close"]) : readSimpleResponse(answer);
            ok = outcome.ok;
            lines = outcome.lines;
          } catch (e) {
            lines = [e instanceof Error ? e.message : String(e)];
          }
          for (const step of x.steps) this.state.done.push({ time: now, step, ok, lines });
          if (!ok) notDone.push(...x.steps);
          this.o.say(`${utcTime(now)}  ${ok ? `Done: ${x.what}.` : `Could not: ${x.could}. ${lines.join(" ")}`}`);
          if (!ok) this.o.notifier?.notify("trouble", `the guard could not ${x.could}: ${lines.join(" ")}`);
        }
      }
      const failed = notDone.some((step) => step.rule === "noAddingToLosers");
      this.state.memory = failed ? { ...verdict.memory, undone: this.state.memory.undone } : verdict.memory;
      this.save();
      return verdict;
    } finally {
      this.busy = false;
    }
  }
  status() {
    return { kind: "guard", wallet: this.o.settings.wallet, network: this.o.settings.network, act: this.o.settings.act, rules: this.rules, pending: this.state.rules.pending, shut: this.last?.shut ?? null, breaches: this.last?.breaches ?? [], done: this.state.done.slice(-20), looks: this.looks };
  }
};

// src/runner/init.ts
init_formula();
var NEVER_COMMIT = [
  ["cabbge-bot-key.json", "the bot's trading key: whoever has it can trade the account that approved it"],
  ["cabbge-*-token.txt", "the status, control and signal tokens"],
  [".env", "phone-message tokens and anything else secret"],
  ["cabbge-bot-state.json*", "the saved run: this machine's, not the strategy's"],
  ["cabbge-guard-state.json*", "the guard's memory"],
  ["cabbge-bot-log.jsonl", "every decision of this machine's run"],
  ["cabbge-bot-passed.json", "this machine's test-network pass"],
  ["cabbge-prices/", "cached prices: large, and fetched again when missing"],
  ["cabbge-backtest.json", "the last backtest report (the workflow keeps its own copy)"],
  ["cabbge-backtest-trades.csv", "the last backtest's trades"]
];
var STARTER_SETTINGS = {
  version: 1,
  source: "formula",
  breakout: { lookback: 20, exitLookback: 10, riskPct: 0.5 },
  formula: FORMULA_DEFAULTS,
  model: { url: "http://127.0.0.1:8765/decide", deadlineMs: 1500 },
  limits: { dailyLossStop: 500, drawdownStop: 1e3, maxRiskPerTrade: 150, maxPositions: 3, maxOrdersPerMinute: 10, markets: ["BTC", "ETH"], restart: "manual", sizeForWorstFill: true },
  account: 5e4,
  mode: "pretend",
  interval: "1h"
};
var WORKFLOW = `# Backtests the strategy on every push, on Hyperliquid's recorded prices. No key, no orders.
# The report is on the run's summary page; the full report and the trades are attached to the run.
name: Backtest
on:
  push:
    paths: ["bot-settings.json", "cabbge-bot.mjs", ".github/workflows/backtest.yml"]
  workflow_dispatch:
permissions:
  contents: read
jobs:
  backtest:
    runs-on: ubuntu-latest
    timeout-minutes: 15
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 22
      - name: Check Hyperliquid's data is what the backtest assumes
        run: node cabbge-bot.mjs --check-data
      - name: Backtest, keeping the latest 30% of prices back
        run: |
          node cabbge-bot.mjs --settings bot-settings.json --backtest --holdout 30% --no-cache | tee backtest.txt
          { echo '## Backtest'; echo; echo '\`\`\`'; cat backtest.txt; echo '\`\`\`'; } >> "$GITHUB_STEP_SUMMARY"
      - uses: actions/upload-artifact@v4
        with:
          name: backtest
          path: |
            cabbge-backtest.json
            cabbge-backtest-trades.csv
`;
var README = (version2) => `# My Cabbge strategy

A trading strategy for Hyperliquid, kept as files I own. It runs with one file, \`cabbge-bot.mjs\`
(Cabbge's bot runner ${version2}, Node 18 or later), on any machine of mine. Cabbge the company is
not in the loop: it never sees this repository, my account or the bot's trading key.

## The files

- \`bot-settings.json\`: the strategy, its limits and my rules. This is the thing to edit and commit.
- \`cabbge-bot.mjs\`: the runner, committed so that what I tested is exactly what runs.
- \`.github/workflows/backtest.yml\`: backtests the settings on every push (no key, no orders).
- \`.gitignore\`: keeps the secrets and this machine's own files out of the repository.

## Never commit

The bot's trading key (\`cabbge-bot-key.json\`) and the tokens (\`cabbge-*-token.txt\`) stay on the
machine that runs the bot. They are in \`.gitignore\`; keep them there, and keep this repository
private if the strategy is worth anything to you, and always if \`bot-settings.json\` holds the
access key of a model you bought (\`model.headers\`). A key that was ever pushed is burnt: revoke it on
Hyperliquid (More, API) and let the runner make a new one.

## Use it

\`\`\`
node cabbge-bot.mjs --check-data                                   # is Hyperliquid's data what the tests assume?
node cabbge-bot.mjs --settings bot-settings.json --backtest --holdout 30%
node cabbge-bot.mjs --settings bot-settings.json                   # pretend money, live prices
node cabbge-bot.mjs --help                                         # sweeps, walk-forward, the guard, MCP
\`\`\`

The stages: recorded prices, pretend money, the test network (\`"mode": "testnet"\`), real money.
Past results, a backtest's above all, promise nothing about what comes next.
`;
function scaffold(version2) {
  return {
    "bot-settings.json": JSON.stringify(STARTER_SETTINGS, null, 2) + "\n",
    ".gitignore": `# Written by cabbge-bot --init. Everything here stays on the machine that runs the bot.
${NEVER_COMMIT.map(([path, why]) => `# ${why}
${path}`).join("\n")}
node_modules/
`,
    "README.md": README(version2),
    ".github/workflows/backtest.yml": WORKFLOW
  };
}
var RECORD_WORKFLOW = `# Keeps Hyperliquid's outcome markets while they trade. Hyperliquid keeps every result but none of
# the prices once an outcome settles; this repository keeps them. Every 5 minutes: each open outcome's
# best bid and offer, the price it settles on and Cabbge's yardstick; about hourly its trades; each
# result once known. Public data only: no key, no account, nothing that can trade.
name: Record outcomes
on:
  schedule:
    - cron: "1-56/5 * * * *"
  workflow_dispatch:
permissions:
  contents: write
  actions: write # to start the next run (below)
concurrency:
  group: record-outcomes
  cancel-in-progress: false
jobs:
  record:
    runs-on: ubuntu-latest
    timeout-minutes: 12
    steps:
      - uses: actions/checkout@v5
        with:
          fetch-depth: 1
      - uses: actions/setup-node@v5
        with:
          node-version: 22
      - name: One snapshot
        run: timeout 240 node cabbge-bot.mjs --record-outcomes data --once || echo "::warning::No snapshot this time (Hyperliquid did not answer). The next run tries again."
      - name: What the record says, about hourly
        run: |
          made=$( { sed -n 's/^Made \\([0-9-]* [0-9:]*\\) UTC.*/\\1/p' REPORT.md 2>/dev/null || true; } | head -1)
          last=$(date -u -d "$made" +%s 2>/dev/null || echo 0)
          if [ -z "$made" ] || [ $(( $(date -u +%s) - last )) -ge 3300 ]; then
            {
              echo "# What the record says"
              echo
              echo "Made $(date -u '+%Y-%m-%d %H:%M') UTC by \\\`node cabbge-bot.mjs --outcomes-report data\\\`. A record is the past, not the future."
              echo
              echo '\`\`\`'
              timeout 120 node cabbge-bot.mjs --outcomes-report data --out data/report.json || true
              echo '\`\`\`'
            } > REPORT.md
          fi
      - name: Keep it
        run: |
          git config user.name "github-actions[bot]"
          git config user.email "41898282+github-actions[bot]@users.noreply.github.com"
          git add -A
          git diff --cached --quiet && exit 0
          git commit -q -m "Outcomes at $(date -u '+%Y-%m-%d %H:%M') UTC"
          for attempt in 1 2 3; do git pull -q --rebase && git push -q && exit 0; sleep 5; done
          exit 1
      - name: Start the next run, at the next 5-minute mark
        # GitHub's own schedule (above) may take a day to start on a new repository, or skip runs when it is
        # busy, so each run also starts the next one. To stop the recording, disable this workflow in the
        # repository's Actions tab. Extra runs cannot pile up: the concurrency group keeps one waiting at most.
        if: always()
        env:
          GH_TOKEN: \${{ github.token }}
        run: |
          now=$(date -u +%s)
          wait=$(( (300 - (now - 60) % 300) % 300 ))
          echo "Next run in \${wait}s."
          sleep "$wait"
          for attempt in 1 2 3; do gh workflow run record.yml --repo "$GITHUB_REPOSITORY" --ref "$GITHUB_REF_NAME" && exit 0; sleep 10; done
          exit 1
`;
var RECORD_README = (version2) => `# Hyperliquid's outcome markets, recorded

Hyperliquid's outcome markets (HIP-4) as they trade. Hyperliquid keeps every result for good but none
of the prices once an outcome settles, so nobody can backtest these markets from its data alone; this
repository keeps them. Every 5 minutes a GitHub workflow takes one snapshot with Cabbge's runner
(\`cabbge-bot.mjs\`, ${version2}, committed here) and commits it. It reads Hyperliquid's public data only:
no key, no account, nothing that can trade.

## What is in \`data/\`

- \`outcomes.csv\`: each outcome once, when first seen: its kind, the price it settles on, its level
  or band, when it ends, how a price exactly at the level settles, who listed it, and Hyperliquid's
  fee multiplier there.
- \`quotes-<day>.csv\`: every snapshot: each open outcome's best bid and offer with their sizes, the
  price it settles on, that price's last week of volatility, and Cabbge's yardstick (a driftless walk
  at that volatility), all as known at that moment and nothing from later.
- \`candles-<month>.csv\`: each outcome's trades in 5-minute bars, bars with trades only.
- \`settled.csv\`: each result as Hyperliquid gives it, beside Cabbge's own reading of the rules where
  Hyperliquid says the settling price.
- \`report.json\`, and \`REPORT.md\` at the top: what the record says, made again about hourly.

Times are UTC. Prices are the first side's (Yes); the second side's book is its mirror.

## Read it

\`\`\`
node cabbge-bot.mjs --outcomes-report data      # how well prices called the results, and the yardstick's gaps after every fee
\`\`\`

\`\`\`python
import cabbge                                   # Cabbge's Python package
rec = cabbge.outcome_record("data")             # every file as rows: pandas.DataFrame(rec["quotes"])
\`\`\`

## How it runs

\`.github/workflows/record.yml\`: each run takes one snapshot, commits it, and starts the next run at
the following 5-minute mark (:01, :06 ... :56), so the record does not depend on GitHub's scheduler,
which can take a day to start on a new repository and skips runs when it is busy. The schedule is
there too, as a backstop; at most one run waits at a time, so the two cannot pile up. This keeps one
of GitHub's free machines busy around the clock: to stop the recording, disable the workflow in the
Actions tab. To record on a machine of your own instead: \`node cabbge-bot.mjs --record-outcomes data\`.

A record is the past, not the future. Nothing here is advice to trade.
`;
function recorderScaffold(version2) {
  return {
    "README.md": RECORD_README(version2),
    ".github/workflows/record.yml": RECORD_WORKFLOW,
    ".gitignore": "node_modules/\n"
  };
}

// src/lib/savings.ts
init_format();
init_report();
var BASE_TAKER = 45e-5;
var BASE_MAKER = 15e-5;
function savings(all, from, to) {
  const fills = perpFills(all).filter((f) => f.time >= from && f.time <= to && f.feeToken === "USDC");
  const rested = { volume: 0, fees: 0, fills: 0 };
  const took = { volume: 0, fees: 0, fills: 0 };
  let unmarked = 0;
  let builderFees = 0;
  let volume = 0;
  for (const f of fills) {
    const value = Number(f.px) * Number(f.sz);
    const builder = Number(f.builderFee ?? 0);
    const fee = Math.max(0, Number(f.fee) - builder);
    volume += value;
    builderFees += builder;
    const crossed = f.crossed;
    if (crossed === true) {
      took.volume += value;
      took.fees += fee;
      took.fills++;
    } else if (crossed === false) {
      rested.volume += value;
      rested.fees += Number(f.fee) - builder;
      rested.fills++;
    } else unmarked += value;
  }
  const takerRate = took.volume > 0 && took.fees > 0 ? took.fees / took.volume : BASE_TAKER;
  const makerRate = rested.volume > 0 ? rested.fees / rested.volume : Math.min(BASE_MAKER, takerRate);
  return {
    from,
    to,
    volume,
    rested,
    took,
    unmarked,
    builderFees,
    takerRate,
    makerRate,
    saved: Math.max(0, rested.volume * takerRate - rested.fees),
    left: Math.max(0, took.volume * (takerRate - makerRate))
  };
}
var share = (part, whole) => whole > 0 ? `${Math.round(part / whole * 100)}%` : "0%";
var rate = (r) => `${(r * 100).toFixed(3)}%`;
function describeSavings(s, mine = false) {
  const who = mine ? "you" : "it";
  const Who = mine ? "You" : "It";
  if (s.volume <= 0) return [`No trades in this period, so there is nothing to cost.`];
  const marked = s.rested.volume + s.took.volume;
  if (marked <= 0) return [`${Who} traded ${usd(s.volume, { cents: false })}, and paid ${usd(s.builderFees, { cents: true })} to front ends. These fills are not marked as resting or taking on the record, so the split cannot be shown.`];
  const lines = [`${Who} traded ${usd(s.volume, { cents: false })}. ${share(s.rested.volume, marked)} of it rested in the book and ${share(s.took.volume, marked)} took from it.`];
  lines.push(`Exchange fees: ${usd(s.took.fees + s.rested.fees, { cents: true })} (taking at ${rate(s.takerRate)}${s.rested.volume > 0 ? `, resting at ${rate(s.makerRate)}` : ""}). Paid to front ends: ${usd(s.builderFees, { cents: true })}.`);
  if (s.rested.volume > 0) lines.push(`Resting saved ${who} ${usd(s.saved, { cents: true })}: what those fills would have cost at the taking rate, less what they did cost.${s.builderFees > 0 ? ` That is ${s.saved >= s.builderFees ? "more" : "less"} than the ${usd(s.builderFees, { cents: true })} paid to front ends.` : ""}`);
  if (s.took.volume > 0) lines.push(`Had every taking fill rested instead, it would have cost ${usd(s.left, { cents: true })} less. That is a ceiling, not a promise: an order that rests does not always fill.`);
  if (s.unmarked > 0) lines.push(`${usd(s.unmarked, { cents: false })} of older fills are not marked as resting or taking, and are left out of the split.`);
  return lines;
}

// src/runner/cli.ts
init_hl();

// src/runner/botCheck.ts
init_actions();
init_format();
init_hl();
init_sizing();
var CHECK_STEPS = 7;
var checkPassed = (steps) => steps.length === CHECK_STEPS && steps.every((s) => s.ok);
async function botCheck(o) {
  const network = "testnet";
  const steps = [];
  const step = (name, ok, detail) => (steps.push({ name, ok, detail }), ok);
  const send2 = o.send ?? send;
  const wait = o.wait ?? ((ms) => new Promise((r) => setTimeout(r, ms)));
  const coin = o.coin ?? "BTC";
  if (!step("The bot's key is approved", await keyApproved(o.post, o.wallet, o.key.address), `Key ${o.key.address} for account ${o.wallet}. If not: Cabbge's Bot screen, "Your bot on the test network", approve it once.`)) return steps;
  const account = await fetchAccount(o.post, o.wallet, [], { fresh: true });
  if (!step("The account has test money", account.withdrawable >= 15, `${account.withdrawable.toFixed(2)} free of ${account.accountValue.toFixed(2)}. The order needs about $11 of margin; Hyperliquid's test-network faucet gives test USDC.`)) return steps;
  const market = (await fetchMarkets(o.post)).find((m) => m.name === coin);
  if (!step(`${coin} has a price`, Boolean(market && market.markPx > 0), market ? `Mark ${market.markPx}.` : `No market called ${coin} on the test network.`) || !market) return steps;
  const px = roundPriceToward(market.markPx * 0.5, market.szDecimals, "down");
  const size2 = Math.ceil(11 / px * 10 ** market.szDecimals) / 10 ** market.szDecimals;
  const order = { type: "order", orders: [{ a: market.asset, b: true, p: wireNumber(px, priceDecimals(px, market.szDecimals)), s: wireNumber(size2, market.szDecimals), r: false, t: { limit: { tif: "Alo" } } }], grouping: "na" };
  if (o.builder) order.builder = { b: o.builder.address.toLowerCase(), f: o.builder.feeTenthsOfBp };
  let oid = null;
  try {
    const outcome = readOrderResponse(await send2(network, await signTrading(network, o.key, order)), ["Order"]);
    oid = outcome.orderIds[0] ?? null;
    if (!step("Hyperliquid took the bot's order", outcome.ok && oid != null, outcome.ok ? `Buy ${size2} ${coin} at ${px}, resting only. Order ${oid}.${o.builder ? " It carried Cabbge's fee address." : ""}` : outcome.lines.join(" "))) return steps;
  } catch (e) {
    step("Hyperliquid took the bot's order", false, e instanceof Error ? e.message : String(e));
    return steps;
  }
  const find = async () => (await fetchOpenOrders(o.post, o.wallet)).find((x) => x.oid === oid);
  let seen = await find();
  for (let i = 0; !seen && i < 5; i++) {
    await wait(1e3);
    seen = await find();
  }
  step("The order is in the account's open orders", Boolean(seen), seen ? `Read back as ${seen.side === "B" ? "buy" : "sell"} ${seen.size} ${seen.coin} at ${seen.limitPx}: ${seen.limitPx === px && Math.abs(seen.size - size2) < 1e-9 ? "what was sent" : `NOT what was sent (${size2} at ${px})`}.` : "It was accepted but does not show among the open orders after five seconds.");
  if (seen && (seen.limitPx !== px || Math.abs(seen.size - size2) > 1e-9)) steps[steps.length - 1].ok = false;
  try {
    const outcome = readSimpleResponse(await send2(network, await signTrading(network, o.key, cancelAction(market.asset, oid))));
    step("Hyperliquid cancelled it", outcome.ok, outcome.ok ? `Order ${oid} cancelled.` : outcome.lines.join(" "));
  } catch (e) {
    step("Hyperliquid cancelled it", false, `${e instanceof Error ? e.message : String(e)} Cancel order ${oid} by hand on Hyperliquid's test-network site.`);
    return steps;
  }
  let gone = !await find();
  for (let i = 0; !gone && i < 5; i++) {
    await wait(1e3);
    gone = !await find();
  }
  step("Nothing is left behind", gone, gone ? "The account's open orders no longer hold it." : `Order ${oid} still shows as open. Cancel it by hand on Hyperliquid's test-network site.`);
  return steps;
}
function describeCheck(steps) {
  const lines = steps.map((s) => `${s.ok ? "ok  " : "FAIL"}  ${s.name}. ${s.detail}`);
  const passed = checkPassed(steps);
  lines.push("", passed ? "The bot's path to the exchange works end to end: signed with its own key, accepted, read back, cancelled. This is the first thing no test with a stand-in exchange could show." : "The check stopped at the first thing that failed. Nothing is left open unless a line above says so. Send this output to whoever is fixing it.");
  return lines.join("\n");
}

// src/runner/drift.ts
init_format();
function compareTrades(live, test, barMs, from, to) {
  const inSpan = (t) => t.t0 >= from && t.t0 <= to;
  const a = live.filter(inSpan).sort((x, y) => x.t0 - y.t0);
  const b = test.filter(inSpan).sort((x, y) => x.t0 - y.t0);
  const used = /* @__PURE__ */ new Set();
  const matched = [];
  const onlyLive = [];
  for (const l of a) {
    let best = -1;
    b.forEach((t, i) => {
      if (used.has(i) || t.coin !== l.coin || t.side !== l.side || Math.abs(t.t0 - l.t0) > 2 * barMs) return;
      if (best < 0 || Math.abs(t.t0 - l.t0) < Math.abs(b[best].t0 - l.t0)) best = i;
    });
    if (best < 0) onlyLive.push(l);
    else {
      used.add(best);
      matched.push({ live: l, test: b[best] });
    }
  }
  const sum = (list) => list.reduce((x, t) => x + t.net, 0);
  const most = Math.max(a.length, b.length);
  return {
    from,
    to,
    live: { trades: a.length, net: sum(a) },
    test: { trades: b.length, net: sum(b) },
    matched,
    onlyLive,
    onlyTest: b.filter((_, i) => !used.has(i)),
    costOfReality: sum(matched.map((m) => m.test)) - sum(matched.map((m) => m.live)),
    share: most ? matched.length / most : null
  };
}
var when = (t) => new Date(t).toISOString().slice(0, 16).replace("T", " ");
var one = (t) => `  ${when(t.t0)} UTC  ${t.side} ${t.coin}, ${usd(t.net, { sign: true, cents: true })}`;
function describeDrift(d, mode) {
  const days = Math.max(0, (d.to - d.from) / 864e5);
  const lines = [`The ${mode} run against its own backtest, ${when(d.from)} to ${when(d.to)} UTC (${days < 1 ? `${Math.round(days * 24)} hours` : `${days.toFixed(1)} days`}):`];
  lines.push(`  Live: ${d.live.trades} ${d.live.trades === 1 ? "trade" : "trades"}, ${usd(d.live.net, { sign: true, cents: true })}.   Backtest of the same bars: ${d.test.trades} ${d.test.trades === 1 ? "trade" : "trades"}, ${usd(d.test.net, { sign: true, cents: true })}.`);
  if (d.share == null) return [...lines, "Neither has closed a trade yet, so there is nothing to compare. Run this again once the bot has traded."].join("\n");
  lines.push(`  ${d.matched.length} of them are the same trade in both (${Math.round(d.share * 100)}%).`);
  if (d.matched.length) {
    const c = d.costOfReality;
    lines.push(Math.abs(c) < 5e-3 ? "  On those, the live run made what the backtest said, to the cent." : `  On those, the live run made ${usd(Math.abs(c), { cents: true })} ${c > 0 ? "less" : "more"} than the backtest said: ${c > 0 ? "fills, fees or funding the backtest was kinder about" : "the backtest was the stricter of the two"}.`);
  }
  if (d.onlyLive.length) lines.push(`Only in the live run (${d.onlyLive.length}):`, ...d.onlyLive.slice(0, 8).map(one));
  if (d.onlyTest.length) lines.push(`Only in the backtest (${d.onlyTest.length}):`, ...d.onlyTest.slice(0, 8).map(one));
  const total = d.live.trades + d.test.trades;
  lines.push(
    total < 6 ? "Too few trades to call it either way." : d.share >= 0.8 ? "Verdict: the live run is doing what the backtest says. What the backtest tells you about this strategy applies to what is running." : d.share >= 0.5 ? "Verdict: they agree on most trades and part on the rest. Look at the trades above before trusting the backtest's totals." : "Verdict: the live run is not following its backtest. Until you know why, the backtest says little about what is running."
  );
  if (d.share < 0.8 && total >= 6) lines.push("Usual reasons: the bot was not running for some bars; the settings changed since it started; a model that does not answer the same way twice; a limit or rule that bit because of what else the account held; the backtest already held a position when the live run began.");
  return lines.join("\n");
}

// src/runner/cli.ts
init_botsession();

// src/runner/runner.ts
init_remote();
init_builtin();
init_format();
init_hl();
init_rules();
init_botsession();
init_hl();
init_formula();

// src/runner/ladder.ts
init_report();
import { createHash } from "node:crypto";
var LADDER = { hours: 24, trades: 3, accepted: 0.9, sends: 6 };
var REAL_MONEY_WORDS = "I understand this bot trades real money and can lose it";
var SKIP_LADDER_WORDS = "I am putting this bot on real money without a test-network run";
var sorted = (v) => Array.isArray(v) ? v.map(sorted) : v !== null && typeof v === "object" ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, sorted(v[k])])) : v;
function fingerprint(s) {
  const src = s.source;
  const own = src === "model" ? s.model : src === "signals" ? s.signals : s[src];
  const what = { source: src, own, limits: s.limits, rules: s.rules ?? {}, interval: s.interval ?? "1m", lookback: s.lookback ?? null };
  return createHash("sha256").update(JSON.stringify(sorted(what))).digest("hex").slice(0, 16);
}
function judgeRun(state) {
  const hours = state.first != null && state.last != null ? (state.last - state.first) / 36e5 : 0;
  const trades = tripsFrom(state.fills).length;
  const sends = state.results.length;
  const accepted = sends ? state.results.filter((r) => r.ok).length / sends : 0;
  const missing = [];
  if (hours < LADDER.hours) missing.push(`${LADDER.hours} hours of running (it has ${hours.toFixed(1)})`);
  if (trades < LADDER.trades) missing.push(`${LADDER.trades} closed trades (it has ${trades})`);
  if (sends < LADDER.sends) missing.push(`${LADDER.sends} orders sent (it has ${sends})`);
  else if (accepted < LADDER.accepted) missing.push(`${Math.round(LADDER.accepted * 100)}% of its orders accepted by the exchange (it has ${Math.round(accepted * 100)}%)`);
  return { passed: missing.length === 0, hours, trades, sends, accepted, missing };
}
function readPassed(text2) {
  if (!text2) return null;
  try {
    const p = JSON.parse(text2);
    return p && p.version === 1 && typeof p.fingerprint === "string" && typeof p.passedAt === "number" ? p : null;
  } catch {
    return null;
  }
}
function realMoneyRefusal(s, passed) {
  if (s.realMoney !== REAL_MONEY_WORDS) return `A real-money run needs this line in the settings file, word for word: "realMoney": "${REAL_MONEY_WORDS}"`;
  if (s.skipTestNetwork === SKIP_LADDER_WORDS) return null;
  if (!passed) return `This bot has not passed the test network yet. (Your bot, your call: the line "skipTestNetwork": "${SKIP_LADDER_WORDS}" skips this stage.) Run these same settings with "mode": "testnet" until it has ${LADDER.hours} hours, ${LADDER.trades} closed trades and its orders accepted; the runner then writes cabbge-bot-passed.json beside the settings, and real money opens.`;
  if (passed.fingerprint !== fingerprint(s)) return 'The strategy, its settings, the limits or the rules have changed since this bot passed the test network. What passed is not what would run. Run the new settings with "mode": "testnet" until they pass too.';
  return null;
}

// src/bot/signals.ts
var SIGNAL_TTL_MS = 3 * 6e4;
function marketOf(symbol, coins) {
  const raw = symbol.trim();
  if (!raw) return null;
  const exact = coins.find((c) => c.toLowerCase() === raw.toLowerCase()) ?? coins.find((c) => c.toLowerCase().split(":").pop() === raw.toLowerCase());
  if (exact) return exact;
  const bare = raw.split(":").pop().toUpperCase().replace(/\.P$/, "").replace(/[-_]?(PERP|SWAP)$/, "").replace(/[-_/]?(USDT|USDC|USD|BUSD)$/, "");
  return coins.find((c) => c.toUpperCase() === bare) ?? coins.find((c) => c.toUpperCase().split(":").pop() === bare) ?? null;
}
var num3 = (v) => {
  const n = typeof v === "string" ? Number(v.replace(/[$,%\s]/g, "")) : typeof v === "number" ? v : NaN;
  return Number.isFinite(n) && n > 0 ? n : void 0;
};
function parseSignal(body, coins, id, now) {
  const b = body;
  if (!b || typeof b !== "object") return { problem: "The alert is not a JSON object." };
  const symbol = String(b.market ?? b.ticker ?? b.symbol ?? b.coin ?? "");
  const coin = marketOf(symbol, coins);
  if (!coin) return { problem: symbol ? `"${symbol}" is not one of the bot's markets (${coins.join(", ")}).` : 'The alert names no "market".' };
  const word2 = String(b.action ?? b.side ?? "").trim().toLowerCase();
  if (["close", "exit", "flat", "flatten"].includes(word2)) return { signal: { id, receivedAt: now, coin, action: "close" } };
  const side = ["long", "buy"].includes(word2) ? "long" : ["short", "sell"].includes(word2) ? "short" : null;
  if (!side) return { problem: `"side" must be long, buy, short, sell or close (it was "${word2}").` };
  const stop = num3(b.stop ?? b.sl ?? b.stop_loss);
  const stopPct = num3(b.stop_pct ?? b.stopPct);
  if (!stop && !stopPct) return { problem: 'Every signal to open needs "stop" (a price) or "stop_pct" (a distance in percent): the size comes from it.' };
  if (stopPct && stopPct >= 50) return { problem: '"stop_pct" is a percent of the price, like 1.5.' };
  return { signal: { id, receivedAt: now, coin, action: "open", side, stop, stopPct, target: num3(b.target ?? b.tp ?? b.take_profit), risk: num3(b.risk ?? b.risk_usd) } };
}
var SignalQueue = class {
  waiting = [];
  nextId = 1;
  dropped = [];
  add(body, coins, now) {
    const parsed = parseSignal(body, coins, this.nextId, now);
    if ("problem" in parsed) return { ok: false, problem: parsed.problem };
    this.nextId++;
    this.waiting = this.waiting.filter((s) => s.coin !== parsed.signal.coin).concat(parsed.signal);
    return { ok: true, signal: parsed.signal };
  }
  take(now) {
    const out = this.waiting.filter((s) => now - s.receivedAt <= SIGNAL_TTL_MS);
    for (const s of this.waiting.filter((x) => now - x.receivedAt > SIGNAL_TTL_MS)) this.dropped.push({ signal: s, why: "too old by the time a bar closed" });
    this.waiting = [];
    return out;
  }
  get size() {
    return this.waiting.length;
  }
};
function signalStrategy(queue, o) {
  return {
    name: "Signals (TradingView alerts)",
    decide(view) {
      const intents = [];
      const at2 = (t) => new Date(t).toISOString().slice(11, 16);
      for (const s of queue.take(view.now)) {
        const why = `alert at ${at2(s.receivedAt)} UTC`;
        if (s.action === "close") {
          intents.push({ kind: "close", coin: s.coin, why });
          continue;
        }
        const price = view.markets.find((m) => m.market.name === s.coin)?.price;
        if (!price) continue;
        const stop = s.stop ?? (s.side === "long" ? price * (1 - s.stopPct / 100) : price * (1 + s.stopPct / 100));
        const risk = s.risk ?? view.account.accountValue * o.riskPct / 100;
        intents.push({ kind: "open", coin: s.coin, side: s.side, stop, risk, target: s.target ?? null, why });
      }
      return intents;
    }
  };
}

// src/runner/runner.ts
var BAR_MS = 6e4;
var RATES3 = { taker: 45e-5, maker: 15e-5, referralDiscount: 0 };
var isNum2 = (v, min = 0) => typeof v === "number" && Number.isFinite(v) && v >= min;
function parseSettings(raw) {
  const p = [];
  const s = raw;
  if (!s || typeof s !== "object") return { settings: null, problems: ["The settings file is not a JSON object. Copy it again from the Bot screen."] };
  if (s.version !== 1) p.push("The settings file is from another version of Cabbge. Copy it again from the Bot screen.");
  if (s.mode != null && s.mode !== "pretend" && s.mode !== "testnet" && s.mode !== "mainnet") p.push('"mode" must be "pretend", "testnet" or "mainnet".');
  if (s.mode === "mainnet" && !SENDING_ALLOWED.includes("mainnet")) p.push(`Real money ("mode": "mainnet") is switched off in this build: the main network is not allowed until Cabbge's own test-network round trip has passed. Until then use "pretend" or "testnet"; a bot that passes the test network now is ready the day it opens.`);
  if ((s.mode === "testnet" || s.mode === "mainnet") && !(typeof s.wallet === "string" && /^0x[0-9a-fA-F]{40}$/.test(s.wallet))) p.push(`A "${s.mode}" run needs "wallet": the address of the account the bot trades.`);
  if (s.mode === "mainnet" && s.realMoney !== REAL_MONEY_WORDS) p.push(`A real-money run needs this line, word for word: "realMoney": "${REAL_MONEY_WORDS}"`);
  if (!(typeof s.source === "string" && (isBuiltin(s.source) || s.source === "model" || s.source === "signals"))) p.push('"source" must be "breakout", "trend", "carry", "recipe" (a strategy built on the Bot screen), "formula" (your own equations), "model" or "signals".');
  else if (isBuiltin(s.source)) p.push(...builtinProblems(s.source, s[s.source]));
  if (s.source === "signals" && !(s.signals && isNum2(s.signals.riskPct, 1e-4) && s.signals.riskPct <= 5)) p.push("Signals need signals.riskPct: the percent of the account to risk on a signal that names no risk, above 0 and at most 5.");
  if (s.source === "model" && !(s.model && typeof s.model.url === "string" && /^https?:\/\/\S+$/.test(s.model.url) && isNum2(s.model.deadlineMs, 50))) p.push("The model needs a url starting with http:// or https:// and a deadlineMs of at least 50.");
  if (s.source === "model" && s.model?.params != null && !(typeof s.model.params === "object" && !Array.isArray(s.model.params) && Object.values(s.model.params).every((v) => typeof v === "number" && Number.isFinite(v)))) p.push('model.params must be an object of numbers, such as { "threshold": 1.5 }.');
  if (s.source === "model" && s.model?.headers != null && !(typeof s.model.headers === "object" && !Array.isArray(s.model.headers) && Object.entries(s.model.headers).every(([k, v]) => /^[A-Za-z0-9-]+$/.test(k) && typeof v === "string" && !/[\r\n]/.test(v)))) p.push('model.headers must be an object of header names and text values, such as { "Authorization": "Bearer ..." }.');
  const l = s.limits;
  if (!l || typeof l !== "object") p.push("The settings file has no limits.");
  else {
    if (!isNum2(l.dailyLossStop, 0.01)) p.push("limits.dailyLossStop must be a number of dollars above zero.");
    if (l.drawdownStop != null && !isNum2(l.drawdownStop, 0.01)) p.push("limits.drawdownStop must be a number of dollars above zero, or null.");
    if (!isNum2(l.maxRiskPerTrade, 0.01)) p.push("limits.maxRiskPerTrade must be a number of dollars above zero.");
    if (!isNum2(l.maxPositions, 1)) p.push("limits.maxPositions must be at least 1.");
    if (!isNum2(l.maxOrdersPerMinute, 1)) p.push("limits.maxOrdersPerMinute must be at least 1.");
    if (!Array.isArray(l.markets) || l.markets.length === 0 || !l.markets.every((m) => typeof m === "string")) p.push('limits.markets must list at least one market, such as ["BTC", "ETH"].');
    if (l.restart !== "manual" && l.restart !== "nextDay") p.push('limits.restart must be "manual" or "nextDay".');
    if (l.freeHand != null && typeof l.freeHand !== "boolean") p.push("limits.freeHand must be true or false.");
    if (l.patient != null && typeof l.patient !== "boolean") p.push("limits.patient must be true or false.");
    if (l.maxLeverage != null && !(isNum2(l.maxLeverage, 0.1) && l.maxLeverage <= 50)) p.push("limits.maxLeverage must be a number from 0.1 to 50, or null.");
  }
  if (s.source === "formula" && l && Array.isArray(l.markets)) {
    const plain = (m) => String(m).toLowerCase().replace(/[^a-z0-9]/g, "");
    const have = l.markets.map(plain);
    for (const m of formulaMarkets(s.formula)) if (!have.includes(m)) p.push(`The formulas read ${m}_..., so ${m.toUpperCase()} has to be in limits.markets: a bot sees the markets it is given. To read it without trading it, also list the markets to trade in formula.trade.`);
    if (s.formula?.hedge && !l.freeHand) p.push(`A hedged pair (formula.hedge) is two plain orders with no stop on either leg, so it needs "freeHand": true in limits. The exit formulas and the bot's daily and drawdown stops are its way out.`);
    const trade = s.formula?.trade;
    if (trade != null && !(Array.isArray(trade) && trade.every((m) => typeof m === "string" && l.markets.includes(m)))) p.push("formula.trade must list markets that are in limits.markets.");
  }
  if (!isNum2(s.account, 100)) p.push("account (the pretend money to start with) must be at least 100.");
  if (s.interval != null && !(s.interval in BOT_INTERVALS)) p.push(`"interval" must be one of ${Object.keys(BOT_INTERVALS).join(", ")}.`);
  if (s.lookback != null && !(isNum2(s.lookback, 2) && s.lookback <= 1e3)) p.push('"lookback" must be from 2 to 1,000 bars.');
  if (s.source === "signals" && s.interval != null && s.interval !== "1m") p.push('Signals run on one-minute bars: set "interval" to "1m" or leave it out.');
  return p.length ? { settings: null, problems: p } : { settings: s, problems: [] };
}
var Runner = class {
  o;
  now;
  session = null;
  reported = 0;
  // live sends already printed
  markets = [];
  cursor = 0;
  logged = 0;
  startedAt = 0;
  lastPoll = null;
  lastError = null;
  busy = false;
  troubleSince = null;
  troubleTold = false;
  passedPrint = null;
  driftCache = null;
  signals = new SignalQueue();
  /** The length of the bars it trades on. */
  barMs;
  running = false;
  constructor(o) {
    this.o = o;
    this.now = o.now ?? Date.now;
    this.barMs = BOT_INTERVALS[o.settings.interval ?? "1m"] * 6e4;
  }
  say(line) {
    this.o.say?.(line);
  }
  notify(kind2, text2) {
    this.o.notifier?.notify(kind2, text2);
  }
  strategy() {
    const s = this.o.settings;
    if (s.source === "signals") return { strategy: signalStrategy(this.signals, { riskPct: s.signals?.riskPct ?? 0.5 }), deadlineMs: void 0, name: `TradingView alerts (${s.signals?.riskPct ?? 0.5}% a trade unless an alert says)` };
    if (s.source === "model") return { strategy: remoteStrategy({ url: s.model.url, fetch: this.o.modelFetch, params: s.model.params, headers: s.model.headers }), deadlineMs: s.model.deadlineMs, name: `your model at ${s.model.url}` };
    const src = isBuiltin(s.source) ? s.source : "breakout";
    const p = s[src] ?? BUILTIN_DEFAULTS[src];
    return { strategy: builtinStrategy(src, p), deadlineMs: void 0, name: builtinName(src, p) };
  }
  /** Picks up the saved run if there is one, otherwise starts a new one from the last hour's bars. */
  async start() {
    const s = this.o.settings;
    const saved = this.readState();
    const all = await fetchMarkets(this.o.post);
    this.markets = s.limits.markets.map((name2) => all.find((m) => m.name === name2)).filter((m) => Boolean(m));
    const unknown = s.limits.markets.filter((name2) => !this.markets.some((m) => m.name === name2));
    if (unknown.length) throw new Error(`Hyperliquid has no market called ${unknown.join(" or ")}.`);
    const { strategy, deadlineMs, name } = this.strategy();
    const lookback = Math.min(1e3, Math.max(s.lookback ?? 60, isBuiltin(s.source) ? builtinBars(s.source, s[s.source] ?? BUILTIN_DEFAULTS[s.source]) : 0));
    const opts = { markets: this.markets, rates: RATES3, rules: { ...NO_RULES, ...s.limits.freeHand ? { stopRequired: false } : {}, ...s.rules }, limits: s.limits, strategy, account: s.account, barMs: this.barMs, deadlineMs, start: this.now(), lookback };
    const live = s.mode === "testnet" || s.mode === "mainnet";
    const where = s.mode === "mainnet" ? "real-money" : "test-network";
    const liveOpts = live ? await this.liveOptions(opts) : null;
    if (saved && "kind" in saved.session !== live) throw new Error(`${this.o.statePath} is a ${live ? "pretend" : "live"} run; these settings are for ${live ? s.mode === "mainnet" ? "real money" : "the test network" : "pretend money"}. Move the file aside to start a new run.`);
    if (saved && live && saved.settings.mode !== s.mode) throw new Error(`${this.o.statePath} is a ${saved.settings.mode === "mainnet" ? "real-money" : "test-network"} run; these settings are for ${s.mode === "mainnet" ? "real money" : "the test network"}. Move the file aside to start a new run.`);
    if (saved && liveOpts && "kind" in saved.session) {
      this.session = LiveSession.restore(saved.session, liveOpts);
      this.reported = this.session.exchange.results.length;
      this.cursor = saved.cursor;
      this.logged = saved.logged;
      this.startedAt = saved.startedAt;
      this.say(`Picked up the ${where} run started ${new Date(saved.startedAt).toISOString().slice(0, 16).replace("T", " ")} UTC, trading ${s.wallet}.`);
    } else if (liveOpts) {
      const session = new LiveSession(liveOpts);
      await session.begin(this.now());
      this.session = session;
      this.startedAt = this.now();
      const last = this.lastClosedBar();
      const history = await Promise.all(this.markets.map((m) => this.bars(m, last - (Math.max(60, lookback) - 1) * this.barMs, last)));
      session.prime(new Map(this.markets.map((m, i) => [m.name, history[i]])));
      this.cursor = last;
      this.say(`Started ${name} on ${this.markets.map((m) => m.name).join(", ")}, trading the ${where} account ${s.wallet} (${usd(session.summary().value, { cents: false })}) with the bot's own key.`);
    } else if (saved && !("kind" in saved.session)) {
      this.session = BotSession.restore(saved.session, opts);
      this.cursor = saved.cursor;
      this.logged = saved.logged;
      this.startedAt = saved.startedAt;
      const changed = JSON.stringify(saved.settings) !== JSON.stringify(s);
      this.say(`Picked up the run started ${new Date(saved.startedAt).toISOString().slice(0, 16).replace("T", " ")} UTC: ${usd(this.session.summary().value, { cents: false })} of pretend money.${changed ? " The settings have changed since; the new ones apply from now." : ""}`);
    } else {
      this.session = new BotSession(opts);
      this.startedAt = this.now();
      const last = this.lastClosedBar();
      const history = await Promise.all(this.markets.map((m) => this.bars(m, last - (Math.max(60, lookback) - 1) * this.barMs, last)));
      this.session.prime(new Map(this.markets.map((m, i) => [m.name, history[i]])));
      this.cursor = last;
      this.say(`Started ${name} on ${this.markets.map((m) => m.name).join(", ")} with ${usd(s.account, { cents: false })} of pretend money.`);
    }
    this.running = true;
    this.save();
    const v = this.session.summary().value;
    this.notify("started", `running ${name} on ${this.markets.map((m) => m.name).join(", ")}, ${live ? `${where} account at ${usd(v, { cents: false })}` : `${usd(v, { cents: false })} of pretend money`}.`);
  }
  /**
   * An alert from outside (a TradingView webhook). It carries the runner's signal token; the bot acts
   * on it at the next bar, through the same sizing, rules and limits as everything else.
   */
  receiveSignal(body, token) {
    if (this.o.settings.source !== "signals") return { status: 409, message: 'This bot does not take signals. Set "source": "signals" in its settings.' };
    const given = String(body?.token ?? token ?? "");
    if (!this.o.signalToken || !sameText(given, this.o.signalToken)) return { status: 401, message: "Wrong or missing token." };
    const added = this.signals.add(body, this.markets.map((m) => m.name), this.now());
    if (!added.ok) {
      this.say(`A signal could not be read: ${added.problem}`);
      this.notify("signal", `could not read an alert: ${added.problem}`);
      return { status: 400, message: added.problem };
    }
    const sg = added.signal;
    const what = sg.action === "close" ? `close ${sg.coin}` : `${sg.side} ${sg.coin}, stop ${sg.stop ?? `${sg.stopPct}% away`}${sg.target ? `, target ${sg.target}` : ""}${sg.risk ? `, risk ${usd(sg.risk, { cents: false })}` : ""}`;
    this.say(`Signal: ${what}. The bot acts on it when the next minute closes.`);
    return { status: 202, message: `Taken: ${what}. It is checked against the rules and limits when the next minute closes.` };
  }
  /** Checks a test-network run can trade: the network is allowed, there is a key, and the account approved it. */
  async liveOptions(opts) {
    const s = this.o.settings;
    const network = s.mode === "mainnet" ? "mainnet" : "testnet";
    if (!SENDING_ALLOWED.includes(network)) throw new Error(network === "mainnet" ? "Real money is switched off in this build. Nothing was sent." : "Sending is switched off in this build.");
    if (network === "mainnet") {
      const refusal = realMoneyRefusal(s, this.o.passedPath ? readPassed(this.o.files.read(this.o.passedPath)) : null);
      if (refusal) throw new Error(refusal);
    }
    if (!this.o.key) throw new Error("A live run needs the bot's trading key (--key).");
    const wallet = s.wallet;
    if (!await keyApproved(this.o.post, wallet, this.o.key.address)) {
      throw new Error(`The bot's key ${this.o.key.address} is not approved for ${wallet} yet. On Cabbge's Bot screen, under "Your bot on the test network", paste that address, connect the wallet and approve it. It can trade but never withdraw.`);
    }
    const builder = (() => {
      try {
        return builderFor(network);
      } catch {
        return null;
      }
    })();
    if (builder && await fetchApprovedFee(this.o.post, wallet, builder.address) < builder.feeTenthsOfBp) {
      throw new Error(`The account ${wallet} has not approved Cabbge's fee of ${builder.maxFeeRate} yet, so Hyperliquid would refuse the bot's orders. Approve it once on Cabbge's trade screen (it asks before your first order there), then start the bot again.`);
    }
    return { ...opts, builder, network, user: wallet, key: this.o.key, post: this.o.post, send: this.o.send, coins: this.markets.map((m) => m.name) };
  }
  lastClosedBar() {
    return Math.floor(this.now() / this.barMs) * this.barMs - this.barMs;
  }
  async bars(m, from, to) {
    const raw = await fetchCandleRange(this.o.post, m.name, this.o.settings.interval ?? "1m", from, to + this.barMs - 1);
    return raw.map((c) => ({ t: c.time * 1e3, o: c.open, h: c.high, l: c.low, c: c.close, v: c.volume })).filter((b) => b.t >= from && b.t <= to);
  }
  /**
   * Reads the bars that have closed since the last poll and deals with them in order. A bar that
   * closed more than two minutes before this poll was missed (the runner was not running): the
   * exchange still moves through it, the bot does not act on it.
   */
  async poll() {
    if (!this.session || !this.running || this.busy) return;
    this.busy = true;
    const now = this.now();
    try {
      const last = this.lastClosedBar();
      if (last > this.cursor) {
        const from = Math.max(this.cursor + this.barMs, last - 4999 * this.barMs);
        if (from > this.cursor + this.barMs) this.say(`Away longer than Hyperliquid keeps bars for: ${Math.round((from - this.cursor - this.barMs) / this.barMs)} bars are skipped.`);
        const lists = await Promise.all(this.markets.map((m) => this.bars(m, from, last)));
        const byTime = /* @__PURE__ */ new Map();
        lists.forEach((list, i) => {
          for (const b of list) (byTime.get(b.t) ?? byTime.set(b.t, /* @__PURE__ */ new Map()).get(b.t)).set(this.markets[i].name, b);
        });
        const times = [...byTime.keys()].filter((t) => byTime.get(t).size === this.markets.length).sort((a, b) => a - b);
        if (times.length) {
          const ctx = await fetchMarkets(this.o.post).catch(() => null);
          for (const m of ctx ?? []) if (this.markets.some((x) => x.name === m.name)) this.session.setFunding(m.name, m.funding);
        }
        let missed = 0;
        for (const t of times) {
          if (t + this.barMs < now - 2 * Math.min(this.barMs, BAR_MS)) {
            this.session.stepMissed(byTime.get(t));
            missed++;
          } else await this.session.step(byTime.get(t));
          this.cursor = t;
        }
        if (this.session instanceof LiveSession) {
          const results = this.session.exchange.results;
          for (const r of results.slice(this.reported)) {
            if (r.ok) continue;
            this.say(`The exchange refused a ${r.type}: ${r.lines.join(" ")}`);
            this.notify("refused", `the exchange refused a ${r.type}: ${r.lines.join(" ")}`);
          }
          this.reported = results.length;
        }
        for (const d of this.signals.dropped.splice(0)) this.say(`Dropped a signal for ${d.signal.coin}: ${d.why}.`);
        if (missed) this.say(`Caught up ${missed} ${missed === 1 ? "minute" : "minutes"} it was not running for: the stand-in exchange moved through them (stops and targets fired as they would have), the bot did not act on them.`);
      }
      this.lastError = null;
      if (this.troubleTold) this.notify("recovered", "prices are coming in again.");
      this.troubleSince = null;
      this.troubleTold = false;
    } catch (e) {
      this.lastError = e instanceof Error ? e.message : String(e);
      this.say(`Could not read prices just now (${this.lastError}). Trying again at the next poll.`);
      this.troubleSince ??= now;
      if (!this.troubleTold && now - this.troubleSince >= 5 * 6e4) {
        this.troubleTold = true;
        this.notify("trouble", `has not been able to read prices for 5 minutes (${this.lastError}). Your stops are on the exchange and still work; the bot is not acting.`);
      }
    } finally {
      this.lastPoll = now;
      this.writeLog();
      this.save();
      this.busy = false;
    }
  }
  /**
   * From the control address: "stop" closes everything and waits; "resume" starts it again. Only a
   * bot started with --allow-control has a control token at all, and only a request carrying it is
   * obeyed. Nothing here can change the strategy, the limits or the account.
   */
  control(action, token, payload) {
    if (!this.o.controlToken) return { status: 403, message: "This bot was not started with --allow-control, so it can be watched but not stopped or started from outside." };
    if (typeof token !== "string" || !sameText(token, this.o.controlToken)) return { status: 401, message: "Wrong or missing control token." };
    if (action === "deploy") return this.deploy(payload ?? {});
    if (!this.session) return { status: 409, message: "The bot has not started yet." };
    if (action === "stop") {
      if (!this.session.bot.stopByHand(this.now(), "your assistant")) return { status: 200, message: `It is already stopped: ${this.session.bot.halted?.reason ?? ""}` };
      this.writeLog();
      this.save();
      return { status: 200, message: "Stopped. Waiting entries are cancelled and positions closed as the next bar closes. It stays stopped until it is started again." };
    }
    if (action === "resume") return this.resume() ? { status: 200, message: "Started again." } : { status: 200, message: "It was not stopped." };
    return { status: 400, message: 'The control address takes "stop", "resume" or "deploy".' };
  }
  /**
   * Puts another strategy in the running bot's hands: pretend money only. The account, its open
   * positions, the limits and the rules carry on; what decides the next trade changes. The
   * settings file is rewritten to match, with the old one kept beside it under a dated name.
   */
  async deploy(payload) {
    const was = this.o.settings;
    if (was.mode != null && was.mode !== "pretend") return { status: 403, message: `An assistant deploys to pretend money only, and this bot trades ${was.mode === "mainnet" ? "real money" : "the test network"}. Change its strategy in the settings file yourself, and start it again.` };
    if (!(this.session instanceof BotSession)) return { status: 409, message: "The bot has not started yet." };
    let next;
    let words;
    try {
      ({ settings: next, words } = withStrategy(was, payload.strategy, payload.formulas));
    } catch (e) {
      return { status: 400, message: e instanceof Error ? e.message : String(e) };
    }
    if (!words) return { status: 400, message: 'A deploy needs "strategy" (plain choices) or "formulas" (equations), as the backtest tool takes them.' };
    const parsed = parseSettings(next);
    if (!parsed.settings) return { status: 400, message: parsed.problems.join(" ") };
    const now = this.now();
    this.o.settings = parsed.settings;
    const { strategy, deadlineMs, name } = this.strategy();
    const src = parsed.settings.source;
    const lookback = Math.min(1e3, Math.max(parsed.settings.lookback ?? 60, builtinBars(src, parsed.settings[src] ?? BUILTIN_DEFAULTS[src])));
    const opts = { markets: this.markets, rates: RATES3, rules: { ...NO_RULES, ...parsed.settings.limits.freeHand ? { stopRequired: false } : {}, ...parsed.settings.rules }, limits: parsed.settings.limits, strategy, account: parsed.settings.account, barMs: this.barMs, deadlineMs, start: now, lookback };
    const session = BotSession.restore(this.session.save(now), opts);
    try {
      const last = this.lastClosedBar();
      const history = await Promise.all(this.markets.map((m) => this.bars(m, last - (Math.max(60, lookback) - 1) * this.barMs, last)));
      session.prime(new Map(this.markets.map((m, i) => [m.name, history[i]])));
    } catch (e) {
      this.o.settings = was;
      return { status: 502, message: `Could not read the bars the new strategy needs (${e instanceof Error ? e.message : String(e)}). Nothing was changed.` };
    }
    this.session = session;
    this.driftCache = null;
    if (this.o.settingsPath) {
      const old = this.o.files.read(this.o.settingsPath);
      if (old != null) this.o.files.write(this.o.settingsPath.replace(/(\.json)?$/, `.before-${new Date(now).toISOString().replace(/[:.]/g, "-")}.json`), old);
      this.o.files.write(this.o.settingsPath, JSON.stringify(parsed.settings, null, 2));
    }
    this.save();
    const line = `A new strategy was deployed by your assistant, with pretend money: ${words}`;
    this.say(line);
    this.notify("started", line);
    return { status: 200, message: `Deployed to pretend money: ${name}. ${words} It decides from the next bar; open positions and their stops carry on.${this.o.settingsPath ? " The settings file now holds it, and the old file is kept beside it." : ""}` };
  }
  /**
   * This run beside a backtest of its own settings over the bars it has lived through (drift.ts).
   * Asked for by the Bot screen, an assistant or --drift; worked out at most once in five minutes.
   */
  async drift() {
    if (!this.session) return { text: "The bot has not started yet.", drift: null };
    const s = this.o.settings;
    if (s.source === "signals") return { text: "A bot driven by alerts has no backtest to compare with: the alerts came from outside.", drift: null };
    if (this.driftCache && this.now() - this.driftCache.at < 5 * 6e4) return this.driftCache.answer;
    const sum = this.session.summary();
    const bars = Math.max(120, Math.ceil((sum.to - sum.from) / this.barMs) + 2);
    const { runBacktest: runBacktest2 } = await Promise.resolve().then(() => (init_backtest(), backtest_exports));
    const { trades } = await runBacktest2({ settings: s, post: this.o.post, interval: s.interval ?? "1m", bars, now: sum.to + this.barMs, modelFetch: this.o.modelFetch });
    const drift = compareTrades(sum.trades, trades, this.barMs, sum.from, sum.to);
    const answer = { text: describeDrift(drift, s.mode === "mainnet" ? "real-money" : s.mode === "testnet" ? "test-network" : "pretend-money"), drift };
    this.driftCache = { at: this.now(), answer };
    return answer;
  }
  /** After the drawdown stop, or a daily stop set to wait: the trader starts it again. */
  resume() {
    if (!this.session?.bot.halted) return false;
    this.session.bot.resume(this.now());
    this.writeLog();
    this.save();
    return true;
  }
  stop() {
    this.running = false;
    this.save();
  }
  status() {
    const summary = this.session.summary();
    return {
      version: 1,
      running: this.running,
      startedAt: this.startedAt,
      now: this.now(),
      lastPoll: this.lastPoll,
      lastError: this.lastError,
      behindMs: Math.max(0, this.now() - (this.cursor + this.barMs)),
      strategy: this.strategy().name,
      markets: this.markets.map((m) => m.name),
      interval: this.o.settings.interval ?? "1m",
      channels: this.o.notifier?.names ?? [],
      signalsWaiting: this.signals.size,
      summary: { ...summary, equity: summary.equity.slice(-500), trades: summary.trades.slice(-500) },
      decisions: this.session.decisions(40)
    };
  }
  writeLog() {
    const fresh = this.session.bot.log.filter((d) => (d.seq ?? 0) > this.logged);
    if (!fresh.length) return;
    this.o.files.append(this.o.logPath, fresh.map((d) => JSON.stringify(d)).join("\n") + "\n");
    this.logged = fresh[fresh.length - 1].seq ?? this.logged;
    for (const d of fresh) {
      if (d.outcome !== "sent" && d.intent !== "halt" && d.intent !== "resume") continue;
      const line = `${new Date(d.time).toISOString().slice(11, 16)} UTC ${d.reason}`;
      this.say(line);
      this.notify(d.intent === "halt" ? "halted" : d.intent === "resume" ? "resumed" : "sent", line);
    }
  }
  readState() {
    const text2 = this.o.files.read(this.o.statePath);
    if (!text2) return null;
    const path = this.o.statePath;
    const damaged = `The saved run at ${path} is damaged and cannot be read. Nothing was changed. To start a new run, move that file aside (rename it to ${path.split(/[\\/]/).pop()}.damaged, say) and start again.`;
    let state;
    try {
      state = JSON.parse(text2);
    } catch {
      throw new Error(damaged);
    }
    if (state === null || typeof state !== "object") throw new Error(damaged);
    if (typeof state.version === "number" && state.version !== 1) throw new Error(`${path} is from another version. Move it aside to start a new run.`);
    if (state.version !== 1 || state.session === null || typeof state.session !== "object" || typeof state.cursor !== "number" || typeof state.startedAt !== "number") throw new Error(damaged);
    const was = state.session.barMs;
    if (typeof was === "number" && was !== this.barMs) {
      const name = (ms) => Object.entries(BOT_INTERVALS).find(([, minutes]) => minutes * 6e4 === ms)?.[0] ?? `${ms / 6e4}-minute`;
      throw new Error(`The saved run at ${path} was on ${name(was)} bars and the settings now ask for ${name(this.barMs)}. A run cannot change its bars part-way: set "interval" back to "${name(was)}", or move the saved run aside to start a new one.`);
    }
    return state;
  }
  save() {
    if (!this.session) return;
    const state = { version: 1, settings: this.o.settings, startedAt: this.startedAt, cursor: this.cursor, logged: this.logged, session: this.session.save(this.now()) };
    this.o.files.write(this.o.statePath, JSON.stringify(state));
    this.climb(state);
  }
  /** The ladder: a test-network run that has done enough is recorded, once, as passed. */
  climb(state) {
    if (this.o.settings.mode !== "testnet" || !this.o.passedPath || !("kind" in state.session)) return;
    const print = fingerprint(this.o.settings);
    if (this.passedPrint === print) return;
    const had = readPassed(this.o.files.read(this.o.passedPath));
    if (had?.fingerprint === print) {
      this.passedPrint = print;
      return;
    }
    const v = judgeRun(state.session);
    if (!v.passed) return;
    const passed = { version: 1, fingerprint: print, passedAt: this.now(), hours: Math.round(v.hours * 10) / 10, trades: v.trades, sends: v.sends, accepted: Math.round(v.accepted * 1e3) / 1e3 };
    this.o.files.write(this.o.passedPath, JSON.stringify(passed, null, 2));
    this.passedPrint = print;
    const line = `This bot has passed the test network: ${v.trades} closed trades over ${Math.round(v.hours)} hours, ${Math.round(v.accepted * 100)}% of its orders accepted. Recorded in ${this.o.passedPath}. These same settings are ready for real money when Cabbge opens it.`;
    this.say(line);
    this.notify("started", line);
  }
};
function sameText(a, b) {
  let diff = a.length ^ b.length;
  for (let i = 0; i < Math.max(a.length, b.length); i++) diff |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  return diff === 0;
}

// src/runner/server.ts
import { timingSafeEqual } from "node:crypto";
import { createServer } from "node:http";
var DEFAULT_ORIGINS = ["https://cabbge.com", "https://www.cabbge.com", "http://localhost:5173", "http://localhost:4174", "http://127.0.0.1:5173", "http://127.0.0.1:4174"];
var MAX_SIGNAL_BYTES = 16384;
var same = (a, b) => {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
};
function statusServer(o) {
  return createServer((req, res) => {
    const path = (req.url ?? "").split("?")[0];
    if (req.method === "POST" && path === "/signal") {
      let size2 = 0;
      const chunks = [];
      req.on("data", (c) => {
        size2 += c.length;
        if (size2 <= MAX_SIGNAL_BYTES) chunks.push(c);
      });
      req.on("end", () => {
        const answer = (status, message) => {
          res.writeHead(status, { "content-type": "application/json", "cache-control": "no-store" });
          res.end(JSON.stringify({ ok: status < 300, message }));
        };
        if (size2 > MAX_SIGNAL_BYTES) return answer(413, "The alert is too long.");
        let body2;
        const text2 = Buffer.concat(chunks).toString("utf8");
        try {
          body2 = JSON.parse(text2);
        } catch {
          return answer(400, "The alert is not JSON. In TradingView, write the alert's message as JSON (see the Bot screen).");
        }
        const token = new URLSearchParams((req.url ?? "").split("?")[1] ?? "").get("token");
        const r = o.runner.receiveSignal(body2, token);
        answer(r.status, r.message);
      });
      return;
    }
    if (req.method === "POST" && path === "/control") {
      let size2 = 0;
      const chunks = [];
      req.on("data", (c) => {
        size2 += c.length;
        if (size2 <= 65536) chunks.push(c);
      });
      req.on("end", async () => {
        const answer = (status, message) => {
          res.writeHead(status, { "content-type": "application/json", "cache-control": "no-store" });
          res.end(JSON.stringify({ ok: status < 300, message }));
        };
        if (size2 > 65536) return answer(413, "Too long.");
        if (req.headers.origin != null) return answer(403, "The control address does not answer web pages.");
        let body2;
        try {
          body2 = JSON.parse(Buffer.concat(chunks).toString("utf8"));
        } catch {
          return answer(400, "Not JSON.");
        }
        try {
          const r = await o.runner.control(body2?.action, body2?.token, { strategy: body2?.strategy, formulas: body2?.formulas });
          answer(r.status, r.message);
        } catch (e) {
          answer(500, e instanceof Error ? e.message : String(e));
        }
      });
      return;
    }
    const origin = req.headers.origin;
    const allowed = origin == null || o.origins.includes(origin);
    if (!allowed) {
      res.writeHead(403, { "content-type": "text/plain" });
      res.end(`This runner only answers ${o.origins.join(", ")}. Start it with --origin ${origin} to allow that page.
`);
      return;
    }
    const cors = origin ? { "access-control-allow-origin": origin, vary: "Origin" } : {};
    if (req.method === "OPTIONS") {
      res.writeHead(204, { ...cors, "access-control-allow-methods": "GET, OPTIONS", "access-control-allow-headers": "content-type, authorization", "access-control-allow-private-network": "true", "access-control-max-age": "600", "content-length": "0" });
      res.end();
      return;
    }
    if (req.method !== "GET" || path !== "/status" && path !== "/drift") {
      res.writeHead(404, { ...cors, "content-type": "text/plain" });
      res.end("The runner answers GET /status, GET /drift, POST /signal and POST /control only.\n");
      return;
    }
    if (o.token) {
      const given = new URLSearchParams((req.url ?? "").split("?")[1] ?? "").get("token") ?? String(req.headers.authorization ?? "").replace(/^Bearer\s+/i, "");
      if (!same(given, o.token)) {
        res.writeHead(401, { ...cors, "content-type": "text/plain", "cache-control": "no-store" });
        res.end("This runner's status needs its token: add ?token=... to the address (it is in cabbge-status-token.txt beside the settings).\n");
        return;
      }
    }
    if (path === "/drift") {
      o.runner.drift().then((answer) => ({ status: 200, answer })).catch((e) => ({ status: 502, answer: { text: `The comparison could not be made just now: ${e instanceof Error ? e.message : String(e)}`, drift: null } })).then(({ status, answer }) => {
        const text2 = JSON.stringify(answer);
        res.writeHead(status, { ...cors, "content-type": "application/json", "cache-control": "no-store", "content-length": Buffer.byteLength(text2) });
        res.end(text2);
      });
      return;
    }
    const body = JSON.stringify(o.runner.status());
    res.writeHead(200, { ...cors, "content-type": "application/json", "cache-control": "no-store", "content-length": Buffer.byteLength(body) });
    res.end(body);
  });
}

// src/runner/cli.ts
var VERSION = "0.56.2";
var HELP = `cabbge-bot: Cabbge's bot on your own machine, with pretend money on live Hyperliquid prices.

  node cabbge-bot.mjs --settings bot-settings.json [options]

  --settings <file>   the settings file from Cabbge's Bot screen (required)
  --state <file>      where the run is saved (default: cabbge-bot-state.json beside the settings)
  --log <file>        every decision, one JSON line each (default: cabbge-bot-log.jsonl beside the settings)
  --port <n>          the status address the Bot screen reads (default 8790)
  --host <address>    where that address listens (default 127.0.0.1: this machine only). On a server of your own,
                      0.0.0.0: the status then needs a token (CABBGE_STATUS_TOKEN, or one made on the first run and
                      kept in cabbge-status-token.txt beside the settings). See deploy/README.md.
  --origin <url>      another page allowed to read the status (Cabbge's own are allowed already)
  --resume            start again after the drawdown stop, or a daily stop that waits for you
  --poll <seconds>    how often to look for new bars (default 10)
  --api <url>         Hyperliquid's address (default: the main network, or the test network for "mode": "testnet")
  --key <file>        the bot's own trading key, for "mode": "testnet" (default: cabbge-bot-key.json beside the settings;
                      made on the first run, readable only by you; it can trade but never withdraw)
  --signal-token <t>  for "source": "signals": the secret every alert carries (default: CABBGE_SIGNAL_TOKEN, or one
                      made on the first run and kept in cabbge-signal-token.txt beside the settings)

  node cabbge-bot.mjs --settings bot-settings.json --backtest [options]
                      tests the settings on recorded Hyperliquid prices and stops. No status address, no orders.
  --interval <i>      1m, 5m, 15m, 1h or 4h (default: the settings' own, or 1h)
  --bars <n>          how many of the latest bars (default: all Hyperliquid keeps, about 5,000; more once the cache has them)
  --sweep "<grid>"    settings to try, such as "lookback=10:60:10 exitLookback=5,10,20 riskPct=0.25,0.5".
                      For a model, any names: each run sends them to it as "params".
  --rank <by>         what "best" means: sharpe (default), sortino, return or profitFactor
  --holdout <share>   keep the latest share of the prices back, such as 30%, and judge the best setting on it
  --folds <n>         walk forward: split the latest half into n parts, pick on everything before each, trade it
  --capacity <list>   run the best setting again with the account and every dollar limit that many times
                      larger, such as 10,100, to see where the cost of size eats the result
  --out <file>        the whole report as JSON (default: cabbge-backtest.json beside the settings)
  --trades <file>     the trades as CSV (default: cabbge-backtest-trades.csv beside the settings)
  --cache <dir>       where prices and funding are kept between runs (default: cabbge-prices beside the settings);
                      the history grows past Hyperliquid's 5,000 bars each time it runs. --no-cache to skip it.

  node cabbge-bot.mjs --settings bot-settings.json --drift [--status <url>]
                      does the live run match its backtest? Reads the running bot's own trades, backtests the same
                      settings over exactly the bars it has lived through, and lays the two side by side.

  node cabbge-bot.mjs --data BTC,ETH [--interval 1h] [--bars <n>] [--out <folder>]
                      prices and hourly funding as CSV files, for research in any tool. Free, no account. Kept
                      between runs, so the history grows past the 5,000 bars Hyperliquid gives at once.

  node cabbge-bot.mjs --outcomes [--out cabbge-outcomes.csv]
                      Hyperliquid's open price outcomes (yes-or-no markets) as one CSV: level, time, the market's
                      chance, a plain model's, and the gap between them. Free, no account. Reads only.

  node cabbge-bot.mjs --record-outcomes <folder> [--every <seconds>] [--once]
                      keeps Hyperliquid's outcome markets while they trade, because Hyperliquid keeps none of their
                      prices once they settle: every 5 minutes (--every 300) each open outcome's best bid and offer,
                      the price it settles on and the yardstick's chance; about hourly its trades; and each result.
                      Plain CSV files in the folder. Stop it and start it again and it carries on. --once takes one
                      snapshot and stops, for a schedule (cron) to run. Reads public data only; it cannot trade.

  node cabbge-bot.mjs --init-recorder <folder>
                      makes a folder for a GitHub repository that records Hyperliquid's outcome markets by itself:
                      this runner, and a workflow that takes a snapshot, commits it, and starts the next run 5 minutes
                      on, writing what the record says about hourly. No key and no secret, so it can be public.

  node cabbge-bot.mjs --outcomes-report <folder> [--edge <points>] [--stake <usd>] [--out <file>]
                      what a recording says: how well the market's prices, and the yardstick, called the results
                      15 minutes, 1, 6 and 24 hours before the end (Brier scores, and how often each chance came
                      true), and whether buying the side the yardstick called --edge points cheap (default 5), at the
                      best offer, --stake dollars a time (default 10), after every fee, would have paid. Its ranges
                      count outcomes that move together as one event.

  node cabbge-bot.mjs --settings bot-settings.json --bot-check
                      the bot's own first real order, on the test network only ("mode": "testnet"): one tiny buy
                      that can only rest, at half the price, sent with the bot's key, read back, cancelled, and
                      checked gone. Says each step in words. Run it once before any test-network run.

  node cabbge-bot.mjs --statement <wallet> [--days 30]
                      what a wallet paid to trade, from Hyperliquid's public record: how much rested and how much
                      took, the fees on each, what resting saved, and what front ends were paid. No key, any wallet.

  node cabbge-bot.mjs --check-data [--coin BTC]
                      checks what the backtests assume about Hyperliquid's data (bars kept, volume units,
                      funding records) against Hyperliquid itself, and says in numbers what it found. Run it first.

  node cabbge-bot.mjs --mcp [--status <url>] [--settings bot-settings.json] [--outcomes-folder <folder>]
                      lets an AI assistant on this machine (Claude Desktop, Cursor...) read the running bot over MCP.
                      It cannot trade. --status defaults to http://127.0.0.1:8790/status. With --settings it can also
                      backtest those settings (sweeps, held-back prices, walking forward), which places no orders.
                      It can always read Hyperliquid's open outcome markets; with --outcomes-folder, also the report
                      of the recording kept there.
  --allow-control     (when starting the bot) lets an assistant stop this bot, start it again and, with pretend
                      money only, deploy a strategy to it.
  --operate           (with --mcp --settings) gives the assistant bot_stop and bot_resume, and bot_deploy: a strategy
                      it has backtested, put in a pretend-money bot's hands. Never the test network or real money.

  node cabbge-bot.mjs --init my-strategy
                      makes a folder to keep in your own git repository: starter settings, this runner, a .gitignore
                      that keeps the bot's key and tokens out, and a GitHub workflow that backtests on every push.

  node cabbge-bot.mjs --guard cabbge-guard.json [--key <file>] [--poll <seconds>] [--state <file>]
                      holds your rules on the account itself, whoever placed the trade: Cabbge, Hyperliquid's own
                      site, a phone, another bot. The file comes from Cabbge's Rules screen. With "act": false it
                      watches and tells you (no key needed, any account). With "act": true it cancels entries, closes
                      or trims positions and adds missing stops with its own trading key: on the test network only in
                      this build. It never opens a trade and never moves money.

Messages to your phone, set as environment variables before starting it:
  CABBGE_TELEGRAM_TOKEN and CABBGE_TELEGRAM_CHAT, CABBGE_DISCORD_WEBHOOK, CABBGE_SLACK_WEBHOOK, CABBGE_WEBHOOK_URL

With "mode": "pretend" (the default) it trades pretend money. With "mode": "testnet" it trades your own
test-network account. A test-network run that reaches 24 hours, 3 closed trades and has its orders accepted is
recorded as passed (cabbge-bot-passed.json): the stage a bot must clear, with the same strategy and limits, before
"mode": "mainnet" starts. It is your bot: "skipTestNetwork": "I am putting this bot on real money without a
test-network run" in the settings skips that stage. Real money is switched off in this build.

A strategy that manages its own risk: "freeHand": true in the settings' limits lets a model send plain orders
("kind": "order") with no stop, sized by itself, and move its stops either way. The daily and drawdown stops,
the markets, the position count, orders a minute and "maxLeverage" (if set) still hold. See examples/free_model.py.`;
function botKey(path, say) {
  if (existsSync(path)) {
    const k = JSON.parse(readFileSync(path, "utf8"));
    if (!/^0x[0-9a-fA-F]{64}$/.test(k.privateKey ?? "")) throw new Error(`${path} does not hold a key. Move it aside to make a new one.`);
    return privateKeyToAccount(k.privateKey);
  }
  const privateKey = generatePrivateKey();
  writeFileSync(path, JSON.stringify({ privateKey, note: "Cabbge bot's trading key. Keep it private. It can trade the account that approved it, never withdraw." }), { mode: 384 });
  chmodSync(path, 384);
  const account = privateKeyToAccount(privateKey);
  say(`Made the bot's trading key in ${path}. Its address: ${account.address}`);
  return account;
}
function secretFrom(given, path, what, say) {
  if (given) {
    if (given.length < 16) throw new Error(`The ${what} must be at least 16 characters.`);
    return given;
  }
  if (existsSync(path)) return readFileSync(path, "utf8").trim();
  const made = randomBytes2(18).toString("base64url");
  writeFileSync(path, made, { mode: 384 });
  chmodSync(path, 384);
  say(`Made a ${what} in ${path}.`);
  return made;
}
function signalTokenFrom(given, path, say) {
  const token = given ?? process.env.CABBGE_SIGNAL_TOKEN;
  if (token) {
    if (token.length < 16) throw new Error("The signal token must be at least 16 characters.");
    return token;
  }
  if (existsSync(path)) return readFileSync(path, "utf8").trim();
  const made = randomBytes2(18).toString("base64url");
  writeFileSync(path, made, { mode: 384 });
  chmodSync(path, 384);
  say(`Made a signal token in ${path}.`);
  return made;
}
var files = {
  read: (path) => existsSync(path) ? readFileSync(path, "utf8") : null,
  write: (path, text2) => {
    writeFileSync(`${path}.tmp`, text2);
    renameSync(`${path}.tmp`, path);
  },
  append: (path, text2) => appendFileSync(path, text2)
};
function alive(pid) {
  try {
    process.kill(pid, 0);
    return true;
  } catch (e) {
    return e.code === "EPERM";
  }
}
function reason(e) {
  const cause = e?.cause;
  const code = cause?.code ?? "";
  const words = { ECONNREFUSED: "connection refused", ENOTFOUND: "address not found; is this machine online?", ETIMEDOUT: "timed out", ECONNRESET: "connection dropped", EAI_AGAIN: "address not found; is this machine online?", UND_ERR_CONNECT_TIMEOUT: "timed out", UND_ERR_SOCKET: "connection dropped" };
  if (words[code]) return words[code];
  const message = e instanceof Error ? e.message : String(e);
  return /aborted|timeout/i.test(message) ? "no answer in 3 seconds" : cause?.message || message;
}
var unreachable = (e) => e instanceof Error && (/fetch failed|network|socket|ECONN|ENOTFOUND|ETIMEDOUT|EAI_AGAIN/i.test(e.message) || /^HTTP (429|5\d\d)/.test(e.message) || Boolean(e.cause));
async function main() {
  const { values } = parseArgs({
    options: {
      settings: { type: "string" },
      state: { type: "string" },
      log: { type: "string" },
      port: { type: "string", default: "8790" },
      host: { type: "string", default: "127.0.0.1" },
      origin: { type: "string", multiple: true, default: [] },
      resume: { type: "boolean", default: false },
      poll: { type: "string", default: "10" },
      api: { type: "string" },
      key: { type: "string" },
      "signal-token": { type: "string" },
      mcp: { type: "boolean", default: false },
      operate: { type: "boolean", default: false },
      "allow-control": { type: "boolean", default: false },
      backtest: { type: "boolean", default: false },
      interval: { type: "string" },
      bars: { type: "string" },
      sweep: { type: "string" },
      rank: { type: "string", default: "sharpe" },
      holdout: { type: "string" },
      folds: { type: "string" },
      out: { type: "string" },
      trades: { type: "string" },
      cache: { type: "string" },
      "no-cache": { type: "boolean", default: false },
      capacity: { type: "string" },
      "check-data": { type: "boolean", default: false },
      guard: { type: "string" },
      init: { type: "string" },
      "init-recorder": { type: "string" },
      statement: { type: "string" },
      days: { type: "string", default: "30" },
      drift: { type: "boolean", default: false },
      "bot-check": { type: "boolean", default: false },
      data: { type: "string" },
      outcomes: { type: "boolean" },
      "record-outcomes": { type: "string" },
      "outcomes-report": { type: "string" },
      "outcomes-folder": { type: "string" },
      every: { type: "string", default: "300" },
      once: { type: "boolean", default: false },
      edge: { type: "string", default: "5" },
      stake: { type: "string", default: "10" },
      coin: { type: "string", default: "BTC" },
      status: { type: "string", default: "http://127.0.0.1:8790/status" },
      help: { type: "boolean", short: "h", default: false },
      version: { type: "boolean", short: "v", default: false }
    }
  });
  if (values.version) {
    console.log(`cabbge-bot ${VERSION}`);
    return;
  }
  if (values["check-data"]) {
    const checks = await checkData(createFetcher(values.api ?? "https://api.hyperliquid.xyz"), { coin: values.coin });
    console.log(describeChecks(checks));
    process.exit(checks.every((c) => c.ok) ? 0 : 1);
  }
  if (values.mcp) {
    if (values.operate && !values.settings) throw new Error("--operate needs --settings too: the control token is kept beside the settings file (cabbge-control-token.txt), made when the bot is started with --allow-control.");
    const api2 = values.api ?? "https://api.hyperliquid.xyz";
    const folder = values["outcomes-folder"] ? resolve(values["outcomes-folder"]) : null;
    if (folder && !existsSync(folder)) throw new Error(`There is no recording at ${folder}. Start one with: node cabbge-bot.mjs --record-outcomes ${values["outcomes-folder"]}`);
    const post = createFetcher(api2);
    serveStdio(
      values.status,
      values.settings ? mcpBacktest(resolve(values.settings), api2) : void 0,
      values.operate ? mcpOperate(values.status, join(dirname(resolve(values.settings)), "cabbge-control-token.txt")) : void 0,
      {
        now: (args) => outcomesNow(post, Date.now(), args),
        record: folder ? async (args) => recordForTool(outcomeReport(recordingIn(folder), reportSettings(args.edge, args.stake))) : void 0
      }
    );
    return;
  }
  if (values.help) {
    console.log(HELP);
    return;
  }
  if (values.guard) {
    await guardCommand(values);
    return;
  }
  if (values.init) {
    initCommand(resolve(values.init));
    return;
  }
  if (values["init-recorder"]) {
    initRecorderCommand(resolve(values["init-recorder"]));
    return;
  }
  if (values.outcomes) {
    await outcomesCommand(values);
    return;
  }
  if (values["record-outcomes"]) {
    await recordCommand(values);
    return;
  }
  if (values["outcomes-report"]) {
    reportCommand(values);
    return;
  }
  if (values.data) {
    await dataCommand(values);
    return;
  }
  if (values.statement) {
    const wallet = values.statement;
    if (!/^0x[0-9a-fA-F]{40}$/.test(wallet)) throw new Error("--statement takes a wallet address: 0x and 40 characters.");
    const days = Math.min(90, Math.max(1, Number(values.days) || 30));
    const now = Date.now();
    const { fills, truncated } = await fetchFills(createFetcher(values.api ?? "https://api.hyperliquid.xyz"), wallet, now - days * 864e5, now, 6);
    console.log(`What ${wallet.slice(0, 6)}\u2026${wallet.slice(-4)} paid to trade, last ${days} days:`);
    for (const line of describeSavings(savings(fills, now - days * 864e5, now), true)) console.log(`  ${line}`);
    if (truncated) console.log("  This wallet trades too often for the whole period to be read: the figures cover its earliest 12,000 fills in it.");
    return;
  }
  if (!values.settings) {
    console.error(
      `${values.backtest ? "A backtest" : "The bot"} needs a settings file: add --settings bot-settings.json
Get the file from Cabbge's Bot screen (under "Keep it running on your machine": Download bot-settings.json), and save it beside this one.
Every option: node cabbge-bot.mjs --help. To check Hyperliquid's data first, with no file: node cabbge-bot.mjs --check-data`
    );
    process.exit(1);
  }
  const settingsPath = resolve(values.settings);
  const text2 = files.read(settingsPath);
  if (text2 == null) throw new Error(`There is no file at ${settingsPath}. Get it from Cabbge's Bot screen (under "Keep it running on your machine": Download bot-settings.json) and save it there.`);
  let raw;
  try {
    raw = JSON.parse(text2);
  } catch {
    throw new Error(`${settingsPath} is not JSON. Copy it again from the Bot screen.`);
  }
  const parsed = parseSettings(raw);
  if (!parsed.settings) throw new Error(`The settings file has problems:
- ${parsed.problems.join("\n- ")}`);
  const dir = dirname(settingsPath);
  const say = (line) => console.log(line);
  if (values.backtest) {
    await backtestCommand(values, parsed.settings, dir, say);
    return;
  }
  if (values.drift) {
    await driftCommand(values, parsed.settings, dir, say);
    return;
  }
  if (values["bot-check"]) {
    if (parsed.settings.mode !== "testnet") throw new Error('--bot-check sends one tiny order that cannot fill, on the test network only. Set "mode": "testnet" and "wallet" in the settings file first.');
    const key2 = botKey(resolve(values.key ?? join(dir, "cabbge-bot-key.json")), say);
    const builder = (() => {
      try {
        return builderFor("testnet");
      } catch {
        return null;
      }
    })();
    const steps = await botCheck({ post: createFetcher(values.api ?? "https://api.hyperliquid-testnet.xyz"), key: key2, wallet: parsed.settings.wallet, coin: parsed.settings.limits.markets[0], builder });
    const text3 = describeCheck(steps);
    say(text3);
    files.write(join(dir, "cabbge-bot-check.txt"), `cabbge-bot ${VERSION}, ${(/* @__PURE__ */ new Date()).toISOString()}
${text3.replace(/0x[0-9a-fA-F]{40}/g, (a) => `${a.slice(0, 6)}\u2026${a.slice(-4)}`)}
`);
    say(`Saved, with the addresses shortened, in ${join(dir, "cabbge-bot-check.txt")}.`);
    process.exit(checkPassed(steps) ? 0 : 1);
  }
  const live = parsed.settings.mode === "testnet" || parsed.settings.mode === "mainnet";
  const api = values.api ?? (parsed.settings.mode === "testnet" ? "https://api.hyperliquid-testnet.xyz" : "https://api.hyperliquid.xyz");
  const key = live ? botKey(resolve(values.key ?? join(dir, "cabbge-bot-key.json")), say) : void 0;
  const { channels, problems } = channelsFrom(process.env);
  for (const p of problems) say(`Messages: ${p}`);
  const notifier = new Notifier({ channels, say });
  const signalToken = parsed.settings.source === "signals" ? signalTokenFrom(values["signal-token"], join(dir, "cabbge-signal-token.txt"), say) : void 0;
  const runner = new Runner({
    notifier,
    signalToken,
    settings: parsed.settings,
    post: createFetcher(api),
    key,
    files,
    statePath: resolve(values.state ?? join(dir, "cabbge-bot-state.json")),
    logPath: resolve(values.log ?? join(dir, "cabbge-bot-log.jsonl")),
    passedPath: join(dir, "cabbge-bot-passed.json"),
    settingsPath: values["allow-control"] ? settingsPath : void 0,
    controlToken: values["allow-control"] ? secretFrom(process.env.CABBGE_CONTROL_TOKEN, join(dir, "cabbge-control-token.txt"), "control token", say) : void 0,
    say
  });
  const statePath = resolve(values.state ?? join(dir, "cabbge-bot-state.json"));
  const lockPath = `${statePath}.lock`;
  const [other, beat] = (files.read(lockPath) ?? "").split(" ").map(Number);
  if (other > 0 && other !== process.pid && alive(other) && Date.now() - (beat || 0) < 12e4) {
    throw new Error(`This bot is already running (process ${other}) on the saved run at ${statePath}. Stop that one first (Ctrl-C in its window), or give this one its own --state, --log and --port.`);
  }
  const port = Number(values.port);
  const origins = [...DEFAULT_ORIGINS, ...values.origin];
  const host = values.host;
  const local = ["127.0.0.1", "localhost", "::1"].includes(host);
  const statusToken = local ? void 0 : secretFrom(process.env.CABBGE_STATUS_TOKEN, join(dir, "cabbge-status-token.txt"), "status token", say);
  const server = statusServer({ runner, origins, token: statusToken });
  await new Promise((done, fail) => {
    server.once(
      "error",
      (e) => fail(e.code === "EADDRINUSE" ? new Error(`Port ${port} is already in use on this machine, most likely by another Cabbge bot. Stop that one, or start this one with another --port (and its own --state and --log).`) : e)
    );
    server.listen(port, host, () => done());
  });
  const lock = () => files.write(lockPath, `${process.pid} ${Date.now()}`);
  lock();
  setInterval(lock, 2e4).unref();
  const unlock = () => {
    try {
      if (Number((files.read(lockPath) ?? "").split(" ")[0]) === process.pid) unlinkSync(lockPath);
    } catch {
    }
  };
  process.on("exit", unlock);
  for (let tries = 0; ; tries++) {
    try {
      await runner.start();
      break;
    } catch (e) {
      if (!unreachable(e)) {
        server.close();
        unlock();
        throw e;
      }
      if (tries % 6 === 0) say(`Could not reach Hyperliquid at ${api} (${reason(e)}). Nothing has started. Trying again every 10 seconds; Ctrl-C to stop.`);
      await new Promise((r) => setTimeout(r, 1e4));
    }
  }
  if (values.resume && runner.resume()) say("Started again, as asked (--resume).");
  if (parsed.settings.source === "model") {
    const url = parsed.settings.model.url;
    try {
      await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: "{}", signal: AbortSignal.timeout(3e3) });
    } catch (e) {
      say(`Your model at ${url} is not answering (${reason(e)}). The bot is running; on every bar the model does not answer in time, nothing is sent.`);
    }
  }
  const address = server.address();
  const actualPort = typeof address === "object" && address ? address.port : port;
  say(local ? `Status for the Bot screen: http://127.0.0.1:${actualPort}/status` : `Status, from anywhere that can reach this machine: http://<this machine's address>:${actualPort}/status?token=${statusToken}
A browser on cabbge.com reads it only over https: put a tunnel or a proxy in front (deploy/README.md).`);
  if (values["allow-control"]) say(`Control is on: an assistant started with --mcp --operate --settings <this file> can stop this bot and start it again${parsed.settings.mode == null || parsed.settings.mode === "pretend" ? ", and deploy a strategy it has tested to this pretend-money run" : ""}. It cannot change the limits, the rules or the account.`);
  if (signalToken) say(`Signals: POST alerts to http://127.0.0.1:${actualPort}/signal with "token": "${signalToken}" in the message. From TradingView, put a tunnel in front of it (see the Bot screen).`);
  say(channels.length ? `Messages go to ${channels.map((c) => c.name).join(" and ")}.` : "No messages to your phone: set CABBGE_TELEGRAM_TOKEN and CABBGE_TELEGRAM_CHAT, or CABBGE_DISCORD_WEBHOOK, to get them.");
  say(parsed.settings.mode === "mainnet" ? "Real money: real orders on Hyperliquid, from the account that approved this bot's key. Ctrl-C stops it; its open positions and stops stay on the exchange." : live ? "Test network: real orders on Hyperliquid's test network, with test money. Ctrl-C stops it; starting it again picks up where it left off." : "Pretend money only: no real orders are sent. Ctrl-C stops it; starting it again picks up where it left off.");
  await runner.poll();
  const timer = setInterval(() => void runner.poll(), Math.max(2, Number(values.poll)) * 1e3);
  const quit = () => {
    clearInterval(timer);
    runner.stop();
    server.close();
    say("Stopped and saved.");
    void Promise.race([notifier.pending, new Promise((r) => setTimeout(r, 2e3))]).then(() => process.exit(0));
  };
  process.on("SIGINT", quit);
  process.on("SIGTERM", quit);
}
function initFolder(dir, scaffolded, next) {
  const made = [];
  const kept = [];
  const put = (name, text2) => {
    const path = join(dir, name);
    if (existsSync(path)) return void kept.push(name);
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, text2);
    made.push(name);
  };
  for (const [name, text2] of Object.entries(scaffolded)) put(name, text2);
  const self = process.argv[1];
  if (self && existsSync(self) && resolve(self) !== join(dir, "cabbge-bot.mjs")) put("cabbge-bot.mjs", readFileSync(self));
  console.log(`${dir}:`);
  if (made.length) console.log(`  made ${made.join(", ")}`);
  if (kept.length) console.log(`  left as they were (already there): ${kept.join(", ")}`);
  for (const line of next) console.log(line);
}
function initCommand(dir) {
  initFolder(dir, scaffold(VERSION), ['Next: cd there, "git init", and try: node cabbge-bot.mjs --settings bot-settings.json --backtest --holdout 30%', "The .gitignore keeps the bot's key and tokens out of the repository. Keep it that way."]);
}
function initRecorderCommand(dir) {
  initFolder(dir, recorderScaffold(VERSION), [
    'Next: cd there, "git init", commit, and push it to a new GitHub repository, then start the "Record outcomes" workflow once from its Actions tab.',
    "Each run takes a snapshot, commits it to data/, and starts the next run 5 minutes on. To stop it, disable the workflow there.",
    "It holds no key and no secret: public data only, so the repository can be public, which also keeps GitHub's minutes free.",
    "To try one snapshot here first: node cabbge-bot.mjs --record-outcomes data --once"
  ]);
}
async function guardCommand(values) {
  const path = resolve(values.guard);
  const text2 = files.read(path);
  if (text2 == null) throw new Error(`There is no file at ${path}. Get it from Cabbge's Rules screen (under "Hold them everywhere": Download cabbge-guard.json) and save it there.`);
  let raw;
  try {
    raw = JSON.parse(text2);
  } catch {
    throw new Error(`${path} is not JSON. Download it again from the Rules screen.`);
  }
  const parsed = parseGuardSettings(raw);
  if (!parsed.settings) throw new Error(`The guard's file has problems:
- ${parsed.problems.join("\n- ")}`);
  const s = parsed.settings;
  const dir = dirname(path);
  const say = (line) => console.log(line);
  const api = values.api ?? (s.network === "testnet" ? "https://api.hyperliquid-testnet.xyz" : "https://api.hyperliquid.xyz");
  const key = s.act ? botKey(resolve(values.key ?? join(dir, "cabbge-bot-key.json")), say) : void 0;
  const { channels, problems } = channelsFrom(process.env);
  for (const p of problems) say(`Messages: ${p}`);
  const notifier = new Notifier({ channels, say, name: "Cabbge guard" });
  const runner = new GuardRunner({ settings: s, post: createFetcher(api), key, files, statePath: resolve(values.state ?? join(dir, "cabbge-guard-state.json")), say, notifier });
  for (let tries = 0; ; tries++) {
    try {
      await runner.start();
      break;
    } catch (e) {
      if (!unreachable(e)) throw e;
      if (tries % 6 === 0) say(`Could not reach Hyperliquid at ${api} (${reason(e)}). Nothing has started. Trying again every 10 seconds; Ctrl-C to stop.`);
      await new Promise((r) => setTimeout(r, 1e4));
    }
  }
  say(channels.length ? `Messages go to ${channels.map((c) => c.name).join(" and ")}.` : "No messages to your phone: set CABBGE_TELEGRAM_TOKEN and CABBGE_TELEGRAM_CHAT, or CABBGE_DISCORD_WEBHOOK, to get them.");
  let quiet = 0;
  const look = async () => {
    try {
      await runner.look();
      if (quiet) say("Hyperliquid is answering again.");
      quiet = 0;
    } catch (e) {
      if (quiet++ === 0) say(`Could not read the account (${reason(e)}). The guard keeps trying; while it cannot read, it cannot act.`);
    }
  };
  await look();
  const every = Math.max(5, Number(values.poll === "10" ? 15 : values.poll)) * 1e3;
  const timer = setInterval(() => void look(), every);
  const quit = () => {
    clearInterval(timer);
    say("The guard has stopped. Your rules are no longer held outside Cabbge until it is started again.");
    void Promise.race([notifier.pending, new Promise((r) => setTimeout(r, 2e3))]).then(() => process.exit(0));
  };
  process.on("SIGINT", quit);
  process.on("SIGTERM", quit);
}
function mcpOperate(statusUrl, tokenPath) {
  return async (action, payload) => {
    const token = files.read(tokenPath)?.trim() ?? process.env.CABBGE_CONTROL_TOKEN;
    if (!token) throw new Error(`there is no control token at ${tokenPath}. Start the bot with --allow-control first.`);
    const res = await fetch(statusUrl.replace(/\/status(\?.*)?$/, "/control"), { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action, token, ...payload }), signal: AbortSignal.timeout(2e4) });
    const body = await res.json().catch(() => null);
    if (!res.ok) throw new Error(body?.message ?? `status ${res.status}`);
    return body?.message ?? "Done.";
  };
}
function mcpBacktest(settingsPath, api) {
  return async (a) => {
    const parsed = parseSettings(JSON.parse(files.read(settingsPath) ?? "null"));
    if (!parsed.settings) throw new Error(`The settings file ${settingsPath} has problems: ${parsed.problems.join(" ")}`);
    const { settings, words } = withStrategy(parsed.settings, a.strategy, a.formulas);
    const cacheDir = join(dirname(settingsPath), "cabbge-prices");
    mkdirSync(cacheDir, { recursive: true });
    const { report } = await runBacktest({ settings, post: createFetcher(api), ...readBacktestArgs(a), cache: { files, dir: cacheDir } });
    const { runs, ...rest } = report;
    return { text: `${words ? `Tested, not saved: ${words}

` : ""}${describeReport(report)}`, data: { ...rest, ...words ? { strategy: settings.source === "formula" ? settings.formula : settings.recipe, strategyInWords: words } : {}, runs: runs.slice(0, 20) } };
  };
}
async function dataCommand(values) {
  const coins = String(values.data).split(",").map((c) => c.trim()).filter(Boolean);
  const interval = values.interval ?? "1h";
  if (!(interval in BOT_INTERVALS)) throw new Error(`--interval must be one of ${Object.keys(BOT_INTERVALS).join(", ")}.`);
  const dir = resolve(values.out ?? ".");
  mkdirSync(dir, { recursive: true });
  const cacheDir = values["no-cache"] ? null : resolve(values.cache ?? join(dir, "cabbge-prices"));
  if (cacheDir) mkdirSync(cacheDir, { recursive: true });
  const say = (line) => console.log(line);
  const tables2 = await exportData({ post: createFetcher(values.api ?? "https://api.hyperliquid.xyz"), cache: cacheDir ? { files, dir: cacheDir } : void 0, say }, coins, interval, values.bars ? Number(values.bars) : void 0);
  for (const t of tables2) {
    const path = join(dir, `${t.coin.replace(/[^A-Za-z0-9_-]/g, "_")}-${interval}.csv`);
    files.write(path, t.csv);
    say(`${t.rows.toLocaleString("en-US")} bars: ${path}`);
  }
  say(cacheDir ? "Run it again later and the files grow: the history is kept, and Hyperliquid's newer bars are added to it." : "");
}
async function outcomesCommand(values) {
  const rows = await researchTable(createFetcher(values.api ?? "https://api.hyperliquid.xyz"), Date.now());
  const path = resolve(values.out ?? "cabbge-outcomes.csv");
  files.write(path, outcomesCsv(rows));
  const priced = rows.filter((r) => r.edge !== null);
  console.log(`${rows.length.toLocaleString("en-US")} open price outcomes on Hyperliquid, ${priced.length.toLocaleString("en-US")} with a market price and a yardstick: ${path}`);
  for (const r of [...priced].sort((a, b) => Math.abs(b.edge) - Math.abs(a.edge)).slice(0, 5)) {
    console.log(`  ${r.title}: market ${(r.market * 100).toFixed(1)}%, yardstick ${(r.fair * 100).toFixed(1)}%`);
  }
  console.log("The yardstick is a driftless walk at the last week's volatility. It knows nothing of news, funding or the settling window: a gap is a question, not a trade.");
}
function recordingIn(dir) {
  const days = readdirSync(dir).filter(isQuotesFile).sort();
  return {
    outcomes: files.read(join(dir, RECORD_FILES.outcomes)),
    settled: files.read(join(dir, RECORD_FILES.settled)),
    quotes: function* () {
      for (const name of days) yield readFileSync(join(dir, name), "utf8");
    }()
  };
}
function reportSettings(edge, stake) {
  const e = Number(edge ?? 5);
  const s = Number(stake ?? 10);
  if (!(e > 0 && e < 50)) throw new Error("The edge is in points of chance, more than 0 and under 50, such as 5.");
  if (!(s >= 1 && s <= 1e5)) throw new Error("The stake is the dollars of each trade, from 1 to 100,000, such as 10.");
  return { edge: e / 100, stake: s };
}
async function recordCommand(values) {
  const dir = resolve(String(values["record-outcomes"]));
  const seconds = Number(values.every);
  if (!(seconds >= 60 && seconds <= 86400)) throw new Error("--every takes the seconds between snapshots, from 60 (one a minute) to 86400 (one a day). The default is 300.");
  const every = Math.round(seconds) * 1e3;
  mkdirSync(dir, { recursive: true });
  const recorder = new OutcomeRecorder({ post: createFetcher(values.api ?? "https://api.hyperliquid.xyz"), files, dir, join, exists: existsSync, every });
  const { outcomes, settled } = recorder.carried;
  const minutes = every / 6e4;
  console.log(
    `Recording Hyperliquid's outcome markets into ${dir}${values.once ? ": one snapshot" : `, every ${minutes === 1 ? "minute" : `${Number(minutes.toFixed(2))} minutes`}`}.` + (outcomes ? ` Carrying on from ${outcomes.toLocaleString("en-US")} outcomes and ${settled.toLocaleString("en-US")} results already kept.` : "") + ` It reads public prices only and cannot trade.${values.once ? "" : " Ctrl-C stops it; starting it again carries on."}`
  );
  console.log(describeTick(await recorder.tick()));
  if (values.once) return;
  for (; ; ) {
    await new Promise((done) => setTimeout(done, every - Date.now() % every));
    try {
      console.log(describeTick(await recorder.tick()));
    } catch (e) {
      console.log(`${(/* @__PURE__ */ new Date()).toISOString().slice(11, 16)} UTC: not recorded (${reason(e)}). Trying again at the next snapshot.`);
    }
  }
}
function reportCommand(values) {
  const given = String(values["outcomes-report"]);
  const dir = resolve(given);
  if (!existsSync(dir)) throw new Error(`There is no recording at ${dir}. Start one with: node cabbge-bot.mjs --record-outcomes ${given}`);
  const report = outcomeReport(recordingIn(dir), reportSettings(values.edge, values.stake));
  console.log(describeOutcomeReport(report));
  if (!report.snapshots) return;
  const named = values.out ?? join(given, "report.json");
  files.write(resolve(named), JSON.stringify(report, null, 2));
  console.log(`
The whole report, with every trade of the gap rule: ${named}`);
}
async function driftCommand(values, settings, dir, say) {
  const statusUrl = values.status;
  let status;
  try {
    const res = await fetch(statusUrl, { signal: AbortSignal.timeout(5e3) });
    if (!res.ok) throw new Error(`status ${res.status}`);
    status = await res.json();
  } catch (e) {
    throw new Error(`The bot is not answering at ${statusUrl} (${reason(e)}). --drift compares a running bot with its backtest: start the bot first, or give its address with --status.`);
  }
  const interval = status.interval;
  const barMs = BOT_INTERVALS[interval] * 6e4;
  const { from, to } = status.summary;
  const bars = Math.max(120, Math.ceil((to - from) / barMs) + 2);
  const cacheDir = values["no-cache"] ? null : resolve(values.cache ?? join(dir, "cabbge-prices"));
  if (cacheDir) mkdirSync(cacheDir, { recursive: true });
  const api = values.api ?? "https://api.hyperliquid.xyz";
  const { trades } = await runBacktest({ settings, post: createFetcher(api), interval, bars, now: to + barMs, cache: cacheDir ? { files, dir: cacheDir } : void 0 });
  const drift = compareTrades(status.summary.trades, trades, barMs, from, to);
  const mode = settings.mode === "mainnet" ? "real-money" : settings.mode === "testnet" ? "test-network" : "pretend-money";
  say(describeDrift(drift, mode));
  files.write(resolve(values.out ?? join(dir, "cabbge-drift.json")), JSON.stringify(drift, null, 2));
}
async function backtestCommand(values, settings, dir, say) {
  const args = readBacktestArgs({ interval: values.interval, bars: values.bars, sweep: values.sweep, holdout: values.holdout, folds: values.folds, rankBy: values.rank, capacity: values.capacity });
  const cacheDir = values["no-cache"] ? null : resolve(values.cache ?? join(dir, "cabbge-prices"));
  if (cacheDir) mkdirSync(cacheDir, { recursive: true });
  const api = values.api ?? "https://api.hyperliquid.xyz";
  const started = Date.now();
  let saidAt = 0;
  limiterFor(api).onWait = (ms) => {
    if (ms < 3e3 || Date.now() - saidAt < 5e3) return;
    saidAt = Date.now();
    say(`Hyperliquid limits how much history can be read each minute. Waiting ${Math.ceil(ms / 1e3)} seconds before reading the rest.`);
  };
  const { report, trades } = await runBacktest({ settings, post: createFetcher(api), ...args, cache: cacheDir ? { files, dir: cacheDir } : void 0, say });
  const outPath = resolve(values.out ?? join(dir, "cabbge-backtest.json"));
  const tradesPath = resolve(values.trades ?? join(dir, "cabbge-backtest-trades.csv"));
  files.write(outPath, JSON.stringify(report, null, 2));
  files.write(tradesPath, tradesCsv(trades));
  say("");
  say(describeReport(report));
  say("");
  say(`Report: ${outPath}`);
  say(`Trades (${report.outOfSample ? "on the held-back prices" : "of the best setting"}): ${tradesPath}`);
  say(`Took ${Math.round((Date.now() - started) / 1e3)} seconds. Recorded prices are not the future: run the best setting with pretend money before anything else.`);
}
main().catch((e) => {
  let message = e instanceof Error ? e.message : String(e);
  if (/^fetch failed$/i.test(message)) {
    message = `Hyperliquid could not be reached (${reason(e)}). Check that this machine is online and that its network allows api.hyperliquid.xyz, then run the same command again. Nothing was started or changed.`;
  }
  console.error(/^(Unknown option|Option '|Unexpected argument)/.test(message) ? `${message.split("\n")[0].replace(/\. To specify.*$/, ".")}
Every option: node cabbge-bot.mjs --help` : message);
  process.exit(1);
});
/*! Bundled license information:

@noble/hashes/esm/utils.js:
  (*! noble-hashes - MIT License (c) 2022 Paul Miller (paulmillr.com) *)

@noble/curves/esm/abstract/utils.js:
  (*! noble-curves - MIT License (c) 2022 Paul Miller (paulmillr.com) *)

@noble/curves/esm/abstract/modular.js:
  (*! noble-curves - MIT License (c) 2022 Paul Miller (paulmillr.com) *)

@noble/curves/esm/abstract/curve.js:
  (*! noble-curves - MIT License (c) 2022 Paul Miller (paulmillr.com) *)

@noble/curves/esm/abstract/weierstrass.js:
  (*! noble-curves - MIT License (c) 2022 Paul Miller (paulmillr.com) *)

@noble/curves/esm/_shortw_utils.js:
  (*! noble-curves - MIT License (c) 2022 Paul Miller (paulmillr.com) *)

@noble/curves/esm/secp256k1.js:
  (*! noble-curves - MIT License (c) 2022 Paul Miller (paulmillr.com) *)

@noble/hashes/esm/utils.js:
  (*! noble-hashes - MIT License (c) 2022 Paul Miller (paulmillr.com) *)
*/

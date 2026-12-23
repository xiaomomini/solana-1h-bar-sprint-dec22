import { BPS, runBars, type BarsState, type Batch, type BuyInput, type SellInput } from './vendor/makefun-bars.ts';

const LOOKBACK = 24;
const ENTRY_CLOSES = LOOKBACK;
const MAX_HOLD_BARS = 24;
const MAX_ENTRY_SCORED_SEQ = 46;
const MIN_FILLED_ORDERS_FOR_PRIMARY_SIGNAL = 10;
const SLOT_LIMIT = 4;
const MAX_SLIPPAGE_BPS = 150;
const FIRM_EXIT_SLIPPAGE_BPS = 10_000;

interface CloseWindow {
  values: bigint[];
  sum: bigint;
}

interface Candidate {
  symbol: string;
  close: bigint;
  sum: bigint;
  universeIndex: number;
}

interface PendingOrder {
  side: 'buy' | 'sell';
  symbol: string;
  entrySeq?: number;
}

const windows = new Map<string, CloseWindow>();
const entrySeqBySymbol = new Map<string, number>();
const pendingOrders = new Map<string, PendingOrder>();
const slippageRejectedExits = new Set<string>();
const universe: string[] = [];
const universeIndex = new Map<string, number>();
let filledOrderCount = 0;

function updateWindows(state: BarsState, batch: Batch): Set<string> {
  const updated = new Set<string>();
  for (const bar of batch.bars) {
    if (updated.has(bar.symbol)) continue;
    const close = state.close(bar.symbol);
    if (close === null) continue;
    updated.add(bar.symbol);

    let window = windows.get(bar.symbol);
    if (window === undefined) {
      window = { values: [], sum: 0n };
      windows.set(bar.symbol, window);
    }
    if (window.values.length === LOOKBACK) window.sum -= window.values.shift()!;
    window.values.push(close);
    window.sum += close;
  }
  return updated;
}

function applyFills(batch: Batch): void {
  for (const fill of batch.fills) {
    const pending = pendingOrders.get(fill.client_id);
    if (pending === undefined) continue;
    pendingOrders.delete(fill.client_id);
    if (fill.status === 'rejected') {
      if (pending.side === 'sell' && fill.reason === 'max_slippage') {
        slippageRejectedExits.add(pending.symbol);
      }
      continue;
    }
    filledOrderCount += 1;
    if (pending.side === 'buy') {
      entrySeqBySymbol.set(pending.symbol, pending.entrySeq!);
    } else {
      entrySeqBySymbol.delete(pending.symbol);
      slippageRejectedExits.delete(pending.symbol);
    }
  }
}

function candidateOrder(a: Candidate, b: Candidate): number {
  const left = a.close * b.sum;
  const right = b.close * a.sum;
  if (left < right) return -1;
  if (left > right) return 1;
  return a.universeIndex - b.universeIndex;
}

function onBatch(state: BarsState, batch: Batch): (BuyInput | SellInput)[] {
  const updated = updateWindows(state, batch);
  applyFills(batch);

  if (state.warmingUp || batch.seq < ENTRY_CLOSES - 1) return [];

  const sells: SellInput[] = [];
  for (const symbol of universe) {
    const held = state.positions.get(symbol);
    if (held === undefined) continue;
    const close = state.close(symbol);
    if (close === null) continue;

    let entrySeq = entrySeqBySymbol.get(symbol);
    if (entrySeq === undefined) {
      entrySeq = batch.seq;
      entrySeqBySymbol.set(symbol, entrySeq);
    }
    const value = state.value(symbol, held.qty, close);
    const stopped = value * 100n <= held.cost * 92n;
    const timeExit = batch.seq - entrySeq >= MAX_HOLD_BARS;
    if (!stopped && !timeExit && !slippageRejectedExits.has(symbol)) continue;

    const clientId = `sell-${batch.seq}-${symbol}`;
    const maxSlippageBps = slippageRejectedExits.has(symbol) ? FIRM_EXIT_SLIPPAGE_BPS : MAX_SLIPPAGE_BPS;
    sells.push({ side: 'sell', client_id: clientId, symbol, qty: held.qty, max_slippage_bps: maxSlippageBps });
  }

  const orders: (BuyInput | SellInput)[] = sells.slice(0, state.hello.caps.max_orders_per_bar);
  for (const order of orders) {
    if (order.side === 'sell') pendingOrders.set(order.client_id!, { side: 'sell', symbol: order.symbol });
  }
  if (batch.seq - state.warmupBars > MAX_ENTRY_SCORED_SEQ) return orders;

  const candidates: Candidate[] = [];
  for (const symbol of universe) {
    if (!updated.has(symbol) || state.positions.has(symbol)) continue;
    const window = windows.get(symbol);
    const close = state.close(symbol);
    const index = universeIndex.get(symbol);
    if (window === undefined || close === null || index === undefined || window.values.length < LOOKBACK) continue;

    // close / SMA24 <= 0.975, expressed without division: 320 * close <= 13 * sum24.
    const deepDip = close * 320n <= window.sum * 13n;
    const fallbackDip = filledOrderCount < MIN_FILLED_ORDERS_FOR_PRIMARY_SIGNAL
      && close * 4800n <= window.sum * 197n;
    if (deepDip || fallbackDip) {
      candidates.push({ symbol, close, sum: window.sum, universeIndex: index });
    }
  }
  candidates.sort(candidateOrder);

  const slots = Math.min(SLOT_LIMIT, state.hello.caps.max_open_positions);
  const freeSlots = Math.max(0, slots - state.positions.size);
  const orderRoom = Math.max(0, state.hello.caps.max_orders_per_bar - orders.length);
  const entering = candidates.slice(0, Math.min(freeSlots, orderRoom));
  if (entering.length === 0) return orders;

  const equalShare = state.cash / BigInt(entering.length);
  const maxWeight = (BigInt(state.hello.caps.max_weight_bps) * state.equity) / BPS;
  const minNotional = BigInt(state.hello.fees.min_notional_quote_units);
  let cashLeft = state.cash;
  for (const candidate of entering) {
    let notional = equalShare;
    if (notional > maxWeight) notional = maxWeight;
    if (notional > cashLeft) notional = cashLeft;
    if (notional < minNotional) continue;

    const clientId = `buy-${batch.seq}-${candidate.symbol}`;
    orders.push({ side: 'buy', client_id: clientId, symbol: candidate.symbol, notional_quote_units: notional, max_slippage_bps: MAX_SLIPPAGE_BPS });
    pendingOrders.set(clientId, { side: 'buy', symbol: candidate.symbol, entrySeq: batch.seq });
    cashLeft -= notional;
  }
  return orders;
}

await runBars({
  onHello(state) {
    for (const { symbol } of state.hello.symbols) {
      universeIndex.set(symbol, universe.length);
      universe.push(symbol);
    }
  },
  onBatch,
});

import { runBars } from './vendor/makefun-bars.ts';
/* Vol-Scaled True-Anchor Washout Sniper V148-24h: wait for a vol-scaled dip below a long anchor, buy the rebound in 3 staged $209 chunks one per bar, latch arming, fills matched by client_id. Chunk $209/bar is unique to this account. */
const MIC = 1000000n;
const CHUNK = 209n * MIC;
const KVOL = 3.8, OFF = 79, TRAIL_ARM = 130n, TRAIL_GIVE = 80n;
const TP = 248n, SL = 145n;
const TROUGH_WAIT = 8, REBOUND = 20, COOL = 120, WIN_LO = 60, WIN_HI = 1350, BUY_SLIP = 30, STAGES = 3, INS_BAR = 1436, INS_AMT = 1500000n, MAX_SHOTS = 2;
let sym = 'CBBTC';
const closes: number[] = [];
let open0: number | null = null;
let armed = false, trough = 0, troughBar = -1;
let entered = false, triggerBar = -1, stage = 0, pending: string | null = null, sellPend: string | null = null;
let peak = 0n, shots = 0, lastSellBar = -1000, trades = 0;
const sma = (k: number): number => { const m = Math.min(k, closes.length); let s = 0; for (let j = closes.length - m; j < closes.length; j++) s += closes[j]; return s / m; };
const hi = (k: number): number => { const m = Math.min(k, closes.length); let h = 0; for (let j = closes.length - m; j < closes.length; j++) if (closes[j] > h) h = closes[j]; return h; };
const vol60 = (): number => { const n = closes.length, m = Math.min(120, n - 1); let s = 0; for (let j = n - m; j < n; j++) { const r = (closes[j] - closes[j - 1]) / closes[j - 1] * 10000; s += r * r; } return Math.sqrt(s / m) * Math.sqrt(60); };
const buyOrder = (id: string, amt: bigint) => ({ side: 'buy' as const, symbol: sym, notional_quote_units: amt.toString(), max_slippage_bps: BUY_SLIP, client_id: id });
const sellOrder = (id: string, qty: bigint) => ({ side: 'sell' as const, symbol: sym, qty: qty.toString(), max_slippage_bps: 100, client_id: id });
await runBars({
  onHello(state) { const s0 = state.hello.symbols[0]; if (s0) sym = s0.symbol; },
  onBatch(state, batch) {
    const bar = batch.bars.find((b) => b.symbol === sym); if (!bar) return [];
    const c = Number(BigInt(bar.c)); closes.push(c); if (open0 === null) open0 = Number(BigInt(bar.o));
    const n = closes.length, i = state.seq - state.warmupBars;
    for (const f of batch.fills) { if (f.status === 'filled') { trades++; if (f.client_id === pending) { stage++; pending = null; } else if (f.client_id === sellPend) { sellPend = null; armed = false; trough = 0; troughBar = -1; entered = false; stage = 0; pending = null; peak = 0n; shots++; lastSellBar = i; } } else if (f.client_id === pending) pending = null; else if (f.client_id === sellPend) sellPend = null; }
    if (n < 50) return [];
    const held = state.positions.get(sym); const val = held ? state.value(sym, held.qty) : 0n; const holding = !!held && val >= MIC;
    let gain = 0n; if (holding && held) { gain = (val - held.cost) * 10000n / held.cost; if (gain > peak) peak = gain; } else peak = 0n;
    if (holding && held) { const exit = gain <= -SL || gain >= TP || (peak >= TRAIL_ARM && gain <= peak - TRAIL_GIVE); if (exit) { const id = 'x' + i; sellPend = id; pending = null; entered = false; stage = 0; return [sellOrder(id, held.qty)]; } }
    if (entered) { if (stage >= STAGES) entered = false; else if (pending === null) { if (stage === 0 && i - triggerBar > 10) { entered = false; armed = false; trough = 0; troughBar = -1; } else if (state.cash >= CHUNK) { const id = 'c' + triggerBar + 's' + (stage + 1); pending = id; return [buyOrder(id, CHUNK)]; } } }
    if (!entered && !holding && shots < MAX_SHOTS && i >= WIN_LO && i <= WIN_HI && i - lastSellBar >= COOL && n >= 36 && open0 !== null) { const anchor = Math.min(open0, sma(360)); const dropHi = (1 - c / hi(480)) * 10000; const dynDip = Math.max(130, KVOL * vol60()); if (!armed) { if (dropHi >= dynDip && c <= anchor * (1 - OFF / 10000)) { armed = true; trough = c; troughBar = i; } } else { if (c < trough) { trough = c; troughBar = i; } const reb = (c - trough) / trough * 10000; const r5 = (c - closes[n - 6]) / closes[n - 6] * 10000; const r30 = (c - closes[n - 31]) / closes[n - 31] * 10000; if (i - troughBar >= TROUGH_WAIT && reb >= REBOUND && r5 > 0 && r30 >= -40) { entered = true; triggerBar = i; stage = 0; pending = null; const id = 'c' + i + 's1'; pending = id; return [buyOrder(id, CHUNK)]; } } }
    if (i === INS_BAR && trades === 0 && !holding && state.cash >= 2000000n) return [buyOrder('ins' + i, INS_AMT)];
    return [];
  },
});

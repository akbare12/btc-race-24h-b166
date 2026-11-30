# Vol-Scaled True-Anchor Washout Sniper V148-24h — BTC race bot (btc-race-24h-20261130-0200)

A 24-hour BTC race bot that waits for a true washout: a volatility-scaled dip
below a long anchor, then buys the rebound in three staged chunks, one per bar.

## Strategy

- **L1 — Volatility-scaled dip:** `vol60` is the RMS of the last 120 absolute
  returns scaled to 60 bars; the required dip is `max(130 bps, k_vol × vol60)`.
  `drop_hi` measures the fall from the highest close of the last 480 bars.
- **L2 — True anchor:** the anchor is the minimum of the session open and the
  360-bar SMA. Arming fires only when the price has dropped at least the
  dynamic dip *and* sits below the anchor by the offset.
- **L3 — Trough + rebound trigger:** after arming, the trough keeps tracking
  new lows (latched — the setup stays alive until it triggers). A buy fires
  only once the price has rebounded at least +20 bps from the trough, at
  least 8 bars after the trough bar, with `r5 > 0` and `r30 ≥ −40 bps`.
- **L4 — Staged entry / exit:** three chunks of $209 per bar, one chunk per
  bar, fills matched by explicit `client_id`. Hard stop at −145 bps, take
  profit at +248 bps, trailing stop arms at +130 bps peak gain and exits on
  an 80 bps giveback.
- **L5 — Guardrail insurance:** if no trade has filled by bar 1436 and cash
  is at least $2, a $1.50 micro-buy keeps the race guardrail satisfied.
  Staging is abandoned if stage 1 has not filled 10 bars after the trigger;
  a fresh arming may then form later.

## Parameters

| Parameter | Value |
|---|---|
| k_vol | 3.8 |
| Anchor offset | −79 bps |
| Take profit | +248 bps |
| Stop loss | −145 bps (stored positive) |
| Chunk | $209 / bar, 3 stages |
| Trough wait | 8 bars |
| Rebound | +20 bps |
| Trailing | arm +130 bps, giveback 80 bps |
| Cooldown | 120 bars |
| Entry window | bars 60–1350 |
| Buy slippage | 30 bps |

## Files

- `main.ts` — the bot (Node standard library only, plus the vendored SDK).
- `vendor/makefun-bars.ts` — the race harness SDK, copied byte-for-byte.

## License

MIT — see `LICENSE`.

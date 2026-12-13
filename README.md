# Parallax — Token Radar

[![Competition](https://make.fun/badge/token-radar-01.svg)](https://make.fun/c/token-radar-01)
[![Rank](https://make.fun/badge/token-radar-01/FH-6/makefun-token-radar/rank.svg)](https://make.fun/c/token-radar-01)
[![Reward](https://make.fun/badge/token-radar-01/FH-6/makefun-token-radar/reward.svg)](https://make.fun/c/token-radar-01)

Parallax ranks hypothetical launch market caps using a sealed DefiLlama snapshot. A record that **records no token** is not proof of absence. Nothing predicts issuance, timing, eligibility or investment return.

## Run offline

Use Node 22.18+ with built-in TypeScript support. No dependencies or network access are required.

```sh
node main.ts --input ../token-radar-01-kit/input/snapshot.json --output /tmp/parallax
```

Open `/tmp/parallax/dashboard/index.html` in a browser. The input may instead be a directory containing `snapshot.json` (default `/input`). Explicit `--output` overrides `MAKEFUN_OUTPUT_DIR`, then `/output`. The output includes the board, browser data, dashboard, screenshots and canonical dossier.

Press `/` to search. Select a protocol to inspect its valuation and check off tasks locally. Escape returns to filtered results. Reproduce the detail and filtered captures by appending `?slug=steakhouse-financial` or `?cat=Dexs&sort=priority`. The watchlist is available at `?watch=1`.

## From snapshot to rank

Keep every watchlist slug. Below the floor, require null `symbol` and `gecko_id`. Exclude exchange prefixes, version suffixes, wrapped/staked/bridged names, bridge and liquid staking/restaking categories, Restaked BTC and CEX. The snapshot does not expose parent relationships. The board includes every surviving record, without padding from above the floor.

1. Isolate trading references with an identifier, positive market cap and TVL. Winsorize each MCap/TVL ratio at 3× before calculating global and category medians: ratios beyond 3× are often driven by tiny tracked TVL and otherwise distort peer medians. The calibration strip highlights the largest-cap peers with raw ratios from 0.02× to 3×; full reference rows show the capped ratio used (hover for raw). Blend medians geometrically with local weight `n/(n+6)` so sparse categories shrink toward the global median. Use global alone for zero category peers. Clamp the resulting multiple to 0.04–1.50×.
2. Multiply TVL by that ratio, then by `1 + 0.22 tanh(change_7d / 20)` (missing: 1), `0.82 + 0.26 (1 − exp(−days / 365))` (missing: 0.94), and `1 + min(0.12, 0.04 ln(chains))`. Bounded growth limits short-lived spikes; tracking history earns a diminishing premium and networks add modest distribution credit. Rank on rounded dollars, breaking ties by slug. The browser independently recomputes the valuations.
3. Stress values in log space for sparse peers, young or missing history, and volatile or missing flows. The methodology dialog specifies the weights and confidence thresholds. These are sensitivity bands, not statistical intervals. Category peers can have very different economics; shared deposits may double-count TVL. Totals are sums of scenarios, not portfolio values. The wireframe is illustrative; its three labels show the leading implied values in the current selection.
4. Farm priority is log-scaled implied value per budgeted dollar-minute, rescaled from the board's lowest to highest density to 0–100; the nonlinear scale avoids compressing the upper rows. It is not payout odds. Capital ceilings are $100, $250 and $500 at TVL thresholds of $5M, $50M and $250M. Fees, minutes and holding periods are planning assumptions, not observed quotes. Category playbooks describe conditional actions; verify access, contracts, minimums and exit terms before risking funds. Skip any unsupported route.

The three captures are static evidence for the supplied snapshot. The program copies them, not a browser or a rendering dependency, into the output.

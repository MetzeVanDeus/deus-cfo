# How Profit Routes evaluates a trade

[Back to DeusCFO](../README.md) · [Card recipes](../backend/div_card_recipes.json) · [Transformation definitions](../backend/deterministic_transformations.json)

## From a recipe to a quote

Consider **eight copies of The Doctor → one Headhunter**. The recipe specifies the exact input and output, supported patch, and leagues. Its presence in the registry does not tell you what eight cards will cost or what the belt will sell for. Check the registry against your active league before interpreting the result.

For each input, cost, and output, the planner keeps the market key, side of the quote, source, observation time, freshness policy, confidence, and blockers. An asking price for a belt is not a bid. A stale quote blocks executable capacity. Missing route history stays unknown.

Assembly, disassembly, vendor, graph, and six-link providers report their own coverage and blockers. A family can be unsupported, waiting for prices, or theoretical even when another family has usable quotes.

## Sizing and comparing batches

- **Budget** accepts Chaos or Divine. A Divine conversion requires a direct observation from the same league, at most 24 hours old. The UI shows its source and timestamp.
- **Minimum safe profit** applies to the entire evaluated batch in Chaos. Execution bias raises input prices and lowers liquidation prices before the planner checks budget, capacity, and batch size.
- **Costs** include known fees, conversion friction, output discounts, cumulative depth, and listing haircuts. The planner reports these separately to avoid double counting.
- **Time** separates active work from the elapsed time capital is tied up. Compare routes by ROI, confidence-adjusted safe profit per active hour, or Divine profit per active hour. Filters also cover family, lifecycle, and deterministic certainty.

## What the CFO can allocate

An executable batch may still receive no allocation. Divination-card routes are Experimental. An indivisible batch must fit within the 2% bankroll cap. A batch costing 30 Chaos against a 1,000 Chaos bankroll exceeds the 20 Chaos cap even if the quote looks attractive.

The allocator also checks completed observations, confidence, positive returns, and observed volume on every input and reward leg. The lowest volume sets liquidity. Missing, invalid, or non-finite volume stays low. Order-book depth cannot replace traded volume. The UI distinguishes a liquidity blocker from insufficient empirical samples.

## Recording a manual outcome

1. Capture the executable route before acting. The journal retains the league, registry version, patch, quote, plan, quantity unit, and batch size.
2. After the paper exercise or manual trade, enter total cost, total revenue in Chaos, and elapsed batch time. A later quote cannot rewrite the captured baseline.
3. Review pending, corrected, and invalidated records in the journal. Only completed, non-invalidated observations with matching identities contribute direct empirical return and duration samples.

Calibration uses robust medians for entry premium, exit discount, and elapsed lock time. Estimates shrink toward the original quote. An exact route needs two observations. Family fallback needs five observations from independent peer routes. League, registry version, and patch must match. Equally strong evidence favors the exact route. The baseline uses the final selected batch before calibration, so adjustments do not compound.

## Optional trade depth

Set `DEUSCFO_TRADE_DEPTH=1` before starting the collector. For deterministic unique rewards without buyer bids, the listing fallback considers exact-name online listings under the following defaults.

| Setting | Default | Purpose |
| --- | ---: | --- |
| `DEUSCFO_SELL_LISTING_MIN_COUNT` | 3 | Minimum nearby listings |
| `DEUSCFO_SELL_LISTING_CLUSTER_SPREAD` | 15% | Maximum spread around the median |
| `DEUSCFO_SELL_LISTING_HAIRCUT` | 10% | Discount applied to estimated liquidation |

Invalid settings revert to defaults. Shallow or unclustered results remain theoretical. Listing estimates never establish buyer depth.

The collector uses rate limits and an identifying User-Agent for the trade-site paths `/api/trade/search`, `/api/trade/fetch`, and `/api/trade/data/static`. These paths are outside the official GGG Developer API reference. The release fetches metadata on demand and includes no offline trade metadata snapshot.

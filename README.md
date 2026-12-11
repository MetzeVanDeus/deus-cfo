# DeusCFO

[![CI](https://github.com/MetzeVanDeus/deus-cfo/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/MetzeVanDeus/deus-cfo/actions/workflows/ci.yml?query=branch%3Amain)
[![Windows x64](https://img.shields.io/github/v/release/MetzeVanDeus/deus-cfo?label=Windows%20x64)](https://github.com/MetzeVanDeus/deus-cfo/releases/latest)
[![License](https://img.shields.io/badge/license-MIT-blue)](LICENSE)

**DeusCFO is a local market research and paper-trading terminal for Path of Exile.** Track prices in your league, check whether a route can actually be filled, and see how much of your bankroll a plan would tie up. You make every trade manually.

[Download for Windows](https://github.com/MetzeVanDeus/deus-cfo/releases/latest) · [Run from source](#run-from-source) · [First session](#your-first-session) · [How Profit Routes works](docs/profit-routes.md)

[![Animated walkthrough of a paper capital plan and portfolio](docs/screenshots/cfo-paper-workflow.webp)](docs/screenshots/cfo-paper-workflow.mp4)

*The [paper workflow demo](docs/screenshots/cfo-paper-workflow.mp4) uses illustrative inputs. It shows how to use the terminal and makes no claims about market returns.*

## What can I do with it?

| Question | Open | What to check |
| --- | --- | --- |
| What changed in my league? | Dashboard, Signals | Market activity, price regimes, and unusual movements |
| Is this price unusual for this item? | Explorer | Price and volume over 24 hours, 72 hours, or seven days |
| Can I buy enough inputs and sell the result? | Profit Routes | Batch size, depth, costs, liquidation assumptions, and blockers |
| Is the strategy supported? | Strategies | Mechanics, assumptions, and available evidence |
| How much capital should I commit? | CFO | A paper allocation, watch ideas, or a reason to wait |

For example, eight **The Doctor** cards turn into one **Headhunter**. A listed belt price alone cannot tell you whether the batch will sell. DeusCFO checks the [recipe’s patch and league](backend/div_card_recipes.json), input prices, and liquidation evidence separately. Even an executable batch can exceed the CFO’s allocation limit.

## Windows quick start

Download `DeusCFO-windows-x64.zip` and `SHA256SUMS.txt` from the [same release](https://github.com/MetzeVanDeus/deus-cfo/releases/latest). Open PowerShell in the download folder. The ZIP includes the application and its runtime. Releases have checksums but are unsigned.

```powershell
$expected = (Get-Content .\SHA256SUMS.txt -Raw -ErrorAction Stop).Split()[0]
$actual = (Get-FileHash .\DeusCFO-windows-x64.zip -Algorithm SHA256 -ErrorAction Stop).Hash
if ($actual -ne $expected) { throw "Checksum mismatch" }

Expand-Archive .\DeusCFO-windows-x64.zip -DestinationPath .\DeusCFO-release
cd .\DeusCFO-release\DeusCFO
.\DeusCFO.exe open
```

The app opens at <http://127.0.0.1:8000>. Keep the extracted folder together. Use `.\DeusCFO.exe status`, `restart`, or `stop` from that folder. Closing the browser leaves collection running.

## Your first session

1. In **Shared market context**, choose a live league and select **Save League**. The UI and collector share this setting. If the league expires, choose a new one.
2. Check **Data readiness**. The collector gathers current snapshots. The app can also import historical poe.ninja observations. **Backfill Currency Exchange** requests up to 168 hours of exchange history separately.
3. Open **Explorer** to inspect an item, then **Profit Routes** to check the assumptions behind a batch. Use **Alt+1** through **Alt+6** to switch tabs.
4. In **CFO**, start in **PAPER** mode and run a capital plan. Review the evidence and any blockers before recording a paper position.

<details>
<summary>See the first-run and waiting screens from the Windows beta</summary>

![First launch before a shared league is saved](docs/screenshots/public-beta-first-run.webp)

![A configured league waiting for its first observations](docs/screenshots/public-beta-readiness-wait.webp)

</details>

### Why am I seeing WAIT?

| State | What it means | Next step |
| --- | --- | --- |
| **Signals waiting** | No snapshot category has five observed sample times yet. | Load market history or allow more collector cycles, then refresh status. |
| **Signals ready**, but an item is empty | The best-covered category has enough samples. Individual items may still lack history. | Check the item, league, and history window. |
| **Theoretical route** | The recipe can be evaluated, but execution evidence is incomplete. | Inspect each leg for stale quotes, missing depth, or patch restrictions. |
| **CFO returns WAIT** | No allocation passed the active evidence and bankroll checks. | Review the blockers. Low-confidence exchange watches are separate from validated positions. |

**Refresh Status** reads the latest counts without starting another import. If the panel loses contact, use **Retry**. If an import for a different league is still running, wait for it to finish before loading history for yours.

The terminal inserts no demo market data. Legacy Divine paper portfolios wait for an observed Divine Orb price before conversion to Chaos. New Chaos portfolios and market collection can continue.

## Run from source

Use Python 3.12, Git, npm, and a recent Node.js release (20.19.x, 22.13+, or 24 LTS). Linux runs from source. Use Chrome or Edge 111+, Firefox 128+, or Safari 16.4+.

```sh
git clone https://github.com/MetzeVanDeus/deus-cfo.git
cd deus-cfo
python -m venv .venv
```

If your system uses `python3`, use `python3 -m venv .venv` instead. On Debian or Ubuntu you may need the matching `python3.12-venv` package.

| Shell | Activate the environment |
| --- | --- |
| PowerShell | `.\.venv\Scripts\Activate.ps1` |
| Bash | `source .venv/bin/activate` |

```sh
python -m pip install -r backend/requirements.txt
npm ci --prefix frontend
npm run build --prefix frontend
python deuscfo.py start
```

Open <http://127.0.0.1:8000>. FastAPI serves the built React frontend and the launcher starts the collector. Use `python deuscfo.py status`, `restart`, or `stop` to manage the services. For hot reload, stop the production session and run `python deuscfo.py dev`, then open <http://127.0.0.1:3000>.

## Data and privacy

- **Local storage** — SQLite holds market history, journal entries, and paper portfolios. The default database is `backend/deuscfo.db` from source or `data/deuscfo.db` beside the packaged launcher. The shared setting lives in `deuscfo.config.json`.
- **Network requests** — poe.ninja supplies league metadata, prices, and item history. The Currency Exchange CDN supplies hourly data. [Optional trade depth](docs/profit-routes.md#optional-trade-depth) uses trade-site endpoints. The backend checks GitHub for stable releases.
- **Troubleshooting** — Run `status` and inspect `logs/backend.log` and `logs/collector.log`. Keep the loopback port private and review logs and journal notes before sharing. See [privacy](docs/privacy.md) and [security](SECURITY.md).

## Development checks

After installing the source dependencies, run these from the repository root.

```sh
python -m pip install pytest ruff
python scripts/verify_release_version.py
ruff check backend
python -m pytest backend
npm run lint --prefix frontend
npm test --prefix frontend
npm run build --prefix frontend
```

[Contributing](CONTRIBUTING.md) · [Changelog](CHANGELOG.md) · [Beta notes](docs/public-beta-release-notes.md) · [Design history](docs/design-history) · [MIT license](LICENSE)

**This product isn't affiliated with or endorsed by Grinding Gear Games in any way.** Path of Exile and related marks belong to Grinding Gear Games. DeusCFO does not automate gameplay or trade execution.

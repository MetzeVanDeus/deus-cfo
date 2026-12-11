import { describe, expect, it, vi } from 'vitest'
import { act, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import App from '../../src/App'
import { deferred, installFakeApi } from './fakeApi'

// The 3D lens needs WebGL, which jsdom lacks; it carries no market data.
vi.mock('../../src/components/OracleLens', () => ({ OracleLens: () => null }))

const leagues = [{ id: 'Old', name: 'Old League' }, { id: 'New', name: 'New League' }]
const base = (league, extra = {}) => ({
  'GET /leagues': leagues,
  'GET /config': { league, migration_required: false },
  'GET /categories': [{ id: 'Currency', name: 'Currency' }],
  'GET /coverage': [],
  'GET /snapshot/status': { total_rows: 0, last_snapshot_per_league: {} },
  'GET /cx/status': { backfill_status: 'idle' },
  'GET /market/history/status': { status: 'running' },
  'GET /journal/recommendations': [],
  'GET /update/status': {},
  'PUT /config': (config) => ({ league: JSON.parse(config.data).league }),
  ...extra,
})

async function switchLeague(name) {
  await userEvent.click(screen.getByRole('button', { name: 'CHANGE' }))
  await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Configured league' }), name)
  await userEvent.click(screen.getByRole('button', { name: 'SAVE LEAGUE' }))
}

async function runPlanInOldLeague() {
  await screen.findByRole('heading', { name: /Active league Old/ })
  await userEvent.click(screen.getByRole('button', { name: 'RUN CAPITAL PLAN' }))
}

const marketState = () => screen.getByText('MARKET STATE').closest('.market-state')

describe('App shared-league contracts', () => {
  it('first run requires a live league and shows no readiness or results', async () => {
    const calls = installFakeApi(base(''))
    render(<App />)
    expect(await screen.findByRole('heading', { name: 'First-run league' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'SAVE LEAGUE' })).toBeDisabled()
    expect(screen.queryByText('Data readiness')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'RUN CAPITAL PLAN' })).toBeDisabled()
    expect(calls.some((c) => c.path === '/coverage')).toBe(false)
  })

  it('reports zero stored history as waiting, not ready', async () => {
    installFakeApi(base('Old'))
    render(<App />)
    const panel = (await screen.findByRole('heading', { name: 'Data readiness' })).closest('section')
    expect(await within(panel).findByText('SIGNALS WAITING')).toBeInTheDocument()
    expect(panel).not.toHaveTextContent('SIGNALS READY')
  })

  it('clears a capital plan when the shared league changes', async () => {
    installFakeApi(base('Old', { 'POST /capital/plan': { recommendation: 'WAIT', mode: 'PAPER', positions: [], bankroll: {} } }))
    render(<App />)
    await runPlanInOldLeague()
    expect(await within(marketState()).findByText('QUIET')).toBeInTheDocument()
    await switchLeague('New League')
    expect(await screen.findByRole('heading', { name: /Active league New/ })).toBeInTheDocument()
    expect(within(marketState()).getByText('UNASSESSED')).toBeInTheDocument()
  })

  it('drops a capital plan that resolves after the league changed', async () => {
    const late = deferred()
    installFakeApi(base('Old', { 'POST /capital/plan': () => late.promise }))
    render(<App />)
    await runPlanInOldLeague()
    await switchLeague('New League')
    await screen.findByRole('heading', { name: /Active league New/ })
    await act(async () => late.resolve({ recommendation: 'DEPLOY', mode: 'PAPER', positions: [{}], bankroll: {} }))
    expect(within(marketState()).getByText('UNASSESSED')).toBeInTheDocument()
    expect(screen.queryByText('DEPLOY')).not.toBeInTheDocument()
  })
})

describe('Data readiness', () => {
  const readiness = () => within(screen.getByRole('region', { name: 'Data readiness' }))
  const counts = { total_rows: 93, rows_per_league: { Old: 91, New: 2 }, last_snapshot_per_league: {} }

  it('keeps snapshot counts local to the active league and never substitutes the database total', async () => {
    installFakeApi(base('Old', {
      'GET /snapshot/status': counts,
      'GET /coverage': [{ league: 'Old', source: 'poe.ninja', hours_present: 8 }],
    }))
    render(<App />)
    await screen.findByText('SIGNALS READY')
    expect(readiness().getByText('91')).toBeInTheDocument()
    await switchLeague('New League')
    await screen.findByRole('heading', { name: /Active league New/ })
    expect(await readiness().findByText('2')).toBeInTheDocument()
    expect(readiness().getByText('SIGNALS WAITING')).toBeInTheDocument()
    expect(readiness().queryByText('93')).not.toBeInTheDocument()
  })

  it('recovers from a failed read without starting an import on a status refresh', async () => {
    const coverage = vi.fn().mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValueOnce([]).mockResolvedValue([{ league: 'Old', source: 'poe.ninja', hours_present: 5 }])
    const calls = installFakeApi(base('Old', {
      'GET /coverage': coverage,
      'GET /market/history/status': { status: 'idle' },
    }))
    render(<App />)
    await userEvent.click(await screen.findByRole('button', { name: 'RETRY' }))
    await screen.findByText('SIGNALS WAITING')
    expect(readiness().getByText('Snapshot rows').nextElementSibling).toHaveTextContent('—')
    await userEvent.click(readiness().getByRole('button', { name: 'REFRESH STATUS' }))
    expect(await screen.findByText('SIGNALS READY')).toBeInTheDocument()
    expect(calls.some((c) => c.path === '/market/history/backfill')).toBe(false)
  })

  it('does not credit another league’s completed history to the active one', async () => {
    installFakeApi(base('New', {
      'GET /market/history/status': vi.fn()
        .mockResolvedValueOnce({ status: 'running', league: 'Old' })
        .mockResolvedValue({ status: 'completed', league: 'Old', rows_stored: 81 }),
    }))
    render(<App />)
    expect(await screen.findByText(/Importing market history for Old/)).toBeInTheDocument()
    expect(await screen.findByText(/No import confirmed for New/, {}, { timeout: 3000 })).toBeInTheDocument()
    expect(readiness().getByText('SIGNALS WAITING')).toBeInTheDocument()
    expect(readiness().getByRole('button', { name: 'LOAD MARKET HISTORY' })).toBeEnabled()
  })

  it('discards a late import start and resets busy controls when switching leagues', async () => {
    const late = deferred()
    installFakeApi(base('Old', {
      'GET /coverage': [{ league: 'Old', source: 'poe.ninja', hours_present: 8 }],
      'GET /market/history/status': { status: 'idle' },
      'POST /market/history/backfill': () => late.promise,
    }))
    render(<App />)
    await userEvent.click(await screen.findByRole('button', { name: 'LOAD MARKET HISTORY' }))
    await switchLeague('New League')
    await screen.findByRole('heading', { name: /Active league New/ })
    await act(async () => late.resolve({ status: 'started', league: 'Old' }))
    expect(await readiness().findByRole('button', { name: 'LOAD MARKET HISTORY' })).toBeEnabled()
    expect(readiness().queryByText(/Importing market history for Old/)).not.toBeInTheDocument()
  })

  it('can start initial collection after another league finished importing', async () => {
    const start = vi.fn().mockResolvedValue({ status: 'started', league: 'New' })
    installFakeApi(base('New', {
      'GET /market/history/status': { status: 'completed', league: 'Old' },
      'POST /market/history/backfill': start,
    }))
    render(<App />)
    expect(await screen.findByText(/Importing market history for New/)).toBeInTheDocument()
    expect(start).toHaveBeenCalledTimes(1)
    expect(JSON.parse(start.mock.calls[0][0].data)).toEqual({ league: 'New' })
  })

  it('stops polling after repeated failures and can reconnect', async () => {
    const status = vi.fn().mockResolvedValueOnce({ status: 'running', league: 'Old' })
      .mockRejectedValue(new Error('offline'))
    installFakeApi(base('Old', { 'GET /market/history/status': status }))
    vi.useFakeTimers()
    try {
      await act(async () => { render(<App />) })
      await act(async () => { await vi.advanceTimersByTimeAsync(10000) })
      expect(status).toHaveBeenCalledTimes(4)
      expect(screen.getByText(/Lost contact/)).toBeInTheDocument()
      status.mockResolvedValue({ status: 'idle' })
      await act(async () => { screen.getByRole('button', { name: 'RETRY' }).click() })
      expect(screen.getByText('SIGNALS WAITING')).toBeInTheDocument()
    } finally {
      vi.useRealTimers()
    }
  })
})

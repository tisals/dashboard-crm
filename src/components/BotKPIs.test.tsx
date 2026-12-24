import { describe, it, expect } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import { BotKPIs } from './BotKPIs'
import type { BotSessionKPIs } from '../api/types'

describe('BotKPIs', () => {
  it('renders four tiles in the locked order', () => {
    render(
      <BotKPIs
        data={{
          conversion_form_to_qualified_pct: 12.4,
          median_time_to_qualify_min: 3.1,
          offer_acceptance_pct: 22.5,
          escalation_rate_pct: 4.1,
        }}
      />,
    )
    const grid = screen.getByTestId('bot-kpis')
    const tiles = within(grid).getAllByTestId(/kpi-tile-/)
    expect(tiles).toHaveLength(4)
    expect(tiles[0]).toHaveAttribute('data-testid', 'kpi-tile-conversion_form_to_qualified_pct')
    expect(tiles[1]).toHaveAttribute('data-testid', 'kpi-tile-median_time_to_qualify_min')
    expect(tiles[2]).toHaveAttribute('data-testid', 'kpi-tile-offer_acceptance_pct')
    expect(tiles[3]).toHaveAttribute('data-testid', 'kpi-tile-escalation_rate_pct')
  })

  it('renders "—" when the value is null', () => {
    const data: BotSessionKPIs = {
      conversion_form_to_qualified_pct: null,
      median_time_to_qualify_min: 12.4,
      offer_acceptance_pct: null,
      escalation_rate_pct: 3.1,
    }
    render(<BotKPIs data={data} />)
    expect(screen.getByTestId('kpi-value-conversion_form_to_qualified_pct')).toHaveTextContent('—')
    expect(screen.getByTestId('kpi-value-offer_acceptance_pct')).toHaveTextContent('—')
    expect(screen.getByTestId('kpi-value-median_time_to_qualify_min')).toHaveTextContent('12.4 min')
    expect(screen.getByTestId('kpi-value-escalation_rate_pct')).toHaveTextContent('3.1%')
  })
})

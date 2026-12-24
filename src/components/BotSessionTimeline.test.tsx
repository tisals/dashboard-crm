import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { BotSessionTimeline } from './BotSessionTimeline'
import type { BotSessionMessage } from '../api/types'

const SAMPLE: BotSessionMessage[] = [
  { role: 'user', content: 'hola', created_at: '2026-01-01T00:00:01Z' },
  { role: 'assistant', content: 'buenos dias', created_at: '2026-01-01T00:00:02Z' },
  { role: 'user', content: 'gracias', created_at: '2026-01-01T00:00:03Z' },
]

describe('BotSessionTimeline', () => {
  it('renders empty placeholder when messages are empty', () => {
    render(<BotSessionTimeline messages={[]} />)
    expect(screen.getByText('Sin mensajes')).toBeInTheDocument()
  })

  it('renders messages in created_at ASC order', () => {
    render(<BotSessionTimeline messages={[...SAMPLE].reverse()} />)
    const list = screen.getByTestId('bot-session-timeline')
    const items = list.querySelectorAll('li')
    expect(items).toHaveLength(3)
    expect(items[0]?.textContent).toContain('hola')
    expect(items[1]?.textContent).toContain('buenos dias')
    expect(items[2]?.textContent).toContain('gracias')
  })

  it('renders a single locked row when locked=true with purgedAt', () => {
    render(
      <BotSessionTimeline
        messages={SAMPLE}
        locked
        purgedAt="2026-02-01T00:00:00Z"
      />,
    )
    expect(screen.getByTestId('bot-session-timeline-locked')).toBeInTheDocument()
    expect(screen.getByText(/Transcript purged at/)).toBeInTheDocument()
  })
})

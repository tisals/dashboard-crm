import { Lock } from 'lucide-react'
import type { BotSessionMessage } from '../api/types'

interface BotSessionTimelineProps {
  messages: BotSessionMessage[]
  /** When true, render only the "purged" placeholder (no further refetch). */
  locked?: boolean
  /** ISO timestamp of the purge event (required when locked=true). */
  purgedAt?: string | null
}

/**
 * Renders a chat transcript in `created_at ASC` order.
 *
 * When `locked === true`, renders a single locked row instead of messages
 * (spec R2, OQ-D1: short-circuit messages refetch on purged sessions).
 */
export function BotSessionTimeline({ messages, locked, purgedAt }: BotSessionTimelineProps) {
  if (locked) {
    return (
      <div
        className="bg-red-950/20 border border-red-900/50 rounded-xl p-4 flex items-start gap-3"
        role="alert"
        data-testid="bot-session-timeline-locked"
      >
        <div className="p-2 rounded-full bg-red-900/40 text-red-300">
          <Lock size={16} />
        </div>
        <div>
          <p className="text-sm text-red-200 font-medium">Transcript purged</p>
          <p className="text-xs text-red-300/80 mt-1">
            {purgedAt
              ? `Transcript purged at ${new Date(purgedAt).toLocaleString()}`
              : 'Transcript no longer available'}
          </p>
        </div>
      </div>
    )
  }

  if (messages.length === 0) {
    return (
      <div className="bg-slate-800 border border-slate-700 rounded-xl p-6 text-center text-sm text-slate-400">
        Sin mensajes
      </div>
    )
  }

  const ordered = [...messages].sort((a, b) => a.created_at.localeCompare(b.created_at))

  return (
    <ol className="space-y-3" data-testid="bot-session-timeline">
      {ordered.map((m, idx) => (
        <li
          key={`${m.created_at}-${idx}`}
          className={`rounded-xl p-3 border ${
            m.role === 'user'
              ? 'bg-slate-800 border-slate-700'
              : m.role === 'assistant'
                ? 'bg-teal-950/30 border-teal-900/60'
                : 'bg-amber-950/20 border-amber-900/40'
          }`}
        >
          <div className="flex items-center justify-between text-[10px] uppercase tracking-wide text-slate-400 mb-1">
            <span>{m.role}</span>
            <time dateTime={m.created_at}>{new Date(m.created_at).toLocaleString()}</time>
          </div>
          <p className="text-sm text-slate-200 whitespace-pre-wrap">{m.content}</p>
        </li>
      ))}
    </ol>
  )
}

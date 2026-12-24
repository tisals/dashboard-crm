import { Copy, FileDown } from 'lucide-react'
import type { BotSession } from '../api/types'
import { showToast } from './Toast'
import { CommonCard, type TagItem, type CommonCardBorderColor } from './CommonCard'

interface BotSessionCardProps {
  session: BotSession
  onClick?: () => void
}

/**
 * Status → left-border color map (spec R6, updated for ITER-4 status enum).
 *  running         → teal    (active, in progress)
 *  qualified       → emerald (handed off to sales)
 *  offer_sent      → blue    (offer dispatched, awaiting response)
 *  offer_accepted  → emerald (deal closed)
 *  handoff         → amber   (waiting for human handoff)
 *  escalated       → amber   (escalated by bot / human)
 *  abandoned       → red     (closed without progress)
 */
const STATUS_BORDER: Record<BotSession['status'], CommonCardBorderColor> = {
  running: 'teal',
  qualified: 'emerald',
  offer_sent: 'blue',
  offer_accepted: 'emerald',
  handoff: 'amber',
  escalated: 'amber',
  abandoned: 'red',
}

const STATUS_LABEL: Record<BotSession['status'], string> = {
  running: 'En curso',
  qualified: 'Calificada',
  offer_sent: 'Oferta enviada',
  offer_accepted: 'Oferta aceptada',
  handoff: 'Handoff comercial',
  escalated: 'Escalada',
  abandoned: 'Abandonada',
}

const INFO_ICON = (
  <span className="inline-block h-2 w-2 rounded-full bg-slate-500 flex-shrink-0" aria-hidden />
)

function formatTokens(n: number | undefined): string {
  if (n === undefined || n === null) return '—'
  if (n >= 1000) return `${(n / 1000).toFixed(1)}k`
  return String(n)
}

function formatUsd(n: number | undefined): string {
  if (n === undefined || n === null) return '—'
  if (n < 0.01) return `$${n.toFixed(4)}`
  return `$${n.toFixed(2)}`
}

/**
 * CommonCard wrapper for bot sessions (spec R6).
 *
 * PII purge UX (spec R2, R6): when `purged_at !== null` we set `borderVariant="red"`
 * (overrides the status border), `purgedBadge`, and disable the "Exportar transcript"
 * menu item with the tooltip "Transcript purged — no se puede exportar".
 */
export function BotSessionCard({ session, onClick }: BotSessionCardProps) {
  const isPurged = session.purged_at !== null
  const statusBorder = STATUS_BORDER[session.status]
  const effectiveBorder: CommonCardBorderColor | undefined = isPurged ? 'red' : statusBorder

  const tags: TagItem[] = [
    { label: STATUS_LABEL[session.status], variant: statusBorder },
    { label: session.source === 'bot' ? 'Bot' : 'Humano', variant: 'slate' },
    ...(session.brand ? [{ label: session.brand, variant: 'blue' as const }] : []),
  ]

  const startedAt = session.started_at ?? session.first_message_at
  const messageCount = Array.isArray(session.messages) ? session.messages.length : undefined

  function copySessionKey() {
    try {
      void navigator.clipboard.writeText(session.session_key)
      showToast('Session key copiado al portapapeles', 'success')
    } catch {
      showToast('No se pudo copiar el session key', 'error')
    }
  }

  function exportTranscript() {
    if (isPurged) return
    const blob = new Blob(
      [JSON.stringify(
        {
          session_key: session.session_key,
          brand: session.brand,
          tenant_id: session.tenant_id,
          status: session.status,
          source: session.source,
          started_at: session.started_at,
          ended_at: session.ended_at,
          duration_seconds: session.duration_seconds,
          total_tokens: session.total_tokens,
          cost_usd: session.cost_usd,
          messages: session.messages ?? [],
          tool_calls: session.tool_calls ?? [],
          decisions: session.decisions ?? [],
        },
        null,
        2,
      )],
      { type: 'application/json' },
    )
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `${session.session_key}.json`
    document.body.appendChild(a)
    a.click()
    a.remove()
    URL.revokeObjectURL(url)
  }

  const menuItems = [
    {
      icon: <Copy size={14} />,
      label: 'Copiar session_key',
      onClick: copySessionKey,
    },
    {
      icon: <FileDown size={14} />,
      label: 'Exportar transcript',
      onClick: exportTranscript,
      disabled: isPurged,
      disabledReason: 'Transcript purged — no se puede exportar',
    },
  ]

  return (
    <div data-testid={`bot-session-card-${session.session_key}`}>
      <CommonCard
        title={session.session_key}
        subtitle={
          session.brand
            ? `${session.brand}${session.tenant_id ? ` · ${session.tenant_id}` : ''}`
            : session.tenant_id ?? ''
        }
        info1={
          startedAt
            ? { icon: INFO_ICON, text: `Inicio: ${new Date(startedAt).toLocaleString()}` }
            : undefined
        }
        info2={{
          icon: INFO_ICON,
          text: `${formatTokens(session.total_tokens)} tokens${messageCount !== undefined ? ` · ${messageCount} msg` : ''}${session.cost_usd !== undefined ? ` · ${formatUsd(session.cost_usd)}` : ''}`,
        }}
        tags={tags}
        borderVariant={effectiveBorder}
        purgedBadge={isPurged}
        onClick={onClick}
        menuItems={menuItems}
      />
    </div>
  )
}

import { Copy, FileDown } from 'lucide-react'
import type { BotSession, BotSessionStatus } from '../api/types'
import { showToast } from './Toast'
import { CommonCard, type TagItem, type CommonCardBorderColor } from './CommonCard'

interface BotSessionCardProps {
  session: BotSession
  onClick?: () => void
}

/**
 * Status → left-border color map (spec R6).
 *  active     → teal
 *  qualified  → emerald
 *  closed     → slate
 *  escalated  → amber
 *  abandoned  → red
 */
const STATUS_BORDER: Record<BotSessionStatus, CommonCardBorderColor> = {
  active: 'teal',
  qualified: 'emerald',
  closed: 'slate',
  escalated: 'amber',
  abandoned: 'red',
}

const STATUS_LABEL: Record<BotSessionStatus, string> = {
  active: 'Activa',
  qualified: 'Calificada',
  closed: 'Cerrada',
  escalated: 'Escalada',
  abandoned: 'Abandonada',
}

const INFO_ICON = (
  <span className="inline-block h-2 w-2 rounded-full bg-slate-500 flex-shrink-0" aria-hidden />
)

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
    { label: session.brand, variant: 'blue' },
  ]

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
      [JSON.stringify({ session_key: session.session_key, facts: session.facts ?? {} }, null, 2)],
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
        subtitle={`${session.brand} · ${session.tenant_id}`}
        info1={{
          icon: INFO_ICON,
          text: `Inicio: ${new Date(session.started_at).toLocaleString()}`,
        }}
        info2={{
          icon: INFO_ICON,
          text: `Mensajes: ${session.message_count}`,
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

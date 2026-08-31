import { Copy, FileDown, MoreVertical } from 'lucide-react'
import { useState, useRef, useEffect } from 'react'
import type { BotSession, BotSessionStatus } from '../api/types'
import { showToast } from './Toast'
import type { CommonCardBorderColor, TagItem } from './CommonCard'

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

/**
 * Inline CommonCard wrapper for bot sessions. Avoids the full CommonCard component
 * to keep the menu (kebab) simple and aligned with spec R6 (copy + export).
 *
 * PII purge UX (spec R2, R6) lives in commit 7 (T-07.2). This commit ships the basic
 * card with status border + tags + kebab; commit 7 extends it with `borderVariant=red`
 * and `purgedBadge` plumbing once CommonCard accepts those props.
 */
export function BotSessionCard({ session, onClick }: BotSessionCardProps) {
  const [menuOpen, setMenuOpen] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)
  const isPurged = session.purged_at !== null
  const borderColor = STATUS_BORDER[session.status]
  const tags: TagItem[] = [
    { label: STATUS_LABEL[session.status], variant: borderColor },
    { label: session.source === 'bot' ? 'Bot' : 'Humano', variant: 'slate' },
    { label: session.brand, variant: 'blue' },
  ]

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setMenuOpen(false)
      }
    }
    if (menuOpen) {
      document.addEventListener('mousedown', handleClickOutside)
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
    }
  }, [menuOpen])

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

  const borderClass = `border-l-4 border-${borderColor}-500/60`

  return (
    <div
      onClick={onClick}
      className={`bg-slate-800 rounded-xl border border-slate-700 p-4 flex flex-col gap-3 hover:border-teal-500/40 transition-all duration-200 ${borderClass} ${
        onClick ? 'cursor-pointer' : ''
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="font-semibold text-slate-200 text-sm truncate" title={session.session_key}>
            {session.session_key}
          </h3>
          <p className="text-xs text-slate-400 truncate" title={session.tenant_id}>
            {session.tenant_id}
          </p>
        </div>
        <div className="relative flex-shrink-0" ref={menuRef}>
          <button
            onClick={(e) => {
              e.stopPropagation()
              setMenuOpen((v) => !v)
            }}
            className="p-1.5 rounded-lg hover:bg-slate-700 text-slate-400 hover:text-slate-200 transition-colors"
            aria-label="Acciones"
          >
            <MoreVertical size={16} />
          </button>
          {menuOpen && (
            <div className="absolute right-0 top-full mt-1 z-40 bg-slate-700 border border-slate-600 rounded-xl p-1 min-w-40 shadow-xl">
              <button
                onClick={(e) => {
                  e.stopPropagation()
                  setMenuOpen(false)
                  copySessionKey()
                }}
                className="w-full text-left px-3 py-2 text-sm rounded-lg flex items-center gap-2 transition-colors text-slate-200 hover:bg-slate-600"
              >
                <Copy size={14} />
                <span>Copiar session_key</span>
              </button>
              <button
                onClick={(e) => {
                  e.stopPropagation()
                  setMenuOpen(false)
                  exportTranscript()
                }}
                disabled={isPurged}
                title={isPurged ? 'Transcript purged — no se puede exportar' : undefined}
                className={`w-full text-left px-3 py-2 text-sm rounded-lg flex items-center gap-2 transition-colors ${
                  isPurged
                    ? 'text-slate-500 cursor-not-allowed'
                    : 'text-slate-200 hover:bg-slate-600'
                }`}
              >
                <FileDown size={14} />
                <span>Exportar transcript</span>
              </button>
            </div>
          )}
        </div>
      </div>

      <div className="space-y-1.5">
        <div className="flex items-center gap-2 text-slate-400 text-xs">
          <span>Inicio: {new Date(session.started_at).toLocaleString()}</span>
        </div>
        <div className="flex items-center gap-2 text-slate-400 text-xs">
          <span>Mensajes: {session.message_count}</span>
        </div>
      </div>

      {tags.length > 0 && (
        <>
          <hr className="border-slate-700/60 my-0.5" />
          <div className="flex flex-wrap gap-1.5">
            {tags.map((tag, idx) => (
              <span
                key={idx}
                className={`px-2 py-0.5 rounded-full text-[10px] font-medium border ${tagBadgeClass(tag.variant)}`}
              >
                {tag.label}
              </span>
            ))}
          </div>
        </>
      )}
    </div>
  )
}

function tagBadgeClass(variant?: TagItem['variant']): string {
  switch (variant) {
    case 'teal':
      return 'bg-teal-900/40 text-teal-300 border-teal-800/60'
    case 'slate':
      return 'bg-slate-700/50 text-slate-300 border-slate-600/50'
    case 'blue':
      return 'bg-blue-900/40 text-blue-300 border-blue-800/60'
    case 'amber':
      return 'bg-amber-900/40 text-amber-300 border-amber-800/60'
    case 'emerald':
      return 'bg-emerald-900/40 text-emerald-300 border-emerald-800/60'
    case 'red':
      return 'bg-red-900/40 text-red-300 border-red-800/60'
    case 'purple':
      return 'bg-purple-900/40 text-purple-300 border-purple-800/60'
    default:
      return 'bg-slate-700/50 text-slate-300 border-slate-600/50'
  }
}

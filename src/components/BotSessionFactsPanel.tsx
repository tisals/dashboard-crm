import { Lock } from 'lucide-react'
import type { BotFact } from '../api/types'

interface BotSessionFactsPanelProps {
  facts?: Record<string, unknown>
}

/** Fields we consider sensitive — show a Lock icon next to them. */
const SENSITIVE_KEYS = new Set(['email', 'phone', 'telefono', 'documento', 'identificacion', 'movil', 'direccion'])

function isSensitive(key: string): boolean {
  return SENSITIVE_KEYS.has(key.toLowerCase())
}

function labelize(key: string): string {
  return key
    .replace(/[_-]/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase())
}

function stringValue(v: unknown): string {
  if (v === null || v === undefined) return '—'
  if (typeof v === 'string') return v
  if (typeof v === 'number' || typeof v === 'boolean') return String(v)
  try {
    return JSON.stringify(v)
  } catch {
    return String(v)
  }
}

/**
 * Renders the structured facts of a bot session as a key-value panel.
 * Sensitive fields (email/phone/document/etc.) are flagged with a Lock icon.
 */
export function BotSessionFactsPanel({ facts }: BotSessionFactsPanelProps) {
  if (!facts || Object.keys(facts).length === 0) {
    return (
      <div className="bg-slate-800 border border-slate-700 rounded-xl p-4 text-sm text-slate-400">
        Sin facts
      </div>
    )
  }

  const items: BotFact[] = Object.entries(facts).map(([key, value]) => ({
    key,
    label: labelize(key),
    value: stringValue(value),
  }))

  return (
    <dl className="bg-slate-800 border border-slate-700 rounded-xl divide-y divide-slate-700/60">
      {items.map((item) => (
        <div key={item.key} className="px-4 py-3 flex items-center justify-between gap-3">
          <dt className="text-xs text-slate-400 flex items-center gap-2 min-w-0">
            <span className="truncate">{item.label}</span>
            {isSensitive(item.key) && <Lock size={12} data-testid="lucide-lock-icon" className="text-slate-500 flex-shrink-0" />}
          </dt>
          <dd className="text-sm text-slate-200 truncate text-right" title={item.value}>
            {item.value}
          </dd>
        </div>
      ))}
    </dl>
  )
}

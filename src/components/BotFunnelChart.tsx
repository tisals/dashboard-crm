import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell } from 'recharts'
import type { BotSession } from '../api/types'

interface BotFunnelChartProps {
  sessions: BotSession[]
}

const STAGE_ORDER: Array<{ key: BotSession['status']; label: string; color: string }> = [
  { key: 'running', label: 'En curso', color: '#14b8a6' },
  { key: 'qualified', label: 'Calificada', color: '#10b981' },
  { key: 'offer_sent', label: 'Oferta enviada', color: '#3b82f6' },
  { key: 'offer_accepted', label: 'Oferta aceptada', color: '#10b981' },
  { key: 'handoff', label: 'Handoff comercial', color: '#f59e0b' },
  { key: 'escalated', label: 'Escalada', color: '#f59e0b' },
  { key: 'abandoned', label: 'Abandonada', color: '#ef4444' },
]

/**
 * recharts BarChart over session status counts (per OQ-D2 we use BarChart, not FunnelChart,
 * because the dataset has discrete states, not progressive funnel stages).
 */
export function BotFunnelChart({ sessions }: BotFunnelChartProps) {
  const data = STAGE_ORDER.map((stage) => ({
    stage: stage.label,
    count: sessions.filter((s) => s.status === stage.key).length,
    color: stage.color,
  }))

  return (
    <div className="bg-slate-800 border border-slate-700 rounded-xl p-4" data-testid="bot-funnel-chart">
      <h3 className="text-sm font-medium text-slate-200 mb-3">Funnel de etapas</h3>
      <div className="h-64">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 8 }}>
            <CartesianGrid stroke="#1f2937" strokeDasharray="3 3" />
            <XAxis dataKey="stage" stroke="#94a3b8" tick={{ fontSize: 11 }} />
            <YAxis allowDecimals={false} stroke="#94a3b8" tick={{ fontSize: 11 }} />
            <Tooltip
              contentStyle={{ backgroundColor: '#0f172a', border: '1px solid #334155', borderRadius: 8 }}
              labelStyle={{ color: '#e2e8f0' }}
            />
            <Bar dataKey="count" radius={[6, 6, 0, 0]}>
              {data.map((d, idx) => (
                <Cell key={idx} fill={d.color} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  )
}

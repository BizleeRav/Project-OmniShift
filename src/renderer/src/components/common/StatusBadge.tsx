import type { JobStatus } from '@shared/types'
import { useTranslation } from '@renderer/i18n/useTranslation'

export function StatusBadge({ status }: { status: JobStatus }) {
  const { t } = useTranslation()

  const styles: Record<JobStatus, string> = {
    queued: 'bg-slate-500/15 text-slate-300 border-slate-500/20',
    processing: 'bg-blue-500/15 text-blue-300 border-blue-500/25',
    completed: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/25',
    failed: 'bg-rose-500/15 text-rose-300 border-rose-500/25',
    cancelled: 'bg-amber-500/15 text-amber-300 border-amber-500/25'
  }

  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded-md border text-[11px] font-medium ${styles[status]}`}
    >
      {t.common.status[status]}
    </span>
  )
}


import { AlertCircle, Ban, Check, Clock, Play, X } from 'lucide-react';

type SemanticTone = 'success' | 'warning' | 'danger' | 'info' | 'neutral';

const STATUS_MAP: Record<string, { label: string; tone: SemanticTone }> = {
  ACTIVE: { label: 'Active', tone: 'success' },
  CONFIRMED: { label: 'Confirmed', tone: 'info' },
  CHECKED_IN: { label: 'Checked In', tone: 'warning' },
  IN_CONSULTATION: { label: 'In Consultation', tone: 'info' },
  COMPLETED: { label: 'Completed', tone: 'success' },
  PAID: { label: 'Paid', tone: 'success' },
  SUCCEEDED: { label: 'Confirmed', tone: 'success' },
  WAITING: { label: 'Waiting', tone: 'warning' },
  CALLED: { label: 'Called', tone: 'info' },
  PENDING: { label: 'Pending', tone: 'warning' },
  ALTERNATIVE_PROPOSED: { label: 'Alternative Proposed', tone: 'warning' },
  PENDING_APPROVAL: { label: 'Pending Approval', tone: 'warning' },
  TRIALING: { label: 'Trial', tone: 'info' },
  PARTIAL: { label: 'Partially Paid', tone: 'warning' },
  PAST_DUE: { label: 'Past Due', tone: 'danger' },
  CANCELLED: { label: 'Cancelled', tone: 'neutral' },
  NO_SHOW: { label: 'No Show', tone: 'danger' },
  SUSPENDED: { label: 'Suspended', tone: 'danger' },
  REJECTED: { label: 'Rejected', tone: 'danger' },
  INACTIVE: { label: 'Inactive', tone: 'neutral' },
  SKIPPED: { label: 'Skipped', tone: 'neutral' },
  FAILED: { label: 'Failed', tone: 'danger' },
  REFUNDED: { label: 'Refunded', tone: 'neutral' },
  DRAFT: { label: 'Draft', tone: 'neutral' },
  EXPIRED: { label: 'Expired', tone: 'danger' },
};

const TONE_CLASSES: Record<SemanticTone, string> = {
  success: 'bg-[#45A88D]/12 text-[#123B32] border-[#45A88D]/30',
  warning: 'bg-[#E6A23C]/12 text-[#8C5A0B] border-[#E6A23C]/35',
  danger: 'bg-[#DC4545]/10 text-[#A82424] border-[#DC4545]/30',
  info: 'bg-[#1D5B4A]/10 text-[#123B32] border-[#1D5B4A]/25',
  neutral: 'bg-[#F7F9F7] text-[#66736D] border-[#E5EBE7]',
};

export function StatusBadge({ status }: { status: string }) {
  const meta = STATUS_MAP[status] ?? { label: status.replace(/_/g, ' '), tone: 'neutral' as const };

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-xs font-medium whitespace-nowrap shrink-0 ${TONE_CLASSES[meta.tone]}`}
    >
      {meta.tone === 'success' && <Check className="h-3 w-3 shrink-0" aria-hidden="true" />}
      {meta.tone === 'warning' && <Clock className="h-3 w-3 shrink-0" aria-hidden="true" />}
      {meta.tone === 'danger' && <AlertCircle className="h-3 w-3 shrink-0" aria-hidden="true" />}
      {meta.tone === 'info' && <Play className="h-2.5 w-2.5 shrink-0" aria-hidden="true" />}
      {meta.tone === 'neutral' &&
        (status === 'CANCELLED' ? (
          <X className="h-3 w-3 shrink-0" aria-hidden="true" />
        ) : (
          <Ban className="h-3 w-3 shrink-0" aria-hidden="true" />
        ))}
      <span>{meta.label}</span>
    </span>
  );
}

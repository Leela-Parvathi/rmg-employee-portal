import { AvailabilityStatus } from '../types';

const STATUS_STYLES: Record<AvailabilityStatus, { label: string; classes: string }> = {
  AVAILABLE: {
    label: 'Available',
    classes: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  },
  ALLOCATED: {
    label: 'Allocated',
    classes: 'bg-blue-100 text-blue-800 border-blue-200',
  },
  IN_INTERVIEW: {
    label: 'In Interview',
    classes: 'bg-purple-100 text-purple-800 border-purple-200',
  },
};

export function AvailabilityBadge({ status }: { status?: AvailabilityStatus | null }) {
  const s = status && STATUS_STYLES[status] ? STATUS_STYLES[status] : STATUS_STYLES.AVAILABLE;
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${s.classes}`}
    >
      {s.label}
    </span>
  );
}

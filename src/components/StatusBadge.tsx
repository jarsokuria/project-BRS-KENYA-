import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  FileEdit,
  SearchCheck,
  XCircle,
} from 'lucide-react';

interface StatusBadgeProps {
  status: string;
}

const STATUS_MAP: Record<
  string,
  { label: string; classes: string; Icon: typeof CheckCircle2 }
> = {
  draft: {
    label: 'Draft',
    classes: 'bg-slate-100 text-slate-700 border-slate-200',
    Icon: FileEdit,
  },
  pending: {
    label: 'Pending Review',
    classes: 'bg-amber-50 text-amber-800 border-amber-200',
    Icon: Clock,
  },
  submitted: {
    label: 'Submitted',
    classes: 'bg-sky-50 text-sky-800 border-sky-200',
    Icon: Clock,
  },
  under_review: {
    label: 'Under Review',
    classes: 'bg-indigo-50 text-indigo-800 border-indigo-200',
    Icon: SearchCheck,
  },
  correction_requested: {
    label: 'Corrections Needed',
    classes: 'bg-amber-50 text-amber-900 border-amber-300',
    Icon: AlertTriangle,
  },
  approved: {
    label: 'Approved',
    classes: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    Icon: CheckCircle2,
  },
  reserved: {
    label: 'Reserved (30d)',
    classes: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    Icon: CheckCircle2,
  },
  used: {
    label: 'Linked to App',
    classes: 'bg-slate-100 text-slate-700 border-slate-200',
    Icon: CheckCircle2,
  },
  auto_validated: {
    label: 'Auto-Validated',
    classes: 'bg-sky-50 text-sky-800 border-sky-200',
    Icon: CheckCircle2,
  },
  verified: {
    label: 'Officer Verified',
    classes: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    Icon: CheckCircle2,
  },
  rejected: {
    label: 'Rejected',
    classes: 'bg-rose-50 text-rose-800 border-rose-200',
    Icon: XCircle,
  },
};

export function StatusBadge({ status }: StatusBadgeProps) {
  const config = STATUS_MAP[status] || {
    label: status,
    classes: 'bg-slate-100 text-slate-700 border-slate-200',
    Icon: Clock,
  };
  const { Icon } = config;

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded border px-2 py-0.5 text-xs font-medium whitespace-nowrap shrink-0 ${config.classes}`}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{config.label}</span>
    </span>
  );
}

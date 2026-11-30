import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Copy,
  HelpCircle,
  ShieldAlert,
  XCircle,
} from 'lucide-react';

export function StatusIndicator({ status }: { status: string }) {
  const s = status.toUpperCase();

  if (s === 'VERIFIED' || s === 'APPROVED' || s === 'APPROVED_VERIFIED' || s === 'APPROVED_REMOVED') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal-700 whitespace-nowrap">
        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
        <span>{formatLabel(s)}</span>
      </span>
    );
  }

  if (s === 'SUSPICIOUS' || s === 'CRITICAL' || s === 'ACTIVE_WARNING' || s === 'REJECTED' || s === 'SUSPENDED') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-red-700 whitespace-nowrap">
        {s === 'REJECTED' || s === 'SUSPENDED' ? (
          <XCircle className="w-3.5 h-3.5 shrink-0" />
        ) : (
          <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
        )}
        <span>{formatLabel(s)}</span>
      </span>
    );
  }

  if (s === 'DUPLICATE') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-700 whitespace-nowrap">
        <Copy className="w-3.5 h-3.5 shrink-0" />
        <span>DUPLICATE</span>
      </span>
    );
  }

  if (
    s === 'PENDING' ||
    s === 'PENDING_REVIEW' ||
    s === 'UNDER_INVESTIGATION' ||
    s === 'SUBMITTED' ||
    s === 'NEEDS_EVIDENCE' ||
    s === 'UNDER_APPEAL'
  ) {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-700 whitespace-nowrap">
        {s === 'NEEDS_EVIDENCE' ? (
          <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
        ) : (
          <Clock className="w-3.5 h-3.5 shrink-0" />
        )}
        <span>{formatLabel(s)}</span>
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 whitespace-nowrap">
      <HelpCircle className="w-3.5 h-3.5 shrink-0" />
      <span>{formatLabel(s)}</span>
    </span>
  );
}

function formatLabel(s: string): string {
  return s.replace(/_/g, ' ');
}

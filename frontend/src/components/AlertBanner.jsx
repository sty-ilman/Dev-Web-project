import { AlertCircle, AlertTriangle, CheckCircle2, Info } from 'lucide-react';

const VARIANTS = {
  error: {
    container: 'border-rose-400/40 bg-rose-500/15 text-rose-100',
    icon: AlertCircle,
    iconColor: 'text-rose-300',
    role: 'alert',
  },
  success: {
    container: 'border-emerald-400/40 bg-emerald-500/15 text-emerald-100',
    icon: CheckCircle2,
    iconColor: 'text-emerald-300',
    role: 'status',
  },
  warning: {
    container: 'border-amber-400/40 bg-amber-500/15 text-amber-100',
    icon: AlertTriangle,
    iconColor: 'text-amber-300',
    role: 'alert',
  },
  info: {
    container: 'border-sky-400/40 bg-sky-500/15 text-sky-100',
    icon: Info,
    iconColor: 'text-sky-300',
    role: 'status',
  },
};

export function AlertBanner({ variant = 'info', title, children, className = '' }) {
  const style = VARIANTS[variant] || VARIANTS.info;
  const Icon = style.icon;

  return (
    <div
      role={style.role}
      className={`flex items-start gap-3 rounded-xl border px-4 py-3 text-sm ${style.container} ${className}`}
    >
      <Icon className={`mt-0.5 h-5 w-5 shrink-0 ${style.iconColor}`} />
      <div className="min-w-0 flex-1 space-y-0.5">
        {title && <p className="font-semibold text-white">{title}</p>}
        <div>{children}</div>
      </div>
    </div>
  );
}

import React from 'react';
import { AlertCircle, CheckCircle2, Info, AlertTriangle } from 'lucide-react';
import { MLBenchMark } from './MLBenchLogo';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  size?: 'sm' | 'md';
}

export const Button: React.FC<ButtonProps> = ({
  variant = 'secondary',
  size = 'md',
  className = '',
  children,
  ...rest
}) => {
  const sizeCls = size === 'sm' ? 'px-3 py-1.5 text-xs' : 'px-4 py-2 text-sm';

  const variantStyle: React.CSSProperties =
    variant === 'primary'
      ? {
          background: 'var(--brand-gradient)',
          color: 'var(--accent-text)',
          borderColor: 'transparent',
        }
      : variant === 'danger'
        ? {
            backgroundColor: 'transparent',
            color: 'var(--status-error)',
            borderColor: 'var(--status-error)',
          }
        : variant === 'ghost'
          ? {
              backgroundColor: 'transparent',
              color: 'var(--text-secondary)',
              borderColor: 'transparent',
            }
          : {
              backgroundColor: 'var(--bg-card)',
              color: 'var(--text-primary)',
              borderColor: 'var(--border-subtle)',
            };

  return (
    <button
      style={variantStyle}
      className={`inline-flex items-center justify-center gap-2 rounded-md border font-medium whitespace-nowrap shrink-0 transition-opacity hover:opacity-90 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer ${sizeCls} ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
};

export const Panel: React.FC<{
  children: React.ReactNode;
  className?: string;
  padding?: string;
}> = ({ children, className = '', padding = 'p-5' }) => (
  <div
    style={{
      backgroundColor: 'var(--bg-card)',
      borderColor: 'var(--border-subtle)',
    }}
    className={`rounded-lg border ${padding} ${className}`}
  >
    {children}
  </div>
);

export const SectionHeader: React.FC<{
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
}> = ({ title, subtitle, actions }) => (
  <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b" style={{ borderColor: 'var(--border-subtle)' }}>
    <div className="min-w-0">
      <h1
        className="text-xl font-semibold tracking-tight text-balance"
        style={{ color: 'var(--text-primary)' }}
      >
        {title}
      </h1>
      {subtitle && (
        <p className="mt-1 text-sm" style={{ color: 'var(--text-secondary)' }}>
          {subtitle}
        </p>
      )}
    </div>
    {actions && <div className="flex flex-wrap items-center gap-2 shrink-0">{actions}</div>}
  </div>
);

export const MetricTile: React.FC<{
  label: string;
  value: string | number;
  detail?: string;
  tone?: 'neutral' | 'success' | 'warning' | 'error' | 'accent';
}> = ({ label, value, detail, tone = 'neutral' }) => {
  const valueColor =
    tone === 'success'
      ? 'var(--status-success)'
      : tone === 'warning'
        ? 'var(--status-warning)'
        : tone === 'error'
          ? 'var(--status-error)'
          : tone === 'accent'
            ? 'var(--accent-primary)'
            : 'var(--text-primary)';

  return (
    <div
      style={{
        backgroundColor: 'var(--bg-card)',
        borderColor: 'var(--border-subtle)',
      }}
      className="rounded-lg border p-4"
    >
      <div className="text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
        {label}
      </div>
      <div
        className="mt-1.5 text-2xl font-semibold font-mono-tabular truncate"
        style={{ color: valueColor }}
      >
        {value}
      </div>
      {detail && (
        <div className="mt-1 text-xs truncate" style={{ color: 'var(--text-secondary)' }}>
          {detail}
        </div>
      )}
    </div>
  );
};

export const EmptyState: React.FC<{
  icon?: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}> = ({ icon, title, description, action }) => (
  <div
    style={{
      backgroundColor: 'var(--bg-card)',
      borderColor: 'var(--border-subtle)',
    }}
    className="rounded-lg border border-dashed p-10 text-center flex flex-col items-center justify-center max-w-xl mx-auto my-8"
  >
    <div className="mb-3 flex items-center justify-center gap-2 opacity-90" style={{ color: 'var(--accent-primary)' }}>
      {icon ?? <MLBenchMark size={32} />}
    </div>
    <h2 className="text-base font-semibold" style={{ color: 'var(--text-primary)' }}>
      {title}
    </h2>
    <p className="mt-1.5 text-sm max-w-md" style={{ color: 'var(--text-secondary)' }}>
      {description}
    </p>
    {action && <div className="mt-5 flex flex-wrap justify-center gap-2">{action}</div>}
  </div>
);

export const NoticeBanner: React.FC<{
  tone?: 'info' | 'success' | 'warning' | 'error';
  title?: string;
  children: React.ReactNode;
}> = ({ tone = 'info', title, children }) => {
  const color =
    tone === 'success'
      ? 'var(--status-success)'
      : tone === 'warning'
        ? 'var(--status-warning)'
        : tone === 'error'
          ? 'var(--status-error)'
          : 'var(--accent-primary)';

  const Icon =
    tone === 'success'
      ? CheckCircle2
      : tone === 'warning'
        ? AlertTriangle
        : tone === 'error'
          ? AlertCircle
          : Info;

  return (
    <div
      style={{
        backgroundColor: 'var(--bg-secondary)',
        borderColor: 'var(--border-subtle)',
      }}
      className="rounded-md border p-3.5 flex items-start gap-3 text-sm"
    >
      <Icon className="w-4 h-4 mt-0.5 shrink-0" style={{ color }} />
      <div className="min-w-0 flex-1">
        {title && (
          <div className="font-semibold mb-0.5" style={{ color: 'var(--text-primary)' }}>
            {title}
          </div>
        )}
        <div style={{ color: 'var(--text-secondary)' }}>{children}</div>
      </div>
    </div>
  );
};

export const ConfirmModal: React.FC<{
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  danger?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}> = ({ open, title, message, confirmLabel = 'Confirm', danger = false, onConfirm, onCancel }) => {
  if (!open) return null;
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
    >
      <div
        style={{
          backgroundColor: 'var(--bg-elevated)',
          borderColor: 'var(--border-subtle)',
        }}
        className="w-full max-w-md rounded-lg border p-6 shadow-xl"
      >
        <h3 id="confirm-modal-title" className="text-base font-semibold" style={{ color: 'var(--text-primary)' }}>
          {title}
        </h3>
        <p className="mt-2 text-sm" style={{ color: 'var(--text-secondary)' }}>
          {message}
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="secondary" size="sm" onClick={onCancel}>
            Cancel
          </Button>
          <Button variant={danger ? 'danger' : 'primary'} size="sm" onClick={onConfirm}>
            {confirmLabel}
          </Button>
        </div>
      </div>
    </div>
  );
};

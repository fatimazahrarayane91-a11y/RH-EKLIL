import React, { useState, useRef, useEffect } from 'react';
import { X, Check, AlertTriangle, Info, ChevronDown, Search, Loader2 } from 'lucide-react';
import clsx from 'clsx';

// ── Toast Notifications ───────────────────────────────────────────────────────
export function ToastContainer({ toasts, dismiss }) {
  const icons = { success: Check, error: X, warning: AlertTriangle, info: Info };
  const colors = {
    success: 'bg-emerald-50 border-emerald-200 text-emerald-800 dark:bg-emerald-950 dark:border-emerald-800 dark:text-emerald-300',
    error:   'bg-red-50 border-red-200 text-red-800 dark:bg-red-950 dark:border-red-800 dark:text-red-300',
    warning: 'bg-amber-50 border-amber-200 text-amber-800 dark:bg-amber-950 dark:border-amber-800 dark:text-amber-300',
    info:    'bg-blue-50 border-blue-200 text-blue-800 dark:bg-blue-950 dark:border-blue-800 dark:text-blue-300',
  };
  const iconsColors = { success:'text-emerald-500', error:'text-red-500', warning:'text-amber-500', info:'text-blue-500' };
  return (
    <div className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 max-w-sm">
      {toasts.map(t => {
        const Icon = icons[t.type] || Info;
        return (
          <div key={t.id} className={clsx('flex items-start gap-3 p-3.5 rounded-xl border shadow-lg animate-fadeIn text-sm font-medium', colors[t.type] || colors.info)}>
            <Icon size={16} className={clsx('mt-0.5 flex-shrink-0', iconsColors[t.type])} />
            <span className="flex-1">{t.msg}</span>
            <button onClick={() => dismiss(t.id)} className="flex-shrink-0 opacity-60 hover:opacity-100"><X size={14} /></button>
          </div>
        );
      })}
    </div>
  );
}

// ── Modal ─────────────────────────────────────────────────────────────────────
export function Modal({ open, onClose, title, children, size = 'md', footer }) {
  useEffect(() => {
    const handler = (e) => { if (e.key === 'Escape') onClose?.(); };
    if (open) { document.addEventListener('keydown', handler); document.body.style.overflow = 'hidden'; }
    return () => { document.removeEventListener('keydown', handler); document.body.style.overflow = ''; };
  }, [open, onClose]);

  if (!open) return null;
  const sizes = { sm:'max-w-md', md:'max-w-2xl', lg:'max-w-4xl', xl:'max-w-6xl', full:'max-w-screen-xl' };
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" onClick={e => e.target===e.currentTarget && onClose?.()}>
      <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={onClose} />
      <div className={clsx('relative bg-white dark:bg-gray-900 rounded-2xl shadow-2xl w-full animate-fadeIn border border-gray-200 dark:border-gray-800 flex flex-col max-h-[90vh]', sizes[size])}>
        {title && (
          <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200 dark:border-gray-800 flex-shrink-0">
            <h2 className="text-lg font-bold text-gray-900 dark:text-white">{title}</h2>
            {onClose && <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 text-gray-500 hover:text-gray-700 transition-colors"><X size={18} /></button>}
          </div>
        )}
        <div className="overflow-y-auto flex-1 px-6 py-5">{children}</div>
        {footer && <div className="px-6 py-4 border-t border-gray-200 dark:border-gray-800 flex-shrink-0 flex justify-end gap-3">{footer}</div>}
      </div>
    </div>
  );
}

// ── Confirm Dialog ────────────────────────────────────────────────────────────
export function ConfirmDialog({ open, onClose, onConfirm, title, message, danger }) {
  return (
    <Modal open={open} onClose={onClose} title={title || 'Confirmation'} size="sm"
      footer={<>
        <button onClick={onClose} className="btn-secondary">Annuler</button>
        <button onClick={() => { onConfirm?.(); onClose?.(); }} className={danger ? 'btn-danger' : 'btn-primary'}>{danger ? '🗑️ Supprimer' : '✓ Confirmer'}</button>
      </>}>
      <p className="text-gray-600 dark:text-gray-400 text-sm">{message}</p>
    </Modal>
  );
}

// ── Field / Input ─────────────────────────────────────────────────────────────
export function Field({ label, error, required, children, className }) {
  return (
    <div className={clsx('space-y-1.5', className)}>
      {label && <label className="label">{label}{required && <span className="text-red-500 ml-0.5">*</span>}</label>}
      {children}
      {error && <p className="text-xs text-red-500 mt-1">{error}</p>}
    </div>
  );
}

export function Input({ label, error, required, className, ...props }) {
  return (
    <Field label={label} error={error} required={required} className={className}>
      <input className={clsx('input', error && 'border-red-400 focus:ring-red-400')} {...props} />
    </Field>
  );
}

export function Select({ label, error, required, className, options = [], placeholder, ...props }) {
  return (
    <Field label={label} error={error} required={required} className={className}>
      <select className={clsx('input', error && 'border-red-400')} {...props}>
        {placeholder && <option value="">{placeholder}</option>}
        {options.map(o => <option key={o.value ?? o} value={o.value ?? o}>{o.label ?? o}</option>)}
      </select>
    </Field>
  );
}

export function Textarea({ label, error, required, className, rows = 3, ...props }) {
  return (
    <Field label={label} error={error} required={required} className={className}>
      <textarea rows={rows} className={clsx('input resize-none', error && 'border-red-400')} {...props} />
    </Field>
  );
}

// ── Badge ─────────────────────────────────────────────────────────────────────
export function Badge({ text, variant = 'default' }) {
  const variants = {
    default:  'bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300',
    success:  'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-400',
    warning:  'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-400',
    danger:   'bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-400',
    info:     'bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-400',
    primary:  'bg-primary-100 text-primary-700 dark:bg-primary-950 dark:text-primary-400',
    purple:   'bg-purple-100 text-purple-700 dark:bg-purple-950 dark:text-purple-400',
  };
  return <span className={clsx('badge', variants[variant] || variants.default)}>{text}</span>;
}

// ── Avatar ────────────────────────────────────────────────────────────────────
export function Avatar({ nom, photo, size = 10 }) {
  const initials = nom ? nom.split(' ').map(w => w[0]).slice(0,2).join('').toUpperCase() : '?';
  const colors = ['bg-blue-500','bg-emerald-500','bg-purple-500','bg-orange-500','bg-pink-500','bg-cyan-500'];
  const color = nom ? colors[nom.charCodeAt(0) % colors.length] : 'bg-gray-400';
  const s = `w-${size} h-${size}`;
  if (photo) return <img src={photo} className={`${s} rounded-full object-cover flex-shrink-0 ring-2 ring-white dark:ring-gray-900`} alt={nom} />;
  return <div className={`${s} rounded-full ${color} flex items-center justify-center text-white font-bold text-xs flex-shrink-0`}>{initials}</div>;
}

// ── Stat Card ─────────────────────────────────────────────────────────────────
export function StatCard({ icon, label, value, sub, color = 'blue', onClick }) {
  const colors = {
    blue:   'from-blue-500 to-primary-700',
    green:  'from-emerald-500 to-emerald-700',
    amber:  'from-amber-500 to-orange-600',
    red:    'from-red-500 to-red-700',
    purple: 'from-purple-500 to-purple-700',
    cyan:   'from-cyan-500 to-blue-600',
  };
  return (
    <div onClick={onClick} className={clsx('card p-5 relative overflow-hidden', onClick && 'cursor-pointer hover:shadow-md transition-shadow')}>
      <div className={clsx('absolute top-0 right-0 w-20 h-20 rounded-full -mr-6 -mt-6 bg-gradient-to-br opacity-15', colors[color] || colors.blue)} />
      <div className="relative">
        <div className="flex items-center gap-3 mb-3">
          <div className={clsx('w-10 h-10 rounded-xl flex items-center justify-center text-white text-lg bg-gradient-to-br shadow-sm', colors[color] || colors.blue)}>
            {icon}
          </div>
          <span className="text-sm text-gray-500 dark:text-gray-400 font-medium">{label}</span>
        </div>
        <p className="text-3xl font-bold text-gray-900 dark:text-white">{value}</p>
        {sub && <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">{sub}</p>}
      </div>
    </div>
  );
}

// ── Table ─────────────────────────────────────────────────────────────────────
export function Table({ cols, rows, loading, empty = 'Aucune donnée', onRowClick }) {
  return (
    <div className="overflow-x-auto rounded-xl border border-gray-200 dark:border-gray-800">
      <table className="w-full">
        <thead className="bg-gray-50 dark:bg-gray-800/50 border-b border-gray-200 dark:border-gray-800">
          <tr>{cols.map((c, i) => <th key={i} className={clsx('table-header', c.align && `text-${c.align}`)}>{c.label}</th>)}</tr>
        </thead>
        <tbody className="divide-y divide-gray-100 dark:divide-gray-800 bg-white dark:bg-gray-900">
          {loading ? (
            <tr><td colSpan={cols.length} className="py-16 text-center">
              <Loader2 size={28} className="animate-spin text-primary-500 mx-auto" />
            </td></tr>
          ) : rows.length === 0 ? (
            <tr><td colSpan={cols.length} className="py-16 text-center text-gray-400 text-sm">{empty}</td></tr>
          ) : rows.map((row, ri) => (
            <tr key={ri} onClick={() => onRowClick?.(row)} className={clsx('transition-colors', onRowClick && 'cursor-pointer hover:bg-gray-50 dark:hover:bg-gray-800/40')}>
              {cols.map((c, ci) => (
                <td key={ci} className={clsx('table-cell', c.align && `text-${c.align}`)}>
                  {c.render ? c.render(row) : row[c.key]}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// ── Search Bar ────────────────────────────────────────────────────────────────
export function SearchBar({ value, onChange, placeholder = 'Rechercher…' }) {
  return (
    <div className="relative">
      <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
      <input value={value} onChange={e => onChange(e.target.value)} placeholder={placeholder}
        className="input pl-9 w-full" />
    </div>
  );
}

// ── Page Header ───────────────────────────────────────────────────────────────
export function PageHeader({ title, subtitle, icon, actions }) {
  return (
    <div className="flex items-start justify-between mb-6">
      <div className="flex items-center gap-4">
        {icon && <div className="w-12 h-12 rounded-xl bg-primary-600 flex items-center justify-center text-white text-2xl shadow-sm">{icon}</div>}
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">{title}</h1>
          {subtitle && <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">{subtitle}</p>}
        </div>
      </div>
      {actions && <div className="flex items-center gap-2">{actions}</div>}
    </div>
  );
}

// ── Spinner ───────────────────────────────────────────────────────────────────
export function Spinner({ size = 24 }) {
  return <Loader2 size={size} className="animate-spin text-primary-500" />;
}

// ── Empty State ───────────────────────────────────────────────────────────────
export function EmptyState({ icon = '📭', title, subtitle, action }) {
  return (
    <div className="flex flex-col items-center justify-center py-20 text-center">
      <div className="text-5xl mb-4">{icon}</div>
      <h3 className="text-lg font-semibold text-gray-700 dark:text-gray-300 mb-2">{title}</h3>
      {subtitle && <p className="text-sm text-gray-500 dark:text-gray-400 mb-6 max-w-sm">{subtitle}</p>}
      {action}
    </div>
  );
}

// ── Tabs ──────────────────────────────────────────────────────────────────────
export function Tabs({ tabs, active, onChange }) {
  return (
    <div className="flex gap-0 border-b border-gray-200 dark:border-gray-800 mb-6 overflow-x-auto">
      {tabs.map(t => (
        <button key={t.key} onClick={() => onChange(t.key)}
          className={clsx('px-4 py-2.5 text-sm font-medium border-b-2 -mb-px whitespace-nowrap transition-colors',
            active === t.key
              ? 'border-primary-600 text-primary-600 dark:text-primary-400'
              : 'border-transparent text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300'
          )}>
          {t.icon && <span className="mr-1.5">{t.icon}</span>}{t.label}
        </button>
      ))}
    </div>
  );
}

// ── Loading Page ──────────────────────────────────────────────────────────────
export function LoadingPage() {
  return (
    <div className="flex items-center justify-center min-h-screen bg-gray-50 dark:bg-gray-950">
      <div className="text-center">
        <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-primary-500 to-primary-700 flex items-center justify-center mx-auto mb-4 shadow-lg">
          <span className="text-3xl">🏢</span>
        </div>
        <Spinner size={32} />
        <p className="text-gray-500 dark:text-gray-400 text-sm mt-3">Chargement…</p>
      </div>
    </div>
  );
}

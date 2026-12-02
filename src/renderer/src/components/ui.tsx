import { useEffect, type ReactNode, type ButtonHTMLAttributes, type InputHTMLAttributes, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react'
import { X } from 'lucide-react'
import { usePointerGlow } from '../lib/motion'

export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: ReactNode; actions?: ReactNode }): React.JSX.Element {
  return (
    <div className="flex items-end justify-between gap-4 mb-6">
      <div className="min-w-0">
        <h1 className="text-[28px] font-bold tracking-[-0.02em] text-slate-900">{title}</h1>
        {subtitle && <div className="text-slate-500 mt-1">{subtitle}</div>}
      </div>
      {actions && <div className="flex items-center gap-2 shrink-0">{actions}</div>}
    </div>
  )
}

/** Translucent glass slab. `tilt` (degrees) adds a gentle 3D lean toward the pointer. */
export function Card({
  children,
  className = '',
  tilt = 0,
  onClick
}: {
  children: ReactNode
  className?: string
  tilt?: number
  onClick?: () => void
}): React.JSX.Element {
  const glow = usePointerGlow(tilt)
  return (
    <div {...glow} onClick={onClick} className={`glass-card rounded-3xl ${tilt ? 'tilt' : ''} ${className}`}>
      {children}
    </div>
  )
}

export function CardHeader({ title, icon, actions, subtitle }: { title: string; icon?: ReactNode; actions?: ReactNode; subtitle?: ReactNode }): React.JSX.Element {
  return (
    <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-slate-900/[0.06] dark:border-white/[0.07]">
      <div className="flex items-center gap-2.5 min-w-0">
        {icon && <span className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0 bg-white/60 dark:bg-white/[0.07] text-sky-600 dark:text-sky-300 shadow-[inset_0_0_0_1px_var(--rim)]">{icon}</span>}
        <div className="min-w-0">
          <h2 className="font-semibold text-slate-800">{title}</h2>
          {subtitle && <div className="text-sm text-slate-500">{subtitle}</div>}
        </div>
      </div>
      {actions}
    </div>
  )
}

export function EmptyState({ icon, text, action }: { icon?: ReactNode; text: string; action?: ReactNode }): React.JSX.Element {
  return (
    <div className="flex flex-col items-center justify-center text-center py-10 px-4 text-slate-400">
      {icon && <div className="mb-3 text-slate-300">{icon}</div>}
      <p className="text-[15px]">{text}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  )
}

type Variant = 'primary' | 'secondary' | 'danger' | 'ghost' | 'danger-ghost'

const variants: Record<Variant, string> = {
  primary: 'gloss bg-sky-600 text-white hover:bg-sky-500 hover:-translate-y-px active:translate-y-0 disabled:opacity-50 disabled:hover:translate-y-0',
  secondary:
    'bg-white/60 dark:bg-white/[0.08] text-slate-700 border border-[var(--rim)] shadow-[inset_0_1px_1px_var(--el),0_4px_12px_-6px_rgb(var(--ds)/0.25)] hover:bg-white/85 dark:hover:bg-white/[0.14] disabled:text-slate-400',
  danger: 'gloss [--gloss-shadow:rgb(225_29_72/0.8)] bg-rose-600 text-white hover:bg-rose-500 disabled:opacity-50',
  ghost: 'text-slate-600 hover:bg-white/55 dark:hover:bg-white/[0.08] disabled:text-slate-300',
  'danger-ghost': 'text-rose-600 dark:text-rose-400 hover:bg-rose-50 disabled:text-rose-300'
}

export function Button({
  variant = 'primary',
  size = 'md',
  className = '',
  children,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: 'sm' | 'md' }): React.JSX.Element {
  const sz = size === 'sm' ? 'px-3 py-1.5 text-sm gap-1.5' : 'px-4 py-2.5 text-[15px] gap-2'
  return (
    <button
      type="button"
      {...rest}
      className={`inline-flex items-center justify-center rounded-xl font-medium transition-all duration-200 disabled:cursor-not-allowed ${sz} ${variants[variant]} ${className}`}
    >
      {children}
    </button>
  )
}

export function IconButton({
  title,
  children,
  className = '',
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { title: string }): React.JSX.Element {
  return (
    <button
      type="button"
      title={title}
      aria-label={title}
      {...rest}
      className={`inline-flex items-center justify-center w-9 h-9 rounded-xl text-slate-500 hover:bg-white/60 dark:hover:bg-white/[0.08] hover:text-slate-800 transition-colors disabled:opacity-30 disabled:hover:bg-transparent disabled:cursor-not-allowed ${className}`}
    >
      {children}
    </button>
  )
}

const inputBase =
  'w-full rounded-xl border border-slate-900/10 dark:border-white/10 bg-surface/70 px-3.5 py-2.5 text-[15px] text-slate-900 placeholder:text-slate-400 shadow-[inset_0_1px_2px_rgb(var(--ds)/0.08)] transition-shadow focus:outline-none focus:ring-4 focus:ring-sky-500/20 focus:border-sky-500 focus:bg-surface disabled:bg-slate-50 disabled:text-slate-500'

export function Input({ className = '', invalid, ...rest }: InputHTMLAttributes<HTMLInputElement> & { invalid?: boolean }): React.JSX.Element {
  return <input {...rest} className={`${inputBase} ${invalid ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-500/20' : ''} ${className}`} />
}

export function Select({ className = '', invalid, children, ...rest }: SelectHTMLAttributes<HTMLSelectElement> & { invalid?: boolean }): React.JSX.Element {
  return (
    <select {...rest} className={`${inputBase} ${invalid ? 'border-rose-400' : ''} ${className}`}>
      {children}
    </select>
  )
}

export function Textarea({ className = '', ...rest }: TextareaHTMLAttributes<HTMLTextAreaElement>): React.JSX.Element {
  return <textarea {...rest} className={`${inputBase} resize-y min-h-[80px] ${className}`} />
}

export function FormRow({ label, required, hint, error, children }: { label: string; required?: boolean; hint?: ReactNode; error?: string | null; children: ReactNode }): React.JSX.Element {
  return (
    <label className="block">
      <span className="block text-sm font-medium text-slate-700 mb-1.5">
        {label}
        {required && <span className="text-rose-500"> *</span>}
      </span>
      {children}
      {error ? <span className="block text-sm text-rose-600 mt-1">{error}</span> : hint ? <span className="block text-sm text-slate-500 mt-1">{hint}</span> : null}
    </label>
  )
}

export function Checkbox({ checked, onChange, label, disabled }: { checked: boolean; onChange: (v: boolean) => void; label: ReactNode; disabled?: boolean }): React.JSX.Element {
  return (
    <label className={`inline-flex items-center gap-2.5 select-none ${disabled ? 'opacity-50' : 'cursor-pointer'}`}>
      <input
        type="checkbox"
        className="w-[18px] h-[18px] rounded accent-sky-600"
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
      />
      <span className="text-[15px] text-slate-700">{label}</span>
    </label>
  )
}

export function Toggle({ checked, onChange, disabled }: { checked: boolean; onChange: (v: boolean) => void; disabled?: boolean }): React.JSX.Element {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-7 w-12 shrink-0 rounded-full transition-colors ${checked ? 'bg-sky-600 gloss' : 'bg-slate-300'} disabled:opacity-50`}
    >
      <span className={`absolute top-1 left-1 h-5 w-5 rounded-full bg-[#fff] shadow-md transition-transform duration-300 ease-[cubic-bezier(.34,1.56,.64,1)] ${checked ? 'translate-x-5' : ''}`} />
    </button>
  )
}

/** Soft colored badge for a status. */
export function StatusBadge({ label, color, size = 'md' }: { label: string; color: string; size?: 'sm' | 'md' }): React.JSX.Element {
  return (
    <span
      className={`badge-ink inline-flex items-center gap-1.5 rounded-full font-medium whitespace-nowrap shadow-[inset_0_0_0_1px_var(--edge)] ${size === 'sm' ? 'px-2 py-0.5 text-xs' : 'px-2.5 py-1 text-sm'}`}
      style={{ backgroundColor: color + '24', '--ink': shade(color, 0.7), '--ink-dark': tint(color, 0.45), '--edge': color + '33' } as React.CSSProperties}
    >
      <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: color, boxShadow: `0 0 6px ${color}` }} />
      {label}
    </span>
  )
}

function mix(hex: string, fn: (v: number) => number): string {
  const m = /^#([0-9a-f]{6})$/i.exec(hex)
  if (!m) return hex
  const n = parseInt(m[1], 16)
  const f = (v: number): string => Math.round(fn(v)).toString(16).padStart(2, '0')
  return `#${f((n >> 16) & 255)}${f((n >> 8) & 255)}${f(n & 255)}`
}
const shade = (hex: string, k: number): string => mix(hex, (v) => v * k)
const tint = (hex: string, k: number): string => mix(hex, (v) => v + (255 - v) * k)

export function Modal({
  open,
  title,
  onClose,
  children,
  footer,
  width = 'max-w-lg'
}: {
  open: boolean
  title: string
  onClose: () => void
  children: ReactNode
  footer?: ReactNode
  width?: string
}): React.JSX.Element | null {
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])
  if (!open) return null
  return (
    <div className="animate-fade-in fixed inset-0 z-40 flex items-center justify-center p-6 bg-[#0b1626]/30 backdrop-blur-[3px]" onMouseDown={onClose}>
      <div
        className={`animate-pop-in w-full ${width} max-h-full flex flex-col glass-strong rounded-3xl`}
        onMouseDown={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-900/[0.06] dark:border-white/[0.07]">
          <h2 className="text-lg font-semibold text-slate-900">{title}</h2>
          <IconButton title="Fermer" onClick={onClose}>
            <X className="w-5 h-5" />
          </IconButton>
        </div>
        <div className="px-6 py-5 overflow-y-auto">{children}</div>
        {footer && <div className="flex justify-end gap-2 px-6 py-4 border-t border-slate-900/[0.06] dark:border-white/[0.07] bg-slate-50/60 rounded-b-3xl">{footer}</div>}
      </div>
    </div>
  )
}

export function Spinner(): React.JSX.Element {
  return <div className="w-5 h-5 rounded-full border-2 border-slate-200 border-t-sky-600 animate-spin" />
}

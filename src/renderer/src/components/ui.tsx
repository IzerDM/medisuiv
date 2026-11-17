import type { ReactNode } from 'react'

export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: string; actions?: ReactNode }): React.JSX.Element {
  return (
    <div className="flex items-end justify-between gap-4 mb-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">{title}</h1>
        {subtitle && <p className="text-slate-500 mt-1">{subtitle}</p>}
      </div>
      {actions && <div className="flex items-center gap-2">{actions}</div>}
    </div>
  )
}

export function Card({ children, className = '' }: { children: ReactNode; className?: string }): React.JSX.Element {
  return <div className={`bg-white border border-slate-200 rounded-2xl ${className}`}>{children}</div>
}

export function EmptyState({ icon, text }: { icon?: ReactNode; text: string }): React.JSX.Element {
  return (
    <div className="flex flex-col items-center justify-center text-center py-10 px-4 text-slate-400">
      {icon && <div className="mb-3">{icon}</div>}
      <p className="text-[15px]">{text}</p>
    </div>
  )
}

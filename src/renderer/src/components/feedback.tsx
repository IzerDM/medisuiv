import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from 'react'
import { CheckCircle2, AlertCircle, Info, AlertTriangle } from 'lucide-react'
import { Button, Modal } from './ui'

// ---------------------------------------------------------------- Toasts

type ToastKind = 'success' | 'error' | 'info'
interface ToastMsg {
  id: number
  kind: ToastKind
  text: string
}

interface ToastApi {
  success(text: string): void
  error(text: string | unknown): void
  info(text: string): void
}

const ToastCtx = createContext<ToastApi | null>(null)

export function errorMessage(err: unknown): string {
  if (err instanceof Error) return err.message
  return String(err)
}

// ---------------------------------------------------------------- Confirm

interface ConfirmOptions {
  title: string
  message: ReactNode
  confirmLabel?: string
  cancelLabel?: string
  danger?: boolean
}

const ConfirmCtx = createContext<((o: ConfirmOptions) => Promise<boolean>) | null>(null)

export function FeedbackProvider({ children }: { children: ReactNode }): React.JSX.Element {
  const [toasts, setToasts] = useState<ToastMsg[]>([])
  const nextId = useRef(1)

  const push = useCallback((kind: ToastKind, text: string) => {
    const id = nextId.current++
    setToasts((t) => [...t, { id, kind, text }])
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), kind === 'error' ? 6000 : 3500)
  }, [])

  const toastApi = useRef<ToastApi>({
    success: (t) => push('success', t),
    error: (t) => push('error', typeof t === 'string' ? t : errorMessage(t)),
    info: (t) => push('info', t)
  }).current

  const [confirmState, setConfirmState] = useState<(ConfirmOptions & { resolve: (v: boolean) => void }) | null>(null)
  const confirm = useCallback(
    (o: ConfirmOptions) => new Promise<boolean>((resolve) => setConfirmState({ ...o, resolve })),
    []
  )
  const closeConfirm = (v: boolean): void => {
    confirmState?.resolve(v)
    setConfirmState(null)
  }

  return (
    <ToastCtx.Provider value={toastApi}>
      <ConfirmCtx.Provider value={confirm}>
        {children}
        <Modal
          open={!!confirmState}
          title={confirmState?.title ?? ''}
          onClose={() => closeConfirm(false)}
          footer={
            <>
              <Button variant="secondary" onClick={() => closeConfirm(false)}>
                {confirmState?.cancelLabel ?? 'Annuler'}
              </Button>
              <Button variant={confirmState?.danger ? 'danger' : 'primary'} onClick={() => closeConfirm(true)} autoFocus>
                {confirmState?.confirmLabel ?? 'Confirmer'}
              </Button>
            </>
          }
        >
          <div className="flex gap-4">
            {confirmState?.danger && (
              <div className="w-10 h-10 shrink-0 rounded-full bg-rose-50 text-rose-600 flex items-center justify-center">
                <AlertTriangle className="w-5 h-5" />
              </div>
            )}
            <div className="text-slate-600 leading-relaxed">{confirmState?.message}</div>
          </div>
        </Modal>
        <div className="fixed bottom-6 right-6 z-50 flex flex-col gap-2 w-96 pointer-events-none">
          {toasts.map((t) => (
            <div
              key={t.id}
              className="animate-toast-in pointer-events-auto flex items-start gap-3 rounded-xl bg-white border border-slate-200 shadow-lg px-4 py-3"
            >
              {t.kind === 'success' && <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />}
              {t.kind === 'error' && <AlertCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />}
              {t.kind === 'info' && <Info className="w-5 h-5 text-sky-600 shrink-0 mt-0.5" />}
              <span className="text-[15px] text-slate-700">{t.text}</span>
            </div>
          ))}
        </div>
      </ConfirmCtx.Provider>
    </ToastCtx.Provider>
  )
}

export function useToast(): ToastApi {
  const ctx = useContext(ToastCtx)
  if (!ctx) throw new Error('FeedbackProvider manquant')
  return ctx
}

export function useConfirm(): (o: ConfirmOptions) => Promise<boolean> {
  const ctx = useContext(ConfirmCtx)
  if (!ctx) throw new Error('FeedbackProvider manquant')
  return ctx
}

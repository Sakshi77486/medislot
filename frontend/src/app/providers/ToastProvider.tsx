import React, { createContext, useCallback, useContext, useState } from 'react';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';

type ToastTone = 'success' | 'error' | 'info' | 'warning';

interface ToastItem {
  id: string;
  title: string;
  description?: string;
  tone: ToastTone;
}

interface ToastContextValue {
  showToast: (toast: Omit<ToastItem, 'id'>) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const dismiss = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback(
    (toast: Omit<ToastItem, 'id'>) => {
      const id = `tst_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev.slice(-3), { ...toast, id }]);
      setTimeout(() => dismiss(id), 4200);
    },
    [dismiss]
  );

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      <div
        aria-live="polite"
        className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 w-full max-w-sm pointer-events-none px-4 sm:px-0"
      >
        {toasts.map((toast) => {
          const toneStyle =
            toast.tone === 'success'
              ? 'border-[#45A88D] bg-white text-[#17231F]'
              : toast.tone === 'error'
              ? 'border-[#DC4545] bg-white text-[#17231F]'
              : toast.tone === 'warning'
              ? 'border-[#E6A23C] bg-white text-[#17231F]'
              : 'border-[#E5EBE7] bg-white text-[#17231F]';

          return (
            <div
              key={toast.id}
              className={`pointer-events-auto flex items-start gap-3 rounded-lg border px-4 py-3 shadow-md transition-all ${toneStyle}`}
              role="status"
            >
              {toast.tone === 'success' && (
                <CheckCircle2 className="h-4 w-4 text-[#1D5B4A] shrink-0 mt-0.5" />
              )}
              {toast.tone === 'error' && (
                <AlertCircle className="h-4 w-4 text-[#DC4545] shrink-0 mt-0.5" />
              )}
              {toast.tone === 'warning' && (
                <AlertCircle className="h-4 w-4 text-[#E6A23C] shrink-0 mt-0.5" />
              )}
              {toast.tone === 'info' && (
                <Info className="h-4 w-4 text-[#123B32] shrink-0 mt-0.5" />
              )}
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold text-[#17231F]">{toast.title}</p>
                {toast.description && (
                  <p className="text-xs text-[#66736D] mt-0.5 leading-relaxed">
                    {toast.description}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => dismiss(toast.id)}
                aria-label="Dismiss notification"
                className="text-[#66736D] hover:text-[#17231F] p-0.5"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used inside ToastProvider');
  return ctx;
}

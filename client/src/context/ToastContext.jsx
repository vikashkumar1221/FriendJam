import React, { createContext, useContext, useState, useCallback } from 'react';
import { CheckCircle2, AlertTriangle, Info, XCircle, X } from 'lucide-react';

const ToastContext = createContext(null);

export const ToastProvider = ({ children }) => {
  const [toasts, setToasts] = useState([]);

  const dismiss = useCallback((id) => {
    setToasts(prev => prev.filter(t => t.id !== id));
  }, []);

  const addToast = useCallback((message, type = 'info', duration = 3800) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts(prev => [...prev.slice(-4), { id, message, type }]);
    if (duration > 0) {
      setTimeout(() => dismiss(id), duration);
    }
    return id;
  }, [dismiss]);

  const toast = {
    success: (msg, ms) => addToast(msg, 'success', ms),
    error: (msg, ms) => addToast(msg, 'error', ms ?? 5000),
    warning: (msg, ms) => addToast(msg, 'warning', ms),
    info: (msg, ms) => addToast(msg, 'info', ms)
  };

  return (
    <ToastContext.Provider value={{ toast, dismiss }}>
      {children}
      <div className="fixed top-4 right-4 z-[9999] flex flex-col gap-2 max-w-sm w-full pointer-events-none px-2 sm:px-0">
        {toasts.map(t => {
          const styles = {
            success: 'bg-[#101c15]/92 border-emerald-400/35 text-emerald-50',
            error: 'bg-[#211214]/92 border-rose-400/35 text-rose-50',
            warning: 'bg-[#1f1a10]/92 border-[#e89a48]/40 text-amber-50',
            info: 'bg-[#111914]/92 border-white/15 text-[#f4f6f5]'
          }[t.type] || 'bg-[#111914]/92 border-white/15 text-[#f4f6f5]';

          const Icon = {
            success: CheckCircle2,
            error: XCircle,
            warning: AlertTriangle,
            info: Info
          }[t.type] || Info;

          return (
            <div
              key={t.id}
              className={`pointer-events-auto flex items-start gap-2.5 p-3.5 rounded-2xl border shadow-xl backdrop-blur-md text-xs font-medium animate-slide-in ${styles}`}
              role="alert"
            >
              <Icon className="w-4 h-4 shrink-0 mt-0.5 opacity-90" />
              <span className="flex-1 leading-relaxed">{t.message}</span>
              <button
                onClick={() => dismiss(t.id)}
                className="opacity-60 hover:opacity-100 transition-opacity p-0.5"
                aria-label="Dismiss notification"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
};

export const useToast = () => {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used within ToastProvider');
  return ctx;
};

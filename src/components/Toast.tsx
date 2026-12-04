import { useEffect } from 'react';
import { useStore } from '../state/store';

export function Toast() {
  const toast = useStore((state) => state.toast);
  const dismiss = useStore((state) => state.dismissToast);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(dismiss, 3800);
    return () => window.clearTimeout(timer);
  }, [toast, dismiss]);

  return (
    <div className={`toast ${toast ? 'is-visible' : ''} ${toast?.kind || ''}`} role="status" aria-live="polite">
      {toast?.message || ''}
    </div>
  );
}

import { useEffect } from 'react';
import { useStore } from '../state/store';
import { Landing } from '../views/Landing';
import { Thinking } from '../views/Thinking';
import { Analysis } from '../views/Analysis';
import { AppShell } from '../views/AppShell';
import { Toast } from '../components/Toast';
import { TaskDrawer } from '../components/TaskDrawer';
import { GoalDialog } from '../views/dialogs/GoalDialog';
import { FeedbackDialog } from '../views/dialogs/FeedbackDialog';
import { AISettingsDialog } from '../views/dialogs/AISettingsDialog';
import { AIDiffDialog } from '../views/dialogs/AIDiffDialog';
import { AnalysisDialog } from '../views/dialogs/AnalysisDialog';
import { ExportImportDialog } from '../views/dialogs/ExportImportDialog';
import { ConfirmDialog } from '../views/dialogs/ConfirmDialog';
import { clearTabHash, parseTab, writeTab } from './routes';

export function App() {
  const view = useStore((state) => state.view);
  const tab = useStore((state) => state.tab);
  const dialog = useStore((state) => state.dialog);
  const plan = useStore((state) => state.plan);

  useEffect(() => {
    const sync = () => {
      if (useStore.getState().view !== 'app') return;
      const next = parseTab(location.hash);
      if (next && next !== useStore.getState().tab) useStore.getState().setTab(next);
    };
    sync();
    window.addEventListener('hashchange', sync);
    return () => window.removeEventListener('hashchange', sync);
  }, []);

  useEffect(() => {
    if (view === 'app') writeTab(tab);
    else clearTabHash();
  }, [view, tab]);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [view, tab]);

  return (
    <>
      {view === 'landing' ? <Landing /> : null}
      {view === 'thinking' ? <Thinking /> : null}
      {view === 'analysis' ? <Analysis /> : null}
      {view === 'app' ? <AppShell /> : null}

      <Toast />
      {plan ? <TaskDrawer /> : null}

      {dialog?.type === 'goal' ? <GoalDialog /> : null}
      {dialog?.type === 'feedback' ? <FeedbackDialog key={dialog.kind || 'any'} initialKind={dialog.kind} /> : null}
      {dialog?.type === 'ai-settings' ? <AISettingsDialog /> : null}
      {dialog?.type === 'ai-analysis-diff' ? <AIDiffDialog mode="analysis" /> : null}
      {dialog?.type === 'ai-route-diff' ? <AIDiffDialog mode="route" /> : null}
      {dialog?.type === 'analysis' ? <AnalysisDialog /> : null}
      {dialog?.type === 'export' ? <ExportImportDialog /> : null}
      {dialog?.type === 'confirm-new' ? <ConfirmDialog mode="confirm-new" /> : null}
      {dialog?.type === 'confirm-clear' ? <ConfirmDialog mode="confirm-clear" /> : null}
    </>
  );
}

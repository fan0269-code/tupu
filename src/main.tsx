import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './styles/legacy.css';
import './styles/app.css';
import { App } from './app/App';
import { isHydrating, useStore } from './state/store';
import { saveData } from './state/storage';

const root = document.getElementById('root');
if (!root) throw new Error('Missing #root');

// 同步用 localStorage 快照渲染首屏后，异步从 IndexedDB 加载权威数据
useStore.getState().hydrateFromIdb();

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

let saveTimer: number | null = null;
let lastWarned = 0;

function flush(): void {
  if (saveTimer !== null) {
    window.clearTimeout(saveTimer);
    saveTimer = null;
  }
  const state = useStore.getState();
  const ok = saveData({
    schemaVersion: 2,
    plan: state.plan,
    reviews: state.reviews,
    revisions: state.revisions,
    preferences: state.preferences,
    savedAt: new Date().toISOString(),
  });
  if (!ok && Date.now() - lastWarned > 8000) {
    lastWarned = Date.now();
    state.showToast('本地保存失败：浏览器存储可能已满或被禁用，请先导出数据。', 'error');
  }
}

function scheduleSave(): void {
  if (isHydrating()) return;
  if (saveTimer !== null) window.clearTimeout(saveTimer);
  saveTimer = window.setTimeout(flush, 250);
}

useStore.subscribe((state, previous) => {
  if (isHydrating()) return;
  if (
    state.plan !== previous.plan
    || state.reviews !== previous.reviews
    || state.revisions !== previous.revisions
    || state.preferences !== previous.preferences
  ) {
    scheduleSave();
  }
});

window.addEventListener('pagehide', flush);
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') flush();
});

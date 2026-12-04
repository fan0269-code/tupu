import { create } from 'zustand';
import { applyClarifyAnswers, analyzeIdea, levelLabel } from '../domain/analyze';
import { buildPlan, deriveSchedule, recalcPlan, allTasks } from '../domain/plan';
import { changeGoal, applyFeedback, recordWeekReview, setTaskStatus, updateTask, addManualTask, clonePlan, type FeedbackKind } from '../domain/feedback';
import type { AiSettings, Analysis, Level, PersistedData, Plan, Preferences, Review, Revision } from '../domain/types';
import { loadAiSettings, loadData, saveAiSettings, saveData, clearData, exportData, importData, emptyData, clearAiKey, hydrateFromIdb } from './storage';
import { analyzeWithAi, optimizeWithAi, testConnection } from '../ai/client';
import { applyAnalysisPatch, applyRoutePatch, diffAnalysis, diffRoute } from '../ai/validate';
import { clearAiCache } from '../ai/cache';
import type { AiActionState, AiError, AiResult, AnalysisDiffItem, AnalysisPatch, RouteDiffItem, RoutePatch } from '../ai/types';
import { currentWeekIndex, dateKey, startOfWeek, todayKey } from '../lib/date';

export type View = 'landing' | 'thinking' | 'analysis' | 'app';
export type Tab = 'today' | 'route' | 'review';

export type DialogState =
  | { type: 'goal' }
  | { type: 'feedback'; kind?: FeedbackKind }
  | { type: 'ai-settings' }
  | { type: 'ai-analysis-diff' }
  | { type: 'ai-route-diff' }
  | { type: 'analysis' }
  | { type: 'confirm-new' }
  | { type: 'confirm-clear' }
  | { type: 'export' }
  | null;

type Toast = { message: string; kind: 'ok' | 'warn' | 'error' } | null;

type Store = {
  plan: Plan | null;
  reviews: Review[];
  revisions: Revision[];
  preferences: Preferences;
  aiSettings: AiSettings;
  view: View;
  tab: Tab;
  analysis: Analysis | null;
  pendingPlan: Plan | null;
  clarifyAnswers: Record<string, string>;
  drawerTaskId: string | null;
  dialog: DialogState;
  aiAnalysis: AiActionState;
  aiAnalysisPatch: AnalysisPatch | null;
  aiAnalysisDiff: AnalysisDiffItem[];
  aiRoute: AiActionState;
  aiRoutePatch: RoutePatch | null;
  aiRouteDiff: RouteDiffItem[];
  toast: Toast;
  storageNotice: string | null;
  storageBlocked: boolean;
  pendingIdea: { raw: string; weeklyHours: number; weeklyTouched: boolean } | null;

  submitIdea: (raw: string, weeklyHours: number, weeklyTouched: boolean) => void;
  applyClarify: (answers: Record<string, string>) => void;
  enterWorkspace: () => void;
  restartIdea: () => void;
  openAnalysisView: () => void;
  confirmNewIdea: () => void;
  clearRoute: () => void;
  setTab: (tab: Tab) => void;
  setTheme: (theme: Preferences['theme']) => void;
  toggleTheme: () => void;
  openDialog: (dialog: DialogState) => void;
  closeDialog: () => void;
  openDrawer: (taskId: string) => void;
  closeDrawer: () => void;
  toggleTask: (taskId: string) => void;
  skipTask: (taskId: string) => void;
  saveTask: (taskId: string, patch: { notes?: string; actualMinutes?: number; actualSource?: 'manual' | 'timer' }) => void;
  addTask: (stageId: string, title: string, hours: number) => void;
  assessStage: (stageId: string, ratings: number[], note: string) => void;
  sendFeedback: (kind: FeedbackKind, note?: string, taskId?: string) => void;
  saveGoal: (outcome: string, level: Level, weeklyHours: number) => void;
  undoRevision: (revisionId: string) => void;
  reschedule: () => void;
  submitReview: (input: { blockers: string; win: string; actualMinutes: number; adjustment: 'less' | 'keep' | 'more' | 'rebalance' | 'goal' }) => void;
  persistAiSettings: (settings: AiSettings) => void;
  testAi: (settings: AiSettings) => Promise<AiResult<true>>;
  runAiAnalysis: () => Promise<void>;
  applyAiAnalysis: (acceptedIds: string[]) => void;
  runAiRoute: (note?: string) => Promise<void>;
  applyAiRoute: (acceptedIndices: number[]) => void;
  toggleStage: (stageId: string) => void;
  exportCurrent: () => string;
  importCurrent: (text: string) => { ok: boolean; error?: string };
  clearSaved: () => void;
  showToast: (message: string, kind?: 'ok' | 'warn' | 'error') => void;
  dismissToast: () => void;
  hydrateFromIdb: () => void;
};

const loaded = loadData();
const saved = loaded.data;
let hydrating = true;

/** hydrate 完成前，main.tsx 的自动保存必须让路，避免把旧 IDB 数据回写。 */
export function isHydrating(): boolean {
  return hydrating;
}

function initialPreferences(data: PersistedData): Preferences {
  return {
    theme: data.preferences?.theme ?? 'system',
    lastTab: data.preferences?.lastTab ?? 'today',
    openStageIds: data.preferences?.openStageIds ?? [],
  };
}

function initialTab(preferences: Preferences): Tab {
  if (typeof location !== 'undefined') {
    const hash = location.hash.replace(/^#/, '').toLowerCase();
    if (hash === 'today' || hash === 'route' || hash === 'review') return hash;
  }
  return preferences.lastTab;
}

function applyTheme(theme: Preferences['theme']): void {
  if (typeof document === 'undefined') return;
  if (theme === 'system') document.documentElement.removeAttribute('data-theme');
  else document.documentElement.dataset.theme = theme;
}

applyTheme(initialPreferences(saved).theme);

function nextToast(message: string, kind: 'ok' | 'warn' | 'error' = 'ok'): Toast {
  return { message, kind };
}

function findRevisionView(plan: Plan | null, analysis: Analysis | null): View {
  if (!plan && !analysis) return 'landing';
  if (analysis && !plan) return 'analysis';
  return 'app';
}

function settingsReady(settings: AiSettings): boolean {
  return Boolean(settings.enabled && settings.baseUrl && settings.model && (settings.key || /localhost|127\.0\.0\.1/.test(settings.baseUrl)));
}

export const useStore = create<Store>((set, get) => ({
  plan: saved.plan,
  reviews: saved.reviews,
  revisions: saved.revisions,
  preferences: initialPreferences(saved),
  aiSettings: loadAiSettings(),
  view: saved.plan ? 'app' : 'landing',
  tab: initialTab(initialPreferences(saved)),
  analysis: saved.plan ? saved.plan.analysis : null,
  pendingPlan: null,
  clarifyAnswers: {},
  drawerTaskId: null,
  dialog: null,
  aiAnalysis: { status: 'idle' },
  aiAnalysisPatch: null,
  aiAnalysisDiff: [],
  aiRoute: { status: 'idle' },
  aiRoutePatch: null,
  aiRouteDiff: [],
  toast: loaded.migrated
    ? nextToast('已把旧版路线迁移到 v2，完成记录已保留。')
    : loaded.error
      ? nextToast(loaded.error, 'warn')
      : null,
  storageNotice: loaded.error || null,
  storageBlocked: Boolean(loaded.storageBlocked),
  pendingIdea: null,

  hydrateFromIdb: () => {
    const state = useStore.getState();
    const current: PersistedData = {
      schemaVersion: 2,
      plan: state.plan,
      reviews: state.reviews,
      revisions: state.revisions,
      preferences: state.preferences,
      savedAt: loaded.savedAt,
    };
    void hydrateFromIdb(current).then(({ data, updated }) => {
      hydrating = false;
      if (!updated) return;
      set({
        plan: data.plan,
        reviews: data.reviews,
        revisions: data.revisions,
        preferences: initialPreferences(data),
      });
    });
  },

  submitIdea: (raw, weeklyHours, weeklyTouched) => {
    const text = raw.trim();
    if (!text) {
      set({ toast: nextToast('先写下一句想学什么。', 'warn') });
      return;
    }
    set({
      view: 'thinking',
      pendingIdea: { raw: text.slice(0, 800), weeklyHours, weeklyTouched },
      analysis: null,
      pendingPlan: null,
      clarifyAnswers: {},
      aiAnalysis: { status: 'idle' },
      aiRoute: { status: 'idle' },
      toast: null,
    });
    window.setTimeout(() => {
      const idea = get().pendingIdea;
      if (!idea) return;
      const analysis = analyzeIdea(idea.raw, { weeklyHours: idea.weeklyHours, weeklyTouched: idea.weeklyTouched });
      const plan = buildPlan(analysis);
      set({
        analysis,
        pendingPlan: plan,
        view: 'analysis',
        clarifyAnswers: {},
        toast: analysis.needsClarify ? nextToast(`还差 ${analysis.assumptions.length ? '几个' : '一点'}信息，先回答 1–3 个问题。`, 'warn') : null,
      });
    }, 380);
  },

  applyClarify: (answers) => {
    const current = get().analysis;
    if (!current) return;
    const analysis = applyClarifyAnswers(current, answers);
    const plan = buildPlan(analysis);
    set({
      analysis,
      pendingPlan: plan,
      clarifyAnswers: { ...get().clarifyAnswers, ...answers },
      toast: nextToast(plan ? `路线已生成：${plan.stages.length} 个阶段 · ${plan.totalWeeks} 周` : '还需要一点信息。', plan ? 'ok' : 'warn'),
    });
  },

  enterWorkspace: () => {
    const plan = get().pendingPlan || get().plan;
    if (!plan) return;
    set({
      plan,
      analysis: plan.analysis,
      pendingPlan: plan,
      reviews: [],
      revisions: [],
      view: 'app',
      tab: 'today',
      toast: nextToast('路线已开始。今天先完成一项。'),
    });
  },

  restartIdea: () => {
    if (get().plan) {
      set({ dialog: { type: 'confirm-new' } });
      return;
    }
    set({ view: 'landing', analysis: null, pendingPlan: null, clarifyAnswers: {}, toast: null });
  },

  openAnalysisView: () => {
    const plan = get().plan || get().pendingPlan;
    if (!plan) return;
    set({ view: 'analysis', analysis: plan.analysis, pendingPlan: plan, dialog: null });
  },

  confirmNewIdea: () => {
    set({
      view: 'landing',
      analysis: null,
      pendingPlan: null,
      clarifyAnswers: {},
      dialog: null,
      aiAnalysis: { status: 'idle' },
      aiRoute: { status: 'idle' },
      toast: nextToast('当前路线仍保留在“路线”里。想好新目标再开始。'),
    });
  },

  clearRoute: () => {
    const empty = emptyData();
    clearData();
    set({
      plan: null,
      reviews: [],
      revisions: [],
      analysis: null,
      pendingPlan: null,
      view: 'landing',
      dialog: null,
      preferences: { ...empty.preferences, theme: get().preferences.theme },
      toast: nextToast('已清除当前路线。旧数据已从本地移除。', 'warn'),
    });
  },

  setTab: (tab) => {
    set((state) => ({ tab, preferences: { ...state.preferences, lastTab: tab } }));
    if (typeof location !== 'undefined') {
      const nextHash = `#${tab}`;
      if (location.hash !== nextHash) history.replaceState(null, '', nextHash);
    }
  },

  setTheme: (theme) => {
    applyTheme(theme);
    set((state) => ({ preferences: { ...state.preferences, theme } }));
  },

  toggleTheme: () => {
    const current = get().preferences.theme;
    const resolved = current === 'system'
      ? (window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')
      : current;
    get().setTheme(resolved === 'dark' ? 'light' : 'dark');
  },

  openDialog: (dialog) => set({ dialog }),
  closeDialog: () => set({ dialog: null }),
  openDrawer: (taskId) => set({ drawerTaskId: taskId }),
  closeDrawer: () => set({ drawerTaskId: null }),

  toggleTask: (taskId) => {
    const plan = get().plan;
    if (!plan) return;
    const entry = plan.stages.flatMap((stage) => stage.tasks).find((task) => task.id === taskId);
    if (!entry) return;
    const next = setTaskStatus(plan, taskId, entry.status === 'done' ? 'todo' : 'done');
    set({
      plan: next,
      pendingPlan: next,
      analysis: next.analysis,
      toast: nextToast(entry.status === 'done' ? '已取消完成。' : `完成「${entry.title}」。`),
    });
  },

  skipTask: (taskId) => {
    const plan = get().plan;
    if (!plan) return;
    const entry = plan.stages.flatMap((stage) => stage.tasks).find((task) => task.id === taskId);
    if (!entry) return;
    const next = setTaskStatus(plan, taskId, 'skipped');
    set({ plan: next, pendingPlan: next, analysis: next.analysis, toast: nextToast(`已跳过「${entry.title}」。`, 'warn') });
  },

  saveTask: (taskId, patch) => {
    const plan = get().plan;
    if (!plan) return;
    const next = updateTask(plan, taskId, patch);
    set({ plan: next, pendingPlan: next });
  },

  addTask: (stageId, title, hours) => {
    const plan = get().plan;
    if (!plan) return;
    const next = addManualTask(plan, stageId, title, hours);
    if (next === plan) {
      set({ toast: nextToast('任务标题不能为空。', 'warn') });
      return;
    }
    set({ plan: next, pendingPlan: next, toast: nextToast('已加入任务。') });
  },

  assessStage: (stageId, ratings, note) => {
    const plan = get().plan;
    if (!plan) return;
    const next: Plan = structuredClone(plan);
    next.assessments[stageId] = { ratings, note: note.slice(0, 1000), at: new Date().toISOString() };
    next.updatedAt = new Date().toISOString();
    set({ plan: next, pendingPlan: next, toast: nextToast('阶段自评已保存。') });
  },

  sendFeedback: (kind, note = '', taskId) => {
    const plan = get().plan;
    if (!plan) return;
    const result = applyFeedback(plan, kind, note, taskId);
    if (!result) {
      set({ toast: nextToast('这个操作暂时不能应用。', 'warn') });
      return;
    }
    set({
      plan: result.plan,
      pendingPlan: result.plan,
      analysis: result.plan.analysis,
      revisions: [result.revision, ...get().revisions].slice(0, 20),
      dialog: null,
      drawerTaskId: null,
      toast: nextToast(result.revision.title),
    });
  },

  saveGoal: (outcome, level, weeklyHours) => {
    const state = get();
    const plan = state.plan || state.pendingPlan;
    if (!plan) return;
    const result = changeGoal(plan, { outcome, level, weeklyHours });
    if (!result) {
      set({ toast: nextToast('目标不能为空。', 'warn') });
      return;
    }
    if (state.plan) {
      set({
        plan: result.plan,
        pendingPlan: result.plan,
        analysis: result.plan.analysis,
        revisions: [result.revision, ...state.revisions].slice(0, 20),
        dialog: null,
        toast: nextToast(`目标已更新，路线重排为 ${result.plan.totalWeeks} 周。`),
      });
    } else {
      set({
        analysis: result.plan.analysis,
        pendingPlan: result.plan,
        dialog: null,
        toast: nextToast(`判读已更新，路线重排为 ${result.plan.totalWeeks} 周。`),
      });
    }
  },

  undoRevision: (revisionId) => {
    const revision = get().revisions.find((item) => item.id === revisionId);
    if (!revision?.snapshot) {
      set({ toast: nextToast('这条修订没有可恢复的快照。', 'warn') });
      return;
    }
    set({
      plan: revision.snapshot,
      pendingPlan: revision.snapshot,
      analysis: revision.snapshot.analysis,
      revisions: get().revisions.filter((item) => item.id !== revisionId),
      toast: nextToast('已撤销这次修订。'),
    });
  },

  reschedule: () => {
    const plan = get().plan;
    if (!plan) return;
    const before = clonePlan(plan);
    const next = clonePlan(plan);
    const week = Math.max(1, currentWeekIndex(next.startDate, todayKey()));
    deriveSchedule(next, todayKey());
    recalcPlan(next);
    const moved = allTasks(next).filter((entry) => entry.task.status === 'todo' && entry.task.plannedWeek >= week).length;
    const revision: Revision = {
      id: `r-reschedule-${Date.now().toString(36)}`,
      at: new Date().toISOString(),
      kind: 'manual',
      title: '从本周重排',
      detail: `按每周 ${next.weeklyHours} 小时，把 ${moved} 个未完成任务从第 ${week} 周重新排入；已完成任务与历史记录保持不变。`,
      beforeSummary: `${before.totalWeeks} 周 · ${before.taskCount} 任务`,
      afterSummary: `${next.totalWeeks} 周 · ${next.taskCount} 任务`,
      snapshot: before,
    };
    set({
      plan: next,
      pendingPlan: next,
      analysis: next.analysis,
      revisions: [revision, ...get().revisions].slice(0, 20),
      toast: nextToast(`已从第 ${week} 周重排 ${moved} 个未完成任务。`),
    });
  },

  submitReview: (input) => {
    const plan = get().plan;
    if (!plan) return;
    const result = recordWeekReview(plan, input);
    const week = Math.max(1, Math.min(plan.totalWeeks, currentWeekIndex(plan.startDate, todayKey())));
    const weekTasks = plan.stages.flatMap((stage) => stage.tasks).filter((task) => task.plannedWeek === week);
    const review: Review = {
      id: `rv-${Date.now().toString(36)}`,
      weekStart: dateKey(startOfWeek(new Date())),
      plannedTaskIds: weekTasks.map((task) => task.id),
      plannedHours: Math.round(weekTasks.reduce((sum, task) => sum + task.hours, 0) * 10) / 10,
      completedTaskIds: weekTasks.filter((task) => task.status === 'done').map((task) => task.id),
      actualMinutes: Math.max(0, input.actualMinutes),
      blockers: input.blockers.slice(0, 1000),
      win: input.win.slice(0, 1000),
      adjustment: input.adjustment,
      createdAt: new Date().toISOString(),
    };
    set({
      plan: result.plan,
      pendingPlan: result.plan,
      reviews: [review, ...get().reviews].slice(0, 52),
      revisions: [result.revision, ...get().revisions].slice(0, 20),
      toast: nextToast('周复盘已保存。'),
    });
  },

  persistAiSettings: (settings) => {
    const previous = get().aiSettings;
    const result = saveAiSettings(settings);
    if (!result.ok) {
      set({ toast: nextToast(result.error || 'AI 设置保存失败。', 'error') });
      return;
    }
    if (previous.baseUrl !== settings.baseUrl || previous.model !== settings.model) clearAiCache();
    set({ aiSettings: settings, dialog: null, toast: nextToast(settings.enabled ? 'AI 设置已保存。' : '已切换到规则模式。') });
  },

  testAi: async (settings) => {
    return testConnection(settings);
  },

  runAiAnalysis: async () => {
    const state = get();
    const analysis = state.analysis;
    if (!analysis) return;
    if (!settingsReady(state.aiSettings)) {
      set({ dialog: { type: 'ai-settings' }, toast: nextToast('先配置 AI 端点与密钥，或继续使用规则模式。', 'warn') });
      return;
    }
    set({ aiAnalysis: { status: 'loading' } });
    const result = await analyzeWithAi(state.aiSettings, analysis);
    if (!result.ok) {
      set({ aiAnalysis: { status: 'error', error: result.error }, toast: nextToast(result.error.message, 'error') });
      return;
    }
    const diff = diffAnalysis(analysis, result.value);
    set({
      aiAnalysis: { status: result.cached ? 'cached' : 'ok', cached: result.cached },
      aiAnalysisPatch: result.value,
      aiAnalysisDiff: diff,
      dialog: { type: 'ai-analysis-diff' },
    });
  },

  applyAiAnalysis: (acceptedIds) => {
    const state = get();
    if (!state.analysis || !state.aiAnalysisPatch) return;
    const analysis = applyAnalysisPatch(state.analysis, state.aiAnalysisPatch, acceptedIds);
    const base = state.plan || state.pendingPlan;
    let rebuilt = base ? buildPlan(analysis, { startDate: base.startDate, createdAt: base.createdAt }) : buildPlan(analysis);
    if (rebuilt && state.plan) {
      const previousByOrigin = new Map(state.plan.stages.flatMap((stage) => stage.tasks).map((task) => [task.originKey, task]));
      rebuilt.stages.forEach((stage) => stage.tasks.forEach((task) => {
        const previous = previousByOrigin.get(task.originKey);
        if (!previous) return;
        task.status = previous.status;
        task.doneAt = previous.doneAt;
        task.skippedAt = previous.skippedAt;
        task.actualMinutes = previous.actualMinutes;
        task.actualSource = previous.actualSource;
        task.notes = previous.notes;
      }));
    }
    const before = state.plan;
    const nextRevision: Revision | null = before && rebuilt ? {
      id: `r-ai-analysis-${Date.now().toString(36)}`,
      at: new Date().toISOString(),
      kind: 'ai',
      title: 'AI 判读修正',
      detail: `应用 ${acceptedIds.length} 项判读建议，路线重排为 ${rebuilt.totalWeeks} 周。`,
      beforeSummary: `${before.totalWeeks} 周 · ${before.taskCount} 任务`,
      afterSummary: `${rebuilt.totalWeeks} 周 · ${rebuilt.taskCount} 任务`,
      snapshot: before,
    } : null;
    set({
      analysis,
      pendingPlan: rebuilt,
      plan: before && rebuilt ? rebuilt : state.plan,
      revisions: nextRevision ? [nextRevision, ...state.revisions].slice(0, 20) : state.revisions,
      aiAnalysis: { status: 'ok' },
      aiAnalysisPatch: null,
      aiAnalysisDiff: [],
      dialog: null,
      toast: nextToast(`已应用 ${acceptedIds.length} 项 AI 判读建议。`),
    });
  },

  runAiRoute: async (note) => {
    const state = get();
    if (!state.plan) return;
    if (!settingsReady(state.aiSettings)) {
      set({ dialog: { type: 'ai-settings' }, toast: nextToast('先配置 AI 端点与密钥。', 'warn') });
      return;
    }
    set({ aiRoute: { status: 'loading' } });
    const result = await optimizeWithAi(state.aiSettings, state.plan, note);
    if (!result.ok) {
      set({ aiRoute: { status: 'error', error: result.error }, toast: nextToast(result.error.message, 'error') });
      return;
    }
    set({
      aiRoute: { status: result.cached ? 'cached' : 'ok', cached: result.cached },
      aiRoutePatch: result.value,
      aiRouteDiff: diffRoute(state.plan, result.value),
      dialog: { type: 'ai-route-diff' },
    });
  },

  applyAiRoute: (acceptedIndices) => {
    const state = get();
    if (!state.plan || !state.aiRoutePatch) return;
    const result = applyRoutePatch(state.plan, state.aiRoutePatch, acceptedIndices);
    const before = state.plan;
    const revision: Revision = {
      id: `r-ai-${Date.now().toString(36)}`,
      at: new Date().toISOString(),
      kind: 'ai',
      title: state.aiRoutePatch.summary || 'AI 路线优化',
      detail: `应用 ${result.applied} 个操作，路线重排为 ${result.plan.totalWeeks} 周。`,
      beforeSummary: `${before.totalWeeks} 周 · ${before.taskCount} 任务`,
      afterSummary: `${result.plan.totalWeeks} 周 · ${result.plan.taskCount} 任务`,
      snapshot: before,
    };
    set({
      plan: result.plan,
      pendingPlan: result.plan,
      analysis: result.plan.analysis,
      revisions: [revision, ...state.revisions].slice(0, 20),
      aiRoute: { status: 'ok' },
      aiRoutePatch: null,
      aiRouteDiff: [],
      dialog: null,
      toast: nextToast(`已应用 ${result.applied} 个 AI 调整。`),
    });
  },

  toggleStage: (stageId) => {
    const open = new Set(get().preferences.openStageIds);
    if (open.has(stageId)) open.delete(stageId);
    else open.add(stageId);
    set((state) => ({ preferences: { ...state.preferences, openStageIds: Array.from(open) } }));
  },

  exportCurrent: () => {
    const state = get();
    return exportData({
      schemaVersion: 2,
      plan: state.plan,
      reviews: state.reviews,
      revisions: state.revisions,
      preferences: state.preferences,
      savedAt: new Date().toISOString(),
    });
  },

  importCurrent: (text) => {
    const result = importData(text);
    if (!result.data) return { ok: false, error: result.error };
    const data = result.data;
    set({
      plan: data.plan,
      reviews: data.reviews,
      revisions: data.revisions,
      preferences: { ...get().preferences, ...data.preferences },
      analysis: data.plan?.analysis || null,
      pendingPlan: data.plan,
      view: data.plan ? 'app' : 'landing',
      dialog: null,
      toast: nextToast('导入成功。'),
    });
    return { ok: true };
  },

  clearSaved: () => {
    clearAiCache();
    get().clearRoute();
  },

  showToast: (message, kind = 'ok') => set({ toast: nextToast(message, kind) }),
  dismissToast: () => set({ toast: null }),
}));

export function usePlan(): Plan | null {
  return useStore((state) => state.plan);
}

export function useAnalysis(): Analysis | null {
  return useStore((state) => state.analysis);
}

export type Level = 'zero' | 'some' | 'exp';

export type Source = 'idea' | 'user' | 'assumption' | 'ai' | 'rule' | 'legacy';

export type Field<T> = {
  value: T;
  confidence: number;
  source: Source;
  evidence?: string;
};

export type TaskType = 'read' | 'practice' | 'project' | 'review' | 'assess';

export const TASK_TYPE_LABEL: Record<TaskType, string> = {
  read: '学习',
  practice: '实践',
  project: '项目',
  review: '复盘',
  assess: '评估',
};

export type DomainInfo = {
  key: string;
  subdomainKey?: string;
  label: string;
  mark: string;
};

export type OutcomeInfo = {
  key: string;
  text: string;
  successCriteria: string[];
};

export type DeadlineInfo = {
  weeks: number | null;
  date: string | null;
};

export type Analysis = {
  id: string;
  raw: string;
  intent: string;
  domain: Field<DomainInfo>;
  level: Field<Level>;
  outcome: Field<OutcomeInfo>;
  deadline: Field<DeadlineInfo>;
  weeklyHours: Field<number>;
  weeklySuggestion?: number;
  constraints: string[];
  motivation: string;
  assumptions: string[];
  clarifyAnswers: Record<string, string>;
  engine: 'rule' | 'rule+ai';
  needsClarify: boolean;
  confidence?: number;
};

export type Task = {
  id: string;
  originKey: string;
  title: string;
  type: TaskType;
  detail: string;
  output: string;
  acceptance: string;
  hours: number;
  optional: boolean;
  status: 'todo' | 'done' | 'skipped';
  doneAt: string | null;
  skippedAt: string | null;
  actualMinutes: number;
  actualSource: 'timer' | 'manual' | 'estimate';
  notes: string;
  plannedWeek: number;
  levelTags: Level[];
  addedBy: 'template' | 'user' | 'feedback' | 'ai';
};

export type RubricRow = {
  criterion: string;
  pass: string;
  proficient: string;
  master: string;
};

export type Stage = {
  id: string;
  index: number;
  title: string;
  tagline: string;
  objective: string;
  why: string;
  concepts: string[];
  tasks: Task[];
  deliverable: string;
  rubric: RubricRow[];
  checkpoint: { prompt: string; evidenceHint: string };
  hours: number;
  weeks: number;
};

export type Assessment = {
  ratings: number[];
  note?: string;
  at: string;
};

export type Plan = {
  schemaVersion: 2;
  id: string;
  analysis: Analysis;
  headline: string;
  outcome: string;
  startDate: string;
  deadline: string | null;
  weeklyHours: number;
  stages: Stage[];
  totalHours: number;
  totalWeeks: number;
  taskCount: number;
  createdAt: string;
  updatedAt: string;
  assessments: Record<string, Assessment>;
};

export type Review = {
  id: string;
  weekStart: string;
  plannedTaskIds: string[];
  plannedHours: number;
  completedTaskIds: string[];
  actualMinutes: number;
  blockers: string;
  win: string;
  adjustment: 'less' | 'keep' | 'more' | 'rebalance' | 'goal';
  createdAt: string;
};

export type Revision = {
  id: string;
  at: string;
  kind: 'feedback' | 'goal' | 'ai' | 'migration' | 'manual';
  title: string;
  detail: string;
  beforeSummary: string;
  afterSummary: string;
  snapshot?: Plan;
};

export type Preferences = {
  theme: 'system' | 'light' | 'dark';
  lastTab: 'today' | 'route' | 'review';
  openStageIds: string[];
};

export type AiSettings = {
  enabled: boolean;
  preset: string;
  baseUrl: string;
  model: string;
  key: string;
  remember: 'session' | 'local';
  timeoutMs: number;
  temperature: number;
};

export type PersistedData = {
  schemaVersion: 2;
  plan: Plan | null;
  reviews: Review[];
  revisions: Revision[];
  preferences: Preferences;
  savedAt: string | null;
};

export type ClarifyQuestion = {
  field: 'domain' | 'subdomain' | 'level' | 'outcome' | 'weekly' | 'deadline';
  legend: string;
  options: { value: string; label: string; hint?: string }[];
  allowCustom?: boolean;
};

export type PlanMetrics = {
  percent: number;
  doneHours: number;
  totalHours: number;
  doneTasks: number;
  skippedTasks: number;
  nextEntry: { stage: Stage; task: Task } | null;
  currentStage: Stage | null;
  finishDate: string;
  status: 'ahead' | 'onTrack' | 'behind' | 'done';
  weekIndex: number;
};

export type WeekBucket = {
  week: number;
  stageId: string;
  stageIndex: number;
  tasks: Task[];
  hours: number;
  startDate: string;
  endDate: string;
};

export type ActivityDay = {
  key: string;
  label: string;
  count: number;
  minutes: number;
  today: boolean;
};

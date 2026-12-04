import { z } from 'zod';

export const fieldSchema = <T extends z.ZodTypeAny>(value: T) =>
  z.object({
    value,
    confidence: z.number().min(0).max(1),
    source: z.enum(['idea', 'user', 'assumption', 'ai', 'rule', 'legacy']),
    evidence: z.string().max(500).optional(),
  });

export const domainInfoSchema = z.object({
  key: z.string().max(40),
  subdomainKey: z.string().max(40).optional(),
  label: z.string().max(60),
  mark: z.string().max(20),
});

export const outcomeInfoSchema = z.object({
  key: z.string().max(40),
  text: z.string().max(200),
  successCriteria: z.array(z.string().max(160)).max(8),
});

export const taskSchema = z.object({
  id: z.string().max(120),
  originKey: z.string().max(240),
  title: z.string().max(160),
  type: z.enum(['read', 'practice', 'project', 'review', 'assess']),
  detail: z.string().max(600),
  output: z.string().max(300),
  acceptance: z.string().max(300),
  hours: z.number().min(0.5).max(40),
  optional: z.boolean(),
  status: z.enum(['todo', 'done', 'skipped']),
  doneAt: z.string().nullable(),
  skippedAt: z.string().nullable(),
  actualMinutes: z.number().min(0).max(100_000),
  actualSource: z.enum(['timer', 'manual', 'estimate']),
  notes: z.string().max(4000),
  plannedWeek: z.number().min(0).max(300),
  levelTags: z.array(z.enum(['zero', 'some', 'exp'])).max(3),
  addedBy: z.enum(['template', 'user', 'feedback', 'ai']),
}).passthrough();

export const rubricSchema = z.object({
  criterion: z.string().max(200),
  pass: z.string().max(200),
  proficient: z.string().max(200),
  master: z.string().max(200),
});

export const stageSchema = z.object({
  id: z.string().max(120),
  index: z.number().min(1).max(12),
  title: z.string().max(160),
  tagline: z.string().max(200),
  objective: z.string().max(500),
  why: z.string().max(800),
  concepts: z.array(z.string().max(80)).max(12),
  tasks: z.array(taskSchema).min(1).max(20),
  deliverable: z.string().max(400),
  rubric: z.array(rubricSchema).min(1).max(8),
  checkpoint: z.object({ prompt: z.string().max(300), evidenceHint: z.string().max(300) }),
  hours: z.number().min(0).max(500),
  weeks: z.number().min(1).max(200),
}).passthrough();

export const analysisSchema = z.object({
  id: z.string().max(80),
  raw: z.string().max(2000),
  intent: z.string().max(60),
  domain: fieldSchema(domainInfoSchema),
  level: fieldSchema(z.enum(['zero', 'some', 'exp'])),
  outcome: fieldSchema(outcomeInfoSchema),
  deadline: fieldSchema(z.object({ weeks: z.number().min(0).max(200).nullable(), date: z.string().nullable() })),
  weeklyHours: fieldSchema(z.number().min(2).max(40)),
  weeklySuggestion: z.number().min(0).max(40).optional(),
  constraints: z.array(z.string().max(120)).max(12),
  motivation: z.string().max(500),
  assumptions: z.array(z.string().max(300)).max(12),
  clarifyAnswers: z.record(z.string(), z.string()).default({}),
  engine: z.enum(['rule', 'rule+ai']),
  needsClarify: z.boolean(),
  confidence: z.number().min(0).max(100).optional(),
}).passthrough();

export const planSchema = z.object({
  schemaVersion: z.literal(2),
  id: z.string().max(120),
  analysis: analysisSchema,
  headline: z.string().max(200),
  outcome: z.string().max(300),
  startDate: z.string().max(20),
  deadline: z.string().nullable(),
  weeklyHours: z.number().min(2).max(40),
  stages: z.array(stageSchema).min(1).max(12),
  totalHours: z.number().min(0),
  totalWeeks: z.number().min(0),
  taskCount: z.number().min(0),
  createdAt: z.string().max(40),
  updatedAt: z.string().max(40),
  assessments: z.record(z.string(), z.object({
    ratings: z.array(z.number().min(1).max(3)).max(8),
    note: z.string().max(1000).optional(),
    at: z.string().max(40),
  })).default({}),
}).passthrough();

export const reviewSchema = z.object({
  id: z.string().max(120),
  weekStart: z.string().max(20),
  plannedTaskIds: z.array(z.string().max(120)).max(100),
  plannedHours: z.number().min(0).max(1000),
  completedTaskIds: z.array(z.string().max(120)).max(100),
  actualMinutes: z.number().min(0).max(100_000),
  blockers: z.string().max(1000),
  win: z.string().max(1000),
  adjustment: z.enum(['less', 'keep', 'more', 'rebalance', 'goal']),
  createdAt: z.string().max(40),
}).passthrough();

export const revisionSchema = z.object({
  id: z.string().max(120),
  at: z.string().max(40),
  kind: z.enum(['feedback', 'goal', 'ai', 'migration', 'manual']),
  title: z.string().max(160),
  detail: z.string().max(1200),
  beforeSummary: z.string().max(300),
  afterSummary: z.string().max(300),
  snapshot: planSchema.optional(),
}).passthrough();

export const preferencesSchema = z.object({
  theme: z.enum(['system', 'light', 'dark']).default('system'),
  lastTab: z.enum(['today', 'route', 'review']).default('today'),
  openStageIds: z.array(z.string().max(120)).max(20).default([]),
}).default({ theme: 'system', lastTab: 'today', openStageIds: [] });

export const persistedSchema = z.object({
  schemaVersion: z.literal(2),
  plan: planSchema.nullable(),
  reviews: z.array(reviewSchema).max(200).default([]),
  revisions: z.array(revisionSchema).max(50).default([]),
  preferences: preferencesSchema,
  savedAt: z.string().nullable().default(null),
}).passthrough();

export const aiSettingsSchema = z.object({
  enabled: z.boolean().default(false),
  preset: z.string().max(40).default('deepseek'),
  baseUrl: z.string().max(300).default('https://api.deepseek.com/v1'),
  model: z.string().max(120).default('deepseek-chat'),
  key: z.string().max(400).default(''),
  remember: z.enum(['session', 'local']).default('session'),
  timeoutMs: z.number().min(5000).max(180_000).default(45_000),
  temperature: z.number().min(0).max(2).default(0.4),
}).default({
  enabled: false,
  preset: 'deepseek',
  baseUrl: 'https://api.deepseek.com/v1',
  model: 'deepseek-chat',
  key: '',
  remember: 'session',
  timeoutMs: 45_000,
  temperature: 0.4,
});

export type PersistedInput = z.infer<typeof persistedSchema>;

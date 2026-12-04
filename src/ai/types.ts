import type { Level } from '../domain/types';

export type AiErrorCode =
  | 'no_key'
  | 'bad_url'
  | 'network_or_cors'
  | 'auth_401'
  | 'forbidden_403'
  | 'model_not_found'
  | 'rate_limit_429'
  | 'timeout'
  | 'aborted'
  | 'server_5xx'
  | 'bad_json'
  | 'schema_invalid'
  | 'unknown';

export type AiError = {
  code: AiErrorCode;
  message: string;
  status?: number;
  retryable?: boolean;
};

export type AiResult<T> =
  | { ok: true; value: T; cached?: boolean }
  | { ok: false; error: AiError };

export type ChatMessage = { role: 'system' | 'user' | 'assistant'; content: string };

export type AnalysisPatch = {
  domain?: {
    key: string;
    subdomainKey?: string;
    confidence?: number;
    evidence?: string[];
  };
  level?: {
    key: Level;
    confidence?: number;
    evidence?: string[];
  };
  outcome?: {
    key?: string;
    text: string;
    successCriteria?: string[];
    confidence?: number;
    evidence?: string[];
  };
  deadline?: {
    weeks: number | null;
    confidence?: number;
    evidence?: string[];
  };
  weeklyHours?: {
    value: number;
    confidence?: number;
    evidence?: string[];
  };
  constraints?: string[];
  motivation?: string;
  assumptions?: string[];
};

export type RouteOp =
  | {
      op: 'add_task';
      stageId: string;
      title: string;
      type?: 'read' | 'practice' | 'project' | 'review' | 'assess';
      hours: number;
      detail?: string;
      output?: string;
      acceptance?: string;
    }
  | {
      op: 'update_task';
      taskId: string;
      title?: string;
      detail?: string;
      output?: string;
      acceptance?: string;
      hours?: number;
    }
  | { op: 'remove_task'; taskId: string }
  | { op: 'reorder_tasks'; stageId: string; taskIds: string[] }
  | { op: 'split_task'; taskId: string; into: { title: string; hours: number }[] }
  | { op: 'set_stage_focus'; stageId: string; objective?: string; deliverable?: string };

export type RoutePatch = {
  summary: string;
  ops: RouteOp[];
};

export type AnalysisDiffItem = {
  id: string;
  field: 'domain' | 'level' | 'outcome' | 'deadline' | 'weeklyHours' | 'constraints' | 'motivation' | 'assumptions';
  label: string;
  before: string;
  after: string;
  confidence?: number;
  evidence?: string;
  accepted: boolean;
};

export type RouteDiffItem = {
  index: number;
  label: string;
  detail: string;
  valid: boolean;
  accepted: boolean;
};

export type AiActionState = {
  status: 'idle' | 'loading' | 'ok' | 'error' | 'cached';
  error?: AiError;
  cached?: boolean;
};

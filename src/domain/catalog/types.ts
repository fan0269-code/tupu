import type { Level, OutcomeInfo, RubricRow, TaskType } from '../types';

export type TaskTemplate = {
  slug: string;
  title: string;
  type: TaskType;
  hours: number;
  detail: string;
  output: string;
  acceptance: string;
  levels?: Level[];
  optional?: boolean;
};

export type StageTemplate = {
  slug: string;
  title: string;
  tagline: string;
  objective: string;
  why: string;
  concepts: string[];
  deliverable: string;
  tasks: TaskTemplate[];
  rubric: RubricRow[];
  checkpoint: { prompt: string; evidenceHint: string };
};

export type SubdomainPack = {
  key: string;
  label: string;
  keywords: string[];
  focus: string;
};

export type DomainPack = {
  key: string;
  label: string;
  mark: string;
  keywords: string[];
  defaultOutcomeKey: string;
  outcomes: Record<string, OutcomeInfo>;
  subdomains: SubdomainPack[];
  stages: StageTemplate[];
  note?: string;
  tier: 'deep' | 'lite';
};

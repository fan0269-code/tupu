import { OUTCOME_GENERIC } from './analyze';
import type { OutcomeInfo } from './types';

export function genericOutcomeForKey(key: string, label: string, text?: string): OutcomeInfo {
  const generic = OUTCOME_GENERIC[key] || OUTCOME_GENERIC.build;
  return {
    key,
    text: text || generic.text.replace('这项能力', label),
    successCriteria: generic.criteria,
  };
}

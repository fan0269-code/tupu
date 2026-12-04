import { describe, expect, it } from 'vitest';
import { DOMAINS, DOMAIN_ORDER, genericDomain, getDomain, resolveDomainPack } from '../../src/domain/catalog';
import { analyzeIdea } from '../../src/domain/analyze';
import { buildPlan } from '../../src/domain/plan';

describe('domain registry', () => {
  it('exposes 10 deep domains, 12 lite presets and a generic fallback', () => {
    expect(DOMAIN_ORDER).toHaveLength(22);
    expect(new Set(DOMAIN_ORDER).size).toBe(22);
    const deep = DOMAIN_ORDER.filter((key) => DOMAINS[key].tier === 'deep');
    const lite = DOMAIN_ORDER.filter((key) => DOMAINS[key].tier === 'lite');
    expect(deep).toHaveLength(10);
    expect(lite).toHaveLength(12);
    DOMAIN_ORDER.forEach((key) => {
      expect(getDomain(key)).toBeTruthy();
    });
    expect(genericDomain('咖啡烘焙').key).toBe('custom');
  });

  it('gives every domain five complete stages with tasks, rubric and checkpoint', () => {
    DOMAIN_ORDER.forEach((key) => {
      const pack = DOMAINS[key];
      expect(pack.stages).toHaveLength(5);
      expect(new Set(pack.stages.map((stage) => stage.slug)).size).toBe(5);
      pack.stages.forEach((stage) => {
        expect(stage.title.length).toBeGreaterThan(0);
        expect(stage.tasks.length).toBeGreaterThanOrEqual(3);
        expect(stage.tasks.length).toBeLessThanOrEqual(8);
        expect(new Set(stage.tasks.map((task) => task.slug)).size).toBe(stage.tasks.length);
        expect(stage.rubric).toHaveLength(4);
        expect(stage.concepts.length).toBeGreaterThan(0);
        expect(stage.deliverable.length).toBeGreaterThan(0);
        expect(stage.checkpoint.prompt.length).toBeGreaterThan(0);
        expect(stage.checkpoint.evidenceHint.length).toBeGreaterThan(0);
        stage.tasks.forEach((task) => {
          expect(task.title.length).toBeGreaterThan(0);
          expect(task.output.length).toBeGreaterThan(0);
          expect(task.acceptance.length).toBeGreaterThan(0);
          expect(task.detail.length).toBeGreaterThan(0);
          expect(task.hours).toBeGreaterThanOrEqual(0.5);
          expect(task.hours).toBeLessThanOrEqual(12);
        });
      });
    });
  });

  it('resolves a subdomain focus without losing the parent pack', () => {
    const pack = resolveDomainPack('code', 'web');
    expect(pack?.label).toBe('编程与 AI · 前端 / Web');
    expect(pack?.note).toContain('网页');
    expect(pack?.stages).toHaveLength(5);
    expect(resolveDomainPack('code', 'nope')?.label).toBe('编程与 AI');
  });

  it('generates a five-stage generic route for an unknown topic', () => {
    const analysis = analyzeIdea('我想学咖啡烘焙', { weeklyHours: 6, weeklyTouched: true });
    analysis.domain = {
      value: { key: 'custom', label: '咖啡烘焙', mark: 'FIELD' },
      confidence: 1,
      source: 'user',
      evidence: '咖啡烘焙',
    };
    const plan = buildPlan(analysis);
    expect(plan?.stages).toHaveLength(5);
    expect(plan?.stages.every((stage) => stage.tasks.length >= 3)).toBe(true);
    expect(plan?.outcome).toBeTruthy();
  });
});

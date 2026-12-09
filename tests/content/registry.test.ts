import { describe, expect, it } from 'vitest';
import { REGISTRY, DEEP_DOMAIN_KEYS } from '../../scripts/content/pages/registry';
import { DOMAINS } from '../../src/domain/catalog';
import { DOMAIN_CONTENT } from '../../content/domains';

describe('content registry', () => {
  it('每个深度领域都有落地页', () => {
    const domainPaths = REGISTRY.filter((entry) => entry.type === 'domain').map((entry) => entry.domainKey);
    DEEP_DOMAIN_KEYS.forEach((key) => {
      expect(domainPaths).toContain(key);
    });
  });

  it('URL 全局唯一', () => {
    const paths = REGISTRY.map((entry) => entry.path);
    expect(new Set(paths).size).toBe(paths.length);
  });

  it('领域页数据完整（h1/description/faq/5 阶段）', () => {
    REGISTRY.filter((entry) => entry.type === 'domain' || entry.type === 'subdomain').forEach((entry) => {
      const content = DOMAIN_CONTENT[entry.domainKey!];
      const pack = DOMAINS[entry.domainKey!];
      expect(content.h1.length).toBeGreaterThan(5);
      expect(content.description.length).toBeGreaterThan(20);
      expect(content.faqs.length).toBeGreaterThanOrEqual(3);
      expect(pack.stages.length).toBe(5);
      expect(pack.stages.every((stage) => stage.tasks.length > 0)).toBe(true);
    });
  });

  it('没有独立内容的子领域不发布页面', () => {
    const paths = REGISTRY.map((entry) => entry.path);
    Object.values(DOMAINS)
      .filter((pack) => pack.tier === 'deep')
      .forEach((pack) => {
        pack.subdomains.forEach((sub) => {
          expect(paths).not.toContain(`routes/${pack.key}/${sub.key}/`);
        });
      });
  });

  it('索引、FAQ、about、templates 页存在', () => {
    const types = new Set(REGISTRY.map((entry) => entry.type));
    ['routes-index', 'guides-index', 'templates', 'faq', 'about', 'privacy', 'contact'].forEach((type) => {
      expect(types.has(type as never)).toBe(true);
    });
  });
});

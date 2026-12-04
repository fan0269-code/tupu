import { describe, expect, it } from 'vitest';
import { renderPage } from '../../scripts/content/render';
import { DomainPage, domainJsonLd } from '../../scripts/content/pages/DomainPage';
import { REGISTRY } from '../../scripts/content/pages/registry';

const codeEntry = REGISTRY.find((entry) => entry.type === 'domain' && entry.domainKey === 'code')!;

describe('domain page render', () => {
  const html = renderPage(
    { title: codeEntry.title, description: codeEntry.description, path: codeEntry.path, ogType: 'website' },
    domainJsonLd(codeEntry),
    DomainPage({ entry: codeEntry }),
  );

  it('包含 H1 与 5 个阶段', () => {
    expect(html).toContain('<h1');
    const stageMatches = html.match(/class="stage-item"/g);
    expect(stageMatches).toHaveLength(5);
  });

  it('HowTo JSON-LD 合法且 step 数 = stage 数', () => {
    const match = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
    expect(match).toBeTruthy();
    const graph = JSON.parse(match![1]) as { '@graph': { '@type': string; step?: unknown[]; mainEntity?: unknown[] }[] };
    const howTo = graph['@graph'].find((item) => item['@type'] === 'HowTo');
    expect(howTo).toBeTruthy();
    expect(howTo!.step).toHaveLength(5);
    const faq = graph['@graph'].find((item) => item['@type'] === 'FAQPage');
    expect(faq).toBeTruthy();
    expect(faq!.mainEntity!.length).toBeGreaterThanOrEqual(3);
  });

  it('JSON-LD FAQ 每个 Question 有 acceptedAnswer', () => {
    const match = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
    const graph = JSON.parse(match![1]) as { '@graph': { '@type': string; mainEntity?: { acceptedAnswer?: unknown }[] }[] };
    const faq = graph['@graph'].find((item) => item['@type'] === 'FAQPage');
    faq!.mainEntity!.forEach((question) => {
      expect(question.acceptedAnswer).toBeTruthy();
    });
  });

  it('canonical 是绝对 URL，CTA 链回应用', () => {
    expect(html).toMatch(/<link rel="canonical" href="https?:\/\//);
    expect(html).toMatch(/href="\/?\?domain=code"/);
  });
});

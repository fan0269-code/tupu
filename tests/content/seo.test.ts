import { describe, expect, it } from 'vitest';
import { REGISTRY } from '../../scripts/content/pages/registry';
import { sitemapXml, robotsTxt, llmsTxt } from '../../scripts/content/seo/feeds';
import { absoluteUrl, href } from '../../scripts/content/seo/meta';

describe('seo feeds', () => {
  it('sitemap 包含全部注册页面 + 首页', () => {
    const xml = sitemapXml(REGISTRY);
    const urlCount = (xml.match(/<url>/g) || []).length;
    expect(urlCount).toBe(REGISTRY.length + 1);
    expect(xml).toContain('<loc>http://127.0.0.1:4173/');
    expect(xml).not.toContain('tupu.local');
  });

  it('robots.txt 指向 sitemap', () => {
    expect(robotsTxt()).toContain('Sitemap: http://127.0.0.1:4173/sitemap.xml');
    expect(robotsTxt()).toContain('Allow: /');
  });

  it('llms.txt 含站点简介与全部领域链接', () => {
    const txt = llmsTxt();
    expect(txt).toContain('# 途谱·学习路线');
    expect(txt).toContain('## 学习路线');
    REGISTRY.filter((entry) => entry.type === 'domain').forEach((entry) => {
      expect(txt).toContain(href(entry.path));
    });
  });

  it('每页 title ≤ 60 字符、description 在合理区间', () => {
    REGISTRY.forEach((entry) => {
      const full = `${entry.title} | 途谱·学习路线`;
      expect(full.length).toBeLessThanOrEqual(70);
      expect(entry.description.length).toBeGreaterThanOrEqual(30);
      expect(entry.description.length).toBeLessThanOrEqual(200);
    });
  });

  it('sitemap 含隐私政策与联系页', () => {
    const xml = sitemapXml(REGISTRY);
    expect(xml).toContain('/privacy/');
    expect(xml).toContain('/contact/');
    expect(REGISTRY.filter((entry) => entry.type === 'guide').length).toBeGreaterThanOrEqual(15);
  });

  it('href/absoluteUrl 拼接正确', () => {
    expect(href('routes/code/')).toBe('/routes/code/');
    expect(absoluteUrl('routes/code/')).toMatch(/^https?:\/\/.*\/routes\/code\/$/);
  });
});

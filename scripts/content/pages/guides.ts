/**
 * 文章注册：从 content/guides/*.md 自动加载。
 * frontmatter: title / description / date / relatedDomains
 */
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export type GuideMeta = {
  slug: string;
  title: string;
  description: string;
  date: string;
  relatedDomains: string[];
};

const __dirname = dirname(fileURLToPath(import.meta.url));
const GUIDES_DIR = join(__dirname, '../../../content/guides');

function parseFrontmatter(raw: string): Omit<GuideMeta, 'slug'> {
  const match = raw.match(/^---\n([\s\S]*?)\n---\n/);
  if (!match) throw new Error('Missing frontmatter');
  const meta: Record<string, unknown> = {};
  match[1].split('\n').forEach((line) => {
    const idx = line.indexOf(':');
    if (idx < 0) return;
    const key = line.slice(0, idx).trim();
    const value = line.slice(idx + 1).trim();
    if (key === 'relatedDomains') {
      meta[key] = value
        .replace(/^\[|\]$/g, '')
        .split(',')
        .map((item) => item.trim())
        .filter(Boolean);
    } else {
      meta[key] = value;
    }
  });
  return {
    title: String(meta.title),
    description: String(meta.description),
    date: String(meta.date),
    relatedDomains: (meta.relatedDomains as string[]) || [],
  };
}

export const GUIDES: GuideMeta[] = readdirSync(GUIDES_DIR)
  .filter((file) => file.endsWith('.md'))
  .map((file) => {
    const slug = file.replace(/\.md$/, '');
    const raw = readFileSync(join(GUIDES_DIR, file), 'utf-8');
    return { slug, ...parseFrontmatter(raw) };
  })
  .sort((a, b) => (a.date < b.date ? 1 : -1));

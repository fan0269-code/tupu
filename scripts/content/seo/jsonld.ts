import { BRAND, CONTACT_EMAIL, EDITOR_NAME, type FaqItem } from '../../../content/site.config';
import { absoluteUrl, href } from './meta';

type JsonLd = Record<string, unknown>;

/** 全站共享：WebSite + SoftwareApplication */
export function siteJsonLd(): JsonLd[] {
  return [
    {
      '@type': 'WebSite',
      '@id': `${absoluteUrl('/')}#website`,
      name: BRAND.name,
      url: absoluteUrl('/'),
      description: BRAND.slogan,
      inLanguage: 'zh-CN',
      potentialAction: {
        '@type': 'SearchAction',
        target: {
          '@type': 'EntryPoint',
          urlTemplate: `${absoluteUrl('/')}?idea={search_term_string}`,
        },
        'query-input': 'required name=search_term_string',
      },
    },
    {
      '@type': 'SoftwareApplication',
      '@id': `${absoluteUrl('/')}#app`,
      name: BRAND.name,
      url: absoluteUrl('/'),
      applicationCategory: 'EducationalApplication',
      operatingSystem: 'Web',
      description: BRAND.slogan,
      inLanguage: 'zh-CN',
      offers: {
        '@type': 'Offer',
        price: '0',
        priceCurrency: 'CNY',
      },
    },
  ];
}

export function breadcrumbJsonLd(items: { name: string; path: string }[]): JsonLd {
  return {
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: item.name,
      item: absoluteUrl(item.path),
    })),
  };
}

export function faqJsonLd(faqs: FaqItem[]): JsonLd {
  return {
    '@type': 'FAQPage',
    mainEntity: faqs.map((item) => ({
      '@type': 'Question',
      name: item.q,
      acceptedAnswer: {
        '@type': 'Answer',
        text: item.a,
      },
    })),
  };
}

export type HowToStep = {
  name: string;
  text: string;
  items?: string[];
};

/** 领域落地页：HowTo（5 阶段 = 5 step） */
export function howToJsonLd(name: string, description: string, steps: HowToStep[]): JsonLd {
  return {
    '@type': 'HowTo',
    name,
    description,
    inLanguage: 'zh-CN',
    step: steps.map((step, index) => ({
      '@type': 'HowToStep',
      position: index + 1,
      name: step.name,
      text: step.text,
      ...(step.items && step.items.length
        ? {
            itemListElement: step.items.map((item, i) => ({
              '@type': 'HowToDirection',
              position: i + 1,
              text: item,
            })),
          }
        : {}),
    })),
  };
}

export function articleJsonLd(input: {
  title: string;
  description: string;
  path: string;
  datePublished: string;
}): JsonLd {
  return {
    '@type': 'Article',
    headline: input.title,
    description: input.description,
    inLanguage: 'zh-CN',
    datePublished: input.datePublished,
    author: {
      '@type': 'Person',
      name: EDITOR_NAME,
      url: absoluteUrl('about/'),
      email: CONTACT_EMAIL,
    },
    mainEntityOfPage: absoluteUrl(input.path),
    image: absoluteUrl(BRAND.ogImage.guide),
  };
}

export function itemListJsonLd(items: { name: string; path: string; description?: string }[]): JsonLd {
  return {
    '@type': 'ItemList',
    itemListElement: items.map((item, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: item.name,
      url: absoluteUrl(item.path),
      ...(item.description ? { description: item.description } : {}),
    })),
  };
}

/** 包装为 <script> 标签 */
export function renderJsonLd(graph: JsonLd[]): string {
  const payload = { '@context': 'https://schema.org', '@graph': graph };
  return `<script type="application/ld+json">${JSON.stringify(payload)}</script>`;
}

export { href };

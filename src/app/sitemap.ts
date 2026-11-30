import type { MetadataRoute } from 'next';

import { absoluteUrl } from '@/config/site';
import { getCategories, getProducts } from '@/db/queries/catalogue';
import { policies } from '@/data/policies';

/** Served at /sitemap.xml. Every new product lands here automatically. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();
  const [categories, products] = await Promise.all([
    getCategories(),
    getProducts(),
  ]);

  const staticPages: MetadataRoute.Sitemap = [
    { url: absoluteUrl('/'), changeFrequency: 'weekly', priority: 1 },
    { url: absoluteUrl('/shop'), changeFrequency: 'weekly', priority: 0.9 },
    { url: absoluteUrl('/lookbook'), changeFrequency: 'monthly', priority: 0.7 },
    { url: absoluteUrl('/about'), changeFrequency: 'yearly', priority: 0.6 },
    { url: absoluteUrl('/contact'), changeFrequency: 'yearly', priority: 0.6 },
    { url: absoluteUrl('/size-guide'), changeFrequency: 'yearly', priority: 0.4 },
  ];

  const collectionPages: MetadataRoute.Sitemap = categories.map((category) => ({
    url: absoluteUrl(`/collections/${category.id}`),
    changeFrequency: 'weekly',
    priority: 0.8,
  }));

  const productPages: MetadataRoute.Sitemap = products.map((product) => ({
    url: absoluteUrl(`/product/${product.slug}`),
    changeFrequency: 'weekly',
    priority: 0.8,
  }));

  const policyPages: MetadataRoute.Sitemap = policies.map((policy) => ({
    url: absoluteUrl(`/policies/${policy.slug}`),
    changeFrequency: 'yearly',
    priority: 0.3,
  }));

  return [
    ...staticPages,
    ...collectionPages,
    ...productPages,
    ...policyPages,
  ].map((entry) => ({ lastModified: now, ...entry }));
}

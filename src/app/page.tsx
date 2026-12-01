import type { Metadata } from 'next';

import { CollectionRail } from '@/components/home/CollectionRail';
import { FeaturedCollection } from '@/components/home/FeaturedCollection';
import { Hero } from '@/components/home/Hero';
import { InstagramSection } from '@/components/home/InstagramSection';
import { LookbookTeaser } from '@/components/home/LookbookTeaser';
import { ServicePromises } from '@/components/home/ServicePromises';
import { StoryTeaser } from '@/components/home/StoryTeaser';
import { MarqueeBand } from '@/components/ui/MarqueeBand';

export const metadata: Metadata = {
  alternates: { canonical: '/' },
};

/* The gold band under the hero. These are craft notes rather than
 * offers, so they live here next to the hero they belong to rather
 * than in the configurable announcement list. */
const CRAFT_NOTES = [
  'Kanchi temple borders',
  'Silk organza',
  'Hand-set zari',
  'Made to measure',
  'Small batches',
] as const;

export default function HomePage() {
  return (
    <>
      <Hero />
      <MarqueeBand items={CRAFT_NOTES} variant="gold" />
      <CollectionRail />
      <FeaturedCollection />
      <StoryTeaser />
      <LookbookTeaser />
      <ServicePromises />
      <InstagramSection />
    </>
  );
}

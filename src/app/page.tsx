import type { Metadata } from 'next';

import { CollectionRail } from '@/components/home/CollectionRail';
import { FeaturedCollection } from '@/components/home/FeaturedCollection';
import { Hero } from '@/components/home/Hero';
import { InstagramSection } from '@/components/home/InstagramSection';
import { Marquee } from '@/components/home/Marquee';
import { ServicePromises } from '@/components/home/ServicePromises';
import { StoryTeaser } from '@/components/home/StoryTeaser';

export const metadata: Metadata = {
  alternates: { canonical: '/' },
};

export default function HomePage() {
  return (
    <>
      <Hero />
      <Marquee />
      <CollectionRail />
      <FeaturedCollection />
      <StoryTeaser />
      <ServicePromises />
      <InstagramSection />
    </>
  );
}

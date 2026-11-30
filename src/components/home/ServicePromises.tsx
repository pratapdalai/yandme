import { Reveal } from '@/components/ui/Reveal';
import { site } from '@/config/site';

export function ServicePromises() {
  return (
    <section className="border-y border-line/70 bg-bone/40 py-14 lg:py-14">
      <div className="shell">
        <ul className="grid gap-10 sm:grid-cols-2 lg:grid-cols-4 lg:gap-8">
          {site.services.map((service, index) => (
            <Reveal as="li" key={service.title} delay={index * 70}>
              <p className="eyebrow text-sienna">
                {String(index + 1).padStart(2, '0')}
              </p>
              <h3 className="font-display mt-4 text-[1.375rem]">
                {service.title}
              </h3>
              <p className="mt-2 text-[0.8125rem] leading-relaxed text-stone">
                {service.body}
              </p>
            </Reveal>
          ))}
        </ul>
      </div>
    </section>
  );
}

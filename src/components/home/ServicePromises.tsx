import {
  ReturnIcon,
  ScissorsIcon,
  ShieldIcon,
  TruckIcon,
  type IconProps,
} from '@/components/ui/Icons';
import { Reveal } from '@/components/ui/Reveal';
import { Section } from '@/components/ui/Section';
import { site } from '@/config/site';

/* The service list is editable in config, so the icon is chosen by its
 * declared name with a sensible fallback - a renamed promise should not
 * be able to crash the home page. */
const ICONS: Record<string, (props: IconProps) => React.JSX.Element> = {
  truck: TruckIcon,
  return: ReturnIcon,
  shield: ShieldIcon,
  scissors: ScissorsIcon,
};

export function ServicePromises() {
  return (
    <Section tone="light" className="border-y border-line/70 py-14 lg:py-16">
      <div className="shell">
        <ul className="grid gap-10 sm:grid-cols-2 lg:grid-cols-4 lg:gap-8">
          {site.services.map((service, index) => {
            const Icon = ICONS[service.icon ?? ''] ?? ScissorsIcon;
            return (
              <Reveal as="li" key={service.title} delay={index * 70}>
                <Icon className="surface-accent h-6 w-6" />
                <h3 className="font-display mt-4 text-[1.25rem]">
                  {service.title}
                </h3>
                <p className="surface-muted mt-2 text-[0.8125rem] leading-relaxed">
                  {service.body}
                </p>
              </Reveal>
            );
          })}
        </ul>
      </div>
    </Section>
  );
}

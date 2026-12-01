'use client';

import { useEffect, useState } from 'react';
import { useSettings } from '@/components/SettingsProvider';

const ROTATE_MS = 5200;

export function AnnouncementBar() {
  const messages = useSettings().announcements;
  const [index, setIndex] = useState(0);

  useEffect(() => {
    if (messages.length < 2) return;

    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (reduce.matches) return;

    const id = window.setInterval(
      () => setIndex((i) => (i + 1) % messages.length),
      ROTATE_MS,
    );
    return () => window.clearInterval(id);
  }, [messages.length]);

  return (
    <div className="tone-noir">
      <div className="shell">
        <div className="relative flex h-9 items-center justify-center overflow-hidden">
          {messages.map((message, i) => (
            <p
              key={message}
              aria-hidden={i !== index}
              className="eyebrow surface-accent absolute inset-0 flex items-center justify-center px-6 text-center text-[0.8125rem] transition-all duration-700 ease-[var(--ease-luxe)] sm:text-[0.8125rem]"
              style={{
                opacity: i === index ? 1 : 0,
                transform:
                  i === index ? 'translateY(0)' : 'translateY(0.4rem)',
                pointerEvents: i === index ? 'auto' : 'none',
              }}
            >
              {message}
            </p>
          ))}
        </div>
      </div>
    </div>
  );
}

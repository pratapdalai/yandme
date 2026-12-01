import { headers } from 'next/headers';

/**
 * Structured data. Rendered as a plain script tag so it lands in the
 * static HTML and is readable by crawlers without any JavaScript.
 *
 * Carries the CSP nonce. A `type="application/ld+json"` block is data
 * rather than code and browsers do not execute it, so in practice it
 * survives a strict policy without one - but "in practice" is doing a
 * lot of work in that sentence, and the nonce costs nothing.
 */
export async function JsonLd({ data }: { data: Record<string, unknown> }) {
  const nonce = (await headers()).get('x-nonce') ?? undefined;

  return (
    <script
      type="application/ld+json"
      nonce={nonce}
      // The payload is built from our own data files, never user input.
      // The escape stops a `</script>` sequence inside any string from
      // closing this tag early.
      dangerouslySetInnerHTML={{
        __html: JSON.stringify(data).replace(/</g, '\\u003c'),
      }}
    />
  );
}

import { absoluteUrl, site } from '@/config/site';
import { formatPrice } from '@/lib/format';
import type { ProductView, Size } from '@/db/queries/catalogue';

/** Build a wa.me link with a pre-filled message. */
export function whatsappLink(message: string): string {
  const digits = site.whatsapp.number.replace(/\D/g, '');
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}

/** The message that lands in your WhatsApp when someone taps Order. */
export function productOrderMessage(
  product: ProductView,
  size?: Size | null,
  brandName: string = site.name,
): string {
  const lines = [
    `Hi ${brandName}! I'd like to order this piece:`,
    '',
    `• ${product.name}`,
    `• Style code: ${product.sku}`,
    `• Size: ${size ?? 'not chosen yet — please advise'}`,
    `• Price: ${formatPrice(product.pricePaise)}`,
    '',
    absoluteUrl(`/product/${product.slug}`),
  ];
  return lines.join('\n');
}

export function productOrderLink(
  product: ProductView,
  size?: Size | null,
): string {
  return whatsappLink(productOrderMessage(product, size));
}

/** Generic "talk to us" link used in the header, footer and contact page. */
export function generalEnquiryLink(topic?: string): string {
  return whatsappLink(
    topic
      ? `Hi ${site.name}! I have a question about ${topic}.`
      : `Hi ${site.name}! I'd like to ask about a piece.`,
  );
}

/** Styling-help link shown next to the size selector. */
export function sizeHelpLink(product: ProductView): string {
  return whatsappLink(
    `Hi ${site.name}! Could you help me pick a size for the ${product.name} (${product.sku})?`,
  );
}

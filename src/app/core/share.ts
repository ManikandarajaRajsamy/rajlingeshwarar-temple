import { apiAddress } from './api';

/**
 * The address to share for a news article. With a server it is a small page that shows WhatsApp the headline
 * and picture, then opens the article; without one it is the article itself.
 */
export function newsLink(id: string): string {
  const path = apiAddress() ? `${apiAddress()}/share/news/${encodeURIComponent(id)}` : `news/${encodeURIComponent(id)}`;
  return new URL(path, `${location.origin}/`).href;
}

export const whatsappLink = (title: string, id: string): string => `https://wa.me/?text=${encodeURIComponent(`${title}\n${newsLink(id)}`)}`;

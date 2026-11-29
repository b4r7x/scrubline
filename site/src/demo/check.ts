import { verdict } from './playlist';

// The problem to show instead of drawing, or undefined for a playlist it can draw.
export async function check(url: string): Promise<string | undefined> {
  const response = await fetch(url).catch(() => undefined);
  if (!response) return `Couldn't fetch ${url}. The server may be down, it may not send CORS headers, or it's http:// on this https:// page.`;
  return verdict(response.url, response.status, await response.text());
}

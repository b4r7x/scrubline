import { verdict } from './playlist';

// The problem to show instead of drawing, or undefined for a recording. Reads the master and its first variant.
export async function check(url: string): Promise<string | undefined> {
  const first = await read(url);
  const media = first.next ? await read(first.next) : first;
  return media.problem;
}

async function read(url: string): Promise<{ next?: string; problem?: string }> {
  const response = await fetch(url).catch(() => undefined);
  if (!response) return { problem: `Couldn't fetch ${url}. The server may be down, it may not send CORS headers, or it's http:// on this https:// page.` };
  return verdict(response.url, response.status, await response.text());
}

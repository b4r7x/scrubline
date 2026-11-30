import { verdict } from './playlist';

// The problem to show instead of drawing, or undefined for a playlist it can draw.
export async function check(url: string): Promise<string | undefined> {
  try {
    const response = await fetch(url);
    // Only the first chunk: a file that isn't a playlist can be huge, or a stream that never ends.
    const reader = response.body!.getReader();
    const { value } = await reader.read();
    reader.cancel();
    return verdict(response.url, response.status, new TextDecoder().decode(value));
  } catch {
    return `Couldn't fetch ${url}. The server may be down, it may not send CORS headers, or it's http:// on this https:// page.`;
  }
}

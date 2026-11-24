// The URLs ffmpeg opened, in order, from its log at -loglevel verbose.
export function opened(log: string): string[] {
  return [...log.matchAll(/Opening '(.+?)' for reading/g)].map((match) => match[1]);
}

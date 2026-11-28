// ?src= with / and : left as they are, so the link stays readable.
export function link(src: string): string {
  return `?src=${encodeURIComponent(src).replaceAll('%2F', '/').replaceAll('%3A', ':')}`;
}

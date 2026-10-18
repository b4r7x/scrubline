export function heading(tag: 'h2' | 'h3', text: string): HTMLHeadingElement {
  const el = document.createElement(tag);
  el.textContent = text;
  return el;
}

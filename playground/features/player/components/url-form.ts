import streams from '../../../../streams.json';

export function renderUrlForm(root: HTMLElement, onLoad: (url: string) => void): void {
  const input = document.createElement('input');
  input.type = 'url';
  input.size = 90;

  const submit = document.createElement('button');
  submit.type = 'submit';
  submit.textContent = 'Load';

  // Keeps the chosen stream in ?url= so a reload after a code change loads it again.
  // `/` and `:` stay unescaped so fixture paths read as /sine/muxed/master.m3u8.
  function load(url: string): void {
    const param = encodeURIComponent(url).replaceAll('%2F', '/').replaceAll('%3A', ':');
    history.replaceState(null, '', `?url=${param}`);
    input.value = new URL(url, location.href).href;
    onLoad(input.value);
  }

  const form = document.createElement('form');
  form.append(input, submit);
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    load(input.value);
  });

  const presetButtons = document.createElement('p');
  for (const stream of streams) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = stream.label;
    button.addEventListener('click', () => load(stream.url));
    presetButtons.append(button);
  }

  root.append(form, presetButtons);

  const initial = new URLSearchParams(location.search).get('url');
  if (initial !== null) {
    load(initial);
  }
}

import streams from '../../../../streams.json';

export function renderUrlForm(root: HTMLElement, onLoad: (url: string) => void): void {
  const input = document.createElement('input');
  input.type = 'url';
  input.size = 90;

  const submit = document.createElement('button');
  submit.type = 'submit';
  submit.textContent = 'Load';

  const form = document.createElement('form');
  form.append(input, submit);
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    onLoad(input.value);
  });

  const presetButtons = document.createElement('p');
  for (const stream of streams) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = stream.label;
    button.addEventListener('click', () => {
      const url = new URL(stream.url, location.href).href;
      input.value = url;
      onLoad(url);
    });
    presetButtons.append(button);
  }

  root.append(form, presetButtons);
}

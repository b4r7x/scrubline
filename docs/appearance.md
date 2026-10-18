# Appearance

The waveform takes one `appearance` object. It's the same in all three layers:

```ts
createWaveform({ container, media, url, appearance: { bar: { width: 2, gap: 1 } } });

element.appearance = { bar: { width: 3, gap: 1, radius: 1.5 }, align: 'bottom' };

<Waveform url={url} media={video} appearance={{ progressColor: 'var(--brand)' }} />
```

`waveform.setAppearance(next)` restyles a waveform that's already drawing. Given an object, it replaces the whole appearance, so whatever `next` leaves out goes back to its default. The element and the React component call it for you when you give them a new appearance. Neither one decodes the stream again.

To change a few options and keep the rest, pass a function. It gets a copy of the current appearance with every option filled in, typed as `FullAppearance`, and whatever you change on it is drawn:

```ts
waveform.setAppearance((a) => {
  a.bar.width = 3;
  a.gain *= 2;
});
```

## Options

Sizes are in CSS pixels.

| Option | Default | What it does |
|---|---|---|
| `height` | `100` | Height of the canvas. |
| `color` | `var(--scrubline-color, currentColor)` | The bars. |
| `progressColor` | `var(--scrubline-progress-color, var(--scrubline-color, currentColor))` | The bars left of the playhead. |
| `bar.width` | `1` | |
| `bar.gap` | `0` | Space between bars. |
| `bar.radius` | `0` | Corner radius. Half the width gives pills. |
| `bar.minHeight` | `0` | Silence still gets a bar this tall. |
| `align` | `'center'` | `center` draws the real max above the middle and the min below it. `top` and `bottom` draw the larger of the two from that edge. |
| `normalize` | `false` | Scales the loudest peak to the full height. |
| `gain` | `1` | Multiplies the height of every bar. |
| `playhead.color` | `var(--scrubline-playhead-color, red)` | |
| `playhead.width` | `1` | `0` hides it. |

A color is any CSS color string, `var()` and `currentColor` included. `color` and `progressColor` can also be a gradient across the canvas. Offsets go from 0 to 1, top to bottom or left to right:

```ts
{ direction: 'vertical', stops: [[0, '#f70'], [1, '#e42']] }
```

## Themes without JS

The default colors come from CSS variables, so a stylesheet is enough for a theme or a dark mode. Played bars take `--scrubline-color` too, unless `--scrubline-progress-color` is set:

```css
scrubline-waveform {
  --scrubline-color: #888;
  --scrubline-progress-color: #f50;
  --scrubline-playhead-color: #f50;
}
```

Setting `color` in JS doesn't change the played bars, because their default reads the variables, not `color`. Set `progressColor` as well.

A canvas can't read `var()` or `currentColor`. The waveform keeps a hidden span per color in its container and reads the resolved color back from it. That happens when the appearance is set and when one of those colors changes, not on every frame. So a variable you change on the container, or a theme class on `<html>`, shows up on the next frame.

## Not there yet

- The canvas doesn't use `devicePixelRatio`, so rounded bars look soft on a retina screen.
- The width is read once, when the waveform is made. Resizing the container doesn't redraw it.
- No hover color, no SoundCloud-style reflection, no filled-area shape, no dB scale.
- The element has no attributes for any of this, only the `appearance` property.

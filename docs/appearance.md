# Appearance

The waveform takes one `appearance` object. It's the same in all three layers:

```ts
createWaveform({ container, media, url, appearance: { bar: { width: 2, gap: 1 } } });

element.appearance = { bar: { width: 3, gap: 1, radius: 1.5 }, align: 'bottom' };

<Waveform url={url} media={video} appearance={{ progress: { color: 'var(--brand)' } }} />
```

`waveform.setAppearance(next)` restyles a waveform that's already drawing. Given an object, it replaces the whole appearance, so whatever `next` leaves out goes back to its default. The element and the React component call it for you when you give them a new appearance, and the element has a `setAppearance` of its own that takes the same object or function. Neither one decodes the stream again.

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
| `bar.width` | `1` | |
| `bar.gap` | `0` | Space between bars. |
| `bar.radius` | `0` | Corner radius. Half the width gives pills. |
| `bar.minHeight` | `0` | Silence still gets a bar this tall. |
| `bar.color` | `var(--scrubline-color, currentColor)` | |
| `align` | `'center'` | `center` draws the real max above the middle and the min below it. `top` and `bottom` draw the larger of the two from that edge. |
| `normalize` | `false` | Scales the loudest peak to the full height. |
| `gain` | `1` | Multiplies the height of every bar. |
| `progress.color` | `var(--scrubline-progress-color, var(--scrubline-color, currentColor))` | The bars left of the playhead. |
| `playhead.color` | `var(--scrubline-playhead-color, red)` | |
| `playhead.width` | `1` | `0` hides it. |

A color is any CSS color string, `var()` and `currentColor` included. `bar.color` and `progress.color` can also be a gradient across the canvas. Offsets go from 0 to 1, top to bottom or left to right:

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

Setting `bar.color` in JS doesn't change the played bars, because their default reads the variables, not `bar.color`. Set `progress.color` as well.

A canvas can't read `var()` or `currentColor`. The waveform keeps a hidden span per bar and progress color in its container and reads the resolved color back from it. That happens when the appearance is set and when one of those colors changes, not on every frame. So a variable you change on the container, or a theme class on `<html>`, shows up on the next frame.

## Progress and playhead

The bars are on a canvas. The played part is a second canvas on top of it, with the same bars in `progress.color`, cut off at the playhead. The playhead is an element over both. While the media plays only the cut and the line move. The canvases are drawn again only when new peaks come in, when the appearance or one of its colors changes, or when the container's width changes.

The line has `part="playhead"`, so CSS can do what its two options can't:

```css
scrubline-waveform::part(playhead) {
  box-shadow: 0 0 0 2px gold;
}
```

With `createWaveform` it sits in your container, so `[part~='playhead']` selects it. Its color and width are inline styles, and CSS only beats them with `!important`. Set them in `appearance`, or the color through `--scrubline-playhead-color`.

While it seeks, the waveform's root has `part="slider"`, so CSS can give it a focus ring of its own:

```css
scrubline-waveform::part(slider):focus-visible {
  outline: 2px solid gold;
  outline-offset: 2px;
}
```

With `createWaveform` or the React component the selector is `[part~='slider']:focus-visible`. A `readOnly` waveform is no slider, so it has no such part.

## Not there yet

- The canvas reads `devicePixelRatio` only when it's made, resized or given an appearance. After a zoom or a move to another screen, the bars keep the old density until one of those.
- No hover color, no SoundCloud-style reflection, no filled-area shape, no dB scale.
- The element has no attributes for any of this, only the `appearance` property and `setAppearance()`.

import { expect, test } from 'vitest';
import { keyTime, seekTime, valueText } from './slider.ts';

test('steps 5 s back on ArrowLeft and ArrowDown, and forward on ArrowRight and ArrowUp', () => {
  expect(keyTime('ArrowLeft', 10, 60)).toBe(5);
  expect(keyTime('ArrowDown', 10, 60)).toBe(5);
  expect(keyTime('ArrowRight', 10, 60)).toBe(15);
  expect(keyTime('ArrowUp', 10, 60)).toBe(15);
});

test('goes to the start on Home and to the end on End', () => {
  expect(keyTime('Home', 10, 60)).toBe(0);
  expect(keyTime('End', 10, 60)).toBe(60);
});

test('takes no other key', () => {
  expect(keyTime('Enter', 10, 60)).toBeUndefined();
  expect(keyTime('a', 10, 60)).toBeUndefined();
});

test('keeps a seek inside the stream', () => {
  expect(seekTime(-3, 6)).toBe(0);
  expect(seekTime(9, 6)).toBe(6);
  expect(seekTime(4, 6)).toBe(4);
});

test('takes no seek before the duration is known', () => {
  expect(seekTime(3, 0)).toBeUndefined();
});

test('reads the time and the duration as minutes and seconds', () => {
  expect(valueText(65.9, 634)).toBe('1:05 of 10:34');
  expect(valueText(3, 6)).toBe('0:03 of 0:06');
});

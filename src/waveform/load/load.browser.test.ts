import { expect, test } from 'vitest';
import { loadPeaks, type Message } from './load.ts';

test("yields a VOD's duration once, before its peaks", async () => {
  const messages: Message[] = [];
  // A URL nothing has cached, so the peaks come batch by batch.
  for await (const message of loadPeaks(`/sine/separate/master.m3u8?${Math.random()}`, 480)) {
    messages.push(message);
  }

  expect(messages.filter((message) => 'duration' in message)).toEqual([messages[0]]);
  expect(messages.filter((message) => 'data' in message).length).toBeGreaterThan(1);
});

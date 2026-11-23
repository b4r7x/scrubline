const SEEK_STEP = 5;

export function keyTime(key: string, time: number, duration: number): number | undefined {
  if (key === 'ArrowLeft' || key === 'ArrowDown') {
    return time - SEEK_STEP;
  }
  if (key === 'ArrowRight' || key === 'ArrowUp') {
    return time + SEEK_STEP;
  }
  if (key === 'Home') {
    return 0;
  }
  if (key === 'End') {
    return duration;
  }
}

export function valueText(time: number, duration: number): string {
  return `${clock(time)} of ${clock(duration)}`;
}

function clock(seconds: number): string {
  return `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;
}

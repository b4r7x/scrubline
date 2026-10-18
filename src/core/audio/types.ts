export type AudioChunk = {
  timestamp: number;
  sampleRate: number;
  channels: Float32Array[];
};

export type AudioInfo = { duration: number; sampleRate: number; channels: number };

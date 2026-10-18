export type AudioChunk = {
  timestamp: number;
  sampleRate: number;
  channels: Float32Array[];
};

export type AudioInfo = {
  /** In seconds, from the playlists. */
  duration: number;
  sampleRate: number;
  channels: number;
};

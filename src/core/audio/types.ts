export type AudioChunk = {
  timestamp: number;
  sampleRate: number;
  channels: Float32Array[];
};

/** The stream's audio track as audioInfo() reads it, without decoding it. */
export type AudioInfo = {
  /** In seconds, from the playlists. */
  duration: number;
  sampleRate: number;
  channels: number;
};

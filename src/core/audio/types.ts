/** A run of decoded audio, as decodeAudio() yields it. */
export type AudioChunk = {
  /** In seconds, from the start of the stream. */
  timestamp: number;
  sampleRate: number;
  /** One array of samples per channel, all the same length, from -1 to 1; a decoder can go slightly past them. */
  channels: Float32Array[];
};

/** The stream's audio track as audioInfo() reads it, without decoding it. */
export type AudioInfo = {
  /** In seconds, from the playlists. */
  duration: number;
  sampleRate: number;
  channels: number;
};

// Pair i starts i * samplesPerPeak / sampleRate seconds into the audio.
export type PeakBatch = {
  sampleRate: number;
  data: number[];
};


#!/bin/sh
# Generates the HLS fixtures with ffmpeg and audiowaveform; docs/structure.md and docs/testing.md say what each is.
set -eu
cd "$(dirname "$0")"

VIDEO="testsrc2=size=640x360:rate=25:duration=6"
AUDIO="aevalsrc=0.5*sin(2*PI*440*t):c=stereo:s=48000:d=6"
SCALE="[0:v]split=3[v360][a][b];[a]scale=320:180[v180];[b]scale=160:90[v90]"

rm -rf sine
mkdir -p sine/separate sine/muxed sine/heaac

(
  cd sine/separate
  ffmpeg -loglevel error -f lavfi -i "$VIDEO" -f lavfi -i "$AUDIO" \
    -filter_complex "$SCALE" \
    -map "[v360]" -map "[v180]" -map "[v90]" -map 1:a \
    -c:v libx264 -b:v:0 300k -b:v:1 120k -b:v:2 50k -g 50 \
    -c:a aac -b:a 128k \
    -f hls -hls_time 2 -hls_playlist_type vod -hls_segment_type fmp4 \
    -hls_segment_filename "%v/s%d.m4s" -master_pl_name master.m3u8 \
    -var_stream_map "a:0,agroup:audio,name:audio,language:en v:0,agroup:audio,name:360p v:1,agroup:audio,name:180p v:2,agroup:audio,name:90p" \
    "%v/playlist.m3u8"
  # Drop the audio-only variant ffmpeg adds (its STREAM-INF, URI and blank line): the Shaka master has none.
  awk '/^#EXT-X-STREAM-INF:.*CODECS="mp4a\.40\.2",/ { skip = 3 } skip > 0 { skip--; next } { print }' \
    master.m3u8 > master.tmp && mv master.tmp master.m3u8
)

(
  cd sine/muxed
  ffmpeg -loglevel error -f lavfi -i "$VIDEO" -f lavfi -i "$AUDIO" \
    -filter_complex "$SCALE" \
    -map "[v180]" -map 1:a -map "[v90]" -map 1:a -map "[v360]" -map 1:a \
    -c:v libx264 -b:v:0 120k -b:v:1 50k -b:v:2 300k -g 50 \
    -c:a aac -b:a:0 128k -b:a:1 64k -b:a:2 128k \
    -f hls -hls_time 2 -hls_playlist_type vod \
    -hls_segment_filename "%v/s%d.ts" -master_pl_name master.m3u8 \
    -var_stream_map "v:0,a:0,name:180p v:1,a:1,name:90p v:2,a:2,name:360p" \
    "%v/playlist.m3u8"
)

# HE-AAC v2 (-profile:a 28) takes AudioToolbox's aac_at, so macOS: ffmpeg's own AAC encoder has none.
ffmpeg -loglevel error -f lavfi -i "aevalsrc=0.5*sin(2*PI*440*t):c=stereo:s=44100:d=6" \
  -c:a aac_at -profile:a 28 -b:a 32k \
  -f hls -hls_time 2 -hls_playlist_type vod -hls_segment_filename "sine/heaac/s%d.ts" sine/heaac/playlist.m3u8

# The rendition peaks() decodes: the audio one, and in the muxed stream the lowest variant.
for rendition in separate/audio muxed/90p; do
  # Cut where peaks() starts: at the cheapest video's first frame, which is 0 for Mediabunny.
  start=$(ffprobe -v error -select_streams v:0 -show_entries stream=start_time -of csv=p=0 "sine/${rendition%/*}/90p/playlist.m3u8" | head -n 1)
  ffmpeg -loglevel error -copyts -i "sine/$rendition/playlist.m3u8" -map 0:a -af "atrim=start=$start" -c:a pcm_s16le sine/peaks.wav
  audiowaveform -q -i sine/peaks.wav -o "sine/${rendition%/*}/peaks.json" -z 480 -b 16
  rm sine/peaks.wav
done

# What thumbnails() takes at the segment starts: Chromium converts untagged video as BT.709, chroma not interpolated.
# -ss picks the wrong frame on these playlists, so select by number: 25 fps.
for fixture in separate muxed; do
  mkdir -p sine/$fixture/frames
  for time in 0 2 4; do
    ffmpeg -loglevel error -i sine/$fixture/90p/playlist.m3u8 -frames:v 1 \
      -vf "select=eq(n\,$((time * 25))),scale=in_color_matrix=bt709:flags=neighbor+accurate_rnd+full_chroma_int" \
      sine/$fixture/frames/$time.png
  done
done

#!/bin/sh
# Generates the HLS fixtures: 6 s of a 440 Hz sine (amplitude 0.5, stereo, 48 kHz)
# over a test pattern, packaged like the two real example streams.
#   sine-separate/  like Shaka: fMP4, 3 video-only variants + one audio rendition
#   sine-muxed/     like Mux: TS, 3 variants with muxed audio, lowest bandwidth not listed first
set -eu
cd "$(dirname "$0")"

VIDEO="testsrc2=size=640x360:rate=25:duration=6"
AUDIO="aevalsrc=0.5*sin(2*PI*440*t)|0.5*sin(2*PI*440*t):s=48000:d=6"
SCALE="[0:v]split=3[v360][a][b];[a]scale=320:180[v180];[b]scale=160:90[v90]"
GOP="-g 50 -keyint_min 50 -sc_threshold 0"

rm -rf sine-separate sine-muxed
mkdir sine-separate sine-muxed

(
  cd sine-separate
  ffmpeg -hide_banner -loglevel error -f lavfi -i "$VIDEO" -f lavfi -i "$AUDIO" \
    -filter_complex "$SCALE" \
    -map "[v360]" -map "[v180]" -map "[v90]" -map 1:a \
    -c:v libx264 -b:v:0 300k -b:v:1 120k -b:v:2 50k $GOP \
    -c:a aac -b:a 128k \
    -f hls -hls_time 2 -hls_playlist_type vod -hls_segment_type fmp4 \
    -hls_segment_filename "%v/s%d.m4s" -hls_fmp4_init_filename init.mp4 \
    -master_pl_name master.m3u8 \
    -var_stream_map "a:0,agroup:audio,name:audio,language:en v:0,agroup:audio,name:360p v:1,agroup:audio,name:180p v:2,agroup:audio,name:90p" \
    "%v/playlist.m3u8"
  # ffmpeg also lists the audio rendition as an audio-only variant. The Shaka master
  # doesn't have one, so drop that STREAM-INF, its URI line and the blank line after.
  awk '/^#EXT-X-STREAM-INF:.*CODECS="mp4a\.40\.2",/ { skip = 3 } skip > 0 { skip--; next } { print }' \
    master.m3u8 > master.tmp && mv master.tmp master.m3u8
)

(
  cd sine-muxed
  ffmpeg -hide_banner -loglevel error -f lavfi -i "$VIDEO" -f lavfi -i "$AUDIO" \
    -filter_complex "$SCALE" \
    -map "[v180]" -map 1:a -map "[v90]" -map 1:a -map "[v360]" -map 1:a \
    -c:v libx264 -b:v:0 120k -b:v:1 50k -b:v:2 300k $GOP \
    -c:a aac -b:a:0 128k -b:a:1 64k -b:a:2 128k \
    -f hls -hls_time 2 -hls_playlist_type vod \
    -hls_segment_filename "%v/s%d.ts" -master_pl_name master.m3u8 \
    -var_stream_map "v:0,a:0,name:180p v:1,a:1,name:90p v:2,a:2,name:360p" \
    "%v/playlist.m3u8"
)

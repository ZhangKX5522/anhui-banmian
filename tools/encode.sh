#!/bin/sh
# 合成：PNG 序列（+ 可选 WAV）→ H.264 MP4
# 用法：sh tools/encode.sh [fps=60] [frames_dir=frames/f$fps] [out=out/anhui-banmian_${fps}fps.mp4] [audio=audio/mix.wav]
set -e
FPS=${1:-60}
DIR=${2:-frames/f$FPS}
OUT=${3:-out/anhui-banmian_${FPS}fps.mp4}
WAV=${4:-audio/mix.wav}
START=$(ls "$DIR" | head -1 | sed 's/\.png//')
mkdir -p "$(dirname "$OUT")"
if [ -f "$WAV" ]; then
  ffmpeg -y -framerate "$FPS" -start_number "$START" -i "$DIR/%05d.png" -i "$WAV" \
    -c:v libx264 -preset slow -crf 16 -pix_fmt yuv420p -c:a aac -b:a 256k -shortest -movflags +faststart "$OUT"
else
  ffmpeg -y -framerate "$FPS" -start_number "$START" -i "$DIR/%05d.png" \
    -c:v libx264 -preset slow -crf 16 -pix_fmt yuv420p -movflags +faststart "$OUT"
fi
echo "→ $OUT"

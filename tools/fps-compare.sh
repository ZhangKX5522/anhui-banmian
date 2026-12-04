#!/bin/sh
# 30 / 60 fps 对比：05 长卷横移（29–35s）与 14→15 浇卤（86–92s）。
# 每个镜头分别导出 30 与 60 fps，编码后左右并排（左 30 / 右 60，无文字标注），输出到 out/fpscompare_*.mp4
set -e
cd "$(dirname "$0")/.."
W=${WORKERS:-8}
for clip in "pan 29 35" "pour 86 92"; do
  set -- $clip
  NAME=$1; FROM=$2; TO=$3
  for FPS in 30 60; do
    node tools/render.mjs --fps $FPS --from $FROM --to $TO --workers $W --out frames/cmp_${NAME}_$FPS
    START=$(ls frames/cmp_${NAME}_$FPS | head -1 | sed 's/\.png//')
    ffmpeg -loglevel error -y -framerate $FPS -start_number $START -i frames/cmp_${NAME}_$FPS/%05d.png \
      -c:v libx264 -preset medium -crf 16 -pix_fmt yuv420p out/cmp_${NAME}_${FPS}.mp4
  done
  # 并排：两路都放到 60fps 时间轴（30fps 每帧重复两次），各缩到 960 宽
  ffmpeg -loglevel error -y -i out/cmp_${NAME}_30.mp4 -i out/cmp_${NAME}_60.mp4 -filter_complex \
    "[0:v]fps=60,scale=960:-2[a];\
     [1:v]scale=960:-2[b];\
     [a][b]hstack=inputs=2" -c:v libx264 -crf 16 -pix_fmt yuv420p out/fpscompare_${NAME}.mp4
  echo "→ out/fpscompare_${NAME}.mp4"
done

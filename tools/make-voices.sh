#!/bin/sh
# 用 macOS 自带语音合成对白 → audio/voice/*.wav（48 kHz、16-bit、单声道）。
# 用法：sh tools/make-voices.sh
# 角色：顾客（画外）= Reed；摊主 = Grandpa（慢、淡定）；窗外顾客 = Tingting。
# 某个声音不存在时依次回退到候选列表里的下一个，全都没有则用 Tingting。
set -e
cd "$(dirname "$0")/.."
OUT=audio/voice
mkdir -p "$OUT"
TMP=$(mktemp -d)
trap 'rm -rf "$TMP"' EXIT

if ! command -v say >/dev/null 2>&1; then
  echo "[make-voices] 没有 say 命令（非 macOS？），跳过；合成时会缺省对白。" >&2
  exit 0
fi

VOICES=$(say -v '?')

# pick "候选1|候选2|..." → 第一个可用的声音名
pick() {
  echo "$1" | tr '|' '\n' | while IFS= read -r v; do
    if printf '%s\n' "$VOICES" | grep -F -q -- "$v"; then
      printf '%s' "$v"; return 0
    fi
  done
}

CUSTOMER=$(pick "Reed (中文（中国大陆）)|Eddy (中文（中国大陆）)|Rocko (中文（中国大陆）)|Tingting")
OWNER=$(pick "Grandpa (中文（中国大陆）)|Rocko (中文（中国大陆）)|Eddy (中文（中国大陆）)|Tingting")
WINDOW=$(pick "Tingting|Shelley (中文（中国大陆）)|Flo (中文（中国大陆）)")
[ -z "$CUSTOMER" ] && CUSTOMER=Tingting
[ -z "$OWNER" ] && OWNER=Tingting
[ -z "$WINDOW" ] && WINDOW=Tingting

# make <文件名> <声音> <语速 wpm> <台词>
make() {
  say -v "$2" -r "$3" -o "$TMP/$1.aiff" "$4"
  afconvert -f WAVE -d LEI16@48000 -c 1 "$TMP/$1.aiff" "$OUT/$1.wav"
  echo "[make-voices] $OUT/$1.wav  ← $2 @${3}wpm 「$4」"
}

make v115_customer "$CUSTOMER" 235 "老板，加个蛋。"
make v116_owner    "$OWNER"    185 "已经加了。"
make v130_owner    "$OWNER"    200 "宽的细的？"
make v131_customer "$CUSTOMER" 200 "宽的。"
make v134_window   "$WINDOW"   215 "老板，再来一碗。"

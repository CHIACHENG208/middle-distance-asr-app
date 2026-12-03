#!/bin/zsh
cd "$(dirname "$0")"
if ! command -v npm >/dev/null 2>&1; then
  export PATH="/Users/chiacheng/.gemini/antigravity/scratch/.runtime/node/bin:$PATH"
fi
echo "🚀 正在啟動 800m / 1500m 中距離 ASR 配速決策系統..."
npm run dev -- --open

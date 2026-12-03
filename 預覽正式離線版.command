#!/bin/zsh
cd "$(dirname "$0")"
if ! command -v npm >/dev/null 2>&1; then
  export PATH="/Users/chiacheng/.gemini/antigravity/scratch/.runtime/node/bin:$PATH"
fi
echo "📦 正在建置並啟動 PWA 正式離線快取版伺服器..."
npm run build && npm run preview -- --host --port 4173 --open

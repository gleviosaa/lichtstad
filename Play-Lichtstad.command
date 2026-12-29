#!/bin/zsh
set -e
cd "${0:A:h}"
port=5273
server=()
if [[ "${1:-}" == --multiplayer ]]; then
  port=5272
  server=(--host 0.0.0.0)
  echo 'Use only on a trusted network. Share the Network URL with friends on your Wi-Fi.'
fi
url="http://localhost:$port/"
if ! command -v node >/dev/null && [[ -s "$HOME/.nvm/nvm.sh" ]]; then
  source "$HOME/.nvm/nvm.sh"
fi
if ! command -v node >/dev/null || [[ ! -x node_modules/.bin/vite ]]; then
  echo "Node.js and the project dependencies are required. See README.md."
  exit 1
fi
if [[ ! -f dist/index.html ]] || [[ -n "$(find src public index.html vite.config.ts tools/rooms.mjs -newer dist/index.html -print -quit)" ]]; then
  npm run build
fi
if curl -fs --max-time 2 "$url" | cmp -s - dist/index.html && [[ "$(curl -s --max-time 2 -o /dev/null -w '%{http_code}' "${url}lichtstad-presence")" == 405 ]]; then
  echo "Lichtstad is already running at $url"
  open "$url"
  exit 0
fi
echo "Keep this window open while playing at $url. Press Control-C to stop."
exec ./node_modules/.bin/vite preview "${server[@]}" --port "$port" --strictPort --open

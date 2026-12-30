#!/bin/zsh
set -e
cd "${0:A:h}"
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
if ! command -v node >/dev/null && [[ -s "$HOME/.nvm/nvm.sh" ]]; then
  source "$HOME/.nvm/nvm.sh"
fi
if ! command -v node >/dev/null || [[ ! -x node_modules/.bin/vite ]]; then
  echo "Install Node.js and the project dependencies first. See README.md."
  exit 1
fi
echo "Lichtstad • Remote playtest"
echo "This shares the built game through Cloudflare until you press Control-C."
echo "Only the invited email can sign in remotely. You play locally on this Mac."
if ! command -v cloudflared >/dev/null; then
  if ! command -v brew >/dev/null; then
    echo "Install cloudflared from https://developers.cloudflare.com/tunnel/ and try again."
    exit 1
  fi
  read -r "install_cli?Install Cloudflare's tunnel tool via Homebrew? [y/N] "
  [[ "$install_cli" == [Yy] ]] || exit 0
  brew install cloudflared
fi
if [[ ! -f dist/index.html ]] || [[ -n "$(find src public index.html vite.config.ts -newer dist/index.html -print -quit)" ]]; then
  npm run build
fi
exec node tools/online-playtest.mjs

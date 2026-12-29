#!/bin/zsh
# builds everybody, restarting the short-lived builder until all are done
for id in "$@"; do n=0; until node tools-people.mjs $id; do n=$((n+1)); [ $n -gt 6 ] && break; done; done

#!/bin/sh
cd "$(dirname "$0")" || exit 1

oeffnen() {
  if command -v xdg-open >/dev/null 2>&1; then xdg-open "$1"; else open "$1"; fi
}

if command -v node >/dev/null 2>&1; then
  exec node server.mjs "$@"
fi

PY=$(command -v python3 || command -v python)
if [ -n "$PY" ]; then
  (sleep 2; oeffnen http://127.0.0.1:8137/) &
  exec "$PY" -c "import http.server as h; H=h.SimpleHTTPRequestHandler; H.extensions_map.update({'.js':'text/javascript','.mjs':'text/javascript','.svg':'image/svg+xml'}); h.test(HandlerClass=H, port=8137, bind='127.0.0.1')"
fi

oeffnen dist/lagebild.html

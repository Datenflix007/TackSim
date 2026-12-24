@echo off
cd /d "%~dp0"
where node >nul 2>&1
if not errorlevel 1 (
  node server.mjs
  goto :eof
)
set "PY="
py -3 --version >nul 2>&1 && set "PY=py -3"
if not defined PY python --version >nul 2>&1 && set "PY=python"
if not defined PY (
  start "" "dist\lagebild.html"
  goto :eof
)
start "" /b cmd /c "ping -n 3 127.0.0.1 >nul & start http://127.0.0.1:8137/"
%PY% -c "import http.server as h; H=h.SimpleHTTPRequestHandler; H.extensions_map.update({'.js':'text/javascript','.mjs':'text/javascript','.svg':'image/svg+xml'}); h.test(HandlerClass=H, port=8137, bind='127.0.0.1')"

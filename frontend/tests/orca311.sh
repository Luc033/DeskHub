set -eu
export XDG_RUNTIME_DIR=/tmp/xdg HOME=/tmp/home LANG=pt_BR.UTF-8 GTK_MODULES=gail:atk-bridge MOZ_ENABLE_WAYLAND=0
mkdir -p "$XDG_RUNTIME_DIR" "$HOME/.config/speech-dispatcher" /tmp/ff
chmod 700 "$XDG_RUNTIME_DIR"
printf 'AddModule "dummy" "sd_dummy"\nDefaultModule dummy\n' > "$HOME/.config/speech-dispatcher/speechd.conf"
pulseaudio --start --exit-idle-time=-1 --load="module-null-sink sink_name=qa"
speech-dispatcher -d
export MOZ_ACCESSIBILITY_ATSPI=1
/usr/libexec/at-spi-bus-launcher --launch-immediately >/tmp/atspi 2>&1 &
python3 -m http.server 8000 -d /screen >/tmp/server.log 2>&1 &
orca --debug-file=/tmp/orca.log >/tmp/err 2>&1 &
sleep 4
printf 'user_pref("browser.shell.checkDefaultBrowser",false);\nuser_pref("browser.startup.homepage_override.mstone","ignore");\nuser_pref("browser.aboutwelcome.enabled",false);\n' >/tmp/ff/user.js
/ms-playwright/firefox-*/firefox/firefox -no-remote -profile /tmp/ff http://127.0.0.1:8000/tests/reader.html${QA_PAGE:-} >/tmp/fflog 2>&1 &
# Wait for the screen reader to attach before sending the first shortcut.
until grep -q 'SPEECH OUTPUT.*Page has .*table' /tmp/orca.log; do sleep .2; done
xdotool search --onlyvisible --name . getwindowname %@ || true
w=$(xdotool search --onlyvisible --name 'Nightly' | head -1)
if [ -n "$w" ]; then
 xdotool windowfocus "$w"
 xdotool windowsize "$w" 1380 920
 sleep 1
 if [ "${QA_PAGE:-}" = '?batch' ]; then
 for k in ctrl+Home t Down Down Down Down Down Down Down Down Down Down Down Down Down Down Down Down; do xdotool key "$k"; sleep .78; done
 else
 xdotool mousemove --window "$w" 560 176 click 1
 sleep 1
 xdotool key ctrl+Home
 sleep 1
 for i in {1..13}; do
   xdotool key Tab
   sleep .85
   if grep -q 'SPEECH OUTPUT.*Identificação da operação expanded' /tmp/orca.log; then break; fi
 done
 for k in Return Return shift+Tab Return Tab Tab Tab Tab; do xdotool key "$k"; sleep .85; done
 fi
fi
tail /tmp/server.log; tail -4 /tmp/err; tail -4 /tmp/fflog
grep 'SPEECH OUTPUT' /tmp/orca.log | cut -d'{' -f1 | tail -100
if [ "${QA_PAGE:-}" = '?batch' ]; then
 grep -q 'SPEECH OUTPUT.*Número da nota column header 101' /tmp/orca.log
 grep -q 'SPEECH OUTPUT.*Número da nota column header 102' /tmp/orca.log
 grep -q 'SPEECH OUTPUT.*column header R\$ 250,00' /tmp/orca.log
 grep -q 'SPEECH OUTPUT.*Total geral' /tmp/orca.log
 exit 0
fi
grep -q 'SPEECH OUTPUT.*Detalhamento dos Itens' /tmp/orca.log
grep -q 'SPEECH OUTPUT.*Identificação da operação expanded' /tmp/orca.log
grep -q "SPEECH OUTPUT: 'collapsed" /tmp/orca.log
grep -q "SPEECH OUTPUT: 'expanded" /tmp/orca.log
grep -q "SPEECH OUTPUT: 'pressed" /tmp/orca.log
# end

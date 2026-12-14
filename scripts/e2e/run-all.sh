#!/bin/sh
# Runs every check. From the project folder: sh scripts/e2e/run-all.sh [folder for results]
# It builds a TEST copy of the production app that talks to the pretend sign in
# service on this computer, so no test can reach the real one. Needs the dev
# server on port 5175 for the tuner test, and Google Chrome for the update test.
set -u
OUT="${1:-/tmp/harmony-test-results}"
mkdir -p "$OUT/shots"
FAIL=0
run() { name="$1"; shift; if "$@" > "$OUT/$name.txt" 2>&1; then echo "PASS  $name  $(tail -1 "$OUT/$name.txt")"; else FAIL=1; echo "FAIL  $name  (see $OUT/$name.txt)"; fi; }

for f in scripts/check-*.mjs; do case "$f" in *check-dist.mjs) ;; *) run "$(basename "$f" .mjs)" node "$f";; esac; done
run worker-household node worker/test/household-passkey.test.mjs
run worker-enroll node worker/test/enroll-security.test.mjs

run build-github-pages npx vite build
run check-dist-github-pages node scripts/check-dist.mjs dist /Music-Practice/
run build-cloudflare env CF_PAGES=1 npx vite build --outDir "$OUT/dist-cf" --emptyOutDir
run check-dist-cloudflare node scripts/check-dist.mjs "$OUT/dist-cf" /
run check-no-key-cloudflare node scripts/check-no-shared-key.mjs "$OUT/dist-cf"
run build-test-copy env VITE_API_URL=http://127.0.0.1:8799 npx vite build --outDir "$OUT/dist-e2e" --emptyOutDir
run check-dist-test-copy node scripts/check-dist.mjs "$OUT/dist-e2e" /Music-Practice/
if grep -rq "musicpractice.workers.dev" "$OUT/dist-e2e"; then FAIL=1; echo "FAIL  the test copy names the real sign in service"; else echo "PASS  the test copy does not name the real sign in service"; fi

rm -rf "$OUT/old-src"; mkdir -p "$OUT/old-src"
git archive HEAD | tar -x -C "$OUT/old-src" && ln -s "$PWD/node_modules" "$OUT/old-src/node_modules"
run build-live-version sh -c "cd '$OUT/old-src' && npx vite build"

node scripts/stub-api-server.mjs 8799 > "$OUT/stub.log" 2>&1 & STUB=$!
node scripts/e2e/serve.mjs "$OUT/dist-e2e" 4181 > "$OUT/serve.log" 2>&1 & APPSRV=$!
node scripts/e2e/serve.mjs "$OUT/old-src/dist" 4186 > "$OUT/serve-old.log" 2>&1 & OLDSRV=$!
sleep 2
export SHOTS="$OUT/shots"
for t in flow lock menu-fit film-fallback activities circle-games hand-tap students names shots endsong-gone; do run "e2e-$t" node "scripts/e2e/$t.mjs"; done
run e2e-chart-parity env OLD_URL=http://localhost:4186/Music-Practice/ node scripts/e2e/chart-parity.mjs
run e2e-sw-update env OLD_DIST="$OUT/old-src/dist" NEW_DIST="$OUT/dist-e2e" node scripts/e2e/sw-update.mjs
run e2e-tuner-mic node scripts/e2e/tuner-mic.mjs
run e2e-dev-review node scripts/e2e/dev-review.mjs
kill $STUB $APPSRV $OLDSRV 2>/dev/null
[ "$FAIL" = 0 ] && echo "ALL PASSED" || echo "SOMETHING FAILED"
exit $FAIL

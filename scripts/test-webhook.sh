#!/usr/bin/env bash
#
# test-webhook.sh — Reproduce the Logger app's webhook requests with curl, so we
# can bug-find the token auth flow against the real backend without rebuilding
# the app.
#
# It mirrors EXACTLY what the React Native app sends:
#   - Headers: Content-Type: application/json  +  Authorization: Bearer <token>
#     (see src/context/SettingsContext.js getAuthHeaders(), type 'bearer' === UI "Token")
#   - Two payload shapes, because the app sends two different bodies:
#       1. "test"  -> what the Settings "Test Webhook" button sends (postToWebhook)
#       2. "batch" -> what real logging actually POSTs (useWebhookPoster.js)
#
# Usage:
#   WEBHOOK_TOKEN='your-token-here' ./scripts/test-webhook.sh [scenario]
#
# Scenarios:
#   test       Send the small "Test Webhook" payload WITH bearer token  (default)
#   batch      Send the real sensor batch payload WITH bearer token
#   noauth     Send the test payload with NO auth header (to see how the server
#              rejects unauthenticated requests — useful baseline)
#   all        Run noauth, test, then batch in sequence
#
# Env vars:
#   WEBHOOK_URL    Override the endpoint (default: https://submissions.bnd1.app/api/submit-form)
#   WEBHOOK_TOKEN  The bearer token (required for 'test', 'batch', 'all')
#
set -euo pipefail

URL="${WEBHOOK_URL:-https://submissions.bnd1.app/api/submit-form}"
TOKEN="${WEBHOOK_TOKEN:-}"
SCENARIO="${1:-test}"

# ---- helpers ---------------------------------------------------------------

bold()  { printf '\033[1m%s\033[0m\n' "$1"; }
dim()   { printf '\033[2m%s\033[0m\n' "$1"; }

# send <label> <body-json> [--auth]
# Performs the POST exactly like the app: JSON content-type, optional bearer token.
# Prints request summary, then response status, timing, and body.
send() {
  local label="$1"
  local body="$2"
  local use_auth="${3:-}"

  bold "──────────────────────────────────────────────────────────"
  bold "▶ ${label}"
  dim  "  POST ${URL}"

  local -a args=(-sS -X POST "$URL"
    -H 'Content-Type: application/json'
    --max-time 30
    -d "$body"
    # Print a machine-parseable trailer after the body so we can show status/timing.
    -w '\n___META___\nHTTP_STATUS=%{http_code}\nTIME_TOTAL=%{time_total}s\nSIZE=%{size_download}B\n')

  if [[ "$use_auth" == "--auth" ]]; then
    if [[ -z "$TOKEN" ]]; then
      printf '\033[31m  ERROR: WEBHOOK_TOKEN is not set but this scenario needs it.\033[0m\n'
      printf '  Run:  WEBHOOK_TOKEN=... %s %s\n' "$0" "$SCENARIO"
      exit 1
    fi
    args+=(-H "Authorization: Bearer ${TOKEN}")
    dim "  Authorization: Bearer ${TOKEN:0:6}…(${#TOKEN} chars)"
  else
    dim "  (no Authorization header)"
  fi

  echo
  # Split body from the meta trailer for readable output.
  local raw status time size resp_body
  raw="$(curl "${args[@]}" || true)"
  resp_body="${raw%%___META___*}"
  local meta="${raw#*___META___}"

  status="$(printf '%s' "$meta" | sed -n 's/^HTTP_STATUS=//p')"
  time="$(printf '%s'   "$meta" | sed -n 's/^TIME_TOTAL=//p')"
  size="$(printf '%s'   "$meta" | sed -n 's/^SIZE=//p')"

  # Colour the status: 2xx green, else red.
  if [[ "$status" =~ ^2 ]]; then
    printf '  \033[32mStatus: %s\033[0m   time=%s  size=%s\n' "$status" "$time" "$size"
  else
    printf '  \033[31mStatus: %s\033[0m   time=%s  size=%s\n' "${status:-<none>}" "$time" "$size"
  fi

  echo "  Response body:"
  if command -v jq >/dev/null 2>&1 && printf '%s' "$resp_body" | jq . >/dev/null 2>&1; then
    printf '%s' "$resp_body" | jq . | sed 's/^/    /'
  else
    printf '%s\n' "$resp_body" | sed 's/^/    /'
  fi
  echo
}

# ---- payloads (kept in sync with the app) ----------------------------------

# 1. The Settings "Test Webhook" button payload (src/screens/SettingsScreen.js:92)
test_payload() {
  cat <<'JSON'
{
  "type": "test",
  "message": "Test webhook from Logger app",
  "timestamp": "2026-06-04T20:00:00.000Z",
  "device": { "platform": "ios" }
}
JSON
}

# 2. The REAL batch payload posted during logging (src/hooks/useWebhookPoster.js:161)
#    This is the shape that actually matters for production submissions.
batch_payload() {
  cat <<'JSON'
{
  "formId": "sensor-logger",
  "formName": "Sensor Logger",
  "formData": {
    "batchId": "curltest-0001",
    "count": 2,
    "device": {
      "installationId": "897ACD3D-25C5-42AE-A5F3-4FDA6BD8FE45",
      "deviceName": "iPhone 16e",
      "deviceModel": "Simulator iOS",
      "deviceBrand": "Apple",
      "os": "iOS 26.2"
    },
    "readings": [
      {
        "id": 1,
        "timestamp": "2026-06-04T20:00:00.000Z",
        "sensors": {
          "location": { "latitude": 37.785834, "longitude": -122.406417, "accuracy": 5 },
          "accelerometer": { "x": 0.01, "y": 0.02, "z": 0.98 },
          "battery": { "level": 0.87 }
        }
      },
      {
        "id": 2,
        "timestamp": "2026-06-04T20:00:00.100Z",
        "sensors": {
          "location": { "latitude": 37.785840, "longitude": -122.406420, "accuracy": 5 },
          "accelerometer": { "x": 0.00, "y": 0.03, "z": 0.99 },
          "battery": { "level": 0.87 }
        }
      }
    ],
    "context": { "screen": "MainScreen", "app": "Logger" }
  },
  "images": [],
  "files": [],
  "location": { "lat": 37.785840, "lng": -122.406420 },
  "browserMetadata": { "platform": "iOS", "app": "Logger", "version": "1.0.0" },
  "enableAIParsing": false
}
JSON
}

# ---- run -------------------------------------------------------------------

bold "Logger webhook tester"
dim  "Endpoint: ${URL}"
dim  "Scenario: ${SCENARIO}"
echo

case "$SCENARIO" in
  noauth) send "Test payload — NO AUTH (baseline)" "$(test_payload)" ;;
  test)   send "Test payload — Bearer token"       "$(test_payload)"  --auth ;;
  batch)  send "Real batch payload — Bearer token" "$(batch_payload)" --auth ;;
  all)
    send "1/3  Test payload — NO AUTH (baseline)"  "$(test_payload)"
    send "2/3  Test payload — Bearer token"        "$(test_payload)"  --auth
    send "3/3  Real batch payload — Bearer token"  "$(batch_payload)" --auth
    ;;
  *)
    printf 'Unknown scenario: %s\n' "$SCENARIO"
    printf 'Use one of: test | batch | noauth | all\n'
    exit 2
    ;;
esac

bold "Done."

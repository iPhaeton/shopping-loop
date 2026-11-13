#!/bin/sh
# Restarts the local Supabase stack with the AI chat on the model named by the first argument:
#   sh scripts/run-db/run_db.sh fake                 # the scripted fake, no keys
#   sh scripts/run-db/run_db.sh claude-haiku-5-5     # a claude-* model goes to Anthropic
#   sh scripts/run-db/run_db.sh gpt-oss-120b         # anything else goes to Scaleway
# CHAT_VERBOSE=1 in front of any of these prints both models' text and tool calls to the function's
# log (task 39), read with `docker logs -f supabase_edge_runtime_shopping-list`.
# The keys come from chat-keys.env beside this script, which is gitignored and easignored. Only the
# chosen provider's key reaches the stack: every other one is unset first, and the file's are never
# exported wholesale. The stop is what makes a new model take effect; it keeps the data.
set -eu

CHAT_MODEL=${1:-}
if [ -z "$CHAT_MODEL" ]; then
  echo "usage: $0 <model>   (fake, a claude-* model, or a Scaleway model)" >&2
  exit 1
fi

unset CHAT_ANTHROPIC_API_KEY CHAT_MISTRAL_API_KEY CHAT_SCALEWAY_API_KEY CHAT_SCALEWAY_BASE_URL

KEYS="$(dirname "$0")/chat-keys.env"
if [ "$CHAT_MODEL" != fake ]; then
  if [ ! -f "$KEYS" ]; then
    echo "missing $KEYS: it holds CHAT_ANTHROPIC_API_KEY, CHAT_SCALEWAY_API_KEY and CHAT_SCALEWAY_BASE_URL" >&2
    exit 1
  fi
  . "$KEYS"
fi

case "$CHAT_MODEL" in
  fake)
    unset CHAT_MODEL
    export CHAT_PROVIDER=fake
    ;;
  claude-*)
    export CHAT_PROVIDER=anthropic CHAT_MODEL CHAT_ANTHROPIC_API_KEY
    ;;
  *)
    export CHAT_PROVIDER=scaleway CHAT_MODEL CHAT_SCALEWAY_API_KEY CHAT_SCALEWAY_BASE_URL
    ;;
esac

echo "chat: provider=$CHAT_PROVIDER model=${CHAT_MODEL:-(fake ignores it)} verbose=${CHAT_VERBOSE:-0}"
npx supabase stop
npx supabase start

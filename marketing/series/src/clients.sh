#!/usr/bin/env bash
# Runs a real AI client against Memoria with a stand-in for the language model, and keeps every request the client makes to "the model".
# The client, the connection, the server and the folder are real. The model is not: stand-in-model.mjs calls the tool it is told to call.
#
#   SERVER=<the server's dist/index.js> clients.sh <claude|codex|gemini> <run folder> <port> <store> <tool> '<arguments as JSON>' '<question>'
#
# Needs claude, codex or gemini on the PATH. The run gets a home folder of its own, so your settings and keys are neither read nor changed.
# SLOW=12        the server starts 12 seconds late
# REQUIRED=true  writes `required = true` into Codex's settings, which makes it wait for the server
# MODEL=<name>   the name of a model that Codex knows; it sends something else for a name it does not know. Without it, Codex uses its own default
# ONLY='memory_search memory_read'  the client may use these tools of the server and no others
# FORCE=true     the stand-in calls <tool> by its full name even if the client doesn't offer it
# OWN=true       <tool> is one of the client's own tools, such as Write in Claude Code, and the client may use it without asking
# In <run folder>: req/ (the requests), out.txt and err.txt (what the client printed), home/, work/
set -u
who=$1 run=$2 port=$3 store=$4 tool=$5 args=$6 ask=$7 here=$(cd "$(dirname "$0")" && pwd); server=$SERVER
[ -e "$run" ] && { echo "$run exists already"; exit 1; }; mkdir -p "$run/home" "$run/work"; run=$(cd "$run" && pwd)
if [ -n "${SLOW:-}" ]; then printf 'await new Promise((r) => setTimeout(r, 1000 * %s)); await import("%s");\n' "$SLOW" "$server" > "$run/slow.mjs"; server=$run/slow.mjs; fi
node "$here/stand-in-model.mjs" "$port" "$run/req" "$tool" "$args" > "$run/model.txt" 2>&1 & model=$!; trap 'kill $model 2>/dev/null' EXIT; sleep 1
cd "$run/work" && git init -q .
clean=(env -i "PATH=$PATH" "HOME=$run/home" TERM=dumb LANG=C.UTF-8 NO_COLOR=1); vars=$(jq -nc --arg d "$store" --arg c "${MEMORIA_MODEL_CACHE:-}" '{MEMORIA_DIR: $d} + if $c == "" then {} else {MEMORIA_MODEL_CACHE: $c, MEMORIA_MODEL_OFFLINE: "true"} end')
only=$(jq -nc --arg o "${ONLY:-}" '$o | split(" ")'); hide=()
if [ -n "${ONLY:-}" ] && [ $who = claude ]; then # Claude Code has no list of allowed tools, so every other tool goes on the list of forbidden ones
  hide=(--disallowedTools $({ printf '%s\n' '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-11-25","capabilities":{},"clientInfo":{"name":"list","version":"0"}}}' '{"jsonrpc":"2.0","method":"notifications/initialized"}' '{"jsonrpc":"2.0","id":2,"method":"tools/list"}'; sleep 2; } | MEMORIA_DIR=$run/list node "$server" 2>/dev/null | jq -r --argjson o "$only" 'select(.id == 2).result.tools[].name | select(. as $n | $o | index($n) | not) | "mcp__memoria__" + .'))
fi
entry=$(jq -nc --arg s "$server" --argjson e "$vars" '{command: "node", args: [$s], env: $e}')
case $who in # the settings, as a person would have them: the server is there for every folder
claude) "${clean[@]}" claude mcp add-json memoria -s user "$(jq -c '{type: "stdio"} + .' <<< "$entry")" > /dev/null;;
codex) mkdir "$run/home/.codex"; { [ -n "${MODEL:-}" ] && printf 'model = "%s"\n' "$MODEL"; printf 'openai_base_url = "http://127.0.0.1:%s/v1"\n[analytics]\nenabled = false\n' "$port"
    printf '[mcp_servers.memoria]\ncommand = "node"\nargs = ["%s"]\ndefault_tools_approval_mode = "approve"\n' "$server"; [ -n "${REQUIRED:-}" ] && echo 'required = true'; [ -n "${ONLY:-}" ] && echo "enabled_tools = $only"; echo '[mcp_servers.memoria.env]'; jq -r 'to_entries[] | "\(.key) = \"\(.value)\""' <<< "$vars"; } > "$run/home/.codex/config.toml";;
gemini) mkdir "$run/home/.gemini"; jq -n --argjson m "$entry" --argjson o "$only" '{security: {auth: {selectedType: "gemini-api-key"}}, privacy: {usageStatisticsEnabled: false}, general: {enableAutoUpdate: false}, mcpServers: {memoria: ($m + {trust: true} + if $o == [] then {} else {includeTools: $o} end)}}' > "$run/home/.gemini/settings.json"; jq -n --arg w "$run/work" '{($w): "TRUST_FOLDER"}' > "$run/home/.gemini/trustedFolders.json";;
esac
t0=$(node -p 'Date.now()'); allow=mcp__memoria__$tool; [ -n "${OWN:-}" ] && allow=$tool
case $who in
claude) timeout 90 "${clean[@]}" ANTHROPIC_BASE_URL=http://127.0.0.1:$port ANTHROPIC_API_KEY=stand-in CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC=1 IS_SANDBOX=1 claude -p "$ask" --allowedTools "$allow" "${hide[@]}" --output-format stream-json --verbose;;
codex) timeout 90 "${clean[@]}" CODEX_API_KEY=stand-in codex exec --skip-git-repo-check "$ask";;
gemini) timeout 90 "${clean[@]}" GEMINI_API_KEY=stand-in GOOGLE_GEMINI_BASE_URL=http://127.0.0.1:$port gemini -p "$ask" --output-format stream-json;;
esac > "$run/out.txt" 2> "$run/err.txt" < /dev/null
code=$?; first=$(ls "$run"/req/* 2>/dev/null | head -1); [ -n "$first" ] && after=", the first one $(node -p "((fs.statSync(process.argv[1]).mtimeMs - $t0) / 1000).toFixed(1)" "$first") seconds after the start"
echo "$who: exit code $code, $(ls "$run/req" 2>/dev/null | wc -l) requests${after:-}"

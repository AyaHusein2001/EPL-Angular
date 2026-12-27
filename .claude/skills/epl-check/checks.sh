#!/usr/bin/env bash
# Runs every project check in parallel. Prints output only for the ones that fail.
cd "$(dirname "$0")/../../.." || exit 1
logs=$(mktemp -d)
trap 'rm -rf "$logs"' EXIT

names=(build test test:server lint format:check)
pids=()
for name in "${names[@]}"; do
  args=()
  [ "$name" = test ] && args=(-- --watch=false)
  timeout 100 npm run "$name" "${args[@]}" >"$logs/$name" 2>&1 </dev/null &
  pids+=($!)
done

failed=0
for i in "${!names[@]}"; do
  if wait "${pids[$i]}"; then
    echo "ok    ${names[$i]}"
  else
    echo "FAIL  ${names[$i]}"
    tail -n 60 "$logs/${names[$i]}"
    failed=1
  fi
done
exit $failed

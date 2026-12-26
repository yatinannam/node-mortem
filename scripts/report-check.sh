#!/usr/bin/env bash
# Keeps one issue about the replacement list: opens or updates it when the weekly check
# fails, closes it when the check passes. Usage: report-check.sh success|failure report.md
set -euo pipefail

result=$1
report=$2
title='The replacement list needs attention'
# Only issues of this job count. Anyone can open one with the same title.
# The --app and --author filters of gh find nothing for this bot, so jq compares the author.
number=$(gh issue list --state open --limit 200 --json number,title,author \
  --jq "map(select(.title == \"$title\" and .author.login == \"app/github-actions\"))[0].number // empty")

if [ "$result" = success ]; then
  if [ -n "$number" ]; then gh issue close "$number" --comment 'The weekly check passes again.'; fi
  exit 0
fi

body=$(mktemp)
{
  echo 'The weekly check of the replacement advice found problems.'
  echo
  cat "$report"
  echo
  echo 'Advice written by hand is in `src/records.ts`. For the rest, `npm run update:borrowed` drops whatever has gone stale. Then run `npm run check:records`. The issue closes itself after the next check that passes.'
} > "$body"

if [ -n "$number" ]; then
  gh issue edit "$number" --body-file "$body"
else
  gh issue create --title "$title" --body-file "$body"
fi

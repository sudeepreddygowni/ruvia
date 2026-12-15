#!/bin/zsh
# RUVIA-004: build a sanitised *release clone* from the original repository. The original is never modified.
# Usage:  NOREPLY="<id>+<user>@users.noreply.github.com" sanitise-release.sh <original-repo> <new-release-dir>
# It contains no personal values: the home folder and account name come from this machine ($HOME, whoami).
# What it does, on a fresh clone only:
#   1. the owner's own author/committer identity only (matched by OWNER_EMAIL, default: the email the original
#      repository's git config uses) -> $NOREPLY, and -> NEW_NAME when set. Any other identity is left as it is,
#      so verify-release-privacy.sh fails on it rather than it being silently renamed. Dates, order, messages and
#      Co-Authored-By trailers unchanged.
#   2. in every commit's files: "$HOME" -> "<home>", the account name -> "<user>"
#   3. removes from every commit: .claude/, the Claude Design HTML export, ruvia-v2.1-source.zip
#      (copies are kept in the owner's private archive)
#   4. drops the pre-rewrite refs and objects, removes the remote, sets user.email locally (not globally)
set -euo pipefail
SRC=${1:?original repo}; DEST=${2:?new release dir}; : ${NOREPLY:?set NOREPLY}
[[ "$NOREPLY" == *@users.noreply.github.com ]] || { echo "NOREPLY must be a GitHub noreply address"; exit 1; }
[ -e "$DEST" ] && { echo "$DEST exists; choose a new directory"; exit 1; }
HOMEP=$HOME; ACCT=$(whoami)
OWNER_EMAIL=${OWNER_EMAIL:-$(git -C "$SRC" config user.email)}
[ -n "$OWNER_EMAIL" ] || { echo "set OWNER_EMAIL"; exit 1; }
# The rewrite runs in a temporary folder: in an iCloud-synced folder (e.g. ~/Documents with "Desktop & Documents"
# on) the file provider touches freshly written files, and filter-branch then refuses ("unstaged changes").
SRC=$(cd "$SRC" && pwd); DEST=${DEST:A}
WORK=$(mktemp -d); trap 'rm -rf "$WORK"' EXIT
git clone -q --no-local "$SRC" "$WORK/repo"
cd "$WORK/repo"
git remote remove origin
git update-index -q --refresh || true
export NOREPLY NEW_NAME=${NEW_NAME:-} HOMEP ACCT OWNER_EMAIL
export FILTER_BRANCH_SQUELCH_WARNING=1
git filter-branch -f \
  --env-filter '
    if [ "$GIT_AUTHOR_EMAIL" = "$OWNER_EMAIL" ]; then
      export GIT_AUTHOR_EMAIL="$NOREPLY"; if [ -n "$NEW_NAME" ]; then export GIT_AUTHOR_NAME="$NEW_NAME"; fi; fi
    if [ "$GIT_COMMITTER_EMAIL" = "$OWNER_EMAIL" ]; then
      export GIT_COMMITTER_EMAIL="$NOREPLY"; if [ -n "$NEW_NAME" ]; then export GIT_COMMITTER_NAME="$NEW_NAME"; fi; fi' \
  --tree-filter '
    grep -rlI -F -e "$HOMEP" -e "$ACCT" . 2>/dev/null | grep -v "^./.git/" | while IFS= read -r f; do
      perl -pi -e "s#\Q\$ENV{HOMEP}\E#<home>#g; s#\Q\$ENV{ACCT}\E#<user>#g" "$f"; done || true' \
  --index-filter 'git rm -r -q --cached --ignore-unmatch .claude "RUVIA - Workspace (V2, working app).html" ruvia-v2.1-source.zip' \
  -- --all >/dev/null
git for-each-ref --format='%(refname)' refs/original/ | while read r; do git update-ref -d "$r"; done
git reflog expire --expire=now --all
git gc -q --prune=now --aggressive
git config user.email "$NOREPLY"
[ -n "${NEW_NAME:-}" ] && git config user.name "$NEW_NAME"
git checkout -q -f main
cd /
mv "$WORK/repo" "$DEST"
echo "release clone ready: $(git -C "$DEST" rev-list --count HEAD) commits, HEAD $(git -C "$DEST" rev-parse --short HEAD)"

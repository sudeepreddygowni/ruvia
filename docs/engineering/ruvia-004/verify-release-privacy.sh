#!/bin/zsh
# RUVIA-004: scan a sanitised release clone. Prints counts only, never the values it looks for.
# Usage: verify-release-privacy.sh <original-repo> <release-clone>
set -uo pipefail
SRC=${1:?}; REL=${2:?}
OLD=("${(@f)$(git -C "$SRC" log --all --format='%ae%n%ce' | grep -v '@users.noreply.github.com$' | sort -u)}")
HOMEP=$HOME; ACCT=$(whoami)
cd "$REL"
fail=0
echo "commits: original $(git -C "$SRC" rev-list --all | wc -l | tr -d ' '), release $(git rev-list --all | wc -l | tr -d ' ')"
echo "branches: $(git branch --format='%(refname:short)' | tr '\n' ' ')| tags: $(git tag | wc -l | tr -d ' ') | stashes: $(git stash list | wc -l | tr -d ' ') | remotes: $(git remote | wc -l | tr -d ' ') | refs/original: $(git for-each-ref refs/original | wc -l | tr -d ' ')"
n=$(git log --all --format='%ae%n%ce' | grep -vc '@users.noreply.github.com$'); echo "author/committer emails that are not GitHub noreply: $n"; [ "$n" = 0 ] || fail=1
echo "distinct author/committer emails: $(git log --all --format='%ae%n%ce' | sort -u | wc -l | tr -d ' ') (all noreply: $([ $n = 0 ] && echo yes || echo no))"
# Chronology: same author/committer timestamps, messages and order as the original.
if diff -q <(git -C "$SRC" log --format='%at %ct %s' main) <(git log --format='%at %ct %s' main) >/dev/null; then echo "dates, messages and order: identical to original"; else echo "dates/messages/order: DIFFER"; fail=1; fi
# Every object in the repository (reachable or not).
objs=$(git cat-file --batch-all-objects --batch-check='%(objectname) %(objecttype)')
echo "objects scanned: $(echo "$objs" | wc -l | tr -d ' ')"
for kind in blob tree commit tag; do
  hits_e=0; hits_h=0; hits_a=0
  for o in $(echo "$objs" | awk -v k=$kind '$2==k{print $1}'); do
    c=$(git cat-file -p $o 2>/dev/null | LC_ALL=C tr -d '\0')
    for e in $OLD; do [[ "$c" == *"$e"* ]] && hits_e=$((hits_e+1)); done
    [[ "$c" == *"$HOMEP"* ]] && hits_h=$((hits_h+1))
    [[ "${c:l}" == *"${ACCT:l}"* ]] && hits_a=$((hits_a+1))   # any letter case
  done
  echo "$kind objects containing: personal email $hits_e | home path $hits_h | account name $hits_a"
  [ $hits_e = 0 ] && [ $hits_h = 0 ] || fail=1
  # Commit objects may carry the account name only through the author name, and only if the owner allows it.
  [ $hits_a != 0 ] && { [ $kind != commit ] || [ "${ALLOW_ACCOUNT_IN_NAMES:-0}" != 1 ]; } && fail=1
done
echo "author/committer names containing the account name: $(git log --all --format='%an%n%cn' | grep -ci "$ACCT")"
echo "distinct author/committer names: $(git log --all --format='%an%n%cn' | sort -u | wc -l | tr -d ' ')"
for p in .claude "RUVIA - Workspace (V2, working app).html" ruvia-v2.1-source.zip; do echo "path in any commit: $p -> $(git log --all --format=%H -- "$p" | wc -l | tr -d ' ')"; done
echo "local user.email is noreply: $([[ "$(git config --local user.email)" == *@users.noreply.github.com ]] && echo yes || echo no); global config untouched by this script"
echo "RESULT: $([ $fail = 0 ] && echo PASS || echo FAIL)"

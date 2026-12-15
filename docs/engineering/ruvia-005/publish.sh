#!/bin/zsh
# RUVIA-005: publish the sanitised release clone to a new public GitHub repository and deploy it to Vercel.
# Owner-approved in RUVIA-005. Run from any folder, on a network that reaches github.com and vercel.com:
#   zsh publish.sh <original-repo> <release-clone>
# It stops at the first failed gate. It never pushes the original repository, never force-pushes, never reuses an
# existing GitHub repository or Vercel project, and creates no paid resources. It contains no personal values:
# the GitHub account comes from `gh`, the expected account from the release clone's noreply address.
set -euo pipefail
ORIG=${1:?original repo}; REL=${2:?release clone}
ORIG=${ORIG:A}; REL=${REL:A}
HERE=${0:A:h}
DESC="RUVIA — A browser-based financial literacy, pocket money and savings companion for Ignite AI Buildathon 2026."
say() { print -r -- "== $*"; }
die() { print -r -- "STOP: $*"; exit 1; }

say "1. privacy gate on the release clone"
zsh "$HERE/../ruvia-004/verify-release-privacy.sh" "$ORIG" "$REL" | tee /dev/stderr | grep -q '^RESULT: PASS$' || die "privacy check did not pass"
cd "$REL"
[ -z "$(git status --porcelain)" ] || die "release clone has uncommitted changes"
[ "$(git remote | wc -l | tr -d ' ')" = 0 ] || die "release clone already has a remote; inspect it by hand"
[ "$(git rev-parse --abbrev-ref HEAD)" = main ] || die "release clone is not on main"
NOREPLY=$(git config --local user.email)
EXPECTED=${${NOREPLY#*+}%@users.noreply.github.com}
[ -n "$EXPECTED" ] || die "release clone has no noreply user.email"

say "2. GitHub account"
LOGIN=$(gh api user --jq .login) || die "gh is not signed in or github.com is unreachable"
[ "$LOGIN" = "$EXPECTED" ] || die "gh is signed in as a different account than the commits' noreply owner"
print -r -- "signed in as $LOGIN"

say "3. repository name"
NAME=""
for n in ruvia ruvia-iaib; do
  if gh repo view "$LOGIN/$n" >/dev/null 2>&1; then print -r -- "$LOGIN/$n exists; not touching it"; else NAME=$n; break; fi
done
[ -n "$NAME" ] || die "both ruvia and ruvia-iaib exist under $LOGIN"

say "4. create $LOGIN/$NAME (public, empty: no README, licence or .gitignore from GitHub)"
gh repo create "$LOGIN/$NAME" --public --description "$DESC" --disable-wiki >/dev/null
git remote add origin "https://github.com/$LOGIN/$NAME.git"
git push -u origin main
HEAD_SHA=$(git rev-parse HEAD)

say "5. independent unauthenticated check of the public repository"
sleep 5
API="https://api.github.com/repos/$LOGIN/$NAME"
[ "$(curl -fsS "$API" | python3 -c 'import json,sys;d=json.load(sys.stdin);print(d["private"],d["visibility"])')" = "False public" ] || die "repository is not public"
[ "$(curl -fsS "$API/commits/main" | python3 -c 'import json,sys;print(json.load(sys.stdin)["sha"])')" = "$HEAD_SHA" ] || die "public main differs from the release clone"
CHECK=$(mktemp -d)
git clone -q "https://github.com/$LOGIN/$NAME.git" "$CHECK/pub"
[ "$(git -C "$CHECK/pub" log --format='%ae%n%ce' | sort -u)" = "$NOREPLY" ] || die "public history has an unexpected email"
[ "$(git -C "$CHECK/pub" rev-list --count HEAD)" = "$(git rev-list --count HEAD)" ] || die "public commit count differs"
print -r -- "public: https://github.com/$LOGIN/$NAME at $HEAD_SHA"

say "6. Vercel (Hobby, no paid features)"
vercel whoami >/dev/null || die "vercel CLI is not signed in or vercel.com is unreachable"
PROJECTS=$(vercel project ls 2>/dev/null || true)
PNAME=""
for n in ruvia ruvia-iaib; do
  if print -r -- "$PROJECTS" | awk '{print $1}' | grep -qx "$n"; then print -r -- "Vercel project $n exists; not touching it"; else PNAME=$n; break; fi
done
[ -n "$PNAME" ] || die "both Vercel project names are taken"
cd "$CHECK/pub"                                   # deploy the public repository exactly as published
vercel project add "$PNAME" >/dev/null
vercel link --yes --project "$PNAME" >/dev/null
URL=$(vercel deploy --prod --yes 2>/dev/null | tail -1)
print -r -- "deployment: $URL"
INSPECT=$(vercel inspect "$URL" 2>&1 || true)
print -r -- "$INSPECT" | grep -iE "^ *(id|name|target|status|url|aliases)|https://" | head -12

say "7. unauthenticated production smoke test"
PROD=$(print -r -- "$INSPECT" | grep -oE "https://$PNAME[a-z0-9-]*\.vercel\.app" | head -1)
[ -n "$PROD" ] || PROD=$URL
for p in / /app /app/transactions /app/savings /app/insights /app/capture /app/settings /nope /robots.txt /favicon-32.png /apple-touch-icon.png /brand/ruvia-symbol-120.png /images/workspace-light.1426.webp /fonts/hanken-grotesk-latin-400-normal.woff2; do
  print -r -- "$(curl -s -o /dev/null -w '%{http_code} %{content_type}' "$PROD$p")  $p"
done
print -r -- "PUBLISHED: https://github.com/$LOGIN/$NAME  LIVE: $PROD  COMMIT: $HEAD_SHA"

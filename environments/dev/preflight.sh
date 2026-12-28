#!/usr/bin/env bash
# Read-only checks. No deploy, restart, db migration or student creation.
set -euo pipefail
cd "$(dirname "$0")/../.."
host=${DEV_HOST:-10.0.65.166}
user=${DEV_USER:-ubuntu}
key=${DEV_SSH_KEY:-$PWD/environments/dev/ashish-prodigy-dev-server}
url=${DEV_URL:-https://dev-prodigy.leadschool.in}
case "${1:-audit}" in
  audit)
    echo "Local revision $(git rev-parse --short HEAD)"
    changes=$(git status --porcelain --untracked-files=all | wc -l | tr -d ' ')
    echo "$changes changes outside HEAD (including untracked files)"
    if [[ ! -r "$key" ]]; then echo "Set DEV_SSH_KEY to a readable key file." >&2; exit 1; fi
    ssh-keygen -lf "$key" | awk '{print "Key fingerprint", $2}'
    echo "Checking $user@$host"
    ssh -o IdentitiesOnly=yes -o BatchMode=yes -o StrictHostKeyChecking=yes -o ConnectTimeout=8 \
      -i "$key" "$user@$host" 'bash -s' <<'REMOTE'
set -e
if [[ -s "$HOME/.nvm/nvm.sh" ]]; then source "$HOME/.nvm/nvm.sh"; fi
export PATH="$HOME/.local/bin:$PATH"
hostname
df -h "$HOME"
node -v
pnpm -v
for tool in pm2 mongodump mongorestore mongosh; do
  command -v "$tool" || { echo "Missing $tool"; exit 1; }
done
[[ -S "$HOME/.pm2/rpc.sock" ]] || { echo "PM2 socket unavailable"; exit 1; }
pm2 list --no-color
release=$(pm2 jlist | node -e 'const p=JSON.parse(require("fs").readFileSync(0,"utf8")).find(p=>p.name==="cms-backend");if(!p)process.exit(1);console.log(require("path").resolve(p.pm2_env.pm_cwd,"../../.."))')
echo "Active release $release"
if [[ -d "$release/.git" ]]; then
  git -C "$release" rev-parse --short HEAD
  git -C "$release" status --short
elif [[ -f "$release/RELEASE.md" ]]; then
  head -1 "$release/RELEASE.md"
else
  echo 'No release metadata in active directory.'
fi
REMOTE
    if [[ "$changes" != 0 ]]; then echo 'Commit the intended release files before deploying from Git.'; exit 1; fi
    ;;
  databases)
    # Use the installed backend driver. Never print a connection URI or document.
    cd cms/packages/backend
    node --input-type=module <<'JS'
import mongoose from 'mongoose';
const app=process.env.DB_NAME||'prodigy';
const garage=process.env.CONTENT_GARAGE_DB_NAME||'prodigy_cms';
if(app===garage)throw new Error('Garage and application databases must differ');
try {
  await mongoose.connect(process.env.MONGO_URL||'mongodb://127.0.0.1:27017',{dbName:app,serverSelectionTimeoutMS:5000});
  for(const [name,required] of [[app,['students','sessions','learning_journeys']],[garage,['garage_objectives','garage_progressions','garage_nodes','garage_concepts','garage_plans','garage_resources','garage_teachers']]]){
    const db=mongoose.connection.getClient().db(name);
    const collections=(await db.listCollections({},{nameOnly:true}).toArray()).map(c=>c.name);
    console.log(name);
    for(const c of required){
      const count=collections.includes(c)?await db.collection(c).countDocuments({}):null;
      console.log(' ',c,count??'missing');
      if(count===null||(name===garage&&count===0))process.exitCode=1;
    }
  }
} catch { console.error('Database inventory failed. Check Mongo connection and read permissions.'); process.exitCode=1; }
finally { await mongoose.disconnect(); }
JS
    ;;
  verify)
    node environments/dev/verify.mjs "$url"
    ;;
  devices)
    export CANVAS_URL="${CANVAS_URL:-$url}"
    cd canvas
    exec node_modules/.bin/playwright test e2e/{mcq-touch,mobile-learn,phone-focus,function-graph,lesson-wake-lock,video}.spec.ts \
      -g 'finger tap|touch fallback|phone |responsive canvas|wake lock|lesson holds|just the app origin' \
      --output="$(mktemp -d "${TMPDIR:-/tmp}/prodigy-devices.XXXXXXXX")" --timeout=45000 --forbid-only
    ;;
  *) echo "Usage: bash environments/dev/preflight.sh [audit|databases|verify|devices]" >&2; exit 2 ;;
esac

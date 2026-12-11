#!/usr/bin/env bash
# Only this invocation's disposable containers/network are removed; no host ports or seeds.
set -euo pipefail
image=${1:?Usage: scripts/ci/docker-smoke.sh IMAGE}
mongo_image=mongo:8.0.17@sha256:9814652e33f0cf8b9fddea8b46dfc9d8e19b130dcfdd7b510ca58bb0d40c8b71
network='' mongo='' app=''
cleanup() {
    local status=$?
    trap - EXIT
    if (( status != 0 )); then
        [[ -z "$app" ]] || docker logs "$app" >&2 || true
        [[ -z "$mongo" ]] || docker logs "$mongo" >&2 || true
    fi
    [[ -z "$app" ]] || docker rm -f -v "$app" >/dev/null
    [[ -z "$mongo" ]] || docker rm -f -v "$mongo" >/dev/null
    [[ -z "$network" ]] || docker network rm "$network" >/dev/null
    exit "$status"
}
trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM
network=$(docker network create --internal "pikacha-smoke-${BASHPID}-${RANDOM}")
mongo=$(docker run -d --network "$network" --network-alias mongo \
    --tmpfs /data/db:rw,size=1g --tmpfs /data/configdb:rw,size=128m "$mongo_image")
ready=false
for _ in {1..60}; do
    if docker exec "$mongo" mongosh --quiet --eval 'quit(db.runCommand({ping:1}).ok === 1 ? 0 : 1)' >/dev/null 2>&1; then
        ready=true
        break
    fi
    sleep 1
done
[[ "$ready" == true ]] || { printf 'Disposable MongoDB did not become ready\n' >&2; exit 1; }
app=$(docker run -d --network "$network" --read-only --tmpfs /tmp:rw,noexec,nosuid,size=16m \
    --cap-drop ALL --security-opt no-new-privileges \
    -e NODE_ENV=production -e PORT=3000 \
    -e MONGODB_STRING=mongodb://mongo:27017/pikacha_container_smoke_test \
    -e JWT_SECRET_KEY=disposable-smoke-jwt-not-a-secret \
    -e clientID=disposable-google-client-id -e clientSecret=disposable-google-client-secret \
    -e callbackURL=http://localhost:3000/users/google/callback "$image")
[[ "$(docker exec "$app" id -u)" != 0 ]] || { printf 'Runtime must not be root\n' >&2; exit 1; }
ready=false
for _ in {1..60}; do
    if [[ "$(docker inspect --format '{{.State.Running}}' "$app")" != true ]]; then
        printf 'Application exited before readiness\n' >&2
        exit 1
    fi
    if [[ "$(docker inspect --format '{{.State.Health.Status}}' "$app")" == healthy ]] && \
        docker exec "$app" node -e "fetch('http://127.0.0.1:3000/products/active',{signal:AbortSignal.timeout(2000)}).then(async r=>{if(r.status!==200||JSON.stringify(await r.json())!=='[]')process.exit(1)}).catch(()=>process.exit(1))"; then
        ready=true
        break
    fi
    sleep 1
done
[[ "$ready" == true ]] || { printf 'Application health/read-only product smoke failed\n' >&2; exit 1; }
docker exec "$mongo" mongosh --quiet pikacha_container_smoke_test --eval \
    'const names=db.getCollectionNames(); for (const name of names) { if (db.getCollection(name).countDocuments({}) !== 0) quit(1); }'
printf 'PASS: non-root, read-only runtime, TCP health, GET /products/active = 200 [], no seeded documents\n'

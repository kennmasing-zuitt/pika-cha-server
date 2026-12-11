# Container releases

The application is unchanged. Nginx should serve the client and proxy `/api/` to this
container, stripping `/api`. No CORS origins were added: use same-origin requests at
`https://pikacha.masings.com/api`. The container listens on `PORT` (default `3000`).

## Build and local smoke

Node 24 is used because the existing `@codegenie/serverless-express` 5 dependency
requires Node >=24. The lockfile is committed; `npm ci` is used in CI and Docker.
Dependencies have not been upgraded in package.json.

```sh
npm ci --ignore-scripts --no-audit --no-fund
npm run lint
npm run format:check
docker build --platform linux/amd64 -t pika-cha-server:ci .
bash scripts/ci/docker-smoke.sh pika-cha-server:ci
```

The upstream `npm test` is a failing placeholder and is deliberately not executed.
The legacy `capstone2.json` exercise metadata is excluded from formatting checks
because it already fails Prettier; the frozen file is left untouched.
The smoke script owns a private internal Docker network and disposable MongoDB,
uses tmpfs storage, dummy OAuth/JWT settings, no host ports and no seed script,
and removes its own resources on exit. It checks non-root execution, TCP health,
and the existing read-only `GET /products/active` returns `200 []` on an empty DB.
The image runs read-only in smoke and contains no seed script, dev dependencies,
env files, Git metadata or CI tooling. Docker health is TCP liveness, **not DB readiness**.

Inject runtime settings through the deployment's environment: `MONGODB_STRING`,
`JWT_SECRET_KEY`, `PORT`, and, for Google login, `clientID`, `clientSecret`, and
`callbackURL` (production URL: `https://pikacha.masings.com/api/users/google/callback`).
Do not place secrets in build arguments, images or this repository. SMTP is optional;
use the existing `.env.sample` names when configuring it. No production seeding is
part of this change.

## Release policy

CI builds/smokes without publishing on PRs and pushes to `master`. Release Please
runs on `master` in a separate workflow. Only when it creates a GitHub release does
the same workflow publish `ghcr.io/<lowercase-owner>/pika-cha-server:X.Y.Z` from
`vX.Y.Z`. No `latest`, major/minor aliases or per-push SHA images are published.
Nothing deploys automatically.

The existing package version `1.0.0` is the release baseline, with the frozen
backend commit as bootstrap SHA. A `ci:` setup commit is changelog-visible so the
first post-adoption patch release can be proposed without relabelling deployment
work as a feature. Conventional `feat:` and `fix:` titles determine later bumps;
use squash merges with the PR title as the commit title. There is no forced
`release-as` to remove later.

Repository settings must allow Actions to create pull requests. With the default
GITHUB_TOKEN, bot-created release PRs do not automatically trigger PR CI; run CI
on the release branch from an authorized user action before merging, or configure
an approved GitHub App token separately. This change does not configure tokens or
repository settings. Merging a release PR is a separate publication approval.

Manual `workflow_dispatch` accepts an existing, non-draft, non-prerelease GitHub
release version (no `v`). It checks out that release tag and only rebuilds if the
exact GHCR version tag is missing. Existing tags and uncertain registry/auth/network
errors fail closed. Publishing runs are serialized; tags must also be treated as
immutable by any publishers outside this workflow. An old release tag lacking a
Dockerfile cannot be rebuilt by this workflow.

## Existing startup observations

`passport.js` loads dotenv before constructing its strategy, and `auth.js` loads it
before routes: the later dotenv call in `index.js` is not a startup blocker.
Google registration is guarded when credentials are absent; smoke deliberately
supplies dummy credentials to exercise strategy construction without contacting
Google. Express logs the pre-existing MemoryStore warning in production: this is
not durable/multi-replica OAuth session storage. No application/session changes
are included. The HTTP listener starts independently of MongoDB readiness, hence
the separate database-backed smoke request.

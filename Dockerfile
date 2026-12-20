# Pita Libanais — image Docker (Coolify, build pack "dockerfile").
#
# Pourquoi ce Dockerfile clone lui-meme le depot :
# l'API Coolify (POST /applications/dockerfile) exige le contenu inline
# du Dockerfile et, dans cette version, une app creee avec un contenu
# inline ne clone JAMAIS le depot (contexte de build = le seul Dockerfile,
# 696 o). Le clone se fait donc ici, dans l'image.
# Fournir SOURCE_COMMIT pour construire une révision précise. Sans cet
# argument, reconstruire sans cache pour récupérer le main courant.
#
# Pourquoi pas nixpacks (cause prouvee 2026-12-10) :
# le plan nixpacks genere ENTRYPOINT ["/bin/bash", "-l", "-c"] et Coolify
# passe start_command decoupé : le conteneur n'executait que `node` seul
# (REPL, stdin EOF, sortie immediate, zero log, restart en boucle).
# Une start_command entre guillemets donne l'erreur inverse :
# /bin/bash: line 1: node .output/server/index.mjs: No such file or directory
# (la chaine entiere traitee comme un seul nom de commande).
# Ici le CMD est une liste JSON : Docker execute node directement, sans shell.
FROM node:22-bookworm-slim

RUN apt-get update \
  && apt-get install -y --no-install-recommends git ca-certificates curl \
  && rm -rf /var/lib/apt/lists/*

RUN npm install -g bun

ARG SOURCE_COMMIT
WORKDIR /app
RUN set -eu; \
  ref="${SOURCE_COMMIT:-main}"; \
  if [ -n "${SOURCE_COMMIT:-}" ]; then printf '%s\n' "$ref" | grep -Eq '^[0-9a-f]{40}$'; fi; \
  git init -q .; \
  git remote add origin https://github.com/takatakca/pitalibanais.ca.git; \
  git fetch --depth=1 origin "$ref"; \
  git checkout -q --detach FETCH_HEAD; \
  actual="$(git rev-parse --verify HEAD)"; \
  if [ -n "${SOURCE_COMMIT:-}" ]; then test "$actual" = "$SOURCE_COMMIT"; fi; \
  printf 'Pita Libanais source commit: %s\n' "$actual"

ENV NODE_ENV=production NITRO_PRESET=node-server

RUN bun install --frozen-lockfile

RUN SOURCE_COMMIT="$(git rev-parse --verify HEAD)" bun run build

EXPOSE 3000
CMD ["node", ".output/server/index.mjs"]

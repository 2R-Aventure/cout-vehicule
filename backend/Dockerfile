# syntax=docker/dockerfile:1

# Deps — npm ci on real Node so package-lock.json is honored exactly
# (bun install would re-resolve and drift from the committed lockfile).
FROM node:22-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev

# Compile — bun 1.5 AOT machine-code compiler. No cross-compile exists,
# so building inside the container automatically targets the deploy
# arch. The admin/ backoffice is embedded into the binary's virtual fs
# (--asset) where the import.meta-relative reads keep working; the
# front stays a runtime mount (FRONT_DIR=/srv/front) — plain fs paths
# are unaffected by compilation.
FROM oven/bun:1.5 AS build
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY server.js ./
COPY admin ./admin
RUN bun compile server.js --asset ./admin --root . --trim --outfile calmob-api

# Runtime — the single binary, nothing else: no Node, no Bun, no
# node_modules, no sources. pg is pure JS and travels inside the
# binary. Distroless nonroot, same posture as the other AOT services.
FROM gcr.io/distroless/cc-debian12:nonroot
WORKDIR /app
COPY --from=build /app/calmob-api ./calmob-api

USER nonroot
ENV NODE_ENV=production \
    PORT=3000
EXPOSE 3000

CMD ["./calmob-api"]

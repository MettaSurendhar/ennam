FROM node:20-bookworm-slim AS web-build
WORKDIR /app/web
COPY web/package*.json ./
RUN npm ci
COPY web/ ./
# The web tests read the demo talk from the server's seed, and the build typechecks them.
COPY server/src/seed/student-talk.json /app/server/src/seed/student-talk.json
RUN npm run build

FROM node:20-bookworm-slim AS server-build
WORKDIR /app/server
RUN apt-get update && apt-get install -y --no-install-recommends python3 make g++ && rm -rf /var/lib/apt/lists/*
COPY server/package*.json ./
RUN npm ci
COPY server/ ./
RUN npm run build
RUN npm prune --omit=dev

FROM node:20-bookworm-slim AS runtime
WORKDIR /app
ENV NODE_ENV=production
COPY --from=server-build /app/server/dist ./server/dist
COPY server/src/db/schema.sql ./server/dist/db/schema.sql
COPY server/src/seed/demo-talk.json ./server/dist/seed/demo-talk.json
COPY server/src/seed/student-talk.json ./server/dist/seed/student-talk.json
COPY server/src/seed/demo-play.json ./server/dist/seed/demo-play.json
COPY server/src/seed/demo-voice ./server/dist/seed/demo-voice
COPY server/src/seed/demoSlides ./server/dist/seed/demoSlides
COPY --from=server-build /app/server/node_modules ./server/node_modules
COPY --from=web-build /app/web/dist ./web/dist
EXPOSE 3000
CMD ["node", "server/dist/index.js"]

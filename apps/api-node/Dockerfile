# Production image of api-node. Built from the root of the repository, because the lockfile of pnpm is there:
# docker build -f apps/api-node/Dockerfile .
#
# The digest after the tag names one exact image: a tag can be moved to another one, a digest cannot.
# Dependabot updates both.
FROM node:26.15.1-alpine@sha256:5f34ae846dc28d3666d2929d94301a3cf79ca946c36f467525ee869dfb171e33 AS base
WORKDIR /repository
# The image has no pnpm; the version is the one of "packageManager" in package.json.
COPY package.json ./
RUN npm install --global "$(node -p 'require("./package.json").packageManager')"
# pnpm checks the lockfile against every package of the workspace, so it needs all of their package.json files.
COPY pnpm-lock.yaml pnpm-workspace.yaml .npmrc ./
COPY apps/api-node/package.json apps/api-node/
COPY apps/web/package.json apps/web/

# All packages, to build one JavaScript file from the TypeScript sources.
FROM base AS build
RUN pnpm install --frozen-lockfile --filter ./apps/api-node
COPY tsconfig.base.json ./
COPY apps/api-node/tsconfig.json apps/api-node/
COPY apps/api-node/src apps/api-node/src
RUN pnpm --filter ./apps/api-node build

# Only the packages that the running server needs.
FROM base AS dependencies
RUN pnpm install --frozen-lockfile --prod --filter ./apps/api-node

FROM node:26.15.1-alpine@sha256:5f34ae846dc28d3666d2929d94301a3cf79ca946c36f467525ee869dfb171e33
ENV NODE_ENV=production
WORKDIR /repository/apps/api-node
# The packages of the app are links into the node_modules of the root, so both folders keep their places.
COPY --from=dependencies /repository/node_modules /repository/node_modules
COPY --from=dependencies /repository/apps/api-node/node_modules ./node_modules
COPY --from=build /repository/apps/api-node/dist ./dist
COPY apps/api-node/package.json ./

# The files belong to root, so the process cannot change its own code.
USER node

# Node itself and not `pnpm start`: the signal to stop must reach the app.
CMD ["node", "--enable-source-maps", "dist/server.js"]

# Production image of the page and of the Nginx in front of the API. Built from the root of the repository, because the
# lockfile of pnpm is there: docker build -f apps/web/Dockerfile .
#
# The digest after the tag names one exact image: a tag can be moved to another one, a digest cannot.
# Dependabot updates both.
FROM node:26.15.0-alpine@sha256:df75aada7d777a1df91caffb68473c444bd6c9704280d878e6d66b4f638a58d3 AS build
WORKDIR /repository
# The image has no pnpm; the version is the one of "packageManager" in package.json.
COPY package.json ./
RUN npm install --global "$(node -p 'require("./package.json").packageManager')"
# pnpm checks the lockfile against every package of the workspace, so it needs all of their package.json files.
COPY pnpm-lock.yaml pnpm-workspace.yaml .npmrc ./
COPY apps/api-node/package.json apps/api-node/
COPY apps/web/package.json apps/web/
RUN pnpm install --frozen-lockfile --filter ./apps/web
COPY tsconfig.base.json ./
COPY apps/web apps/web
# VITE_API_BASE_URL stays empty: the page calls /api on its own address (decision 54).
RUN pnpm --filter ./apps/web build

FROM nginx:1.30.9-alpine@sha256:83cc137be6094da4a311e2882a048eb15d463ff06250f4c05dd611d27468bdce
COPY --from=build /repository/apps/web/dist /usr/share/nginx/html
COPY apps/web/docker/default.conf.template /etc/nginx/templates/default.conf.template
COPY apps/web/docker/backends /etc/nginx/backends
# At its start Nginx writes here: the filled in template, the temporary files and its process id.
RUN rm /etc/nginx/conf.d/default.conf && chown nginx:nginx /etc/nginx/conf.d /var/cache/nginx /run

# The port is 8080, because only root may open one below 1024.
USER nginx

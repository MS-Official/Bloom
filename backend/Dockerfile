# Build stage: installs every dependency and builds the application.
FROM node:24.21.0-alpine AS build

WORKDIR /usr/src/app

COPY package.json package-lock.json ./
COPY server/package.json server/
# The install scripts (native bindings of the development database, husky, Cypress) are not needed to build.
RUN npm ci --ignore-scripts

COPY . .
RUN npm run build --workspace server

# Runtime stage: the production dependencies of the server and its build only.
FROM node:24.21.0-alpine

WORKDIR /usr/src/app

ENV NODE_ENV=production
ENV BACKEND_ENV=prod
ENV NODE_SERVER_PORT=8080

COPY package.json package-lock.json ./
COPY server/package.json server/
RUN npm ci --omit=dev --ignore-scripts --workspace server && npm cache clean --force

COPY --from=build /usr/src/app/server/dist server/dist

USER node
WORKDIR /usr/src/app/server

EXPOSE 8080

HEALTHCHECK --interval=10s --timeout=5s --start-period=30s --retries=5 \
  CMD ["node", "-e", "fetch(`http://localhost:${process.env.NODE_SERVER_PORT}/management/info`).then(r => process.exit(r.ok ? 0 : 1), () => process.exit(1))"]

CMD ["node", "dist/main.js"]

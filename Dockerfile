FROM node:24-bookworm-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --ignore-scripts
COPY index.html tsconfig.json vite.config.ts ./
COPY src ./src
COPY public ./public
COPY dev ./dev
RUN npm run build -- --base=/

FROM nginx:1.28-alpine
RUN apk add --no-cache ca-certificates \
    && rm -rf /usr/share/nginx/html/* /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist/ /usr/share/nginx/html/
COPY docker/frontend-nginx.conf.template /etc/nginx/frontend-nginx.conf.template
COPY docker/40-configure-frontends.sh /docker-entrypoint.d/40-configure-frontends.sh
COPY docker/50-configure-miniprogram.sh /docker-entrypoint.d/50-configure-miniprogram.sh
RUN chmod +x /docker-entrypoint.d/40-configure-frontends.sh /docker-entrypoint.d/50-configure-miniprogram.sh
ARG GIT_COMMIT=local
ARG ADMIN_VERSION=local
LABEL org.opencontainers.image.revision=$GIT_COMMIT \
      org.opencontainers.image.version=$ADMIN_VERSION
RUN printf '{"version":"%s","gitCommit":"%s"}\n' "$ADMIN_VERSION" "$GIT_COMMIT" > /usr/share/nginx/html/admin-version.json
HEALTHCHECK --interval=30s --timeout=10s --start-period=10s --retries=3 \
    CMD wget -q -T 5 -O /dev/null http://127.0.0.1/healthz || exit 1

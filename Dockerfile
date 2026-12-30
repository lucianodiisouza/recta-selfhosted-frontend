# syntax=docker/dockerfile:1

# Build stage: Vite embeds VITE_* values at build time, so every value the
# app needs must arrive as a build arg (see README "Docker (self-hosted)").
FROM node:22-alpine AS build
WORKDIR /app

COPY package.json package-lock.json ./
# HUSKY=0 keeps the prepare script from looking for a .git directory.
RUN HUSKY=0 npm ci

COPY . .

# Default assumes the bundled nginx.conf proxies /api to the backend,
# so the browser only ever talks to this origin and CORS is not involved.
# Override for a split deployment, e.g.
#   docker build --build-arg VITE_API_BASE_URL=https://api.example.com .
ARG VITE_API_BASE_URL=/api
# Subpath deploy behind a reverse proxy, e.g. /recta/. Default root.
ARG VITE_BASE=/
# Firebase web config (same project as the backend). These are public
# client identifiers, not secrets, but they are deployment-specific.
ARG VITE_FIREBASE_API_KEY=
ARG VITE_FIREBASE_AUTH_DOMAIN=
ARG VITE_FIREBASE_PROJECT_ID=
ARG VITE_FIREBASE_STORAGE_BUCKET=
ARG VITE_FIREBASE_MESSAGING_SENDER_ID=
ARG VITE_FIREBASE_APP_ID=
ARG VITE_FIREBASE_MEASUREMENT_ID=
ARG VITE_SENTRY_DSN=
ARG VITE_PREMIUM_FOR_ALL_USERS=
ARG VITE_FLAG_MAINTENANCE=
ENV VITE_API_BASE_URL=${VITE_API_BASE_URL} \
    VITE_BASE=${VITE_BASE} \
    VITE_FIREBASE_API_KEY=${VITE_FIREBASE_API_KEY} \
    VITE_FIREBASE_AUTH_DOMAIN=${VITE_FIREBASE_AUTH_DOMAIN} \
    VITE_FIREBASE_PROJECT_ID=${VITE_FIREBASE_PROJECT_ID} \
    VITE_FIREBASE_STORAGE_BUCKET=${VITE_FIREBASE_STORAGE_BUCKET} \
    VITE_FIREBASE_MESSAGING_SENDER_ID=${VITE_FIREBASE_MESSAGING_SENDER_ID} \
    VITE_FIREBASE_APP_ID=${VITE_FIREBASE_APP_ID} \
    VITE_FIREBASE_MEASUREMENT_ID=${VITE_FIREBASE_MEASUREMENT_ID} \
    VITE_SENTRY_DSN=${VITE_SENTRY_DSN} \
    VITE_PREMIUM_FOR_ALL_USERS=${VITE_PREMIUM_FOR_ALL_USERS} \
    VITE_FLAG_MAINTENANCE=${VITE_FLAG_MAINTENANCE}

RUN npm run build

# Runtime stage: unprivileged nginx serving the static build on 8080.
FROM nginxinc/nginx-unprivileged:1.27-alpine AS runtime

COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html

EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD wget -q -O /dev/null http://127.0.0.1:8080/ || exit 1

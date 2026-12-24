# Multi-stage build for Nuxt application with nginx
#
# Build from a clean checkout, in CI, tagged with the commit sha (UI-8): the
# image that ran in December 2026 came from a working tree with uncommitted
# files and served fonts the repository excludes. Pass the sha as the
# release so error reports say which build they came from:
#   docker build --build-arg NUXT_PUBLIC_RELEASE=$(git rev-parse --short HEAD) .
# (the deployment's NUXT_PUBLIC_RELEASE env still wins at run time).

# Nuxt 4.7 needs Node ^22.22.3 or ^24.15; 24 is what it is verified with.
FROM node:24-alpine AS builder

# Install pnpm
RUN corepack enable && corepack prepare pnpm@12.27.0 --activate

WORKDIR /app

# Copy package files
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./

# Install dependencies
RUN pnpm install --frozen-lockfile

# Copy source code
COPY . .

# Build arguments for context path and Keycloak configuration
ARG CONTEXT_PATH=/app
ARG NUXT_PUBLIC_SENTRY_DSN=
ARG SENTRY_DSN=
ARG SENTRY_ORG=
ARG SENTRY_PROJECT=
ARG SENTRY_AUTH_TOKEN=
ARG SENTRY_ENABLED=true
ARG NUXT_PUBLIC_RELEASE=

# Set build-time environment variables
ENV NUXT_APP_BASE_URL=${CONTEXT_PATH}

# Never publish the commercial TT Commons fonts. .dockerignore keeps
# public/fonts out of the context, nuxt.config's guard refuses to build with
# them, and this checks the context and the finished site once more.
RUN node scripts/commercial-fonts-guard.mjs public

# Generate a static application for nginx
RUN pnpm exec nuxt generate

RUN node scripts/commercial-fonts-guard.mjs .output/public

# The inline scripts of the generated pages, by hash, for the CSP.
RUN node scripts/csp-script-hashes.mjs .output/public .output/csp-script-hashes.txt

# Production stage with nginx: the stable branch (1.30), Alpine-based. The
# old base, nginx 1.25 on Alpine 3.19, had been out of support for a year.
FROM nginx:1.30-alpine

# Configuration: the template the entrypoint renders, the CSP builder, and
# the build's inline-script hashes.
COPY nginx.conf.template /etc/nginx/nginx.conf.template
COPY nginx/build-csp.sh /etc/nginx/build-csp.sh
COPY --from=builder /app/.output/csp-script-hashes.txt /etc/nginx/csp-script-hashes.txt

# Remove the default nginx welcome page and site config before copying the app.
RUN rm -rf /usr/share/nginx/html/* /etc/nginx/conf.d/default.conf

# Copy built application
COPY --from=builder /app/.output/public/ /usr/share/nginx/html/

# Copy entrypoint script
COPY docker-entrypoint.sh /docker-entrypoint.sh

# Everything the entrypoint and nginx write belongs to `nginx` (uid 101), so
# the image also runs without root: set runAsUser 101 and
# NGINX_LISTEN_PORT=8080 (with the service's targetPort and the probes on
# 8080). Without that it starts as before: a root master on port 80 whose
# workers drop privileges.
RUN chmod +x /docker-entrypoint.sh \
    && mkdir -p /etc/nginx/wisefood \
    && chown -R nginx:nginx /etc/nginx/wisefood /usr/share/nginx/html

# Environment variables
ENV CONTEXT_PATH=/app
ENV NGINX_LISTEN_PORT=80

EXPOSE 80

ENTRYPOINT ["/docker-entrypoint.sh"]

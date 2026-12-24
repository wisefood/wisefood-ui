#!/bin/sh
set -e

echo "Injecting runtime configuration into index.html..."

CONTEXT_PATH_NORMALIZED="${CONTEXT_PATH%/}"
SENTRY_DSN_RUNTIME="${NUXT_PUBLIC_SENTRY_DSN:-$SENTRY_DSN}"
SENTRY_ENABLED_RUNTIME="${SENTRY_ENABLED:-true}"

if [ -z "$CONTEXT_PATH_NORMALIZED" ]; then
  CONTEXT_PATH_NORMALIZED="/"
fi

# Create runtime config script
cat > /tmp/runtime-config.js << EOF
window.__RUNTIME_CONFIG__ = {
  keycloakUrl: '${VITE_KEYCLOAK_URL}',
  keycloakRealm: '${VITE_KEYCLOAK_REALM}',
  keycloakClientId: '${VITE_KEYCLOAK_CLIENT_ID}',
  wisefoodApiUrl: '${VITE_WISEFOOD_API_URL}',
  wisefoodRestApiUrl: '${VITE_WISEFOOD_REST_API_URL}',
  recipeWranglerApiUrl: '${VITE_RECIPE_WRANGLER_API_URL}',
  recipeWranglerMode: '${VITE_RECIPE_WRANGLER_MODE}',
  sentryDsn: '${SENTRY_DSN_RUNTIME}',
  sentryEnabled: '${SENTRY_ENABLED_RUNTIME}',
  sentryReplay: '${SENTRY_REPLAY_ENABLED:-false}',
  flowsOrgId: '${VITE_FLOWS_ORG_ID}',
  flowsEnvironment: '${VITE_FLOWS_ENVIRONMENT}',
  flowsApiUrl: '${VITE_FLOWS_API_URL}',
  helpMediaBaseUrl: '${HELP_MEDIA_BASE_URL}',
  release: '${NUXT_PUBLIC_RELEASE:-$VITE_APP_RELEASE}'
};
EOF

echo "Runtime configuration:"
cat /tmp/runtime-config.js

# Copy the config to nginx served directory first
cp /tmp/runtime-config.js /usr/share/nginx/html/runtime-config.js

# Mirror the built assets under the configured context path when needed.
# Nuxt emits files at the web root, while production serves the app from /app.
if [ "$CONTEXT_PATH_NORMALIZED" != "/" ]; then
  TARGET_DIR="/usr/share/nginx/html$CONTEXT_PATH_NORMALIZED"
  mkdir -p "$TARGET_DIR"

  for entry in /usr/share/nginx/html/*; do
    base="$(basename "$entry")"

    if [ "$base" = "$(basename "$CONTEXT_PATH_NORMALIZED")" ]; then
      continue
    fi

    ln -sfn "../$base" "$TARGET_DIR/$base"
  done
fi

# Inject the script reference into index.html in the head section
if [ "$CONTEXT_PATH_NORMALIZED" != "/" ]; then
  SCRIPT_SRC="$CONTEXT_PATH_NORMALIZED/runtime-config.js"
else
  SCRIPT_SRC="/runtime-config.js"
fi

sed -i "s|<head>|<head><script src='$SCRIPT_SRC'></script>|" /usr/share/nginx/html/index.html

echo "Configuration injected into index.html"
echo "Verifying injection in index.html:"
grep "runtime-config.js" /usr/share/nginx/html/index.html || echo "Script tag not found!"

# ---------------------------------------------------------------------------
# nginx configuration: listen port and security headers.
#
# Written under /etc/nginx/wisefood, which the image gives to the `nginx`
# user, so this works with a root master (today) and as uid 101.
# ---------------------------------------------------------------------------
NGINX_DIR=/etc/nginx/wisefood
LISTEN_PORT="${NGINX_LISTEN_PORT:-80}"
case "$LISTEN_PORT" in
  ''|*[!0-9]*) echo "NGINX_LISTEN_PORT must be a port number, got '$LISTEN_PORT'" >&2; exit 1 ;;
esac
mkdir -p /tmp/nginx
sed "s/__LISTEN_PORT__/$LISTEN_PORT/" /etc/nginx/nginx.conf.template > "$NGINX_DIR/nginx.conf"

# The policy is built from this deployment's origins and the build's inline
# script hashes. CSP_REPORT_ONLY=true sends it as Report-Only instead: an
# escape hatch if a policy change ever blocks something, without a rebuild.
CSP="$(sh /etc/nginx/build-csp.sh /etc/nginx/csp-script-hashes.txt)"
CSP_HEADER="Content-Security-Policy"
if [ "${CSP_REPORT_ONLY:-false}" = "true" ]; then
  CSP_HEADER="Content-Security-Policy-Report-Only"
fi

# HSTS is left to the ingress, which terminates TLS and already sends it;
# a second copy from here would only duplicate the header.
cat > "$NGINX_DIR/security-headers.conf" << HEADERS
add_header $CSP_HEADER "$CSP" always;
add_header X-Content-Type-Options "nosniff" always;
add_header X-Frame-Options "SAMEORIGIN" always;
add_header Referrer-Policy "strict-origin-when-cross-origin" always;
add_header Permissions-Policy "camera=(), microphone=(), geolocation=(), payment=(), usb=(), serial=(), hid=(), midi=(), magnetometer=(), gyroscope=(), accelerometer=()" always;
HEADERS

echo "Security headers ($CSP_HEADER):"
cat "$NGINX_DIR/security-headers.conf"

nginx -t -c "$NGINX_DIR/nginx.conf"

# Start nginx
exec nginx -c "$NGINX_DIR/nginx.conf" -g "daemon off;"

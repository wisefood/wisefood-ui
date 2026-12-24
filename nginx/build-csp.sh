#!/bin/sh
# Prints this deployment's Content-Security-Policy (one line).
#
#   sh nginx/build-csp.sh <file with one 'sha256-…' per line>
#
# The origins come from the same environment the runtime config is built
# from, so a deployment that moves Keycloak, Sentry or the help-media bucket
# gets a matching policy without a rebuild:
#   VITE_KEYCLOAK_URL            sign-in (token calls, silent-SSO frame)
#   NUXT_PUBLIC_SENTRY_DSN       error reports (SENTRY_DSN as fallback)
#   HELP_MEDIA_BASE_URL          help clips and their manifest
#   VITE_WISEFOOD_API_URL, VITE_WISEFOOD_REST_API_URL,
#   VITE_RECIPE_WRANGLER_API_URL, VITE_FLOWS_API_URL
#                                APIs, when not on this origin
#   CSP_EXTRA_SCRIPT_SRC, CSP_EXTRA_CONNECT_SRC, CSP_EXTRA_IMG_SRC,
#   CSP_EXTRA_MEDIA_SRC, CSP_EXTRA_FRAME_SRC
#                                anything else, space-separated
#
# Inline scripts are allowed by hash only: the build lists them
# (scripts/csp-script-hashes.mjs). `$host` is left for nginx to fill in.
set -eu

hash_file="${1:?usage: build-csp.sh <script-hash-file>}"
[ -s "$hash_file" ] || { echo "build-csp: no script hashes in $hash_file" >&2; exit 1; }

# scheme://host[:port] of a URL, without any user part (a Sentry DSN carries
# its key there); nothing for an empty or relative value.
origin_of() {
  case "${1:-}" in
    http://*|https://*)
      printf '%s\n' "$1" | sed -E 's#^(https?://)([^@/?#]*@)?([^/?#]+).*#\1\3#'
      ;;
  esac
}

KEYCLOAK=$(origin_of "${VITE_KEYCLOAK_URL:-}")
SENTRY=$(origin_of "${NUXT_PUBLIC_SENTRY_DSN:-${SENTRY_DSN:-}}")
MEDIA=$(origin_of "${HELP_MEDIA_BASE_URL:-}")
APIS="$(origin_of "${VITE_WISEFOOD_API_URL:-}") $(origin_of "${VITE_WISEFOOD_REST_API_URL:-}") $(origin_of "${VITE_RECIPE_WRANGLER_API_URL:-}") $(origin_of "${VITE_FLOWS_API_URL:-}")"
HASHES=$(grep -E "^'sha256-[A-Za-z0-9+/=]+'$" "$hash_file" | tr '\n' ' ')

# Google Translate is opt-in (the page asks first) and needs its own hosts.
TRANSLATE_SCRIPT="https://translate.google.com https://translate.googleapis.com https://translate-pa.googleapis.com"
TRANSLATE_CONNECT="https://translate.googleapis.com https://translate-pa.googleapis.com"
TRANSLATE_STYLE="https://translate.googleapis.com https://www.gstatic.com"
# Nuxt Icon's fallback for an icon named only at run time (the build bundles
# every icon the source names).
ICONIFY="https://api.iconify.design https://api.simplesvg.com https://api.unisvg.com"

csp="default-src 'self'"
csp="$csp; script-src 'self' $HASHES $TRANSLATE_SCRIPT ${CSP_EXTRA_SCRIPT_SRC:-}"
# Inline style stays allowed: Vue style bindings, Nuxt UI, the colour mode,
# Sentry's feedback form and the Flows tours all set it at run time.
csp="$csp; style-src 'self' 'unsafe-inline' $TRANSLATE_STYLE"
# Recipe cards fall back to the source site's own image when the preview
# proxy fails, and those hosts are every recipe site there is: https only.
# Model-written markdown cannot use this to reach out: images are stripped
# from it before it is shown (app/utils/markdown.ts).
csp="$csp; img-src 'self' data: blob: https: ${CSP_EXTRA_IMG_SRC:-}"
csp="$csp; font-src 'self' data:"
# wss://$host: the Flows live-update socket, proxied on this origin.
csp="$csp; connect-src 'self' wss://\$host $KEYCLOAK $SENTRY $MEDIA $APIS $ICONIFY $TRANSLATE_CONNECT ${CSP_EXTRA_CONNECT_SRC:-}"
csp="$csp; media-src 'self' blob: $MEDIA ${CSP_EXTRA_MEDIA_SRC:-}"
csp="$csp; frame-src 'self' $KEYCLOAK ${CSP_EXTRA_FRAME_SRC:-}"
csp="$csp; worker-src 'self' blob:"
csp="$csp; manifest-src 'self'"
csp="$csp; object-src 'none'"
csp="$csp; base-uri 'self'"
csp="$csp; form-action 'self' $KEYCLOAK"
csp="$csp; frame-ancestors 'self'"
csp="$csp; upgrade-insecure-requests"

# One line, each source once per directive (several settings may name the
# same origin).
printf '%s\n' "$csp" | tr -s ' ' | sed -e 's/ ;/;/g' -e 's/ $//' | awk -F'; ' '{
  for (i = 1; i <= NF; i++) {
    n = split($i, part, " "); out = ""; sep = ""
    for (k in seen) delete seen[k]
    for (j = 1; j <= n; j++) {
      if (!(part[j] in seen)) { seen[part[j]] = 1; out = out sep part[j]; sep = " " }
    }
    printf "%s%s", (i > 1 ? "; " : ""), out
  }
  print ""
}'

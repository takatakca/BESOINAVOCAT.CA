# Preview from the immutable WordPress mirror. Both styles apply the reviewed migration edits.
# The build checks every page against the mirror plus those edits.
FROM node:24-bookworm-slim AS build
WORKDIR /src
COPY build.mjs palette.mjs consent.mjs seo.mjs editorial.mjs footer-copy.mjs routing.mjs public-page.mjs ./
COPY site ./site
COPY overrides ./overrides
COPY parity ./parity
COPY tools/check-site.mjs ./tools/
ARG BA_REQUEST_URL=https://portail.besoinavocat.ca/demande
ARG BA_STYLE=wordpress
RUN BA_REQUEST_URL="$BA_REQUEST_URL" BA_STYLE="$BA_STYLE" node build.mjs && BA_STYLE="$BA_STYLE" node tools/check-site.mjs

FROM nginx:1.28-alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /src/dist /usr/share/nginx/html
EXPOSE 80
HEALTHCHECK --interval=30s --timeout=3s CMD wget -qO /dev/null http://127.0.0.1/healthz || exit 1

# ─────────────────────────────────────────────────────────────────────────────
# OENEXA Frontend Dockerfile (Decoupled Web Dashboard)
# ─────────────────────────────────────────────────────────────────────────────
# Stage 1: Build React 18 + Vite application
FROM node:24-alpine AS builder

WORKDIR /app

# Copy dependency manifests
COPY package*.json ./
RUN npm ci

# Copy source code and build
COPY . .
RUN npm run build

# Stage 2: Lightweight Nginx runtime
FROM nginx:1.27-alpine

# Copy built distribution files
COPY --from=builder /app/dist /usr/share/nginx/html

# Copy Nginx configuration with RPC proxy and /healthz probe
COPY nginx.conf /etc/nginx/conf.d/default.conf

RUN apk add --no-cache libcap \
    && setcap 'cap_net_bind_service=+ep' /usr/sbin/nginx \
    && apk del libcap \
    && sed -i 's|/run/nginx.pid|/tmp/nginx.pid|g' /etc/nginx/nginx.conf \
    && sed -i '/^user /d' /etc/nginx/nginx.conf \
    && mkdir -p /var/cache/nginx /var/log/nginx /etc/nginx/conf.d \
    && chown -R nginx:nginx /usr/share/nginx/html /var/cache/nginx /var/log/nginx /etc/nginx/conf.d

USER nginx

EXPOSE 80

HEALTHCHECK --interval=15s --timeout=3s --start-period=5s --retries=3 \
  CMD wget -qO- http://127.0.0.1/healthz >/dev/null || exit 1

CMD ["nginx", "-g", "daemon off;"]

# Multi-stage Dockerfile for Wellnex Admin Dashboard (Angular SPA -> Nginx)
FROM node:22-alpine AS builder
WORKDIR /app

COPY package*.json ./
RUN npm ci

COPY . .

ARG API_URL=
ENV SYNC_ENV_TARGET=production
ENV API_URL=$API_URL

RUN npm run build

FROM nginx:1.27-alpine AS runner
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=builder /app/dist/admin/browser /usr/share/nginx/html

EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]

# Multi-stage Dockerfile for Wellnex Public Website (Angular SSR)
FROM node:22-alpine AS builder
WORKDIR /app

COPY package*.json ./
RUN npm ci

COPY . .

ARG API_URL=
ARG PUBLIC_URL=
ARG GA_MEASUREMENT_ID=
ENV SYNC_ENV_TARGET=production
ENV API_URL=$API_URL
ENV PUBLIC_URL=$PUBLIC_URL
ENV GA_MEASUREMENT_ID=$GA_MEASUREMENT_ID

RUN npm run build

FROM node:22-alpine AS runner
WORKDIR /app

ENV NODE_ENV=production
ENV PORT=4000

COPY --from=builder /app/dist ./dist
COPY package*.json ./

EXPOSE 4000
CMD ["node", "dist/client/server/server.mjs"]

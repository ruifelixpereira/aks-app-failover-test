FROM node:22-bookworm-slim AS builder
WORKDIR /app
COPY src/accounts-api/package*.json ./
COPY src/accounts-api/tsconfig.json ./
COPY src/accounts-api/src ./src
RUN npm ci
RUN npm run build

FROM node:22-bookworm-slim AS runner
WORKDIR /app
ENV NODE_ENV=production
COPY --from=builder /app/package*.json ./
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/dist ./dist
RUN npm prune --omit=dev
EXPOSE 3001
CMD ["node", "dist/index.js"]

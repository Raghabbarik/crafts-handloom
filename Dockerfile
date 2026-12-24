FROM node:22-alpine AS base
WORKDIR /app

# Install workspace dependencies
COPY package*.json ./
COPY apps/web/package*.json ./apps/web/
RUN npm ci

# Copy application source
COPY . .

# Build Next.js backend/web server
ENV NEXT_TELEMETRY_DISABLED=1
RUN npm --workspace=apps/web run build

EXPOSE 3200
ENV NODE_ENV=production
ENV PORT=3200
ENV HOSTNAME=0.0.0.0

CMD ["npx", "--workspace=apps/web", "next", "start", "-p", "3200"]

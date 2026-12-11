FROM node:22.23-alpine

WORKDIR /app

# Dependency files first so this layer is cached until they change
COPY package.json package-lock.json ./
RUN npm ci --omit=dev

COPY . .

ENV NODE_ENV=production
EXPOSE 3000

# Run as the unprivileged user shipped with the node image
USER node
CMD ["node", "server.js"]

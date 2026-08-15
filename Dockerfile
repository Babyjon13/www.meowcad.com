FROM node:18-alpine

WORKDIR /app

COPY package*.json ./

RUN npm ci --only=production

COPY . .

EXPOSE 3000

ENV NODE_ENV=production
ENV REDIS_HOST=redis
ENV REDIS_PORT=6379
ENV SESSION_SECRET=your-secret-key-change-in-production
ENV PORT=3000

USER node

CMD ["node", "server.js"]

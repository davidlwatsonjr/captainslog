FROM node:24-slim
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev --engine-strict
COPY *.mjs ./
USER node
ENV NODE_ENV=production
EXPOSE 8080
CMD ["node","index.mjs"]

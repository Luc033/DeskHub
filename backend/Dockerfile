FROM node:25-alpine AS build
RUN apk add --no-cache openssl tini
WORKDIR /app
ENV PUPPETEER_SKIP_DOWNLOAD=true
COPY package*.json ./
COPY prisma ./prisma
RUN npm ci --omit=dev && ./node_modules/.bin/prisma generate

FROM alpine:3.25
RUN apk add --no-cache --upgrade busybox busybox-binsh ssl_client libstdc++ libatomic openssl tini ca-certificates \
    && addgroup -g 1000 node && adduser -D -u 1000 -G node node
COPY --from=build /usr/local/bin/node /usr/local/bin/node
WORKDIR /app
COPY --from=build /app ./
RUN node --version && ./node_modules/.bin/prisma --version
COPY src ./src
COPY scripts ./scripts
USER node
ENTRYPOINT ["/sbin/tini", "--"]
CMD ["node", "src/server.js"]

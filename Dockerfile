# syntax=docker/dockerfile:1

# ---- build ----
FROM node:24-slim AS build
WORKDIR /app

# install deps first so this layer is cached until package files change
COPY package.json package-lock.json ./
RUN npm ci

# server/data/*.json (stats + hashed keys) is bundled into the server at build time
COPY nuxt.config.ts ./
COPY app ./app
COPY server ./server
COPY shared ./shared
RUN npm run build

# ---- run ----
FROM node:24-slim
WORKDIR /app
ENV NODE_ENV=production \
    NITRO_HOST=0.0.0.0 \
    NITRO_PORT=3000

# the Nitro output is self-contained: no node_modules needed
COPY --from=build --chown=node:node /app/.output ./.output

USER node
EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+process.env.NITRO_PORT+'/').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

CMD ["node", ".output/server/index.mjs"]

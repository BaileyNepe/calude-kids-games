FROM node:22-alpine AS build
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY . .
RUN npm run build && npm run build:server
RUN find dist -type f \( -name '*.js' -o -name '*.css' -o -name '*.html' -o -name '*.glb' \) -exec gzip -9 -k {} +


FROM node:22-alpine AS runtime
WORKDIR /app
ENV NODE_ENV=production PORT=8080

COPY --from=build /app/dist ./dist
COPY --from=build /app/build-server ./build-server

USER node
EXPOSE 8080
CMD ["node", "build-server/main.js"]

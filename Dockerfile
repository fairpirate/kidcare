# Development stage (Vite + Ionic React)
FROM node:24-alpine AS dev
WORKDIR /app
COPY package*.json ./
RUN npm ci --ignore-scripts && \
    npm rebuild esbuild && \
    npx node ./node_modules/@firebase/util/postinstall.js || true && \
    npx node ./node_modules/protobufjs/scripts/postinstall || true
COPY . .
EXPOSE 5173
CMD ["npm", "run", "dev", "--", "--host", "0.0.0.0", "--port", "5173"]

# Production build stage
FROM node:24-alpine AS builder
WORKDIR /app
COPY package*.json ./
RUN npm ci --ignore-scripts && \
    npm rebuild esbuild && \
    npx node ./node_modules/@firebase/util/postinstall.js || true && \
    npx node ./node_modules/protobufjs/scripts/postinstall || true
COPY . .
RUN npm run build

# Production serve stage
FROM nginx:1.27-alpine AS prod
COPY --from=builder /app/dist /usr/share/nginx/html
RUN printf 'server {\n  listen 80;\n  root /usr/share/nginx/html;\n  index index.html;\n  location / {\n    try_files $uri $uri/ /index.html;\n  }\n}\n' > /etc/nginx/conf.d/default.conf
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]

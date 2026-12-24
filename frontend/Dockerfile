FROM node:22-bookworm-slim AS build
WORKDIR /frontend
COPY package*.json ./
RUN npm ci
COPY . .
ENV VITE_API_BASE_URL=/
RUN npm run build

FROM nginx:1.28-alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /frontend/dist /usr/share/nginx/html

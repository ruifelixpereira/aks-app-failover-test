FROM node:22-alpine AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
ARG API_BASE_URL=/api
ENV API_BASE_URL=$API_BASE_URL
RUN npm run build

FROM nginx:1.27-alpine
ENV API_UPSTREAM=http://banking-gateway
COPY nginx.conf /etc/nginx/templates/default.conf.template
COPY docker-entrypoint.sh /docker-entrypoint.sh
RUN chmod +x /docker-entrypoint.sh
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 80
CMD ["/docker-entrypoint.sh"]

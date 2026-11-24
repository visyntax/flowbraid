# The build context is the repository root:
#   docker build -f docker/Dockerfile -t flowbraid .

# Node builds the static files. The final image holds only nginx and apps/web/build/client.
FROM node:24-alpine AS build
WORKDIR /app

# The dependency layer is reused until the package files change.
COPY package.json package-lock.json .npmrc ./
COPY packages/core/package.json packages/core/
COPY apps/web/package.json apps/web/
RUN npm ci

COPY . .
RUN npm run build

FROM nginx:1.30.6-alpine
# Serve the build alone, without the base image's index.html and 50x.html.
RUN rm -rf /usr/share/nginx/html/*
COPY docker/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/apps/web/build/client /usr/share/nginx/html
EXPOSE 80

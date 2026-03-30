# syntax=docker/dockerfile:1
#
# Multi-stage Dockerfile for the AAM CesiumJS frontend.
#
# STAGES:
#   deps        → installs Node.js dependencies (shared by dev and build)
#   development → runs webpack-dev-server for local development inside Docker
#   build       → compiles the production bundle (npm run build)
#   production  → Nginx serving only the compiled static files
#
# USAGE:
#
#   Local development (optional — npm start outside Docker is simpler):
#     docker build --target development -t aam-app:dev .
#     docker run -p 8080:8080 --env-file .env aam-app:dev
#
#   Production build and run:
#     docker build --target production \
#       --build-arg CESIUM_ION_TOKEN=your_token \
#       --build-arg GEOSERVER_URL=https://api.myapp.com \
#       -t aam-app:prod .
#     docker run -p 80:80 aam-app:prod
#
#   Build only (inspect the compiled output):
#     docker build --target build -t aam-app:build .
#
# WHY MULTI-STAGE?
#   The final production image only needs Nginx and the compiled static files.
#   Node.js, Webpack, all node_modules, and the source code are only needed
#   during compilation. Multi-stage builds leave all of that behind.
#   A Node.js Alpine image is ~170MB. The final Nginx Alpine image is ~25MB.

# ---------------------------------------------------------------------------
# Stage 1: deps
# ---------------------------------------------------------------------------
# Installs all Node.js dependencies.
# This stage is shared by both "development" and "build" — they both
# copy from here rather than reinstalling independently.
#
# Separating dependency installation from the build step is a
# Docker layer caching best practice:
#   - package.json changes rarely → this layer is rebuilt rarely
#   - source code changes frequently → the build layer rebuilds often
#   If we mixed COPY . . with npm ci, every source change would
#   invalidate the dependency cache and trigger a full reinstall.
# ---------------------------------------------------------------------------
FROM node:22-alpine AS deps

WORKDIR /app

# Copy only the files that define dependencies.
# Docker caches layers based on what has changed.
# By copying package files first and running npm ci before copying source,
# we ensure the expensive npm ci step is only re-run when dependencies
# actually change — not on every source code edit.
COPY package.json package-lock.json ./

# npm ci is stricter than npm install:
#   - reads package-lock.json exactly — no version drift
#   - fails if package-lock.json is out of sync with package.json
#   - always starts from a clean slate (removes node_modules first)
# This guarantees the same dependency tree in every build environment.
RUN npm ci

# ---------------------------------------------------------------------------
# Stage 2: development
# ---------------------------------------------------------------------------
# Runs webpack-dev-server inside Docker.
# Useful when you want the entire stack (including the frontend) in Docker,
# but still want hot reload and source maps during development.
#
# In most workflows, running "npm start" directly on the host is simpler.
# This stage exists for teams that standardise on Docker for everything.
#
# Secrets (CESIUM_ION_TOKEN, GEOSERVER_URL) are passed as environment
# variables at "docker run" time — not baked into the image layer.
# Use: docker run --env-file .env aam-app:dev
# ---------------------------------------------------------------------------
FROM deps AS development

# Copy source code on top of the installed dependencies.
COPY src ./src
COPY webpack.common.js webpack.dev.js ./

EXPOSE 8081

# webpack-dev-server reads CESIUM_ION_TOKEN and GEOSERVER_URL from
# the environment at startup via dotenv → DefinePlugin.
CMD ["npm", "start", "--", "--host", "0.0.0.0", "--port", "8081"]

# ---------------------------------------------------------------------------
# Stage 3: build
# ---------------------------------------------------------------------------
# Compiles the production bundle.
#
# WHY BUILD ARGS FOR SECRETS HERE?
# DefinePlugin substitutes these values into the bundle at compile time.
# They must be available when "npm run build" runs — not at container
# runtime. Docker build args are the correct mechanism for build-time values.
#
# This is different from a server-side app where secrets are injected
# at runtime. For a frontend bundle, the "runtime" is the browser — and
# the compiled JS is what the browser receives. The secret must exist
# during compilation.
#
# IMPORTANT: build args are visible in "docker history" on the built image.
# For higher security, use Docker BuildKit secrets (--mount=type=secret)
# which are never stored in image layers. Build args are acceptable for
# tokens that are already semi-public (like Cesium Ion tokens which are
# visible in the compiled bundle anyway).
# ---------------------------------------------------------------------------
FROM deps AS build

# Declare build arguments.
# These have no default values — webpack.prod.js will throw a clear error
# if either is missing, before a single module is compiled.
ARG CESIUM_ION_TOKEN
ARG GEOSERVER_URL

# Expose the build args as environment variables so that dotenv and
# DefinePlugin can read them via process.env.
ENV CESIUM_ION_TOKEN=$CESIUM_ION_TOKEN
ENV GEOSERVER_URL=$GEOSERVER_URL

# Copy source code on top of the installed dependencies from the deps stage.
COPY src ./src
COPY webpack.common.js webpack.prod.js ./

# Run the production build.
# webpack.prod.js will validate that CESIUM_ION_TOKEN and GEOSERVER_URL
# are set before compiling. If either is missing, this step fails loudly.
RUN npm run build

# ---------------------------------------------------------------------------
# Stage 4: production
# ---------------------------------------------------------------------------
# The final image. Contains only Nginx and the compiled static files.
# No Node.js. No node_modules. No source code. No build tools.
#
# Size comparison (approximate):
#   node:20-alpine with node_modules  → ~500MB
#   nginx:stable-alpine with dist/    → ~30MB
#
# This is the image that gets deployed and run in production.
# ---------------------------------------------------------------------------
FROM nginx:stable-alpine AS production

# Remove the default Nginx configuration.
# The default config serves a placeholder page and has settings
# that are not appropriate for a SPA (no try_files fallback,
# no cache headers, no security headers).
RUN rm /etc/nginx/conf.d/default.conf

# Copy our custom Nginx configuration.
# See nginx.conf for detailed comments on each directive.
COPY nginx.conf /etc/nginx/conf.d/app.conf

# Copy only the compiled output from the build stage.
# Everything else — node_modules, source files, Webpack configs —
# is left behind in the build stage and never enters this image.
COPY --from=build /app/dist /usr/share/nginx/html

# Nginx listens on port 80 by default.
# In production this is typically put behind a load balancer or
# reverse proxy that handles TLS termination.
EXPOSE 80

# Default Nginx entrypoint starts the server in the foreground.
# No CMD override needed — the base image handles it correctly.

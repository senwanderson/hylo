# Production image for the Hylo web frontend.
FROM node:24-bookworm AS build

RUN apt-get update && apt-get install -y --no-install-recommends \
    python3 make g++ \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

RUN corepack enable

COPY package.json yarn.lock .yarnrc.yml ./
COPY .yarn .yarn
COPY apps/backend/package.json apps/backend/package.json
COPY apps/web/package.json apps/web/package.json
COPY apps/mobile-leap/package.json apps/mobile-leap/package.json
COPY apps/desktop/package.json apps/desktop/package.json
COPY packages/shared/package.json packages/shared/package.json
COPY packages/graphql/package.json packages/graphql/package.json
COPY packages/hooks/package.json packages/hooks/package.json
COPY packages/contexts/package.json packages/contexts/package.json
COPY packages/presenters/package.json packages/presenters/package.json
COPY packages/navigation/package.json packages/navigation/package.json
COPY packages/urql/package.json packages/urql/package.json

RUN yarn install

COPY . .

ARG VITE_API_HOST=http://localhost:3000
ARG VITE_SOCKET_HOST=http://localhost:3000
ARG VITE_MAPBOX_TOKEN=
ARG VITE_FILESTACK_API_KEY=
ARG VITE_GOOGLE_CLIENT_ID=
ARG VITE_SENTRY_DSN=
ARG VITE_MIXPANEL_TOKEN=
ARG VITE_INTERCOM_APP_ID=
ARG VITE_STRIPE_CLIENT_ID=
ARG VITE_SEGMENT_KEY=

ENV VITE_API_HOST=$VITE_API_HOST
ENV VITE_SOCKET_HOST=$VITE_SOCKET_HOST
ENV VITE_MAPBOX_TOKEN=$VITE_MAPBOX_TOKEN
ENV VITE_FILESTACK_API_KEY=$VITE_FILESTACK_API_KEY
ENV VITE_GOOGLE_CLIENT_ID=$VITE_GOOGLE_CLIENT_ID
ENV VITE_SENTRY_DSN=$VITE_SENTRY_DSN
ENV VITE_MIXPANEL_TOKEN=$VITE_MIXPANEL_TOKEN
ENV VITE_INTERCOM_APP_ID=$VITE_INTERCOM_APP_ID
ENV VITE_STRIPE_CLIENT_ID=$VITE_STRIPE_CLIENT_ID
ENV VITE_SEGMENT_KEY=$VITE_SEGMENT_KEY
ENV NODE_ENV=production

RUN yarn build-packages && yarn workspace web build

FROM node:24-bookworm
WORKDIR /app
RUN corepack enable

COPY --from=build /app/package.json /app/yarn.lock /app/.yarnrc.yml ./
COPY --from=build /app/.yarn .yarn
COPY --from=build /app/apps/web/package.json apps/web/package.json
COPY --from=build /app/apps/web/dist apps/web/dist
COPY --from=build /app/apps/web/src/server apps/web/src/server
COPY --from=build /app/node_modules node_modules
COPY --from=build /app/apps/web/node_modules apps/web/node_modules
COPY --from=build /app/packages/shared packages/shared

WORKDIR /app/apps/web
ENV NODE_ENV=production
ENV PORT=3000
EXPOSE 3000
CMD ["node", "dist/server/index.js"]

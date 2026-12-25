# Production image for the Hylo API and background worker.
FROM node:24-bookworm

RUN apt-get update && apt-get install -y --no-install-recommends \
    python3 make g++ postgresql-client \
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

RUN yarn build-packages

WORKDIR /app/apps/backend

ENV NODE_ENV=production
EXPOSE 3001

COPY docker/backend-entrypoint.sh /usr/local/bin/backend-entrypoint.sh
RUN chmod +x /usr/local/bin/backend-entrypoint.sh

ENTRYPOINT ["/usr/local/bin/backend-entrypoint.sh"]
CMD ["yarn", "start"]

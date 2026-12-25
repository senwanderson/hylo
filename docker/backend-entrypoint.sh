#!/bin/bash
set -euo pipefail

cd /app/apps/backend

echo "Waiting for Postgres..."
until psql "$DATABASE_URL" -c 'select 1' >/dev/null 2>&1; do
  sleep 1
done

mark_schema_migrations () {
  echo "Recording schema.sql migrations as already applied..."
  psql "$DATABASE_URL" -v ON_ERROR_STOP=1 <<'SQL'
CREATE TABLE IF NOT EXISTS knex_migrations (
  id serial primary key,
  name varchar(255),
  batch integer,
  migration_time timestamptz
);
CREATE TABLE IF NOT EXISTS knex_migrations_lock (
  index serial primary key,
  is_locked integer
);
INSERT INTO knex_migrations_lock (is_locked)
SELECT 0 WHERE NOT EXISTS (SELECT 1 FROM knex_migrations_lock);
SQL

  local batch
  batch=$(psql "$DATABASE_URL" -tAc "SELECT COALESCE(MAX(batch), 0) + 1 FROM knex_migrations")
  local file name
  for file in migrations/*.js; do
    name=$(basename "$file")
    psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -c \
      "INSERT INTO knex_migrations (name, batch, migration_time)
       SELECT '$name', $batch, now()
       WHERE NOT EXISTS (SELECT 1 FROM knex_migrations WHERE name = '$name');" >/dev/null
  done
}

seed_reference_data () {
  echo "Seeding tags and responsibilities..."
  psql "$DATABASE_URL" -v ON_ERROR_STOP=1 <<'SQL'
INSERT INTO tags (name, created_at, updated_at)
SELECT v.name, now(), now()
FROM (VALUES ('offer'), ('request'), ('intention'), ('general')) AS v(name)
WHERE NOT EXISTS (SELECT 1 FROM tags t WHERE t.name = v.name);

INSERT INTO responsibilities (title, description, type, created_at, updated_at)
SELECT v.title, v.description, 'system', now(), now()
FROM (VALUES
  ('Administration', 'Allows for editing group settings, exporting data, and deleting the group.'),
  ('Add Members', 'The ability to invite and add new people to the group, and to accept or reject join requests.'),
  ('Remove Members', 'The ability to remove a member from the group.'),
  ('Manage Content', 'Adjust group topics, custom views and manage content that contradicts the agreements of the group.')
) AS v(title, description)
WHERE NOT EXISTS (SELECT 1 FROM responsibilities r WHERE r.title = v.title AND r.group_id IS NULL);
SQL
}

if [ "${RUN_MIGRATIONS:-1}" = "1" ]; then
  TABLE_EXISTS=$(psql "$DATABASE_URL" -tAc "SELECT to_regclass('public.users')" || true)
  if [ "$TABLE_EXISTS" != "users" ]; then
    echo "Loading initial schema..."
    # schema.sql is a pg_dump 18 file; strip dump directives and extensions the image may lack.
    sed -e '/^\\restrict /d' -e '/^\\unrestrict /d' \
        -e '/pg_stat_statements/d' \
        migrations/schema.sql | psql "$DATABASE_URL" -v ON_ERROR_STOP=1
    mark_schema_migrations
  fi

  seed_reference_data

  echo "Running migrations..."
  yarn migrate
fi

if [ -n "${LOCAL_UPLOAD_DIR:-}" ]; then
  mkdir -p "$LOCAL_UPLOAD_DIR"
fi

exec "$@"

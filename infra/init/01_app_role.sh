#!/bin/bash
# Creates the polaris_app role with DML-only privileges (no DDL, no superuser).
# Runs automatically on first container start via /docker-entrypoint-initdb.d/.
# Requires APP_DB_PASSWORD env var to be set on the postgres service.
set -e

psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" <<-EOSQL
    DO \$\$
    BEGIN
        IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'polaris_app') THEN
            CREATE USER polaris_app WITH PASSWORD '$APP_DB_PASSWORD';
        END IF;
    END
    \$\$;

    GRANT CONNECT ON DATABASE $POSTGRES_DB TO polaris_app;
    GRANT USAGE ON SCHEMA public TO polaris_app;
    GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO polaris_app;
    GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO polaris_app;

    ALTER DEFAULT PRIVILEGES IN SCHEMA public
        GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO polaris_app;
    ALTER DEFAULT PRIVILEGES IN SCHEMA public
        GRANT USAGE, SELECT ON SEQUENCES TO polaris_app;
EOSQL

echo "polaris_app role created with restricted DML privileges."

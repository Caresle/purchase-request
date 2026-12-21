#!/bin/bash
# Applies migrations/*.sql to the SQL Server database, in name order.
# Applied files are recorded in dbo.schema_migrations so each runs only once.
# Each file runs in its own transaction: if it fails, nothing from it is kept.
set -euo pipefail

SQLCMD=/opt/mssql-tools18/bin/sqlcmd
MIGRATIONS_DIR=${MIGRATIONS_DIR:-/migrations}

sql() {
  "$SQLCMD" -S "$DB_HOST" -U sa -P "$MSSQL_SA_PASSWORD" -C -b "$@"
}

echo "Ensuring database [$DB_NAME] exists..."
sql -d master -Q "IF DB_ID(N'$DB_NAME') IS NULL CREATE DATABASE [$DB_NAME];"

sql -d "$DB_NAME" -Q "
IF OBJECT_ID(N'dbo.schema_migrations', N'U') IS NULL
  CREATE TABLE dbo.schema_migrations (
    filename   nvarchar(255) NOT NULL PRIMARY KEY,
    applied_at datetime2     NOT NULL DEFAULT sysutcdatetime()
  );"

shopt -s nullglob
files=("$MIGRATIONS_DIR"/*.sql)
if [ ${#files[@]} -eq 0 ]; then
  echo "No migrations found in $MIGRATIONS_DIR."
  exit 0
fi

tmp=$(mktemp)
trap 'rm -f "$tmp"' EXIT

for file in "${files[@]}"; do
  name=$(basename "$file")
  applied=$(sql -d "$DB_NAME" -h -1 -W -Q "SET NOCOUNT ON; SELECT COUNT(*) FROM dbo.schema_migrations WHERE filename = N'$name';" | tr -d '[:space:]')

  if [ "$applied" = "1" ]; then
    echo "Skip   $name (already applied)"
    continue
  fi

  echo "Apply  $name"
  cat > "$tmp" <<SQL
SET XACT_ABORT ON;
BEGIN TRANSACTION;
GO
:r $file
GO
INSERT INTO dbo.schema_migrations (filename) VALUES (N'$name');
COMMIT TRANSACTION;
GO
SQL
  sql -d "$DB_NAME" -i "$tmp"
done

echo "Migrations complete."

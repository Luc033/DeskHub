#requires -Version 7.4
param([Parameter(Mandatory)][ValidateSet('status','deploy')][string]$Operation)
$ErrorActionPreference='Stop'
$PSNativeCommandUseErrorActionPreference=$true
if($env:MIGRATION_DB_PASSWORD -notmatch '^[a-fA-F0-9]{64}$'){throw 'Credencial de migration ausente ou invalida'}
$cfg=docker compose config --format json | ConvertFrom-Json
$name=$cfg.services.postgres.environment.POSTGRES_DB
if($name -notmatch '^[a-zA-Z0-9_]+$'){throw 'Banco invalido'}
$previous=$env:DATABASE_URL
try {
 $env:DATABASE_URL="postgresql://deskhub_migrator:$($env:MIGRATION_DB_PASSWORD)@postgres:5432/${name}?schema=public"
 if($Operation -eq 'deploy'){
   docker compose run --rm --no-deps -e DATABASE_URL backend node scripts/check-tratativa.js
 }
 docker compose run --rm --no-deps -e DATABASE_URL backend ./node_modules/.bin/prisma migrate $Operation
} finally {$env:DATABASE_URL=$previous}

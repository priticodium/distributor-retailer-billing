# Updates the online (TiDB) database's tables from this PC. Vercel can't run
# migrations itself, so run this once before the first deploy and again
# whenever a commit adds a migration:
#
#   powershell -ExecutionPolicy Bypass -File deploy\vercel\migrate.ps1
#
# It reads the connection details from .env.production in the project root
# (copy deploy\vercel\env.production.example and fill it in).

$ErrorActionPreference = 'Stop'
$root = Resolve-Path (Join-Path $PSScriptRoot '..\..')
Set-Location $root

if (-not (Test-Path '.env.production')) {
    Write-Host 'Missing .env.production. Copy deploy\vercel\env.production.example to .env.production and fill in your TiDB details.' -ForegroundColor Red
    exit 1
}

# A cached config would point at the local database instead.
php artisan config:clear --env=production | Out-Null

Write-Host 'Updating the online database...' -ForegroundColor Cyan
php artisan migrate --env=production --force
if ($LASTEXITCODE -ne 0) {
    Write-Host 'Migration failed (see the error above). If it could not connect, check the host, user, password and that TiDB allows your IP.' -ForegroundColor Red
    exit 1
}

# Permissions and built-in roles (sign-up needs the Business Owner role).
# Safe to re-run: it brings them in line with config/permissions.php.
php artisan db:seed --class=RoleSeeder --env=production --force
if ($LASTEXITCODE -ne 0) { exit 1 }

Write-Host 'Online database is up to date.' -ForegroundColor Green

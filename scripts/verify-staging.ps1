# Local operator only. Use a private terminal with transcription disabled.
[CmdletBinding()]
param(
    [Parameter(Mandatory)]
    [ValidateSet('nyambik132@gmail.com','karinawys24@gmail.com')]
    [string]$Email,
    [switch]$Import
)

$ErrorActionPreference = 'Stop'
$originalEncoding = $OutputEncoding
$previousEmail = $env:CMS_MIGRATION_EMAIL
$target = 'https://ytrsbbuezftkjtgsyokp.supabase.co'
$flags = @("--target=$target")
if ($Import) { $flags += '--import' }
Push-Location -LiteralPath (Split-Path -Parent $PSScriptRoot)
try {
    Write-Host "Staging only: $target"
    $env:CMS_MIGRATION_EMAIL = $Email
    $OutputEncoding = [Text.UTF8Encoding]::new($false)
    $entry = Read-Host 'Staging administrator password' -AsSecureString
    try {
        [System.Net.NetworkCredential]::new('', $entry).Password |
            node --import tsx scripts/verify-staging.ts @flags
        if ($LASTEXITCODE -ne 0) { throw 'Staging verification incomplete. Check the last reported phase.' }
    } finally {
        if ($entry) { $entry.Dispose() }
    }
} finally {
    $OutputEncoding = $originalEncoding
    $env:CMS_MIGRATION_EMAIL = $previousEmail
    Pop-Location
}

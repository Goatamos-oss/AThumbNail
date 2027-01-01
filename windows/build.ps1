# Windows PowerShell 5.1+ or PowerShell 7. Build the self-contained AThumbNail UI.
[CmdletBinding()]
param(
    [string]$OutputPath,
    [switch]$Preview,
    [string]$CacheDir = (Join-Path $env:LOCALAPPDATA 'AThumbNail\Build')
)
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
$root = Split-Path -Parent $PSScriptRoot
$editor = Join-Path $root 'editor'
$versionInfo = Get-Content -LiteralPath (Join-Path $root 'package.json') -Encoding UTF8 -Raw | ConvertFrom-Json
$appVersion = $versionInfo.version
$revision = $versionInfo.windowsRevision
if ($revision -isnot [int] -and $revision -isnot [long] -or $revision -lt 0 -or $revision -gt 65534) {throw 'Invalid Windows revision'}
$winVersion = "$appVersion.$revision"
if ($appVersion -notmatch '^[0-9]+\.[0-9]+\.[0-9]+$') {throw 'Expected a semantic app version'}
$updater = Get-Content -LiteralPath (Join-Path $editor 'updater.js') -Raw -Encoding UTF8
$hostSource = Get-Content -LiteralPath (Join-Path $PSScriptRoot 'AThumbNail.cs') -Raw -Encoding UTF8
if (!$updater.Contains("C.version='$appVersion';") -or
    !$updater.Contains("C.windowsRevision=$revision;") -or
    !$hostSource.Contains(('AssemblyVersion("{0}")' -f $winVersion)) -or
    !$hostSource.Contains(('AssemblyFileVersion("{0}")' -f $winVersion)) -or
    !([xml](Get-Content -LiteralPath (Join-Path $PSScriptRoot 'AThumbNail.manifest') -Raw -Encoding UTF8)).assembly.assemblyIdentity.version.Equals($winVersion)) {
    throw 'Product version differs between package.json, updater.js and the desktop host.'
}
$index = Get-Content -LiteralPath (Join-Path $editor 'index.html') -Raw -Encoding UTF8
$resources = @([regex]::Matches($index, '(?:src|href)="([a-zA-Z0-9_\-./]+\.(?:js|css|svg))"') | ForEach-Object { $_.Groups[1].Value })
foreach ($critical in 'updater.js','desktop.js','library-native.js','project-home.js','project-banner.js','cinematic-fx.js','project-sessions.js','project-home.css','whats-new.js','releases.js','ui-pixel.js','flight.js','cast.js','comparison.js','inventory-icons.js','head-index.js','head-items.js','head-picker.js','head-picker.css','crafting-book.js','game-ui.js','game-ui-editor.js','overlays.js','assets/cards.js','assets/structures.js','assets/photos.js','vanilla-index.js','profiles.js','labels-mc.js','vanilla.js','catalog.js','references.js','block-entities.js','voxel-models.js','scene-stage.js','finder-stage.js','navigation-shader.js','navigation-mesh.js','navigation-pass.js','navigation-renderer.js','scene-light.js','look-import.js','look-grade.js','focus.js','look-ui.js','sky-field.js','shadow-map.js','water.js','look.css','workspace.js','find-tool.js','workshop-data.js','workshop-ui.js','workshop-use.js','mod-import.js','pose-viewport.js','pose-studio.js','mob-kits.js','mob-rig.js','mob-studio.js','mob-catalog.js','mob-herds.js','mob-water.js','mob-nether.js','mob-flight.js','mob-wildlife.js','mob-villagers.js','crowd-editor.js','crowd-editor.css','crowd-scene.js','crowd-workers.js','crowd-render.js','day-cycle.js','assets/inspirations.js','assets/ideas.js','assets/studies.js','studio.js','first-person.js','pov-controls.js','title-overlap.js','build-field.js','build-brush.js','build-studio.js','build-preview.js','build-studio.css','trace-layer.js','trace-layer.css','picture.js','picture-panel.js','picture.css','appearance.js','appearance.css','motion-picker.js','vanilla-motion.js','motion-grip.js','lens-fx.js','lens-panel.js') {
    if ($critical -notin $resources) { throw "Missing entry point for $critical" }
}
foreach ($part in 1..5) {
    if ("assets/plates-$part.js" -notin $resources) { throw "Missing background volume $part" }
}
if (!$OutputPath) {
    $name = "AThumbNail-$appVersion-win-x64.exe"
    if ($Preview) { $name = "AThumbNail-$appVersion-preview-win-x64.exe" }
    $OutputPath = Join-Path $root "dist\$name"
}
$OutputPath = [IO.Path]::GetFullPath($OutputPath)
$null = New-Item -ItemType Directory -Force -Path $CacheDir,([IO.Path]::GetDirectoryName($OutputPath))
$version = '1.0.4370.26'
$sdk = Join-Path $CacheDir "WebView2-$version"
$pkg = "$sdk.zip"
if (!(Test-Path -LiteralPath $pkg)) {
    Invoke-WebRequest -UseBasicParsing -Uri "https://api.nuget.org/v3-flatcontainer/microsoft.web.webview2/$version/microsoft.web.webview2.$version.nupkg" -OutFile $pkg -TimeoutSec 160
}
if ((Get-FileHash -LiteralPath $pkg -Algorithm SHA256).Hash -ne '1C0DACAC84B70109B3FD42F90C53A0BA942ABC3A87590D7A4E0CCD86E4A06CF4') {
    throw "The Microsoft.Web.WebView2 $version package did not match the pinned SHA-256."
}
Expand-Archive -LiteralPath $pkg -DestinationPath $sdk -Force
$wvc = Join-Path $sdk 'lib\net462\Microsoft.Web.WebView2.Core.dll'
$wvf = Join-Path $sdk 'lib\net462\Microsoft.Web.WebView2.WinForms.dll'
$loader = Join-Path $sdk 'runtimes\win-x64\native\WebView2Loader.dll'
$license = Join-Path $sdk 'LICENSE.txt'
# Microsoft's Evergreen bootstrapper is redistributable with the application.
# The full runtime is only downloaded after a user explicitly requests setup.
$bootstrapHash = '8D44F412D5E751FA5B8C894C4454897F575A9BE2872D6A50A50DF41BF9639309'
$bootstrap = Join-Path $CacheDir "WebView2Setup-$bootstrapHash.exe"
if (!(Test-Path -LiteralPath $bootstrap)) {
    $tmpSetup = Join-Path $CacheDir ("WebView2Setup-" + [guid]::NewGuid().ToString('N') + ".exe")
    try {
        $pinnedUrl = 'https://msedge.sf.dl.delivery.mp.microsoft.com/filestreamingservice/files/4bc20d94-f9f6-4fe1-bc75-0d3a6987e74e/MicrosoftEdgeWebview2Setup.exe'
        try { Invoke-WebRequest -UseBasicParsing -Uri $pinnedUrl -OutFile $tmpSetup -TimeoutSec 60 }
        catch { Invoke-WebRequest -UseBasicParsing -Uri 'https://go.microsoft.com/fwlink/p/?LinkId=2124703' -OutFile $tmpSetup -TimeoutSec 60 }
        if ((Get-FileHash -LiteralPath $tmpSetup -Algorithm SHA256).Hash -ne $bootstrapHash) {
            throw 'Microsoft WebView2 setup changed. Review its signature and refresh the pinned URL and digest.'
        }
        Move-Item -LiteralPath $tmpSetup -Destination $bootstrap
    } finally {
        if (Test-Path -LiteralPath $tmpSetup) { Remove-Item -LiteralPath $tmpSetup -Force }
    }
}
$sig = Get-AuthenticodeSignature -LiteralPath $bootstrap
if ((Get-FileHash -LiteralPath $bootstrap -Algorithm SHA256).Hash -ne $bootstrapHash -or
    $sig.Status -ne 'Valid' -or $sig.SignerCertificate.Subject -notmatch '^CN=Microsoft Corporation,') {
    throw 'WebView2 bootstrapper failed content or Microsoft publisher verification.'
}
$compiler = Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319\csc.exe'
$pack = Join-Path $CacheDir ('content-' + [guid]::NewGuid().ToString('N') + '.zip')
Add-Type -AssemblyName System.IO.Compression
Add-Type -AssemblyName System.IO.Compression.FileSystem
$zip = [IO.Compression.ZipFile]::Open($pack, [IO.Compression.ZipArchiveMode]::Create)
try {
    foreach ($required in ($resources + @('index.html','vendor/fflate-LICENSE.txt','buildings/sources.json'))) {
        if (!(Test-Path -LiteralPath (Join-Path $editor $required))) { throw "Missing AThumbNail resource: $required" }
    }
    $allowed = @('.js','.css','.html','.svg','.txt','.json','.webp','.png','.litematic','.nbt','.md')
    foreach ($file in Get-ChildItem -LiteralPath $editor -Recurse -File | Sort-Object FullName) {
        $name = $file.FullName.Substring($root.Length + 1).Replace('\','/')
        # The optional developer contact sheet contains private reference images.
        if ($name -eq 'editor/assets/reference-previews.js') { continue }
        if ($file.Extension -notin $allowed -or $name -notmatch '^editor/(assets/|buildings/|vendor/)?[a-zA-Z0-9._-]+$') { continue }
        $level = if ($file.Extension -in '.png','.webp','.litematic','.nbt') { 'NoCompression' } else { 'Optimal' }
        $null = [IO.Compression.ZipFileExtensions]::CreateEntryFromFile($zip, $file.FullName, $name, [IO.Compression.CompressionLevel]$level)
    }
    foreach ($art in 'solstice.webp','stormlight.webp','video-intro.webp','video-winter.webp','highlights.json') {
        $null = [IO.Compression.ZipFileExtensions]::CreateEntryFromFile($zip, (Join-Path $root "site/art/$art"), "editor/assets/$art", [IO.Compression.CompressionLevel]::NoCompression)
    }
    foreach ($file in 'LICENSE','THIRD_PARTY.md') {
        $null = [IO.Compression.ZipFileExtensions]::CreateEntryFromFile($zip, (Join-Path $root $file), $file)
    }
} finally { $zip.Dispose() }
try {
    $defines = @("/resource:$bootstrap,MicrosoftEdgeWebview2Setup.exe")
    $icons = @(Get-ChildItem -LiteralPath (Join-Path $PSScriptRoot 'icons') -File -Filter '*.ico')
    if ($icons.Count -ne 12) { throw "Incomplete app icon set" }
    foreach ($item in $icons) { $defines += "/resource:$($item.FullName),AThumbNail.Icon.$($item.Name)" }
    if ($Preview) { $defines += '/define:PREVIEW_BUILD' }
    & $compiler @defines '/nologo' '/target:winexe' '/optimize+' '/platform:x64' '/codepage:65001' "/out:$OutputPath" "/win32manifest:$PSScriptRoot\AThumbNail.manifest" "/win32icon:$PSScriptRoot\AThumbNail.ico" "/reference:$wvc" "/reference:$wvf" '/reference:System.IO.Compression.dll' '/reference:System.Security.dll' "$PSScriptRoot\WorldMaps.cs" "/resource:$wvc,Microsoft.Web.WebView2.Core.dll" "/resource:$wvf,Microsoft.Web.WebView2.WinForms.dll" "/resource:$loader,WebView2Loader.dll" "/resource:$license,WebView2-LICENSE.txt" "/resource:$pack,editor.zip" "$PSScriptRoot\AThumbNail.cs" "$PSScriptRoot\RuntimeHelp.cs" "$PSScriptRoot\DesktopIntegration.cs" "$PSScriptRoot\ProjectInbox.cs" "$PSScriptRoot\ProjectLibrary.cs" "$PSScriptRoot\ReleaseFile.cs"
    if ($LASTEXITCODE -ne 0) { throw "Windows build exited with code $LASTEXITCODE" }
} finally { Remove-Item -LiteralPath $pack -Force }
$hash = (Get-FileHash -LiteralPath $OutputPath -Algorithm SHA256).Hash.ToLowerInvariant()
[IO.File]::WriteAllText("$OutputPath.sha256","$hash  $([IO.Path]::GetFileName($OutputPath))" + [Environment]::NewLine,[Text.Encoding]::ASCII)
Get-Item -LiteralPath $OutputPath | Select-Object FullName,Length
$hash

# Inspect the release artifact without launching its interactive desktop host.
[CmdletBinding()]
param([string]$PreviewPath)
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$package = Get-Content -LiteralPath (Join-Path $root 'package.json') -Encoding utf8 -Raw | ConvertFrom-Json
$version = $package.version
if ($PreviewPath) {
    $target = (Resolve-Path -LiteralPath $PreviewPath).Path
    $file = [IO.Path]::GetFileName($target)
    $digest = (Get-FileHash -LiteralPath $target -Algorithm SHA256).Hash
    if ((Get-Content -LiteralPath "$target.sha256" -Raw).Trim() -ne "$digest  $file") { throw 'Preview hash mismatch' }
} else {
    $meta = Get-Content -LiteralPath (Join-Path $root 'dist/release.json') -Encoding utf8 -Raw | ConvertFrom-Json
    if ($meta.windows.revision -ne $package.windowsRevision) { throw 'Unexpected Windows build revision' }
    $file = "AThumbNail-$version-win-x64.exe"
    if ($meta.version -ne $version -or $meta.windows.file -cne $file) { throw 'Unexpected release manifest' }
    $target = Join-Path $root "dist/$file"
    if ((Get-FileHash -LiteralPath $target -Algorithm SHA256).Hash -ne $meta.windows.sha256 -or
        (Get-Item -LiteralPath $target).Length -ne $meta.windows.bytes) { throw 'EXE does not match manifest' }
}
$assembly = [Reflection.Assembly]::Load([IO.File]::ReadAllBytes($target))
if ($assembly.GetType('Program').GetField('Channel','NonPublic,Static').GetRawConstantValue() -ne $(if ($PreviewPath) { 'AThumbNail-Preview' } else { 'AThumbNail' })) { throw 'Unexpected desktop build channel' }
if ($assembly.GetName().Version.ToString() -ne "$version.$($package.windowsRevision)") { throw 'Unexpected assembly version' }
$names = $assembly.GetManifestResourceNames()
$runtime = $assembly.GetManifestResourceStream('MicrosoftEdgeWebview2Setup.exe')
if (!$runtime) { throw 'Missing setup for PCs without WebView2' }
try {
    if ((Get-FileHash -Algorithm SHA256 -InputStream $runtime).Hash -ne '8D44F412D5E751FA5B8C894C4454897F575A9BE2872D6A50A50DF41BF9639309') {
        throw 'Unexpected embedded WebView2 bootstrapper'
    }
} finally { $runtime.Dispose() }
foreach ($color in 'glacier','apricot','christmas','jade','cobalt','ink','porcelain','doom','graduation','allcaps','grass','ender') {
    $res = $assembly.GetManifestResourceStream("AThumbNail.Icon.$color.ico")
    if (!$res) { throw "Missing icon $color" }
    try {
        $expectedHash = (Get-FileHash -Algorithm SHA256 -LiteralPath (Join-Path $root "windows/icons/$color.ico")).Hash
        if ((Get-FileHash -Algorithm SHA256 -InputStream $res).Hash -ne $expectedHash) { throw "Icon mismatch $color" }
    } finally { $res.Dispose() }
}
foreach ($item in 'editor.zip','WebView2Loader.dll','Microsoft.Web.WebView2.Core.dll','Microsoft.Web.WebView2.WinForms.dll','WebView2-LICENSE.txt') {
    if ($names -cnotcontains $item) { throw "Missing resource $item" }
}
$zip = [IO.Compression.ZipArchive]::new($assembly.GetManifestResourceStream('editor.zip'),[IO.Compression.ZipArchiveMode]::Read)
$expected = [Collections.Generic.HashSet[string]]::new([StringComparer]::Ordinal)
foreach ($item in (Get-ChildItem -LiteralPath (Join-Path $root 'editor') -Recurse -File)) {
    $name = $item.FullName.Substring($root.Length + 1).Replace('\','/')
    if ($name -eq 'editor/assets/reference-previews.js') { continue }
    if ($name -match '^editor/(assets/|buildings/|vendor/)?[a-zA-Z0-9._-]+\.(js|css|html|svg|txt|json|webp|png|litematic|nbt|md)$') {
        $null = $expected.Add($name)
    }
}
$null = $expected.Add('LICENSE')
$null = $expected.Add('THIRD_PARTY.md')
# The project library shares its default banner with the site. Verify
# the embedded copy against the original, including in offline builds.
$banner = 'editor/assets/solstice.webp'
if (!$expected.Add($banner)) { throw "Duplicate source for $banner" }
try {
    foreach ($entry in $zip.Entries) {
        $name = $entry.FullName
        if ($name -eq 'editor/assets/reference-previews.js') { throw 'Personal reference archive in public installer' }
        if (!$expected.Remove($name)) { throw "Duplicate or unexpected entry $name" }
        $stream = $entry.Open()
        try {
            $digest = (Get-FileHash -InputStream $stream -Algorithm SHA256).Hash
        } finally { $stream.Dispose() }
        $source = if ($name -ceq $banner) { 'site/art/solstice.webp' } else { $name }
        $original = (Get-FileHash -LiteralPath (Join-Path $root $source) -Algorithm SHA256).Hash
        if ($original -cne $digest) { throw "Packaged editor differs from source at $name" }
    }
    if ($expected.Count) { throw "Missing files in executable: $($expected -join ', ')" }
    Write-Output "$file verified with $($zip.Entries.Count) byte-identical editor and license entries"
} finally { $zip.Dispose() }

# Stage only this version's public site. The build tree may contain earlier
# downloads, templates made with personal packs and private comparison sheets.
[CmdletBinding(DefaultParameterSetName = 'Standard')]
param(
    [Parameter(ParameterSetName = 'Winter')][switch]$Winter,
    [Parameter(ParameterSetName = 'Standard')][ValidateRange(0,999)][int]$Revision=0
)
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$web = Join-Path $root 'dist/amosgame'
$site = Join-Path $web 'athumbnail'
$release = Get-Content -LiteralPath (Join-Path $site 'release.json') -Raw -Encoding utf8 | ConvertFrom-Json
$v = $release.version
$exe = "AThumbNail-$v-win-x64.exe"
if ($v -notmatch '^\d+\.\d+\.\d+$' -or $release.windows.file -cne $exe -or
    $v -ne (Get-Content -LiteralPath (Join-Path $root 'package.json') -Raw | ConvertFrom-Json).version) {
    throw 'Site version does not match package'
}
$path = Join-Path $site "downloads/$exe"
if ((Get-FileHash -LiteralPath $path -Algorithm SHA256).Hash -ne $release.windows.sha256 -or
    (Get-Content -LiteralPath "$path.sha256" -Raw).Trim() -cne "$($release.windows.sha256)  $exe" -or
    (Get-FileHash -LiteralPath (Join-Path $root 'dist/release.json')).Hash -ne
    (Get-FileHash -LiteralPath (Join-Path $site 'release.json')).Hash) { throw 'Unexpected desktop download or manifest' }
$parts = @('index.html','app.js','styles.css','icon.svg','gallery.js','editor.png','release.json',
    'guide/scene.png','guide/pose.png','guide/vault.png','guide/crowd.png','guide/mob.png','guide/wardrobe.png','art/outfit-skin.webp','art/outfit-gear.webp','art/outfit-trim.webp',
    'guide/headwear.png','art/head-horn.webp','art/head-crown.webp','art/head-pumpkin.webp',
    'guide/inventory.png','guide/hands.png','art/hands-right.webp','art/hands-left.webp','art/hands-slots.webp','art/valley.webp','art/wordmark.svg','scenes.js',
    'playground.js',"downloads/$exe","downloads/$exe.sha256")
foreach ($id in @('F056','SH006','SH030','T016','T005','T028','T031','P001','T034','MP011','DO005','DO017')) { $parts += "duels/$id.webp" }
$parts += 'duels/DO005-new.webp', 'duels/DO017-new.webp'
$parts += 'art/aim-guide.webp','art/ice-rush.webp','art/end-flight.webp',
    'guide/aim-compare.png','guide/end-build.png','guide/ice-rush.png','editor/files.json'
$parts += 'art/video-intro.webp','art/video-winter.webp'
$parts += 'community/dashboard.js','community/dashboard.css'
$parts += 'system.css','community/index.html','community/app.js','community/styles.css','community/shelf.js','community/themes.js',
    'fonts/outfit.woff2','fonts/outfit.txt','fonts/fraunces.woff2','fonts/fraunces.txt',
    'art/solstice.webp','art/solstice-cover.webp','projects/solstice.athumb','projects/end-flight.athumb','projects/ice-rush.athumb'
foreach ($name in @('picture-tools','motion-step','lens-spin')) {
    $parts += "art/$name.webp"
}
foreach ($id in @('snowbound','pulse','stormlight')) {
    $parts += "art/$id.webp","art/$id-before.webp","guide/$id.png","projects/$id.athumb"
}
foreach ($look in @('ore-plus','paper','pop','frost','end','classic','ore','christmas')) {
    $parts += "art/ui-$look.webp"
}
foreach ($kind in @('model','item','block','text','pose','character')) {
    $parts += "art/sample-$kind.webp","projects/sample-$kind.atw"
}
$manifest = Get-Content -Raw -LiteralPath (Join-Path $site 'editor/files.json') -Encoding utf8 | ConvertFrom-Json -AsHashtable
if ($manifest.version -cne $v -or $manifest.files.Count -lt 78) { throw 'Missing web editor' }
foreach ($key in @('index.html','app.js','app.css','worker.js','artwork.js','theme-spec.js','icon.svg','LICENSES.txt','assets/ember-ridge.webp','assets/void-crossing.webp')) {
    if (!$manifest.files.ContainsKey($key)) { throw "Missing online editor file $key" }
}
foreach ($key in $manifest.files.Keys) {
    if ($key -cnotmatch '^(index\.html|app\.(css|js)|(artwork|theme-spec|worker)\.js|icon\.svg|LICENSES\.txt|assets/(ember-ridge|void-crossing)\.webp|assets/cover-[A-Z]{1,2}\d{3}\.js|photos/[a-zA-Z0-9_-]{1,64}\.webp)$' -or
        (Get-FileHash -LiteralPath (Join-Path $site "editor/$key")).Hash.ToLowerInvariant() -cne $manifest.files[$key]) {
        throw "Unknown or modified web asset $key"
    }
    $parts += "editor/$key"
}
foreach ($id in @('void-crossing','ember-ridge')) {
    foreach ($sky in @('overworld','nether','end')) { $parts += "realms/$id-$sky.webp" }
}
foreach ($i in 0..7) { $parts += "layers/$i.webp" }
$gallery = (Get-Content -LiteralPath (Join-Path $site 'gallery.js') -Raw -Encoding utf8) -replace '^window\.athGallery=','' -replace ';\s*$','' | ConvertFrom-Json
# The original gallery uses 50 stable URLs. Studio covers share their
# already verified card with the web editor, without a second copy.
$shared = [System.Collections.Generic.HashSet[string]]::new([StringComparer]::Ordinal)
foreach ($key in $manifest.files.Keys) {
    if ($key -cmatch '^photos/card-[A-Z]{1,2}\d{3}\.webp$') { [void]$shared.Add("editor/$key") }
}
if (!$shared.Contains('editor/photos/card-CS001.webp') -or $gallery.Count -ne (50 + $shared.Count)) {
    throw 'Incomplete published gallery or studio card manifest'
}
$galleryIds = [System.Collections.Generic.HashSet[string]]::new([StringComparer]::Ordinal)
foreach ($row in $gallery) {
    if ($row.id -cnotmatch '^[A-Z]{1,2}\d{3}$' -or !$galleryIds.Add($row.id)) { throw 'Invalid or duplicate template ID' }
    if ($null -ne $row.preview) {
        $expected = "editor/photos/card-$($row.id).webp"
        if ($row.preview -isnot [string] -or $row.preview -cne $expected -or !$shared.Remove($expected)) {
            throw 'Unexpected studio preview'
        }
        continue
    }
    $parts += "gallery/$($row.id).webp"
}
if ($shared.Count -ne 0) { throw 'Unreferenced studio previews' }
$scenes = (Get-Content -LiteralPath (Join-Path $site 'scenes.js') -Raw -Encoding utf8) -replace '^window\.athScenes=','' -replace ';\s*$','' | ConvertFrom-Json
foreach ($scene in $scenes) {
    if ($scene.id -cnotin @('P001','F017','T046','S001')) { throw 'Invalid preview ID' }
    $images = @($scene.layers) + @($scene.actors.poses.src) + @($scene.veil,$scene.backlight)
    foreach ($file in $images) {
        if (!$file -or $file -cmatch '^layers/[0246]\.webp$') { continue }
        if ($file -cnotmatch '^studio/[A-Z]\d{3}/(hero|hero-lit|actor[23](-lit)?|veil|backlight|[0246])\.webp$') { throw "Not a preview layer: $file" }
        $parts += $file
    }
}
$entries = @($parts | ForEach-Object { "athumbnail/$_" })
if ($entries.Count -ne ($entries | Sort-Object -Unique).Count) { throw 'Duplicate website assets' }
foreach ($name in $entries) {
    $item = Get-Item -LiteralPath (Join-Path $web $name)
    if (!$item.Length -or $item.LinkType) { throw "Unexpected asset $name" }
}
$suffix = if ($Winter) { 'winter' } elseif ($Revision) { "amosgame-r$Revision" } else { 'amosgame' }
$archive = Join-Path $root "dist/AThumbNail-$v-$suffix.tar.gz"
$source = Join-Path $root 'site'
$deployTools = @('deploy-amos.py','install-users.py','site-users.py')
& tar.exe -czf $archive -C $web @entries -C $source home-link.html home-link.css -C $PSScriptRoot @deployTools
if ($LASTEXITCODE) { throw 'Failed to pack site' }
$actual = @(& tar.exe -tzf $archive)
$wanted = $entries + @('home-link.html','home-link.css') + $deployTools
if ($LASTEXITCODE -or ($actual.Count -ne $wanted.Count) -or (Compare-Object $wanted $actual -CaseSensitive)) {
    throw 'Archive membership differs from intended file set'
}
Write-Output "Verified $($actual.Count) public entries in $archive"
$checks = @($archive,(Join-Path $site 'release.json')) + @($deployTools | ForEach-Object {Join-Path $PSScriptRoot $_})
foreach($file in $checks) {
    Write-Output ((Get-FileHash -LiteralPath $file -Algorithm SHA256).Hash.ToLowerInvariant() + '  ' + [IO.Path]::GetFileName($file))
}

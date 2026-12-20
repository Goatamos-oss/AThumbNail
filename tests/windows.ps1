# PowerShell 7, .NET Framework, ordinary user. Exercise the real
# Shell link and registration code in private directories and registry keys.
[CmdletBinding()]
param()
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$compiler = Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319\csc.exe'
$base = [IO.Path]::GetFullPath([IO.Path]::GetTempPath()).TrimEnd('\')
$name = 'ATH-Integration-' + [Guid]::NewGuid().ToString('N')
$folder = Join-Path $base $name
$key = 'Software\' + $name
if ((Test-Path -LiteralPath $folder) -or (Test-Path -LiteralPath "HKCU:\$key")) { throw 'Temporary test area not empty' }
$null = New-Item -ItemType Directory -Path $folder
try {
    $checks = Join-Path $folder 'WindowsChecks.exe'
    $inputs = @('windows/DesktopIntegration.cs','windows/ProjectInbox.cs','windows/ProjectLibrary.cs','windows/ReleaseFile.cs','windows/RuntimeHelp.cs','tests/WindowsChecks.cs') | ForEach-Object { Join-Path $root $_ }
    $icons = Get-ChildItem -LiteralPath (Join-Path $root 'windows/icons') -Filter '*.ico' -File | ForEach-Object { "/resource:$($_.FullName),AThumbNail.Icon.$($_.Name)" }
    & $compiler '/nologo' '/target:exe' '/platform:x64' '/codepage:65001' "/out:$checks" @icons @inputs
    if ($LASTEXITCODE) { throw 'Could not compile Windows integration checks' }
    $next = Join-Path $folder 'Next.cs'
    @'
[assembly: System.Reflection.AssemblyVersion("1.2.3.1")]
[assembly: System.Reflection.AssemblyProduct("AThumbNail")]
[assembly: System.Reflection.AssemblyCompany("AThumbNail")]
class Next { static void Main() {} }
'@ | Set-Content -LiteralPath $next -Encoding Ascii
    & $compiler '/nologo' '/target:exe' '/platform:x64' "/out:$folder\Next.exe" $next
    if ($LASTEXITCODE) { throw 'Could not compile update fixture' }
    $previous = Join-Path $folder 'Previous.cs'
    @'
[assembly: System.Reflection.AssemblyVersion("1.2.2.0")]
[assembly: System.Reflection.AssemblyProduct("AThumbNail")]
[assembly: System.Reflection.AssemblyCompany("AThumbNail")]
class Previous { static void Main() { System.Console.WriteLine("ready"); System.Console.ReadLine(); } }
'@ | Set-Content -LiteralPath $previous -Encoding Ascii
    & $compiler '/nologo' '/target:exe' '/platform:x64' "/out:$folder\Previous.exe" $previous
    if ($LASTEXITCODE) { throw 'Could not compile previous release fixture' }
    & $checks $folder $key
    if ($LASTEXITCODE) { throw 'Windows checks failed' }
} finally {
    if ($key -match '^Software\\ATH-Integration-[a-f0-9]{32}$') {
        [Microsoft.Win32.Registry]::CurrentUser.DeleteSubKeyTree($key,$false)
    }
    $target = Get-Item -LiteralPath $folder
    if ($target.Parent.FullName -ne $base -or $target.Name -ne $name -or
        $target.Attributes.HasFlag([IO.FileAttributes]::ReparsePoint)) { throw 'Unexpected test directory' }
    Remove-Item -LiteralPath $target.FullName -Recurse -Force
}

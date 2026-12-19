#requires -Version 5.1
[CmdletBinding(DefaultParameterSetName = 'Status')]
param(
    [Parameter(ParameterSetName = 'Status')][switch]$Status,
    [Parameter(ParameterSetName = 'Publish',Mandatory=$true)]
    [ValidatePattern('^\d{1,3}\.\d{1,3}\.\d{1,3}$')][string]$Version,
    [Parameter(ParameterSetName = 'Publish',Mandatory=$true)][string]$Archive,
    [Parameter(ParameterSetName = 'Publish')][ValidateRange(0,999)][int]$Revision=0,
    [Parameter(ParameterSetName = 'Publish')][switch]$Direct,
    [Parameter(ParameterSetName = 'Rollback',Mandatory=$true)]
    [ValidatePattern('^(initial|[a-f0-9]{64})$')][string]$Rollback
)

$ErrorActionPreference = 'Stop'
$store = Join-Path $HOME '.ssh/AThumbNail'
$key = Join-Path $store 'publish_ed25519'
$known = Join-Path $store 'known_hosts'
foreach ($entry in @($key,$known)) {
    if (!(Test-Path -LiteralPath $entry -PathType Leaf)) {
        throw 'Run the one-time owner setup and verify the host key before publishing.'
    }
}
$command = 'status'
if ($PSCmdlet.ParameterSetName -eq 'Publish') {
    $tag = if ($Revision) { "-r$Revision" } else { '' }
    $file = Get-Item -LiteralPath $Archive
    if ($file.Name -cne "AThumbNail-$Version-amosgame$tag.tar.gz" -or $file.Length -gt 128MB -or !$file.Length) {
        throw 'Expected the exact checked AThumbNail amosgame release archive from GitHub.'
    }
    $digest = (Get-FileHash -LiteralPath $file.FullName -Algorithm SHA256).Hash.ToLowerInvariant()
    $command = "publish $Version$tag $digest"
    if ($Direct) { $command += ' --direct' }
} elseif ($PSCmdlet.ParameterSetName -eq 'Rollback') {
    $command = 'rollback ' + $Rollback.ToLowerInvariant()
}

$options = @('-4','-T','-F','none','-i',$key,
    '-o','BatchMode=yes','-o','IdentitiesOnly=yes','-o','IdentityAgent=none',
    '-o','PreferredAuthentications=publickey','-o','ClearAllForwardings=yes',
    '-o','HostKeyAlgorithms=ssh-ed25519','-o','StrictHostKeyChecking=yes',
    '-o','UpdateHostKeys=no','-o','GlobalKnownHostsFile=none',
    '-o',('UserKnownHostsFile="' + $known.Replace('\','/') + '"'),
    '-o','ConnectTimeout=15','-o','ServerAliveInterval=15','-o','ServerAliveCountMax=3',
    'athpublish@amosgame.com',$command)
if ($Direct) {
    if ($PSVersionTable.PSVersion.Major -lt 7) { throw 'Direct upload requires pwsh 7 or newer.' }
    # Redirect a binary stream, never pipe an archive through text encoding.
    $psi = [System.Diagnostics.ProcessStartInfo]::new()
    $psi.FileName = (Get-Command ssh.exe -CommandType Application | Select-Object -First 1).Source
    $psi.UseShellExecute = $false
    $psi.CreateNoWindow = $true
    $psi.RedirectStandardInput = $true
    $psi.RedirectStandardOutput = $true
    foreach ($option in $options) { $psi.ArgumentList.Add($option) }
    $proc = [System.Diagnostics.Process]::Start($psi)
    try {
        $read = $proc.StandardOutput.ReadToEndAsync()
        $source = [System.IO.File]::OpenRead($file.FullName)
        try {
            $source.CopyTo($proc.StandardInput.BaseStream, 262144)
        } finally {
            $source.Dispose()
            $proc.StandardInput.Close()
        }
        if (!$proc.WaitForExit(180000) -or $proc.ExitCode -ne 0) {
            throw 'Direct publication failed. Check -Status before retrying.'
        }
        $reply = $read.GetAwaiter().GetResult()
    } finally {
        if (!$proc.HasExited) { $proc.Kill() }
        $proc.Dispose()
    }
} else {
    $reply = & ssh.exe @options
    if ($LASTEXITCODE -ne 0) { throw 'SSH publication did not complete. Check -Status before retrying.' }
}
$result = ($reply -join "`n") | ConvertFrom-Json
if (!$result.version -or !$result.active -or
    ($PSCmdlet.ParameterSetName -ne 'Status' -and !$result.verified) -or
    ($PSCmdlet.ParameterSetName -eq 'Publish' -and ($result.version -cne $Version -or $result.active -cne $digest)) -or
    ($PSCmdlet.ParameterSetName -eq 'Rollback' -and $result.active -cne $Rollback.ToLowerInvariant())) {
    throw 'Unexpected publisher result. Check -Status before retrying.'
}
$result

$root = 'C:\Users\hp\Documents\Dockworkers-Nigeria'
$skipDirs = @('node_modules', 'redesign', '.git', '.claude')
$utf8NoBom = New-Object System.Text.UTF8Encoding($false)
$count = 0

$files = Get-ChildItem -LiteralPath $root -Recurse -File -Filter '*.html' -ErrorAction SilentlyContinue |
    Where-Object {
        $relative = $_.FullName.Substring($root.Length + 1)
        $parts = $relative -split '\\'
        $skip = $false
        foreach ($part in $parts[0..($parts.Count - 2)]) {
            if ($skipDirs -contains $part) { $skip = $true }
        }
        -not $skip
    }

foreach ($file in $files) {
    $html = [System.IO.File]::ReadAllText($file.FullName, [System.Text.Encoding]::UTF8)
    $updated = [regex]::Replace(
        $html,
        '(<script[^>]*jquery-1\.9\.1\.min\.js[^>]*?)\s+defer(?:="")?(?=[\s>])',
        '$1'
    )
    if ($updated -ne $html) {
        [System.IO.File]::WriteAllText($file.FullName, $updated, $utf8NoBom)
        $count += 1
    }
}

Write-Output "Fixed jQuery load order on $count page(s)."

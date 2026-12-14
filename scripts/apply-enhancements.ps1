$root = 'C:\Users\hp\Documents\Dockworkers-Nigeria'
$skipDirs = @('node_modules', 'redesign', '.git', '.claude')

$files = Get-ChildItem -LiteralPath $root -Recurse -File -Filter '*.html' -ErrorAction SilentlyContinue |
    Where-Object {
        $relative = $_.FullName.Substring($root.Length + 1)
        $parts = $relative -split '\\'
        $skip = $false
        foreach ($part in $parts[0..($parts.Count - 2)]) {
            if ($skipDirs -contains $part) { $skip = $true }
        }
        -not $skip -and
        $relative -ne 'index.html' -and
        $relative -ne 'index.original.html'
    }

$utf8NoBom = New-Object System.Text.UTF8Encoding($false)
$count = 0

foreach ($file in $files) {
    $relativeDir = Split-Path -Parent $file.FullName.Substring($root.Length + 1)
    if (-not $relativeDir) {
        $prefix = ''
    } else {
        $levels = ($relativeDir -split '\\').Count
        $prefix = ('../' * $levels)
    }

    $html = [System.IO.File]::ReadAllText($file.FullName, [System.Text.Encoding]::UTF8)

    $link = $prefix + 'css/enhance.css'
    $script = $prefix + 'js/enhance.js'

    if ($html -notmatch [regex]::Escape($link)) {
        $inject = "  <link rel=`"stylesheet`" href=`"$link`">`n</head>"
        $html = [regex]::Replace($html, '(?i)</head>', $inject)
    }

    if ($html -notmatch [regex]::Escape($script)) {
        $inject = "  <script src=`"$script`" defer></script>`n</body>"
        $html = [regex]::Replace($html, '(?i)</body>', $inject)
    }

    [System.IO.File]::WriteAllText($file.FullName, $html, $utf8NoBom)
    $count += 1
}

Write-Output "Enhanced $count page(s)."

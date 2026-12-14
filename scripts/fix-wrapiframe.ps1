$root = 'C:\Users\hp\Documents\Dockworkers-Nigeria'
$utf8NoBom = New-Object System.Text.UTF8Encoding($false)
$count = 0

$files = Get-ChildItem -LiteralPath $root -File -Filter '*.html' -ErrorAction SilentlyContinue

foreach ($file in $files) {
    $html = [System.IO.File]::ReadAllText($file.FullName, [System.Text.Encoding]::UTF8)
    if ($html -match 'onLoad="wrapIframe"') {
        $html = $html -replace 'onLoad="wrapIframe"', ''
        [System.IO.File]::WriteAllText($file.FullName, $html, $utf8NoBom)
        $count += 1
    }
}

Write-Output "Removed broken wrapIframe handler from $count page(s)."

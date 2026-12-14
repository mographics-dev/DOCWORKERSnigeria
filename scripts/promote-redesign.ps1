$root = 'C:\Users\hp\Documents\Dockworkers-Nigeria'
$src  = Join-Path $root 'redesign\index.html'
$dst  = Join-Path $root 'index.html'
$backup = Join-Path $root 'index.original.html'

if (-not (Test-Path -LiteralPath $backup)) {
    Copy-Item -LiteralPath $dst -Destination $backup -Force
}

$html = [System.IO.File]::ReadAllText($src, [System.Text.Encoding]::UTF8)

# Rebase links that were written for the redesign/ folder so they work from the site root.
$html = $html -replace 'href="\.\./', 'href="'
$html = $html -replace 'src="\.\./', 'src="'
$html = $html -replace 'poster="assets/', 'poster="redesign/assets/'
$html = $html -replace 'href="assets/', 'href="redesign/assets/'
$html = $html -replace 'src="assets/', 'src="redesign/assets/'
$html = $html -replace 'href="output\.css"', 'href="redesign/output.css"'
$html = $html -replace 'src="js/', 'src="redesign/js/'

# Mark the homepage so the shared enhancement script can enable homepage-only effects.
$html = $html -replace '<body class="', '<body class="enhance-home '

# Attach the shared polish layer.
$headInject = "  <link rel=`"stylesheet`" href=`"css/enhance.css`">`n</head>"
$bodyInject = "  <script src=`"js/enhance.js`" defer></script>`n</body>"
$html = [regex]::Replace($html, '(?i)</head>', $headInject)
$html = [regex]::Replace($html, '(?i)</body>', $bodyInject)

$utf8NoBom = New-Object System.Text.UTF8Encoding($false)
[System.IO.File]::WriteAllText($dst, $html, $utf8NoBom)

Write-Output "Promoted redesign to $dst"

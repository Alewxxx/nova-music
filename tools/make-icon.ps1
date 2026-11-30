# Génère assets\nova.ico (16 à 256 px) : carré sombre arrondi, pastille vert citron, note de musique.
# Usage : powershell -ExecutionPolicy Bypass -File tools\make-icon.ps1
Add-Type -AssemblyName System.Drawing

$root = Split-Path -Parent $PSScriptRoot
$outDir = Join-Path $root 'assets'
New-Item -ItemType Directory -Force $outDir | Out-Null

function New-RoundedRect([float]$x, [float]$y, [float]$w, [float]$h, [float]$r) {
    $p = New-Object System.Drawing.Drawing2D.GraphicsPath
    $d = 2 * $r
    $p.AddArc($x, $y, $d, $d, 180, 90)
    $p.AddArc($x + $w - $d, $y, $d, $d, 270, 90)
    $p.AddArc($x + $w - $d, $y + $h - $d, $d, $d, 0, 90)
    $p.AddArc($x, $y + $h - $d, $d, $d, 90, 90)
    $p.CloseFigure()
    return $p
}

function New-IconPng([int]$s) {
    $bmp = New-Object System.Drawing.Bitmap($s, $s, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
    $g = [System.Drawing.Graphics]::FromImage($bmp)
    $g.SmoothingMode = 'AntiAlias'
    $g.PixelOffsetMode = 'HighQuality'
    $g.Clear([System.Drawing.Color]::Transparent)

    # Fond : carré arrondi sombre en dégradé
    $m = [Math]::Max(0.5, $s * 0.02)
    $bg = New-RoundedRect $m $m ($s - 2 * $m) ($s - 2 * $m) ($s * 0.23)
    $rect = New-Object System.Drawing.RectangleF(0, 0, $s, $s)
    $grad = New-Object System.Drawing.Drawing2D.LinearGradientBrush($rect, [System.Drawing.Color]::FromArgb(255, 34, 34, 44), [System.Drawing.Color]::FromArgb(255, 11, 11, 14), 90)
    $g.FillPath($grad, $bg)
    if ($s -ge 32) {
        $pen = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(40, 255, 255, 255), [Math]::Max(1, $s / 128))
        $g.DrawPath($pen, $bg)
    }

    # Halo vert citron (grandes tailles)
    $cx = $s * 0.5; $cy = $s * 0.5; $r = $s * 0.30
    if ($s -ge 48) {
        for ($i = 6; $i -ge 1; $i--) {
            $rr = $r + $s * 0.018 * $i
            $glow = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(10, 215, 255, 60))
            $g.FillEllipse($glow, $cx - $rr, $cy - $rr, 2 * $rr, 2 * $rr)
        }
    }

    # Pastille vert citron
    $lime = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 215, 255, 60))
    $g.FillEllipse($lime, $cx - $r, $cy - $r, 2 * $r, 2 * $r)

    # Note de musique sombre
    $ink = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 11, 11, 14))
    $g.FillEllipse($ink, $s * 0.385, $s * 0.545, $s * 0.135, $s * 0.105)          # tête
    $g.FillRectangle($ink, $s * 0.49, $s * 0.345, $s * 0.034, $s * 0.255)          # hampe
    $flag = New-Object System.Drawing.Drawing2D.GraphicsPath
    $flag.AddPolygon(@(
        (New-Object System.Drawing.PointF(($s * 0.49), ($s * 0.345))),
        (New-Object System.Drawing.PointF(($s * 0.61), ($s * 0.395))),
        (New-Object System.Drawing.PointF(($s * 0.61), ($s * 0.445))),
        (New-Object System.Drawing.PointF(($s * 0.524), ($s * 0.41)))
    ))
    $g.FillPath($ink, $flag)

    $g.Dispose()
    $ms = New-Object System.IO.MemoryStream
    $bmp.Save($ms, [System.Drawing.Imaging.ImageFormat]::Png)
    $bmp.Dispose()
    if ($s -eq 256) { [System.IO.File]::WriteAllBytes((Join-Path $outDir 'nova-256.png'), $ms.ToArray()) }
    return , $ms.ToArray()
}

# Fichier .ico avec des images PNG (format accepté par Windows Vista et plus)
$sizes = 16, 20, 24, 32, 40, 48, 64, 128, 256
$images = foreach ($s in $sizes) { , (New-IconPng $s) }
$out = New-Object System.IO.MemoryStream
$w = New-Object System.IO.BinaryWriter($out)
$w.Write([UInt16]0); $w.Write([UInt16]1); $w.Write([UInt16]$sizes.Count)
$offset = 6 + 16 * $sizes.Count
for ($i = 0; $i -lt $sizes.Count; $i++) {
    $s = $sizes[$i]; $len = $images[$i].Length
    $dim = if ($s -ge 256) { 0 } else { $s }
    $w.Write([byte]$dim); $w.Write([byte]$dim); $w.Write([byte]0); $w.Write([byte]0)
    $w.Write([UInt16]1); $w.Write([UInt16]32); $w.Write([UInt32]$len); $w.Write([UInt32]$offset)
    $offset += $len
}
foreach ($img in $images) { $w.Write($img) }
$w.Flush()
[System.IO.File]::WriteAllBytes((Join-Path $outDir 'nova.ico'), $out.ToArray())
"OK : $(Join-Path $outDir 'nova.ico')"

# Transforme une image (fond blanc) en icône perso : assets\custom.ico (ignoré par git, prioritaire sur nova.ico).
# Usage : powershell -ExecutionPolicy Bypass -File tools\make-custom-icon.ps1 -Image C:\chemin\image.jpg
param([Parameter(Mandatory)] [string] $Image)
Add-Type -AssemblyName System.Drawing
Add-Type -ReferencedAssemblies System.Drawing -TypeDefinition @'
using System; using System.Collections.Generic; using System.Drawing; using System.Drawing.Imaging;
using System.Runtime.InteropServices;
public static class Cutout {
    // Rend transparent le fond clair relié aux bords (remplissage depuis les bords), adoucit le contour.
    public static Bitmap RemoveBackground(Bitmap src, int tolerance) {
        var bmp = new Bitmap(src.Width, src.Height, PixelFormat.Format32bppArgb);
        using (var g = Graphics.FromImage(bmp)) g.DrawImage(src, 0, 0, src.Width, src.Height);
        int w = bmp.Width, h = bmp.Height;
        var data = bmp.LockBits(new Rectangle(0, 0, w, h), ImageLockMode.ReadWrite, PixelFormat.Format32bppArgb);
        var px = new int[w * h];
        Marshal.Copy(data.Scan0, px, 0, px.Length);
        var bg = new bool[w * h];
        var q = new Queue<int>();
        Func<int, int> minc = c => Math.Min((c >> 16) & 255, Math.Min((c >> 8) & 255, c & 255));
        Action<int> push = i => { if (!bg[i] && minc(px[i]) >= tolerance) { bg[i] = true; q.Enqueue(i); } };
        for (int x = 0; x < w; x++) { push(x); push((h - 1) * w + x); }
        for (int y = 0; y < h; y++) { push(y * w); push(y * w + w - 1); }
        while (q.Count > 0) {
            int i = q.Dequeue(), x = i % w, y = i / w;
            if (x > 0) push(i - 1); if (x < w - 1) push(i + 1);
            if (y > 0) push(i - w); if (y < h - 1) push(i + w);
        }
        for (int i = 0; i < px.Length; i++) {
            if (bg[i]) { px[i] = 0; continue; }
            int x = i % w, y = i / w;
            bool edge = (x > 0 && bg[i - 1]) || (x < w - 1 && bg[i + 1]) || (y > 0 && bg[i - w]) || (y < h - 1 && bg[i + w]);
            int m = minc(px[i]);
            if (edge && m > 150) { // bord clair : semi-transparent pour éviter le liseré blanc
                int a = Math.Max(0, Math.Min(255, (255 - m) * 255 / (255 - 150)));
                px[i] = (a << 24) | (px[i] & 0xFFFFFF);
            }
        }
        Marshal.Copy(px, 0, data.Scan0, px.Length);
        bmp.UnlockBits(data);
        return bmp;
    }
    public static Rectangle Bounds(Bitmap bmp) {
        int minX = bmp.Width, minY = bmp.Height, maxX = 0, maxY = 0;
        for (int y = 0; y < bmp.Height; y++) for (int x = 0; x < bmp.Width; x++)
            if (bmp.GetPixel(x, y).A > 20) { if (x < minX) minX = x; if (y < minY) minY = y; if (x > maxX) maxX = x; if (y > maxY) maxY = y; }
        return Rectangle.FromLTRB(minX, minY, maxX + 1, maxY + 1);
    }
}
'@

$root = Split-Path -Parent $PSScriptRoot
$src = [System.Drawing.Bitmap]::FromFile((Resolve-Path $Image))
$cut = [Cutout]::RemoveBackground($src, 232)
$b = [Cutout]::Bounds($cut)

function New-RoundedRect([float]$x, [float]$y, [float]$w, [float]$h, [float]$r) {
    $p = New-Object System.Drawing.Drawing2D.GraphicsPath; $d = 2 * $r
    $p.AddArc($x, $y, $d, $d, 180, 90); $p.AddArc($x + $w - $d, $y, $d, $d, 270, 90)
    $p.AddArc($x + $w - $d, $y + $h - $d, $d, $d, 0, 90); $p.AddArc($x, $y + $h - $d, $d, $d, 90, 90)
    $p.CloseFigure(); return $p
}

function New-IconPng([int]$s) {
    $bmp = New-Object System.Drawing.Bitmap($s, $s, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
    $g = [System.Drawing.Graphics]::FromImage($bmp)
    $g.SmoothingMode = 'AntiAlias'; $g.InterpolationMode = 'HighQualityBicubic'; $g.PixelOffsetMode = 'HighQuality'
    $g.Clear([System.Drawing.Color]::Transparent)
    # Fond Nova : carré sombre arrondi + disque vert citron
    $bg = New-RoundedRect 0.5 0.5 ($s - 1) ($s - 1) ($s * 0.23)
    $rect = New-Object System.Drawing.RectangleF(0, 0, $s, $s)
    $grad = New-Object System.Drawing.Drawing2D.LinearGradientBrush($rect, [System.Drawing.Color]::FromArgb(255, 34, 34, 44), [System.Drawing.Color]::FromArgb(255, 11, 11, 14), 90)
    $g.FillPath($grad, $bg)
    $lime = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 215, 255, 60))
    $g.FillEllipse($lime, $s * 0.12, $s * 0.12, $s * 0.76, $s * 0.76)
    # Personnage : en entier à partir de 48 px, visage et épaules en dessous (lisible en petit)
    if ($s -ge 48) {
        $srcRect = New-Object System.Drawing.RectangleF($b.X, $b.Y, $b.Width, $b.Height)
        $scale = [Math]::Min(($s * 0.92) / $b.Width, ($s * 0.92) / $b.Height)
    } else {
        $side = $b.Width * 0.78
        $srcRect = New-Object System.Drawing.RectangleF(($b.X + ($b.Width - $side) * 0.42), $b.Y, $side, $side)
        $scale = ($s * 0.96) / $side
    }
    $dw = $srcRect.Width * $scale; $dh = $srcRect.Height * $scale
    $g.SetClip($bg)
    $g.DrawImage($cut, (New-Object System.Drawing.RectangleF((($s - $dw) / 2), (($s - $dh) / 2 + $s * 0.02), $dw, $dh)), $srcRect, [System.Drawing.GraphicsUnit]::Pixel)
    $g.Dispose()
    $ms = New-Object System.IO.MemoryStream
    $bmp.Save($ms, [System.Drawing.Imaging.ImageFormat]::Png)
    if ($s -eq 256) { $bmp.Save((Join-Path $root 'assets\custom-256.png')) }
    if ($s -eq 32) { $bmp.Save((Join-Path $root 'assets\custom-32.png')) }
    $bmp.Dispose()
    return , $ms.ToArray()
}

$sizes = 16, 20, 24, 32, 40, 48, 64, 128, 256
$images = foreach ($s in $sizes) { , (New-IconPng $s) }
$out = New-Object System.IO.MemoryStream
$w = New-Object System.IO.BinaryWriter($out)
$w.Write([UInt16]0); $w.Write([UInt16]1); $w.Write([UInt16]$sizes.Count)
$offset = 6 + 16 * $sizes.Count
for ($i = 0; $i -lt $sizes.Count; $i++) {
    $s = $sizes[$i]; $len = $images[$i].Length; $dim = if ($s -ge 256) { 0 } else { $s }
    $w.Write([byte]$dim); $w.Write([byte]$dim); $w.Write([byte]0); $w.Write([byte]0)
    $w.Write([UInt16]1); $w.Write([UInt16]32); $w.Write([UInt32]$len); $w.Write([UInt32]$offset)
    $offset += $len
}
foreach ($img in $images) { $w.Write($img) }
$w.Flush()
[System.IO.File]::WriteAllBytes((Join-Path $root 'assets\custom.ico'), $out.ToArray())
"OK : assets\custom.ico (personnage : $($b.Width) x $($b.Height) px)"

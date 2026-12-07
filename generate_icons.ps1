<#
  Generates every icon size used by WRONG BUTTON from a single source image.

  Usage:
    .\generate_icons.ps1                       # uses icons/icon-source.png
    .\generate_icons.ps1 -Source "C:\path\to\art.png"

  The source image is centre-cropped to a square, then exported as:
    icon-16 / 32 / 64 / 128 / 192 / 512 .png  (regular "any" icons)
    icon-maskable-192 / 512 .png             (padded for Android adaptive masks)
    apple-touch-icon.png                     (180x180, iOS home screen)
    favicon.png + favicon.ico                (browser tabs)
#>
param(
  [string]$Source = (Join-Path $PSScriptRoot 'icons\icon-source.png')
)

$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing

$destDir = Join-Path $PSScriptRoot 'icons'
if (-not (Test-Path $destDir)) {
  New-Item -ItemType Directory -Path $destDir -Force | Out-Null
}
if (-not (Test-Path $Source)) {
  throw "Source image not found: $Source"
}

function Set-HighQuality($graphics) {
  $graphics.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
  $graphics.SmoothingMode     = [System.Drawing.Drawing2D.SmoothingMode]::HighQuality
  $graphics.PixelOffsetMode   = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
  $graphics.CompositingQuality = [System.Drawing.Drawing2D.CompositingQuality]::HighQuality
}

function New-SquareBitmap([System.Drawing.Image]$image) {
  $side = [Math]::Min($image.Width, $image.Height)
  $x = [int][Math]::Floor(($image.Width - $side) / 2)
  $y = [int][Math]::Floor(($image.Height - $side) / 2)

  $square = New-Object System.Drawing.Bitmap($side, $side)
  $g = [System.Drawing.Graphics]::FromImage($square)
  try {
    Set-HighQuality $g
    $srcRect = New-Object System.Drawing.Rectangle($x, $y, $side, $side)
    $dstRect = New-Object System.Drawing.Rectangle(0, 0, $side, $side)
    $g.DrawImage($image, $dstRect, $srcRect, [System.Drawing.GraphicsUnit]::Pixel)
  } finally {
    $g.Dispose()
  }
  return $square
}

function Save-Resized([System.Drawing.Image]$source, [int]$size, [string]$path) {
  $out = New-Object System.Drawing.Bitmap($size, $size)
  $g = [System.Drawing.Graphics]::FromImage($out)
  try {
    Set-HighQuality $g
    $g.DrawImage($source, 0, 0, $size, $size)
  } finally {
    $g.Dispose()
  }
  $out.Save($path, [System.Drawing.Imaging.ImageFormat]::Png)
  $out.Dispose()
  Write-Output ("Saved {0} ({1}x{1})" -f (Split-Path $path -Leaf), $size)
}

function Get-EdgeColor([System.Drawing.Bitmap]$bitmap) {
  # Use the average of the four corners as the maskable-icon background so the
  # padding blends with the artwork instead of showing hard black bars.
  $maxX = $bitmap.Width - 1
  $maxY = $bitmap.Height - 1
  $points = @(
    @(0, 0),
    @($maxX, 0),
    @(0, $maxY),
    @($maxX, $maxY)
  )
  $r = 0; $g = 0; $b = 0
  foreach ($p in $points) {
    $c = $bitmap.GetPixel($p[0], $p[1])
    $r += $c.R; $g += $c.G; $b += $c.B
  }
  $n = $points.Count
  return [System.Drawing.Color]::FromArgb(
    [int]($r / $n), [int]($g / $n), [int]($b / $n)
  )
}

function Save-Maskable([System.Drawing.Image]$source, [System.Drawing.Color]$background, [int]$size, [string]$path) {
  $out = New-Object System.Drawing.Bitmap($size, $size)
  $g = [System.Drawing.Graphics]::FromImage($out)
  try {
    Set-HighQuality $g
    $g.Clear($background)
    # Keep the artwork inside the central 80% safe zone for circular/squircle masks.
    $inset = [int][Math]::Round($size * 0.10)
    $contentSize = $size - (2 * $inset)
    $g.DrawImage($source, $inset, $inset, $contentSize, $contentSize)
  } finally {
    $g.Dispose()
  }
  $out.Save($path, [System.Drawing.Imaging.ImageFormat]::Png)
  $out.Dispose()
  Write-Output ("Saved {0} ({1}x{1}, maskable)" -f (Split-Path $path -Leaf), $size)
}

$original = [System.Drawing.Image]::FromFile($Source)
try {
  Write-Output "Source: $Source ($($original.Width)x$($original.Height))"
  $square = New-SquareBitmap $original
  try {
    foreach ($size in @(16, 32, 64, 128, 192, 512)) {
      Save-Resized $square $size (Join-Path $destDir "icon-$size.png")
    }
    Save-Resized $square 180 (Join-Path $destDir 'apple-touch-icon.png')
    Save-Resized $square 32  (Join-Path $destDir 'favicon.png')

    # Favicon .ico (32x32) for browsers that still request the legacy file.
    $icoBmp = New-Object System.Drawing.Bitmap(32, 32)
    $icoG = [System.Drawing.Graphics]::FromImage($icoBmp)
    try {
      Set-HighQuality $icoG
      $icoG.DrawImage($square, 0, 0, 32, 32)
    } finally {
      $icoG.Dispose()
    }
    $ico = [System.Drawing.Icon]::FromHandle($icoBmp.GetHicon())
    $icoStream = [System.IO.File]::Create((Join-Path $destDir 'favicon.ico'))
    try {
      $ico.Save($icoStream)
    } finally {
      $icoStream.Dispose(); $ico.Dispose(); $icoBmp.Dispose()
    }
    Write-Output 'Saved favicon.ico (32x32)'

    # Keep the original artwork available in case it is needed later.
    if (-not (Test-Path (Join-Path $destDir 'icon-source.png'))) {
      Copy-Item $Source (Join-Path $destDir 'icon-source.png') -Force
    }

    $bg = Get-EdgeColor $original
    Write-Output ("Maskable background: #{0:X2}{1:X2}{2:X2}" -f $bg.R, $bg.G, $bg.B)
    Save-Maskable $square $bg 192 (Join-Path $destDir 'icon-maskable-192.png')
    Save-Maskable $square $bg 512 (Join-Path $destDir 'icon-maskable-512.png')
  } finally {
    $square.Dispose()
  }
} finally {
  $original.Dispose()
}

Write-Output 'All icons generated successfully.'

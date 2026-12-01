# 교적부 미리 보기용 작은 웹 서버 (윈도우 기본 PowerShell만 사용, 설치 필요 없음)
# 이 창을 닫으면 서버가 멈춥니다.
$ErrorActionPreference = 'Stop'
$root = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$port = 8000
$prefix = "http://localhost:$port/"
$listener = New-Object System.Net.HttpListener
$listener.Prefixes.Add($prefix)
try { $listener.Start() } catch {
  Write-Host "포트 $port 를 열 수 없습니다. 이미 미리 보기 창이 열려 있는지 확인해 주세요." -ForegroundColor Red
  Read-Host '엔터를 누르면 닫힙니다'; exit 1
}
Write-Host ''
Write-Host "  교적부 미리 보기:  $prefix" -ForegroundColor Green
Write-Host '  이 창을 닫으면 미리 보기가 멈춥니다.'
Write-Host ''
try { Start-Process $prefix } catch { Write-Host "  브라우저에서 $prefix 를 직접 열어 주세요." }
$types = @{ '.html'='text/html; charset=utf-8'; '.js'='text/javascript; charset=utf-8'; '.mjs'='text/javascript; charset=utf-8';
  '.css'='text/css; charset=utf-8'; '.json'='application/json'; '.webmanifest'='application/manifest+json';
  '.png'='image/png'; '.jpg'='image/jpeg'; '.jpeg'='image/jpeg'; '.svg'='image/svg+xml'; '.ico'='image/x-icon'; '.md'='text/plain; charset=utf-8' }
while ($listener.IsListening) {
  $ctx = $listener.GetContext()
  try {
    $rel = [Uri]::UnescapeDataString($ctx.Request.Url.AbsolutePath.TrimStart('/'))
    if ($rel -eq '') { $rel = 'index.html' }
    $file = [IO.Path]::GetFullPath((Join-Path $root $rel))
    if (-not $file.StartsWith($root)) { $ctx.Response.StatusCode = 403 }
    else {
      if (Test-Path $file -PathType Container) { $file = Join-Path $file 'index.html' }
      if (Test-Path $file -PathType Leaf) {
        $ext = [IO.Path]::GetExtension($file).ToLower()
        $ctx.Response.ContentType = $(if ($types.ContainsKey($ext)) { $types[$ext] } else { 'application/octet-stream' })
        $ctx.Response.Headers.Add('Cache-Control', 'no-store')
        $bytes = [IO.File]::ReadAllBytes($file)
        $ctx.Response.ContentLength64 = $bytes.Length
        $ctx.Response.OutputStream.Write($bytes, 0, $bytes.Length)
      } else { $ctx.Response.StatusCode = 404 }
    }
  } catch { $ctx.Response.StatusCode = 500 }
  finally { $ctx.Response.Close() }
}

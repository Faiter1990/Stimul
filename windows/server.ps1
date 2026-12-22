param(
  [string]$RootDir = ""
)

$ErrorActionPreference = "Stop"
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8

if (-not $RootDir) {
  $candidateApp = Join-Path $PSScriptRoot "app"
  $candidateDist = Join-Path $PSScriptRoot "dist"
  if (Test-Path (Join-Path $candidateApp "index.html")) {
    $RootDir = $candidateApp
  } elseif (Test-Path (Join-Path $candidateDist "index.html")) {
    $RootDir = $candidateDist
  } else {
    $RootDir = $PSScriptRoot
  }
}

$RootFull = [System.IO.Path]::GetFullPath($RootDir)
if (-not (Test-Path (Join-Path $RootFull "index.html"))) {
  Write-Host "Ошибка: не найден файл index.html в папке $RootFull" -ForegroundColor Red
  Write-Host "Убедитесь, что вы полностью распаковали архив перед запуском."
  Read-Host "Нажмите Enter для выхода"
  exit 1
}

$mimeTypes = @{
  ".html"        = "text/html; charset=utf-8"
  ".htm"         = "text/html; charset=utf-8"
  ".js"          = "application/javascript; charset=utf-8"
  ".mjs"         = "application/javascript; charset=utf-8"
  ".css"         = "text/css; charset=utf-8"
  ".json"        = "application/json; charset=utf-8"
  ".webmanifest" = "application/manifest+json; charset=utf-8"
  ".svg"         = "image/svg+xml"
  ".png"         = "image/png"
  ".jpg"         = "image/jpeg"
  ".jpeg"        = "image/jpeg"
  ".webp"        = "image/webp"
  ".ico"         = "image/x-icon"
  ".woff"        = "font/woff"
  ".woff2"       = "font/woff2"
  ".ttf"         = "font/ttf"
  ".txt"         = "text/plain; charset=utf-8"
}

$listener = $null
$port = 0
for ($p = 43120; $p -le 43140; $p++) {
  try {
    $test = New-Object System.Net.HttpListener
    $test.Prefixes.Add("http://127.0.0.1:$p/")
    $test.Start()
    $listener = $test
    $port = $p
    break
  } catch {
    if ($test) { try { $test.Close() } catch {} }
  }
}

if (-not $listener) {
  Write-Host "Не удалось открыть локальный порт (43120-43140)." -ForegroundColor Red
  Read-Host "Нажмите Enter для выхода"
  exit 1
}

$url = "http://127.0.0.1:$port/"

function Open-AppWindow([string]$targetUrl) {
  $edgePaths = @(
    "$env:ProgramFiles(x86)\Microsoft\Edge\Application\msedge.exe",
    "$env:ProgramFiles\Microsoft\Edge\Application\msedge.exe"
  )
  foreach ($ep in $edgePaths) {
    if (Test-Path $ep) {
      Start-Process -FilePath $ep -ArgumentList "--app=$targetUrl", "--window-size=1360,860"
      return
    }
  }
  $chromePaths = @(
    "$env:ProgramFiles\Google\Chrome\Application\chrome.exe",
    "$env:ProgramFiles(x86)\Google\Chrome\Application\chrome.exe",
    "$env:LocalAppData\Google\Chrome\Application\chrome.exe"
  )
  foreach ($cp in $chromePaths) {
    if (Test-Path $cp) {
      Start-Process -FilePath $cp -ArgumentList "--app=$targetUrl", "--window-size=1360,860"
      return
    }
  }
  Start-Process $targetUrl
}

Write-Host ""
Write-Host "  Стимул — локальный запуск на Windows" -ForegroundColor Cyan
Write-Host "  Адрес: $url" -ForegroundColor Green
Write-Host "  Папка: $RootFull"
Write-Host ""
Write-Host "  Все документы и баллы хранятся только на этом компьютере."
Write-Host "  Не закрывайте это окно во время работы с программой."
Write-Host "  Чтобы завершить работу, закройте окно или нажмите Ctrl+C."
Write-Host ""

Open-AppWindow $url

try {
  while ($listener.IsListening) {
    $ctx = $listener.GetContext()
    $req = $ctx.Request
    $res = $ctx.Response

    try {
      $rawPath = [System.Uri]::UnescapeDataString($req.Url.AbsolutePath)

      if ($rawPath -eq "/api/health") {
        $payload = [System.Text.Encoding]::UTF8.GetBytes('{"ok":true,"localMode":true,"recognitionAvailable":false}')
        $res.ContentType = "application/json; charset=utf-8"
        $res.ContentLength64 = $payload.Length
        $res.OutputStream.Write($payload, 0, $payload.Length)
        $res.Close()
        continue
      }

      $rel = $rawPath.TrimStart("/")
      if ([string]::IsNullOrWhiteSpace($rel)) {
        $rel = "index.html"
      }
      $rel = $rel -replace "/", [System.IO.Path]::DirectorySeparatorChar
      $candidate = [System.IO.Path]::GetFullPath((Join-Path $RootFull $rel))

      if (-not $candidate.StartsWith($RootFull, [System.StringComparison]::OrdinalIgnoreCase)) {
        $res.StatusCode = 403
        $res.Close()
        continue
      }

      if (-not (Test-Path $candidate -PathType Leaf)) {
        # SPA fallback only for extensionless navigation routes
        if ([string]::IsNullOrEmpty([System.IO.Path]::GetExtension($candidate))) {
          $candidate = Join-Path $RootFull "index.html"
        } else {
          $res.StatusCode = 404
          $res.Close()
          continue
        }
      }

      $ext = [System.IO.Path]::GetExtension($candidate).ToLowerInvariant()
      $ctype = if ($mimeTypes.ContainsKey($ext)) { $mimeTypes[$ext] } else { "application/octet-stream" }
      $bytes = [System.IO.File]::ReadAllBytes($candidate)

      $res.StatusCode = 200
      $res.ContentType = $ctype
      $res.ContentLength64 = $bytes.Length
      if ($ext -eq ".html" -or $ext -eq ".js" -and $rawPath -like "*sw.js") {
        $res.AddHeader("Cache-Control", "no-cache")
      }
      $res.OutputStream.Write($bytes, 0, $bytes.Length)
      $res.Close()
    } catch {
      try {
        $res.StatusCode = 500
        $res.Close()
      } catch {}
    }
  }
} finally {
  if ($listener) {
    try { $listener.Stop(); $listener.Close() } catch {}
  }
}

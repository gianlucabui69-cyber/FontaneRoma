param(
    [int]$Port = 8765,
    [string]$Root = ""
)

$ErrorActionPreference = "Stop"

if ([string]::IsNullOrWhiteSpace($Root)) {
    $Root = Split-Path -Parent $PSScriptRoot
}

if (-not (Test-Path -LiteralPath $Root -PathType Container)) {
    throw "Root directory not found: $Root"
}

$rootTrimmed = [System.IO.Path]::GetFullPath($Root).TrimEnd('\')
$rootFull = $rootTrimmed + '\'

$mimeTypes = @{
    ".html" = "text/html; charset=utf-8"
    ".js"   = "application/javascript; charset=utf-8"
    ".mjs"  = "application/javascript; charset=utf-8"
    ".css"  = "text/css; charset=utf-8"
    ".json" = "application/json; charset=utf-8"
    ".svg"  = "image/svg+xml; charset=utf-8"
    ".png"  = "image/png"
    ".jpg"  = "image/jpeg"
    ".jpeg" = "image/jpeg"
    ".ico"  = "image/x-icon"
}

function Send-TextResponse {
    param(
        [System.Net.HttpListenerResponse]$Response,
        [int]$StatusCode,
        [string]$Body,
        [string]$ContentType = "text/plain; charset=utf-8",
        [bool]$HeadOnly = $false
    )
    $bytes = [System.Text.Encoding]::UTF8.GetBytes($Body)
    $Response.StatusCode = $StatusCode
    $Response.ContentType = $ContentType
    $Response.ContentLength64 = $bytes.Length
    if (-not $HeadOnly -and $bytes.Length -gt 0) {
        $Response.OutputStream.Write($bytes, 0, $bytes.Length)
    }
}

function Send-Redirect {
    param(
        [System.Net.HttpListenerResponse]$Response,
        [string]$Location
    )
    $Response.StatusCode = 302
    $Response.RedirectLocation = $Location
    $Response.ContentLength64 = 0
}

$prefix = "http://127.0.0.1:$Port/"
$listener = New-Object System.Net.HttpListener
$listener.Prefixes.Add($prefix)

try {
    $listener.Start()
    Write-Host "FontaneDiRoma server in ascolto su $prefix (root: $rootTrimmed)"
    Write-Host "Apri http://127.0.0.1:$Port/web/ nel browser. Premi Ctrl+C per arrestare."

    while ($listener.IsListening) {
        $contextTask = $listener.GetContextAsync()
        while (-not $contextTask.AsyncWaitHandle.WaitOne(250)) {
            if (-not $listener.IsListening) { break }
        }
        if (-not $listener.IsListening) { break }

        $context = $null
        try {
            $context = $contextTask.GetAwaiter().GetResult()
        } catch {
            if (-not $listener.IsListening) { break }
            continue
        }

        $request = $context.Request
        $response = $context.Response
        try {
            $method = $request.HttpMethod.ToUpperInvariant()
            $headOnly = ($method -eq "HEAD")

            if ($method -ne "GET" -and $method -ne "HEAD") {
                Send-TextResponse -Response $response -StatusCode 405 -Body "405 Method Not Allowed" -HeadOnly $false
                continue
            }

            $rawPath = [Uri]::UnescapeDataString($request.Url.AbsolutePath)
            if ([string]::IsNullOrEmpty($rawPath) -or $rawPath -eq "/") {
                Send-Redirect -Response $response -Location "/web/"
                continue
            }

            $relative = $rawPath.TrimStart('/', '\').Replace('/', '\')
            if ([System.IO.Path]::IsPathRooted($relative)) {
                Send-TextResponse -Response $response -StatusCode 403 -Body "403 Forbidden" -HeadOnly $headOnly
                continue
            }

            $combined = Join-Path $rootTrimmed $relative
            $candidateFull = [System.IO.Path]::GetFullPath($combined)

            $isInsideRoot = $candidateFull.Equals($rootTrimmed, [System.StringComparison]::OrdinalIgnoreCase) -or
                            $candidateFull.StartsWith($rootFull, [System.StringComparison]::OrdinalIgnoreCase)

            if (-not $isInsideRoot) {
                Send-TextResponse -Response $response -StatusCode 403 -Body "403 Forbidden" -HeadOnly $headOnly
                continue
            }

            if (Test-Path -LiteralPath $candidateFull -PathType Container) {
                if (-not $rawPath.EndsWith("/")) {
                    Send-Redirect -Response $response -Location ($rawPath + "/")
                    continue
                }
                $candidateFull = Join-Path $candidateFull "index.html"
            }

            if (-not (Test-Path -LiteralPath $candidateFull -PathType Leaf)) {
                Send-TextResponse -Response $response -StatusCode 404 -Body "404 Not Found" -HeadOnly $headOnly
                continue
            }

            $ext = [System.IO.Path]::GetExtension($candidateFull).ToLowerInvariant()
            $contentType = if ($mimeTypes.ContainsKey($ext)) { $mimeTypes[$ext] } else { "application/octet-stream" }

            $bytes = [System.IO.File]::ReadAllBytes($candidateFull)
            $response.StatusCode = 200
            $response.ContentType = $contentType
            $response.Headers["Cache-Control"] = "no-cache"
            $response.ContentLength64 = $bytes.Length
            if (-not $headOnly -and $bytes.Length -gt 0) {
                $response.OutputStream.Write($bytes, 0, $bytes.Length)
            }
        } catch {
            try {
                Send-TextResponse -Response $response -StatusCode 500 -Body "500 Internal Server Error" -HeadOnly $false
            } catch {
                # Ignore secondary write errors on aborted connections
            }
        } finally {
            try { $response.OutputStream.Close() } catch {}
            try { $response.Close() } catch {}
        }
    }
} finally {
    if ($listener.IsListening) {
        $listener.Stop()
    }
    $listener.Close()
}

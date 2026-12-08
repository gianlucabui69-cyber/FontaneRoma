param(
    [int]$ServerPort = 0,
    [int]$CdpPort = 0,
    [string]$ChromePath = 'C:\Program Files\Google\Chrome\Application\chrome.exe',
    [string]$RepoRoot = ''
)

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

if ([string]::IsNullOrWhiteSpace($RepoRoot)) {
    $RepoRoot = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path
}

function Write-Pass {
    param([string]$Message)
    Write-Host "[PASS] $Message" -ForegroundColor Green
}

function Write-Info {
    param([string]$Message)
    Write-Host "[INFO] $Message" -ForegroundColor Cyan
}

function Assert-True {
    param(
        [bool]$Condition,
        [string]$Message
    )
    if (-not $Condition) {
        throw "Assertion failed: $Message"
    }
    Write-Pass $Message
}

function Test-TcpPortFree {
    param([int]$Port)
    $listener = $null
    try {
        $listener = New-Object System.Net.Sockets.TcpListener([System.Net.IPAddress]::Loopback, $Port)
        $listener.Start()
        return $true
    }
    catch {
        return $false
    }
    finally {
        if ($null -ne $listener) {
            try { $listener.Stop() } catch {}
        }
    }
}

function Get-AvailablePort {
    param([int]$PreferredPort)
    if ($PreferredPort -gt 0 -and (Test-TcpPortFree -Port $PreferredPort)) {
        return $PreferredPort
    }
    $listener = New-Object System.Net.Sockets.TcpListener([System.Net.IPAddress]::Loopback, 0)
    try {
        $listener.Start()
        return ([System.Net.IPEndPoint]$listener.LocalEndpoint).Port
    }
    finally {
        $listener.Stop()
    }
}

function Invoke-RawHttpRequest {
    param(
        [string]$HostName,
        [int]$Port,
        [string]$RequestTarget
    )
    $client = New-Object System.Net.Sockets.TcpClient
    try {
        $client.Connect($HostName, $Port)
        $stream = $client.GetStream()
        $stream.ReadTimeout = 5000
        $stream.WriteTimeout = 5000
        $rawReq = "GET $RequestTarget HTTP/1.1`r`nHost: ${HostName}:$Port`r`nConnection: close`r`n`r`n"
        $reqBytes = [System.Text.Encoding]::ASCII.GetBytes($rawReq)
        $stream.Write($reqBytes, 0, $reqBytes.Length)
        $stream.Flush()

        $reader = New-Object System.IO.StreamReader($stream, [System.Text.Encoding]::ASCII)
        $statusLine = $reader.ReadLine()
        if ([string]::IsNullOrWhiteSpace($statusLine)) {
            throw "Empty HTTP response for '$RequestTarget'"
        }
        $parts = $statusLine -split ' '
        if ($parts.Length -lt 2) {
            throw "Malformed HTTP status line '$statusLine' for '$RequestTarget'"
        }
        return [int]$parts[1]
    }
    finally {
        $client.Close()
    }
}

function Invoke-HttpNoRedirect {
    param([string]$Url)
    $req = [System.Net.HttpWebRequest]::Create($Url)
    $req.Method = 'GET'
    $req.AllowAutoRedirect = $false
    $req.Timeout = 5000
    try {
        $resp = [System.Net.HttpWebResponse]$req.GetResponse()
        try {
            return @{
                StatusCode = [int]$resp.StatusCode
                Location   = $resp.Headers['Location']
            }
        }
        finally {
            $resp.Close()
        }
    }
    catch [System.Net.WebException] {
        if ($null -ne $_.Exception.Response) {
            $errResp = [System.Net.HttpWebResponse]$_.Exception.Response
            try {
                return @{
                    StatusCode = [int]$errResp.StatusCode
                    Location   = $errResp.Headers['Location']
                }
            }
            finally {
                $errResp.Close()
            }
        }
        throw
    }
}

# ==============================================================================
# 1. Android Baseline Integrity Check (32 files, zero extra files outside web/)
# ==============================================================================
$baselineChecksums = @{
    'app\build.gradle.kts'                                                            = '6874F84346BE7A0C4E697978CD10863DC0A965DEDF500304501162BF98EDFA9D'
    'app\proguard-rules.pro'                                                          = 'BFEFFCB99E6D0B6FD119EF56763D93EFCDD1F602321020076141872653A54DD5'
    'app\src\main\AndroidManifest.xml'                                                = '1C7742681EB11B939F5C6A3234160E22C8692696F0C5C8D77662163F7B15973C'
    'app\src\main\assets\aqueducts.json'                                              = '097C348DEC44217860ABBC1FC7FCA02088984AEEE22E1096A49A3FC62C9FB171'
    'app\src\main\assets\fountains.json'                                              = 'CEF4B97C55E9A009BF0C416A1D41D69A8B217689999253672EFB0EFDD9F3E936'
    'app\src\main\java\it\roma\fontane\data\FountainRepository.kt'                    = 'B0C50A83BD775529B28985BEB08CF7BA40FC32926F555CEBF3D6B396D8E90748'
    'app\src\main\java\it\roma\fontane\MainActivity.kt'                               = '6C27EBCFCB25A675EE3B2665262F39AA040AC43635E0A6086DF19474834BF97C'
    'app\src\main\java\it\roma\fontane\model\Fountain.kt'                             = '7B9B1C84D8135D498FCE2AF11A8003B81D85C7D98F7090B53D1145CF32890A56'
    'app\src\main\java\it\roma\fontane\ui\components\AqueductBottomSheet.kt'          = '11BB5FAA2D12AA84DFC7F821879F62981D63E59C0DED08219F63FCC1F219D32E'
    'app\src\main\java\it\roma\fontane\ui\components\FountainCard.kt'                 = 'AB96810698DA9CCFDB363A56CD2EBFDB5DD88037F68E750A52C08505ED816B74'
    'app\src\main\java\it\roma\fontane\ui\components\FountainImage.kt'                = '2A8210F0795328EFDA0189DF863C144F520C8ED4D7D2DFD7C7A5430122EAC309'
    'app\src\main\java\it\roma\fontane\ui\navigation\AppNavigation.kt'                = '996D3532910FE9F465B2245E4EB08F71CFEE27E5B405927AA84C730554D65E83'
    'app\src\main\java\it\roma\fontane\ui\screens\ExploreScreen.kt'                   = '3FA0E8C0E8D3710C908E23964435F9D686339E4AF932F6295AD7801EEFDEE610'
    'app\src\main\java\it\roma\fontane\ui\screens\FavoritesScreen.kt'                 = '7C23A97F622874D167F0D6EDE7BAFBCAC18C2D519DB244A098721A461A436039'
    'app\src\main\java\it\roma\fontane\ui\screens\FountainDetailScreen.kt'            = '817136448C2C8B490E586EFA343E454297FBA5922DB64FB836892D39815D06ED'
    'app\src\main\java\it\roma\fontane\ui\screens\MapScreen.kt'                       = 'C0548F0C0A5BD96BAF84A16088A9A3F08DF8C68E93E1AD38900E238415B9A402'
    'app\src\main\java\it\roma\fontane\ui\theme\Color.kt'                             = '6C8E0E3915D66A17ABBC1C59BEBE75A759567A092D2A7431FC696880AE46A7FC'
    'app\src\main\java\it\roma\fontane\ui\theme\Theme.kt'                             = '692C6CA9792E17EB9B61D782D48FCE1A19A212766F8BDD9FB6BFCCA49CE8F4D8'
    'app\src\main\java\it\roma\fontane\ui\theme\Type.kt'                              = '1E1D7D5087495CD27B05F2CC3E4A526691CEAF49648524F2A8805E36109F19AB'
    'app\src\main\java\it\roma\fontane\ui\utils\MapsHelper.kt'                        = 'F26D463C7C3074FDA86E643CFC05FE39F4FAD291E8C8025012D72A15DE24A4AF'
    'app\src\main\java\it\roma\fontane\ui\viewmodel\FountainsViewModel.kt'            = '4E0D6C3D63A92CEF900C18D6EE79A21F253DBBBCB55D778FA86D50C1A0F89734'
    'app\src\main\res\drawable\ic_launcher_foreground.xml'                            = '4B7F71AC3B4503744E83503801572331C3B3690AE069A78ABA4DF536EBC0C2AE'
    'app\src\main\res\mipmap-anydpi-v26\ic_launcher.xml'                              = 'A389BE221E9943CD57AAEAEEA3B76B80C3E1188348F3B1D3C54336E98AC1A965'
    'app\src\main\res\mipmap-anydpi-v26\ic_launcher_round.xml'                        = 'A389BE221E9943CD57AAEAEEA3B76B80C3E1188348F3B1D3C54336E98AC1A965'
    'app\src\main\res\values\colors.xml'                                              = '4B64B2C9D8B3C3F50F6BFD455C9320122F31D82FBF8D084AF2709FCA52AF1AC2'
    'app\src\main\res\values\strings.xml'                                             = '3818C63117F2D284E5E904CFFB98107E820C1D064A4F1087B1B1E6C98A91AC64'
    'app\src\main\res\values\themes.xml'                                              = '26F6ECA434D3D5615F6CC12B03D86AB765B63BEC450D71780A3E2C96BACB24EF'
    'build.gradle.kts'                                                                = '0E5DDB6B36D817C42CCDF0132BCC0AA602C2948E451315FC77F0B9C4199DF9F2'
    'gradle.properties'                                                               = '678C35A27EEDA302D6A960484179D118D08FB1EDF05C1B40745BC7AED6E88F03'
    'gradle\libs.versions.toml'                                                       = '53AC857D03462A8A38389A5147BBB02A0380A042BD9B0750CE033A131D7B0028'
    'gradle\wrapper\gradle-wrapper.properties'                                        = '3D91F0932DA99885C41E9DC4E85C9F9A2D3BFEF4F0AD87473014DC0827A94884'
    'settings.gradle.kts'                                                             = '577853069C4799460CBE093F1761505A9F40C2C137D36340E18DC33C010FF1B3'
}

Write-Info "Step 1: Verifying 32 Android baseline SHA-256 checksums and workspace isolation..."
$rootPrefix = $RepoRoot.TrimEnd('\') + '\'
$allFiles = @(Get-ChildItem -LiteralPath $RepoRoot -Recurse -File -Force)
$nonWebFiles = @()

foreach ($file in $allFiles) {
    $relPath = $file.FullName.Substring($rootPrefix.Length)
    if ($relPath -like 'web\*') {
        continue
    }
    $nonWebFiles += $relPath
    if (-not $baselineChecksums.ContainsKey($relPath)) {
        throw "Unexpected file outside web/: '$relPath'"
    }
}

Assert-True ($nonWebFiles.Count -eq 32) "Exactly 32 baseline files exist outside web/ (found $($nonWebFiles.Count))"

foreach ($relPath in ($baselineChecksums.Keys | Sort-Object)) {
    $fullPath = Join-Path $RepoRoot $relPath
    if (-not (Test-Path -LiteralPath $fullPath -PathType Leaf)) {
        throw "Missing baseline Android file: '$relPath'"
    }
    $actualHash = (Get-FileHash -LiteralPath $fullPath -Algorithm SHA256).Hash.ToUpperInvariant()
    $expectedHash = $baselineChecksums[$relPath]
    if ($actualHash -ne $expectedHash) {
        throw "SHA-256 mismatch for '$relPath': expected $expectedHash, got $actualHash"
    }
}
Write-Pass "All 32 Android baseline files match SHA-256 checksums with zero extra files outside web/"

# ==============================================================================
# 2. Server Lifecycle, Redirects, Path Traversal & CDP Harness
# ==============================================================================
$ServerPort = Get-AvailablePort -PreferredPort $(if ($ServerPort -gt 0) { $ServerPort } else { 18765 })
$CdpPort = Get-AvailablePort -PreferredPort $(if ($CdpPort -gt 0) { $CdpPort } else { 19222 })
$BaseUrl = "http://127.0.0.1:$ServerPort/web/"

$serverScript = Join-Path $RepoRoot 'web\server.ps1'
if (-not (Test-Path -LiteralPath $serverScript -PathType Leaf)) {
    throw "Server script not found: $serverScript"
}
if (-not (Test-Path -LiteralPath $ChromePath -PathType Leaf)) {
    throw "Chrome executable not found: $ChromePath"
}

$userDataDir = Join-Path $env:TEMP ("fontane_cdp_" + [Guid]::NewGuid().ToString('N'))
$serverProc = $null
$chromeProc = $null
$ws = $null
$pendingReceiveTask = $null

$cdpId = 0
$loadEventCount = 0
$consoleErrors = New-Object System.Collections.Generic.List[string]
$pageExceptions = New-Object System.Collections.Generic.List[string]
$localHttpErrors = New-Object System.Collections.Generic.List[string]
$localLoadFailures = New-Object System.Collections.Generic.List[string]
$requestUrls = @{}

function Handle-CdpEvent {
    param($Msg)
    if ($null -eq $Msg.PSObject.Properties['method']) {
        return
    }
    $method = [string]$Msg.method
    $params = $Msg.params
    switch ($method) {
        'Page.loadEventFired' {
            $script:loadEventCount++
        }
        'Runtime.consoleAPICalled' {
            if ($params.type -eq 'error') {
                $parts = @()
                foreach ($arg in $params.args) {
                    if ($null -ne $arg.PSObject.Properties['value']) {
                        $parts += [string]$arg.value
                    }
                    elseif ($null -ne $arg.PSObject.Properties['description']) {
                        $parts += [string]$arg.description
                    }
                }
                $consoleErrors.Add(($parts -join ' '))
            }
        }
        'Runtime.exceptionThrown' {
            $desc = ''
            if ($null -ne $params.PSObject.Properties['exceptionDetails'] -and $null -ne $params.exceptionDetails) {
                $ed = $params.exceptionDetails
                if ($null -ne $ed.PSObject.Properties['exception'] -and $null -ne $ed.exception -and $null -ne $ed.exception.PSObject.Properties['description']) {
                    $desc = [string]$ed.exception.description
                }
                elseif ($null -ne $ed.PSObject.Properties['text']) {
                    $desc = [string]$ed.text
                }
            }
            $pageExceptions.Add($desc)
        }
        'Network.requestWillBeSent' {
            if ($null -ne $params.PSObject.Properties['requestId'] -and $null -ne $params.PSObject.Properties['request']) {
                $requestUrls[[string]$params.requestId] = [string]$params.request.url
            }
        }
        'Network.responseReceived' {
            $url = [string]$params.response.url
            $status = [int]$params.response.status
            if ($url.StartsWith("http://127.0.0.1:$ServerPort") -and $status -ge 400) {
                $localHttpErrors.Add("$status $url")
            }
        }
        'Network.loadingFailed' {
            $reqId = [string]$params.requestId
            $url = if ($requestUrls.ContainsKey($reqId)) { $requestUrls[$reqId] } else { '' }
            $canceled = $false
            if ($null -ne $params.PSObject.Properties['canceled'] -and $params.canceled) {
                $canceled = $true
            }
            if ($url.StartsWith("http://127.0.0.1:$ServerPort") -and -not $canceled) {
                $errText = if ($null -ne $params.PSObject.Properties['errorText']) { [string]$params.errorText } else { 'loadingFailed' }
                $localLoadFailures.Add("$errText $url")
            }
        }
    }
}

function Receive-NextCdpMessage {
    param([int]$TimeoutMs = 15000)

    $ms = New-Object System.IO.MemoryStream
    $buffer = New-Object byte[] 65536
    $sw = [System.Diagnostics.Stopwatch]::StartNew()

    try {
        while ($true) {
            $remaining = [int]($TimeoutMs - $sw.ElapsedMilliseconds)
            if ($remaining -le 0) {
                return $null
            }
            if ($null -eq $script:pendingReceiveTask) {
                $seg = New-Object System.ArraySegment[byte]($buffer, 0, $buffer.Length)
                $script:pendingReceiveTask = $ws.ReceiveAsync($seg, [System.Threading.CancellationToken]::None)
            }
            if (-not $script:pendingReceiveTask.Wait($remaining)) {
                return $null
            }
            $result = $script:pendingReceiveTask.Result
            $script:pendingReceiveTask = $null

            if ($result.MessageType -eq [System.Net.WebSockets.WebSocketMessageType]::Close) {
                throw "CDP WebSocket closed unexpectedly"
            }
            if ($result.Count -gt 0) {
                $ms.Write($buffer, 0, $result.Count)
            }
            if ($result.EndOfMessage) {
                $jsonText = [System.Text.Encoding]::UTF8.GetString($ms.ToArray())
                return ($jsonText | ConvertFrom-Json)
            }
        }
    }
    finally {
        $ms.Dispose()
    }
}

function Pump-CdpEvents {
    param([int]$DurationMs = 150)
    $sw = [System.Diagnostics.Stopwatch]::StartNew()
    while ($sw.ElapsedMilliseconds -lt $DurationMs) {
        $waitMs = [Math]::Max(10, [int]($DurationMs - $sw.ElapsedMilliseconds))
        $msg = Receive-NextCdpMessage -TimeoutMs $waitMs
        if ($null -eq $msg) {
            break
        }
        Handle-CdpEvent -Msg $msg
    }
}

function Send-CdpCommand {
    param(
        [string]$Method,
        [hashtable]$Params = @{},
        [int]$TimeoutMs = 15000
    )
    $script:cdpId++
    $cmdId = $script:cdpId
    $payload = @{
        id     = $cmdId
        method = $Method
        params = $Params
    } | ConvertTo-Json -Depth 12 -Compress

    $bytes = [System.Text.Encoding]::UTF8.GetBytes($payload)
    $seg = New-Object System.ArraySegment[byte]($bytes, 0, $bytes.Length)
    $ws.SendAsync($seg, [System.Net.WebSockets.WebSocketMessageType]::Text, $true, [System.Threading.CancellationToken]::None).Wait()

    $sw = [System.Diagnostics.Stopwatch]::StartNew()
    while ($true) {
        $remaining = [int]($TimeoutMs - $sw.ElapsedMilliseconds)
        if ($remaining -le 0) {
            throw "CDP command '$Method' timed out after ${TimeoutMs}ms"
        }
        $msg = Receive-NextCdpMessage -TimeoutMs $remaining
        if ($null -eq $msg) {
            throw "CDP command '$Method' timed out waiting for response"
        }
        if ($null -ne $msg.PSObject.Properties['id'] -and [int]$msg.id -eq $cmdId) {
            if ($null -ne $msg.PSObject.Properties['error']) {
                throw "CDP error for '$Method': $($msg.error | ConvertTo-Json -Compress)"
            }
            if ($null -ne $msg.PSObject.Properties['result']) {
                return $msg.result
            }
            return $null
        }
        Handle-CdpEvent -Msg $msg
    }
}

function Eval-Js {
    param([string]$Expression)
    $res = Send-CdpCommand -Method 'Runtime.evaluate' -Params @{
        expression    = $Expression
        returnByValue = $true
        awaitPromise  = $true
    }
    if ($null -ne $res -and $null -ne $res.PSObject.Properties['exceptionDetails']) {
        throw "JS evaluation exception: $($res.exceptionDetails | ConvertTo-Json -Depth 6 -Compress)"
    }
    if ($null -ne $res -and $null -ne $res.PSObject.Properties['result'] -and $null -ne $res.result -and $null -ne $res.result.PSObject.Properties['value']) {
        return $res.result.value
    }
    return $null
}

function Invoke-PageReloadAndWait {
    $prevCount = $script:loadEventCount
    Send-CdpCommand -Method 'Page.reload' -Params @{ ignoreCache = $false } | Out-Null
    $sw = [System.Diagnostics.Stopwatch]::StartNew()
    while ($sw.ElapsedMilliseconds -lt 15000) {
        Pump-CdpEvents -DurationMs 50
        if ($script:loadEventCount -gt $prevCount) {
            return
        }
        Start-Sleep -Milliseconds 50
    }
    throw "Timed out waiting for Page.loadEventFired after Page.reload"
}

function Wait-Until {
    param(
        [string]$Description,
        [scriptblock]$Condition,
        [int]$TimeoutMs = 15000,
        [int]$PollMs = 100
    )
    $sw = [System.Diagnostics.Stopwatch]::StartNew()
    while ($sw.ElapsedMilliseconds -lt $TimeoutMs) {
        Pump-CdpEvents -DurationMs 20
        $val = & $Condition
        if ($val) {
            return $val
        }
        Start-Sleep -Milliseconds $PollMs
    }
    throw "Timed out waiting for: $Description"
}

try {
    Write-Info "Step 2: Starting web/server.ps1 on port $ServerPort..."
    $serverProc = Start-Process -FilePath 'powershell.exe' `
        -ArgumentList @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', $serverScript, '-Port', "$ServerPort") `
        -WindowStyle Hidden `
        -PassThru

    $serverReady = $false
    $swServer = [System.Diagnostics.Stopwatch]::StartNew()
    while ($swServer.ElapsedMilliseconds -lt 15000) {
        if ($serverProc.HasExited) {
            throw "web/server.ps1 exited prematurely with code $($serverProc.ExitCode)"
        }
        try {
            $resp = Invoke-HttpNoRedirect -Url $BaseUrl
            if ($resp.StatusCode -eq 200) {
                $serverReady = $true
                break
            }
        }
        catch {}
        Start-Sleep -Milliseconds 200
    }
    Assert-True $serverReady "web/server.ps1 responded HTTP 200 on $BaseUrl"

    # Redirect & path traversal checks
    $rootRedirect = Invoke-HttpNoRedirect -Url "http://127.0.0.1:$ServerPort/"
    Assert-True ($rootRedirect.StatusCode -eq 302 -and $rootRedirect.Location -match '/web/$') "GET / returns 302 redirecting to /web/"

    $webRedirect = Invoke-HttpNoRedirect -Url "http://127.0.0.1:$ServerPort/web"
    Assert-True ($webRedirect.StatusCode -eq 302 -and $webRedirect.Location -match '/web/$') "GET /web (no trailing slash) returns 302 redirecting to /web/"

    foreach ($probe in @('/../../Windows/win.ini', '/web/../../Windows/win.ini', '/../FontaneDiRoma_sibling/secret.txt')) {
        $status = Invoke-RawHttpRequest -HostName '127.0.0.1' -Port $ServerPort -RequestTarget $probe
        Assert-True ($status -eq 403 -or $status -eq 404) "Path traversal probe '$probe' blocked with HTTP $status"
    }

    Write-Info "Step 3: Launching Headless Chrome CDP on port $CdpPort..."
    New-Item -ItemType Directory -Path $userDataDir -Force | Out-Null
    $chromeArgs = @(
        '--headless=new',
        "--remote-debugging-port=$CdpPort",
        "--user-data-dir=$userDataDir",
        '--no-first-run',
        '--no-default-browser-check',
        '--disable-gpu',
        '--window-size=1280,900',
        'about:blank'
    )
    $chromeProc = Start-Process -FilePath $ChromePath -ArgumentList $chromeArgs -WindowStyle Hidden -PassThru

    $wsUrl = $null
    $swCdp = [System.Diagnostics.Stopwatch]::StartNew()
    while ($swCdp.ElapsedMilliseconds -lt 15000) {
        if ($chromeProc.HasExited) {
            throw "Headless Chrome exited prematurely with code $($chromeProc.ExitCode)"
        }
        try {
            $targetsJson = (Invoke-WebRequest -Uri "http://127.0.0.1:$CdpPort/json/list" -UseBasicParsing -TimeoutSec 2).Content
            $targets = $targetsJson | ConvertFrom-Json
            foreach ($t in $targets) {
                $tType = if ($null -ne $t.PSObject.Properties['type']) { [string]$t.type } else { '' }
                $tWs = if ($null -ne $t.PSObject.Properties['webSocketDebuggerUrl']) { [string]$t.webSocketDebuggerUrl } else { '' }
                if ($tType -eq 'page' -and -not [string]::IsNullOrWhiteSpace($tWs)) {
                    $wsUrl = $tWs
                    break
                }
            }
            if ($null -ne $wsUrl) { break }
        }
        catch {}
        Start-Sleep -Milliseconds 200
    }
    Assert-True (-not [string]::IsNullOrWhiteSpace($wsUrl)) "Headless Chrome CDP WebSocket endpoint discovered"

    $ws = New-Object System.Net.WebSockets.ClientWebSocket
    $ws.ConnectAsync([Uri]$wsUrl, [System.Threading.CancellationToken]::None).Wait()

    Send-CdpCommand -Method 'Runtime.enable' | Out-Null
    Send-CdpCommand -Method 'Page.enable' | Out-Null
    Send-CdpCommand -Method 'Network.enable' | Out-Null
    Write-Pass "Connected to Chrome CDP and enabled Runtime, Page, Network domains"

    # Helper JS snippets using strictly black-box DOM queries
    $jsCountCards = @'
(() => {
  const main = document.querySelector('main') || document.body;
  const walker = document.createTreeWalker(main, NodeFilter.SHOW_ELEMENT);
  let count = 0;
  let node;
  while ((node = walker.nextNode())) {
    const tag = node.tagName;
    if (tag === 'SCRIPT' || tag === 'STYLE') continue;
    const text = (node.textContent || '').trim();
    const hasChildWithSame = Array.from(node.children).some(c => (c.textContent || '').includes('Scopri di pi'));
    if (!hasChildWithSame && text.includes('Scopri di pi')) {
      count++;
    }
  }
  return count;
})()
'@

    # ==========================================================================
    # AC1: Integrity & Data Load
    # ==========================================================================
    Write-Info "Step 4 (AC1): Navigating to $BaseUrl and verifying dataset load + clean logs..."
    Send-CdpCommand -Method 'Page.navigate' -Params @{ url = $BaseUrl } | Out-Null

    Wait-Until -Description '33 fountain cards rendered on Esplora' -Condition {
        $n = [int](Eval-Js $jsCountCards)
        $hasText = [bool](Eval-Js "document.body && document.body.innerText.includes('33 di 33')")
        return ($n -eq 33 -and $hasText)
    } | Out-Null
    Pump-CdpEvents -DurationMs 300

    Assert-True ($consoleErrors.Count -eq 0) "AC1: Zero Runtime.consoleAPICalled errors (got $($consoleErrors.Count))"
    Assert-True ($pageExceptions.Count -eq 0) "AC1: Zero Runtime.exceptionThrown exceptions (got $($pageExceptions.Count))"
    Assert-True ($localHttpErrors.Count -eq 0) "AC1: Zero local 127.0.0.1 HTTP errors >= 400 (got $($localHttpErrors.Count))"
    Assert-True ($localLoadFailures.Count -eq 0) "AC1: Zero local 127.0.0.1 Network.loadingFailed events (got $($localLoadFailures.Count))"

    $ac1Check = Eval-Js @'
(() => {
  const text = document.body.innerText || '';
  const aqueducts = ['Acqua Vergine', 'Acqua Felice', 'Acqua Paola', 'Acqua Pia Antica Marcia'];
  const allAqueductsPresent = aqueducts.every(a => text.includes(a));
  const imgs = Array.from(document.querySelectorAll('main img, img'));
  const wikiImgs = imgs.filter(img => (img.getAttribute('src') || '').startsWith('https://thumb.wikimedia.org/'));
  const allNoReferrer = wikiImgs.length > 0 && wikiImgs.every(img => img.referrerPolicy === 'no-referrer');
  const fallbackMatches = (text.match(/Foto non disponibile/g) || []).length;
  return {
    allAqueductsPresent,
    wikiImgCount: wikiImgs.length,
    fallbackCount: fallbackMatches,
    allNoReferrer
  };
})()
'@
    Assert-True ([bool]$ac1Check.allAqueductsPresent) "AC1: All 4 aqueducts loaded and visible"
    $mediaTotal = [int]$ac1Check.wikiImgCount + [int]$ac1Check.fallbackCount
    Assert-True ([bool]$ac1Check.allNoReferrer -and $mediaTotal -ge 33) "AC1: Wikimedia <img> elements use https://thumb.wikimedia.org/... and referrerPolicy='no-referrer' (imgs=$($ac1Check.wikiImgCount), fallbacks=$($ac1Check.fallbackCount))"

    # ==========================================================================
    # AC2: Esplora Search, Filters & View Toggle
    # ==========================================================================
    Write-Info "Step 4 (AC2): Verifying Esplora search, filters, reset, and Lista/Griglia toggle..."

    $focused = [bool](Eval-Js @'
(() => {
  const input = document.querySelector('input[type="search"], input[placeholder*="Cerca" i]');
  if (!input) return false;
  input.focus();
  return document.activeElement === input;
})()
'@)
    Assert-True $focused "AC2: Search input found and focused"

    Send-CdpCommand -Method 'Input.insertText' -Params @{ text = 'Bernini' } | Out-Null

    Wait-Until -Description 'Search "Bernini" filters to 8 fountains' -Condition {
        ([int](Eval-Js $jsCountCards)) -eq 8
    } | Out-Null

    $focusPreserved = [bool](Eval-Js @'
(() => {
  const input = document.querySelector('input[type="search"], input[placeholder*="Cerca" i]');
  return !!input && document.activeElement === input && input.value === 'Bernini';
})()
'@)
    Assert-True $focusPreserved "AC2: Typing 'Bernini' filters to 8 fountains while preserving search input focus"

    # Reset via Azzera button
    $clickedAzzera = [bool](Eval-Js @'
(() => {
  const btn = Array.from(document.querySelectorAll('button')).find(b => b.textContent.trim() === 'Azzera');
  if (!btn) return false;
  btn.click();
  return true;
})()
'@)
    Assert-True $clickedAzzera "AC2: Clicked 'Azzera' button"
    Wait-Until -Description 'Azzera restores 33 fountains' -Condition { ([int](Eval-Js $jsCountCards)) -eq 33 } | Out-Null
    Write-Pass "AC2: 'Azzera' restored all 33 fountains"

    # Category: Monumentale = 18
    $clickedMonumentale = [bool](Eval-Js @'
(() => {
  const btn = Array.from(document.querySelectorAll('button')).find(b => b.textContent.trim() === 'Monumentale');
  if (!btn) return false;
  btn.click();
  return true;
})()
'@)
    Assert-True $clickedMonumentale "AC2: Clicked 'Monumentale' category chip"
    Wait-Until -Description 'Category Monumentale filters to 18' -Condition { ([int](Eval-Js $jsCountCards)) -eq 18 } | Out-Null
    Write-Pass "AC2: Category 'Monumentale' = 18"

    # Category: Rionale = 15
    $clickedRionale = [bool](Eval-Js @'
(() => {
  const btn = Array.from(document.querySelectorAll('button')).find(b => b.textContent.trim() === 'Rionale');
  if (!btn) return false;
  btn.click();
  return true;
})()
'@)
    Assert-True $clickedRionale "AC2: Clicked 'Rionale' category chip"
    Wait-Until -Description 'Category Rionale filters to 15' -Condition { ([int](Eval-Js $jsCountCards)) -eq 15 } | Out-Null
    Write-Pass "AC2: Category 'Rionale' = 15"

    # Reset before Rione check
    Eval-Js "Array.from(document.querySelectorAll('button')).find(b => b.textContent.trim() === 'Azzera')?.click()" | Out-Null
    Wait-Until -Description 'Azzera restores 33 after category filter' -Condition { ([int](Eval-Js $jsCountCards)) -eq 33 } | Out-Null

    # Rione: Monti = 2 (quattro_fontane & catecumeni)
    $selectedMonti = [bool](Eval-Js @'
(() => {
  const sel = document.querySelector('select');
  if (!sel) return false;
  const opt = Array.from(sel.options).find(o => o.value === 'Monti' || o.textContent.trim() === 'Monti');
  if (!opt) return false;
  sel.value = opt.value;
  sel.dispatchEvent(new Event('change', { bubbles: true }));
  return true;
})()
'@)
    Assert-True $selectedMonti "AC2: Selected Rione 'Monti' in dropdown"
    Wait-Until -Description 'Rione Monti filters to 2 fountains' -Condition { ([int](Eval-Js $jsCountCards)) -eq 2 } | Out-Null
    $montiNamesOk = [bool](Eval-Js @'
(() => {
  const txt = document.body.innerText || '';
  return txt.includes('Quattro Fontane') && txt.includes('Catecumeni');
})()
'@)
    Assert-True $montiNamesOk "AC2: Rione 'Monti' returns 2 fountains (Le Quattro Fontane & Fontana dei Catecumeni)"

    # Reset before Aqueduct check
    Eval-Js "Array.from(document.querySelectorAll('button')).find(b => b.textContent.trim() === 'Azzera')?.click()" | Out-Null
    Wait-Until -Description 'Azzera restores 33 after Rione filter' -Condition { ([int](Eval-Js $jsCountCards)) -eq 33 } | Out-Null

    # Aqueduct: Acqua Paola = 7
    $clickedPaola = [bool](Eval-Js @'
(() => {
  const btn = Array.from(document.querySelectorAll('button')).find(b => b.textContent.trim() === 'Acqua Paola');
  if (!btn) return false;
  btn.click();
  return true;
})()
'@)
    Assert-True $clickedPaola "AC2: Clicked 'Acqua Paola' chip"
    Wait-Until -Description 'Aqueduct Acqua Paola filters to 7' -Condition { ([int](Eval-Js $jsCountCards)) -eq 7 } | Out-Null
    Write-Pass "AC2: Aqueduct 'Acqua Paola' = 7"

    # Reset via Azzera -> 33
    Eval-Js "Array.from(document.querySelectorAll('button')).find(b => b.textContent.trim() === 'Azzera')?.click()" | Out-Null
    Wait-Until -Description 'Azzera restores 33 after Aqueduct filter' -Condition { ([int](Eval-Js $jsCountCards)) -eq 33 } | Out-Null

    # Lista / Griglia view toggle
    $beforeLayout = Eval-Js @'
(() => {
  const firstCardMarker = Array.from(document.querySelectorAll('main *')).find(el => el.children.length === 0 && el.textContent.includes('Scopri di pi'));
  const card = firstCardMarker ? firstCardMarker.closest('article, [role="listitem"], div[class*="card" i]') || firstCardMarker.parentElement?.parentElement : null;
  const listContainer = card ? card.parentElement : null;
  const btns = Array.from(document.querySelectorAll('button')).filter(b => /lista|griglia/i.test((b.textContent || '') + ' ' + (b.getAttribute('aria-label') || '') + ' ' + (b.getAttribute('title') || '')));
  return {
    btnCount: btns.length,
    gridTemplateColumns: listContainer ? getComputedStyle(listContainer).gridTemplateColumns : '',
    pressedStates: btns.map(b => b.getAttribute('aria-pressed') || '').join(',')
  };
})()
'@
    Assert-True ([int]$beforeLayout.btnCount -gt 0) "AC2: Lista/Griglia view toggle button(s) found"

    Eval-Js @'
(() => {
  const btns = Array.from(document.querySelectorAll('button')).filter(b => /lista|griglia/i.test((b.textContent || '') + ' ' + (b.getAttribute('aria-label') || '') + ' ' + (b.getAttribute('title') || '')));
  const target = btns.find(b => /lista/i.test((b.textContent || '') + ' ' + (b.getAttribute('aria-label') || '') + ' ' + (b.getAttribute('title') || '')) && b.getAttribute('aria-pressed') !== 'true') || btns[0];
  target.click();
})()
'@ | Out-Null

    $afterLayout = Wait-Until -Description 'Lista/Griglia toggle changes view mode' -Condition {
        $cur = Eval-Js @'
(() => {
  const firstCardMarker = Array.from(document.querySelectorAll('main *')).find(el => el.children.length === 0 && el.textContent.includes('Scopri di pi'));
  const card = firstCardMarker ? firstCardMarker.closest('article, [role="listitem"], div[class*="card" i]') || firstCardMarker.parentElement?.parentElement : null;
  const listContainer = card ? card.parentElement : null;
  const btns = Array.from(document.querySelectorAll('button')).filter(b => /lista|griglia/i.test((b.textContent || '') + ' ' + (b.getAttribute('aria-label') || '') + ' ' + (b.getAttribute('title') || '')));
  return {
    gridTemplateColumns: listContainer ? getComputedStyle(listContainer).gridTemplateColumns : '',
    pressedStates: btns.map(b => b.getAttribute('aria-pressed') || '').join(',')
  };
})()
'@
        if ($cur.gridTemplateColumns -ne $beforeLayout.gridTemplateColumns -or $cur.pressedStates -ne $beforeLayout.pressedStates) {
            return $cur
        }
        return $false
    }
    Write-Pass "AC2: Lista/Griglia toggle switched view mode"

    # Toggle back to Grid
    Eval-Js @'
(() => {
  const btns = Array.from(document.querySelectorAll('button')).filter(b => /lista|griglia/i.test((b.textContent || '') + ' ' + (b.getAttribute('aria-label') || '') + ' ' + (b.getAttribute('title') || '')));
  const target = btns.find(b => /griglia/i.test((b.textContent || '') + ' ' + (b.getAttribute('aria-label') || '') + ' ' + (b.getAttribute('title') || '')) && b.getAttribute('aria-pressed') !== 'true') || btns[0];
  target.click();
})()
'@ | Out-Null

    # ==========================================================================
    # AC3: Mappa Interattiva
    # ==========================================================================
    Write-Info "Step 4 (AC3): Verifying #/map Leaflet container, markers, Acqua Felice filter, and preview card..."
    $navToMap = [bool](Eval-Js @'
(() => {
  const el = Array.from(document.querySelectorAll('nav a, nav button, header a, header button, [role="navigation"] a, [role="navigation"] button'))
    .find(x => x.textContent.trim() === 'Mappa');
  if (!el) return false;
  el.click();
  return true;
})()
'@)
    Assert-True $navToMap "AC3: Navigated to Mappa via navigation bar"

    Wait-Until -Description 'Leaflet map initializes with 33 markers on #/map' -Condition {
        $info = Eval-Js @'
(() => ({
  hash: window.location.hash,
  hasLeaflet: !!document.querySelector('.leaflet-container'),
  markers: document.querySelectorAll('.leaflet-marker-pane .leaflet-marker-icon').length
}))()
'@
        return ($info.hash -match '#/map' -and $info.hasLeaflet -and [int]$info.markers -eq 33)
    } | Out-Null
    Write-Pass "AC3: #/map mounted .leaflet-container with 33 markers"

    # Filter to Acqua Felice -> 9 markers
    $clickedFeliceMap = [bool](Eval-Js @'
(() => {
  const btn = Array.from(document.querySelectorAll('button')).find(b => b.textContent.includes('Acqua Felice'));
  if (!btn) return false;
  btn.click();
  return true;
})()
'@)
    Assert-True $clickedFeliceMap "AC3: Clicked 'Acqua Felice' filter on #/map"

    Wait-Until -Description 'Map markers update to 9 for Acqua Felice' -Condition {
        ([int](Eval-Js "document.querySelectorAll('.leaflet-marker-pane .leaflet-marker-icon').length")) -eq 9
    } | Out-Null
    Write-Pass "AC3: Filtering 'Acqua Felice' updated map markers to 9"

    # Click a marker -> opens preview card with Google Maps link and Scheda
    Eval-Js "document.querySelector('.leaflet-marker-pane .leaflet-marker-icon')?.click()" | Out-Null

    $previewOk = Wait-Until -Description 'Clicking marker opens preview card with Google Maps link and Scheda' -Condition {
        Eval-Js @'
(() => {
  const gm = document.querySelector('a[href^="https://www.google.com/maps/search/?api=1&query="]');
  const scheda = Array.from(document.querySelectorAll('a, button')).find(b => b.textContent.trim() === 'Scheda');
  if (!gm || !scheda) return false;
  return gm.textContent.includes('Indicazioni in Google Maps');
})()
'@
    }
    Assert-True ([bool]$previewOk) "AC3: Marker click opened preview card with 'Indicazioni in Google Maps' and 'Scheda'"

    $clickedScheda = [bool](Eval-Js @'
(() => {
  const scheda = Array.from(document.querySelectorAll('a, button')).find(b => b.textContent.trim() === 'Scheda');
  if (!scheda) return false;
  scheda.click();
  return true;
})()
'@)
    Assert-True $clickedScheda "AC3: Clicked 'Scheda' on map preview card"
    Wait-Until -Description 'Scheda navigates to fountain detail route' -Condition {
        [bool](Eval-Js "window.location.hash.startsWith('#/detail/') && !!(document.querySelector('h1, h2'))")
    } | Out-Null
    Write-Pass "AC3: 'Scheda' navigated to detail route"

    # ==========================================================================
    # AC4: Dettaglio Fontana & Acquedotto Modal
    # ==========================================================================
    Write-Info "Step 4 (AC4): Verifying #/detail/trevi metadata, mini-map, and Aqueduct modal..."
    Eval-Js "window.location.hash = '#/detail/trevi'" | Out-Null

    $treviOk = Wait-Until -Description 'Trevi detail page renders all required metadata and mini-map' -Condition {
        Eval-Js @'
(() => {
  const txt = document.body.innerText || '';
  const hasAllText =
    txt.includes('Fontana di Trevi') &&
    txt.includes('1732 - 1762') &&
    txt.includes('Nicola Salvi') &&
    txt.includes('Papa Clemente XII') &&
    txt.includes('Piazza di Trevi, Roma') &&
    txt.includes('fontana barocca di Roma');
  const hasMiniMap = !!document.querySelector('.leaflet-container');
  const gm = document.querySelector('a[href^="https://www.google.com/maps/search/?api=1&query="]');
  const gmOk = !!gm && gm.textContent.includes('Indicazioni in Google Maps') && gm.href.includes('41.900932') && gm.href.includes('12.483313');
  return hasAllText && hasMiniMap && gmOk;
})()
'@
    }
    Assert-True ([bool]$treviOk) "AC4: #/detail/trevi displays year, architect, commissioner, address, historical notes, mini-map, and Google Maps link"

    # Open aqueduct modal
    $openedAqueduct = [bool](Eval-Js @'
(() => {
  const main = document.querySelector('main') || document.body;
  const clickable = Array.from(main.querySelectorAll('button, [role="button"], a')).find(el => el.textContent.includes('Acqua Vergine'));
  if (!clickable) return false;
  clickable.click();
  return true;
})()
'@)
    Assert-True $openedAqueduct "AC4: Clicked Acqua Vergine row to open Aqueduct modal"

    $modalCheck = Wait-Until -Description 'Aqueduct modal shows Aqua Virgo, 19 a.C., and 14 related fountains' -Condition {
        $res = Eval-Js @'
(() => {
  const dlg = document.querySelector('[role="dialog"]');
  if (!dlg) return null;
  const txt = dlg.innerText || '';
  if (!txt.includes('Aqua Virgo') || !txt.includes('19 a.C.')) return null;
  const relatedButtons = Array.from(dlg.querySelectorAll('button, a')).filter(el => el.textContent.includes('Apri') || (el.textContent.includes('Fontana') && !el.textContent.includes('Trevi')));
  return {
    countTextOk: txt.includes('(14)') || txt.includes('14'),
    relatedCount: relatedButtons.length
  };
})()
'@
        if ($null -ne $res -and [int]$res.relatedCount -eq 14) {
            return $res
        }
        return $false
    }
    Assert-True ([int]$modalCheck.relatedCount -eq 14) "AC4: Aqueduct modal displays 'Aqua Virgo', '19 a.C.', and 14 other fountains (15 - 1)"

    # Click one of the related fountains to navigate to its detail page
    $clickedRelated = [bool](Eval-Js @'
(() => {
  const dlg = document.querySelector('[role="dialog"]');
  if (!dlg) return false;
  const btn = Array.from(dlg.querySelectorAll('button, a')).find(el => el.textContent.includes('Apri') || el.textContent.includes('Barcaccia'));
  if (!btn) return false;
  btn.click();
  return true;
})()
'@)
    Assert-True $clickedRelated "AC4: Clicked a related fountain inside Aqueduct modal"

    Wait-Until -Description 'Clicking related fountain closes modal and navigates to new detail route' -Condition {
        $res = Eval-Js @'
(() => ({
  hasModal: !!document.querySelector('[role="dialog"]'),
  hash: window.location.hash
}))()
'@
        return (-not $res.hasModal -and $res.hash -match '^#/detail/' -and $res.hash -ne '#/detail/trevi')
    } | Out-Null
    Write-Pass "AC4: Modal closed and navigated to related fountain detail route"

    # ==========================================================================
    # AC5: Preferiti Persistence Across Reload
    # ==========================================================================
    Write-Info "Step 4 (AC5): Verifying Preferiti toggle and localStorage persistence across Page.reload..."
    Eval-Js "window.location.hash = '#/detail/trevi'" | Out-Null
    Wait-Until -Description 'Trevi detail loaded before favorite toggle' -Condition {
        [bool](Eval-Js "(document.body.innerText || '').includes('Fontana di Trevi')")
    } | Out-Null

    $toggledFavOn = [bool](Eval-Js @'
(() => {
  const main = document.querySelector('main') || document.body;
  const btn = Array.from(main.querySelectorAll('button')).find(b =>
    /preferit/i.test((b.getAttribute('aria-label') || '') + ' ' + (b.getAttribute('title') || '') + ' ' + b.textContent)
  );
  if (!btn) return false;
  btn.click();
  return true;
})()
'@)
    Assert-True $toggledFavOn "AC5: Toggled Trevi favorite ON from detail screen"

    Eval-Js "window.location.hash = '#/favorites'" | Out-Null
    Wait-Until -Description 'Trevi appears in #/favorites' -Condition {
        $n = [int](Eval-Js $jsCountCards)
        $hasTrevi = [bool](Eval-Js "(document.body.innerText || '').includes('Fontana di Trevi')")
        return ($n -eq 1 -and $hasTrevi)
    } | Out-Null
    Write-Pass "AC5: Fontana di Trevi appears in #/favorites"

    # Reload via CDP and verify persistence
    Invoke-PageReloadAndWait
    Wait-Until -Description 'Trevi persists in #/favorites after Page.reload' -Condition {
        $n = [int](Eval-Js $jsCountCards)
        $hasTrevi = [bool](Eval-Js "(document.body.innerText || '').includes('Fontana di Trevi')")
        return ($n -eq 1 -and $hasTrevi)
    } | Out-Null
    Write-Pass "AC5: Fontana di Trevi persisted in #/favorites after Page.reload"

    # Remove favorite and verify empty state persists after reload
    $toggledFavOff = [bool](Eval-Js @'
(() => {
  const main = document.querySelector('main') || document.body;
  const btn = Array.from(main.querySelectorAll('button')).find(b =>
    /preferit|rimuovi/i.test((b.getAttribute('aria-label') || '') + ' ' + (b.getAttribute('title') || '') + ' ' + b.textContent)
  );
  if (!btn) return false;
  btn.click();
  return true;
})()
'@)
    Assert-True $toggledFavOff "AC5: Toggled Trevi favorite OFF from #/favorites"

    Wait-Until -Description 'Empty state shown in #/favorites' -Condition {
        [bool](Eval-Js "(document.body.innerText || '').includes('Nessuna fontana salvata')")
    } | Out-Null

    Invoke-PageReloadAndWait
    Wait-Until -Description 'Empty state persists in #/favorites after Page.reload' -Condition {
        [bool](Eval-Js "(document.body.innerText || '').includes('Nessuna fontana salvata')")
    } | Out-Null
    Write-Pass "AC5: Empty state persisted in #/favorites after Page.reload"

    # ==========================================================================
    # AC6: Roma Classica Palette, Dark Mode Persistence & Mobile Viewport
    # ==========================================================================
    Write-Info "Step 4 (AC6): Verifying Roma Classica tokens, Dark Mode persistence, and mobile viewport (390x844)..."

    $jsReadThemeColors = @'
(() => {
  const probe = document.createElement('span');
  probe.style.display = 'none';
  probe.style.backgroundColor = 'var(--color-background)';
  probe.style.color = 'var(--color-on-background)';
  probe.style.borderTopColor = 'var(--color-primary)';
  probe.style.borderBottomColor = 'var(--color-secondary)';
  document.body.appendChild(probe);
  const cs = getComputedStyle(probe);
  const result = {
    themeAttr: document.documentElement.getAttribute('data-theme') || '',
    bg: cs.backgroundColor,
    onBg: cs.color,
    primary: cs.borderTopColor,
    secondary: cs.borderBottomColor
  };
  probe.remove();
  return result;
})()
'@

    # Ensure we start in light mode
    $curTheme = Eval-Js "document.documentElement.getAttribute('data-theme') || 'light'"
    if ($curTheme -eq 'dark') {
        Eval-Js @'
(() => {
  const btn = Array.from(document.querySelectorAll('button')).find(b =>
    /tema/i.test((b.getAttribute('aria-label') || '') + ' ' + (b.getAttribute('title') || '') + ' ' + b.textContent)
  );
  btn?.click();
})()
'@ | Out-Null
    }

    $lightColors = Eval-Js $jsReadThemeColors
    Assert-True ($lightColors.bg -eq 'rgb(250, 246, 240)') "AC6: Light mode --color-background resolves to rgb(250, 246, 240) (got $($lightColors.bg))"
    Assert-True ($lightColors.primary -eq 'rgb(140, 45, 45)') "AC6: Light mode --color-primary resolves to Porphyry Red rgb(140, 45, 45) (got $($lightColors.primary))"
    Assert-True ($lightColors.secondary -eq 'rgb(29, 111, 138)') "AC6: Light mode --color-secondary resolves to Aqua Blue rgb(29, 111, 138) (got $($lightColors.secondary))"

    # Toggle Dark Mode
    $toggledDark = [bool](Eval-Js @'
(() => {
  const btn = Array.from(document.querySelectorAll('button')).find(b =>
    /tema/i.test((b.getAttribute('aria-label') || '') + ' ' + (b.getAttribute('title') || '') + ' ' + b.textContent)
  );
  if (!btn) return false;
  btn.click();
  return true;
})()
'@)
    Assert-True $toggledDark "AC6: Clicked theme toggle button"

    $darkColors = Wait-Until -Description 'Dark mode tokens applied' -Condition {
        $c = Eval-Js $jsReadThemeColors
        if ($c.themeAttr -eq 'dark') { return $c }
        return $false
    }
    Assert-True ($darkColors.bg -eq 'rgb(22, 19, 18)') "AC6: Dark mode --color-background resolves to rgb(22, 19, 18) (got $($darkColors.bg))"
    Assert-True ($darkColors.onBg -eq 'rgb(242, 235, 227)') "AC6: Dark mode --color-on-background resolves to rgb(242, 235, 227) (got $($darkColors.onBg))"

    # Reload and verify dark mode persists
    Invoke-PageReloadAndWait
    Wait-Until -Description 'Dark mode persists after Page.reload' -Condition {
        $c = Eval-Js $jsReadThemeColors
        return ($c.themeAttr -eq 'dark' -and $c.bg -eq 'rgb(22, 19, 18)' -and $c.onBg -eq 'rgb(242, 235, 227)')
    } | Out-Null
    Write-Pass "AC6: Dark mode and colors persisted across Page.reload"

    # Mobile viewport check (390x844)
    Send-CdpCommand -Method 'Emulation.setDeviceMetricsOverride' -Params @{
        width             = 390
        height            = 844
        deviceScaleFactor = 2
        mobile            = $true
    } | Out-Null

    Eval-Js "window.location.hash = '#/explore'" | Out-Null
    $mobileExplore = Wait-Until -Description 'Mobile #/explore shows bottom nav without horizontal overflow' -Condition {
        Eval-Js @'
(() => {
  const noOverflow = document.documentElement.scrollWidth <= window.innerWidth;
  const navs = Array.from(document.querySelectorAll('nav, [role="navigation"]')).filter(n => {
    const txt = n.textContent || '';
    return txt.includes('Esplora') && txt.includes('Mappa') && txt.includes('Preferiti');
  });
  const bottomNavVisible = navs.some(n => {
    const cs = getComputedStyle(n);
    const rect = n.getBoundingClientRect();
    return cs.display !== 'none' && cs.visibility !== 'hidden' && rect.height > 0 && rect.bottom >= 700;
  });
  return { noOverflow, bottomNavVisible };
})()
'@
    }
    Assert-True ([bool]$mobileExplore.noOverflow) "Mobile (390x844): No horizontal overflow on #/explore"
    Assert-True ([bool]$mobileExplore.bottomNavVisible) "Mobile (390x844): Bottom navigation visible on #/explore"

    Eval-Js "window.location.hash = '#/detail/trevi'" | Out-Null
    $mobileDetail = Wait-Until -Description 'Mobile #/detail/trevi hides bottom nav without horizontal overflow' -Condition {
        $hasTrevi = [bool](Eval-Js "(document.body.innerText || '').includes('Fontana di Trevi')")
        if (-not $hasTrevi) { return $false }
        return Eval-Js @'
(() => {
  const noOverflow = document.documentElement.scrollWidth <= window.innerWidth;
  const navs = Array.from(document.querySelectorAll('nav, [role="navigation"]')).filter(n => {
    const txt = n.textContent || '';
    return txt.includes('Esplora') && txt.includes('Mappa') && txt.includes('Preferiti');
  });
  const bottomNavVisible = navs.some(n => {
    const cs = getComputedStyle(n);
    const rect = n.getBoundingClientRect();
    return cs.display !== 'none' && cs.visibility !== 'hidden' && rect.height > 0 && rect.bottom >= 700;
  });
  return { noOverflow, bottomNavHidden: !bottomNavVisible };
})()
'@
    }
    Assert-True ([bool]$mobileDetail.noOverflow) "Mobile (390x844): No horizontal overflow on #/detail/trevi"
    Assert-True ([bool]$mobileDetail.bottomNavHidden) "Mobile (390x844): Bottom navigation hidden on #/detail/trevi"

    Send-CdpCommand -Method 'Emulation.clearDeviceMetricsOverride' | Out-Null

    # Final runtime/network health check across entire run
    Pump-CdpEvents -DurationMs 300
    Assert-True ($consoleErrors.Count -eq 0) "Final: Zero Runtime.consoleAPICalled errors across full E2E run"
    Assert-True ($pageExceptions.Count -eq 0) "Final: Zero Runtime.exceptionThrown exceptions across full E2E run"
    Assert-True ($localHttpErrors.Count -eq 0) "Final: Zero local 127.0.0.1 HTTP errors >= 400 across full E2E run"
    Assert-True ($localLoadFailures.Count -eq 0) "Final: Zero local 127.0.0.1 Network.loadingFailed across full E2E run"

    Write-Host "`nALL VERIFICATION CHECKS PASSED." -ForegroundColor Green
    exit 0
}
catch {
    Write-Host "`n[FAIL] $($_.Exception.Message)" -ForegroundColor Red
    if ($consoleErrors.Count -gt 0) {
        Write-Host "Console errors:`n - $($consoleErrors -join "`n - ")" -ForegroundColor Yellow
    }
    if ($pageExceptions.Count -gt 0) {
        Write-Host "Page exceptions:`n - $($pageExceptions -join "`n - ")" -ForegroundColor Yellow
    }
    if ($localHttpErrors.Count -gt 0) {
        Write-Host "Local HTTP errors:`n - $($localHttpErrors -join "`n - ")" -ForegroundColor Yellow
    }
    if ($localLoadFailures.Count -gt 0) {
        Write-Host "Local load failures:`n - $($localLoadFailures -join "`n - ")" -ForegroundColor Yellow
    }
    exit 1
}
finally {
    if ($null -ne $ws) {
        try { $ws.Dispose() } catch {}
    }
    if ($null -ne $chromeProc) {
        try {
            if (-not $chromeProc.HasExited) {
                Stop-Process -Id $chromeProc.Id -Force -ErrorAction SilentlyContinue
            }
        }
        catch {}
    }
    if ($null -ne $serverProc) {
        try {
            if (-not $serverProc.HasExited) {
                Stop-Process -Id $serverProc.Id -Force -ErrorAction SilentlyContinue
            }
        }
        catch {}
    }
    if (Test-Path -LiteralPath $userDataDir) {
        Start-Sleep -Milliseconds 300
        try { Remove-Item -LiteralPath $userDataDir -Recurse -Force -ErrorAction SilentlyContinue } catch {}
    }
}

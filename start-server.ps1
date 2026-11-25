$root = $PSScriptRoot

# Load secrets from .env if present
$geminiApiKey = $env:GEMINI_API_KEY
$sosEmail = $env:SOS_EMAIL
$envFile = Join-Path $root '.env'
if (Test-Path $envFile -PathType Leaf) {
    foreach ($line in Get-Content $envFile) {
        if ($line -match '^\s*GEMINI_API_KEY\s*=\s*(.+?)\s*$') {
            $geminiApiKey = $Matches[1].Trim('"', "'")
        } elseif ($line -match '^\s*SOS_EMAIL\s*=\s*(.+?)\s*$') {
            $sosEmail = $Matches[1].Trim('"', "'")
        }
    }
}

# Ensure TLS 1.2 for HTTPS calls on Windows PowerShell 5.1
[System.Net.ServicePointManager]::SecurityProtocol = [System.Net.SecurityProtocolType]::Tls12

$listener = [System.Net.HttpListener]::new()
$listener.Prefixes.Add('http://localhost:5500/')
$listener.Start()

$sosJobs = @{}

Write-Host ""
Write-Host "============================================" -ForegroundColor Cyan
Write-Host "   ResqLink India - Local Server RUNNING   " -ForegroundColor Green
Write-Host "   Open: http://localhost:5500             " -ForegroundColor Yellow
Write-Host "   Press Ctrl+C to stop the server        " -ForegroundColor Red
Write-Host "============================================" -ForegroundColor Cyan
Write-Host ""

function Send-JsonResponse {
    param($res, [int]$statusCode, [string]$json)
    $bytes = [System.Text.Encoding]::UTF8.GetBytes($json)
    $res.StatusCode = $statusCode
    $res.ContentType = 'application/json; charset=utf-8'
    $res.ContentLength64 = $bytes.Length
    $res.OutputStream.Write($bytes, 0, $bytes.Length)
}

while ($listener.IsListening) {
    $ctx = $listener.GetContext()
    $req = $ctx.Request
    $res = $ctx.Response

    try {
        # Background SOS Alert Dispatch (keeps recipient email private in .env & avoids Outlook/blocking)
        if ($req.HttpMethod -eq 'POST' -and $req.Url.LocalPath -eq '/api/sos-alert') {
            if (-not $sosEmail) {
                Send-JsonResponse $res 500 '{"accepted":false,"message":"SOS_EMAIL is not configured in .env"}'
                continue
            }

            $reader = [System.IO.StreamReader]::new($req.InputStream, [System.Text.Encoding]::UTF8)
            $rawBody = $reader.ReadToEnd()
            $reader.Close()

            $incoming = $rawBody | ConvertFrom-Json
            $payloadObj = [ordered]@{
                _subject        = '🚨 EMERGENCY SOS PANIC ALERT - LIVE GPS LOCATION'
                _captcha        = 'false'
                _template       = 'table'
                target_email    = $sosEmail
                sms_summary     = [string]$incoming.sms_summary
                latitude        = [string]$incoming.latitude
                longitude       = [string]$incoming.longitude
                gps_accuracy    = [string]$incoming.gps_accuracy
                google_maps_url = [string]$incoming.google_maps_url
                alert_timestamp = [string]$incoming.alert_timestamp
            }
            $payloadJson = $payloadObj | ConvertTo-Json -Depth 5 -Compress

            $payloadB64 = [Convert]::ToBase64String([System.Text.Encoding]::UTF8.GetBytes($payloadJson))
            $jobId = [guid]::NewGuid().ToString('N')
            $job = Start-Job -ScriptBlock {
                param($targetEmail, $bodyB64)
                $jsCode = "const [email, b64] = process.argv.slice(1); const body = Buffer.from(b64, 'base64').toString('utf8'); fetch('https://formsubmit.co/ajax/' + encodeURIComponent(email), { method: 'POST', headers: { 'Content-Type': 'application/json', 'Accept': 'application/json', 'Origin': 'http://localhost:5500', 'Referer': 'http://localhost:5500/' }, body }).then(async r => { const t = await r.text(); let d = {}; try { d = JSON.parse(t); } catch {} if (r.ok && (d.success === 'true' || d.success === true)) { console.log('OK'); } else { console.error('FAIL:' + r.status + ':' + t.slice(0, 120)); process.exit(1); } }).catch(e => { console.error('ERR:' + e.message); process.exit(1); });"
                $out = & node -e $jsCode $targetEmail $bodyB64 2>&1
                if ($LASTEXITCODE -eq 0) { return 'OK' }
                return ("FAIL:" + ($out -join ' '))
            } -ArgumentList $sosEmail, $payloadB64

            $sosJobs[$jobId] = $job
            Send-JsonResponse $res 202 "{`"accepted`":true,`"jobId`":`"$jobId`"}"
            Write-Host "$(Get-Date -Format 'HH:mm:ss')  202  /api/sos-alert (queued job $jobId)" -ForegroundColor Green
            continue
        }

        if ($req.HttpMethod -eq 'GET' -and $req.Url.LocalPath -eq '/api/sos-status') {
            $jobId = $req.QueryString['id']
            if (-not $jobId -or -not $sosJobs.ContainsKey($jobId)) {
                Send-JsonResponse $res 404 '{"status":"unknown"}'
                continue
            }

            $job = $sosJobs[$jobId]
            if ($job.State -eq 'Running' -or $job.State -eq 'NotStarted') {
                Send-JsonResponse $res 200 '{"status":"sending"}'
                continue
            }

            $result = (Receive-Job -Job $job -ErrorAction SilentlyContinue) -join ' '
            $state = $job.State
            Remove-Job -Job $job -Force -ErrorAction SilentlyContinue
            $sosJobs.Remove($jobId)

            if ($state -eq 'Completed' -and $result -match 'OK') {
                Send-JsonResponse $res 200 '{"status":"sent"}'
                Write-Host "$(Get-Date -Format 'HH:mm:ss')  200  /api/sos-status ($jobId -> sent)" -ForegroundColor Cyan
            } else {
                Send-JsonResponse $res 502 '{"status":"failed"}'
                Write-Host "$(Get-Date -Format 'HH:mm:ss')  502  /api/sos-status ($jobId -> $result)" -ForegroundColor DarkRed
            }
            continue
        }

        # Gemini AI Proxy Endpoint
        if ($req.HttpMethod -eq 'POST' -and $req.Url.LocalPath -eq '/api/gemini') {
            if (-not $geminiApiKey) {
                Send-JsonResponse $res 500 '{"error":{"message":"GEMINI_API_KEY is not configured in .env"}}'
                continue
            }

            $reader = [System.IO.StreamReader]::new($req.InputStream, [System.Text.Encoding]::UTF8)
            $rawBody = $reader.ReadToEnd()
            $reader.Close()

            $parsed = $rawBody | ConvertFrom-Json
            $model = if ($parsed.model -and $parsed.model -match '^[a-zA-Z0-9._-]+$') { $parsed.model } else { 'gemini-3-flash-preview' }
            $payloadJson = $parsed.payload | ConvertTo-Json -Depth 20 -Compress

            $endpoint = "https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=$([uri]::EscapeDataString($geminiApiKey))"
            $webReq = [System.Net.HttpWebRequest]::Create($endpoint)
            $webReq.Method = 'POST'
            $webReq.ContentType = 'application/json; charset=utf-8'
            $webReq.Timeout = 30000

            $reqBytes = [System.Text.Encoding]::UTF8.GetBytes($payloadJson)
            $webReq.ContentLength = $reqBytes.Length
            $reqStream = $webReq.GetRequestStream()
            $reqStream.Write($reqBytes, 0, $reqBytes.Length)
            $reqStream.Close()

            try {
                $webRes = $webReq.GetResponse()
                $resReader = [System.IO.StreamReader]::new($webRes.GetResponseStream(), [System.Text.Encoding]::UTF8)
                $apiBody = $resReader.ReadToEnd()
                $resReader.Close()
                $webRes.Close()
                Send-JsonResponse $res 200 $apiBody
                Write-Host "$(Get-Date -Format 'HH:mm:ss')  200  /api/gemini ($model)" -ForegroundColor Cyan
            } catch [System.Net.WebException] {
                $errStatus = 502
                $errBody = '{"error":{"message":"Failed to reach Gemini API"}}'
                if ($_.Exception.Response) {
                    $errStatus = [int]$_.Exception.Response.StatusCode
                    $errReader = [System.IO.StreamReader]::new($_.Exception.Response.GetResponseStream(), [System.Text.Encoding]::UTF8)
                    $errBody = $errReader.ReadToEnd()
                    $errReader.Close()
                }
                Send-JsonResponse $res $errStatus $errBody
                Write-Host "$(Get-Date -Format 'HH:mm:ss')  $errStatus  /api/gemini ($model)" -ForegroundColor DarkRed
            }
            continue
        }

        $path = $req.Url.LocalPath.TrimStart('/')
        if ($path -eq '' -or $path -eq '/') { $path = 'index.html' }

        # Block sensitive/server files from being served over HTTP
        $blocked = @('.env', '.gitignore', 'start-server.ps1', 'resqindia.zip')
        if ($path.Contains('..') -or $path.StartsWith('.') -or $blocked.Contains($path.ToLowerInvariant())) {
            $res.StatusCode = 403
            Write-Host "$(Get-Date -Format 'HH:mm:ss')  403  /$path" -ForegroundColor DarkRed
            continue
        }

        $file = Join-Path $root $path

        if (Test-Path $file -PathType Leaf) {
            $bytes = [System.IO.File]::ReadAllBytes($file)
            $ext = [System.IO.Path]::GetExtension($file)
            $mime = switch ($ext) {
                '.html' { 'text/html; charset=utf-8' }
                '.js'   { 'application/javascript; charset=utf-8' }
                '.css'  { 'text/css; charset=utf-8' }
                '.svg'  { 'image/svg+xml' }
                '.json' { 'application/json; charset=utf-8' }
                '.png'  { 'image/png' }
                default { 'application/octet-stream' }
            }
            $res.ContentType = $mime
            $res.Headers.Add('Cache-Control', 'no-cache')
            $res.ContentLength64 = $bytes.Length
            $res.OutputStream.Write($bytes, 0, $bytes.Length)
            Write-Host "$(Get-Date -Format 'HH:mm:ss')  200  /$path" -ForegroundColor DarkGray
        } else {
            $res.StatusCode = 404
            Write-Host "$(Get-Date -Format 'HH:mm:ss')  404  /$path" -ForegroundColor DarkRed
        }
    } catch {
        Write-Host "$(Get-Date -Format 'HH:mm:ss')  500  $($_.Exception.Message)" -ForegroundColor Red
        try { Send-JsonResponse $res 500 '{"error":{"message":"Internal server error"}}' } catch {}
    } finally {
        $res.Close()
    }
}

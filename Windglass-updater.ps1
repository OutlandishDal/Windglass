# Windglass data updater (Windows PowerShell 5.1). Reads spots.js, then saves next to it:
#   spot-data.js     live wind (last 48 h), tide predictions (7 days), what happened on the last run
#   weather-data.js  Open-Meteo forecast, used when the page can't reach the internet itself
#   cams\*.jpg       stills from webcam pages that don't offer a plain picture address
# The wind stations don't let a web page read them directly, which is why this exists.
# It only reads public pages. It sends no alerts and never touches windfoil-alert.
param([switch]$Force)
$ErrorActionPreference = 'Stop'
$dir = Split-Path -Parent $MyInvocation.MyCommand.Path
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
$inv = [Globalization.CultureInfo]::InvariantCulture
$utf8 = New-Object Text.UTF8Encoding($false)
$now = [DateTimeOffset]::UtcNow
$nowS = $now.ToUnixTimeSeconds()
# BC stays on UTC-7 all year since 2026. Fixed here on purpose: older time zone tables still say -8 in winter.
$BC = [TimeSpan]::FromHours(-7)
$points = 'N','NNE','NE','ENE','E','ESE','SE','SSE','S','SSW','SW','WSW','W','WNW','NW','NNW'

function Get-Raw([string]$url, $headers = @{}) {
  $h = @{ 'User-Agent' = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Windglass/1.0' }
  foreach ($k in $headers.Keys) { $h[$k] = $headers[$k] }
  $r = Invoke-WebRequest -Uri $url -UseBasicParsing -TimeoutSec 30 -Headers $h
  return [Text.Encoding]::UTF8.GetString($r.RawContentStream.ToArray())
}
function Get-Compass($deg) { return $points[[int][Math]::Round([double]$deg / 22.5) % 16] }
function Save-Text([string]$name, [string]$text) {
  $tmp = Join-Path $dir ($name + '.tmp')
  [IO.File]::WriteAllText($tmp, $text, $utf8)
  Move-Item -Force $tmp (Join-Path $dir $name)
}
function New-Reading($t, $w, $g, $d) {
  $o = [ordered]@{ t = [long]$t; w = [Math]::Round([double]$w, 1); g = $null; d = $null }
  if ($null -ne $g) { $o.g = [Math]::Round([double]$g, 1) }
  if ($points -contains $d) { $o.d = [string]$d }
  return [pscustomobject]$o
}

# --- wind stations: each returns readings in knots with UTC times -------------------------------
function Read-Jsca {   # Jericho Sailing Centre: 30-minute lines, already in knots
  foreach ($line in ((Get-Raw 'https://jsca.bc.ca/main/downld02.txt') -split "`n")) {
    $p = $line.Trim() -split '\s+'
    if ($p.Count -lt 12 -or $p[0] -notmatch '^\d+/\d+/\d+$' -or $p[7] -notmatch '^[\d.]+$') { continue }
    $at = [DateTime]::ParseExact($p[0] + ' ' + $p[1].ToLower().Replace('a', ' AM').Replace('p', ' PM'), 'M/d/yy h:mm tt', $inv)
    $g = $null; if ($p[10] -match '^[\d.]+$') { $g = [double]::Parse($p[10], $inv) }
    New-Reading (New-Object DateTimeOffset($at, $BC)).ToUnixTimeSeconds() ([double]::Parse($p[7], $inv)) $g $p[8]
  }
}
function Read-Bbw {    # Boundary Bay: one current reading, so the history builds up run by run
  $j = Get-Raw 'https://www.weatherlink.com/embeddablePage/summaryData/b903c54d043746efa187e5056a783781' @{ 'X-Requested-With' = 'XMLHttpRequest' } | ConvertFrom-Json
  $s = @{}; foreach ($v in $j.currConditionValues) { $s[$v.sensorDataName] = $v.value }
  $w = $s['10 Min Avg Wind Speed']; if ($null -eq $w) { $w = $s['Wind Speed'] }
  if ($null -eq $w) { throw 'No wind in the station reply' }
  # the 2-minute gust is sometimes blank while the 10-minute one is there
  $g = $s['2 Min High Wind Speed']; if ($null -eq $g) { $g = $s['10 Min High Wind Speed'] }; $d = $null
  if ($null -ne $s['Wind Direction']) { $d = Get-Compass $s['Wind Direction'] }
  New-Reading ([Math]::Floor([double]$j.lastReceived / 1000)) $w $g $d
}
function Read-Vtf {    # Ferry terminal: Environment Canada's hourly table, km/h
  $day = $null
  $raw = Get-Raw 'https://weather.gc.ca/past_conditions/index_e.html?station=vtf' @{ 'Accept-Language' = 'en-CA' }
  foreach ($row in [regex]::Matches($raw, '(?is)<tr[^>]*>(.*?)</tr>')) {
    $c = @([regex]::Matches($row.Groups[1].Value, '(?is)<t[dh][^>]*>(.*?)</t[dh]>') | ForEach-Object {
      ([Net.WebUtility]::HtmlDecode([regex]::Replace($_.Groups[1].Value, '<[^>]+>', ' ')) -replace '\s+', ' ').Trim() })
    $m = [regex]::Match(($c -join ' '), '\d{1,2} [A-Z][a-z]+ \d{4}'); if ($m.Success) { $day = $m.Value }
    if (-not $day -or $c.Count -lt 5 -or $c[0] -notmatch '(\d{1,2}:\d{2})$') { continue }
    $at = [DateTime]::ParseExact($day + ' ' + $Matches[1], 'd MMMM yyyy H:mm', $inv)
    $t = (New-Object DateTimeOffset($at, $BC)).ToUnixTimeSeconds()
    # the wind cell is the first one after conditions and the two temperatures
    $wind = $c[4]
    if ($wind -match '(?i)^calm') { New-Reading $t 0 $null $null; continue }
    if ($wind -notmatch '^(?:([NSEW]{1,3}) )?(\d+)') { continue }
    $dd = $Matches[1]; $k = [double]$Matches[2]; $g = $null
    if ($wind -match '(?i)gusts?\s+(\d+)') { $g = [double]$Matches[1] / 1.852 }
    New-Reading $t ($k / 1.852) $g $dd
  }
}
function Read-Squamish { # Squamish Windsports: May to October. Its times are local clock time written as if UTC.
  $u = 'https://squamishwindsports.com/wind-data/getmet.php?wind_src=spit&reqtime=0&reqdate=' + $now.ToOffset($BC).ToString('yyyy-MM-dd')
  $raw = Get-Raw $u @{ Referer = 'https://squamishwindsports.com/conditions/wind/' }
  if (-not $raw.Trim()) { throw 'Station is off (it runs about May to October)' }
  $j = $raw | ConvertFrom-Json
  for ($i = 0; $i -lt @($j.dt).Count; $i++) {
    if ($null -eq $j.ws[$i]) { continue }
    $d = $null; if ($null -ne $j.wd[$i]) { $d = Get-Compass $j.wd[$i] }
    New-Reading ([long]$j.dt[$i] + 7 * 3600) $j.ws[$i] $j.wg[$i] $d
  }
}

# --- what we already have ------------------------------------------------------------------------
function Read-Saved([string]$name) {
  $f = Join-Path $dir $name; if (-not (Test-Path $f)) { return $null }
  try { $t = [IO.File]::ReadAllText($f, $utf8); return $t.Substring($t.IndexOf('{'), $t.LastIndexOf('}') - $t.IndexOf('{') + 1) | ConvertFrom-Json } catch { return $null }
}
$s = [IO.File]::ReadAllText((Join-Path $dir 'spots.js'), $utf8)
$i = $s.IndexOf('[', $s.IndexOf('WG_SPOTS ='))
$spots = $s.Substring($i, $s.LastIndexOf(']') - $i + 1) | ConvertFrom-Json
$old = Read-Saved 'spot-data.js'
$out = [ordered]@{ ran = $nowS; wind = [ordered]@{}; tides = [ordered]@{}; cams = [ordered]@{}; weatherError = $null }

# --- wind ----------------------------------------------------------------------------------------
$readers = @{ jsca = 'Read-Jsca'; bbw = 'Read-Bbw'; vtf = 'Read-Vtf'; squamish = 'Read-Squamish' }
foreach ($id in ($spots | Where-Object { $_.station } | ForEach-Object { $_.station } | Select-Object -Unique)) {
  $e = [ordered]@{ error = $null; readings = @() }; $by = @{}
  if ($old -and $old.wind.$id) { foreach ($r in $old.wind.$id.readings) { $by[[long]$r.t] = $r } }
  try {
    if (-not $readers[$id]) { throw "No reader for station '$id' in Windglass-updater.ps1" }
    foreach ($r in @(& $readers[$id])) { $by[[long]$r.t] = $r }
  } catch { $e.error = $_.Exception.Message }
  $e.readings = @($by.Values | Where-Object { $_.t -gt $nowS - 48 * 3600 -and $_.t -lt $nowS + 900 } | Sort-Object { [long]$_.t })
  $out.wind[$id] = $e
}

# --- tides: Canadian Hydrographic Service predictions, a week at a time, renewed every 6 hours ---
$codes = @($spots | ForEach-Object { $_.tide; $_.tideFallback } | Where-Object { $_ } | Select-Object -Unique)
foreach ($c in $codes) {
  $o = $null; if ($old -and $old.tides.$c) { $o = $old.tides.$c }
  if ($o -and -not $Force -and @($o.v).Count -and $nowS - $o.fetched -lt 6 * 3600) { $out.tides[$c] = $o; continue }
  try {
    $base = 'https://api-iwls.dfo-mpo.gc.ca/api/v1/stations'
    $st = @(Get-Raw "$base`?code=$c" | ConvertFrom-Json | ForEach-Object { $_ })[0]
    $f = $now.AddHours(-13).ToString('yyyy-MM-ddTHH:00:00Z'); $to = $now.AddHours(-13).AddDays(7).ToString('yyyy-MM-ddTHH:00:00Z')
    $p = @(Get-Raw "$base/$($st.id)/data?time-series-code=wlp&from=$f&to=$to&resolution=FIFTEEN_MINUTES" | ConvertFrom-Json | ForEach-Object { $_ })
    if (-not $p.Count) { throw 'No predictions returned' }
    # evenly spaced, so only the start time and the heights are kept
    $t0 = [DateTimeOffset]::Parse($p[0].eventDate, $inv, [Globalization.DateTimeStyles]::AssumeUniversal).ToUnixTimeSeconds()
    $t1 = [DateTimeOffset]::Parse($p[-1].eventDate, $inv, [Globalization.DateTimeStyles]::AssumeUniversal).ToUnixTimeSeconds()
    if ($t1 - $t0 -ne ($p.Count - 1) * 900) { throw 'Predictions have gaps' }
    $out.tides[$c] = [ordered]@{ fetched = $nowS; name = $st.officialName; t0 = $t0; step = 900; v = @($p | ForEach-Object { $_.value }); error = $null }
    Start-Sleep -Milliseconds 400
  } catch {
    if ($o) { $o.error = $_.Exception.Message; $out.tides[$c] = $o } else { $out.tides[$c] = [ordered]@{ fetched = 0; v = @(); error = $_.Exception.Message } }
  }
}

# --- webcam stills embedded in a page, at most every 25 minutes ----------------------------------
$pages = @{}
if (-not (Test-Path (Join-Path $dir 'cams'))) { [void](New-Item -ItemType Directory (Join-Path $dir 'cams')) }
foreach ($cam in ($spots | ForEach-Object { $_.cams } | Where-Object { $_.grab })) {
  $k = $cam.img; $o = $null; if ($old -and $old.cams.$k) { $o = $old.cams.$k }
  if ($o -and -not $Force -and -not $o.error -and (Test-Path (Join-Path $dir $k)) -and $nowS - $o.fetched -lt 25 * 60) { $out.cams[$k] = $o; continue }
  $e = [ordered]@{ fetched = $nowS; offline = $false; error = $null }
  try {
    if ($k -notmatch '^cams/[a-z0-9-]+\.jpg$') { throw 'img must look like cams/name.jpg' }
    if (-not $pages.ContainsKey($cam.grab)) { $pages[$cam.grab] = Get-Raw $cam.grab }
    $h = $pages[$cam.grab]; $from = 0
    if ($cam.grabTitle) {
      $from = $h.IndexOf(">" + $cam.grabTitle + "<"); if ($from -lt 0) { throw 'Camera not found on its page' }
      $e.offline = [regex]::IsMatch($h, '(?is)live stream is currently\s*(<[^>]+>)?\s*offline')
    }
    $m = (New-Object regex 'data:image/jpe?g;base64,([A-Za-z0-9+/=]+)').Match($h, $from)
    if (-not $m.Success) { throw 'No picture on its page' }
    $b = [Convert]::FromBase64String($m.Groups[1].Value)
    if ($b.Length -lt 5000 -or $b[0] -ne 0xFF -or $b[1] -ne 0xD8) { throw 'Not a usable picture' }
    [IO.File]::WriteAllBytes((Join-Path $dir $k), $b)
  } catch { $e.error = $_.Exception.Message; if ($o) { $e.fetched = $o.fetched; $e.offline = $o.offline } }
  $out.cams[$k] = $e
}

# --- forecast (same request as WG.weatherUrl in js/data.js), at most every 28 minutes ------------
$wf = Join-Path $dir 'weather-data.js'
if ($Force -or -not (Test-Path $wf) -or ((Get-Date) - (Get-Item $wf).LastWriteTime).TotalMinutes -ge 28) {
  try {
    $lat = ($spots | ForEach-Object { ([double]$_.lat).ToString($inv) }) -join ','
    $lon = ($spots | ForEach-Object { ([double]$_.lon).ToString($inv) }) -join ','
    $w = Get-Raw ("https://api.open-meteo.com/v1/forecast?latitude=$lat&longitude=$lon&current=temperature_2m,weather_code,cloud_cover,precipitation,wind_speed_10m,wind_direction_10m,wind_gusts_10m" +
      '&hourly=temperature_2m,weather_code,wind_speed_10m,wind_direction_10m,wind_gusts_10m&daily=sunrise,sunset&past_days=1&forecast_days=7&wind_speed_unit=kn&timeformat=unixtime&timezone=America%2FVancouver')
    if (-not $w.TrimStart().StartsWith('[')) { throw 'Unexpected reply from Open-Meteo' }
    Save-Text 'weather-data.js' ("window.WG_WEATHER={fetched:$nowS,data:" + $w + '};')
  } catch { $out.weatherError = $_.Exception.Message }
}

Save-Text 'spot-data.js' ('window.WG_DATA=' + ($out | ConvertTo-Json -Depth 6 -Compress) + ';')
foreach ($k in $out.wind.Keys) { $r = $out.wind[$k]; "wind $k`: $(@($r.readings).Count) readings $($r.error)" }
foreach ($k in $out.tides.Keys) { "tide $k`: $(@($out.tides[$k].v).Count) points $($out.tides[$k].error)" }
foreach ($k in $out.cams.Keys) { "cam $k`: offline=$($out.cams[$k].offline) $($out.cams[$k].error)" }
if ($out.weatherError) { "forecast: $($out.weatherError)" }

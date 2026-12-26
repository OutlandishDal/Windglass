@echo off
rem Saves live wind, tides and webcam stills now, then every 10 minutes in the background.
set "HERE=%~dp0"
echo Fetching wind, tides and webcams...
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%HERE%Windglass-updater.ps1"
schtasks /Create /F /TN "Windglass spot data" /SC MINUTE /MO 10 /TR "wscript.exe \"%HERE%run-updater-hidden.vbs\"" >nul
if %errorlevel%==0 (echo Background updates every 10 minutes are on.) else (echo Could not create the scheduled task.)
echo.
pause

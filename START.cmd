@echo off
setlocal EnableExtensions DisableDelayedExpansion
cd /d "%~dp0" || exit /b 2
set "NODE_OPTIONS="
set "NODE_PATH="
set "NODEBIN=%WORKFLOW_NODE%"
if not defined NODEBIN for %%F in (node.exe) do set "NODEBIN=%%~$PATH:F"
if not defined NODEBIN goto missing
if not exist "%NODEBIN%" goto missing
"%NODEBIN%" doctor.mjs
if errorlevel 1 goto failed
"%NODEBIN%" server.mjs
if errorlevel 1 goto failed
echo Server stopped.
exit /b 0
:missing
echo Trusted 64-bit Node 24 is required. Set WORKFLOW_NODE to its absolute node.exe path.
:failed
echo Stopped. Do not change permissions or run as administrator.
pause
exit /b 2

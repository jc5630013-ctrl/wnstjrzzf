@echo off
chcp 65001 >nul
setlocal
title Restore .claude from USB

rem ==================================================================
rem  Restores the .claude folder from a USB backup onto this PC.
rem  - Looks for  X:\FRONTLINE_BACKUP\claude  (made by backup.bat)
rem    or  X:\.claude  (a manual copy).
rem  - Never deletes anything on this PC.
rem  - Never copies the login file (.credentials.json), so your current
rem    login stays as it is. Log in again if Claude Code asks.
rem  - Skips the tool-results cache.
rem  - By default only files that are NEWER on the USB are copied,
rem    so newer files on this PC are not overwritten.
rem    To force-overwrite everything, change  SET MODE=SAFE  to  SET MODE=FORCE.
rem ==================================================================

set "MODE=SAFE"
set "DEST=%USERPROFILE%\.claude"

echo.
echo  Close Claude Code and the Claude app first.
tasklist /FI "IMAGENAME eq claude.exe" 2>nul | find /I "claude.exe" >nul
if not errorlevel 1 (
  echo.
  echo  claude.exe is still running. Close it, then run this again.
  pause
  exit /b 1
)

echo.
set /p DRIVE= Enter the USB drive letter (example: D) :
set "DRIVE=%DRIVE::=%"

set "SRC="
if exist "%DRIVE%:\FRONTLINE_BACKUP\claude" set "SRC=%DRIVE%:\FRONTLINE_BACKUP\claude"
if not defined SRC if exist "%DRIVE%:\.claude" set "SRC=%DRIVE%:\.claude"
if not defined SRC (
  echo.
  echo  No .claude backup found on %DRIVE%:
  pause
  exit /b 1
)

echo.
echo  Source     : %SRC%
echo  Destination: %DEST%
echo  Mode       : %MODE%
echo.
set /p OK= Type YES to continue :
if /I not "%OK%"=="YES" (
  echo  Cancelled.
  pause
  exit /b 0
)

if not exist "%DEST%" mkdir "%DEST%"

set "OPT=/E /XD tool-results /XF .credentials.json /R:1 /W:1 /NP /NFL /NDL"
if /I "%MODE%"=="SAFE" set "OPT=%OPT% /XO"

robocopy "%SRC%" "%DEST%" %OPT%
set RC=%ERRORLEVEL%

echo.
if %RC% GEQ 8 (
  echo  Some files could not be copied. Check the messages above.
) else (
  echo  DONE. Start Claude Code. Log in again if it asks.
)
echo.
pause
endlocal

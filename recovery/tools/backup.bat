@echo off
chcp 65001 >nul
setlocal
title Frontline Backup

rem ==================================================================
rem  Frontline backup to a USB drive.
rem  Copies only new or changed files. It never deletes anything on the USB.
rem  Source 1: Desktop\frontline   (cache folders and test builds are skipped)
rem  Source 2: .claude             (login file and tool-results cache are skipped)
rem  To include test builds, delete "build" from the XD list below.
rem ==================================================================

set "SRC1=%USERPROFILE%\Desktop\frontline"
set "SRC2=%USERPROFILE%\.claude"

echo.
echo  Plug in the backup USB drive first.
set /p DRIVE= Enter the USB drive letter (example: D) :
set "DRIVE=%DRIVE::=%"
set "DEST=%DRIVE%:\FRONTLINE_BACKUP"

if not exist "%DRIVE%:\" (
  echo.
  echo  Drive %DRIVE%: was not found.
  pause
  exit /b 1
)
if not exist "%SRC1%" (
  echo.
  echo  Source folder not found: %SRC1%
  pause
  exit /b 1
)

mkdir "%DEST%" 2>nul
set "LOG=%DEST%\backup_log.txt"
echo ===== %date% %time% ===== >> "%LOG%"

echo.
echo  [1/2] Copying frontline ...
robocopy "%SRC1%" "%DEST%\frontline" /E /XD ".godot" ".mono" "bin" "obj" "build" /R:1 /W:1 /NP /NFL /NDL /LOG+:"%LOG%" /TEE
set RC1=%ERRORLEVEL%

echo.
echo  [2/2] Copying .claude ...
if exist "%SRC2%" (
  robocopy "%SRC2%" "%DEST%\claude" /E /XD "tool-results" /XF ".credentials.json" /R:1 /W:1 /NP /NFL /NDL /LOG+:"%LOG%" /TEE
  set RC2=%ERRORLEVEL%
) else (
  echo  .claude folder not found, skipped.
  set RC2=0
)

echo.
if %RC1% GEQ 8 goto :bad
if %RC2% GEQ 8 goto :bad
echo  DONE. Backup is in %DEST%
echo  Log: %LOG%
echo  Now safely eject the USB drive from the taskbar.
goto :end

:bad
echo  Some files could not be copied. See the log:
echo  %LOG%

:end
echo.
pause
endlocal

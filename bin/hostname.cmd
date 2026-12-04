@setlocal
@set "JSLIB_OUT=%TEMP%\dnsutils.%RANDOM%%RANDOM%%RANDOM%.out"
@"%SystemRoot%\System32\cscript.exe" //nologo //job:hostname "%~dp0dnsutils.wsf" %*
@set "JSLIB_RC=%ERRORLEVEL%"
@if exist "%JSLIB_OUT%" (@type "%JSLIB_OUT%"&@del "%JSLIB_OUT%" >NUL 2>NUL)
@endlocal&@exit /b %JSLIB_RC%

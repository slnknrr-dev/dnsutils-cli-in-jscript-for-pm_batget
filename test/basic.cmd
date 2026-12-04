@echo off
rem dnsutils against public DNS (1.1.1.1) and this computer. TU is the folder with the commands and X their extension.
setlocal
for /f %%h in ('call "%TU%\hostname%X%"') do if /i "%%h" == "%COMPUTERNAME%" echo ok hostname
call "%TU%\hostname%X%" -s >NUL
echo hostname -s: %errorlevel%
call "%TU%\hostname%X%" -I | findstr /r "[0-9a-f][.:]" >NUL && echo ok hostname -I
call "%TU%\dig%X%" +short one.one.one.one A @1.1.1.1 | findstr /x "1.1.1.1" >NUL && echo ok dig +short
call "%TU%\dig%X%" @1.1.1.1 one.one.one.one >"%TEMP%\dnsutils-test.txt"
findstr /c:";; ANSWER SECTION:" "%TEMP%\dnsutils-test.txt" >NUL && findstr /r /c:"^one\.one\.one\.one\. .* IN	A	1\.1\.1\.1$" "%TEMP%\dnsutils-test.txt" >NUL && echo ok dig answer
call "%TU%\dig%X%" -x 1.1.1.1 +short @1.1.1.1 | findstr /x "one.one.one.one." >NUL && echo ok dig -x
call "%TU%\host%X%" -t A one.one.one.one 1.1.1.1 | findstr /c:"one.one.one.one has address 1.1.1.1" >NUL && echo ok host
call "%TU%\host%X%" -t A one.one.one.one 1.1.1.1
call "%TU%\host%X%" banix-no-such-host.invalid 1.1.1.1 | findstr /v /b "Using Name: Address: Aliases:"
echo host nx: %errorlevel%
call "%TU%\dig%X%" @1.1.1.1 banix-no-such-host.invalid | findstr /c:"status: NXDOMAIN"
call "%TU%\host%X%" 2>&1
echo rc %errorlevel%
del "%TEMP%\dnsutils-test.txt" >NUL 2>&1

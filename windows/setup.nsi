Unicode true
Name "Кадр"
OutFile "Kadr-Setup-x64.exe"
InstallDir "$LOCALAPPDATA\Programs\KadrReader"
RequestExecutionLevel user
SetCompressor zlib
Page directory
Page instfiles
Section
SetOutPath "$INSTDIR"
File /r "runtime\*.*"
FileOpen $0 "$INSTDIR\Log.txt" a
IfErrors log_done
FileSeek $0 0 END
FileWrite $0 "Kadr 1.0.2 | installation completed$\r$\n"
FileClose $0
log_done:
WriteUninstaller "$INSTDIR\Uninstall.exe"
CreateShortcut "$DESKTOP\Кадр.lnk" "$INSTDIR\Kadr.exe"
CreateShortcut "$SMPROGRAMS\Кадр.lnk" "$INSTDIR\Kadr.exe"
WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\KadrReader" "DisplayName" "Кадр"
WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\KadrReader" "UninstallString" '"$INSTDIR\Uninstall.exe"'
SectionEnd
Section "Uninstall"
Delete "$INSTDIR\Log.txt"
Delete "$INSTDIR\Log.previous.txt"
Delete "$DESKTOP\Кадр.lnk"
Delete "$SMPROGRAMS\Кадр.lnk"
DeleteRegKey HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\KadrReader"
!include "remove.nsh"
Delete "$INSTDIR\Uninstall.exe"
RMDir "$INSTDIR"
SectionEnd

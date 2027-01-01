; The Windows installer: for this account alone, so no password is asked.
;   makensis -DAPP=<folder> -DART=<folder> -DOUT=<file> -DICON=<ico> windows.nsi
Unicode true
SetCompressor /SOLID lzma
!include MUI2.nsh
Name "Skyverse"
OutFile "${OUT}"
RequestExecutionLevel user
InstallDir "$LOCALAPPDATA\Programs\Skyverse"
InstallDirRegKey HKCU "Software\Skyverse" "Folder"
BrandingText "Skyverse"
!define MUI_ICON "${ICON}"
!define MUI_UNICON "${ICON}"
!define MUI_WELCOMEFINISHPAGE_BITMAP "${ART}/side.bmp"
!define MUI_HEADERIMAGE
!define MUI_HEADERIMAGE_BITMAP "${ART}/top.bmp"
!define MUI_HEADERIMAGE_RIGHT
!define MUI_WELCOMEPAGE_TITLE "Ready to swing?"
!define MUI_WELCOMEPAGE_TEXT "This puts Skyverse on your computer, with a shortcut on the desktop and in the Start menu.$\r$\n$\r$\nClose Skyverse first if it is open.$\r$\n$\r$\nPress Install to begin."
!define MUI_FINISHPAGE_TITLE "You are ready to fly"
!define MUI_FINISHPAGE_TEXT "Skyverse is installed. New versions arrive by themselves while you play."
!define MUI_FINISHPAGE_RUN "$INSTDIR\Skyverse.exe"
!define MUI_FINISHPAGE_RUN_TEXT "Play Skyverse now"
!insertmacro MUI_PAGE_WELCOME
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "English"
!define GONE "Software\Microsoft\Windows\CurrentVersion\Uninstall\Skyverse"
Section
  SetOutPath "$INSTDIR"
  File /r "${APP}/*"
  CreateShortcut "$DESKTOP\Skyverse.lnk" "$INSTDIR\Skyverse.exe"
  CreateShortcut "$SMPROGRAMS\Skyverse.lnk" "$INSTDIR\Skyverse.exe"
  WriteRegStr HKCU "Software\Skyverse" "Folder" "$INSTDIR"
  WriteUninstaller "$INSTDIR\Uninstall Skyverse.exe"
  WriteRegStr HKCU "${GONE}" "DisplayName" "Skyverse"
  WriteRegStr HKCU "${GONE}" "DisplayIcon" "$INSTDIR\Skyverse.exe"
  WriteRegStr HKCU "${GONE}" "UninstallString" '"$INSTDIR\Uninstall Skyverse.exe"'
  WriteRegDWORD HKCU "${GONE}" "NoModify" 1
  WriteRegDWORD HKCU "${GONE}" "NoRepair" 1
SectionEnd
Section Uninstall
  ; Only what the installer wrote, file by file, and only its own folder.
  !include "${LIST}"
  Delete "$INSTDIR\Uninstall Skyverse.exe"
  RMDir "$INSTDIR"
  Delete "$DESKTOP\Skyverse.lnk"
  Delete "$SMPROGRAMS\Skyverse.lnk"
  DeleteRegKey HKCU "Software\Skyverse"
  DeleteRegKey HKCU "${GONE}"
SectionEnd

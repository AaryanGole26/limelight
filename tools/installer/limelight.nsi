; The Limelight installer. Built by "npm run installer". For the current user only, so it needs no administrator.
Unicode true
ManifestDPIAware true
SetCompressor /SOLID lzma
RequestExecutionLevel user
!include MUI2.nsh
!define KEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\Limelight"
!define RUNKEY "Software\Microsoft\Windows\CurrentVersion\Run"

Name "Limelight"
OutFile "${OUT}"
InstallDir "$LOCALAPPDATA\Programs\Limelight"
InstallDirRegKey HKCU "${KEY}" "InstallLocation"
BrandingText "Limelight ${VERSION} by Snib.bits"
VIProductVersion "${VERSION}.0"
VIAddVersionKey ProductName "Limelight"
VIAddVersionKey CompanyName "Snib.bits"
VIAddVersionKey LegalCopyright "Copyright © 2026 Snib.bits"
VIAddVersionKey FileDescription "Limelight Setup"
VIAddVersionKey FileVersion "${VERSION}"
VIAddVersionKey ProductVersion "${VERSION}"

!define MUI_ICON "${ROOT}/assets/icon.ico"
!define MUI_UNICON "${ROOT}/assets/icon.ico"
!define MUI_HEADERIMAGE
!define MUI_HEADERIMAGE_RIGHT
!define MUI_HEADERIMAGE_BITMAP "${ROOT}/tools/installer/head.bmp"
!define MUI_HEADERIMAGE_UNBITMAP "${ROOT}/tools/installer/head.bmp"
!define MUI_WELCOMEFINISHPAGE_BITMAP "${ROOT}/tools/installer/side.bmp"
!define MUI_WELCOMEPAGE_TITLE "Limelight ${VERSION}"
!define MUI_WELCOMEPAGE_TEXT "Lyrics, light and moving covers for whatever you're playing.$\r$\n$\r$\nIf Limelight is open, Setup closes it first. Your settings, saved lyrics and covers are kept.$\r$\n$\r$\nChoose Next to continue."
!define MUI_FINISHPAGE_TITLE "Limelight is ready"
!define MUI_FINISHPAGE_TEXT "Play a song to see it. Limelight stays in the tray, next to the clock."
!define MUI_FINISHPAGE_RUN "$INSTDIR\Limelight.exe"
!define MUI_FINISHPAGE_RUN_TEXT "Open Limelight"
!define MUI_FINISHPAGE_SHOWREADME ""
!define MUI_FINISHPAGE_SHOWREADME_TEXT "Add a shortcut to the desktop"
!define MUI_FINISHPAGE_SHOWREADME_FUNCTION DesktopShortcut
!define MUI_FINISHPAGE_SHOWREADME_NOTCHECKED
!define MUI_FINISHPAGE_NOREBOOTSUPPORT
!insertmacro MUI_PAGE_WELCOME
!insertmacro MUI_PAGE_DIRECTORY
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "English"

; Ask Limelight to close, so it can save and hand the Windows screensaver back. Copies from before 0.9.3
; don't know the question, and a copy unpacked from a zip may run from another folder: those are ended.
!macro CLOSE
  ReadRegStr $0 HKCU "${KEY}" "DisplayVersion"
  ${If} $0 != ""
  ${AndIf} ${FileExists} "$INSTDIR\Limelight.exe"
    Exec '"$INSTDIR\Limelight.exe" --quit'
    Sleep 2500
  ${EndIf}
  nsExec::Exec '"$SYSDIR\taskkill.exe" /F /T /IM Limelight.exe'
  Pop $0
  ${If} $0 == 0
    Sleep 900
  ${EndIf}
!macroend

Function DesktopShortcut
  CreateShortcut "$DESKTOP\Limelight.lnk" "$INSTDIR\Limelight.exe"
FunctionEnd

Section "Limelight"
  SetDetailsPrint both
  DetailPrint "Closing Limelight if it is open"
  !insertmacro CLOSE
  ; The program's own files are replaced as a whole, so nothing old is left behind. Settings live elsewhere.
  RMDir /r "$INSTDIR\resources\app"
  SetOutPath "$INSTDIR"
  DetailPrint "Copying files"
  SetDetailsPrint none
  File /r "${SRC}/*.*"
  SetDetailsPrint both
  WriteUninstaller "$INSTDIR\Uninstall Limelight.exe"
  CreateShortcut "$SMPROGRAMS\Limelight.lnk" "$INSTDIR\Limelight.exe"
  WriteRegStr HKCU "${KEY}" "DisplayName" "Limelight"
  WriteRegStr HKCU "${KEY}" "DisplayVersion" "${VERSION}"
  WriteRegStr HKCU "${KEY}" "Publisher" "Snib.bits"
  WriteRegStr HKCU "${KEY}" "DisplayIcon" "$INSTDIR\Limelight.exe"
  WriteRegStr HKCU "${KEY}" "InstallLocation" "$INSTDIR"
  WriteRegStr HKCU "${KEY}" "UninstallString" '"$INSTDIR\Uninstall Limelight.exe"'
  WriteRegStr HKCU "${KEY}" "QuietUninstallString" '"$INSTDIR\Uninstall Limelight.exe" /S'
  WriteRegDWORD HKCU "${KEY}" "EstimatedSize" ${SIZE}
  WriteRegDWORD HKCU "${KEY}" "NoModify" 1
  WriteRegDWORD HKCU "${KEY}" "NoRepair" 1
SectionEnd

Section "Uninstall"
  !insertmacro CLOSE
  ; Only what Setup put there is removed, in case the folder holds something of yours.
  !include "${LIST}"
  Delete "$INSTDIR\Uninstall Limelight.exe"
  RMDir "$INSTDIR"
  Delete "$SMPROGRAMS\Limelight.lnk"
  Delete "$DESKTOP\Limelight.lnk"
  DeleteRegValue HKCU "${RUNKEY}" "electron.app.Limelight"
  DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Explorer\StartupApproved\Run" "electron.app.Limelight"
  DeleteRegKey HKCU "${KEY}"
  MessageBox MB_YESNO|MB_ICONQUESTION|MB_DEFBUTTON2 "Also remove your Limelight settings, saved lyrics and covers?" /SD IDNO IDNO keep
    RMDir /r "$APPDATA\Limelight"
  keep:
SectionEnd

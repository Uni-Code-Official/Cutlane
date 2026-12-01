!include nsDialogs.nsh

Var CutlaneSetupDialog
Var CutlanePath
Var CutlaneLocationLabel
Var CutlaneBrowse
Var CutlaneOptions
Var CutlaneShortcut
Var CutlaneShortcutState
Var CutlaneOptionsOpen
Var CutlaneProgress
Var CutlaneResources
Var CutlaneFilesWritten

!macro CutlaneReport percentage
  ${If} $CutlaneProgress != ""
    Push $R9
    ClearErrors
    FileOpen $R9 "$CutlaneProgress" a
    ${IfNot} ${Errors}
      FileSeek $R9 0 END
      FileWrite $R9 "${percentage}$\r$\n"
      FileClose $R9
    ${EndIf}
    Pop $R9
  ${EndIf}
!macroend

Function CutlaneSetupPage
  Call SkipIfPassive
  nsDialogs::Create 1018
  Pop $CutlaneSetupDialog
  ${If} $CutlaneSetupDialog == error
    Abort
  ${EndIf}
  !insertmacro MUI_HEADER_TEXT "Cutlane Setup" "Install the desktop video editor"
  SetCtlColors $CutlaneSetupDialog "" 1C242D

  ${NSD_CreateLabel} 12u 8u 92% 26u "Cutlane"
  Pop $0
  CreateFont $1 "Segoe UI" 22 650
  SendMessage $0 ${WM_SETFONT} $1 1
  SetCtlColors $0 9CECD5 transparent

  ${NSD_CreateLabel} 13u 39u 90% 16u "Video, color, and still images."
  Pop $0
  SetCtlColors $0 E3EEF4 transparent

  ${NSD_CreateButton} 13u 63u 128u 23u "Installation options"
  Pop $CutlaneOptions
  ${NSD_OnClick} $CutlaneOptions CutlaneToggleOptions

  ${NSD_CreateLabel} 13u 98u 93% 10u "Install location"
  Pop $CutlaneLocationLabel
  SetCtlColors $CutlaneLocationLabel C3D4DF transparent

  ${NSD_CreateText} 13u 111u 68% 14u "$INSTDIR"
  Pop $CutlanePath
  SetCtlColors $CutlanePath EFF5F7 303B46

  ${NSD_CreateBrowseButton} 76% 110u 19% 15u "Browse..."
  Pop $CutlaneBrowse
  ${NSD_OnClick} $CutlaneBrowse CutlaneBrowseFolder

  ${NSD_CreateCheckbox} 13u 134u 90% 13u "Add a desktop shortcut"
  Pop $CutlaneShortcut
  SetCtlColors $CutlaneShortcut E3EEF4 transparent
  ${NSD_SetState} $CutlaneShortcut $CutlaneShortcutState

  Call CutlaneShowOptions

  GetDlgItem $0 $HWNDPARENT 1
  SendMessage $0 ${WM_SETTEXT} 0 "STR:Install Cutlane"
  nsDialogs::Show
FunctionEnd

Function CutlaneToggleOptions
  Pop $0
  IntOp $CutlaneOptionsOpen $CutlaneOptionsOpen ^ 1
  Call CutlaneShowOptions
FunctionEnd

Function CutlaneShowOptions
  ${If} $CutlaneOptionsOpen == 1
    StrCpy $0 ${SW_SHOW}
    ${NSD_SetText} $CutlaneOptions "Hide installation options"
  ${Else}
    StrCpy $0 ${SW_HIDE}
    ${NSD_SetText} $CutlaneOptions "Installation options"
  ${EndIf}
  ShowWindow $CutlaneLocationLabel $0
  ShowWindow $CutlanePath $0
  ShowWindow $CutlaneBrowse $0
  ShowWindow $CutlaneShortcut $0
FunctionEnd

Function CutlaneBrowseFolder
  Pop $0
  ${NSD_GetText} $CutlanePath $0
  nsDialogs::SelectFolderDialog "Choose the Cutlane install folder" "$0"
  Pop $0
  ${If} $0 != error
    ${NSD_SetText} $CutlanePath $0
  ${EndIf}
FunctionEnd

Function CutlaneSetupLeave
  ${NSD_GetText} $CutlanePath $0
  ${NSD_GetState} $CutlaneShortcut $CutlaneShortcutState
  ${GetRoot} "$0" $1
  ${If} $1 == ""
  ${OrIf} $0 == "$1"
  ${OrIf} $0 == "$1\"
    MessageBox MB_OK|MB_ICONEXCLAMATION "Choose a folder on a local drive for Cutlane."
    Abort
  ${EndIf}
  StrCpy $INSTDIR $0
FunctionEnd

Function CutlaneShowProgress
  FindWindow $0 "#32770" "" $HWNDPARENT
  GetDlgItem $1 $0 1004
  ; PBM_SETBARCOLOR and PBM_SETBKCOLOR. Themes can use their system progress colors.
  SendMessage $1 0x0409 0 0x00BEC96D
  SendMessage $1 0x2001 0 0x00323A44
FunctionEnd

#ifndef AppVersion
  #error AppVersion is required
#endif
#ifndef AppNumericVersion
  #define AppNumericVersion "0.0.0.0"
#endif
#ifndef StageDir
  #error StageDir is required
#endif
#ifndef OutputDir
  #error OutputDir is required
#endif
#ifndef OutputBaseName
  #error OutputBaseName is required
#endif
#ifndef RepoRoot
  #error RepoRoot is required
#endif

[Setup]
AppId={{8E6F2B4D-9C31-4F7A-B51E-2D84C709A1F3}
AppName=AGY+
AppVersion={#AppVersion}
AppVerName=AGY+ {#AppVersion}
AppPublisher=Ksss988
AppPublisherURL=https://github.com/Ksss988/agy-plus
AppSupportURL=https://github.com/Ksss988/agy-plus/issues
AppUpdatesURL=https://github.com/Ksss988/agy-plus/releases
VersionInfoVersion={#AppNumericVersion}
VersionInfoCompany=Ksss988
VersionInfoDescription=AGY+ Setup Installer
VersionInfoProductName=AGY+
VersionInfoProductVersion={#AppVersion}
DefaultDirName={localappdata}\Programs\AGYPlus
DisableProgramGroupPage=yes
PrivilegesRequired=lowest
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
WizardStyle=modern
SetupIconFile={#RepoRoot}\assets\agy-plus.ico
UninstallDisplayIcon={app}\AGYPlus.exe
UninstallDisplayName=AGY+
LicenseFile={#RepoRoot}\LICENSE
Compression=lzma2/max
SolidCompression=yes
OutputDir={#OutputDir}
OutputBaseFilename={#OutputBaseName}
CloseApplications=no
RestartApplications=no
CreateUninstallRegKey=not IsTestMode

[Languages]
Name: "chinesesimplified"; MessagesFile: "ChineseSimplified.isl"
Name: "english"; MessagesFile: "compiler:Default.isl"

[CustomMessages]
english.AutostartTask=Start AGY+ companion silently at Windows login
chinesesimplified.AutostartTask=开机后台静默随行启动 AGY+
english.PatchShortcutTask=Protect Antigravity shortcuts for AGY+ & auto-heal after client updates (Recommended)
chinesesimplified.PatchShortcutTask=保护官方 Antigravity 快捷方式启动参数并在客户端更新后自动修复（推荐）
english.RemoveConfigPrompt=Do you also want to delete local configuration and the encrypted multi-account vault (config/)?
chinesesimplified.RemoveConfigPrompt=是否同时删除本地配置与加密多账号保险库（config/）？

[Tasks]
Name: "desktopicon"; Description: "{cm:CreateDesktopIcon}"
Name: "patchshortcut"; Description: "{cm:PatchShortcutTask}"
Name: "autostart"; Description: "{cm:AutostartTask}"; Flags: unchecked

[InstallDelete]
Type: files; Name: "{app}\bin\*.js"
Type: files; Name: "{app}\src\bridge\*.js"
Type: files; Name: "{app}\src\core\*.js"
Type: files; Name: "{app}\src\injector\*.js"
Type: files; Name: "{app}\src\injector\modules\*.js"
Type: files; Name: "{app}\scripts\*.js"
Type: files; Name: "{app}\AGYPlus.exe.old*"

[UninstallDelete]
Type: files; Name: "{app}\AGYPlus.exe.old*"
Type: filesandordirs; Name: "{app}\dist"

[Files]
Source: "{#StageDir}\*"; DestDir: "{app}"; Flags: ignoreversion recursesubdirs createallsubdirs

[Icons]
Name: "{userprograms}\AGY+"; Filename: "{app}\AGYPlus.exe"; WorkingDir: "{app}"; IconFilename: "{app}\assets\agy-plus.ico"; Check: not IsTestMode
Name: "{userdesktop}\AGY+"; Filename: "{app}\AGYPlus.exe"; WorkingDir: "{app}"; IconFilename: "{app}\assets\agy-plus.ico"; Tasks: desktopicon; Check: not IsTestMode

[Registry]
Root: HKCU; Subkey: "Software\Microsoft\Windows\CurrentVersion\Run"; ValueType: string; ValueName: "AGYPlus"; ValueData: """{app}\AGYPlus.exe"" spawn-daemon --no-dialog"; Tasks: autostart; Check: not IsTestMode; Flags: uninsdeletevalue

[Run]
Filename: "{app}\AGYPlus.exe"; Parameters: "patch-shortcut --enable-auto-heal --no-dialog"; WorkingDir: "{app}"; Flags: runhidden waituntilterminated; Tasks: patchshortcut; Check: not IsTestMode
Filename: "{app}\AGYPlus.exe"; Description: "{cm:LaunchProgram,AGY+}"; WorkingDir: "{app}"; Flags: nowait postinstall skipifsilent; Check: not IsTestMode

[UninstallRun]
Filename: "{app}\AGYPlus.exe"; Parameters: "off --no-dialog"; WorkingDir: "{app}"; Flags: runhidden waituntilterminated; RunOnceId: "StopAgyPlusHooks"; Check: not IsTestMode
Filename: "{app}\AGYPlus.exe"; Parameters: "stop --no-dialog"; WorkingDir: "{app}"; Flags: runhidden waituntilterminated; RunOnceId: "StopAgyPlusBridge"; Check: not IsTestMode

[Code]
var
  AutostartPrechecked: Boolean;

function IsTestMode(): Boolean;
begin
  Result := ExpandConstant('{param:TESTMODE|0}') = '1';
end;

procedure InitializeWizard();
begin
  AutostartPrechecked := False;
end;

procedure CurPageChanged(CurPageID: Integer);
var
  I: Integer;
begin
  if (CurPageID = wpSelectTasks) and (not AutostartPrechecked) then
  begin
    AutostartPrechecked := True;
    if (not IsTestMode()) and RegValueExists(HKEY_CURRENT_USER, 'Software\Microsoft\Windows\CurrentVersion\Run', 'AGYPlus') then
    begin
      for I := 0 to WizardForm.TasksList.Items.Count - 1 do
      begin
        if WizardForm.TasksList.Items[I] = CustomMessage('AutostartTask') then
        begin
          WizardForm.TasksList.Checked[I] := True;
          Break;
        end;
      end;
    end;
  end;
end;

function PrepareToInstall(var NeedsRestart: Boolean): String;
var
  ExePath: String;
  ResultCode: Integer;
begin
  Result := '';
  if not IsTestMode() then
  begin
    ExePath := ExpandConstant('{app}\AGYPlus.exe');
    if FileExists(ExePath) then
    begin
      Exec(ExePath, 'stop --no-dialog', ExpandConstant('{app}'), SW_HIDE, ewWaitUntilTerminated, ResultCode);
      Sleep(300);
    end;
  end;
end;

procedure CurUninstallStepChanged(CurUninstallStep: TUninstallStep);
var
  RunVal: String;
  AppExe: String;
  ConfigDir: String;
begin
  if CurUninstallStep = usUninstall then
  begin
    if not IsTestMode() then
    begin
      if RegQueryStringValue(HKEY_CURRENT_USER, 'Software\Microsoft\Windows\CurrentVersion\Run', 'AGYPlus', RunVal) then
      begin
        AppExe := Lowercase(ExpandConstant('{app}\AGYPlus.exe'));
        if Pos(AppExe, Lowercase(RunVal)) > 0 then
        begin
          RegDeleteValue(HKEY_CURRENT_USER, 'Software\Microsoft\Windows\CurrentVersion\Run', 'AGYPlus');
        end;
      end;
    end;
    ConfigDir := ExpandConstant('{app}\config');
    if DirExists(ConfigDir) then
    begin
      if ExpandConstant('{param:PURGECONFIG|0}') = '1' then
      begin
        DelTree(ConfigDir, True, True, True);
      end
      else if (not UninstallSilent()) and (SuppressibleMsgBox(CustomMessage('RemoveConfigPrompt'), mbConfirmation, MB_YESNO or MB_DEFBUTTON2, IDNO) = IDYES) then
      begin
        DelTree(ConfigDir, True, True, True);
      end;
    end;
  end;
end;

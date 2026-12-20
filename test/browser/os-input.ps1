# Real OS mouse input for the browser tests (opt-in via --os-input), Windows only.
# Runs as one long-lived process: start it BEFORE the popup opens (spawning processes
# while the popup is open can take focus away and close it). Reads one command per line
# from stdin and answers one line on stdout:
#   focus                 bring the test Firefox (TargetPid) to the foreground (no synthetic keys)
#   probe   X Y           report owner/class of the window at X,Y (no input)
#   hover   X Y           move the pointer to X,Y and leave it there
#   click   X Y           left click at X,Y in the popup panel, then restore the pointer
#   wheel   X Y DELTA     mouse wheel at X,Y in the popup panel, then restore the pointer
#   toolbar X Y           left click at X,Y in the main window (the extension's toolbar button)
#   drag    X Y DX DY     press at X,Y in the popup panel, move by DX,DY in 10 steps, release
#   key     VK            press and release one virtual key (e.g. 32 = Space) in the foreground window
#   button  NAME          screen rectangle of a button of TargetPid whose UI Automation name starts
#                         with NAME (no input; used to find a pinned toolbar button)
# Pointer actions are refused unless the window at X,Y belongs to TargetPid AND has the
# expected class: popup panel (MozillaDropShadowWindowClass), or the main browser window
# (MozillaWindowClass) for 'toolbar'; with -Family chromium both are Chrome_WidgetWin_1.
# 'key' is refused unless the foreground window belongs to TargetPid. Other applications never
# receive input.
param([Parameter(Mandatory)][int]$TargetPid, [ValidateSet('firefox', 'chromium')][string]$Family = 'firefox')

Add-Type @"
using System;
using System.Runtime.InteropServices;
public static class CtaInput {
  [StructLayout(LayoutKind.Sequential)] public struct POINT { public int X; public int Y; }
  [DllImport("user32.dll")] public static extern bool SetProcessDPIAware();
  [DllImport("user32.dll")] public static extern bool SetCursorPos(int x, int y);
  [DllImport("user32.dll")] public static extern bool GetCursorPos(out POINT p);
  [DllImport("user32.dll")] public static extern IntPtr WindowFromPoint(POINT p);
  [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr h, out uint pid);
  [DllImport("user32.dll")] public static extern void mouse_event(uint flags, int dx, int dy, int data, UIntPtr extra);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern int GetClassName(IntPtr h, System.Text.StringBuilder s, int n);
  [DllImport("user32.dll")] public static extern IntPtr GetAncestor(IntPtr h, uint flags);
  [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
  [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr h);
  [DllImport("user32.dll")] public static extern bool BringWindowToTop(IntPtr h);
  [DllImport("user32.dll")] public static extern bool AttachThreadInput(uint a, uint b, bool attach);
  [DllImport("kernel32.dll")] public static extern uint GetCurrentThreadId();
  [DllImport("user32.dll")] public static extern void keybd_event(byte vk, byte scan, uint flags, UIntPtr extra);
}
"@
[CtaInput]::SetProcessDPIAware() | Out-Null

function Invoke-Focus {
  $main = (Get-Process -Id $TargetPid -ErrorAction SilentlyContinue).MainWindowHandle
  # Edge hands over from the spawned launcher: that PID has no window. Pass the browser PID.
  if (-not $main -or $main -eq [IntPtr]::Zero) { return "NO-WINDOW pid=$TargetPid" }
  $fgPid = [uint32]0
  $fgThread = [CtaInput]::GetWindowThreadProcessId([CtaInput]::GetForegroundWindow(), [ref]$fgPid)
  $me = [CtaInput]::GetCurrentThreadId()
  [CtaInput]::AttachThreadInput($me, $fgThread, $true) | Out-Null
  [CtaInput]::BringWindowToTop($main) | Out-Null
  [CtaInput]::SetForegroundWindow($main) | Out-Null
  [CtaInput]::AttachThreadInput($me, $fgThread, $false) | Out-Null
  $nowPid = [uint32]0
  [CtaInput]::GetWindowThreadProcessId([CtaInput]::GetForegroundWindow(), [ref]$nowPid) | Out-Null
  if ($nowPid -eq $TargetPid) { 'OK' } else { "FOCUS-FAILED foreground=$nowPid" }
}

function Invoke-Pointer([string]$Action, [int]$X, [int]$Y, [int]$Delta, [int]$DX = 0, [int]$DY = 0) {
  $p = New-Object CtaInput+POINT
  $p.X = $X; $p.Y = $Y
  $hwnd = [CtaInput]::WindowFromPoint($p)
  $owner = [uint32]0
  [CtaInput]::GetWindowThreadProcessId($hwnd, [ref]$owner) | Out-Null
  $cls = New-Object System.Text.StringBuilder 256
  [CtaInput]::GetClassName([CtaInput]::GetAncestor($hwnd, 2), $cls, 256) | Out-Null # GA_ROOT
  if ($Action -eq 'probe') { return "PROBE owner=$owner class=$cls" }
  if ($owner -ne $TargetPid) { return "REFUSED window-owner=$owner" }
  $wantClass = if ($Family -eq 'chromium') { 'Chrome_WidgetWin_1' } elseif ($Action -eq 'toolbar') { 'MozillaWindowClass' } else { 'MozillaDropShadowWindowClass' }
  if ("$cls" -ne $wantClass) { return "REFUSED class=$cls" }

  $old = New-Object CtaInput+POINT
  [CtaInput]::GetCursorPos([ref]$old) | Out-Null
  [CtaInput]::SetCursorPos($X, $Y) | Out-Null
  Start-Sleep -Milliseconds 60
  switch ($Action) {
    { $_ -in 'click', 'toolbar' } { [CtaInput]::mouse_event(0x0002, 0, 0, 0, [UIntPtr]::Zero); [CtaInput]::mouse_event(0x0004, 0, 0, 0, [UIntPtr]::Zero) }
    'wheel' { [CtaInput]::mouse_event(0x0800, 0, 0, $Delta, [UIntPtr]::Zero) }
    'drag' {
      [CtaInput]::mouse_event(0x0002, 0, 0, 0, [UIntPtr]::Zero)
      for ($i = 1; $i -le 10; $i++) { Start-Sleep -Milliseconds 40; [CtaInput]::SetCursorPos($X + [int]($DX * $i / 10), $Y + [int]($DY * $i / 10)) | Out-Null }
      Start-Sleep -Milliseconds 80
      [CtaInput]::mouse_event(0x0004, 0, 0, 0, [UIntPtr]::Zero)
    }
  }
  Start-Sleep -Milliseconds 60
  if ($Action -in 'click', 'wheel', 'drag') { [CtaInput]::SetCursorPos($old.X, $old.Y) | Out-Null }
  'OK'
}

function Invoke-Key([int]$Vk) {
  $fgPid = [uint32]0
  [CtaInput]::GetWindowThreadProcessId([CtaInput]::GetForegroundWindow(), [ref]$fgPid) | Out-Null
  if ($fgPid -ne $TargetPid) { return "REFUSED foreground=$fgPid" }
  [CtaInput]::keybd_event([byte]$Vk, 0, 0, [UIntPtr]::Zero)
  Start-Sleep -Milliseconds 40
  [CtaInput]::keybd_event([byte]$Vk, 0, 2, [UIntPtr]::Zero) # KEYEVENTF_KEYUP
  'OK'
}

function Find-Button([string]$Name) {
  Add-Type -AssemblyName UIAutomationClient, UIAutomationTypes
  $A = [System.Windows.Automation.AutomationElement]
  $cond = New-Object System.Windows.Automation.AndCondition(
    (New-Object System.Windows.Automation.PropertyCondition($A::ProcessIdProperty, $TargetPid)),
    (New-Object System.Windows.Automation.PropertyCondition($A::ControlTypeProperty, [System.Windows.Automation.ControlType]::Button)))
  foreach ($w in $A::RootElement.FindAll([System.Windows.Automation.TreeScope]::Children,
      (New-Object System.Windows.Automation.PropertyCondition($A::ProcessIdProperty, $TargetPid)))) {
    foreach ($b in $w.FindAll([System.Windows.Automation.TreeScope]::Descendants, $cond)) {
      if ($b.Current.Name.StartsWith($Name)) {
        $r = $b.Current.BoundingRectangle
        return "BUTTON $([int]($r.X + $r.Width / 2)) $([int]($r.Y + $r.Height / 2)) $([int]$r.Width) $([int]$r.Height) name=$($b.Current.Name)"
      }
    }
  }
  'NOT-FOUND'
}

[Console]::Out.WriteLine('READY')
while ($null -ne ($line = [Console]::In.ReadLine())) {
  $a = $line.Trim() -split '\s+'
  if (-not $a[0]) { continue }
  if ($a[0] -eq 'quit') { break }
  try {
    if ($a[0] -eq 'focus') { $r = Invoke-Focus }
    elseif ($a[0] -eq 'key') { $r = Invoke-Key ([int]$a[1]) }
    elseif ($a[0] -eq 'button') { $r = Find-Button (($line.Trim() -split '\s+', 2)[1]) }
    elseif ($a[0] -eq 'drag') { $r = Invoke-Pointer 'drag' ([int]$a[1]) ([int]$a[2]) 0 ([int]$a[3]) ([int]$a[4]) }
    elseif ($a[0] -in 'probe', 'hover', 'click', 'wheel', 'toolbar') {
      $delta = if ($a.Count -gt 3) { [int]$a[3] } else { 0 } # Windows PowerShell 5.1: no ?? operator
      $r = Invoke-Pointer $a[0] ([int]$a[1]) ([int]$a[2]) $delta
    } else { $r = "ERROR unknown action" }
  } catch { $r = "ERROR $($_.Exception.Message)" }
  [Console]::Out.WriteLine($r)
}

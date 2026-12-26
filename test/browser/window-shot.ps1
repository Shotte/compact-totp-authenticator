# Captures one browser window (with its open popup) from the screen, by process id. Test tooling, visible runs only.
# Without -Out: puts the window on top (a popup opened later is then above it) and reports its size. Nothing is saved when any other program's window is in the picture.
param([int]$ProcessId, [string]$Out)
$ErrorActionPreference = "Stop"
Add-Type -AssemblyName System.Drawing
Add-Type @"
using System; using System.Runtime.InteropServices;
public static class W {
  public struct R { public int L, T, Rt, B; }
  public struct P { public int X, Y; }
  delegate bool Cb(IntPtr h, IntPtr l);
  [DllImport("user32.dll")] public static extern bool SetProcessDPIAware();
  [DllImport("dwmapi.dll")] public static extern int DwmGetWindowAttribute(IntPtr h, int a, out R r, int s);
  [DllImport("user32.dll")] static extern bool EnumWindows(Cb c, IntPtr l);
  [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr h);
  [DllImport("user32.dll")] static extern bool IsIconic(IntPtr h);
  [DllImport("user32.dll")] static extern IntPtr GetWindow(IntPtr h, uint c);
  [DllImport("user32.dll")] static extern IntPtr GetAncestor(IntPtr h, uint f);
  [DllImport("user32.dll")] static extern IntPtr WindowFromPoint(P p);
  [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr h, out uint p);
  [DllImport("user32.dll")] public static extern bool SetWindowPos(IntPtr h, IntPtr a, int x, int y, int w, int t, uint f);
  static uint Pid(IntPtr h) { uint p; GetWindowThreadProcessId(h, out p); return p; }
  // The process's front window that is neither owned (a popup) nor minimized.
  public static IntPtr Front(uint pid) {
    IntPtr found = IntPtr.Zero;
    EnumWindows((h, l) => { R r; if (Pid(h) != pid || !IsWindowVisible(h) || IsIconic(h) || GetWindow(h, 4) != IntPtr.Zero) return true;
      if (DwmGetWindowAttribute(h, 9, out r, 16) != 0 || r.Rt - r.L < 300 || r.B - r.T < 300) return true; found = h; return false; }, IntPtr.Zero);
    return found; }
  // Process id of the first other window in the rectangle, 0 if there is none.
  public static uint Other(R r, uint pid) {
    for (int y = r.T + 8; y < r.B - 7; y += 8) for (int x = r.L + 8; x < r.Rt - 7; x += 8) {
      uint o = Pid(GetAncestor(WindowFromPoint(new P { X = x, Y = y }), 2)); if (o != pid) return o; }
    return 0; }
}
"@
[void][W]::SetProcessDPIAware()
$h = [W]::Front($ProcessId)
$r = New-Object W+R
if ($h -eq [IntPtr]::Zero -or [W]::DwmGetWindowAttribute($h, 9, [ref]$r, 16) -ne 0) { throw "no window" }
$w = $r.Rt - $r.L; $t = $r.B - $r.T
function Assert-OnlyOurs { $o = [W]::Other($r, $ProcessId); if ($o) { throw "another window is in the picture: $((Get-Process -Id $o).ProcessName)" } }
$keep = 0x13 # no move, no resize, no activation
if (-not $Out) { [void][W]::SetWindowPos($h, [IntPtr](-1), 0, 0, 0, 0, $keep) }
else {
  try {
    Assert-OnlyOurs
    $b = New-Object Drawing.Bitmap $w, $t
    $g = [Drawing.Graphics]::FromImage($b)
    $g.CopyFromScreen($r.L, $r.T, 0, 0, $b.Size)
    Assert-OnlyOurs
    $b.Save($Out, [Drawing.Imaging.ImageFormat]::Png)
  } finally { [void][W]::SetWindowPos($h, [IntPtr](-2), 0, 0, 0, 0, $keep) }
}
"$w $t"

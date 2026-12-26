# Captures one window (with its open popup) from the screen, by process id. Test tooling, visible runs only.
param([int]$ProcessId, [string]$Out)
Add-Type -AssemblyName System.Drawing
Add-Type @"
using System; using System.Runtime.InteropServices;
public static class W { public struct R { public int L, T, Rt, B; }
[DllImport("user32.dll")] public static extern bool SetProcessDPIAware();
[DllImport("dwmapi.dll")] public static extern int DwmGetWindowAttribute(IntPtr h, int a, out R r, int s); }
"@
[void][W]::SetProcessDPIAware()
$h = (Get-Process -Id $ProcessId).MainWindowHandle
$r = New-Object W+R
if ([W]::DwmGetWindowAttribute($h, 9, [ref]$r, 16) -ne 0) { throw "no window" }
$w = $r.Rt - $r.L; $t = $r.B - $r.T
if ($Out) {
  $b = New-Object Drawing.Bitmap $w, $t
  $g = [Drawing.Graphics]::FromImage($b)
  $g.CopyFromScreen($r.L, $r.T, 0, 0, $b.Size)
  $b.Save($Out, [Drawing.Imaging.ImageFormat]::Png)
}
"$w $t"

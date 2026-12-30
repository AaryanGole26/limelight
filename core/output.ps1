# The volume and the sound output of this PC. Reads one command per line and answers "ok", "ok<tab>{json}" or "error ...".
#   state | volume<tab>0.42 | mute<tab>1 | use<tab>device id
param([switch]$Check)
$ErrorActionPreference = 'Stop'
$code = @'
using System; using System.Text; using System.Globalization; using System.Collections.Generic; using System.Runtime.InteropServices;
namespace Limelight {
  [StructLayout(LayoutKind.Sequential)] public struct Key { public Guid Set; public int Id; public Key(string set, int id) { Set = new Guid(set); Id = id; } }
  [StructLayout(LayoutKind.Sequential)] public struct Value { public ushort Type; public ushort A; public ushort B; public ushort C; public IntPtr Data; public IntPtr More; }
  [ComImport, Guid("886D8EEB-8CF2-4446-8D02-CDBA1DBDCF99"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)] interface IStore {
    [PreserveSig] int GetCount(out int n); [PreserveSig] int GetAt(int i, out Key key); [PreserveSig] int GetValue(ref Key key, out Value value); }
  [ComImport, Guid("D666063F-1587-4E43-81F1-B948E807363F"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)] interface IDevice {
    [PreserveSig] int Activate(ref Guid what, int context, IntPtr options, [MarshalAs(UnmanagedType.IUnknown)] out object made); [PreserveSig] int OpenPropertyStore(int access, out IStore store); [PreserveSig] int GetId([MarshalAs(UnmanagedType.LPWStr)] out string id); [PreserveSig] int GetState(out int state); }
  [ComImport, Guid("0BD7A1BE-7A1A-44DB-8397-CC5392387B5E"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)] interface IDevices { [PreserveSig] int GetCount(out int n); [PreserveSig] int Item(int i, out IDevice device); }
  [ComImport, Guid("A95664D2-9614-4F35-A746-DE8DB63617E6"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)] interface IEnumerator {
    [PreserveSig] int EnumAudioEndpoints(int flow, int states, out IDevices devices); [PreserveSig] int GetDefaultAudioEndpoint(int flow, int role, out IDevice device); }
  [ComImport, Guid("5CDF2C82-841E-4546-9722-0CF74078229A"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)] interface IVolume {
    [PreserveSig] int Register(IntPtr p); [PreserveSig] int Unregister(IntPtr p); [PreserveSig] int GetChannelCount(out int n);
    [PreserveSig] int SetLevel(float db, ref Guid who); [PreserveSig] int SetScalar(float v, ref Guid who); [PreserveSig] int GetLevel(out float db); [PreserveSig] int GetScalar(out float v);
    [PreserveSig] int SetChannelLevel(int c, float db, ref Guid who); [PreserveSig] int SetChannelScalar(int c, float v, ref Guid who); [PreserveSig] int GetChannelLevel(int c, out float db); [PreserveSig] int GetChannelScalar(int c, out float v);
    [PreserveSig] int SetMute([MarshalAs(UnmanagedType.Bool)] bool on, ref Guid who); [PreserveSig] int GetMute([MarshalAs(UnmanagedType.Bool)] out bool on); }
  // How the Sound page of Windows itself chooses the output. Only the last call is used; the others hold its place.
  [ComImport, Guid("F8679F50-850A-41CF-9C72-430F290290C8"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)] interface IPolicy {
    [PreserveSig] int P1(); [PreserveSig] int P2(); [PreserveSig] int P3(); [PreserveSig] int P4(); [PreserveSig] int P5(); [PreserveSig] int P6(); [PreserveSig] int P7(); [PreserveSig] int P8(); [PreserveSig] int P9(); [PreserveSig] int P10();
    [PreserveSig] int SetDefaultEndpoint([MarshalAs(UnmanagedType.LPWStr)] string id, int role); }
  public static class Output {
    [DllImport("ole32.dll")] static extern int PropVariantClear(ref Value v);
    static readonly Guid Me = new Guid("6d1c5f4e-2b0a-4f0e-9a53-1c0a4c7b9e21"); static IEnumerator all;
    static Key name = new Key("a45c254e-df1c-4efd-8020-67d146a850e0", 14), bus = new Key("a45c254e-df1c-4efd-8020-67d146a850e0", 24), form = new Key("1da5d803-d492-4edd-8c23-e0c0ffee7f0e", 0);
    static void Ok(int hr, string what) { if (hr != 0) throw new Exception(what + " 0x" + hr.ToString("x8")); }
    static IEnumerator All() { if (all == null) all = (IEnumerator)Activator.CreateInstance(Type.GetTypeFromCLSID(new Guid("BCDE0395-E52F-467C-8E3D-C4579291692E"))); return all; }
    static IDevice Now() { IDevice d; Ok(All().GetDefaultAudioEndpoint(0, 1, out d), "no sound output"); return d; }
    static IVolume Volume(IDevice d) { Guid g = typeof(IVolume).GUID; object o; Ok(d.Activate(ref g, 23, IntPtr.Zero, out o), "volume"); return (IVolume)o; }
    static string Id(IDevice d) { string s; Ok(d.GetId(out s), "device"); return s; }
    static object Read(IStore s, Key k) { Value v; if (s.GetValue(ref k, out v) != 0) return null; try { return v.Type == 31 ? Marshal.PtrToStringUni(v.Data) : v.Type == 19 ? (object)v.Data.ToInt32() : null; } finally { PropVariantClear(ref v); } }
    static string Kind(object bus, object form, string name) { string b = (bus as string ?? "").ToUpperInvariant(); int f = form is int ? (int)form : -1; bool ears = f == 3 || f == 5; if (b.StartsWith("BTH")) return ears ? "earbuds" : "bluetooth"; return f == 9 ? "screen" : ears ? "headphones" : "speaker"; }
    static string Text(string s) { StringBuilder b = new StringBuilder("\""); foreach (char c in s ?? "") { if (c < 32 || c > 126 || c == '"' || c == '\\') b.Append("\\u").Append(((int)c).ToString("x4")); else b.Append(c); } return b.Append('"').ToString(); }
    public static string State() {
      IDevice now = Now(); string id = Id(now); IVolume v = Volume(now); float level; bool mute; Ok(v.GetScalar(out level), "volume"); Ok(v.GetMute(out mute), "mute"); IDevices list; Ok(All().EnumAudioEndpoints(0, 1, out list), "outputs"); int n; Ok(list.GetCount(out n), "outputs"); List<string> rows = new List<string>();
      for (int i = 0; i < n && i < 16; i++) { IDevice d; IStore s; if (list.Item(i, out d) != 0 || d.OpenPropertyStore(0, out s) != 0) continue; string one = Id(d), called = Read(s, name) as string ?? "Speakers"; rows.Add("{\"id\":" + Text(one) + ",\"name\":" + Text(called) + ",\"kind\":\"" + Kind(Read(s, bus), Read(s, form), called) + "\",\"on\":" + (one == id ? "true" : "false") + "}"); }
      return "{\"volume\":" + level.ToString("0.####", CultureInfo.InvariantCulture) + ",\"muted\":" + (mute ? "true" : "false") + ",\"list\":[" + string.Join(",", rows.ToArray()) + "]}";
    }
    public static void Set(string v) { float to = Math.Max(0f, Math.Min(1f, float.Parse(v, CultureInfo.InvariantCulture))); Guid me = Me; IVolume e = Volume(Now()); Ok(e.SetScalar(to, ref me), "volume"); bool mute; if (to > 0 && e.GetMute(out mute) == 0 && mute) e.SetMute(false, ref me); }
    public static void Mute(bool on) { Guid me = Me; int hr = Volume(Now()).SetMute(on, ref me); if (hr != 0 && hr != 1) Ok(hr, "mute"); }
    public static void Use(string id) { IPolicy p = (IPolicy)Activator.CreateInstance(Type.GetTypeFromCLSID(new Guid("870AF99C-171D-4F9E-AF0D-E63DF40C2BC9"))); for (int role = 0; role < 3; role++) Ok(p.SetDefaultEndpoint(id, role), "switching"); }
  }
}
'@
Add-Type -TypeDefinition $code
[Console]::Out.WriteLine('ready')
if ($Check) { exit }
while ($null -ne ($line = [Console]::In.ReadLine())) {
  try {
    $part = $line.TrimEnd().Split("`t"); $say = 'ok'
    switch ($part[0]) {
      'state' { $say = "ok`t" + [Limelight.Output]::State() }
      'volume' { [Limelight.Output]::Set($part[1]) }
      'mute' { [Limelight.Output]::Mute($part[1] -eq '1') }
      'use' { [Limelight.Output]::Use($part[1]) }
      default { throw 'unknown command' }
    }
    [Console]::Out.WriteLine($say)
  } catch { $e = $_.Exception; while ($e.InnerException) { $e = $e.InnerException }; [Console]::Out.WriteLine('error ' + ($e.Message -replace '\s+', ' ')) }
}

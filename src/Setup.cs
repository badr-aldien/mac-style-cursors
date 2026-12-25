// The setup program: switches Windows to these cursors and back again, for the current user only.
// It is built with the C# compiler that comes with Windows, so it runs on any Windows 10 or 11 without installing anything.
using System;
using System.Collections.Generic;
using System.Drawing;
using System.IO;
using System.Linq;
using System.Reflection;
using System.Runtime.InteropServices;
using System.Text;
using System.Web.Script.Serialization;
using System.Windows.Forms;
using Microsoft.Win32;

[assembly: AssemblyTitle("Mac-style cursors for Windows")]
[assembly: AssemblyProduct("Mac-style cursors for Windows")]
[assembly: AssemblyVersion("1.0.0.0")]

public class Saved { public string Key { get; set; } public string Name { get; set; } public string Kind { get; set; } public object Value { get; set; } }

/// <summary>The cursor settings of Windows. Tests give another root and folder, and then nothing on the screen changes.</summary>
public class CursorSettings
{
    const string Scheme = "Mac Black";
    // In the order in which Windows keeps a scheme.
    static readonly string[][] Roles = {
        new[] { "Arrow", "normal.cur" }, new[] { "Help", "help.cur" }, new[] { "AppStarting", "working.ani" }, new[] { "Wait", "busy.ani" },
        new[] { "Crosshair", "precise.cur" }, new[] { "IBeam", "text.cur" }, new[] { "NWPen", "pen.cur" }, new[] { "No", "no.cur" },
        new[] { "SizeNS", "updown.cur" }, new[] { "SizeWE", "sides.cur" }, new[] { "SizeNWSE", "corner1.cur" }, new[] { "SizeNESW", "corner2.cur" },
        new[] { "SizeAll", "move.cur" }, new[] { "UpArrow", "up.cur" }, new[] { "Hand", "hand.cur" }, new[] { "Pin", "location.cur" }, new[] { "Person", "person.cur" } };

    readonly string _cursors, _access, _folder, _before;
    readonly bool _test;

    public CursorSettings(string testRoot, string folder)
    {
        _test = testRoot != null;
        var root = _test ? testRoot + "\\" : "";
        _cursors = root + @"Control Panel\Cursors";
        _access = root + @"Software\Microsoft\Accessibility";
        _folder = folder ?? Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "MouseCursor");
        _before = Path.Combine(_folder, "before.json");
    }

    static RegistryKey Open(string path) { return Registry.CurrentUser.CreateSubKey(path); }

    public int Size { get { using (var k = Open(_cursors)) { var v = k.GetValue("CursorBaseSize"); return v is int ? (int)v : 32; } } }

    public bool On { get { using (var k = Open(_cursors)) return ((k.GetValue("Arrow") as string) ?? "").StartsWith(_folder + "\\", StringComparison.OrdinalIgnoreCase); } }

    public void Use(int size)
    {
        // What was there before is kept once, so that using the set again does not lose it.
        if (!On || !File.Exists(_before)) { Directory.CreateDirectory(_folder); if (!On) File.WriteAllText(_before, new JavaScriptSerializer().Serialize(Read())); }
        foreach (var r in Roles)
            using (var from = Assembly.GetExecutingAssembly().GetManifestResourceStream(r[1]))
            using (var to = File.Create(Path.Combine(_folder, r[1]))) from.CopyTo(to);
        using (var k = Open(_cursors))
        {
            using (var s = k.CreateSubKey("Schemes")) s.SetValue(Scheme, string.Join(",", Roles.Select(r => Path.Combine(_folder, r[1]))), RegistryValueKind.ExpandString);
            foreach (var r in Roles) k.SetValue(r[0], Path.Combine(_folder, r[1]), RegistryValueKind.ExpandString);
            k.SetValue("", Scheme, RegistryValueKind.String);
            k.SetValue("Scheme Source", 1, RegistryValueKind.DWord);
            k.SetValue("CursorBaseSize", size, RegistryValueKind.DWord);
        }
        using (var a = Open(_access)) a.SetValue("CursorSize", (size - 32) / 16 + 1, RegistryValueKind.DWord);
        Show(size);
    }

    public void GoBack()
    {
        if (!On) throw new InvalidOperationException("These cursors are not switched on, so there is nothing to go back from.");
        // Without a saved copy, Windows' own cursors are the only thing to go back to.
        var old = File.Exists(_before) ? new JavaScriptSerializer().Deserialize<List<Saved>>(File.ReadAllText(_before))
            : Roles.Select(r => new Saved { Key = _cursors, Name = r[0], Kind = "String", Value = "" }).Concat(new[] { new Saved { Key = _cursors, Name = "", Kind = "String", Value = "Windows Default" } }).ToList();
        foreach (var v in old)
            using (var k = Open(v.Key.EndsWith("Accessibility") ? _access : _cursors))
                if (string.IsNullOrEmpty(v.Kind)) k.DeleteValue(v.Name, false);
                else if (v.Kind == "DWord") k.SetValue(v.Name, Convert.ToInt32(v.Value), RegistryValueKind.DWord);
                else k.SetValue(v.Name, Convert.ToString(v.Value), (RegistryValueKind)Enum.Parse(typeof(RegistryValueKind), v.Kind));
        using (var k = Open(_cursors + "\\Schemes")) k.DeleteValue(Scheme, false);
        Show(Size);
        foreach (var f in Roles.Select(r => r[1]).Concat(new[] { "before.json" }))
            try { File.Delete(Path.Combine(_folder, f)); } catch (IOException) { } catch (UnauthorizedAccessException) { }
        try { Directory.Delete(_folder); } catch (IOException) { /* something else is in it */ }
    }

    List<Saved> Read()
    {
        var all = new List<Saved>();
        Action<string, IEnumerable<string>> add = (path, names) =>
        {
            using (var k = Open(path))
                foreach (var n in names)
                {
                    var there = k.GetValueNames().Contains(n, StringComparer.OrdinalIgnoreCase);
                    all.Add(new Saved { Key = path, Name = n, Kind = there ? k.GetValueKind(n).ToString() : null, Value = there ? k.GetValue(n, null, RegistryValueOptions.DoNotExpandEnvironmentNames) : null });
                }
        };
        add(_cursors, new[] { "" }.Concat(Roles.Select(r => r[0])).Concat(new[] { "Scheme Source", "CursorBaseSize" }));
        add(_access, new[] { "CursorSize" });
        return all;
    }

    [DllImport("user32.dll")] static extern bool SystemParametersInfoW(uint action, uint a, IntPtr b, uint how);

    void Show(int size)
    {
        if (_test) return;
        SystemParametersInfoW(0x2029, 0, (IntPtr)size, 1);  // the size
        SystemParametersInfoW(0x0057, 0, IntPtr.Zero, 2);   // read the cursors again
    }
}

public class SetupWindow : Form
{
    readonly CursorSettings _settings;
    readonly Button _use = new Button(), _back = new Button();
    readonly Label _status = new Label();
    readonly List<RadioButton> _sizes = new List<RadioButton>();

    public SetupWindow(CursorSettings settings)
    {
        _settings = settings;
        SuspendLayout();
        AutoScaleDimensions = new SizeF(96, 96);
        AutoScaleMode = AutoScaleMode.Dpi;
        Text = "Mac-style cursors";
        Font = new Font("Segoe UI", 10);
        BackColor = Color.White;
        ForeColor = Color.FromArgb(21, 23, 28);
        FormBorderStyle = FormBorderStyle.FixedSingle;
        MaximizeBox = false;
        StartPosition = FormStartPosition.CenterScreen;
        ClientSize = new Size(620, 330);
        Icon = Icon.ExtractAssociatedIcon(Assembly.GetExecutingAssembly().Location);

        var picture = new PictureBox { Bounds = new Rectangle(24, 24, 572, 148), SizeMode = PictureBoxSizeMode.Zoom, AccessibleName = "The 17 cursors",
            Image = Image.FromStream(Assembly.GetExecutingAssembly().GetManifestResourceStream("window.png")) };
        var size = new Label { Text = "Size", Bounds = new Rectangle(24, 192, 60, 28), TextAlign = ContentAlignment.MiddleLeft };
        Controls.AddRange(new Control[] { picture, size });

        var now = settings.Size;
        var choices = new List<KeyValuePair<string, int>> { new KeyValuePair<string, int>("&Normal", 32), new KeyValuePair<string, int>("&Bigger", 48), new KeyValuePair<string, int>("B&iggest", 64) };
        if (choices.All(c => c.Value != now)) choices.Add(new KeyValuePair<string, int>("&As it is now", now));
        var x = 84;
        foreach (var c in choices)
        {
            var r = new RadioButton { Text = c.Key, Tag = c.Value, Checked = c.Value == now, Bounds = new Rectangle(x, 192, 116, 28) };
            _sizes.Add(r); Controls.Add(r); x += 120;
        }

        _use.Text = "&Use these cursors"; _use.Bounds = new Rectangle(24, 236, 200, 40);
        _use.FlatStyle = FlatStyle.Flat; _use.FlatAppearance.BorderSize = 0; _use.BackColor = ForeColor; _use.ForeColor = Color.White;
        _back.Text = "&Go back to my old cursors"; _back.Bounds = new Rectangle(236, 236, 240, 40); _back.FlatStyle = FlatStyle.System;
        _status.Bounds = new Rectangle(24, 288, 572, 28); _status.TextAlign = ContentAlignment.MiddleLeft;
        Controls.AddRange(new Control[] { _use, _back, _status });
        AcceptButton = _use;

        _use.Click += delegate { Do(() => _settings.Use((int)_sizes.First(r => r.Checked).Tag), "Done. The new cursors are on."); };
        _back.Click += delegate { Do(_settings.GoBack, "Done. Your old cursors are back."); };
        Refresh(_settings.On ? "These cursors are switched on." : "Your old cursors are saved first, so you can always go back.");
        ResumeLayout(false);
        PerformLayout();
    }

    void Do(Action what, string done)
    {
        try { what(); Refresh(done); }
        catch (Exception e) { Refresh("It did not work: " + e.Message); }
        foreach (var r in _sizes) if ((int)r.Tag == _settings.Size) r.Checked = true;
    }

    void Refresh(string text) { _status.Text = text; _back.Enabled = _settings.On; }
}

public static class Program
{
    [DllImport("user32.dll")] static extern bool SetProcessDPIAware();

    [STAThread]
    public static int Main(string[] args)
    {
        // Without a command the window opens. A command that is not known is an error, so that a typing mistake does not open it.
        var given = args.Select(a => a.Split(new[] { '=' }, 2)).ToList();
        Func<string, string> value = name => given.Where(a => a[0] == name && a.Length == 2).Select(a => a[1]).FirstOrDefault();
        var size = 0;
        var known = given.All(a => new[] { "--use", "--back", "--size", "--test-root", "--test-folder" }.Contains(a[0]))
            && (value("--size") == null || int.TryParse(value("--size"), out size) && size >= 32 && size <= 256 && size % 16 == 0);
        if (!known) { Console.Error.WriteLine("Use --use, with --size=32 to 256 in steps of 16 if you like, or --back. Without them the window opens."); return 2; }
        var settings = new CursorSettings(value("--test-root"), value("--test-folder"));
        try
        {
            if (args.Contains("--use")) { settings.Use(size > 0 ? size : settings.Size); return 0; }
            if (args.Contains("--back")) { settings.GoBack(); return 0; }
        }
        catch (Exception e) { Console.Error.WriteLine(e.Message); return 1; }
        SetProcessDPIAware();
        Application.EnableVisualStyles();
        Application.Run(new SetupWindow(settings));
        return 0;
    }
}

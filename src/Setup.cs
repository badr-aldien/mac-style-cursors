// Has to compile with the C# 5 compiler that ships with Windows (see build.py).
using System;
using System.Collections.Generic;
using System.Drawing;
using System.IO;
using System.Linq;
using System.Reflection;
using System.Runtime.InteropServices;
using System.Web.Script.Serialization;
using System.Windows.Forms;
using Microsoft.Win32;

[assembly: AssemblyTitle("Mac-style cursors for Windows")]
[assembly: AssemblyProduct("Mac-style cursors for Windows")]
[assembly: AssemblyVersion("1.0.0.0")]

// One registry value in before.json. Kind is null if the value did not exist.
public class SavedValue
{
    public string Key { get; set; }
    public string Name { get; set; }
    public string Kind { get; set; }
    public object Value { get; set; }
}

public class CursorSettings
{
    const string SchemeName = "Mac Black";
    const int DefaultSize = 32;

    const uint SPI_SETCURSORS = 0x0057;
    const uint SPI_SETCURSORSIZE = 0x2029; // undocumented
    const uint SPIF_UPDATEINIFILE = 1;
    const uint SPIF_SENDCHANGE = 2;

    // Registry value and file, in the order Windows lists them in a scheme.
    static readonly string[][] Roles =
    {
        new[] { "Arrow", "normal.cur" },
        new[] { "Help", "help.cur" },
        new[] { "AppStarting", "working.ani" },
        new[] { "Wait", "busy.ani" },
        new[] { "Crosshair", "precise.cur" },
        new[] { "IBeam", "text.cur" },
        new[] { "NWPen", "pen.cur" },
        new[] { "No", "no.cur" },
        new[] { "SizeNS", "updown.cur" },
        new[] { "SizeWE", "sides.cur" },
        new[] { "SizeNWSE", "corner1.cur" },
        new[] { "SizeNESW", "corner2.cur" },
        new[] { "SizeAll", "move.cur" },
        new[] { "UpArrow", "up.cur" },
        new[] { "Hand", "hand.cur" },
        new[] { "Pin", "location.cur" },
        new[] { "Person", "person.cur" },
    };

    readonly string cursorsKey;
    readonly string accessibilityKey;
    readonly string folder;
    readonly string backupFile;
    readonly bool testing;

    // testRoot and testFolder are null except in tests/test.ps1.
    public CursorSettings(string testRoot, string testFolder)
    {
        testing = testRoot != null;
        var root = testing ? testRoot + "\\" : "";
        cursorsKey = root + @"Control Panel\Cursors";
        accessibilityKey = root + @"Software\Microsoft\Accessibility";

        var appData = Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData);
        folder = testFolder ?? Path.Combine(appData, "MouseCursor");
        backupFile = Path.Combine(folder, "before.json");
    }

    public int Size
    {
        get
        {
            using (var key = OpenKey(cursorsKey))
            {
                var size = key.GetValue("CursorBaseSize");
                return size is int ? (int)size : DefaultSize;
            }
        }
    }

    public bool IsInstalled
    {
        get
        {
            using (var key = OpenKey(cursorsKey))
            {
                var arrow = key.GetValue("Arrow") as string;
                return arrow != null && arrow.StartsWith(folder + "\\", StringComparison.OrdinalIgnoreCase);
            }
        }
    }

    public void Install(int size)
    {
        Directory.CreateDirectory(folder);
        // Don't overwrite the backup with our own cursors when installing twice.
        if (!IsInstalled)
            File.WriteAllText(backupFile, new JavaScriptSerializer().Serialize(ReadCurrent()));

        foreach (var role in Roles)
            ExtractCursor(role[1]);

        using (var key = OpenKey(cursorsKey))
        {
            using (var schemes = key.CreateSubKey("Schemes"))
            {
                var files = string.Join(",", Roles.Select(role => CursorPath(role[1])));
                schemes.SetValue(SchemeName, files, RegistryValueKind.ExpandString);
            }
            foreach (var role in Roles)
                key.SetValue(role[0], CursorPath(role[1]), RegistryValueKind.ExpandString);
            key.SetValue("", SchemeName, RegistryValueKind.String);
            key.SetValue("Scheme Source", 1, RegistryValueKind.DWord);
            key.SetValue("CursorBaseSize", size, RegistryValueKind.DWord);
        }

        // The size slider in Settings: 1 is 32px, and each step adds 16.
        using (var key = OpenKey(accessibilityKey))
            key.SetValue("CursorSize", (size - 32) / 16 + 1, RegistryValueKind.DWord);

        ReloadCursors(size);
    }

    public void Restore()
    {
        if (!IsInstalled)
            throw new InvalidOperationException("These cursors are not switched on, so there is nothing to go back from.");

        foreach (var saved in ReadBackup())
        {
            // Key is the full path, so check only the end of it.
            var path = saved.Key.EndsWith("Accessibility") ? accessibilityKey : cursorsKey;
            using (var key = OpenKey(path))
                RestoreValue(key, saved);
        }
        using (var schemes = OpenKey(cursorsKey + "\\Schemes"))
            schemes.DeleteValue(SchemeName, false);

        ReloadCursors(Size);
        DeleteFiles();
    }

    static RegistryKey OpenKey(string path)
    {
        return Registry.CurrentUser.CreateSubKey(path);
    }

    string CursorPath(string file)
    {
        return Path.Combine(folder, file);
    }

    void ExtractCursor(string file)
    {
        using (var source = Assembly.GetExecutingAssembly().GetManifestResourceStream(file))
        using (var target = File.Create(CursorPath(file)))
            source.CopyTo(target);
    }

    List<SavedValue> ReadCurrent()
    {
        var saved = new List<SavedValue>();
        using (var key = OpenKey(cursorsKey))
        {
            saved.Add(ReadValue(key, cursorsKey, ""));
            foreach (var role in Roles)
                saved.Add(ReadValue(key, cursorsKey, role[0]));
            saved.Add(ReadValue(key, cursorsKey, "Scheme Source"));
            saved.Add(ReadValue(key, cursorsKey, "CursorBaseSize"));
        }
        using (var key = OpenKey(accessibilityKey))
            saved.Add(ReadValue(key, accessibilityKey, "CursorSize"));
        return saved;
    }

    static SavedValue ReadValue(RegistryKey key, string path, string name)
    {
        var saved = new SavedValue { Key = path, Name = name };
        if (key.GetValueNames().Contains(name, StringComparer.OrdinalIgnoreCase))
        {
            saved.Kind = key.GetValueKind(name).ToString();
            saved.Value = key.GetValue(name, null, RegistryValueOptions.DoNotExpandEnvironmentNames);
        }
        return saved;
    }

    List<SavedValue> ReadBackup()
    {
        if (File.Exists(backupFile))
            return new JavaScriptSerializer().Deserialize<List<SavedValue>>(File.ReadAllText(backupFile));

        // The backup is gone, so use the Windows defaults.
        var defaults = Roles
            .Select(role => new SavedValue { Key = cursorsKey, Name = role[0], Kind = "String", Value = "" })
            .ToList();
        defaults.Add(new SavedValue { Key = cursorsKey, Name = "", Kind = "String", Value = "Windows Default" });
        return defaults;
    }

    static void RestoreValue(RegistryKey key, SavedValue saved)
    {
        if (string.IsNullOrEmpty(saved.Kind))
        {
            key.DeleteValue(saved.Name, false);
            return;
        }
        var kind = (RegistryValueKind)Enum.Parse(typeof(RegistryValueKind), saved.Kind);
        if (kind == RegistryValueKind.DWord)
            key.SetValue(saved.Name, Convert.ToInt32(saved.Value), kind);
        else
            key.SetValue(saved.Name, Convert.ToString(saved.Value), kind);
    }

    void DeleteFiles()
    {
        var files = Roles.Select(role => CursorPath(role[1])).ToList();
        files.Add(backupFile);
        foreach (var file in files)
        {
            try
            {
                File.Delete(file);
            }
            catch (IOException) { }
            catch (UnauthorizedAccessException) { }
        }

        try
        {
            Directory.Delete(folder);
        }
        catch (IOException) { } // not empty
    }

    [DllImport("user32.dll")]
    static extern bool SystemParametersInfoW(uint action, uint param, IntPtr data, uint flags);

    void ReloadCursors(int size)
    {
        if (testing)
            return;
        SystemParametersInfoW(SPI_SETCURSORSIZE, 0, (IntPtr)size, SPIF_UPDATEINIFILE);
        SystemParametersInfoW(SPI_SETCURSORS, 0, IntPtr.Zero, SPIF_SENDCHANGE);
    }
}

public class SetupWindow : Form
{
    readonly CursorSettings settings;
    readonly Button useButton = new Button();
    readonly Button backButton = new Button();
    readonly Label status = new Label();
    readonly List<RadioButton> sizeButtons = new List<RadioButton>();

    public SetupWindow(CursorSettings settings)
    {
        this.settings = settings;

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

        var assembly = Assembly.GetExecutingAssembly();
        Icon = Icon.ExtractAssociatedIcon(assembly.Location);
        Controls.Add(new PictureBox
        {
            Bounds = new Rectangle(24, 24, 572, 148),
            SizeMode = PictureBoxSizeMode.Zoom,
            Image = Image.FromStream(assembly.GetManifestResourceStream("window.png")),
            AccessibleName = "The 17 cursors",
        });

        AddSizeButtons();

        useButton.Text = "&Use these cursors";
        useButton.Bounds = new Rectangle(24, 236, 200, 40);
        useButton.FlatStyle = FlatStyle.Flat;
        useButton.FlatAppearance.BorderSize = 0;
        useButton.BackColor = ForeColor;
        useButton.ForeColor = Color.White;
        useButton.Click += delegate { Run(InstallSelectedSize, "Done. The new cursors are on."); };
        Controls.Add(useButton);
        AcceptButton = useButton;

        backButton.Text = "&Go back to my old cursors";
        backButton.Bounds = new Rectangle(236, 236, 240, 40);
        backButton.FlatStyle = FlatStyle.System;
        backButton.Click += delegate { Run(settings.Restore, "Done. Your old cursors are back."); };
        Controls.Add(backButton);

        status.Bounds = new Rectangle(24, 288, 572, 28);
        status.TextAlign = ContentAlignment.MiddleLeft;
        Controls.Add(status);

        ShowStatus(settings.IsInstalled
            ? "These cursors are switched on."
            : "Your old cursors are saved first, so you can always go back.");
        ResumeLayout(false);
        PerformLayout();
    }

    void AddSizeButtons()
    {
        Controls.Add(new Label
        {
            Text = "Size",
            Bounds = new Rectangle(24, 192, 60, 28),
            TextAlign = ContentAlignment.MiddleLeft,
        });

        AddSizeButton("&Normal", 32);
        AddSizeButton("&Bigger", 48);
        AddSizeButton("B&iggest", 64);
        // Any other size set in Windows Settings.
        if (sizeButtons.All(button => !button.Checked))
            AddSizeButton("&As it is now", settings.Size);
    }

    void AddSizeButton(string text, int size)
    {
        var button = new RadioButton
        {
            Text = text,
            Tag = size,
            Checked = size == settings.Size,
            Bounds = new Rectangle(84 + 120 * sizeButtons.Count, 192, 116, 28),
        };
        sizeButtons.Add(button);
        Controls.Add(button);
    }

    void InstallSelectedSize()
    {
        settings.Install((int)sizeButtons.First(button => button.Checked).Tag);
    }

    void Run(Action action, string success)
    {
        try
        {
            action();
            ShowStatus(success);
        }
        catch (Exception e)
        {
            ShowStatus("It did not work: " + e.Message);
        }

        // Going back can change the size too.
        foreach (var button in sizeButtons)
        {
            if ((int)button.Tag == settings.Size)
                button.Checked = true;
        }
    }

    void ShowStatus(string text)
    {
        status.Text = text;
        backButton.Enabled = settings.IsInstalled;
    }
}

public static class Program
{
    const string Usage = "Use --use, with --size=32 to 256 in steps of 16 if you like, or --back. Without them the window opens.";

    [DllImport("user32.dll")]
    static extern bool SetProcessDPIAware();

    [STAThread]
    public static int Main(string[] args)
    {
        var use = false;
        var back = false;
        var size = 0;
        string testRoot = null;
        string testFolder = null;

        foreach (var arg in args)
        {
            var parts = arg.Split(new[] { '=' }, 2);
            var value = parts.Length == 2 ? parts[1] : null;
            var valid = true;
            switch (parts[0])
            {
                case "--use": use = true; break;
                case "--back": back = true; break;
                case "--size": valid = int.TryParse(value, out size) && IsValidSize(size); break;
                case "--test-root": testRoot = value; break;
                case "--test-folder": testFolder = value; break;
                default: valid = false; break;
            }
            if (!valid)
            {
                Console.Error.WriteLine(Usage);
                return 2;
            }
        }

        var settings = new CursorSettings(testRoot, testFolder);
        if (use || back)
        {
            try
            {
                if (use)
                    settings.Install(size > 0 ? size : settings.Size);
                else
                    settings.Restore();
                return 0;
            }
            catch (Exception e)
            {
                Console.Error.WriteLine(e.Message);
                return 1;
            }
        }

        SetProcessDPIAware();
        Application.EnableVisualStyles();
        Application.Run(new SetupWindow(settings));
        return 0;
    }

    static bool IsValidSize(int size)
    {
        return size >= 32 && size <= 256 && size % 16 == 0;
    }
}

# Mac-style cursors for Windows

A set of 17 macOS-style cursors for Windows 10 and 11, with a small program to install and remove them.

![All 17 cursors on light and dark backgrounds](cursors.png)

## Install

Download `MouseCursorSetup.exe` from the [latest release](https://github.com/badr-aldien/mac-style-cursors/releases/latest), run it, pick a size and click **Use these cursors**. It doesn't need admin rights.

The exe isn't signed, so SmartScreen will probably complain. Click **More info**, then **Run anyway**.

If you'd rather not run it, the `.cur` and `.ani` files are in [`Cursors`](Cursors). Set them by hand in Mouse Properties > Pointers.

Some apps keep the old cursor until you restart them. Changing the pointer style in Windows Settings can also replace these; just run the program again.

## Uninstall

Run the program again and click **Go back to my old cursors**. Your previous cursors and size are backed up in `%LOCALAPPDATA%\MouseCursor`, so this still works if you deleted the exe and downloaded it again.

## Command line

```
MouseCursorSetup.exe --use [--size=48]
MouseCursorSetup.exe --back
```

Sizes go from 32 to 256 in steps of 16. Without `--size` it keeps your current one.

## Building

You need Python with [Pillow](https://pypi.org/project/pillow/), and Microsoft Edge, which renders the drawings in `src/draw.js`. The exe is compiled with the C# compiler that comes with Windows.

```
py src/build.py
pwsh tests/test.ps1
```

The tests need PowerShell 7. They use a separate registry key, so your own cursors don't change.

## License

[MIT](LICENSE). Not affiliated with Apple; the cursors are drawn from scratch.

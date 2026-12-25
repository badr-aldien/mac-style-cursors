# Mac-style cursors for Windows

17 mouse cursors for Windows 10 and 11: black with a white border, rounded corners and a soft shadow, a white hand, and a ring that spins while you wait.

![All 17 cursors, on light and on dark](cursors.png)

## Install

1. Download `MouseCursorSetup.exe` from the [latest release](https://github.com/badr-aldien/mac-style-cursors/releases/latest) and open it.
2. Choose a size and press **Use these cursors**.

It changes the cursors for your own Windows user only, and needs no administrator. There is nothing else to install.

The program is not signed, so Windows may warn you the first time. If you downloaded it from here, press **More info**, then **Run anyway**.

## Go back

Open `MouseCursorSetup.exe` again and press **Go back to my old cursors**. Your old cursors and their size were saved before anything changed.

If you deleted the program, download it again: the saved settings are not part of it. They are kept in `%LOCALAPPDATA%\MouseCursor`.

## Good to know

- If an app still shows the old cursor, close it and open it again.
- Changing the mouse pointer style or colour in Windows Settings can replace these cursors. Open the program and press **Use these cursors** to get them back.
- To set them without the program, use the files in [`Cursors`](Cursors) with Windows' own Mouse Properties, Pointers.

From a command line:

```
MouseCursorSetup.exe --use             use them, in the size you have now
MouseCursorSetup.exe --use --size=48   32 is normal, 48 bigger, 64 biggest
MouseCursorSetup.exe --back            go back to your old cursors
```

## Change the design

| File | What it is |
|---|---|
| `src/draw.js` | The drawings. Every cursor uses the same border, lines, arrowheads, corners and shadow |
| `src/build.py` | Makes the cursor files, the picture above and the setup program |
| `src/Setup.cs` | The setup program |
| `tests/test.ps1` | Tests the setup program on a copy of the settings, so your own cursors stay as they are |

You need Windows, Microsoft Edge, and Python with [Pillow](https://pypi.org/project/pillow/). The tests need PowerShell 7.

```
py src/build.py
pwsh tests/test.ps1
```

The cursors are drawn from scratch in the style of macOS. This project is not made by Apple or connected with it.

## License

[MIT](LICENSE)

"""Create a Windows x64 COFF object with the launcher's Win32 import table."""

from collections import OrderedDict
from pathlib import Path
from struct import pack
from sys import argv

DLLS = {
    "KERNEL32.dll": (
        "GetEnvironmentVariableW", "GetFileAttributesW", "CreateDirectoryW", "CreateFileW", "WriteFile", "ReadFile",
        "CloseHandle", "MoveFileExW", "DeleteFileW", "GetCurrentProcessId",
        "GetModuleFileNameW", "CopyFileW", "lstrcmpiW", "ExitProcess",
        "LoadLibraryW", "GetProcAddress", "GetModuleHandleW", "SetEnvironmentVariableW",
        "FindFirstFileW", "FindNextFileW", "FindClose", "CreateThread", "Sleep",
    ),
    "USER32.dll": (
        "MessageBoxW", "RegisterClassExW", "CreateWindowExW", "DefWindowProcW", "ShowWindow", "DestroyWindow",
        "GetMessageW", "TranslateMessage", "DispatchMessageW", "PostQuitMessage", "GetClientRect",
        "LoadIconW", "LoadCursorW", "SetProcessDPIAware", "SetTimer", "PostMessageW",
    ),
    "SHELL32.dll": ("ShellExecuteW", "SHGetFolderPathW"),
    "OLE32.dll": ("CoInitializeEx", "CoCreateInstance", "CoUninitialize", "CoTaskMemFree"),
    "BCRYPT.dll": (
        "BCryptOpenAlgorithmProvider", "BCryptCreateHash", "BCryptHashData", "BCryptFinishHash",
        "BCryptDestroyHash", "BCryptCloseAlgorithmProvider",
    ),
    "WINHTTP.dll": (
        "WinHttpOpen", "WinHttpSetTimeouts", "WinHttpConnect", "WinHttpOpenRequest", "WinHttpSendRequest",
        "WinHttpReceiveResponse", "WinHttpQueryHeaders", "WinHttpReadData", "WinHttpCloseHandle",
    ),
}

sections = OrderedDict((name, (bytearray(), [])) for name in (
    ".idata$2", ".idata$4", ".idata$5", ".idata$6",
))
symbols = []
strings = bytearray()


def symbol(name, section, offset):
    if len(name) > 8:
        encoded = pack("<II", 0, 4 + len(strings))
        strings.extend(name.encode("ascii") + b"\0")
    else:
        encoded = name.encode("ascii").ljust(8, b"\0")
    index = len(symbols)
    symbols.append(encoded + pack("<IhHBB", offset, list(sections).index(section) + 1, 0, 2, 0))
    return index


def rva(section, offset, target):
    sections[section][1].append(pack("<IIH", offset, target, 0x0003))


for library, functions in DLLS.items():
    desc, _ = sections[".idata$2"]
    lookup, _ = sections[".idata$4"]
    address, _ = sections[".idata$5"]
    names, _ = sections[".idata$6"]
    tag = library.split(".")[0].lower()
    rva(".idata$2", len(desc), symbol(tag + "_lookup", ".idata$4", len(lookup)))
    rva(".idata$2", len(desc) + 12, symbol(tag + "_dll", ".idata$6", len(names)))
    rva(".idata$2", len(desc) + 16, symbol(tag + "_address", ".idata$5", len(address)))
    desc.extend(bytes(20))
    names.extend(library.encode("ascii") + b"\0")
    for function in functions:
        if len(names) % 2:
            names.append(0)
        hint = symbol(tag + "_" + function, ".idata$6", len(names))
        symbol("__imp_" + function, ".idata$5", len(address))
        rva(".idata$4", len(lookup), hint)
        rva(".idata$5", len(address), hint)
        lookup.extend(bytes(8))
        address.extend(bytes(8))
        names.extend(b"\0\0" + function.encode("ascii") + b"\0")
    lookup.extend(bytes(8))
    address.extend(bytes(8))

data = bytearray()
headers = bytearray()
start = 20 + len(sections) * 40
for section, (contents, relocations) in sections.items():
    headers.extend(pack(
        "<8sIIIIIIHHI", section.encode("ascii"), 0, 0, len(contents),
        start + len(data), start + len(data) + len(contents) if relocations else 0,
        0, len(relocations), 0, 0xC0400040,
    ))
    data.extend(contents)
    data.extend(b"".join(relocations))
coff = pack("<HHIIIHH", 0x8664, len(sections), 0, start + len(data), len(symbols), 0, 0)
Path(argv[1]).write_bytes(coff + headers + data + b"".join(symbols) + pack("<I", 4 + len(strings)) + strings)

/* Windows x64 bootstrap for the standalone local game. */
typedef __WCHAR_TYPE__ WChar;
typedef unsigned int DWord;
typedef int Bool;
typedef void *Handle;
typedef unsigned long long UIntPtr;
typedef int HResult;

typedef struct {
    unsigned int a;
    unsigned short b, c;
    unsigned char tail[8];
} Guid;

typedef struct { void **methods; } ComObject;

#define IMPORT(result, name, ...) extern result (*__imp_##name)(__VA_ARGS__)
#define WIN(name) (*__imp_##name)

IMPORT(DWord, GetEnvironmentVariableW, const WChar *, WChar *, DWord);
IMPORT(DWord, GetFileAttributesW, const WChar *);
IMPORT(Bool, CreateDirectoryW, const WChar *, void *);
IMPORT(Handle, CreateFileW, const WChar *, DWord, DWord, void *, DWord, DWord, Handle);
IMPORT(Bool, WriteFile, Handle, const void *, DWord, DWord *, void *);
IMPORT(Bool, CloseHandle, Handle);
IMPORT(Bool, MoveFileExW, const WChar *, const WChar *, DWord);
IMPORT(Bool, DeleteFileW, const WChar *);
IMPORT(DWord, GetCurrentProcessId, void);
IMPORT(DWord, GetModuleFileNameW, Handle, WChar *, DWord);
IMPORT(Bool, CopyFileW, const WChar *, const WChar *, Bool);
IMPORT(int, lstrcmpiW, const WChar *, const WChar *);
IMPORT(void, ExitProcess, DWord);
IMPORT(int, MessageBoxW, Handle, const WChar *, const WChar *, unsigned int);
IMPORT(Handle, ShellExecuteW, Handle, const WChar *, const WChar *, const WChar *, const WChar *, int);
IMPORT(HResult, CoInitializeEx, void *, DWord);
IMPORT(HResult, CoCreateInstance, const Guid *, void *, DWord, const Guid *, void **);
IMPORT(void, CoUninitialize, void);

#include "payload.h"

#define PATH_CAPACITY 1024
static WChar base[PATH_CAPACITY], page[PATH_CAPACITY], temp[PATH_CAPACITY];
static WChar browser[PATH_CAPACITY], profile[PATH_CAPACITY];
#define ARGS_CAPACITY 8192
static WChar arguments[ARGS_CAPACITY];
static unsigned int used;
#ifdef INSTALLER
static WChar installed[PATH_CAPACITY], executable[PATH_CAPACITY], shortcut[PATH_CAPACITY];
#endif

static Bool join(WChar *output, const WChar *parent, const WChar *tail)
{
    unsigned int i = 0, j = 0;
    while (parent[i] && i < PATH_CAPACITY - 1) {
        output[i] = parent[i];
        ++i;
    }
    const Bool complete = !parent[i];
    while (tail[j] && i < PATH_CAPACITY - 1) output[i++] = tail[j++];
    output[i] = 0;
    return complete && !tail[j];
}

static Bool environment(WChar *output, const WChar *name)
{
    const DWord size = WIN(GetEnvironmentVariableW)(name, output, PATH_CAPACITY);
    return size > 0 && size < PATH_CAPACITY;
}

static void stop(const WChar *reason, DWord code)
{
    if (reason) WIN(MessageBoxW)(0, reason, L"BRASFC V2", 0x10);
    WIN(ExitProcess)(code);
}

static Bool save_page(void)
{
    DWord written = 0;
    WChar suffix[] = L"\\BRASFC-V2-00000000.tmp";
    DWord pid = WIN(GetCurrentProcessId)();
    for (int i = 18; i >= 11; --i) {
        static const WChar digits[] = L"0123456789abcdef";
        suffix[i] = digits[pid & 15];
        pid >>= 4;
    }
    if (!join(temp, base, suffix)) return 0;
    Handle file = WIN(CreateFileW)(temp, 0x40000000, 0, 0, 2, 0x80, 0);
    if (file == (Handle)(UIntPtr)-1) return 0;
    const Bool ok = WIN(WriteFile)(file, payload, sizeof(payload), &written, 0);
    WIN(CloseHandle)(file);
    if (ok && written == sizeof(payload) && WIN(MoveFileExW)(temp, page, 1)) return 1;
    WIN(DeleteFileW)(temp);
    return 0;
}

#ifdef INSTALLER
static Bool create_shortcut(void)
{
    static const Guid clsid = {0x00021401, 0, 0, {0xc0,0,0,0,0,0,0,0x46}};
    static const Guid iid_shell_link = {0x000214f9, 0, 0, {0xc0,0,0,0,0,0,0,0x46}};
    static const Guid iid_persist_file = {0x0000010b, 0, 0, {0xc0,0,0,0,0,0,0,0x46}};
    typedef HResult (*QueryInterface)(ComObject *, const Guid *, void **);
    typedef HResult (*SetPath)(ComObject *, const WChar *);
    typedef HResult (*SaveFile)(ComObject *, const WChar *, Bool);
    typedef DWord (*Release)(ComObject *);
    ComObject *link = 0, *persist = 0;
    Bool ok = 0;

    if (!environment(shortcut, L"APPDATA") ||
        !join(shortcut, shortcut, L"\\Microsoft\\Windows\\Start Menu\\Programs\\BRASFC V2.lnk")) return 0;
    if (WIN(CoInitializeEx)(0, 2) < 0) return 0;
    if (WIN(CoCreateInstance)(&clsid, 0, 1, &iid_shell_link, (void **)&link) >= 0) {
        if (((SetPath)link->methods[20])(link, installed) >= 0 &&
            ((QueryInterface)link->methods[0])(link, &iid_persist_file, (void **)&persist) >= 0) {
            ok = ((SaveFile)persist->methods[6])(persist, shortcut, 1) >= 0;
            ((Release)persist->methods[2])(persist);
        }
        ((Release)link->methods[2])(link);
    }
    WIN(CoUninitialize)();
    return ok;
}

static void install_if_needed(void)
{
    if (!environment(installed, L"LOCALAPPDATA") ||
        !join(installed, installed, L"\\Programs")) stop(L"Não foi possível localizar a pasta de programas do usuário.", 1);
    WIN(CreateDirectoryW)(installed, 0);
    if (!join(installed, installed, L"\\BRASFC V2")) stop(L"O caminho de instalação é muito longo.", 1);
    WIN(CreateDirectoryW)(installed, 0);
    if (!join(installed, installed, L"\\BRASFC-V2.exe")) stop(L"O caminho de instalação é muito longo.", 1);
    const DWord length = WIN(GetModuleFileNameW)(0, executable, PATH_CAPACITY);
    if (!length || length >= PATH_CAPACITY) stop(L"Não foi possível localizar o instalador.", 1);
    if (WIN(lstrcmpiW)(executable, installed) == 0) return;
    if (WIN(MessageBoxW)(0, L"Instalar o BRASFC V2 para seu usuário?", L"BRASFC V2", 0x24) != 6) stop(0, 0);
    if (!WIN(CopyFileW)(executable, installed, 0)) stop(L"Não foi possível copiar o jogo para a pasta de programas.", 1);
    if (!create_shortcut()) {
        WIN(MessageBoxW)(0, L"Jogo instalado. Abra BRASFC-V2.exe em AppData > Local > Programs > BRASFC V2.", L"BRASFC V2", 0x30);
    }
}
#endif

/* Janela própria do jogo: Edge (incluso no Windows) ou Chrome em modo aplicativo. */
static Bool found(const WChar *variable, const WChar *tail)
{
    if (!environment(browser, variable) || !join(browser, browser, tail)) return 0;
    const DWord attributes = WIN(GetFileAttributesW)(browser);
    return attributes != 0xFFFFFFFF && !(attributes & 0x10);
}

static Bool find_browser(void)
{
    return found(L"ProgramFiles(x86)", L"\\Microsoft\\Edge\\Application\\msedge.exe") ||
        found(L"ProgramFiles", L"\\Microsoft\\Edge\\Application\\msedge.exe") ||
        found(L"LOCALAPPDATA", L"\\Microsoft\\Edge\\Application\\msedge.exe") ||
        found(L"ProgramFiles", L"\\Google\\Chrome\\Application\\chrome.exe") ||
        found(L"ProgramFiles(x86)", L"\\Google\\Chrome\\Application\\chrome.exe") ||
        found(L"LOCALAPPDATA", L"\\Google\\Chrome\\Application\\chrome.exe");
}

static Bool put(WChar value)
{
    if (used >= ARGS_CAPACITY - 1) return 0;
    arguments[used++] = value;
    arguments[used] = 0;
    return 1;
}

static Bool text(const WChar *value)
{
    while (*value) if (!put(*value++)) return 0;
    return 1;
}

static Bool escaped(unsigned int byte)
{
    static const WChar digits[] = L"0123456789ABCDEF";
    return put(L'%') && put(digits[(byte >> 4) & 15]) && put(digits[byte & 15]);
}

/* Caminho do Windows -> URL file:/// com UTF-8 percent-encoded. */
static Bool file_url(const WChar *path)
{
    if (!text(L"file:///")) return 0;
    for (unsigned int i = 0; path[i]; ++i) {
        unsigned int c = path[i];
        if (c >= 0xD800 && c <= 0xDBFF && path[i + 1] >= 0xDC00 && path[i + 1] <= 0xDFFF) {
            c = 0x10000 + ((c - 0xD800) << 10) + (path[i + 1] - 0xDC00);
            ++i;
        }
        Bool ok;
        if (c == '\\') ok = put(L'/');
        else if ((c >= 'a' && c <= 'z') || (c >= 'A' && c <= 'Z') || (c >= '0' && c <= '9') ||
                 c == '-' || c == '.' || c == '_' || c == '~' || c == ':' || c == '/') ok = put((WChar)c);
        else if (c < 0x80) ok = escaped(c);
        else if (c < 0x800) ok = escaped(0xC0 | (c >> 6)) && escaped(0x80 | (c & 63));
        else if (c < 0x10000) ok = escaped(0xE0 | (c >> 12)) && escaped(0x80 | ((c >> 6) & 63)) && escaped(0x80 | (c & 63));
        else ok = escaped(0xF0 | (c >> 18)) && escaped(0x80 | ((c >> 12) & 63)) &&
            escaped(0x80 | ((c >> 6) & 63)) && escaped(0x80 | (c & 63));
        if (!ok) return 0;
    }
    return 1;
}

static Bool open_window(void)
{
    if (!find_browser() || !join(profile, base, L"\\Perfil")) return 0;
    used = 0;
    arguments[0] = 0;
    if (!text(L"--app=\"") || !file_url(page) || !text(L"\" --user-data-dir=\"") || !text(profile) ||
        !text(L"\" --no-first-run --no-default-browser-check --disable-sync --window-size=1440,900")) return 0;
    return (UIntPtr)WIN(ShellExecuteW)(0, L"open", browser, arguments, base, 3) > 32;
}

void entry(void)
{
#ifdef INSTALLER
    install_if_needed();
#endif
    if (!environment(base, L"LOCALAPPDATA") || !join(base, base, L"\\BRASFC V2") ||
        !join(page, base, L"\\BRASFC-V2.html")) stop(L"Não foi possível localizar a pasta local do jogo.", 1);
    WIN(CreateDirectoryW)(base, 0);
    if (!save_page()) stop(L"Não foi possível gravar os arquivos locais do jogo.", 1);
    if (open_window()) stop(0, 0);
    if ((UIntPtr)WIN(ShellExecuteW)(0, L"open", page, 0, base, 1) <= 32) {
        stop(L"Não foi possível abrir o jogo no navegador padrão.", 1);
    }
    stop(0, 0);
}

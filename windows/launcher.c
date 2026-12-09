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
IMPORT(Bool, ReadFile, Handle, void *, DWord, DWord *, void *);
IMPORT(Bool, CloseHandle, Handle);
IMPORT(Bool, MoveFileExW, const WChar *, const WChar *, DWord);
IMPORT(Bool, DeleteFileW, const WChar *);
IMPORT(DWord, GetCurrentProcessId, void);
IMPORT(DWord, GetModuleFileNameW, Handle, WChar *, DWord);
IMPORT(Bool, CopyFileW, const WChar *, const WChar *, Bool);
IMPORT(int, lstrcmpiW, const WChar *, const WChar *);
IMPORT(void, ExitProcess, DWord);
IMPORT(Handle, CreateThread, void *, UIntPtr, DWord (*)(void *), void *, DWord, DWord *);
IMPORT(void, Sleep, DWord);
IMPORT(int, MessageBoxW, Handle, const WChar *, const WChar *, unsigned int);
IMPORT(Handle, ShellExecuteW, Handle, const WChar *, const WChar *, const WChar *, const WChar *, int);
IMPORT(HResult, CoInitializeEx, void *, DWord);
IMPORT(HResult, CoCreateInstance, const Guid *, void *, DWord, const Guid *, void **);
IMPORT(void, CoUninitialize, void);
IMPORT(void, CoTaskMemFree, void *);
IMPORT(Handle, LoadLibraryW, const WChar *);
IMPORT(void *, GetProcAddress, Handle, const char *);
IMPORT(Handle, GetModuleHandleW, const WChar *);
IMPORT(Bool, SetEnvironmentVariableW, const WChar *, const WChar *);
IMPORT(Handle, FindFirstFileW, const WChar *, void *);
IMPORT(Bool, FindNextFileW, Handle, void *);
IMPORT(Bool, FindClose, Handle);
IMPORT(unsigned short, RegisterClassExW, const void *);
IMPORT(Handle, CreateWindowExW, DWord, const WChar *, const WChar *, DWord, int, int, int, int, Handle, Handle, Handle, void *);
IMPORT(long long, DefWindowProcW, Handle, unsigned int, UIntPtr, long long);
IMPORT(Bool, ShowWindow, Handle, int);
IMPORT(Bool, DestroyWindow, Handle);
IMPORT(int, GetMessageW, void *, Handle, unsigned int, unsigned int);
IMPORT(Bool, TranslateMessage, const void *);
IMPORT(long long, DispatchMessageW, const void *);
IMPORT(void, PostQuitMessage, int);
IMPORT(Bool, GetClientRect, Handle, void *);
IMPORT(Handle, LoadIconW, Handle, const WChar *);
IMPORT(Handle, LoadCursorW, Handle, const WChar *);
IMPORT(Bool, SetProcessDPIAware, void);
IMPORT(UIntPtr, SetTimer, Handle, UIntPtr, unsigned int, void *);
IMPORT(Bool, PostMessageW, Handle, unsigned int, UIntPtr, long long);
IMPORT(HResult, SHGetFolderPathW, Handle, int, Handle, DWord, WChar *);
IMPORT(Handle, WinHttpOpen, const WChar *, DWord, const WChar *, const WChar *, DWord);
IMPORT(Bool, WinHttpSetTimeouts, Handle, int, int, int, int);
IMPORT(Handle, WinHttpConnect, Handle, const WChar *, unsigned short, DWord);
IMPORT(Handle, WinHttpOpenRequest, Handle, const WChar *, const WChar *, const WChar *, const WChar *, const WChar **, DWord);
IMPORT(Bool, WinHttpSendRequest, Handle, const WChar *, DWord, void *, DWord, DWord, UIntPtr);
IMPORT(Bool, WinHttpReceiveResponse, Handle, void *);
IMPORT(Bool, WinHttpQueryHeaders, Handle, DWord, const WChar *, void *, DWord *, DWord *);
IMPORT(Bool, WinHttpReadData, Handle, void *, DWord, DWord *);
IMPORT(Bool, WinHttpCloseHandle, Handle);
IMPORT(int, BCryptOpenAlgorithmProvider, Handle *, const WChar *, const WChar *, DWord);
IMPORT(int, BCryptCreateHash, Handle, Handle *, unsigned char *, DWord, unsigned char *, DWord, DWord);
IMPORT(int, BCryptHashData, Handle, unsigned char *, DWord, DWord);
IMPORT(int, BCryptFinishHash, Handle, unsigned char *, DWord, DWord);
IMPORT(int, BCryptDestroyHash, Handle);
IMPORT(int, BCryptCloseAlgorithmProvider, Handle, DWord);

#include "payload.h"
#include "webview2loader.h"
#include "version.h"
#ifdef UPDATE_TEST
/* Variante de teste do CI: atualiza a partir de um servidor HTTP local. */
#define UPDATE_HOST L"127.0.0.1"
#define UPDATE_PORT 8765
#define UPDATE_FLAGS 0
#undef UPDATE_LATEST
#undef UPDATE_ROOT
#define UPDATE_LATEST L"/x/releases/latest/download/"
#define UPDATE_ROOT L"/x/releases/download/v"
#else
#define UPDATE_HOST L"github.com"
#define UPDATE_PORT 443
#define UPDATE_FLAGS 0x00800000 /* WINHTTP_FLAG_SECURE */
#endif

#ifdef HOMOLOGATION
#define GAME_FOLDER L"\\BRASFC V2 Homologacao"
#define SHORTCUT_FILE L"\\BRASFC V2 Homologacao.lnk"
#else
#define GAME_FOLDER L"\\BRASFC V2"
#define SHORTCUT_FILE L"\\BRASFC V2.lnk"
#endif

#define PATH_CAPACITY 1024
static WChar base[PATH_CAPACITY], page[PATH_CAPACITY], temp[PATH_CAPACITY], version_file[PATH_CAPACITY];
static WChar browser[PATH_CAPACITY], profile[PATH_CAPACITY];
static WChar self_path[PATH_CAPACITY], self_new[PATH_CAPACITY], self_old[PATH_CAPACITY];
/* Nome, na release, do próprio lançador (cada variante se atualiza com a mesma variante). */
#if defined(UPDATE_TEST)
#define SELF_NAME L"BRASFC-V2-teste.exe"
#elif defined(INSTALLER)
#define SELF_NAME L"BRASFC-V2-Setup.exe"
#else
#define SELF_NAME L"BRASFC-V2.exe"
#endif
#define ARGS_CAPACITY 8192
static WChar arguments[ARGS_CAPACITY];
static unsigned int used;
#ifdef INSTALLER
static WChar installed[PATH_CAPACITY], executable[PATH_CAPACITY], shortcut[PATH_CAPACITY], desktop[PATH_CAPACITY];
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

static Bool temp_name(void)
{
    WChar suffix[] = L"\\BRASFC-V2-00000000.tmp";
    DWord pid = WIN(GetCurrentProcessId)();
    for (int i = 18; i >= 11; --i) {
        static const WChar digits[] = L"0123456789abcdef";
        suffix[i] = digits[pid & 15];
        pid >>= 4;
    }
    return join(temp, base, suffix);
}

/* Grava um arquivo inteiro: primeiro num temporário, depois troca pelo definitivo. */
static Bool save_file(const WChar *path, const void *data, DWord size)
{
    DWord written = 0;
    if (!temp_name()) return 0;
    Handle file = WIN(CreateFileW)(temp, 0x40000000, 0, 0, 2, 0x80, 0);
    if (file == (Handle)(UIntPtr)-1) return 0;
    const Bool ok = WIN(WriteFile)(file, data, size, &written, 0);
    WIN(CloseHandle)(file);
    if (ok && written == size && WIN(MoveFileExW)(temp, path, 1)) return 1;
    WIN(DeleteFileW)(temp);
    return 0;
}

static Bool save_page(void)
{
    return save_file(page, payload, sizeof(payload));
}

/* ---------- versão local e atualização ----------
 * Pasta do jogo: BRASFC-V2.html (o jogo) e versao.txt (a versão desse arquivo).
 * Ao abrir, o lançador grava o jogo embutido se ele for igual ou mais novo que o local e depois
 * confere a última versão publicada: se for mais nova, baixa o BRASFC-V2.html dela. */
#define VERSION_CAPACITY 24
static char local_version[VERSION_CAPACITY], latest_version[VERSION_CAPACITY];

static Bool valid_version(const char *text)
{
    unsigned int digits = 0, parts = 1;
    for (unsigned int i = 0; text[i]; ++i) {
        if (text[i] >= '0' && text[i] <= '9') {
            if (++digits > 6) return 0;
        } else if (text[i] == '.' && digits && parts < 3) {
            ++parts;
            digits = 0;
        } else return 0;
    }
    return parts == 3 && digits;
}

/* Compara "a.b.c": >0 se a for mais nova, 0 se igual, <0 se mais velha. */
static int compare_versions(const char *a, const char *b)
{
    for (int part = 0; part < 3; ++part) {
        unsigned int x = 0, y = 0;
        while (*a >= '0' && *a <= '9') x = x * 10 + (unsigned int)(*a++ - '0');
        while (*b >= '0' && *b <= '9') y = y * 10 + (unsigned int)(*b++ - '0');
        if (x != y) return x > y ? 1 : -1;
        if (*a == '.') ++a;
        if (*b == '.') ++b;
    }
    return 0;
}

static void copy_version(char *output, const char *input)
{
    unsigned int i = 0;
    while (input[i] && i < VERSION_CAPACITY - 1) { output[i] = input[i]; ++i; }
    output[i] = 0;
}

/* Lê uma versão de um texto curto, ignorando espaços e quebras de linha no fim. */
static Bool parse_version(char *output, const char *input, DWord length)
{
    DWord i = 0;
    while (i < length && i < VERSION_CAPACITY - 1 && input[i] > ' ') { output[i] = input[i]; ++i; }
    output[i] = 0;
    return valid_version(output);
}

static Bool read_local_version(void)
{
    char buffer[VERSION_CAPACITY];
    DWord read = 0;
    if (WIN(GetFileAttributesW)(page) == 0xFFFFFFFF) return 0;
    Handle file = WIN(CreateFileW)(version_file, 0x80000000, 1, 0, 3, 0x80, 0);
    if (file == (Handle)(UIntPtr)-1) return 0;
    const Bool ok = WIN(ReadFile)(file, buffer, sizeof(buffer) - 1, &read, 0);
    WIN(CloseHandle)(file);
    return ok && parse_version(local_version, buffer, read);
}

static Bool write_local_version(const char *version)
{
    DWord length = 0;
    while (version[length]) ++length;
    if (!save_file(version_file, version, length)) return 0;
    copy_version(local_version, version);
    return 1;
}

/* Progresso da atualização pedida dentro do jogo: cada arquivo grande ocupa uma faixa da barra
 * (progress_from..progress_to, em décimos de %) e o lançador avisa a janela a cada pedaço baixado. */
static Handle progress_window;
static int progress_from, progress_to, progress_sent = -1;
static void progress(long long done, long long size)
{
    if (!progress_window || size <= 0) return;
    if (done > size) done = size;
    const int value = progress_from + (int)((progress_to - progress_from) * done / size);
    if (value - progress_sent < 5 && value != progress_to) return;
    progress_sent = value;
    WIN(PostMessageW)(progress_window, 0x8001, (UIntPtr)value, 0);
}

/* GET https://<UPDATE_HOST><UPDATE_PATH><name>. Com output, guarda até capacity bytes;
 * com file, grava o corpo no arquivo. Devolve o total de bytes, ou -1 em erro. */
static long long download(const WChar *folder, const WChar *name, char *output, DWord capacity, Handle file, int receive_timeout)
{
    static WChar object[PATH_CAPACITY];
    static char chunk[65536];
    long long total = -1;
    Handle session = 0, connection = 0, request = 0;
    if (!join(object, folder, name)) return -1;
    session = WIN(WinHttpOpen)(L"BRASFC-V2/" APP_VERSION_WIDE, 4, 0, 0, 0);
    if (!session) session = WIN(WinHttpOpen)(L"BRASFC-V2/" APP_VERSION_WIDE, 0, 0, 0, 0);
    if (!session) return -1;
    WIN(WinHttpSetTimeouts)(session, 4000, 4000, 4000, receive_timeout);
    connection = WIN(WinHttpConnect)(session, UPDATE_HOST, UPDATE_PORT, 0);
    if (connection) request = WIN(WinHttpOpenRequest)(connection, L"GET", object, 0, 0, 0, UPDATE_FLAGS);
    if (request && WIN(WinHttpSendRequest)(request, 0, 0, 0, 0, 0, 0) && WIN(WinHttpReceiveResponse)(request, 0)) {
        DWord status = 0, size = sizeof(status);
        if (WIN(WinHttpQueryHeaders)(request, 19 | 0x20000000, 0, &status, &size, 0) && status == 200) {
            DWord read = 0, expected = 0, expected_size = sizeof(expected);
            Bool ok;
            total = 0;
            if (!WIN(WinHttpQueryHeaders)(request, 5 | 0x20000000, 0, &expected, &expected_size, 0)) expected = 0;
            while ((ok = WIN(WinHttpReadData)(request, chunk, sizeof(chunk), &read)) && read) {
                if (output) {
                    if (total + read > capacity) { total = -1; break; }
                    for (DWord i = 0; i < read; ++i) output[total++] = chunk[i];
                } else {
                    DWord written = 0;
                    if (total + read > 64 * 1024 * 1024 ||
                        !WIN(WriteFile)(file, chunk, read, &written, 0) || written != read) { total = -1; break; }
                    total += read;
                    progress(total, expected);
                }
                read = 0;
            }
            if (!ok) total = -1; /* a conexão caiu no meio da leitura */
        }
    }
    if (request) WIN(WinHttpCloseHandle)(request);
    if (connection) WIN(WinHttpCloseHandle)(connection);
    WIN(WinHttpCloseHandle)(session);
    return total;
}

/* Autoatualização do próprio .exe: baixa a versão nova ao lado, renomeia o .exe em uso para .old
 * (o Windows permite renomear um executável aberto) e põe o novo no lugar. O .old some na próxima abertura. */
static Bool locate_self(void)
{
    const DWord length = WIN(GetModuleFileNameW)(0, self_path, PATH_CAPACITY);
    return length && length < PATH_CAPACITY && join(self_new, self_path, L".new") && join(self_old, self_path, L".old");
}

static int hex_value(char ch)
{
    if (ch >= '0' && ch <= '9') return ch - '0';
    if (ch >= 'a' && ch <= 'f') return ch - 'a' + 10;
    return -1;
}

static Bool expected_hash(const char *manifest, const WChar *name, unsigned char expected[32])
{
    for (const char *line = manifest; *line;) {
        const char *end = line;
        while (*end && *end != '\n') ++end;
        const char *next = *end ? end + 1 : end;
        if (end > line && end[-1] == '\r') --end;
        if (end - line > 66 && line[64] == ' ' && line[65] == ' ') {
            const char *file = line + 66;
            const WChar *part = name;
            while (file < end && *part && (unsigned char)*file == *part) { ++file; ++part; }
            if (file == end && !*part) {
                for (unsigned int i = 0; i < 32; ++i) {
                    const int high = hex_value(line[2 * i]), low = hex_value(line[2 * i + 1]);
                    if (high < 0 || low < 0) return 0;
                    expected[i] = (unsigned char)(high * 16 + low);
                }
                return 1;
            }
        }
        line = next;
    }
    return 0;
}

static Bool verify_download(const WChar *path, const unsigned char expected[32], Bool executable)
{
    static unsigned char buffer[65536];
    unsigned char digest[32];
    Handle algo = 0, hash = 0;
    Handle file = WIN(CreateFileW)(path, 0x80000000, 1, 0, 3, 0x80, 0);
    if (file == (Handle)(UIntPtr)-1) return 0;
    Bool ok = 0;
    DWord read = 0;
    if (WIN(BCryptOpenAlgorithmProvider)(&algo, L"SHA256", 0, 0) < 0 ||
        WIN(BCryptCreateHash)(algo, &hash, 0, 0, 0, 0, 0) < 0 ||
        !WIN(ReadFile)(file, buffer, sizeof(buffer), &read, 0) || read < 64) goto done;
    if (executable ? (buffer[0] != 'M' || buffer[1] != 'Z') :
        (buffer[0] != '<' || buffer[1] != '!' || (buffer[2] | 32) != 'd' || (buffer[3] | 32) != 'o')) goto done;
    do {
        if (WIN(BCryptHashData)(hash, buffer, read, 0) < 0 || !WIN(ReadFile)(file, buffer, sizeof(buffer), &read, 0)) goto done;
    } while (read);
    if (WIN(BCryptFinishHash)(hash, digest, sizeof(digest), 0) < 0) goto done;
    for (unsigned int i = 0; i < sizeof(digest); ++i) if (digest[i] != expected[i]) goto done;
    ok = 1;
done:
    if (hash) WIN(BCryptDestroyHash)(hash);
    if (algo) WIN(BCryptCloseAlgorithmProvider)(algo, 0);
    WIN(CloseHandle)(file);
    return ok;
}

static Bool download_verified(const WChar *folder, const WChar *name, const WChar *path, const char *manifest, Bool executable)
{
    unsigned char expected[32];
    if (!expected_hash(manifest, name, expected)) return 0;
    Handle file = WIN(CreateFileW)(path, 0x40000000, 0, 0, 2, 0x80, 0);
    if (file == (Handle)(UIntPtr)-1) return 0;
    const long long size = download(folder, name, 0, 0, file, 6000);
    WIN(CloseHandle)(file);
    if (size > 64 && verify_download(path, expected, executable)) return 1;
    WIN(DeleteFileW)(path);
    return 0;
}

static void update_self(const WChar *folder, const char *manifest)
{
    if (!locate_self() || !download_verified(folder, SELF_NAME, self_new, manifest, 1)) return;
    if (WIN(MoveFileExW)(self_path, self_old, 1)) {
        if (WIN(MoveFileExW)(self_new, self_path, 1)) return;
        WIN(MoveFileExW)(self_old, self_path, 1);
    }
    WIN(DeleteFileW)(self_new);
}

static Bool update_page(void)
{
#ifdef HOMOLOGATION
    return 0;
#endif
    static char manifest[4096];
    static WChar folder[PATH_CAPACITY], tag[VERSION_CAPACITY], staged[PATH_CAPACITY], previous[PATH_CAPACITY];
    char buffer[VERSION_CAPACITY];
    const long long length = download(UPDATE_LATEST, L"versao.txt", buffer, sizeof(buffer) - 1, 0, 3000);
    if (length <= 0 || !parse_version(latest_version, buffer, (DWord)length)) return 0;
    const Bool new_exe = compare_versions(latest_version, APP_VERSION) > 0;
    const Bool new_page = compare_versions(latest_version, local_version) > 0;
    if (!new_exe && !new_page) return 0;
    unsigned int i = 0;
    for (; latest_version[i]; ++i) tag[i] = (WChar)latest_version[i];
    tag[i] = 0;
    if (!join(folder, UPDATE_ROOT, tag) || !join(folder, folder, L"/")) return 0;
    const long long bytes = download(folder, L"SHA256SUMS.txt", manifest, sizeof(manifest) - 1, 0, 3000);
    if (bytes <= 0) return 0;
    manifest[bytes] = 0;
    if (!new_page) {
        progress_from = 0; progress_to = 1000;
        if (new_exe) update_self(folder, manifest);
        return 0;
    }
    progress_from = 0; progress_to = new_exe ? 450 : 1000;
    if (!temp_name() || !join(staged, temp, L".html") || !join(previous, temp, L".old") ||
        !download_verified(folder, L"BRASFC-V2.html", staged, manifest, 0)) return 0;
    Bool ok = 0;
    if (WIN(CopyFileW)(page, previous, 0) && WIN(MoveFileExW)(staged, page, 1)) {
        ok = write_local_version(latest_version);
        if (!ok && !WIN(MoveFileExW)(previous, page, 1)) return 0;
    }
    WIN(DeleteFileW)(staged);
    WIN(DeleteFileW)(previous);
    progress_from = 450; progress_to = 1000;
    if (ok && new_exe) update_self(folder, manifest);
    return ok;
}

#ifdef INSTALLER
static Bool create_shortcut(const WChar *path)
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

    if (WIN(CoInitializeEx)(0, 2) < 0) return 0;
    if (WIN(CoCreateInstance)(&clsid, 0, 1, &iid_shell_link, (void **)&link) >= 0) {
        if (((SetPath)link->methods[20])(link, installed) >= 0 &&
            ((QueryInterface)link->methods[0])(link, &iid_persist_file, (void **)&persist) >= 0) {
            ok = ((SaveFile)persist->methods[6])(persist, path, 1) >= 0;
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
    if (!join(installed, installed, GAME_FOLDER)) stop(L"O caminho de instalação é muito longo.", 1);
    WIN(CreateDirectoryW)(installed, 0);
    if (!join(installed, installed, L"\\BRASFC-V2.exe")) stop(L"O caminho de instalação é muito longo.", 1);
    const DWord length = WIN(GetModuleFileNameW)(0, executable, PATH_CAPACITY);
    if (!length || length >= PATH_CAPACITY) stop(L"Não foi possível localizar o instalador.", 1);
    if (WIN(lstrcmpiW)(executable, installed) == 0) return;
    if (WIN(MessageBoxW)(0, L"Instalar o BRASFC V2 para seu usuário?", L"BRASFC V2", 0x24) != 6) stop(0, 0);
    if (!WIN(CopyFileW)(executable, installed, 0)) stop(L"Não foi possível copiar o jogo para a pasta de programas.", 1);
    /* Atalho na área de trabalho (CSIDL_DESKTOPDIRECTORY) e no menu Iniciar. */
    if (WIN(SHGetFolderPathW)(0, 0x10, 0, 0, desktop) >= 0 && join(desktop, desktop, SHORTCUT_FILE)) create_shortcut(desktop);
    if (!environment(shortcut, L"APPDATA") ||
        !join(shortcut, shortcut, L"\\Microsoft\\Windows\\Start Menu\\Programs") || !join(shortcut, shortcut, SHORTCUT_FILE) || !create_shortcut(shortcut)) {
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

/* Endereço do jogo (file:///...BRASFC-V2.html#...), montado uma vez e usado pela janela e pelo Edge. */
static WChar address[ARGS_CAPACITY];

static Bool build_address(const WChar *hash)
{
    used = 0;
    arguments[0] = 0;
    if (!file_url(page) || !text(hash)) return 0;
    for (unsigned int i = 0; i <= used; ++i) address[i] = arguments[i];
    return 1;
}

/* aberto.txt: como o jogo foi aberto ("janela" ou "edge") e o endereço. Serve para o teste do CI e para suporte. */
static void report(const char *mode)
{
    static char line[ARGS_CAPACITY + 16];
    static WChar opened[PATH_CAPACITY];
    unsigned int n = 0;
    while (*mode) line[n++] = *mode++;
    line[n++] = ' ';
    for (unsigned int i = 0; address[i] && n < sizeof(line) - 2; ++i) line[n++] = (char)address[i];
    line[n++] = '\n';
    if (join(opened, base, L"\\aberto.txt")) save_file(opened, line, n);
}

static Bool open_window(void)
{
    if (!find_browser() || !join(profile, base, L"\\Perfil")) return 0;
    used = 0;
    arguments[0] = 0;
    if (!text(L"--app=\"") || !text(address) || !text(L"\" --user-data-dir=\"") || !text(profile) ||
        !text(L"\" --no-first-run --no-default-browser-check --disable-sync --window-size=1440,900")) return 0;
    if ((UIntPtr)WIN(ShellExecuteW)(0, L"open", browser, arguments, base, 3) <= 32) return 0;
    report("edge");
    return 1;
}

/* ---------- janela própria: Win32 + WebView2 (o motor do Edge, sem a moldura do navegador) ----------
 * O WebView2Loader.dll vai embutido no .exe e é gravado na pasta local. Sem o runtime WebView2
 * (Windows antigo), o jogo abre no Edge/Chrome em modo aplicativo, como antes. */
typedef struct { int left, top, right, bottom; } Rect;
typedef struct { unsigned char a, r, g, b; } Color;
typedef struct { Handle window; unsigned int message; UIntPtr wparam; long long lparam; DWord time; int x, y; DWord extra; } Message;
typedef long long (*WindowProcedure)(Handle, unsigned int, UIntPtr, long long);
typedef struct {
    unsigned int size, style;
    WindowProcedure procedure;
    int class_extra, window_extra;
    Handle instance, icon, cursor, background;
    const WChar *menu, *name;
    Handle small_icon;
} WindowClass;
typedef struct { DWord attributes, times[6], size_high, size_low, reserved[2]; WChar name[260], short_name[14]; } FindData;

typedef HResult (*CreateEnvironment)(const WChar *, const WChar *, void *, void *);
typedef HResult (*CallPointer)(ComObject *, void *);
typedef HResult (*CallPointers)(ComObject *, void *, void *);
typedef HResult (*CallInt)(ComObject *, int);
typedef HResult (*CallBounds)(ComObject *, Rect);
typedef HResult (*CallColor)(ComObject *, Color);
typedef HResult (*CallText)(ComObject *, const WChar *);
typedef DWord (*CallRelease)(ComObject *);
#define METHOD(object, index, type) ((type)(object)->methods[index])

static Handle window;
static ComObject *controller, *webview;
static Bool use_edge, reported, closing;
static long long token;
static WChar loader[PATH_CAPACITY], window_data[PATH_CAPACITY], from[PATH_CAPACITY], to[PATH_CAPACITY];

static void resize(void)
{
    Rect bounds;
    if (controller && WIN(GetClientRect)(window, &bounds)) METHOD(controller, 6, CallBounds)(controller, bounds);
}

static void update_progress(int value);
static void update_finished(int result);
static long long window_procedure(Handle handle, unsigned int message, UIntPtr wparam, long long lparam)
{
    switch (message) {
    case 0x0005: /* WM_SIZE */
        resize();
        return 0;
    case 0x0003: /* WM_MOVE: listas (select) abrem no lugar certo */
        if (controller) METHOD(controller, 23, CallRelease)(controller);
        break;
    case 0x0007: /* WM_SETFOCUS */
        if (controller) METHOD(controller, 12, CallInt)(controller, 0);
        return 0;
    case 0x0024: { /* WM_GETMINMAXINFO: tamanho mínimo da janela */
        int *info = (int *)lparam;
        info[6] = 1024;
        info[7] = 640;
        return 0;
    }
    case 0x0010: /* WM_CLOSE: o jogo grava o save e responde "fechar" (ou desiste em 6 s) */
        if (webview && !closing && METHOD(webview, 33, CallText)(webview, L"fechar") >= 0) {
            closing = 1;
            WIN(ShowWindow)(handle, 0);
            WIN(SetTimer)(handle, 1, 6000, 0);
            return 0;
        }
        break;
    case 0x8001: /* progresso da atualização (décimos de %) */
        update_progress((int)wparam);
        return 0;
    case 0x8002: /* atualização terminou: 1 baixada, 0 nada novo, 2 erro */
        update_finished((int)wparam);
        return 0;
    case 0x0113: /* WM_TIMER */
        WIN(DestroyWindow)(handle);
        return 0;
    case 0x0002: /* WM_DESTROY */
        if (controller) METHOD(controller, 24, CallRelease)(controller);
        controller = 0;
        WIN(PostQuitMessage)(0);
        return 0;
    }
    return WIN(DefWindowProcW)(handle, message, wparam, lparam);
}

/* Os retornos assíncronos do WebView2 são objetos COM mínimos: um vtable com QueryInterface,
 * AddRef, Release e Invoke. São estáticos, então AddRef/Release não contam nada. */
static HResult handler_query(ComObject *self, const Guid *iid, void **output)
{
    (void)iid;
    *output = self;
    return 0;
}

static DWord handler_count(ComObject *self)
{
    (void)self;
    return 1;
}

static void give_up(void)
{
    use_edge = 1;
    WIN(DestroyWindow)(window);
}

static HResult navigation_completed(ComObject *self, ComObject *sender, ComObject *args)
{
    (void)self;
    (void)sender;
    Bool success = 0;
    if (!reported && METHOD(args, 3, CallPointer)(args, &success) >= 0 && success) {
        reported = 1;
        report("janela");
    }
    return 0;
}

/* Links externos (página de downloads, fonte do banco) abrem no navegador padrão. */
static HResult new_window_requested(ComObject *self, ComObject *sender, ComObject *args)
{
    (void)self;
    (void)sender;
    WChar *uri = 0;
    if (METHOD(args, 3, CallPointer)(args, &uri) >= 0 && uri) {
        if ((uri[0] | 32) == 'h' && (uri[1] | 32) == 't' && (uri[2] | 32) == 't' && (uri[3] | 32) == 'p') {
            WIN(ShellExecuteW)(0, L"open", uri, 0, 0, 1);
        }
        WIN(CoTaskMemFree)(uri);
    }
    METHOD(args, 6, CallInt)(args, 1);
    return 0;
}

static HResult close_requested(ComObject *self, ComObject *sender, ComObject *args)
{
    (void)self;
    (void)sender;
    (void)args;
    WIN(DestroyWindow)(window);
    return 0;
}

/* Barra de título nas cores do jogo (escura, ou clara no tema claro) em vez da barra branca do Windows.
 * Windows 11 aceita a cor exata; no Windows 10 vale o modo escuro; sem a dwmapi fica a barra padrão. */
typedef HResult (*SetAttribute)(Handle, DWord, const void *, DWord);
static SetAttribute window_attribute;
static void paint_caption(Bool light)
{
    if (!window_attribute || !window) return;
    Bool dark = !light;
    if (window_attribute(window, 20, &dark, sizeof dark) < 0) window_attribute(window, 19, &dark, sizeof dark);
    DWord caption = light ? 0x00F4F1EE : 0x0016110C; /* #eef1f4 / #0c1116 (BGR) */
    DWord ink = light ? 0x0026190F : 0x00F7F3EE;     /* #0f1926 / #eef3f7 */
    window_attribute(window, 35, &caption, sizeof caption); /* cor da barra */
    window_attribute(window, 36, &ink, sizeof ink);         /* cor do título */
    window_attribute(window, 34, &caption, sizeof caption); /* borda */
}

static Bool same(const WChar *a, const WChar *b);
typedef HResult (*CallTextOut)(ComObject *, WChar **);

/* ---------- atualização pedida dentro do jogo ----------
 * O jogo manda "atualizar"; um trabalhador baixa e confere a versão nova (o mesmo caminho da abertura)
 * enquanto a janela recebe "atualizacao:progresso:<décimos de %>", e no fim "atualizacao:pronta:<versão>",
 * "atualizacao:nada" ou "atualizacao:erro". Com "reiniciar" o lançador fecha a janela e se abre de novo. */
static Bool updating, restarting;
static void post_text(const WChar *text)
{
    if (webview) METHOD(webview, 33, CallText)(webview, text);
}
static void post_status(const WChar *prefix, const char *tail)
{
    static WChar line[96];
    unsigned int i = 0;
    while (prefix[i] && i < 60) { line[i] = prefix[i]; ++i; }
    for (unsigned int j = 0; tail[j] && i < 94; ++j) line[i++] = (WChar)tail[j];
    line[i] = 0;
    post_text(line);
}
static void update_progress(int value)
{
    char digits[8];
    int n = 0;
    char reversed[8];
    do { reversed[n++] = (char)('0' + value % 10); value /= 10; } while (value && n < 7);
    for (int i = 0; i < n; ++i) digits[i] = reversed[n - 1 - i];
    digits[n] = 0;
    post_status(L"atualizacao:progresso:", digits);
}
static DWord update_worker(void *unused)
{
    (void)unused;
    const Bool ok = update_page();
    progress_window = 0;
    /* Sem versão lida, ou com versão mais nova que não foi gravada: erro. */
    const int result = ok ? 1 : !latest_version[0] || compare_versions(latest_version, local_version) > 0 ? 2 : 0;
    WIN(PostMessageW)(window, 0x8002, (UIntPtr)result, 0);
    return 0;
}
static void update_finished(int result)
{
    updating = 0;
    if (result == 1) post_status(L"atualizacao:pronta:", latest_version);
    else if (result == 0) post_status(L"atualizacao:nada:", latest_version);
    else post_text(L"atualizacao:erro");
}
static void start_update(void)
{
    if (updating) return;
    updating = 1;
    latest_version[0] = 0;
    progress_sent = -1;
    progress_window = window;
    post_text(L"atualizacao:progresso:0"); /* o jogo sabe na hora que este lançador baixa sozinho */
    if (!WIN(CreateThread)(0, 0, update_worker, 0, 0, 0)) { progress_window = 0; update_finished(2); }
}
static HResult message_received(ComObject *self, ComObject *sender, ComObject *args)
{
    (void)self;
    (void)sender;
    /* O jogo avisa o tema ("tema:claro"/"tema:escuro") e responde "fechar" quando terminou de gravar. */
    WChar *message = 0;
    if (args && METHOD(args, 5, CallTextOut)(args, &message) >= 0 && message) {
        if (same(message, L"tema:claro")) paint_caption(1);
        else if (same(message, L"tema:escuro")) paint_caption(0);
        else if (same(message, L"atualizar")) start_update();
        else if (same(message, L"reiniciar")) { restarting = 1; WIN(DestroyWindow)(window); }
        else if (closing) WIN(DestroyWindow)(window);
        WIN(CoTaskMemFree)(message);
        return 0;
    }
    if (closing) WIN(DestroyWindow)(window);
    return 0;
}

static void *message_methods[] = {handler_query, handler_count, handler_count, message_received};
static ComObject message_handler = {message_methods};
static void *navigation_methods[] = {handler_query, handler_count, handler_count, navigation_completed};
static void *new_window_methods[] = {handler_query, handler_count, handler_count, new_window_requested};
static void *close_methods[] = {handler_query, handler_count, handler_count, close_requested};
static ComObject navigation_handler = {navigation_methods}, new_window_handler = {new_window_methods}, close_handler = {close_methods};

static HResult controller_ready(ComObject *self, HResult result, ComObject *created)
{
    static const Guid iid_settings3 = {0xfdb5ab74, 0xaf33, 0x4854, {0x84,0xf0,0x0a,0x63,0x1d,0xeb,0x5e,0xba}};
    static const Guid iid_controller2 = {0xc979903e, 0xd4ca, 0x4228, {0x92,0xeb,0x47,0xee,0x3f,0xa9,0x6e,0xab}};
    ComObject *settings = 0, *settings3 = 0, *controller2 = 0;
    (void)self;
    if (result < 0 || !created || !window) {
        give_up();
        return 0;
    }
    controller = created;
    METHOD(controller, 1, CallRelease)(controller);
    if (METHOD(controller, 25, CallPointer)(controller, &webview) < 0 || !webview) {
        give_up();
        return 0;
    }
    /* Fundo escuro do jogo enquanto a página carrega (sem clarão branco). */
    if (METHOD(controller, 0, CallPointers)(controller, (void *)&iid_controller2, &controller2) >= 0 && controller2) {
        const Color background = {255, 0x0c, 0x11, 0x16};
        METHOD(controller2, 27, CallColor)(controller2, background);
        METHOD(controller2, 2, CallRelease)(controller2);
    }
    /* Sem cara de navegador: sem menu de contexto, DevTools, barra de status, zoom e atalhos (F5, Ctrl+P...). */
    if (METHOD(webview, 3, CallPointer)(webview, &settings) >= 0 && settings) {
        METHOD(settings, 10, CallInt)(settings, 0);
        METHOD(settings, 12, CallInt)(settings, 0);
        METHOD(settings, 14, CallInt)(settings, 0);
        METHOD(settings, 18, CallInt)(settings, 0);
        if (METHOD(settings, 0, CallPointers)(settings, (void *)&iid_settings3, &settings3) >= 0 && settings3) {
            METHOD(settings3, 24, CallInt)(settings3, 0);
            METHOD(settings3, 2, CallRelease)(settings3);
        }
        METHOD(settings, 2, CallRelease)(settings);
    }
    METHOD(webview, 15, CallPointers)(webview, &navigation_handler, &token);
    METHOD(webview, 44, CallPointers)(webview, &new_window_handler, &token);
    METHOD(webview, 59, CallPointers)(webview, &close_handler, &token);
    METHOD(webview, 34, CallPointers)(webview, &message_handler, &token);
    resize();
    if (METHOD(webview, 5, CallText)(webview, address) < 0) {
        give_up();
        return 0;
    }
    METHOD(controller, 12, CallInt)(controller, 0);
    return 0;
}

static void *controller_methods[] = {handler_query, handler_count, handler_count, controller_ready};
static ComObject controller_handler = {controller_methods};

static HResult environment_ready(ComObject *self, HResult result, ComObject *environment)
{
    (void)self;
    if (result < 0 || !environment || !window ||
        METHOD(environment, 3, CallPointers)(environment, window, &controller_handler) < 0) give_up();
    return 0;
}

static void *environment_methods[] = {handler_query, handler_count, handler_count, environment_ready};
static ComObject environment_handler = {environment_methods};

static Bool same(const WChar *a, const WChar *b)
{
    while (*a && *a == *b) ++a, ++b;
    return *a == *b;
}

/* Copia uma pasta (from -> to) recursivamente, sem os caches; não sobrescreve nada. */
static void copy_tree(unsigned int from_length, unsigned int to_length)
{
    static const WChar *skipped[] = {L".", L"..", L"Cache", L"Code Cache", L"GPUCache", L"DawnCache",
        L"DawnGraphiteCache", L"DawnWebGPUCache", L"GrShaderCache", L"ShaderCache", L"Crashpad"};
    FindData data;
    WIN(CreateDirectoryW)(to, 0);
    if (!join(from + from_length, L"\\*", L"")) return;
    Handle search = WIN(FindFirstFileW)(from, &data);
    from[from_length] = 0;
    if (search == (Handle)(UIntPtr)-1) return;
    do {
        Bool skip = 0;
        for (unsigned int i = 0; i < sizeof(skipped) / sizeof(*skipped); ++i) skip |= same(data.name, skipped[i]);
        if (skip) continue;
        unsigned int a = from_length, b = to_length;
        from[a++] = L'\\';
        to[b++] = L'\\';
        for (unsigned int i = 0; data.name[i] && a < PATH_CAPACITY - 4 && b < PATH_CAPACITY - 4; ++i) {
            from[a++] = data.name[i];
            to[b++] = data.name[i];
        }
        from[a] = 0;
        to[b] = 0;
        if (data.attributes & 0x10) copy_tree(a, b);
        else WIN(CopyFileW)(from, to, 1);
        from[from_length] = 0;
        to[to_length] = 0;
    } while (WIN(FindNextFileW)(search, &data));
    WIN(FindClose)(search);
}

/* Os saves das versões anteriores ficaram no perfil do Edge (Perfil\Default); na primeira abertura
 * na janela própria, eles são copiados para o perfil do WebView2 (Janela\EBWebView\Default). */
static void bring_saves(void)
{
    if (!join(from, base, L"\\Perfil\\Default") || WIN(GetFileAttributesW)(from) == 0xFFFFFFFF) return;
    if (!join(to, window_data, L"\\EBWebView")) return;
    WIN(CreateDirectoryW)(window_data, 0);
    WIN(CreateDirectoryW)(to, 0);
    if (!join(to, to, L"\\Default") || WIN(GetFileAttributesW)(to) != 0xFFFFFFFF) return;
    unsigned int a = 0, b = 0;
    while (from[a]) ++a;
    while (to[b]) ++b;
    copy_tree(a, b);
}

static Bool open_game(void)
{
    static WChar flags[64];
    if (!join(loader, base, L"\\" WEBVIEW2_LOADER_NAME) || !join(window_data, base, L"\\Janela")) return 0;
    if (WIN(GetFileAttributesW)(loader) == 0xFFFFFFFF && !save_file(loader, webview2_loader, sizeof(webview2_loader))) return 0;
    Handle library = WIN(LoadLibraryW)(loader);
    CreateEnvironment create = library ? (CreateEnvironment)WIN(GetProcAddress)(library, "CreateCoreWebView2EnvironmentWithOptions") : 0;
    if (!create) return 0;
    bring_saves();
    /* PCs antigos (como as Intel HD 2000/3000) ficam fora da lista de GPUs do Chromium e desenham tudo
     * no processador; com a GPU liberada as animações ficam fluidas. Quem definir a variável manda nela. */
    if (!WIN(GetEnvironmentVariableW)(L"WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS", flags, 64))
        WIN(SetEnvironmentVariableW)(L"WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS", L"--ignore-gpu-blocklist");
    /* Nitidez em telas com escala (125%, 150%): por monitor (Windows 10+) ou do sistema. */
    typedef Bool (*SetAwareness)(Handle);
    Handle user32 = WIN(GetModuleHandleW)(L"user32.dll");
    SetAwareness aware = user32 ? (SetAwareness)WIN(GetProcAddress)(user32, "SetProcessDpiAwarenessContext") : 0;
    if (!aware || !aware((Handle)(long long)-4)) WIN(SetProcessDPIAware)();
    if (WIN(CoInitializeEx)(0, 2) < 0) return 0;

    Handle instance = WIN(GetModuleHandleW)(0);
    WindowClass kind = {sizeof(WindowClass), 3, window_procedure, 0, 0, instance,
        WIN(LoadIconW)(instance, (const WChar *)(UIntPtr)1), WIN(LoadCursorW)(0, (const WChar *)(UIntPtr)32512),
        (Handle)(UIntPtr)(8 + 1), 0, L"BRASFC.V2", 0};
    if (!WIN(RegisterClassExW)(&kind)) return 0;
    window = WIN(CreateWindowExW)(0, L"BRASFC.V2", L"BRASFC V2", 0x00CF0000, (int)0x80000000, 0, (int)0x80000000, 0,
        0, 0, instance, 0);
    if (!window) return 0;
    Handle dwm = WIN(LoadLibraryW)(L"dwmapi.dll");
    window_attribute = dwm ? (SetAttribute)WIN(GetProcAddress)(dwm, "DwmSetWindowAttribute") : 0;
    paint_caption(0);
    WIN(ShowWindow)(window, 3); /* maximizada */
    const WChar *runtime = 0;
#ifdef UPDATE_TEST
    /* Teste do CI: BRASFC_TESTE_RUNTIME aponta para uma pasta sem WebView2 e simula um Windows sem o runtime. */
    static WChar missing[PATH_CAPACITY];
    if (environment(missing, L"BRASFC_TESTE_RUNTIME")) runtime = missing;
#endif
    if (create(runtime, window_data, 0, &environment_handler) < 0) {
        Handle closing = window;
        window = 0;
        WIN(DestroyWindow)(closing);
        return 0;
    }
    Message message;
    while (WIN(GetMessageW)(&message, 0, 0, 0) > 0) {
        WIN(TranslateMessage)(&message);
        WIN(DispatchMessageW)(&message);
    }
    return !use_edge;
}

void entry(void)
{
#ifdef INSTALLER
    install_if_needed();
#endif
    if (!environment(base, L"LOCALAPPDATA") || !join(base, base, GAME_FOLDER) ||
        !join(page, base, L"\\BRASFC-V2.html") || !join(version_file, base, L"\\versao.txt"))
        stop(L"Não foi possível localizar a pasta local do jogo.", 1);
    WIN(CreateDirectoryW)(base, 0);
    if (locate_self()) WIN(DeleteFileW)(self_old); /* sobra da última autoatualização */
    /* O jogo embutido substitui o local, a menos que o local seja uma versão mais nova já baixada. */
    if (!read_local_version() || compare_versions(APP_VERSION, local_version) >= 0) {
        if (!save_page() || !write_local_version(APP_VERSION)) stop(L"Não foi possível gravar os arquivos locais do jogo.", 1);
    }
    static WChar hash[48];
    if (update_page()) {
        unsigned int i = 0;
        join(hash, L"#atualizado=", L"");
        while (hash[i]) ++i;
        for (unsigned int j = 0; latest_version[j] && i < 47; ++j) hash[i++] = (WChar)latest_version[j];
        hash[i] = 0;
    } else join(hash, L"#app", L"");
    if (!build_address(hash)) stop(L"O caminho do jogo é muito longo.", 1);
    if (open_game()) {
        /* "Reiniciar" depois de baixar: espera o WebView2 soltar o perfil e abre o lançador de novo. */
        if (restarting && locate_self()) {
            WIN(Sleep)(1500);
            WIN(ShellExecuteW)(0, L"open", self_path, 0, base, 1);
        }
        stop(0, 0);
    }
    if (open_window()) stop(0, 0);
    if ((UIntPtr)WIN(ShellExecuteW)(0, L"open", page, 0, base, 1) <= 32) {
        stop(L"Não foi possível abrir o jogo no navegador padrão.", 1);
    }
    stop(0, 0);
}

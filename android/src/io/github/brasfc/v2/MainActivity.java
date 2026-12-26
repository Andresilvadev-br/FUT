package io.github.brasfc.v2;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.ActivityInfo;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.util.Log;
import android.view.View;
import android.view.Window;
import android.view.WindowManager;
import android.webkit.ConsoleMessage;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.HashMap;
import java.util.Locale;
import java.util.Map;

/**
 * BRASFC V2 para Android.
 *
 * O jogo é o mesmo BRASFC-V2.html do Windows, servido de dentro do app em https://appassets.androidplatform.net/
 * (endereço reservado do Android para isso), para que localStorage e IndexedDB guardem as carreiras.
 *
 * Atualização, igual ao lançador do Windows: o app confere a release mais nova do GitHub, baixa o BRASFC-V2.html,
 * confere o SHA-256 em SHA256SUMS.txt e passa a abrir a versão baixada. O jogo conversa com o app pelo mesmo
 * canal do WebView2 (src/mobile.js cria window.chrome.webview em cima desta ponte):
 *   jogo  -> app: "atualizar", "reiniciar", "fechar"
 *   app -> jogo: "atualizacao:progresso:<décimos de %>", "atualizacao:pronta:<versão>", "atualizacao:nada:<versão>",
 *                "atualizacao:erro", "atualizacao:baixada:<versão>" (baixada sozinha ao abrir; vale na próxima abertura)
 * Se a própria casca Android mudar (BuildInfo.SHELL), o app oferece baixar o APK novo.
 */
public class MainActivity extends Activity {
    private static final String HOST = "appassets.androidplatform.net";
    private static final String HOME = "https://" + HOST + "/index.html";
    private static final int PICK_FILE = 41, SAVE_FILE = 42;

    private WebView web;
    private final Handler main = new Handler(Looper.getMainLooper());
    private ValueCallback<Uri[]> pickCallback;
    private String pendingSaveText;
    private volatile boolean updating;
    private SharedPreferences prefs;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        prefs = getSharedPreferences("brasfc", MODE_PRIVATE);
        applyOrientation(prefs.getString("tela", "auto"));
        Window window = getWindow();
        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        window.setStatusBarColor(Color.parseColor("#0b1016"));
        window.setNavigationBarColor(Color.parseColor("#0b1016"));
        if (Build.VERSION.SDK_INT >= 28) {
            // SHORT_EDGES (Android 9+): usa a tela toda, o jogo respeita o entalhe pelo CSS. Por reflexão para compilar com SDKs antigos.
            WindowManager.LayoutParams params = window.getAttributes();
            try { WindowManager.LayoutParams.class.getField("layoutInDisplayCutoutMode").setInt(params, 1); window.setAttributes(params); }
            catch (Exception ignored) { /* aparelho sem entalhe */ }
        }

        web = new WebView(this);
        web.setBackgroundColor(Color.parseColor("#0b1016"));
        WebSettings settings = web.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setDatabaseEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setMediaPlaybackRequiresUserGesture(false);
        settings.setTextZoom(100); // a fonte do sistema não estica o layout do jogo
        settings.setSupportZoom(false);
        // Respeita o meta viewport do jogo (ele reduz a escala no celular para caber mais na tela).
        settings.setUseWideViewPort(true);
        settings.setLoadWithOverviewMode(true);
        settings.setBuiltInZoomControls(false);
        settings.setUserAgentString(settings.getUserAgentString() + " BRASFC-Android/" + BuildInfo.GAME_VERSION);
        web.addJavascriptInterface(new Bridge(), "BRASFCAndroid");
        web.setWebViewClient(new Client());
        web.setWebChromeClient(new Chrome());
        setContentView(web);
        immersive();

        if (state == null || web.restoreState(state) == null) web.loadUrl(HOME + "#app");
        // Confere atualização ao abrir, sem atrasar o jogo.
        new Thread(new Runnable() { public void run() { checkInBackground(); } }, "brasfc-update").start();
    }

    @Override
    protected void onSaveInstanceState(Bundle out) {
        super.onSaveInstanceState(out);
        if (web != null) web.saveState(out);
    }

    @Override
    public void onWindowFocusChanged(boolean focus) {
        super.onWindowFocusChanged(focus);
        if (focus) immersive();
    }

    @SuppressWarnings("deprecation")
    private void immersive() {
        web.setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_FULLSCREEN
            | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_STABLE
            | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
    }

    @Override
    protected void onPause() { super.onPause(); if (web != null) web.onPause(); }

    @Override
    protected void onResume() { super.onResume(); if (web != null) { web.onResume(); immersive(); } }

    @Override
    @SuppressWarnings("deprecation")
    public void onBackPressed() {
        // O jogo fecha janelas, gaveta e grade "Mais"; se não havia nada aberto, o app vai para o fundo.
        web.evaluateJavascript("(window.BRASFCMobile && BRASFCMobile.back && BRASFCMobile.back()) ? '1' : ''",
            new ValueCallback<String>() { public void onReceiveValue(String value) { if (!"\"1\"".equals(value)) moveTaskToBack(true); } });
    }

    private void applyOrientation(String value) {
        // Celular (menor lado abaixo de 600 dp) joga só em pé; a preferência vale apenas no tablet.
        if (getResources().getConfiguration().smallestScreenWidthDp < 600) {
            setRequestedOrientation(ActivityInfo.SCREEN_ORIENTATION_SENSOR_PORTRAIT);
            return;
        }
        int mode = "deitada".equals(value) ? ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE
            : "em-pe".equals(value) ? ActivityInfo.SCREEN_ORIENTATION_SENSOR_PORTRAIT
            : ActivityInfo.SCREEN_ORIENTATION_FULL_USER;
        setRequestedOrientation(mode);
    }

    private void send(final String message) {
        final String quoted = "'" + message.replace("\\", "\\\\").replace("'", "\\'") + "'";
        main.post(new Runnable() { public void run() { web.evaluateJavascript("window.BRASFCMobile && BRASFCMobile.receive(" + quoted + ")", null); } });
    }

    /* ---------- versão do jogo: a embutida no APK ou a baixada ---------- */
    private File gameDir() { File dir = new File(getFilesDir(), "jogo"); dir.mkdirs(); return dir; }

    private String downloadedVersion() {
        File html = new File(gameDir(), "BRASFC-V2.html"), version = new File(gameDir(), "versao.txt");
        if (!html.isFile() || !version.isFile()) return "";
        try { return new String(readAll(new FileInputStream(version)), StandardCharsets.UTF_8).trim(); } catch (IOException e) { return ""; }
    }

    /** Versão que abre: a baixada, se for mais nova que a do APK. */
    private String currentVersion() {
        String got = downloadedVersion();
        return newer(got, BuildInfo.GAME_VERSION) ? got : BuildInfo.GAME_VERSION;
    }

    private InputStream gameHtml() throws IOException {
        String got = downloadedVersion();
        if (newer(got, BuildInfo.GAME_VERSION)) return new FileInputStream(new File(gameDir(), "BRASFC-V2.html"));
        return getAssets().open("BRASFC-V2.html");
    }

    static boolean newer(String a, String b) {
        int[] x = parts(a), y = parts(b);
        for (int i = 0; i < 3; i++) if (x[i] != y[i]) return x[i] > y[i];
        return false;
    }

    private static int[] parts(String text) {
        int[] out = new int[3];
        if (text == null) return out;
        String[] bits = text.trim().replaceFirst("^v", "").split("\\.");
        for (int i = 0; i < 3 && i < bits.length; i++) {
            try { out[i] = Integer.parseInt(bits[i].replaceAll("[^0-9]", "")); } catch (NumberFormatException e) { out[i] = 0; }
        }
        return out;
    }

    /* ---------- atualização ---------- */
    private static byte[] readAll(InputStream in) throws IOException {
        try (InputStream input = in) {
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            byte[] buffer = new byte[16384];
            for (int n; (n = input.read(buffer)) > 0; ) out.write(buffer, 0, n);
            return out.toByteArray();
        }
    }

    private interface Progress { void at(long done, long total); }

    private static byte[] fetch(String address, int limit, Progress progress) throws IOException {
        HttpURLConnection http = (HttpURLConnection) new URL(address).openConnection();
        http.setConnectTimeout(8000);
        http.setReadTimeout(20000);
        http.setInstanceFollowRedirects(true);
        http.setRequestProperty("User-Agent", "BRASFC-Android/" + BuildInfo.GAME_VERSION);
        try {
            if (http.getResponseCode() != 200) throw new IOException("HTTP " + http.getResponseCode() + " em " + address);
            long total = http.getContentLength();
            try (InputStream in = http.getInputStream()) {
                ByteArrayOutputStream out = new ByteArrayOutputStream();
                byte[] buffer = new byte[32768];
                long done = 0;
                for (int n; (n = in.read(buffer)) > 0; ) {
                    out.write(buffer, 0, n);
                    done += n;
                    if (done > limit) throw new IOException("arquivo grande demais");
                    if (progress != null) progress.at(done, total);
                }
                return out.toByteArray();
            }
        } finally { http.disconnect(); }
    }

    private static String text(byte[] bytes) { return new String(bytes, StandardCharsets.UTF_8).trim(); }

    private static String sha256(byte[] data) throws IOException {
        try {
            byte[] hash = MessageDigest.getInstance("SHA-256").digest(data);
            StringBuilder out = new StringBuilder();
            for (byte b : hash) out.append(String.format(Locale.ROOT, "%02x", b));
            return out.toString();
        } catch (Exception e) { throw new IOException(e); }
    }

    private static Map<String, String> sums(String listing) {
        Map<String, String> out = new HashMap<>();
        for (String line : listing.split("\n")) {
            String[] bits = line.trim().split("\\s+\\*?");
            if (bits.length >= 2 && bits[0].matches("[0-9a-f]{64}")) out.put(bits[bits.length - 1], bits[0]);
        }
        return out;
    }

    /** Baixa e grava a versão nova. Devolve a versão que fica valendo. */
    private String download(final boolean report) throws IOException {
        String latest = text(fetch(BuildInfo.LATEST + "versao.txt", 64, null));
        if (!latest.matches("\\d+\\.\\d+\\.\\d+")) throw new IOException("versão inválida: " + latest);
        checkShell();
        if (!newer(latest, currentVersion())) return currentVersion();
        String root = BuildInfo.ROOT + latest + "/";
        Map<String, String> sums = sums(new String(fetch(root + "SHA256SUMS.txt", 1 << 16, null), StandardCharsets.UTF_8));
        String expected = sums.get("BRASFC-V2.html");
        if (expected == null) throw new IOException("SHA256SUMS sem o jogo");
        final long[] last = {0};
        byte[] html = fetch(root + "BRASFC-V2.html", 64 << 20, new Progress() {
            public void at(long done, long total) {
                if (!report || total <= 0) return;
                long now = System.currentTimeMillis();
                if (now - last[0] < 120) return;
                last[0] = now;
                send("atualizacao:progresso:" + Math.min(999, done * 1000 / total));
            }
        });
        if (!sha256(html).equals(expected)) throw new IOException("SHA-256 não confere");
        File dir = gameDir(), temp = new File(dir, "BRASFC-V2.html.novo"), version = new File(dir, "versao.txt");
        try (OutputStream out = new FileOutputStream(temp)) { out.write(html); }
        if (!temp.renameTo(new File(dir, "BRASFC-V2.html"))) throw new IOException("não foi possível gravar o jogo");
        try (OutputStream out = new FileOutputStream(version)) { out.write(latest.getBytes(StandardCharsets.UTF_8)); }
        return latest;
    }

    private void checkInBackground() {
        if (updating) return;
        updating = true;
        try {
            String before = currentVersion(), now = download(false);
            if (newer(now, before)) send("atualizacao:baixada:" + now);
        } catch (IOException ignored) {
            // Sem internet: segue com a versão que já tem.
        } finally { updating = false; }
    }

    /** A casca Android mudou (permissões, ponte nova)? Oferece o APK novo. */
    private void checkShell() {
        if (prefs.getBoolean("apk-avisado-" + BuildInfo.SHELL, false)) return;
        try {
            String remote = text(fetch(BuildInfo.LATEST + "android.txt", 64, null));
            int shell = Integer.parseInt(remote.replaceAll("[^0-9]", ""));
            if (shell <= BuildInfo.SHELL) return;
            main.post(new Runnable() { public void run() {
                if (isFinishing()) return;
                new AlertDialog.Builder(MainActivity.this)
                    .setTitle("Nova versão do app")
                    .setMessage("Saiu uma versão nova do aplicativo BRASFC V2 para Android. Baixe e instale por cima: suas carreiras continuam salvas.")
                    .setPositiveButton("Baixar", new android.content.DialogInterface.OnClickListener() {
                        public void onClick(android.content.DialogInterface d, int w) { openExternal(BuildInfo.LATEST + "BRASFC-V2.apk"); }
                    })
                    .setNegativeButton("Depois", null)
                    .show();
                prefs.edit().putBoolean("apk-avisado-" + BuildInfo.SHELL, true).apply();
            } });
        } catch (Exception ignored) { /* sem aviso */ }
    }

    private void openExternal(String address) {
        try { startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(address))); }
        catch (ActivityNotFoundException e) { Toast.makeText(this, address, Toast.LENGTH_LONG).show(); }
    }

    /* ---------- ponte com o jogo ---------- */
    private class Bridge {
        @JavascriptInterface
        public String version() { return currentVersion() + " (app " + BuildInfo.GAME_VERSION + ", casca " + BuildInfo.SHELL + ")"; }

        @JavascriptInterface
        public void post(String message) {
            if ("atualizar".equals(message)) {
                new Thread(new Runnable() { public void run() {
                    if (updating) { send("atualizacao:erro"); return; }
                    updating = true;
                    try {
                        String before = currentVersion(), now = download(true);
                        send((newer(now, before) ? "atualizacao:pronta:" : "atualizacao:nada:") + now);
                    } catch (IOException e) {
                        send("atualizacao:erro");
                    } finally { updating = false; }
                } }, "brasfc-update").start();
            } else if ("reiniciar".equals(message)) {
                main.post(new Runnable() { public void run() { web.clearCache(false); web.loadUrl(HOME + "#atualizado=" + currentVersion()); } });
            } else if ("fechar".equals(message)) {
                main.post(new Runnable() { public void run() { finish(); } });
            }
        }

        @JavascriptInterface
        public void setOrientation(final String value) {
            prefs.edit().putString("tela", value).apply();
            main.post(new Runnable() { public void run() { applyOrientation(value); } });
        }

        /** Backup da carreira: o Android pergunta onde salvar. */
        @JavascriptInterface
        public void saveFile(final String name, final String text) {
            main.post(new Runnable() { public void run() {
                pendingSaveText = text;
                Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT);
                intent.addCategory(Intent.CATEGORY_OPENABLE);
                intent.setType("application/json");
                intent.putExtra(Intent.EXTRA_TITLE, name);
                try { startActivityForResult(intent, SAVE_FILE); }
                catch (ActivityNotFoundException e) { Toast.makeText(MainActivity.this, "Sem app de arquivos para salvar o backup.", Toast.LENGTH_LONG).show(); }
            } });
        }

        @JavascriptInterface
        public void openUrl(final String address) {
            if (address != null && address.startsWith("https://")) main.post(new Runnable() { public void run() { openExternal(address); } });
        }
    }

    @Override
    protected void onActivityResult(int request, int result, Intent data) {
        if (request == PICK_FILE) {
            Uri[] picked = WebChromeClient.FileChooserParams.parseResult(result, data);
            if (pickCallback != null) pickCallback.onReceiveValue(picked);
            pickCallback = null;
        } else if (request == SAVE_FILE) {
            String content = pendingSaveText;
            pendingSaveText = null;
            if (result != RESULT_OK || data == null || data.getData() == null || content == null) return;
            try (OutputStream out = getContentResolver().openOutputStream(data.getData())) {
                if (out == null) throw new IOException("sem destino");
                out.write(content.getBytes(StandardCharsets.UTF_8));
                Toast.makeText(this, "Backup salvo.", Toast.LENGTH_SHORT).show();
            } catch (IOException e) {
                Toast.makeText(this, "Não foi possível salvar o backup.", Toast.LENGTH_LONG).show();
            }
        } else super.onActivityResult(request, result, data);
    }

    /* ---------- servidor interno e links ---------- */
    private class Client extends WebViewClient {
        @Override
        public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
            Uri url = request.getUrl();
            if (!HOST.equals(url.getHost())) return null;
            String path = url.getPath() == null ? "/" : url.getPath();
            try {
                if (path.equals("/") || path.equals("/index.html")) {
                    WebResourceResponse response = new WebResourceResponse("text/html", "utf-8", gameHtml());
                    Map<String, String> headers = new HashMap<>();
                    headers.put("Cache-Control", "no-store");
                    response.setResponseHeaders(headers);
                    return response;
                }
                if (path.equals("/favicon.ico")) return new WebResourceResponse("image/x-icon", null, new ByteArrayInputStream(new byte[0]));
            } catch (IOException e) {
                return new WebResourceResponse("text/plain", "utf-8", 500, "Erro", null, new ByteArrayInputStream(e.toString().getBytes(StandardCharsets.UTF_8)));
            }
            return new WebResourceResponse("text/plain", "utf-8", 404, "Nao encontrado", null, new ByteArrayInputStream(new byte[0]));
        }

        // Links para fora (página de downloads, fonte do banco): abrem no navegador.
        public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) { return outside(request.getUrl()); }

        @Override
        @SuppressWarnings("deprecation")
        public boolean shouldOverrideUrlLoading(WebView view, String url) { return outside(Uri.parse(url)); }

        private boolean outside(Uri url) {
            if (HOST.equals(url.getHost())) return false;
            if ("https".equals(url.getScheme())) openExternal(url.toString());
            return true;
        }
    }

    private class Chrome extends WebChromeClient {
        // Avisos e erros do jogo vão para o logcat (tag BRASFC): é por eles que o teste do emulador confere a abertura.
        @Override
        public boolean onConsoleMessage(ConsoleMessage message) {
            // console.info chega como LOG no WebView; só DEBUG fica de fora.
            if (message.messageLevel() != ConsoleMessage.MessageLevel.DEBUG)
                Log.i("BRASFC", message.messageLevel() + " " + message.message() + " (" + message.lineNumber() + ")");
            return true;
        }

        @Override
        public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback, FileChooserParams params) {
            if (pickCallback != null) pickCallback.onReceiveValue(null);
            pickCallback = callback;
            Intent intent = new Intent(Intent.ACTION_GET_CONTENT);
            intent.addCategory(Intent.CATEGORY_OPENABLE);
            intent.setType("*/*");
            intent.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, params.getMode() == FileChooserParams.MODE_OPEN_MULTIPLE);
            try { startActivityForResult(Intent.createChooser(intent, "Escolha o arquivo"), PICK_FILE); }
            catch (ActivityNotFoundException e) { pickCallback = null; return false; }
            return true;
        }
    }
}

package uz.gapdaftari.app;

import android.Manifest;
import android.annotation.TargetApi;
import android.app.Activity;
import android.app.NotificationManager;
import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Intent;
import android.content.pm.ApplicationInfo;
import android.content.pm.PackageManager;
import android.content.res.Configuration;
import android.graphics.Color;
import android.graphics.Insets;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.ViewGroup;
import android.view.Window;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.webkit.JavascriptInterface;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.LinearLayout;
import android.widget.Toast;
import android.window.OnBackInvokedDispatcher;

import org.json.JSONObject;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.util.HashMap;
import java.util.Map;

/** Bitta oyna: ilova ichidagi sahifa va unga telefon imkoniyatlari (eslatma, nusxa, havola). */
public final class MainActivity extends Activity {
    // Google shu maqsad uchun ajratgan manzil: internetga chiqmaydi, fayllar ilovaning o'zidan beriladi
    static final String XOST = "appassets.androidplatform.net";
    private static final int XABAR = 1;

    private LinearLayout ildiz;
    private View tepa, past;
    private WebView web;
    private volatile String taklifKodi = "";

    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        if (b == null) taklif(getIntent());
        tepa = new View(this);
        past = new View(this);
        ildiz = new LinearLayout(this);
        ildiz.setOrientation(LinearLayout.VERTICAL);
        ildiz.addView(tepa, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0));
        web = yangiWeb();
        ildiz.addView(web, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f));
        ildiz.addView(past, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0));
        setContentView(ildiz);
        if (Build.VERSION.SDK_INT >= 30) {
            getWindow().setDecorFitsSystemWindows(false);
            chekka();
        }
        if (Build.VERSION.SDK_INT >= 33) {
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(
                    OnBackInvokedDispatcher.PRIORITY_DEFAULT, this::ortga);
        }
        rang();
        web.loadUrl("https://" + XOST + "/");
        web.requestFocus();
    }

    @Override
    protected void onNewIntent(Intent i) {
        super.onNewIntent(i);
        taklif(i);
        if (!taklifKodi.isEmpty()) js("window.taklif&&taklif(Telefon.taklif())");
    }

    /** gapdaftari://k/KOD havolasidan taklif kodini oladi. */
    private void taklif(Intent i) {
        Uri u = i == null ? null : i.getData();
        if (u == null || !"gapdaftari".equals(u.getScheme())) return;
        String k = u.getLastPathSegment();
        if (k != null && k.matches("[a-z0-9]{16}")) taklifKodi = k;
    }

    /** Soat va pastki tugmalar joyi hamda klaviatura balandligi. */
    @TargetApi(30)
    private void chekka() {
        ildiz.setOnApplyWindowInsetsListener((v, in) -> {
            Insets s = in.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout());
            Insets k = in.getInsets(WindowInsets.Type.ime());
            balandlik(tepa, s.top);
            balandlik(past, Math.max(s.bottom, k.bottom));
            ildiz.setPadding(s.left, 0, s.right, 0);
            return WindowInsets.CONSUMED;
        });
    }

    private static void balandlik(View v, int px) {
        ViewGroup.LayoutParams p = v.getLayoutParams();
        if (p.height != px) {
            p.height = px;
            v.setLayoutParams(p);
        }
    }

    private WebView yangiWeb() {
        WebView v = new WebView(this);
        v.setBackgroundColor(getColor(R.color.anor));
        WebSettings s = v.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setGeolocationEnabled(false);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        s.setSupportMultipleWindows(false);
        s.setTextZoom(Math.min(115, Math.round(getResources().getConfiguration().fontScale * 100)));
        v.setOverScrollMode(View.OVER_SCROLL_NEVER);
        WebView.setWebContentsDebuggingEnabled((getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE) != 0);
        v.setWebViewClient(new Mijoz());
        v.addJavascriptInterface(new Telefon(), "Telefon");
        return v;
    }

    private void js(String kod) {
        if (web != null) web.evaluateJavascript(kod, null);
    }

    @Override
    protected void onDestroy() {
        if (web != null) {
            ildiz.removeView(web);
            web.destroy();
            web = null;
        }
        super.onDestroy();
    }

    private void ortga() {
        if (web == null) {
            finish();
            return;
        }
        web.evaluateJavascript("(window.ortga?ortga():false)", v -> {
            if (!"true".equals(v)) moveTaskToBack(true);
        });
    }

    @Override
    @SuppressWarnings("deprecation")
    public void onBackPressed() { // Android 12 va undan eski
        ortga();
    }

    /** Tepa anor rang, past sahifa fonida: style.css dagi --f va --bg bilan bir xil. */
    @SuppressWarnings("deprecation")
    private void rang() {
        boolean tun = (getResources().getConfiguration().uiMode & Configuration.UI_MODE_NIGHT_MASK) == Configuration.UI_MODE_NIGHT_YES;
        int yuqori = getColor(R.color.anor), quyi = tun ? 0xff17080d : Color.WHITE;
        Window w = getWindow();
        tepa.setBackgroundColor(yuqori);
        past.setBackgroundColor(quyi);
        ildiz.setBackgroundColor(yuqori);
        if (Build.VERSION.SDK_INT >= 30) {
            w.setStatusBarColor(Color.TRANSPARENT);
            w.setNavigationBarColor(Color.TRANSPARENT);
            w.setNavigationBarContrastEnforced(false);
            WindowInsetsController c = w.getInsetsController();
            if (c != null) {
                int t = WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS, p = WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS;
                c.setSystemBarsAppearance(tun ? 0 : p, t | p);
            }
        } else {
            w.setStatusBarColor(yuqori);
            w.setNavigationBarColor(quyi);
            w.getDecorView().setSystemUiVisibility(tun ? 0 : View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR);
        }
    }

    // ---------- eslatma ----------
    private void eslatmaYoq() {
        if (Build.VERSION.SDK_INT >= 33
                && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
            requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, XABAR);
            return;
        }
        eslatmaTugadi();
    }

    @Override
    public void onRequestPermissionsResult(int kod, String[] nomlar, int[] natija) {
        if (kod == XABAR) eslatmaTugadi();
    }

    private void eslatmaTugadi() {
        boolean ha = getSystemService(NotificationManager.class).areNotificationsEnabled();
        Eslatma.yoq(this, ha);
        js("eslatmaHolat(" + ha + "," + JSONObject.quote(ha ? "" : "Telefon sozlamasida Gap daftari uchun xabarnomaga ruxsat bering") + ")");
    }

    /** Tashqariga faqat Telegram va telefon raqami ochiladi. */
    private void och(Uri u) {
        Intent i;
        if ("https".equals(u.getScheme()) && "t.me".equals(u.getHost())) i = new Intent(Intent.ACTION_VIEW, u).addCategory(Intent.CATEGORY_BROWSABLE);
        else if ("tel".equals(u.getScheme())) i = new Intent(Intent.ACTION_DIAL, u);
        else return;
        try {
            startActivity(i);
        } catch (ActivityNotFoundException e) {
            Toast.makeText(this, "Buni ochadigan ilova topilmadi.", Toast.LENGTH_LONG).show();
        }
    }

    // ---------- sahifa chaqiradigan ishlar ----------
    private final class Telefon {
        @JavascriptInterface
        public String taklif() {
            String k = taklifKodi;
            taklifKodi = "";
            return k;
        }

        @JavascriptInterface
        public void nusxa(String matn) {
            runOnUiThread(() -> getSystemService(ClipboardManager.class).setPrimaryClip(ClipData.newPlainText("Gap daftari", matn)));
        }

        @JavascriptInterface
        public boolean eslatmaBor() {
            return Eslatma.bor(MainActivity.this);
        }

        @JavascriptInterface
        public void eslatma(boolean yoq) {
            runOnUiThread(() -> {
                if (yoq) {
                    eslatmaYoq();
                } else {
                    Eslatma.yoq(MainActivity.this, false);
                    js("eslatmaHolat(false,'')");
                }
            });
        }

        @JavascriptInterface
        public void reja(String royxat) {
            Eslatma.saqla(getApplicationContext(), royxat);
        }
    }

    // ---------- sahifa fayllari ----------
    private final class Mijoz extends WebViewClient {
        @Override
        public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest q) {
            Uri u = q.getUrl();
            if (!XOST.equals(u.getHost())) return null;
            String yol = u.getPath();
            if (yol == null || yol.isEmpty() || "/".equals(yol)) yol = "/index.html";
            Map<String, String> h = new HashMap<>();
            h.put("Cache-Control", "no-cache");
            h.put("X-Content-Type-Options", "nosniff");
            try {
                if (yol.contains("..")) throw new IOException();
                String tur = turi(yol);
                boolean matn = tur.startsWith("text/") || tur.endsWith("json");
                return new WebResourceResponse(tur, matn ? "utf-8" : null, 200, "OK", h, getAssets().open("www" + yol));
            } catch (IOException e) {
                return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", h, new ByteArrayInputStream(new byte[0]));
            }
        }

        private String turi(String y) {
            if (y.endsWith(".html")) return "text/html";
            if (y.endsWith(".js")) return "text/javascript";
            if (y.endsWith(".css")) return "text/css";
            if (y.endsWith(".webmanifest")) return "application/manifest+json";
            if (y.endsWith(".png")) return "image/png";
            if (y.endsWith(".woff2")) return "font/woff2";
            return "application/octet-stream";
        }

        @Override
        public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest q) {
            if (XOST.equals(q.getUrl().getHost())) return false;
            och(q.getUrl());
            return true;
        }

        @Override
        public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) {
            // telefon xotirasi yetmay sahifa yopilsa, ilova yiqilmaydi, qaytadan ochiladi
            ildiz.removeView(v);
            v.destroy();
            web = null;
            recreate();
            return true;
        }
    }
}

package it.lettore.app;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.Intent;
import android.database.Cursor;
import android.net.Uri;
import android.os.Bundle;
import android.provider.OpenableColumns;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import android.speech.tts.Voice;
import android.util.Base64;
import android.webkit.JavascriptInterface;
import android.webkit.MimeTypeMap;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;
import java.io.ByteArrayInputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/** Mostra il lettore, che sta tutto dentro l'applicazione, e lo collega al telefono. */
public class Lettore extends Activity {
    // indirizzo riservato da Google alle pagine interne: non esce mai in rete
    private static final String HOST = "appassets.androidplatform.net";
    private static final int SCEGLI = 1, SALVA = 2;
    private WebView web;
    private ValueCallback<Uri[]> scelta;
    private TextToSpeech tts;
    private volatile boolean voceErrore, vocePronta;
    private String[] inAttesa;
    private File bozza;
    private OutputStream scrivi;
    private final JSONArray arrivati = new JSONArray();
    private int conta = 0;

    @Override protected void onCreate(Bundle stato) {
        super.onCreate(stato);
        bozza = new File(getCacheDir(), "da-salvare");
        File dir = cartella();
        File[] vecchi = dir.listFiles();
        if (vecchi != null) for (File f : vecchi) f.delete();
        conta = (int) (System.currentTimeMillis() / 1000 % 100000000);
        creaPagina();
        accendiVoce();
        if (stato == null) ricevi(getIntent());
    }

    private File cartella() { File d = new File(getCacheDir(), "ricevuti"); d.mkdirs(); return d; }

    private void creaPagina() {
        web = new WebView(this);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setUseWideViewPort(true);
        s.setBuiltInZoomControls(true);
        s.setDisplayZoomControls(false);
        s.setTextZoom(100);
        web.addJavascriptInterface(new Ponte(), "Telefono");
        web.setWebViewClient(new WebViewClient() {
            @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) { return rispondi(r.getUrl()); }
            @Override public boolean shouldOverrideUrlLoading(WebView v, String u) {
                Uri x = Uri.parse(u);
                if (HOST.equals(x.getHost())) return false;
                if ("https".equals(x.getScheme()) || "http".equals(x.getScheme())) {
                    try { startActivity(new Intent(Intent.ACTION_VIEW, x).addCategory(Intent.CATEGORY_BROWSABLE)); }
                    catch (ActivityNotFoundException e) { avviso("Nessun navigatore per aprire il collegamento."); }
                }
                return true;
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb, FileChooserParams p) {
                if (scelta != null) scelta.onReceiveValue(null);
                scelta = cb;
                Intent i = new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*");
                i.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, p.getMode() == FileChooserParams.MODE_OPEN_MULTIPLE);
                try { startActivityForResult(i, SCEGLI); }
                catch (ActivityNotFoundException e) { scelta = null; avviso("Non trovo l'applicazione dei file."); return false; }
                return true;
            }
        });
        setContentView(web);
        web.loadUrl("https://" + HOST + "/index.html");
    }

    /** Tutto quello che la pagina chiede arriva da qui; il resto riceve «non trovato». */
    private WebResourceResponse rispondi(Uri u) {
        String s = u.getScheme();
        if (!"http".equals(s) && !"https".equals(s)) return null; // data: e blob:
        try {
            if (HOST.equals(u.getHost())) {
                String p = u.getPath();
                if ("/index.html".equals(p)) return new WebResourceResponse("text/html", "utf-8", getAssets().open("index.html"));
                if (p != null && p.matches("/ricevuto/[0-9]+")) return new WebResourceResponse("application/octet-stream", null, new FileInputStream(new File(cartella(), p.substring(10))));
            }
        } catch (IOException e) { /* sotto */ }
        return new WebResourceResponse("text/plain", "utf-8", 404, "Non trovato", new HashMap<String, String>(), new ByteArrayInputStream(new byte[0]));
    }

    private void js(final String codice) {
        runOnUiThread(new Runnable() { @Override public void run() { if (web != null) web.evaluateJavascript(codice, null); } });
    }

    private void avviso(final String t) {
        runOnUiThread(new Runnable() { @Override public void run() { Toast.makeText(Lettore.this, t, Toast.LENGTH_LONG).show(); } });
    }

    private static void copia(InputStream a, OutputStream b) throws IOException {
        byte[] x = new byte[65536]; int n;
        while ((n = a.read(x)) > 0) b.write(x, 0, n);
    }

    /* ---- file ricevuti da altre applicazioni ---- */
    @Override protected void onNewIntent(Intent i) { super.onNewIntent(i); setIntent(i); ricevi(i); }

    @SuppressWarnings("deprecation")
    private void ricevi(Intent i) {
        if (i == null || (i.getFlags() & Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY) != 0) return;
        final List<Uri> l = new ArrayList<Uri>();
        String a = i.getAction();
        if (Intent.ACTION_VIEW.equals(a)) l.add(i.getData());
        else if (Intent.ACTION_SEND.equals(a)) l.add((Uri) i.getParcelableExtra(Intent.EXTRA_STREAM));
        else if (Intent.ACTION_SEND_MULTIPLE.equals(a)) { ArrayList<Uri> m = i.getParcelableArrayListExtra(Intent.EXTRA_STREAM); if (m != null) l.addAll(m); }
        else return;
        final String tipo = i.getType();
        new Thread(new Runnable() { @Override public void run() {
            boolean male = false;
            for (Uri u : l) {
                if (u == null || !"content".equals(u.getScheme())) { male = true; continue; }
                int id; synchronized (arrivati) { id = ++conta; }
                File f = new File(cartella(), String.valueOf(id));
                try (InputStream in = getContentResolver().openInputStream(u); OutputStream out = new FileOutputStream(f)) {
                    if (in == null) throw new IOException();
                    copia(in, out);
                    JSONObject o = new JSONObject().put("u", "/ricevuto/" + id).put("n", nome(u, tipo));
                    synchronized (arrivati) { arrivati.put(o); }
                } catch (IOException | JSONException | RuntimeException e) { f.delete(); male = true; }
            }
            if (male) avviso("Non sono riuscito a leggere il file ricevuto.");
            js("window.__ricevi&&__ricevi()");
        } }).start();
    }

    private String nome(Uri u, String tipo) {
        String n = null;
        try (Cursor c = getContentResolver().query(u, new String[] { OpenableColumns.DISPLAY_NAME }, null, null, null)) {
            if (c != null && c.moveToFirst()) n = c.getString(0);
        } catch (RuntimeException e) { /* nome generico */ }
        if (n == null || n.trim().isEmpty()) n = "Documento";
        if (n.lastIndexOf('.') < 1) {
            String t = getContentResolver().getType(u);
            String e = MimeTypeMap.getSingleton().getExtensionFromMimeType(t != null ? t : tipo);
            if (e != null) n += "." + e;
        }
        return n;
    }

    /* ---- scelta e salvataggio ---- */
    @Override protected void onActivityResult(int chi, int esito, Intent d) {
        super.onActivityResult(chi, esito, d);
        if (chi == SCEGLI && scelta != null) {
            Uri[] r = null;
            if (esito == RESULT_OK && d != null) {
                ClipData c = d.getClipData();
                if (c != null) { r = new Uri[c.getItemCount()]; for (int k = 0; k < r.length; k++) r[k] = c.getItemAt(k).getUri(); }
                else if (d.getData() != null) r = new Uri[] { d.getData() };
            }
            scelta.onReceiveValue(r); scelta = null;
        }
        if (chi == SALVA) {
            final Uri u = esito == RESULT_OK && d != null ? d.getData() : null;
            if (u == null) { bozza.delete(); js("__salvato('no')"); return; }
            new Thread(new Runnable() { @Override public void run() {
                String r = "ok";
                try (InputStream in = new FileInputStream(bozza); OutputStream out = getContentResolver().openOutputStream(u, "wt")) {
                    if (out == null) throw new IOException();
                    copia(in, out);
                } catch (IOException | RuntimeException e) { r = "errore"; }
                bozza.delete(); js("__salvato('" + r + "')");
            } }).start();
        }
    }

    /* ---- voce ---- */
    private void accendiVoce() {
        tts = new TextToSpeech(this, new TextToSpeech.OnInitListener() { @Override public void onInit(final int esito) {
            runOnUiThread(new Runnable() { @Override public void run() {
                if (tts == null) return;
                if (esito != TextToSpeech.SUCCESS) { voceErrore = true; if (inAttesa != null) { voce(inAttesa[0], "errore"); inAttesa = null; } return; }
                tts.setOnUtteranceProgressListener(new UtteranceProgressListener() {
                    @Override public void onStart(String id) { voce(id, "inizio"); }
                    @Override public void onDone(String id) { voce(id, "fine"); }
                    @Override public void onError(String id) { voce(id, "errore"); }
                });
                vocePronta = true; voce("", "pronta");
                if (inAttesa != null) { String[] x = inAttesa; inAttesa = null; leggi(x); }
            } });
        } });
    }

    private void voce(String id, String che) { js("window.__voce&&__voce('" + id + "','" + che + "')"); }

    private void leggi(String[] x) {
        if (voceErrore) { voce(x[0], "errore"); return; }
        if (!vocePronta) { inAttesa = x; return; }
        try {
            boolean scelta = false;
            Set<Voice> vv = tts.getVoices();
            if (vv != null) for (Voice v : vv) if (v.getName().equals(x[2])) { tts.setVoice(v); scelta = true; break; }
            if (!scelta) { int r = tts.setLanguage(Locale.forLanguageTag(x[3])); if (r < 0) { voce(x[0], "errore"); return; } }
            tts.setSpeechRate(Float.parseFloat(x[4]));
            if (tts.speak(x[1], TextToSpeech.QUEUE_FLUSH, null, x[0]) != TextToSpeech.SUCCESS) voce(x[0], "errore");
        } catch (RuntimeException e) { voce(x[0], "errore"); }
    }

    /** Funzioni che la pagina interna può chiamare. */
    private class Ponte {
        @JavascriptInterface public String voci() {
            JSONArray a = new JSONArray();
            if (!vocePronta) return a.toString();
            try {
                Set<Voice> vv = tts.getVoices();
                if (vv != null) for (Voice v : vv) {
                    if (v.getFeatures() != null && v.getFeatures().contains(TextToSpeech.Engine.KEY_FEATURE_NOT_INSTALLED)) continue;
                    a.put(new JSONObject().put("name", v.getName()).put("voiceURI", v.getName()).put("lang", v.getLocale().toLanguageTag()).put("localService", !v.isNetworkConnectionRequired()));
                }
            } catch (JSONException | RuntimeException e) { /* nessuna voce */ }
            return a.toString();
        }
        @JavascriptInterface public void parla(String id, String testo, String nome, String lingua, float velocita) {
            final String[] x = { id.replaceAll("[^0-9]", ""), testo, nome, lingua, String.valueOf(velocita) };
            runOnUiThread(new Runnable() { @Override public void run() { leggi(x); } });
        }
        @JavascriptInterface public void zitto() {
            runOnUiThread(new Runnable() { @Override public void run() { inAttesa = null; if (vocePronta && tts != null) tts.stop(); } });
        }
        @JavascriptInterface public String ricevuti() {
            synchronized (arrivati) { String s = arrivati.toString(); while (arrivati.length() > 0) arrivati.remove(0); return s; }
        }
        @JavascriptInterface public synchronized boolean inizia() {
            try { if (scrivi != null) scrivi.close(); scrivi = new FileOutputStream(bozza); return true; } catch (IOException e) { scrivi = null; return false; }
        }
        @JavascriptInterface public synchronized boolean pezzo(String b64) {
            try { scrivi.write(Base64.decode(b64, Base64.DEFAULT)); return true; } catch (IOException | RuntimeException e) { return false; }
        }
        @JavascriptInterface public synchronized void salva(final String nome) {
            try { scrivi.close(); scrivi = null; } catch (IOException | RuntimeException e) { js("__salvato('errore')"); return; }
            runOnUiThread(new Runnable() { @Override public void run() {
                String e = nome.substring(nome.lastIndexOf('.') + 1).toLowerCase(Locale.ROOT), t = MimeTypeMap.getSingleton().getMimeTypeFromExtension(e);
                Intent i = new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType(t != null ? t : "application/octet-stream").putExtra(Intent.EXTRA_TITLE, nome);
                try { startActivityForResult(i, SALVA); } catch (ActivityNotFoundException x) { js("__salvato('errore')"); }
            } });
        }
    }

    @Override public void onBackPressed() {
        web.evaluateJavascript("!!(window.__indietro&&__indietro())", new ValueCallback<String>() {
            @Override public void onReceiveValue(String v) { if (!"true".equals(v)) moveTaskToBack(true); }
        });
    }

    @Override protected void onDestroy() {
        if (tts != null) { tts.stop(); tts.shutdown(); tts = null; vocePronta = false; }
        if (web != null) { WebView w = web; web = null; w.destroy(); }
        super.onDestroy();
    }
}

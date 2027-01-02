package app.skyverse.game;

import android.app.Activity;
import android.content.*;
import android.net.Uri;
import android.os.*;
import android.view.*;
import android.webkit.*;
import java.io.*;
import java.util.*;

// Skyverse on a phone or tablet: the game's own page, full screen, from the
// files in the app or a newer copy of them (Update.java).
public class Main extends Activity {
  static final String HOST = "skyverse.phone";
  WebView web; Update update; File newer; ValueCallback<Uri[]> picking; volatile boolean gone;

  static String type(String path) {
    String e = path.substring(path.lastIndexOf('.')+1);
    if (e.equals("html")) return "text/html";
    if (e.equals("js")) return "text/javascript";
    if (e.equals("css")) return "text/css";
    if (e.equals("json")) return "application/json";
    if (e.equals("webmanifest")) return "application/manifest+json";
    if (e.equals("mp3")) return "audio/mpeg";
    if (e.equals("mp4")) return "video/mp4";
    if (e.equals("png")) return "image/png";
    if (e.equals("jpg")) return "image/jpeg";
    if (e.equals("webp")) return "image/webp";
    if (e.equals("wasm")) return "application/wasm";
    if (e.equals("woff2")) return "font/woff2";
    return "application/octet-stream";
  }
  InputStream file(String path) throws IOException {
    if (newer != null) return new FileInputStream(new File(newer,path));
    return getAssets().open("game/"+path);
  }
  WebResourceResponse answer(Uri url) {
    String path = url.getPath() == null || url.getPath().equals("/") ? "index.html" : url.getPath().substring(1);
    Map<String,String> head = new HashMap<String,String>();
    head.put("Cache-Control","no-store");
    try {
      if (!path.matches("\\w[\\w.-]*(/\\w[\\w.-]*)*")) throw new IOException();
      String type = type(path);
      return new WebResourceResponse(type,type.startsWith("text/") || type.endsWith("json") ? "utf-8" : null,200,"OK",head,file(path));
    } catch (IOException e) {
      return new WebResourceResponse("text/plain","utf-8",404,"Not Found",head,new ByteArrayInputStream(new byte[0]));
    }
  }
  class Page { @JavascriptInterface public void hero(String id) { update.played(); }
    // "Update now": fetched if it is not here yet, then opened again on it.
    @JavascriptInterface public void update() {
      new Thread() { @Override public void run() {
        try { update.look(newer); } catch (Exception e) { /* Told below. */ }
        final boolean here = update.waiting(newer);
        runOnUiThread(new Runnable() { @Override public void run() {
          if (gone) return;
          if (here) recreate();
          else web.evaluateJavascript("dispatchEvent(new Event('skyverse-no-update'))",null);
        } });
      } }.start();
    } }

  @Override protected void onCreate(Bundle saved) {
    super.onCreate(saved);
    getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
    // Under the camera's cutout too, where there is one (Android 9).
    if (Build.VERSION.SDK_INT >= 28) try {
      WindowManager.LayoutParams p = getWindow().getAttributes();
      p.getClass().getField("layoutInDisplayCutoutMode").setInt(p,1);
      getWindow().setAttributes(p);
    } catch (Exception e) { /* Beside it, then. */ }
    setVolumeControlStream(android.media.AudioManager.STREAM_MUSIC);
    File home = new File(getFilesDir(),"game");
    home.mkdirs();
    update = new Update(home,new Update.Packed() { public InputStream open(String path) throws IOException { return getAssets().open("game/"+path); } });
    newer = update.choose();
    web = new WebView(this);
    web.setBackgroundColor(0xff120f2a);
    web.setOverScrollMode(View.OVER_SCROLL_NEVER);
    WebSettings s = web.getSettings();
    s.setJavaScriptEnabled(true);
    s.setDomStorageEnabled(true);
    s.setMediaPlaybackRequiresUserGesture(false);
    s.setAllowFileAccess(false);
    s.setAllowContentAccess(true);
    s.setTextZoom(100);
    web.addJavascriptInterface(new Page(),"skyverseApp");
    web.setWebViewClient(new WebViewClient() {
      @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
        return HOST.equals(r.getUrl().getHost()) ? answer(r.getUrl()) : null;
      }
      @Override public boolean shouldOverrideUrlLoading(WebView v, String url) {
        Uri u = Uri.parse(url);
        if (HOST.equals(u.getHost())) return false;
        outside(u);
        return true;
      }
      // The system may end the page's process to free memory: begin again.
      // (Android 8 and later; an older one closes the app.)
      public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) { recreate(); return true; }
    });
    web.setWebChromeClient(new WebChromeClient() {
      // The camera, for the page that scans a face and for no other.
      @Override public void onPermissionRequest(PermissionRequest r) {
        boolean video = false;
        for (String what : r.getResources()) video |= PermissionRequest.RESOURCE_VIDEO_CAPTURE.equals(what);
        if (!video || !"me123581.github.io".equals(r.getOrigin().getHost())) { r.deny(); return; }
        if (checkSelfPermission(android.Manifest.permission.CAMERA) == android.content.pm.PackageManager.PERMISSION_GRANTED) { r.grant(new String[]{PermissionRequest.RESOURCE_VIDEO_CAPTURE}); return; }
        if (asking != null) asking.deny();
        asking = r;
        requestPermissions(new String[]{android.Manifest.permission.CAMERA},2);
      }
      @Override public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> done, FileChooserParams p) {
        if (picking != null) picking.onReceiveValue(null);
        picking = done;
        try { startActivityForResult(new Intent(Intent.ACTION_GET_CONTENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*"),1); }
        catch (ActivityNotFoundException e) { picking = null; done.onReceiveValue(null); }
        return true;
      }
      @Override public boolean onCreateWindow(WebView v, boolean dialog, boolean tapped, Message result) {
        // A link that opens a page of its own goes to the browser.
        final WebView way = new WebView(Main.this);
        way.setWebViewClient(new WebViewClient() {
          @Override public boolean shouldOverrideUrlLoading(WebView w, String url) { outside(Uri.parse(url)); w.destroy(); return true; }
        });
        ((WebView.WebViewTransport) result.obj).setWebView(way);
        result.sendToTarget();
        return true;
      }
    });
    s.setSupportMultipleWindows(true);
    setContentView(web);
    web.loadUrl("https://"+HOST+"/");
    final File playing = newer;
    new Thread() { @Override public void run() {
      try { Thread.sleep(8000); while (!gone) { try { update.look(playing); } catch (Exception e) { /* At the next look. */ } Thread.sleep(180000); } }
      catch (InterruptedException e) { /* Closed. */ }
    } }.start();
  }
  void outside(Uri u) { if ("https".equals(u.getScheme())) try { startActivity(new Intent(Intent.ACTION_VIEW,u)); } catch (ActivityNotFoundException e) { /* No browser. */ } }
  PermissionRequest asking;
  @Override public void onRequestPermissionsResult(int code, String[] names, int[] answers) {
    if (code != 2 || asking == null) return;
    if (answers.length > 0 && answers[0] == android.content.pm.PackageManager.PERMISSION_GRANTED) asking.grant(new String[]{PermissionRequest.RESOURCE_VIDEO_CAPTURE});
    else asking.deny();
    asking = null;
  }
  @Override protected void onActivityResult(int code, int result, Intent data) {
    if (code != 1 || picking == null) return;
    picking.onReceiveValue(result == RESULT_OK && data != null && data.getData() != null ? new Uri[]{data.getData()} : null);
    picking = null;
  }
  @Override public void onWindowFocusChanged(boolean has) {
    super.onWindowFocusChanged(has);
    if (has) getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY|View.SYSTEM_UI_FLAG_FULLSCREEN|View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
      |View.SYSTEM_UI_FLAG_LAYOUT_STABLE|View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN|View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
  }
  // Back is the game's own pause button; the app is left with Home.
  @Override public void onBackPressed() {
    web.evaluateJavascript("for(const t of ['keydown','keyup'])dispatchEvent(new KeyboardEvent(t,{key:'Escape',code:'Escape',bubbles:true}))",null);
  }
  @Override protected void onPause() { super.onPause(); web.onPause(); }
  @Override protected void onResume() { super.onResume(); web.onResume(); }
  @Override protected void onDestroy() { gone = true; web.destroy(); super.onDestroy(); }
}

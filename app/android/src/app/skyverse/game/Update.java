package app.skyverse.game;

import java.io.*;
import java.net.*;
import java.security.MessageDigest;
import java.util.*;
import java.util.regex.*;

// Keeps the game up to date from the owner's public repository, as
// app/update.mjs does on a computer: the `live` branch, every file checked
// against the hash its list gives, and played from the next start. Without a
// connection the app plays what it has.
final class Update {
  interface Packed { InputStream open(String path) throws IOException; }
  static final String REPO = "me123581/skyverse";
  final File home; final Packed packed;
  Update(File home, Packed packed) { this.home = home; this.packed = packed; }

  static final class Listing { long build; final Map<String,String> files = new LinkedHashMap<String,String>(); }
  static Listing listing(byte[] json) throws IOException {
    String s = new String(json,"UTF-8");
    Listing l = new Listing();
    Matcher b = Pattern.compile("\"build\"\\s*:\\s*(\\d{1,15})").matcher(s);
    if (!b.find()) throw new IOException("No build");
    l.build = Long.parseLong(b.group(1));
    Matcher f = Pattern.compile("\"([^\"\\\\]+)\"\\s*:\\s*\"([0-9a-f]{64})\"").matcher(s);
    while (f.find()) {
      if (!f.group(1).matches("\\w[\\w.-]*(/\\w[\\w.-]*)*")) throw new IOException("Bad name");
      l.files.put(f.group(1),f.group(2));
    }
    if (!l.files.containsKey("index.html") || l.files.size() > 5000) throw new IOException("Bad list");
    return l;
  }
  static byte[] all(InputStream in) throws IOException {
    try {
      ByteArrayOutputStream out = new ByteArrayOutputStream();
      byte[] part = new byte[65536];
      for (int n; (n = in.read(part)) > 0;) { out.write(part,0,n); if (out.size() > 60000000) throw new IOException("Too big"); }
      return out.toByteArray();
    } finally { in.close(); }
  }
  static String sum(byte[] data) {
    try {
      StringBuilder s = new StringBuilder();
      for (byte b : MessageDigest.getInstance("SHA-256").digest(data)) s.append(String.format("%02x",b));
      return s.toString();
    } catch (java.security.NoSuchAlgorithmException e) { throw new RuntimeException(e); }
  }
  byte[] take(String url) throws IOException {
    HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection();
    c.setConnectTimeout(20000); c.setReadTimeout(60000);
    c.setRequestProperty("User-Agent","Skyverse");
    if (c.getResponseCode() != 200) { c.disconnect(); throw new IOException(c.getResponseCode()+" "+url); }
    return all(c.getInputStream());
  }
  // A file of the game. GitHub asks an address that fetches a lot to slow down
  // (429): that, or a dropped line, is waited out instead of losing the update.
  static final int[] PAUSES = {3000,8000,15000,30000,60000};
  byte[] patient(String url) throws IOException {
    for (int i = 0;; i++) try { return take(url); }
    catch (IOException e) {
      if (i == PAUSES.length || String.valueOf(e.getMessage()).startsWith("404 ")) throw e;
      try { Thread.sleep(PAUSES[i]); } catch (InterruptedException stop) { throw e; }
    }
  }
  byte[] quiet(File f) { try { return all(new FileInputStream(f)); } catch (IOException e) { return null; } }
  static void write(File f, byte[] data) throws IOException {
    f.getParentFile().mkdirs();
    File part = new File(f.getPath()+".part");
    FileOutputStream out = new FileOutputStream(part);
    try { out.write(data); } finally { out.close(); }
    if (!part.renameTo(f)) throw new IOException("Not kept");
  }
  // state: the build to play, and how often it was begun without reaching play.
  long[] state() {
    byte[] b = quiet(new File(home,"state"));
    try { String[] s = new String(b,"UTF-8").trim().split(" "); return new long[]{Long.parseLong(s[0]),Long.parseLong(s[1]),Long.parseLong(s[2])}; }
    catch (Exception e) { return new long[]{0,0,0}; }
  }
  void keep(long build, long tries, long bad) { try { write(new File(home,"state"),(build+" "+tries+" "+bad).getBytes("UTF-8")); } catch (IOException e) { /* As before. */ } }

  long own() { try { return listing(all(packed.open("game.json"))).build; } catch (IOException e) { return 0; } }
  // The folder of a newer game, or null for the one in the app. One that has
  // twice failed to reach play is not tried again.
  File choose() {
    long[] s = state();
    File place = new File(home,String.valueOf(s[0]));
    if (s[0] <= own() || !new File(place,"index.html").isFile()) return null;
    if (s[1] >= 2) { keep(0,0,s[0]); return null; }
    keep(s[0],s[1]+1,s[2]);
    return place;
  }
  void played() { long[] s = state(); if (s[1] > 0) keep(s[0],0,s[2]); }

  // Fetches a newer game than `playing`; true once it is whole.
  // Git's own list of branches first, which has no limit, then the lookup service.
  String version() throws IOException {
    try {
      Matcher m = Pattern.compile("([0-9a-f]{40}) refs/heads/live\n").matcher(new String(take("https://github.com/"+REPO+".git/info/refs?service=git-upload-pack"),"ISO-8859-1"));
      if (m.find()) return m.group(1);
    } catch (IOException e) { /* The other way, then. */ }
    Matcher m = Pattern.compile("\"sha\"\\s*:\\s*\"([0-9a-f]{40})\"").matcher(new String(take("https://api.github.com/repos/"+REPO+"/commits/live"),"UTF-8"));
    if (!m.find()) throw new IOException("No version");
    return m.group(1);
  }
  // Whether a newer game than `playing` is here, whole.
  boolean waiting(File playing) {
    long[] s = state();
    return s[0] > (playing == null ? own() : Long.parseLong(playing.getName())) && new File(new File(home,String.valueOf(s[0])),"index.html").isFile();
  }
  synchronized boolean look(File playing) throws IOException {
    return fetch("https://raw.githubusercontent.com/"+REPO+"/"+version()+"/",playing);
  }
  boolean fetch(String at, File playing) throws IOException {
    byte[] raw = patient(at+"game.json");
    Listing next = listing(raw);
    long now = playing == null ? own() : Long.parseLong(playing.getName());
    long[] s = state();
    if (next.build <= now || next.build == s[0] || next.build == s[2]) return false;
    File place = new File(home,String.valueOf(next.build));
    for (Map.Entry<String,String> f : next.files.entrySet()) {
      File to = new File(place,f.getKey());
      byte[] data = quiet(to);
      if (data != null && sum(data).equals(f.getValue())) continue;
      // Files that have not changed are taken from what is here already.
      data = playing == null ? null : quiet(new File(playing,f.getKey()));
      if (data == null || !sum(data).equals(f.getValue())) try { data = all(packed.open(f.getKey())); } catch (IOException e) { data = null; }
      if (data == null || !sum(data).equals(f.getValue())) data = patient(at+f.getKey());
      if (!sum(data).equals(f.getValue())) throw new IOException("Damaged "+f.getKey());
      write(to,data);
    }
    write(new File(place,"game.json"),raw);
    keep(next.build,0,s[2]);
    File[] old = home.listFiles();
    if (old != null) for (File o : old) if (o.getName().matches("\\d+") && !o.equals(place) && !o.equals(playing)) clear(o);
    return true;
  }
  static void clear(File f) { File[] in = f.listFiles(); if (in != null) for (File i : in) clear(i); f.delete(); }
}

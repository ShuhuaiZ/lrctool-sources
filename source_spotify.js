/**
 * 逐字词匠 内置音源：Spotify（v2.0.0）
 * 特性：使用用户配置的 sp_dc Cookie 获取同步/纯文本歌词（需在「音源管理 → 配置地址与音源凭证」中填入 sp_dc）
 */
(function () {
  var UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/127.0.0.0 Safari/537.36";
  var TOKEN_URL = "https://open.spotify.com/get_access_token?reason=transport&productType=web_player";
  var LYRICS_URL = "https://spclient.wg.spotify.com/color-lyrics/v2/track/";
  var TOKEN_CACHE = "spotify.token.v2";

  function getAccessToken(spDc) {
    var cached = LrcCache.get(TOKEN_CACHE);
    if (cached) return cached;
    var raw = LrcNet.get(TOKEN_URL, {
      "User-Agent": UA,
      "Accept": "application/json",
      "App-Platform": "WebPlayer",
      "Cookie": "sp_dc=" + spDc
    });
    var obj = JSON.parse(raw);
    var tok = String((obj && obj.accessToken) || "").trim();
    if (!tok) throw new Error("Spotify sp_dc 无效或已过期");
    LrcCache.set(TOKEN_CACHE, tok, 45 * 60 * 1000);
    return tok;
  }

  LrcSource.register({
    id: "spotify",
    name: "Spotify",
    version: "2.0.0",
    search: function (req) {
      var spDc = String((req && req.config && req.config.sp_dc) || "").trim();
      var kw = (req && req.keyword) ? String(req.keyword).trim() : "";
      var limit = (req && req.limit) ? Number(req.limit) : 10;
      if (!spDc) throw new Error("请先在设置 → 音源与热更新 → 配置中填入 Spotify sp_dc Cookie");
      if (!kw) return { items: [] };

      var tok = getAccessToken(spDc);
      var url = "https://api.spotify.com/v1/search?type=track&limit=" + limit + "&q=" + encodeURIComponent(kw);
      var root = JSON.parse(LrcNet.get(url, {
        "User-Agent": UA,
        "Authorization": "Bearer " + tok,
        "Accept": "application/json"
      }));
      var list = (root && root.tracks && Array.isArray(root.tracks.items)) ? root.tracks.items : [];
      var items = [];
      for (var i = 0; i < list.length; i++) {
        var tr = list[i] || {};
        if (!tr.id) continue;
        var artists = (Array.isArray(tr.artists) ? tr.artists : []).map(function (a) { return a.name || ""; }).filter(Boolean).join(" / ");
        var alb = tr.album || {};
        var imgs = Array.isArray(alb.images) ? alb.images : [];
        items.push({
          id: String(tr.id),
          title: String(tr.name || ""),
          artist: artists,
          album: String(alb.name || ""),
          duration: Math.round(Number(tr.duration_ms || 0) / 1000),
          artworkUrl: imgs.length ? String(imgs[0].url || "") : ""
        });
      }
      return { items: items };
    },

    getLyrics: function (req) {
      var spDc = String((req && req.config && req.config.sp_dc) || "").trim();
      var id = (req && req.id) ? String(req.id).trim() : "";
      if (!spDc) throw new Error("请先在设置 → 音源与热更新 → 配置中填入 Spotify sp_dc Cookie");
      if (!id) return { format: "lrc", lyric: "", trans: "", roma: "" };

      var tok = getAccessToken(spDc);
      var url = LYRICS_URL + encodeURIComponent(id) + "?format=json&vocalRemoval=false&market=from_token";
      var root = JSON.parse(LrcNet.get(url, {
        "User-Agent": UA,
        "Authorization": "Bearer " + tok,
        "App-Platform": "WebPlayer",
        "Accept": "application/json"
      }));
      var lines = (root && root.lyrics && Array.isArray(root.lyrics.lines)) ? root.lyrics.lines : [];
      var orig = [];
      for (var i = 0; i < lines.length; i++) {
        var ln = lines[i] || {};
        var words = String(ln.words || "").trim();
        if (!words) continue;
        var s = Number(ln.startTimeMs || 0);
        var e = (i + 1 < lines.length) ? Number(lines[i + 1].startTimeMs || (s + 3000)) : (s + 3000);
        orig.push([s, Math.max(s + 200, e), words]);
      }
      if (orig.length) {
        return { format: "structured", lyric: JSON.stringify({ original: orig }), trans: "", roma: "" };
      }
      return { format: "lrc", lyric: "", trans: "", roma: "" };
    }
  });
})();

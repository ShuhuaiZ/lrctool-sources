/**
 * 逐字词匠 内置音源：LrcShare（v2.0.0）
 * 特性：匿名调用（内置 API Key + 24h 会话 Token 自动缓存），支持多语言 LRC 与封面
 */
(function () {
  var BASE = "https://api.lrcshare.com/v1";
  var API_KEY = "ls_b9160c7f8789e7b450e3c7c479b00da6";
  var SESSION_KEY = "lrcshare.session.v2";

  function getSession() {
    var cached = LrcCache.get(SESSION_KEY);
    if (cached) return cached;
    try {
      var raw = LrcNet.get(BASE + "/catalog", { "Accept": "application/json", "X-API-Key": API_KEY });
      var obj = JSON.parse(raw);
      var tok = obj && obj.data && obj.data.session_token ? String(obj.data.session_token) : "";
      if (tok) {
        LrcCache.set(SESSION_KEY, tok, 23 * 60 * 60 * 1000);
        return tok;
      }
    } catch (e) {}
    return "";
  }

  function apiGet(path) {
    var headers = { "Accept": "application/json", "X-API-Key": API_KEY };
    var tok = getSession();
    if (tok) headers["X-LrcShare-Session"] = tok;
    return JSON.parse(LrcNet.get(BASE + path, headers));
  }

  LrcSource.register({
    id: "lrcshare",
    name: "LrcShare",
    version: "2.0.1",
    search: function (req) {
      var kw = (req && req.keyword) ? String(req.keyword).trim() : "";
      var limit = (req && req.limit) ? Number(req.limit) : 15;
      if (!kw) return { items: [] };

      var root = apiGet("/search?keyword=" + encodeURIComponent(kw) + "&type=song&limit=" + limit + "&offset=0");
      var list = (root && root.data && Array.isArray(root.data.items)) ? root.data.items : [];
      if (!list.length && /\s+/.test(kw)) {
        var toks = kw.split(/\s+/);
        for (var sp = 1; sp <= Math.min(toks.length - 1, 3); sp++) {
          try {
            var r2 = apiGet("/search?type=song&title=" + encodeURIComponent(toks.slice(0, sp).join(" "))
              + "&artist=" + encodeURIComponent(toks.slice(sp).join(" ")) + "&limit=" + limit + "&offset=0");
            list = (r2 && r2.data && Array.isArray(r2.data.items)) ? r2.data.items : [];
            if (list.length) break;
          } catch (e) {}
        }
      }

      var items = [];
      for (var i = 0; i < list.length; i++) {
        var it = list[i] || {};
        if (!it.id || !it.title) continue;
        var alb = it.album || {};
        var artist = (Array.isArray(it.artists) ? it.artists : []).map(function (a) { return a.name || ""; }).filter(Boolean).join(" / ");
        items.push({
          id: String(it.id),
          title: String(it.title || ""),
          artist: artist,
          album: String(alb.name || ""),
          duration: 0,
          artworkUrl: String(alb.cover || "")
        });
      }
      return { items: items };
    },

    getLyrics: function (req) {
      var id = (req && req.id) ? String(req.id).trim() : "";
      if (!id) return { format: "lrc", lyric: "", trans: "", roma: "" };
      var root = apiGet("/song/" + encodeURIComponent(id) + "?lyric_lines=1");
      var detail = (root && root.data) || {};
      var lrc = String(detail.lrc || "");
      return { format: "lrc", lyric: lrc, trans: "", roma: "" };
    }
  });
})();

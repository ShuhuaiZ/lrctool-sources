/**
 * 逐字词匠 内置音源：LunaBeat（v2.0.0）
 * 特性：来自 LunaBeat ttml-hub 的社区 TTML 逐字歌词合集（24h 内存索引缓存）
 */
(function () {
  var BASE = "https://2755337087.github.io/ttml-hub/";
  var INDEX_URL = BASE + "api/v1/songs.json";
  var CACHE_KEY = "lunabeat.songs.v2";

  function loadIndex() {
    var cached = LrcCache.get(CACHE_KEY);
    if (cached) {
      try {
        var parsed = JSON.parse(cached);
        if (Array.isArray(parsed)) return parsed;
      } catch (e) {}
    }
    var raw = LrcNet.get(INDEX_URL, { "Accept": "application/json" });
    var root = JSON.parse(raw);
    var songs = (root && Array.isArray(root.songs)) ? root.songs : [];
    if (songs.length) {
      LrcCache.set(CACHE_KEY, JSON.stringify(songs), 24 * 60 * 60 * 1000);
    }
    return songs;
  }

  LrcSource.register({
    id: "lunabeat",
    name: "LunaBeat",
    version: "2.0.1",
    search: function (req) {
      var kw = (req && req.keyword) ? String(req.keyword).trim().toLowerCase() : "";
      var limit = (req && req.limit) ? Number(req.limit) : 15;
      if (!kw) return { items: [] };

      var songs = loadIndex();
      var toks = kw.split(/\s+/).filter(Boolean);
      var scored = [];
      for (var i = 0; i < songs.length; i++) {
        var it = songs[i] || {};
        var title = String(it.title || "");
        var artist = Array.isArray(it.artists) ? it.artists.join(" / ") : "";
        var hay = (title + " " + artist).toLowerCase();
        var score = 0;
        if (title.toLowerCase() === kw) score += 100;
        else if (hay.indexOf(kw) >= 0) score += 60;
        for (var t = 0; t < toks.length; t++) {
          if (hay.indexOf(toks[t]) >= 0) score += 20;
        }
        if (score >= 20) scored.push({ it: it, score: score });
      }
      scored.sort(function (a, b) { return b.score - a.score; });
      var items = [];
      for (var j = 0; j < scored.length && items.length < limit; j++) {
        var s = scored[j].it;
        items.push({
          id: String(s.id || j),
          title: String(s.title || ""),
          artist: Array.isArray(s.artists) ? s.artists.join(" / ") : "",
          album: String(s.album || ""),
          duration: 0,
          artworkUrl: "",
          extra: { path: String(s.path || "") }
        });
      }
      return { items: items };
    },

    getLyrics: function (req) {
      var extra = (req && req.extra) || {};
      var path = String(extra.path || "").replace(/^\/+/, "");
      if (!path) return { format: "ttml", lyric: "", trans: "", roma: "" };
      var ttml = LrcNet.get(BASE + path, { "Accept": "application/xml,text/xml,*/*" });
      return { format: "ttml", lyric: ttml, trans: "", roma: "" };
    }
  });
})();

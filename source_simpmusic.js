/**
 * 逐字词匠 内置音源：SimpMusic（v2.0.0）
 * 特性：来自 SimpMusic Lyrics API，优先返回高票 richSync/同步歌词
 */
(function () {
  var BASE = "https://api-lyrics.simpmusic.org/v1";
  var HEADERS = { "User-Agent": "SimpMusicLyrics/1.0", "Accept": "application/json" };

  LrcSource.register({
    id: "simpmusic",
    name: "SimpMusic",
    version: "2.0.1",
    search: function (req) {
      var kw = (req && req.keyword) ? String(req.keyword).trim() : "";
      var limit = (req && req.limit) ? Number(req.limit) : 15;
      if (!kw) return { items: [] };

      var raw = LrcNet.get(BASE + "/search?q=" + encodeURIComponent(kw) + "&limit=" + limit, HEADERS);
      var root = JSON.parse(raw);
      var list = (root && Array.isArray(root.data)) ? root.data : [];
      var items = [];
      for (var i = 0; i < list.length && items.length < limit; i++) {
        var it = list[i] || {};
        var vid = String(it.videoId || it.id || "");
        if (!vid || !it.songTitle) continue;
        items.push({
          id: vid,
          title: String(it.songTitle || ""),
          artist: String(it.artistName || ""),
          album: String(it.albumName || ""),
          duration: Math.round(Number(it.durationSeconds || 0)),
          artworkUrl: ""
        });
      }
      return { items: items };
    },

    getLyrics: function (req) {
      var vid = (req && req.id) ? String(req.id).trim() : "";
      if (!vid) return { format: "lrc", lyric: "", trans: "", roma: "" };
      var raw = LrcNet.get(BASE + "/" + encodeURIComponent(vid), HEADERS);
      var root = JSON.parse(raw);
      var entries = (root && Array.isArray(root.data)) ? root.data : [];
      var best = null, bestScore = -9999;
      for (var i = 0; i < entries.length; i++) {
        var e = entries[i] || {};
        var sc = (e.richSyncLyrics ? 100 : 0) + (e.syncedLyrics ? 50 : 0) + (e.plainLyric ? 10 : 0) + Number(e.vote || 0);
        if (sc > bestScore) { bestScore = sc; best = e; }
      }
      if (!best) return { format: "lrc", lyric: "", trans: "", roma: "" };
      var text = String(best.richSyncLyrics || best.syncedLyrics || best.plainLyric || "");
      return { format: "lrc", lyric: text, trans: "", roma: "" };
    }
  });
})();

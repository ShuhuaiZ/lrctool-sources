/**
 * 逐字词匠 内置音源：LRCLIB（v2.0.0）
 * 特性：开源免鉴权同步/纯文本歌词库
 */
(function () {
  var HEADERS = {
    "User-Agent": "LRCtool/2.7.0 (https://github.com/ShuhuaiZ/lrctool-sources)",
    "Accept": "application/json"
  };

  LrcSource.register({
    id: "lrclib",
    name: "LRCLIB",
    version: "2.0.1",
    search: function (req) {
      var kw = (req && req.keyword) ? String(req.keyword).trim() : "";
      var limit = (req && req.limit) ? Number(req.limit) : 15;
      if (!kw) return { items: [] };

      var raw = LrcNet.get("https://lrclib.net/api/search?q=" + encodeURIComponent(kw), HEADERS);
      var list = JSON.parse(raw);
      if (!Array.isArray(list)) return { items: [] };
      var items = [];
      for (var i = 0; i < list.length && items.length < limit; i++) {
        var it = list[i] || {};
        if (!it.id) continue;
        items.push({
          id: String(it.id),
          title: String(it.trackName || it.name || ""),
          artist: String(it.artistName || ""),
          album: String(it.albumName || ""),
          duration: Math.round(Number(it.duration || 0)),
          artworkUrl: ""
        });
      }
      return { items: items };
    },

    getLyrics: function (req) {
      var id = (req && req.id) ? String(req.id).trim() : "";
      if (!id) return { format: "lrc", lyric: "", trans: "", roma: "" };
      var raw = LrcNet.get("https://lrclib.net/api/get/" + encodeURIComponent(id), HEADERS);
      var obj = JSON.parse(raw);
      var lyric = (obj && obj.syncedLyrics) ? String(obj.syncedLyrics) : String((obj && obj.plainLyrics) || "");
      return { format: "lrc", lyric: lyric, trans: "", roma: "" };
    }
  });
})();

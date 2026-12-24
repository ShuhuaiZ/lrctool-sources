/**
 * 逐字词匠 内置音源：Unison（v2.0.0）
 * 特性：来自 unison.betterlyrics.org 的社区 TTML 逐字歌词
 */
(function () {
  var BASE = "https://unison.betterlyrics.org";
  var HEADERS = { "Accept": "application/json" };

  LrcSource.register({
    id: "unison",
    name: "Unison",
    version: "2.0.0",
    search: function (req) {
      var kw = (req && req.keyword) ? String(req.keyword).trim() : "";
      var limit = (req && req.limit) ? Number(req.limit) : 15;
      if (!kw) return { items: [] };

      var raw = LrcNet.get(BASE + "/lyrics/search?q=" + encodeURIComponent(kw) + "&limit=" + limit, HEADERS);
      var root = JSON.parse(raw);
      var list = (root && Array.isArray(root.data)) ? root.data : [];
      var items = [];
      for (var i = 0; i < list.length && items.length < limit; i++) {
        var it = list[i] || {};
        var vid = String(it.videoId || it.id || "");
        if (!vid || !it.song) continue;
        items.push({
          id: vid,
          title: String(it.song || ""),
          artist: String(it.artist || ""),
          album: String(it.album || ""),
          duration: Math.round(Number(it.duration || 0)),
          artworkUrl: "",
          extra: { videoId: String(it.videoId || "") }
        });
      }
      return { items: items };
    },

    getLyrics: function (req) {
      var extra = (req && req.extra) || {};
      var vid = String(extra.videoId || req.id || "").trim();
      var url = vid ? (BASE + "/lyrics?v=" + encodeURIComponent(vid))
        : (BASE + "/lyrics?song=" + encodeURIComponent(String(req.title || "")) + "&artist=" + encodeURIComponent(String(req.artist || "")));
      var raw = LrcNet.get(url, HEADERS);
      var root = JSON.parse(raw);
      var lyr = (root && root.data && root.data.lyrics) ? String(root.data.lyrics) : "";
      var isTtml = /<tt[\s>]/i.test(lyr);
      return { format: isTtml ? "ttml" : "lrc", lyric: lyr, trans: "", roma: "" };
    }
  });
})();

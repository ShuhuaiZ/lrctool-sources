/**
 * 逐字词匠 内置音源：lrc.red（v2.0.0）
 * 特性：TTML 逐字歌词 + 结构化逐字歌词 + 自带封面
 */
(function () {
  var BASE = "https://lrc.red";
  var HEADERS = { "Accept": "application/json" };

  LrcSource.register({
    id: "lrcred",
    name: "lrc.red",
    version: "2.0.1",
    search: function (req) {
      var kw = (req && req.keyword) ? String(req.keyword).trim() : "";
      var limit = (req && req.limit) ? Number(req.limit) : 15;
      if (!kw) return { items: [] };

      var raw = LrcNet.get(BASE + "/search.json?q=" + encodeURIComponent(kw), HEADERS);
      var root = JSON.parse(raw);
      var hits = (root && Array.isArray(root.hits)) ? root.hits : [];
      var items = [];
      for (var i = 0; i < hits.length && items.length < limit; i++) {
        var h = hits[i] || {};
        var isrc = String(h.isrc || "");
        if (!isrc || !h.title) continue;
        items.push({
          id: isrc,
          title: String(h.title || ""),
          artist: String(h.artist || ""),
          album: String(h.album || ""),
          duration: Math.round(Number(h.duration || 0)),
          artworkUrl: String(h.cover || ""),
          extra: { isrc: isrc }
        });
      }
      return { items: items };
    },

    getLyrics: function (req) {
      var extra = (req && req.extra) || {};
      var isrc = String(extra.isrc || req.id || "").trim();
      if (!isrc) return { format: "ttml", lyric: "", trans: "", roma: "" };

      var raw = LrcNet.get(BASE + "/s/" + encodeURIComponent(isrc) + ".song.json", HEADERS);
      var doc = JSON.parse(raw);
      var source = String((doc && doc.source) || "");
      if (source && /<tt[\s>]/i.test(source)) {
        return { format: "ttml", lyric: source, trans: "", roma: "" };
      }

      var lines = (doc && doc.lyrics && Array.isArray(doc.lyrics.lines)) ? doc.lyrics.lines : [];
      var orig = [];
      for (var i = 0; i < lines.length; i++) {
        var ln = lines[i] || {};
        var ls = Math.round(Number(ln.begin || 0) * 1000);
        var le = Math.round(Number(ln.end || 0) * 1000);
        if (le <= ls) le = ls + 3000;
        var words = [];
        if (Array.isArray(ln.words) && ln.words.length && Array.isArray(ln.words[0])) {
          for (var w = 0; w < ln.words[0].length; w++) {
            var wd = ln.words[0][w] || {};
            var ws = Math.round(Number(wd.begin || 0) * 1000);
            var we = Math.round(Number(wd.end || 0) * 1000);
            if (we <= ws) we = ws + 50;
            if (wd.text) words.push([ws, we, String(wd.text)]);
          }
        }
        if (words.length) orig.push([ls, le, words]);
        else if (ln.text) orig.push([ls, le, String(ln.text).trim()]);
      }
      if (orig.length) {
        return { format: "structured", lyric: JSON.stringify({ original: orig }), trans: "", roma: "" };
      }
      return { format: "lrc", lyric: "", trans: "", roma: "" };
    }
  });
})();

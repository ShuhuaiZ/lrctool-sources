/**
 * 逐字词匠 内置音源：AMLL（v2.0.0）
 * 特性：AMLL 社区 TTML 逐字歌词库，直接返回原生 TTML 逐字/双语/背景人声
 */
(function () {
  var BASE = "https://api.amll.dev/v1/lyrics";
  var HEADERS = { "Accept": "application/json" };

  function mapItems(list, limit) {
    var items = [];
    for (var i = 0; i < list.length && items.length < limit; i++) {
      var it = list[i] || {};
      var id = String(it.id || "");
      var title = Array.isArray(it.musicNames) ? it.musicNames.join(" / ").trim() : String(it.musicName || it.title || "");
      var artist = Array.isArray(it.artistNames) ? it.artistNames.join(" / ").trim() : "";
      var album = Array.isArray(it.albumNames) ? it.albumNames.join(" / ").trim() : "";
      if (!id || !title) continue;
      items.push({ id: id, title: title, artist: artist, album: album, duration: 0, artworkUrl: "" });
    }
    return items;
  }

  LrcSource.register({
    id: "amll",
    name: "AMLL",
    version: "2.0.0",
    search: function (req) {
      var kw = (req && req.keyword) ? String(req.keyword).trim() : "";
      var limit = (req && req.limit) ? Number(req.limit) : 15;
      if (!kw) return { items: [] };

      var raw = LrcNet.get(BASE + "/search?musicName=" + encodeURIComponent(kw), HEADERS);
      var root = JSON.parse(raw);
      var list = (root && root.data && Array.isArray(root.data.items)) ? root.data.items : [];

      if (!list.length && /\s+/.test(kw)) {
        var parts = kw.split(/\s+/);
        var altUrl = BASE + "/search?artistName=" + encodeURIComponent(parts[0])
          + "&musicName=" + encodeURIComponent(parts.slice(1).join(" "));
        try {
          var root2 = JSON.parse(LrcNet.get(altUrl, HEADERS));
          list = (root2 && root2.data && Array.isArray(root2.data.items)) ? root2.data.items : [];
        } catch (e) {}
      }
      return { items: mapItems(list, limit) };
    },

    getLyrics: function (req) {
      var id = (req && req.id) ? String(req.id).trim() : "";
      if (!id) return { format: "ttml", lyric: "", trans: "", roma: "" };
      var raw = LrcNet.get(BASE + "/get?id=" + encodeURIComponent(id) + "&format=ttml", HEADERS);
      var root = JSON.parse(raw);
      var ttml = (root && root.data && root.data.lyrics) ? String(root.data.lyrics) : "";
      return { format: "ttml", lyric: ttml, trans: "", roma: "" };
    }
  });
})();

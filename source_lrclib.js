// 逐字词匠 JS 歌词源 v1.0.1 — Lrclib（开源公益歌词库 + 自动补全专辑封面，免登录）
LrcSource.register({
  id: "lrclib",
  name: "Lrclib",
  version: "1.0.1",
  capabilities: { syllable: false, synced: true, trans: false, roma: false },

  search: function(arg) {
    var kw = encodeURIComponent(arg.keyword || "");
    var limit = arg.limit || 15;
    var raw = LrcNet.get("https://lrclib.net/api/search?q=" + kw, {
      "User-Agent": "LrcTool-Android/2.6.0 (https://github.com/lrctool)"
    });
    var arr = JSON.parse(raw || "[]");

    // Lrclib 接口本身不含封面，顺手向公开 iTunes 接口补一次封面图（失败不影响搜索）
    var coverMap = {};
    try {
      var itRaw = LrcNet.get("https://itunes.apple.com/search?term=" + kw + "&entity=song&limit=10", {});
      var itObj = JSON.parse(itRaw || "{}");
      var itRes = itObj.results || [];
      for (var k = 0; k < itRes.length; k++) {
        var r = itRes[k];
        if (r && r.artworkUrl100) {
          var key = String(r.trackName || "").toLowerCase().replace(/[^a-z0-9\u4e00-\u9fa5]/g, "");
          if (key && !coverMap[key]) coverMap[key] = r.artworkUrl100;
          if (!coverMap["__default__"]) coverMap["__default__"] = r.artworkUrl100;
        }
      }
    } catch (ignored) {}

    var items = [];
    for (var i = 0; i < arr.length && items.length < limit; i++) {
      var it = arr[i];
      if (!it || it.instrumental) continue;
      var tName = it.trackName || it.name || "";
      var kNorm = String(tName).toLowerCase().replace(/[^a-z0-9\u4e00-\u9fa5]/g, "");
      var art = coverMap[kNorm] || coverMap["__default__"] || "";
      items.push({
        id: String(it.id || ""),
        title: tName,
        artist: it.artistName || "",
        album: it.albumName || "",
        duration: Math.round(it.duration || 0),
        artworkUrl: art
      });
    }
    return { items: items };
  },

  getLyrics: function(song) {
    var url;
    if (song.id) {
      url = "https://lrclib.net/api/get/" + encodeURIComponent(song.id);
    } else {
      url = "https://lrclib.net/api/get?track_name=" + encodeURIComponent(song.title || "")
          + "&artist_name=" + encodeURIComponent(song.artist || "");
      if (song.duration > 0) url += "&duration=" + Math.round(song.duration);
    }
    var raw = LrcNet.get(url, {
      "User-Agent": "LrcTool-Android/2.6.0 (https://github.com/lrctool)"
    });
    var obj = JSON.parse(raw || "{}");
    var text = obj.syncedLyrics || obj.plainLyrics || "";
    return { format: "lrc", lyric: text, trans: "", roma: "" };
  }
});

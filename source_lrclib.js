// 逐字词匠 JS 歌词源 v1 — Lrclib（开源公益歌词库，免登录）
LrcSource.register({
  id: "lrclib",
  name: "Lrclib",
  version: "1.0.0",
  capabilities: { syllable: false, synced: true, trans: false, roma: false },

  search: function(arg) {
    var kw = encodeURIComponent(arg.keyword || "");
    var limit = arg.limit || 15;
    var raw = LrcNet.get("https://lrclib.net/api/search?q=" + kw, {
      "User-Agent": "LrcTool-Android/2.6.0 (https://github.com/lrctool)"
    });
    var arr = JSON.parse(raw || "[]");
    var items = [];
    for (var i = 0; i < arr.length && items.length < limit; i++) {
      var it = arr[i];
      if (!it || it.instrumental) continue;
      items.push({
        id: String(it.id || ""),
        title: it.trackName || it.name || "",
        artist: it.artistName || "",
        album: it.albumName || "",
        duration: Math.round(it.duration || 0),
        artworkUrl: ""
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

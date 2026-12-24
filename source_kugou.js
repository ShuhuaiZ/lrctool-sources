// 逐字词匠 JS 歌词源 v1 — 酷狗音乐（KRC 逐字 + 译文 + 罗马音，免登录）
LrcSource.register({
  id: "kugou",
  name: "酷狗音乐",
  version: "1.0.0",
  capabilities: { syllable: true, synced: true, trans: true, roma: true },

  search: function(arg) {
    var kw = encodeURIComponent(arg.keyword || "");
    var limit = arg.limit || 15;
    var url = "https://mobilecdn.kugou.com/api/v3/search/song?format=json&keyword="
        + kw + "&page=1&pagesize=" + limit + "&showtype=1";
    var raw = LrcNet.get(url, {
      "User-Agent": "Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/124.0 Mobile Safari/537.36"
    });
    var root = JSON.parse(raw || "{}");
    var info = (root.data && root.data.info) ? root.data.info : [];
    var items = [];
    for (var i = 0; i < info.length; i++) {
      var s = info[i];
      if (!s || !s.hash) continue;
      items.push({
        id: String(s.hash),
        title: s.songname || s.filename || "",
        artist: s.singername || "",
        album: s.album_name || "",
        duration: Math.round(s.duration || 0),
        artworkUrl: ""
      });
    }
    return { items: items };
  },

  getLyrics: function(song) {
    var kw = encodeURIComponent(((song.artist ? song.artist + " - " : "") + (song.title || "")).trim());
    var durMs = (song.duration && song.duration > 0) ? (song.duration * 1000) : 0;
    var searchUrl = "https://krcs.kugou.com/search?ver=1&man=yes&client=mobi&keyword="
        + kw + "&duration=" + durMs + "&hash=" + encodeURIComponent(song.id || "");
    var sRaw = LrcNet.get(searchUrl, {});
    var sObj = JSON.parse(sRaw || "{}");
    var cands = sObj.candidates || [];
    if (!cands.length) {
      return { format: "krc", lyric: "", trans: "", roma: "" };
    }
    var best = cands[0];
    var dlUrl = "https://lyrics.kugou.com/download?ver=1&client=pc&id="
        + encodeURIComponent(best.id) + "&accesskey=" + encodeURIComponent(best.accesskey)
        + "&fmt=krc&charset=utf8";
    var dRaw = LrcNet.get(dlUrl, {});
    var dObj = JSON.parse(dRaw || "{}");
    var content = dObj.content || "";
    if (!content) return { format: "krc", lyric: "", trans: "", roma: "" };
    var decrypted = LrcCrypto.decryptKrcBase64(content);
    return { format: "krc", lyric: decrypted, trans: "", roma: "" };
  }
});

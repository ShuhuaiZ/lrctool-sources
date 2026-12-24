// 逐字词匠 JS 歌词源 v1.0.1 — 酷狗音乐（修复 HTTPS 证书错误 + 专辑封面 + KRC 逐字，免登录）
LrcSource.register({
  id: "kugou",
  name: "酷狗音乐",
  version: "1.0.1",
  capabilities: { syllable: true, synced: true, trans: true, roma: true },

  search: function(arg) {
    var kw = encodeURIComponent(arg.keyword || "");
    var limit = arg.limit || 15;
    // 使用正式 *.kugou.com HTTPS 域名，避开 mobilecdn.kugou.com 证书不匹配问题
    var url = "https://songsearch.kugou.com/song_search_v2?keyword=" + kw
        + "&page=1&pagesize=" + limit + "&platform=WebFilter&iscorrection=1";
    var raw = LrcNet.get(url, {
      "Referer": "https://www.kugou.com/",
      "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/124.0 Safari/537.36"
    });
    var root = JSON.parse(raw || "{}");
    var lists = (root.data && root.data.lists) ? root.data.lists : [];
    var items = [];
    for (var i = 0; i < lists.length; i++) {
      var s = lists[i];
      var hash = s ? (s.FileHash || s.HQFileHash || s.SQFileHash || "") : "";
      if (!hash) continue;
      var title = String(s.SongName || s.FileName || "").replace(/<\/?em>/g, "");
      var artist = String(s.SingerName || "").replace(/<\/?em>/g, "");
      var album = String(s.AlbumName || "").replace(/<\/?em>/g, "");
      var img = s.Image || "";
      if (img) {
        img = img.replace("{size}", "150");
        if (img.indexOf("http://") === 0) img = "https://" + img.substring(7);
      }
      items.push({
        id: String(hash),
        title: title,
        artist: artist,
        album: album,
        duration: Math.round(s.Duration || 0),
        artworkUrl: img
      });
    }
    return { items: items };
  },

  getLyrics: function(song) {
    var kw = encodeURIComponent(((song.artist ? song.artist + " - " : "") + (song.title || "")).trim());
    var durMs = (song.duration && song.duration > 0) ? (song.duration * 1000) : 0;
    var searchUrl = "https://krcs.kugou.com/search?ver=1&man=yes&client=mobi&keyword="
        + kw + "&duration=" + durMs + "&hash=" + encodeURIComponent(song.id || "");
    var sRaw = LrcNet.get(searchUrl, {
      "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/124.0 Safari/537.36"
    });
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

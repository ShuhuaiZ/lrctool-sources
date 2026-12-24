// 逐字词匠 JS 歌词源 v1 — 网易云音乐（YRC 逐字 + 译文 + 罗马音，免登录）
LrcSource.register({
  id: "netease",
  name: "网易云音乐",
  version: "1.0.0",
  capabilities: { syllable: true, synced: true, trans: true, roma: true },

  search: function(arg) {
    var kw = encodeURIComponent(arg.keyword || "");
    var limit = arg.limit || 15;
    var url = "https://music.163.com/api/search/get/web?s=" + kw + "&type=1&offset=0&limit=" + limit;
    var raw = LrcNet.get(url, {
      "Referer": "https://music.163.com/",
      "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/124.0 Safari/537.36"
    });
    var root = JSON.parse(raw || "{}");
    var songs = (root.result && root.result.songs) ? root.result.songs : [];
    var items = [];
    for (var i = 0; i < songs.length; i++) {
      var s = songs[i];
      if (!s || !s.id) continue;
      var artists = [];
      var ars = s.artists || s.ar || [];
      for (var j = 0; j < ars.length; j++) {
        if (ars[j] && ars[j].name) artists.push(ars[j].name);
      }
      var alb = s.album || s.al || {};
      var dur = s.duration || s.dt || 0;
      items.push({
        id: String(s.id),
        title: s.name || "",
        artist: artists.join(" / "),
        album: alb.name || "",
        duration: Math.round(dur / 1000),
        artworkUrl: alb.picUrl ? (alb.picUrl + "?param=120y120") : ""
      });
    }
    return { items: items };
  },

  getLyrics: function(song) {
    var url = "https://music.163.com/api/song/lyric?id=" + encodeURIComponent(song.id || "")
        + "&lv=-1&kv=-1&tv=-1&rv=-1&yv=-1";
    var raw = LrcNet.get(url, {
      "Referer": "https://music.163.com/",
      "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/124.0 Safari/537.36"
    });
    var obj = JSON.parse(raw || "{}");
    var yrc = (obj.yrc && obj.yrc.lyric) ? obj.yrc.lyric : "";
    var lrc = (obj.lrc && obj.lrc.lyric) ? obj.lrc.lyric : "";
    var trans = (obj.tlyric && obj.tlyric.lyric) ? obj.tlyric.lyric : "";
    var roma = (obj.romalrc && obj.romalrc.lyric) ? obj.romalrc.lyric : "";
    if (yrc && yrc.length > 10) {
      return { format: "yrc", lyric: yrc, trans: trans, roma: roma };
    }
    return { format: "lrc", lyric: lrc, trans: trans, roma: roma };
  }
});

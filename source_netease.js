// 逐字词匠 JS 歌词源 v1.0.1 — 网易云音乐（YRC 逐字 + 译文 + 罗马音 + 高清专辑图，免登录）
LrcSource.register({
  id: "netease",
  name: "网易云音乐",
  version: "1.0.1",
  capabilities: { syllable: true, synced: true, trans: true, roma: true },

  search: function(arg) {
    var kw = encodeURIComponent(arg.keyword || "");
    var limit = arg.limit || 15;
    var headers = {
      "Referer": "https://music.163.com/",
      "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/124.0 Safari/537.36"
    };
    var songs = [];
    // 优先使用 cloudsearch/pc（返回完整 al.picUrl 专辑封面）
    try {
      var raw = LrcNet.get("https://music.163.com/api/cloudsearch/pc?s=" + kw + "&type=1&offset=0&limit=" + limit, headers);
      var root = JSON.parse(raw || "{}");
      if (root.result && root.result.songs && root.result.songs.length) {
        songs = root.result.songs;
      }
    } catch (e1) {}

    if (!songs.length) {
      var raw2 = LrcNet.get("https://music.163.com/api/search/get/web?s=" + kw + "&type=1&offset=0&limit=" + limit, headers);
      var root2 = JSON.parse(raw2 || "{}");
      songs = (root2.result && root2.result.songs) ? root2.result.songs : [];
    }

    var items = [];
    for (var i = 0; i < songs.length; i++) {
      var s = songs[i];
      if (!s || !s.id) continue;
      var artists = [];
      var ars = s.ar || s.artists || [];
      for (var j = 0; j < ars.length; j++) {
        if (ars[j] && ars[j].name) artists.push(ars[j].name);
      }
      var alb = s.al || s.album || {};
      var dur = s.dt || s.duration || 0;
      var pic = alb.picUrl || "";
      if (pic && pic.indexOf("http://") === 0) {
        pic = "https://" + pic.substring(7);
      }
      items.push({
        id: String(s.id),
        title: s.name || "",
        artist: artists.join(" / "),
        album: alb.name || "",
        duration: Math.round(dur / 1000),
        artworkUrl: pic ? (pic + "?param=150y150") : ""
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

/**
 * 逐字词匠 内置音源：网易云音乐（v2.0.0，移植自大肥鱼修复版）
 * 特性：cloudsearch/pc + web 兜底搜索，优先拉取 YRC 逐字歌词 + 译文 + 罗马音
 */
(function () {
  var HEADERS = {
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; WOW64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.164 Safari/537.36",
    "Referer": "https://music.163.com/",
    "Content-Type": "application/x-www-form-urlencoded; charset=UTF-8"
  };

  function mapSongs(list) {
    var items = [];
    for (var i = 0; i < list.length; i++) {
      var s = list[i] || {};
      var ar = Array.isArray(s.ar) ? s.ar : (Array.isArray(s.artists) ? s.artists : []);
      var names = [];
      for (var j = 0; j < ar.length; j++) {
        if (ar[j] && ar[j].name) names.push(ar[j].name);
      }
      var al = s.al || s.album || {};
      var pic = String(al.picUrl || "").replace(/^http:/, "https:");
      var durMs = Number(s.dt || s.duration || 0);
      if (!s.id) continue;
      items.push({
        id: String(s.id),
        title: String(s.name || ""),
        artist: names.join(" / "),
        album: String(al.name || ""),
        duration: Math.round(durMs / 1000),
        artworkUrl: pic
      });
    }
    return items;
  }

  LrcSource.register({
    id: "netease",
    name: "网易云音乐",
    version: "2.0.1",
    search: function (req) {
      var kw = (req && req.keyword) ? String(req.keyword).trim() : "";
      var limit = (req && req.limit) ? Number(req.limit) : 15;
      if (!kw) return { items: [] };

      var body = "s=" + encodeURIComponent(kw) + "&type=1&limit=" + limit + "&offset=0&total=true";
      var endpoints = [
        "https://music.163.com/api/cloudsearch/pc",
        "https://interface.music.163.com/api/cloudsearch/pc",
        "https://music.163.com/api/search/get/web"
      ];
      for (var i = 0; i < endpoints.length; i++) {
        try {
          var raw = LrcNet.post(endpoints[i], body, HEADERS);
          var root = JSON.parse(raw);
          var songs = root && root.result && Array.isArray(root.result.songs) ? root.result.songs : [];
          if (songs.length > 0) return { items: mapSongs(songs) };
        } catch (e) {}
      }
      return { items: [] };
    },

    getLyrics: function (req) {
      var id = (req && req.id) ? String(req.id).trim() : "";
      if (!id) return { format: "lrc", lyric: "", trans: "", roma: "" };

      var root = null;
      try {
        var raw = LrcNet.post("https://music.163.com/api/song/lyric/v1",
          "id=" + encodeURIComponent(id) + "&lv=-1&tv=-1&rv=-1&yv=-1", HEADERS);
        root = JSON.parse(raw);
      } catch (e) {}

      if (!root || (!root.yrc && !root.lrc)) {
        var raw2 = LrcNet.get("https://music.163.com/api/song/lyric?os=pc&id="
          + encodeURIComponent(id) + "&lv=-1&kv=-1&tv=-1&rv=-1&yv=-1", HEADERS);
        root = JSON.parse(raw2);
      }

      var yrc = (root && root.yrc && root.yrc.lyric) ? String(root.yrc.lyric) : "";
      var lrc = (root && root.lrc && root.lrc.lyric) ? String(root.lrc.lyric) : "";
      var trans = (root && root.tlyric && root.tlyric.lyric) ? String(root.tlyric.lyric) : "";
      var roma = (root && root.romalrc && root.romalrc.lyric) ? String(root.romalrc.lyric) : "";

      if (yrc && /\[\d+,\d+\]/.test(yrc)) {
        return { format: "yrc", lyric: yrc, trans: trans, roma: roma };
      }
      return { format: "lrc", lyric: lrc, trans: trans, roma: roma };
    }
  });
})();

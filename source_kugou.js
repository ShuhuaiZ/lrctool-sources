/**
 * 逐字词匠 内置音源：酷狗音乐（v2.0.0）
 * 特性：支持 KRC 逐字歌词 + 内嵌译文与罗马音自动解析
 */
(function () {
  var HEADERS = {
    "User-Agent": "Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Mobile Safari/537.36"
  };

  LrcSource.register({
    id: "kugou",
    name: "酷狗音乐",
    version: "2.0.0",
    search: function (req) {
      var kw = (req && req.keyword) ? String(req.keyword).trim() : "";
      var limit = (req && req.limit) ? Number(req.limit) : 15;
      if (!kw) return { items: [] };

      var url = "https://mobilecdn.kugou.com/api/v3/search/song?format=json&keyword="
        + encodeURIComponent(kw) + "&page=1&pagesize=" + limit + "&showtype=1";
      var raw = LrcNet.get(url, HEADERS);
      var root = JSON.parse(raw);
      var info = (root && root.data && Array.isArray(root.data.info)) ? root.data.info : [];
      var items = [];
      for (var i = 0; i < info.length; i++) {
        var s = info[i] || {};
        var hash = String(s.hash || "");
        if (!hash) continue;
        var title = String(s.songname || s.filename || "");
        var artist = String(s.singername || "");
        var album = String(s.album_name || "");
        items.push({
          id: hash,
          title: title,
          artist: artist,
          album: album,
          duration: Number(s.duration || 0),
          artworkUrl: "",
          extra: { hash: hash, albumAudioId: String(s.album_audio_id || "") }
        });
      }
      return { items: items };
    },

    getLyrics: function (req) {
      var extra = (req && req.extra) || {};
      var hash = String(extra.hash || req.id || "").trim();
      var title = String(req.title || "");
      var artist = String(req.artist || "");
      var durMs = Number(req.duration || 0) * 1000;
      if (!hash && !title) return { format: "krc", lyric: "", trans: "", roma: "" };

      var searchUrl = "https://lyrics.kugou.com/search?ver=1&man=yes&client=mobi&keyword="
        + encodeURIComponent((artist ? artist + " - " : "") + title)
        + "&duration=" + durMs + "&hash=" + encodeURIComponent(hash);
      var sRaw = LrcNet.get(searchUrl, HEADERS);
      var sObj = JSON.parse(sRaw);
      var cands = (sObj && Array.isArray(sObj.candidates)) ? sObj.candidates : [];
      if (!cands.length) return { format: "krc", lyric: "", trans: "", roma: "" };

      var best = cands[0];
      var dlUrl = "https://lyrics.kugou.com/download?ver=1&client=mobi&id="
        + encodeURIComponent(String(best.id)) + "&accesskey="
        + encodeURIComponent(String(best.accesskey)) + "&fmt=krc&charset=utf8";
      var dRaw = LrcNet.get(dlUrl, HEADERS);
      var dObj = JSON.parse(dRaw);
      if (!dObj || !dObj.content) return { format: "krc", lyric: "", trans: "", roma: "" };

      var lyricText = Number(dObj.contenttype || 0) === 2
        ? LrcCrypto.b64Decode(dObj.content)
        : LrcCrypto.decryptKrcBase64(dObj.content);
      return { format: "krc", lyric: lyricText, trans: "", roma: "" };
    }
  });
})();

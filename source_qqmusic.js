/**
 * 逐字词匠 内置音源：QQ 音乐（v2.0.0）
 * 特性：支持 musicu 桌面端多节点兜底搜索 + PlayLyricInfo QRC 逐字/译文/罗马音（配合原生定制 3DES 解密）
 */
(function () {
  var MUSICU_URLS = [
    "https://u.y.qq.com/cgi-bin/musicu.fcg",
    "https://shu6.y.qq.com/cgi-bin/musicu.fcg"
  ];
  var HEADERS = {
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
    "Referer": "https://y.qq.com/",
    "Content-Type": "application/json; charset=UTF-8"
  };

  function postMusicu(moduleName, methodName, param) {
    var payload = JSON.stringify({
      comm: { ct: 19, cv: 1859, uin: "0" },
      req_0: { module: moduleName, method: methodName, param: param }
    });
    var lastErr = null;
    for (var i = 0; i < MUSICU_URLS.length; i++) {
      try {
        var text = LrcNet.post(MUSICU_URLS[i], payload, HEADERS);
        if (text) return JSON.parse(text);
      } catch (e) {
        lastErr = e;
      }
    }
    if (lastErr) throw lastErr;
    return {};
  }

  function decodeQqPayload(raw) {
    if (!raw) return "";
    var s = String(raw).trim();
    if (!s) return "";
    var dec = LrcCrypto.decryptQrc(s);
    if (dec) return dec;
    try {
      var b = LrcCrypto.b64Decode(s);
      if (b && (b.indexOf("[") >= 0 || b.indexOf("<") >= 0)) return b;
    } catch (e) {}
    return s;
  }

  function mapItems(list) {
    var items = [];
    for (var i = 0; i < list.length; i++) {
      var s = list[i] || {};
      var singers = [];
      var arr = Array.isArray(s.singer) ? s.singer : [];
      for (var j = 0; j < arr.length; j++) {
        if (arr[j] && arr[j].name) singers.push(arr[j].name);
      }
      var alb = s.album || {};
      var albMid = alb.mid || s.albummid || "";
      var artwork = albMid ? ("https://y.gtimg.cn/music/photo_new/T002R500x500M000" + albMid + ".jpg") : "";
      var id = String(s.id || s.songid || "");
      var mid = String(s.mid || s.songmid || "");
      if (!id && !mid) continue;
      items.push({
        id: id || mid,
        title: String(s.title || s.name || s.songname || ""),
        artist: singers.join(" / "),
        album: String(alb.name || s.albumname || ""),
        duration: Number(s.interval || 0),
        artworkUrl: artwork,
        extra: { mid: mid, numericId: id }
      });
    }
    return items;
  }

  LrcSource.register({
    id: "qqmusic",
    name: "QQ 音乐",
    version: "2.0.1",
    search: function (req) {
      var kw = (req && req.keyword) ? String(req.keyword).trim() : "";
      var limit = (req && req.limit) ? Number(req.limit) : 15;
      if (!kw) return { items: [] };

      try {
        var root = postMusicu("music.search.SearchCgiService", "DoSearchForQQMusicDesktop", {
          query: kw,
          num_per_page: limit,
          page_num: 1,
          search_type: 0
        });
        var body = root && root.req_0 && root.req_0.data && root.req_0.data.body;
        var list = (body && body.song && Array.isArray(body.song.list)) ? body.song.list : [];
        if (list.length > 0) return { items: mapItems(list) };
      } catch (e) {}

      // Web 兜底搜索
      var url = "https://c.y.qq.com/soso/fcgi-bin/client_search_cp?p=1&n=" + limit
        + "&w=" + encodeURIComponent(kw) + "&format=json";
      var raw = LrcNet.get(url, { "Referer": "https://y.qq.com/" });
      var obj = JSON.parse(raw);
      var wlist = (obj && obj.data && obj.data.song && obj.data.song.list) ? obj.data.song.list : [];
      return { items: mapItems(wlist) };
    },

    getLyrics: function (req) {
      var extra = (req && req.extra) || {};
      var numId = Number(extra.numericId || req.id || 0);
      var songMid = String(extra.mid || "");

      if (numId > 0) {
        try {
          var root = postMusicu("music.musichallSong.PlayLyricInfo", "GetPlayLyricInfo", {
            songID: numId,
            songName: LrcCrypto.b64Encode(String(req.title || "")),
            albumName: LrcCrypto.b64Encode(String(req.album || "")),
            singerName: LrcCrypto.b64Encode(String(req.artist || "")),
            crypt: 1,
            qrc: 1,
            trans: 1,
            roma: 1,
            cv: 2111,
            ct: 19,
            lrc_t: 0,
            qrc_t: 0,
            roma_t: 0,
            trans_t: 0,
            type: 0,
            interval: Number(req.duration || 0)
          });
          var data = (root && root.req_0 && root.req_0.data) || {};
          var lyric = decodeQqPayload(data.lyric || "");
          var trans = decodeQqPayload(data.trans || "");
          var roma = decodeQqPayload(data.roma || "");
          if (lyric) {
            var isQrc = lyric.indexOf("<Lyric_1") >= 0 || lyric.indexOf("LyricContent=") >= 0 || /\[\d+,\d+\]/.test(lyric);
            return { format: isQrc ? "qrc" : "lrc", lyric: lyric, trans: trans, roma: roma };
          }
        } catch (e) {}
      }

      if (songMid) {
        var url = "https://c.y.qq.com/lyric/fcgi-bin/fcg_query_lyric_new.fcg?songmid="
          + encodeURIComponent(songMid) + "&format=json&nobase64=0";
        var raw = LrcNet.get(url, { "Referer": "https://y.qq.com/" });
        var obj = JSON.parse(raw);
        var lrc = obj.lyric ? LrcCrypto.b64Decode(obj.lyric) : "";
        var tr = obj.trans ? LrcCrypto.b64Decode(obj.trans) : "";
        return { format: "lrc", lyric: lrc, trans: tr, roma: "" };
      }
      return { format: "lrc", lyric: "", trans: "", roma: "" };
    }
  });
})();

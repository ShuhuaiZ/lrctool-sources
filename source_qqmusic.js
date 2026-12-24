// 逐字词匠 JS 歌词源 v1.0.1 — QQ 音乐（QRC 逐字 + 译文 + 罗马音 + LRC 兜底，免登录）
LrcSource.register({
  id: "qqmusic",
  name: "QQ 音乐",
  version: "1.0.1",
  capabilities: { syllable: true, synced: true, trans: true, roma: true },

  search: function(arg) {
    var payload = {
      comm: { ct: "19", cv: "1859", uin: "0" },
      req: {
        method: "DoSearchForQQMusicDesktop",
        module: "music.search.SearchCgiService",
        param: {
          grp: 1,
          num_per_page: arg.limit || 15,
          page_num: 1,
          query: arg.keyword || "",
          search_type: 0
        }
      }
    };
    var raw = LrcNet.post("https://u.y.qq.com/cgi-bin/musicu.fcg", JSON.stringify(payload), {
      "Referer": "https://y.qq.com/",
      "Origin": "https://y.qq.com",
      "Content-Type": "application/json; charset=UTF-8"
    });
    var root = JSON.parse(raw || "{}");
    var list = (root.req && root.req.data && root.req.data.body && root.req.data.body.song && root.req.data.body.song.list)
        ? root.req.data.body.song.list : [];
    var items = [];
    for (var i = 0; i < list.length; i++) {
      var s = list[i];
      if (!s || (!s.id && !s.mid)) continue;
      var singers = [];
      var sArr = s.singer || [];
      for (var j = 0; j < sArr.length; j++) {
        if (sArr[j] && sArr[j].name) singers.push(sArr[j].name);
      }
      var albMid = (s.album && s.album.mid) ? s.album.mid : "";
      var artUrl = albMid ? ("https://y.gtimg.cn/music/photo_new/T002R150x150M000" + albMid + ".jpg") : "";
      items.push({
        id: String(s.id || 0) + "|" + String(s.mid || ""),
        title: s.title || s.name || "",
        artist: singers.join(" / "),
        album: (s.album && s.album.name) ? s.album.name : "",
        duration: Math.round(s.interval || 0),
        artworkUrl: artUrl
      });
    }
    return { items: items };
  },

  getLyrics: function(song) {
    var parts = String(song.id || "").split("|");
    var songIdNum = parseInt(parts[0], 10) || 0;
    var songMid = parts.length > 1 ? parts[1] : "";

    // 1. 优先请求 QRC 逐字接口（songName / singerName / albumName 需 Base64 编码）
    try {
      var payload = {
        comm: { ct: "19", cv: "1859", uin: "0" },
        req: {
          module: "music.musichallSong.PlayLyricInfo",
          method: "GetPlayLyricInfo",
          param: {
            albumName: LrcCrypto.b64Encode(song.album || ""),
            crypt: 1,
            ct: 19,
            cv: 1859,
            interval: Math.round(song.duration || 0),
            lrc_t: 0,
            qrc: 1,
            qrc_t: 0,
            roma: 1,
            roma_t: 0,
            singerName: LrcCrypto.b64Encode(song.artist || ""),
            songID: songIdNum,
            songMID: songMid,
            songName: LrcCrypto.b64Encode(song.title || ""),
            songType: 0,
            trans: 1,
            trans_t: 0,
            type: 0
          }
        }
      };
      var raw = LrcNet.post("https://u.y.qq.com/cgi-bin/musicu.fcg", JSON.stringify(payload), {
        "Referer": "https://y.qq.com/",
        "Origin": "https://y.qq.com",
        "Content-Type": "application/json; charset=UTF-8"
      });
      var root = JSON.parse(raw || "{}");
      var data = (root.req && root.req.data) ? root.req.data : {};
      var lyr = data.lyric ? LrcCrypto.decryptQrc(data.lyric) : "";
      var trans = data.trans ? LrcCrypto.decryptQrc(data.trans) : "";
      var roma = data.roma ? LrcCrypto.decryptQrc(data.roma) : "";
      if (lyr && lyr.trim().length > 10) {
        return { format: "qrc", lyric: lyr, trans: trans, roma: roma };
      }
    } catch (e1) {}

    // 2. QRC 无数据时自动兜底官方 LRC + 译文接口
    if (songMid) {
      try {
        var lrcUrl = "https://c.y.qq.com/lyric/fcgi-bin/fcg_query_lyric_new.fcg?songmid="
            + encodeURIComponent(songMid) + "&format=json&nobase64=0&g_tk=5381";
        var lrcRaw = LrcNet.get(lrcUrl, {
          "Referer": "https://y.qq.com/",
          "Origin": "https://y.qq.com"
        });
        var lrcObj = JSON.parse(lrcRaw || "{}");
        var lrcText = lrcObj.lyric ? LrcCrypto.b64Decode(lrcObj.lyric) : "";
        var transText = lrcObj.trans ? LrcCrypto.b64Decode(lrcObj.trans) : "";
        if (lrcText && lrcText.trim().length > 5) {
          return { format: "lrc", lyric: lrcText, trans: transText, roma: "" };
        }
      } catch (e2) {}
    }

    return { format: "lrc", lyric: "", trans: "", roma: "" };
  }
});

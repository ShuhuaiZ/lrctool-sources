// 逐字词匠 JS 歌词源 v1 — QQ 音乐（QRC 逐字 + 译文 + 罗马音，免登录）
LrcSource.register({
  id: "qqmusic",
  name: "QQ 音乐",
  version: "1.0.0",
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
    var payload = {
      comm: { ct: "19", cv: "1859", uin: "0" },
      req: {
        module: "music.musichallSong.PlayLyricInfo",
        method: "GetPlayLyricInfo",
        param: {
          crypt: 1,
          ct: 19,
          cv: 1859,
          lrc_t: 0,
          qrc: 1,
          qrc_t: 0,
          roma: 1,
          roma_t: 0,
          songID: songIdNum,
          songMID: songMid,
          songName: song.title || "",
          singerName: song.artist || "",
          trans: 1,
          trans_t: 0,
          type: -1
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
    return { format: "qrc", lyric: lyr, trans: trans, roma: roma };
  }
});

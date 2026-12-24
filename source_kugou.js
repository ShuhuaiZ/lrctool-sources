/**
 * 逐字词匠 内置音源：酷狗音乐（v2.0.1）
 * 特性：使用 complexsearch.kugou.com 官方签名接口（修复 mobilecdn 证书不匹配问题）+ KRC 逐字歌词与封面
 */
(function () {
  var SALT = "LnT6xpN3khm36zse0QzvmgTZ3waWdRSA";
  var UA = "Android14-1070-11070-201-0-SearchSong-wifi";
  var DEVICE_MID = LrcCrypto.md5(String(Date.now()));

  function buildQuery(params) {
    return Object.keys(params)
      .sort()
      .map(function (k) { return encodeURIComponent(k) + "=" + encodeURIComponent(String(params[k])); })
      .join("&");
  }

  function signParams(customParams, moduleName) {
    var params = {};
    if (moduleName === "Lyric") {
      params.appid = "3116";
      params.clientver = "11070";
    } else {
      params.userid = "0";
      params.appid = "3116";
      params.token = "";
      params.clienttime = String(Math.floor(Date.now() / 1000));
      params.iscorrection = "1";
      params.uuid = "-";
      params.mid = DEVICE_MID;
      params.dfid = "-";
      params.clientver = "11070";
      params.platform = "AndroidFilter";
    }
    var keys = Object.keys(customParams || {});
    for (var i = 0; i < keys.length; i++) {
      params[keys[i]] = String(customParams[keys[i]]);
    }
    var sorted = Object.keys(params).sort().map(function (k) { return k + "=" + params[k]; }).join("");
    params.signature = LrcCrypto.md5(SALT + sorted + SALT);
    return params;
  }

  function normalizeImage(url) {
    return String(url || "").replace("{size}", "480").replace(/^http:/, "https:");
  }

  function mapSong(it) {
    var singers = Array.isArray(it.Singers) ? it.Singers : [];
    var artist = singers.map(function (s) { return (s && (s.name || s.Name)) || ""; }).filter(Boolean).join(" / ");
    if (!artist && it.SingerName) artist = String(it.SingerName);
    var hash = String(it.FileHash || it.SQFileHash || it.HQFileHash || "");
    var id = String(it.ID || it.Audioid || hash);
    var title = String(it.SongName || "");
    if (!hash || !title) return null;
    return {
      id: id,
      title: title,
      artist: artist,
      album: String(it.AlbumName || ""),
      duration: Number(it.Duration || 0),
      artworkUrl: normalizeImage(it.Image),
      extra: { hash: hash, albumAudioId: String(it.ID || "") }
    };
  }

  LrcSource.register({
    id: "kugou",
    name: "酷狗音乐",
    version: "2.0.1",
    search: function (req) {
      var kw = (req && req.keyword) ? String(req.keyword).trim() : "";
      var limit = (req && req.limit) ? Number(req.limit) : 15;
      if (!kw) return { items: [] };

      var params = signParams({ keyword: kw, page: "1", pagesize: String(limit) }, "Search");
      var url = "https://complexsearch.kugou.com/v2/search/song?" + buildQuery(params);
      var raw = LrcNet.get(url, { "User-Agent": UA, "x-router": "complexsearch.kugou.com" });
      var root = JSON.parse(raw);
      if (Number(root && root.error_code || 0) !== 0) return { items: [] };
      var list = (root && root.data && Array.isArray(root.data.lists)) ? root.data.lists : [];

      var items = [], seen = {};
      for (var i = 0; i < list.length && items.length < limit; i++) {
        var mapped = mapSong(list[i] || {});
        if (mapped && !seen[mapped.extra.hash]) {
          seen[mapped.extra.hash] = true;
          items.push(mapped);
        }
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

      var searchParams = signParams({
        album_audio_id: String(extra.albumAudioId || req.id || ""),
        duration: String(durMs),
        hash: hash,
        keyword: (artist ? artist + " - " : "") + title,
        lrctxt: "1",
        man: "no"
      }, "Lyric");
      var sUrl = "https://lyrics.kugou.com/v1/search?" + buildQuery(searchParams);
      var sObj = JSON.parse(LrcNet.get(sUrl, { "User-Agent": UA }));
      var cands = (sObj && Array.isArray(sObj.candidates)) ? sObj.candidates : [];
      if (!cands.length) return { format: "krc", lyric: "", trans: "", roma: "" };

      var best = cands[0];
      var dlParams = signParams({
        accesskey: String(best.accesskey),
        charset: "utf8",
        client: "mobi",
        fmt: "krc",
        id: String(best.id),
        ver: "1"
      }, "Lyric");
      var dlUrl = "https://lyrics.kugou.com/download?" + buildQuery(dlParams);
      var dObj = JSON.parse(LrcNet.get(dlUrl, { "User-Agent": UA }));
      if (!dObj || !dObj.content) return { format: "krc", lyric: "", trans: "", roma: "" };

      var lyricText = Number(dObj.contenttype || 0) === 2
        ? LrcCrypto.b64Decode(dObj.content)
        : LrcCrypto.decryptKrcBase64(dObj.content);
      return { format: "krc", lyric: lyricText, trans: "", roma: "" };
    }
  });
})();

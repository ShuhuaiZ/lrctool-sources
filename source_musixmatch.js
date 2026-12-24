/**
 * 逐字词匠 内置音源：Musixmatch（v2.0.0）
 * 特性：自动申请并缓存 6h 访客令牌（免登录），支持 RichSync 逐字歌词 + 同步 LRC + 封面
 */
(function () {
  var BASE = "https://apic.musixmatch.com/ws/1.1/";
  var APP_ID = "android-player-v1.0";
  var TOKEN_KEY = "musixmatch.guestToken.v2";
  var HEADERS = {
    "User-Agent": "Dalvik/2.1.0 (Linux; U; Android 14)",
    "Accept": "application/json",
    "Cookie": "AWSELB=0; AWSELBCORS=0"
  };

  function getToken(forceRefresh) {
    if (!forceRefresh) {
      var cached = LrcCache.get(TOKEN_KEY);
      if (cached && !/^0+$/.test(cached)) return cached;
    }
    var url = BASE + "token.get?user_language=en&app_id=" + encodeURIComponent(APP_ID) + "&format=json&t=" + Date.now();
    var root = JSON.parse(LrcNet.get(url, HEADERS));
    var tok = String((root && root.message && root.message.body && root.message.body.user_token) || "").trim();
    if (tok && !/^0+$/.test(tok)) {
      LrcCache.set(TOKEN_KEY, tok, 6 * 60 * 60 * 1000);
      return tok;
    }
    return "";
  }

  function mxmGet(ep, params, retry) {
    var tok = getToken(false);
    if (!tok) throw new Error("Musixmatch 访客令牌获取失败");
    var q = ["format=json", "app_id=" + encodeURIComponent(APP_ID), "usertoken=" + encodeURIComponent(tok)];
    var keys = Object.keys(params || {});
    for (var i = 0; i < keys.length; i++) {
      var v = params[keys[i]];
      if (v !== undefined && v !== null && v !== "") {
        q.push(encodeURIComponent(keys[i]) + "=" + encodeURIComponent(String(v)));
      }
    }
    var root = JSON.parse(LrcNet.get(BASE + ep + "?" + q.join("&"), HEADERS));
    var code = Number((root && root.message && root.message.header && root.message.header.status_code) || 0);
    if (code === 401 && !retry) {
      LrcCache.remove(TOKEN_KEY);
      getToken(true);
      return mxmGet(ep, params, true);
    }
    return root;
  }

  function parseRichSync(bodyStr) {
    var arr = JSON.parse(bodyStr);
    if (!Array.isArray(arr)) return [];
    var out = [];
    for (var i = 0; i < arr.length; i++) {
      var ln = arr[i] || {};
      var ls = Math.round(Number(ln.ts || 0) * 1000);
      var le = Math.round(Number(ln.te || 0) * 1000);
      if (le <= ls) le = ls + 2000;
      var words = [];
      var list = Array.isArray(ln.l) ? ln.l : [];
      for (var j = 0; j < list.length; j++) {
        var w = list[j] || {};
        var ws = ls + Math.round(Number(w.o || 0) * 1000);
        var nextWs = (j + 1 < list.length) ? (ls + Math.round(Number(list[j + 1].o || 0) * 1000)) : le;
        var wt = String(w.c || "");
        if (wt) words.push([ws, Math.max(ws + 50, nextWs), wt]);
      }
      if (words.length) out.push([ls, le, words]);
      else if (ln.x) out.push([ls, le, String(ln.x)]);
    }
    return out;
  }

  LrcSource.register({
    id: "musixmatch",
    name: "Musixmatch",
    version: "2.0.1",
    search: function (req) {
      var kw = (req && req.keyword) ? String(req.keyword).trim() : "";
      var limit = (req && req.limit) ? Number(req.limit) : 15;
      if (!kw) return { items: [] };

      var root = mxmGet("track.search", {
        q_track: kw, page: 1, page_size: limit, f_has_lyrics: 1, s_track_rating: "desc"
      }, false);
      var list = (root && root.message && root.message.body && Array.isArray(root.message.body.track_list))
        ? root.message.body.track_list : [];
      var items = [];
      for (var i = 0; i < list.length; i++) {
        var tr = list[i] && list[i].track;
        if (!tr || !tr.track_id) continue;
        var cover = String(tr.album_coverart_500x500 || tr.album_coverart_350x350 || tr.album_coverart_100x100 || "").replace(/^http:/, "https:");
        if (/nocover\.(png|jpe?g)/i.test(cover)) cover = "";
        items.push({
          id: String(tr.track_id),
          title: String(tr.track_name || ""),
          artist: String(tr.artist_name || ""),
          album: String(tr.album_name || ""),
          duration: Number(tr.track_length || 0),
          artworkUrl: cover
        });
      }
      return { items: items };
    },

    getLyrics: function (req) {
      var id = (req && req.id) ? String(req.id).trim() : "";
      if (!id) return { format: "lrc", lyric: "", trans: "", roma: "" };

      var root = mxmGet("macro.subtitles.get", {
        namespace: "lyrics_richsynched",
        optional_calls: "track.richsync",
        user_language: "en",
        subtitle_format: "lrc",
        track_id: id
      }, false);
      var calls = (root && root.message && root.message.body && root.message.body.macro_calls) || {};

      try {
        var richBody = calls["track.richsync.get"] && calls["track.richsync.get"].message &&
          calls["track.richsync.get"].message.body && calls["track.richsync.get"].message.body.richsync &&
          calls["track.richsync.get"].message.body.richsync.richsync_body;
        if (richBody) {
          var orig = parseRichSync(String(richBody));
          if (orig.length) {
            return { format: "structured", lyric: JSON.stringify({ original: orig }), trans: "", roma: "" };
          }
        }
      } catch (e) {}

      var subList = calls["track.subtitles.get"] && calls["track.subtitles.get"].message &&
        calls["track.subtitles.get"].message.body && calls["track.subtitles.get"].message.body.subtitle_list;
      if (Array.isArray(subList) && subList.length && subList[0].subtitle && subList[0].subtitle.subtitle_body) {
        return { format: "lrc", lyric: String(subList[0].subtitle.subtitle_body), trans: "", roma: "" };
      }
      return { format: "lrc", lyric: "", trans: "", roma: "" };
    }
  });
})();

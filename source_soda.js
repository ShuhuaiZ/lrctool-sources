/**
 * 逐字词匠 内置音源：汽水音乐（v2.0.0，移植自大肥鱼修复版）
 * 特性：PC Web 免签名搜索 + H5 SEO 与分享页 _ROUTER_DATA 逐字歌词解析 + 中文译文
 */
(function () {
  var PC_UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/134.0.0.0 Safari/537.36";
  var SHARE_UA = "Mozilla/5.0 (iPhone; CPU iPhone OS 16_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/16.6 Mobile/15E148 Safari/604.1";

  function uuid() {
    var h = "0123456789abcdef", s = "";
    for (var i = 0; i < 32; i++) s += h.charAt(Math.floor(Math.random() * 16));
    return s.slice(0, 8) + "-" + s.slice(8, 12) + "-4" + s.slice(13, 16) + "-a" + s.slice(17, 20) + "-" + s.slice(20);
  }

  function buildCover(cover) {
    cover = cover || {};
    var urls = Array.isArray(cover.urls) ? cover.urls : [];
    var domain = urls[0] || "";
    var uri = cover.uri || "";
    if (!domain || !uri) return "";
    return domain.indexOf(uri) >= 0 ? domain : (domain + uri + "~c5_800x800.jpg");
  }

  function extractAssignedJson(html, marker) {
    var idx = html.indexOf(marker);
    if (idx < 0) return null;
    var start = html.indexOf("{", idx + marker.length);
    if (start < 0) return null;
    var depth = 0, quoted = false, esc = false;
    for (var i = start; i < html.length; i++) {
      var ch = html.charAt(i);
      if (quoted) {
        if (esc) esc = false;
        else if (ch === "\\") esc = true;
        else if (ch === '"') quoted = false;
        continue;
      }
      if (ch === '"') quoted = true;
      else if (ch === "{") depth++;
      else if (ch === "}" && --depth === 0) {
        return JSON.parse(html.substring(start, i + 1));
      }
    }
    return null;
  }

  function parseSodaVerbatim(raw) {
    var lines = String(raw || "").split(/\r?\n/);
    var out = [];
    for (var i = 0; i < lines.length; i++) {
      var m = lines[i].trim().match(/^\[(\d+),(\d+)\](.*)$/);
      if (!m) continue;
      var ls = Number(m[1]), ld = Number(m[2]), body = m[3] || "";
      var le = ls + (ld > 0 ? ld : 2000);
      var words = [];
      var re = /<(\d+),(\d+),\d+>([^<]*)/g, wm;
      while ((wm = re.exec(body)) !== null) {
        var ws = ls + Number(wm[1]);
        var wd = Number(wm[2]) || 300;
        if (wm[3]) words.push([ws, ws + wd, wm[3]]);
      }
      if (words.length > 0) {
        out.push([ls, Math.max(le, words[words.length - 1][1]), words]);
      } else {
        var plain = body.replace(/<\d+,\d+,\d+>/g, "").trim();
        if (plain) out.push([ls, le, plain]);
      }
    }
    return out;
  }

  function parseShareSentences(routerData) {
    var trackPage = (routerData && routerData.loaderData && routerData.loaderData.track_page) || {};
    var sentences = (((trackPage.audioWithLyricsOption || {}).lyrics || {}).sentences) || [];
    var out = [];
    for (var i = 0; i < sentences.length; i++) {
      var s = sentences[i];
      if (!s) continue;
      var ls = Number(s.startMs || 0);
      var leRaw = Number(s.endMs || 0);
      var le = (leRaw > ls && leRaw - ls <= 120000) ? leRaw : ls + 2000;
      var ws = Array.isArray(s.words) ? s.words : [];
      var words = [];
      for (var j = 0; j < ws.length; j++) {
        var w = ws[j];
        if (!w || !w.text) continue;
        var wStart = Math.max(ls, Number(w.startMs || ls));
        var wEndRaw = Number(w.endMs || 0);
        var wEnd = (wEndRaw > wStart && wEndRaw - wStart <= 60000) ? wEndRaw : wStart + 300;
        words.push([wStart, wEnd, String(w.text)]);
      }
      if (words.length > 0) {
        out.push([ls, Math.max(le, words[words.length - 1][1]), words]);
      } else if (s.text) {
        out.push([ls, le, String(s.text)]);
      }
    }
    return out;
  }

  LrcSource.register({
    id: "soda",
    name: "汽水音乐",
    version: "2.0.0",
    search: function (req) {
      var kw = (req && req.keyword) ? String(req.keyword).trim() : "";
      var limit = (req && req.limit) ? Number(req.limit) : 15;
      if (!kw) return { items: [] };

      var url = "https://api.qishui.com/luna/pc/search/all?q=" + encodeURIComponent(kw)
        + "&cursor=0&count=" + limit + "&search_id=" + uuid()
        + "&search_method=input&aid=386088&device_platform=web&channel=pc_web";
      var raw = LrcNet.get(url, { "User-Agent": PC_UA, "Accept": "application/json" });
      var root = JSON.parse(raw);
      var groups = Array.isArray(root.result_groups) ? root.result_groups : [];
      var items = [], seen = {};
      for (var g = 0; g < groups.length; g++) {
        var data = (groups[g] && Array.isArray(groups[g].data)) ? groups[g].data : [];
        for (var i = 0; i < data.length; i++) {
          var tr = data[i] && data[i].entity && data[i].entity.track;
          if (!tr || !tr.id) continue;
          var id = String(tr.id);
          if (seen[id]) continue;
          seen[id] = true;
          var artists = (Array.isArray(tr.artists) ? tr.artists : []).map(function (a) { return a.name || ""; }).filter(Boolean).join(" / ");
          var alb = tr.album || {};
          items.push({
            id: id,
            title: String(tr.name || ""),
            artist: artists,
            album: String(alb.name || ""),
            duration: Math.round(Number(tr.duration || 0) / 1000),
            artworkUrl: buildCover(alb.url_cover || alb.cover)
          });
          if (items.length >= limit) break;
        }
        if (items.length >= limit) break;
      }
      return { items: items };
    },

    getLyrics: function (req) {
      var id = (req && req.id) ? String(req.id).trim() : "";
      if (!id) return { format: "lrc", lyric: "", trans: "", roma: "" };

      var raw = "", transRaw = "";
      try {
        var seoUrl = "https://beta-luna.douyin.com/luna/h5/seo_track?track_id=" + encodeURIComponent(id) + "&device_platform=web";
        var seoRoot = JSON.parse(LrcNet.get(seoUrl, { "User-Agent": SHARE_UA, "Accept": "application/json" }));
        var seo = seoRoot.seo_track || {};
        var lyr = (seo.lyric && seo.lyric.content) ? seo.lyric : (seoRoot.lyric || {});
        raw = String(lyr.content || "");
        transRaw = String((lyr.translations && lyr.translations.cn) || "");
      } catch (e) {}

      if (raw) {
        if (/^\s*\[\d+,\d+\]/m.test(raw)) {
          var orig = parseSodaVerbatim(raw);
          if (orig.length > 0) {
            return { format: "structured", lyric: JSON.stringify({ original: orig }), trans: transRaw, roma: "" };
          }
        }
        return { format: "lrc", lyric: raw, trans: transRaw, roma: "" };
      }

      // 分享页 _ROUTER_DATA 兜底
      try {
        var shareHtml = LrcNet.get("https://music.douyin.com/qishui/share/track?track_id=" + encodeURIComponent(id), {
          "User-Agent": SHARE_UA,
          "Accept": "text/html,*/*"
        });
        var routerData = extractAssignedJson(shareHtml, "_ROUTER_DATA");
        var orig2 = parseShareSentences(routerData);
        if (orig2.length > 0) {
          return { format: "structured", lyric: JSON.stringify({ original: orig2 }), trans: "", roma: "" };
        }
      } catch (e2) {}

      return { format: "lrc", lyric: "", trans: "", roma: "" };
    }
  });
})();

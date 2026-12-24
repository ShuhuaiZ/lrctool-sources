/**
 * 逐字词匠 内置音源：酷我音乐（v2.0.1，修复原始字节 Base64 编码）
 * 特性：支持 newlyric 加密逐字歌词（XOR + zlib + GB18030 原生解密 + [kuwo:xxx] 八进制字时间换算）+ 移动端 LRC 兜底
 */
(function () {
  var UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36";
  var KEY = [121, 101, 101, 108, 105, 111, 110]; // "yeelion"
  var COVER_BASE = "https://img1.kuwo.cn/star/albumcover/";
  var B64_CHARS = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";

  function bytesToBase64(bytes) {
    var out = "";
    for (var i = 0; i < bytes.length; i += 3) {
      var b0 = bytes[i] & 0xFF;
      var has1 = (i + 1) < bytes.length;
      var has2 = (i + 2) < bytes.length;
      var b1 = has1 ? (bytes[i + 1] & 0xFF) : 0;
      var b2 = has2 ? (bytes[i + 2] & 0xFF) : 0;
      var triple = (b0 << 16) | (b1 << 8) | b2;
      out += B64_CHARS.charAt((triple >>> 18) & 63);
      out += B64_CHARS.charAt((triple >>> 12) & 63);
      out += has1 ? B64_CHARS.charAt((triple >>> 6) & 63) : "=";
      out += has2 ? B64_CHARS.charAt(triple & 63) : "=";
    }
    return out;
  }

  function parseJsonRelaxed(text) {
    var raw = String(text || "").trim();
    if (!raw) return {};
    try { return JSON.parse(raw); } catch (e) {
      return JSON.parse(raw.replace(/'/g, '"'));
    }
  }

  function buildCover(shortPath) {
    var v = String(shortPath || "");
    if (!v) return "";
    var parts = v.split("/");
    if (/^\d+$/.test(parts[0])) parts[0] = "500";
    else parts.unshift("500");
    return COVER_BASE + parts.join("/");
  }

  function buildLyricParams(musicId) {
    var plain = "user=12345,web,web,web&requester=localhost&req=1&rid=MUSIC_" + musicId + "&lrcx=1";
    var xored = [];
    for (var i = 0; i < plain.length; i++) {
      xored.push((plain.charCodeAt(i) & 0xFF) ^ KEY[i % KEY.length]);
    }
    return bytesToBase64(xored);
  }

  function parseKuwoScale(text) {
    var m = /\[kuwo:(\d+)\]/.exec(String(text || ""));
    if (!m) return { first: 1, second: 1 };
    var v = parseInt(m[1], 8);
    if (!isFinite(v)) return { first: 1, second: 1 };
    var first = Math.floor(v / 10);
    var second = v % 10;
    if (!first || !second) return { first: 1, second: 1 };
    return { first: first, second: second };
  }

  function parseKuwoLrc(text) {
    var scale = parseKuwoScale(text);
    var lines = String(text || "").split(/\r?\n/);
    var originals = [];
    var translations = [];
    var timeRe = /^\[(\d{2}):(\d{2})\.(\d{2,3})\](.*)$/;
    var wordRe = /<(-?\d+),(-?\d+)>([^<]*)/g;
    var cnRe = /[\u4E00-\u9FA5]/;

    for (var i = 0; i < lines.length; i++) {
      var line = lines[i].replace(/\r$/, "");
      var tm = timeRe.exec(line);
      if (!tm) continue;
      var ms = tm[3].length === 2 ? Number(tm[3]) * 10 : Number(tm[3]);
      var start = Number(tm[1]) * 60000 + Number(tm[2]) * 1000 + ms;
      var content = tm[4] || "";
      var plain = content.replace(/<[^>]*>/g, "").trim();
      if (!plain) continue;

      if (content.indexOf("<0,0>") === 0 && cnRe.test(content)) {
        translations.push({ time: start, text: plain });
        continue;
      }

      var words = [];
      wordRe.lastIndex = 0;
      var wm;
      while ((wm = wordRe.exec(content)) !== null) {
        var p1 = Number(wm[1]), p2 = Number(wm[2]), wt = wm[3];
        if (!wt) continue;
        var ws = Math.round(start + Math.abs((p1 + p2) / (scale.first * 2)));
        var we = Math.round(ws + Math.abs((p1 - p2) / (scale.second * 2)));
        if (we <= ws) we = ws + 80;
        words.push([ws, we, wt]);
      }
      originals.push({ start: start, text: plain, words: words });
    }

    originals.sort(function (a, b) { return a.start - b.start; });
    var outOrig = [];
    for (var j = 0; j < originals.length; j++) {
      var cur = originals[j];
      var nextS = j + 1 < originals.length ? originals[j + 1].start : cur.start + 4000;
      var end = cur.words.length ? cur.words[cur.words.length - 1][1] : Math.max(cur.start + 200, nextS - 10);
      outOrig.push([cur.start, end, cur.words.length ? cur.words : cur.text]);
    }

    var outTrans = [];
    for (var k = 0; k < translations.length; k++) {
      var tr = translations[k];
      var target = null;
      for (var m = 0; m < outOrig.length; m++) {
        if (outOrig[m][0] <= tr.time + 30) target = outOrig[m];
        else break;
      }
      if (target) outTrans.push([target[0], target[1], tr.text]);
    }

    return { original: outOrig, translated: outTrans };
  }

  LrcSource.register({
    id: "kuwo",
    name: "酷我音乐",
    version: "2.0.1",
    search: function (req) {
      var kw = (req && req.keyword) ? String(req.keyword).trim() : "";
      var limit = (req && req.limit) ? Number(req.limit) : 15;
      if (!kw) return { items: [] };

      var url = "https://search.kuwo.cn/r.s?all=" + encodeURIComponent(kw)
        + "&ft=music&rformat=json&encoding=utf8&vipver=MUSIC_9.4.0.0_W1&pcjson=1&rn=" + limit + "&pn=0";
      var raw = LrcNet.get(url, { "User-Agent": UA, "Referer": "https://www.kuwo.cn/" });
      var root = parseJsonRelaxed(raw);
      var list = Array.isArray(root.abslist) ? root.abslist : [];
      var items = [];
      for (var i = 0; i < list.length; i++) {
        var it = list[i] || {};
        var rid = String(it.DC_TARGETID || it.MUSICRID || "").replace(/^MUSIC_/i, "");
        if (!rid) continue;
        var artist = String(it.ARTIST || "").split("&").map(function (x) { return x.trim(); }).filter(Boolean).join(" / ");
        items.push({
          id: rid,
          title: String(it.SONGNAME || it.NAME || ""),
          artist: artist,
          album: String(it.ALBUM || ""),
          duration: Number(it.DURATION || 0),
          artworkUrl: buildCover(it.web_albumpic_short),
          extra: { rid: rid }
        });
      }
      return { items: items };
    },

    getLyrics: function (req) {
      var extra = (req && req.extra) || {};
      var rid = String(extra.rid || req.id || "").replace(/[^0-9]/g, "");
      if (!rid) return { format: "lrc", lyric: "", trans: "", roma: "" };

      var url = "https://newlyric.kuwo.cn/newlyric.lrc?" + encodeURIComponent(buildLyricParams(rid));
      var headers = {
        "User-Agent": UA,
        "Referer": "https://www.kuwo.cn/",
        "Accept": "*/*",
        "Content-Type": "application/x-www-form-urlencoded"
      };
      var b64 = "";
      try { b64 = LrcNet.postBase64(url, "", headers); } catch (e) {}
      if (!b64) {
        try { b64 = LrcNet.getBase64(url, headers); } catch (e1) {}
      }
      if (b64) {
        var decoded = LrcCrypto.decryptKuwoBase64(b64);
        if (decoded) {
          var parsed = parseKuwoLrc(decoded);
          if (parsed.original.length > 0) {
            return { format: "structured", lyric: JSON.stringify(parsed), trans: "", roma: "" };
          }
        }
      }

      // 移动端逐行接口兜底
      try {
        var mUrl = "https://m.kuwo.cn/newh5/singles/songinfoandlrc?musicId=" + encodeURIComponent(rid);
        var mRaw = LrcNet.get(mUrl, { "User-Agent": UA, "Accept": "application/json" });
        var mObj = parseJsonRelaxed(mRaw);
        var list = (mObj && mObj.data && Array.isArray(mObj.data.lrclist)) ? mObj.data.lrclist : [];
        var orig = [];
        for (var i = 0; i < list.length; i++) {
          var s = Math.round(Number(list[i].time || 0) * 1000);
          var t = String(list[i].lineLyric || "").trim();
          if (!t) continue;
          var e = (i + 1 < list.length) ? Math.round(Number(list[i + 1].time || 0) * 1000) : s + 3000;
          orig.push([s, Math.max(s + 200, e), t]);
        }
        if (orig.length > 0) {
          return { format: "structured", lyric: JSON.stringify({ original: orig }), trans: "", roma: "" };
        }
      } catch (e2) {}

      return { format: "lrc", lyric: "", trans: "", roma: "" };
    }
  });
})();

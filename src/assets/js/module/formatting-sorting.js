import castMaster from "../../../_data/castMaster.json";

const leftDay = (limit) =>
  Math.ceil((new Date(limit) - new Date()) / 864e5);

const getVideoId = (url) =>
  (url.match(/youtu\.be\/([^?&\s]+)/) ?? url.match(/[?&]v=([^&\s]+)/))?.[1] ?? "";

// 終了日文字列 → { endOfDay, leftD, expired }
const calcEndInfo = (rawStr) => {
  if (!rawStr || rawStr.includes("未記載"))
    return { endOfDay: "", leftD: "", expired: false };

  const endOfDay = rawStr.replace("まで", "").trim();

  // 曜日除去してから日付と時刻に分離
  const cleaned = endOfDay.replace(/\(.\)/g, "").trim();
  const [datePart, timePart] = cleaned.split(" ");

  // 年を補完
  const withYear = /^\d{4}/.test(datePart)
    ? datePart
    : `${new Date().getFullYear()}/${datePart}`;

  // "2026/6/12" → "2026-06-12"（ゼロ埋め）
  const [y, m, d] = withYear.split("/");
  const dateStr = `${y}-${m.padStart(2,"0")}-${d.padStart(2,"0")}`;

  // 時刻あり → ローカル時間のdatetime / なし → ローカル深夜0時
  const isoStr = timePart
    ? (() => {
        const [h, min] = timePart.split(":");
        return `${dateStr}T${h.padStart(2,"0")}:${min.padStart(2,"0")}:00`;
      })()
    : `${dateStr}T00:00:00`;

  const days = leftDay(isoStr);
  return { endOfDay, leftD: days > 0 ? days : "", expired: days < 1 };
};

// "2028/3/31" → "2028-03-31" に変換（ゼロ埋め）
const toISO = (str) =>
  str.replace(
    /^(\d{4})\/(\d{1,2})\/(\d{1,2})/,
    (_, y, m, d) => `${y}-${m.padStart(2, "0")}-${d.padStart(2, "0")}`
  );

// ジャンルごとの設定を一か所に集約（これが「答え」を先に置く部分）
const GENRE = {
	ドラマ: { catId: "drama", unit: "話" },
	ドラマSP: { catId: "drama", unit: "話" },
	アニメ: { catId: "anime", unit: "話" },
	バラエティ: { catId: "variety", unit: "回" },
	ドキュメンタリー: { catId: "documentaly", unit: "回" },
	その他: { catId: "other", unit: "回" }
};

// named capture groups でregexを自己文書化
const HEAD_RE = /(?<genre>ドラマSP|ドラマ|バラエティ|アニメ|ドキュメンタリー|その他)\s+(?<title>.+?)\s*\((?<yearSeason>.+?)\)\s*(?<ep>\d+|.*?)?(話|回)?の配信/;

// durationは別途取得
const DURATION_RE = /(\d+)分(?!間)/;

// ── TVer パーサー ─────────────────────────────────────
const parseTver = (p) => {
  const [head, endDay, ...rest] = p.textContent
    .split("\n").map(s => s.trim()).filter(Boolean);

  let artist, linkLines;
  if (rest.at(-1).includes("https://")) {
    const link = rest.pop();
    artist = rest.pop();
    linkLines = [link];
  } else {
    artist = rest.pop();
    linkLines = rest.filter(s => s.includes("https://"));
  }

  let subLine = rest.find(s => !s.includes("https://")) ?? "";
  const { groups: { genre, title, yearSeason, ep } } = head.match(HEAD_RE);
  const durationMatch = head.match(DURATION_RE);
  const duration = durationMatch ? `${durationMatch[1]}分` : "";
  const rule = GENRE[genre];
  const [year, rawSeason = ""] = yearSeason.split("・");
  const { endOfDay, leftD, expired } = calcEndInfo(endDay);

//console.log(duration)

  const episode = ep
    ? (genre === "ドラマSP" && !/^\d+～?\d+?$/.test(ep) ? ep : `${ep}${rule.unit}`)
    : "";

  const links = linkLines.map(s => {
    const m = s.match(/^(.+?)[：:]\s*(https?:\/\/\S+)$/) ?? s.match(/^()(https?:\/\/\S+)$/);
    return m ? { label: m[1].trim(), url: m[2] } : { label: "", url: s };
  });

  const episodeId = links[0]?.url.split("episodes/")[1] ?? "";

  return {
    type: "tver",
    genre, title, year,
    season: rawSeason.replace(/(\d+)期/, "シーズン$1"),
    episode, sub: subLine.replace(/^※\s*/, ""),
    duration: duration ?? "",
    endOfDay, leftDay: leftD, expired,
    cast: artist.split(/\s+(他|らが出演しています)/)[0],
    links,
    thumbLinkUrl: links[0]?.url ?? "",
    thumbSrc: `https://image-cdn.tver.jp/w=400/images/content/thumbnail/episode/small/${episodeId}.jpg`,
    catId: rule.catId,
  };
};

// ── YouTube パーサー ──────────────────────────────────
const parseYT = (p) => {
  const lines = p.textContent.split("\n").map(s => s.trim()).filter(Boolean);
  const [head, ...rest] = lines;

  // ヘッダー: タイトル｜配信日｜配信者｜時間
  const [title = "", date = "", channel = "", duration = ""] =
    head.split(/[|｜]/).map(s => s.trim());

  // 末尾のURL
  //const url = rest.pop() ?? "";
  const mainUrlIdx = rest.findLastIndex(l => /^https?:\/\//.test(l.trim()));
  const mainUrl = mainUrlIdx >= 0 ? rest.splice(mainUrlIdx, 1)[0].trim() : "";
  //const videoId = getVideoId(mainUrl);
  //const links = [{ label: "", url: mainUrl }];
const links = [];
  const subParts = [];
  const castNames = [];

  let endDayRaw = "";

  for (const line of rest) {
    if (!line) continue;
    if (line.startsWith("※")) {
      const info = line.replace(/^※\s*/, "");
      // 期限パターンを探す（「まで」があるもの）
      const m = info.match(/^((\d{4}\/)?\d{1,2}\/\d{1,2}(?:\(.\))?(?:\s*\d{1,2}:\d{2})?)\s*まで/);
      if (m && !endDayRaw) endDayRaw = m[0];
      subParts.push(info);
    } else if (/^.+?[：:]\s*https?:\/\//.test(line)) {
      const m = line.match(/^(.+?)[：:]\s*(https?:\/\/\S+)$/);
      if (m) links.push({ label: m[1].trim(), url: m[2] });
    } else if (line.includes("https://")) {
      //} else if (line.match(/https?:\/\//)[1],includes("https://")) {
      const m = line.match(/^(.+?)[：:]\s*(https?:\/\/\S+)$/);
        if (m) {
          links.push({ label: m[1].trim(), url: m[2] });
        } else {
          links.push({ label: "", url: line });
        }

      //} else if (line.includes("：") || line.includes("|") || line.includes("｜")) {
    } else if (line.includes("：") || line.includes("｜")) {
      // キャスト：キャラクター 形式（複数行）
      //castNames.push(line.split("：")[0].replace(/[\s　]+/g, ""));
      castNames.push(line);
    } else if (line.includes("、") || line.includes("らが出演")) {
      let withoutLastSpace = line.replace(/\s+?(他|らが出演)/,"|").split("|")[0];
      // 読点区切りキャスト
      //console.log("split: ", `<span title="${nm.yomi}">${nm.name}</span>`)
      castNames.push(withoutLastSpace);

    } else {
      // その他の情報行
      subParts.push(line);
    }
  }


  const { endOfDay, leftD, expired } = calcEndInfo(endDayRaw || "未記載");

  // サムネイルのリンク先：mainUrl優先、なければ最初のラベル付きリンク
  const thumbLinkUrl = mainUrl || links[0]?.url || "";
  const videoId = getVideoId(thumbLinkUrl);

  return {
    type: "youtube",
    genre: "YouTube",
    title, year: date, season: channel, episode: duration,
    sub: subParts.join(" "),
    endOfDay: endDayRaw ? endOfDay : "",
    leftDay: leftD, expired,
    cast: castNames,
    links,
    thumbSrc: `https://i.ytimg.com/vi_webp/${videoId}/hqdefault.webp`,
      fallbackSrc: `https://img.youtube.com/vi/${videoId}/hqdefault.jpg`,
      thumbLinkUrl,
      catId: "youtube",
  };
};


// ── レンダリング ──────────────────────────────────────
const renderLinks = (links, mainUrl = "") => {
  if (links.length > 0) {
    return links.map(({ label, url }) =>
      label ?
        `<a class="part-link" href="${url}" target="_blank" title="${label}へのリンク">${label || url}</a>`
        :`<a class="part-link" href="${url}" target="_blank" title="動画ページへのリンク">${label || url}</a>`

    ).join("");
  }
  // ラベル付きリンクがない場合はmainUrlを表示
  return mainUrl
    ? `<a href="${mainUrl}" target="_blank" title="動画ページへのリンク">${mainUrl}</a>`
    : "";
};

// 括弧の外側の「、」だけで分割する
const splitCastSafe = (str) => {
  const result = [];
  let depth = 0;
  let buf = "";
  for (const ch of str) {
    if (ch === "(" || ch === "（") depth++;
    if (ch === ")" || ch === "）") depth--;
    if (ch === "、" && depth === 0) {
      result.push(buf);
      buf = "";
    } else {
      buf += ch;
    }
  }
  if (buf) result.push(buf);
  return result.map(s => s.trim()).filter(Boolean);
};


let castIdCounter = 0;

const buildCast = (cast) => {
 const isArray = Array.isArray(cast);
 const hasRoles = isArray && cast.some(c => c.includes("："));

 // 「、」区切り → 従来通り
 if (!hasRoles) {
   let inner = isArray ? cast.join("、") : cast;
   let listCast = inner.split("、").map(lc => {
     let yomi = castMaster[lc]?.yomi || "";
      return yomi ? `<span title="${yomi}">${lc}</span>` : lc;
   });
   //console.log(listCast)
   inner = listCast.join("、");
   inner = inner.replace(/\((.*?)\)/g, `<span class="artistGroup">($1)</span>`);
   return `<div class="cast">${inner}</div>`;
 }

 // キャスト：キャラクター → popover
 const id = `cast-pop-${castIdCounter++}`;
 const rows = cast.map(line => {
   const [actor, role = ""] = line.split("：");
   return `<div class="cast-entry">
     <span class="cast-actor">${actor.trim()}</span>
     <span class="cast-role">${role.trim()}</span>
   </div>`;
 }).join("");

 return `
   <button class="cast-toggle" popovertarget="${id}">
     出演者 ${cast.length}名をPickup
   </button>
   <div id="${id}" popover class="cast-popover">
     <div class="cast-popover-grid">${rows}</div>
   </div>`;
};

// formattedDeuration
const formatDuration = (input) => {
  // "45:00" / "1:30:00" / 数値(分) のどれでも総秒数にそろえる
  const totalSeconds =
    typeof input === "string" && input.includes(":")
      ? input.split(":").reduce((acc, part) => acc * 60 + Number(part), 0)
      : parseFloat(input) * 60;

  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  const parts = [];
  if (hours) parts.push(`${hours}時間`);
  if (minutes) parts.push(`${minutes}分`);
  if (seconds) parts.push(`${seconds}秒`);
  return parts.join("") || "0分";
};

// head部分はTVerとYoutubeで構造が違う
const buildHead = (d) => {
  let movieTime = d.type === "youtube" ? d.episode?.split("分")[0] || d.episode : d.duration?.split("分")[0] || d.duration;
  const movieDuration = formatDuration(movieTime);
  return d.type === "youtube"
  ? `<span class="title">${d.title}</span>
     <span class="channel">${d.season}</span>
     <span class="date">${d.year}</span>
     <span class="duration"><span title="${movieDuration}">${d.episode}</span></span>`
  : `<span class="title">${d.title}</span>
     <span class="broadcastYear">${d.year}<span class="season">${d.season}</span></span>
     <span class="episode">${d.episode}</span>
     ${d.duration ? `<span class="duration" title="複数動画の場合は、最初の動画の時間"><span title="${movieDuration}">${d.duration}</span></span>` : ""}`
};

const allVideoData = [];

// 表示用の装飾関数を新設（buildCastと対になる関数）
const decorateSub = (sub) => sub
  .replace(/(★)/g, `<span class="starBold">$1</span>`)
  .replace(/(▽|▼|◆)/g, `<span class="splitTriangle">$1</span>`)
  .replace(/(【(.*?)】|『(.*?)』|\[(.*?)\])/g, `<span class="feat">$1</span>`)
  .replace(/(「(.*?)」)/g, `<strong>$1</strong>`);

const render = (d, p) => {

  if (d.genre === "アニメ") {
    d.genre = `${d.genre}<span class="genre-hero">(ヒーロー)</span>`;
  } else if (d.genre === "ドキュメンタリー") {
    d.genre = `${d.genre}<span class="genre-documentaly">(報道)</span>`;
  }

  p.innerHTML = `
    <div class="category ${d.catId}">${d.genre}</div>
    <div class="head">${buildHead(d)}</div>
    ${d.endOfDay
      ? `<div class="endOfDay">${d.endOfDay}<span class="leftDay">${d.leftDay}</span></div>`
      : ""}
    <div class="sub">${decorateSub(d.sub)}</div>
    <div class="cast">${buildCast(d.cast)}</div>
    <div class="thumbnail"></div>
    <div class="link">${renderLinks(d.links, d.thumbLinkUrl ?? "")}</div>`;

  if (d.expired) p.classList.add("period");
  document.querySelector(`#${d.catId}`).appendChild(p);

  allVideoData.push({
    title:        d.title,
    episode:      d.episode,
    genre:        d.genre,
    catId:        d.catId,
    links:        d.links,
    thumbLinkUrl: d.thumbLinkUrl ?? "",  // ← これが抜けていると空になる
    year:         d.year,
    cast:         Array.isArray(d.cast) ? d.cast : splitCastSafe(d.cast),
    endOfDay:     d.endOfDay,
    leftDay:      d.leftDay,
    expired:      d.expired,
  });
  //console.log("ls", d.links)
};
export const getVideoData = () => allVideoData;

// ── サムネイル キャッシュ（成功したものだけ記憶）─────────
const THUMB_CACHE_KEY = "thumbCache_v1";

const loadThumbCache = () => {
  try { return JSON.parse(sessionStorage.getItem(THUMB_CACHE_KEY) || "{}"); }
  catch { return {}; }
};
const saveThumbCache = (cache) => {
  try { sessionStorage.setItem(THUMB_CACHE_KEY, JSON.stringify(cache)); }
  catch { /* 容量超過等は無視 */ }
};
let thumbCache = loadThumbCache();

// ── サムネイル非同期ロード（改善版）───────────────────
const loadThumbnail = (cardEl, thumbSrc, linkUrl, fallbackSrc = null, timeoutMs = 8000) => {
  const thumbEl = cardEl.querySelector(".thumbnail");
  if (!thumbEl) return;

  // この呼び出し固有のトークン。DOM入れ替え・二重リロード対策
  const token = Symbol();
  thumbEl._loadToken = token;
  const isStale = () => !document.contains(thumbEl) || thumbEl._loadToken !== token;

  const renderSuccess = (img, src) => {
    if (isStale()) return;
    const a = Object.assign(document.createElement("a"),
      { href: linkUrl, target: "_blank", title: `動画ページへのリンク` });
    a.appendChild(img);
    thumbEl.innerHTML = "";
    thumbEl.appendChild(a);
    thumbCache[src] = true; // 成功のみ記憶（失敗は記憶しない）
    saveThumbCache(thumbCache);
  };

  const renderDummy = () => {
    if (isStale()) return;
    thumbEl.innerHTML = "";
    thumbEl.appendChild(Object.assign(document.createElement("div"), { className: "no-thumb" }));
  };

  const renderFail = (msg) => {
    if (isStale()) return;
    thumbEl.textContent = msg;
  };

  const tryLoad = (src, onFail) => {
    const img = new Image();
    img.alt = "サムネイル";
    let settled = false;

    const settle = (fn) => {
      if (settled || isStale()) return;
      settled = true;
      clearTimeout(timer);
      fn();
    };

    // 過去に成功済みのURLは少し長めに待つ（一時的な遅延を許容）
    const patient = thumbCache[src] ? Math.max(timeoutMs, 12000) : timeoutMs;
    const timer = setTimeout(() => settle(() => { img.src = ""; onFail(); }), patient);

    img.onload = () => settle(() => {
      if (img.naturalWidth === 120 && img.naturalHeight === 90) {
        renderDummy(); // ダミー画像はフォールバックせずそのまま確定
      } else {
        renderSuccess(img, src);
      }
    });

    img.onerror = () => settle(onFail);
    img.src = src;
  };

  tryLoad(thumbSrc, () =>
    fallbackSrc
      ? tryLoad(fallbackSrc, () => renderFail("（画像取得失敗）"))
      : renderFail("（画像取得失敗）")
  );
};


export function formattingSorting() {
  const cards = [];

  const process = (p, parseFn) => {
    try {
      const d = parseFn(p);
      render(d, p);
      cards.push({
        p,
        thumbSrc: d.thumbSrc,
        fallbackSrc: d.fallbackSrc ?? null,
        linkUrl: d.thumbLinkUrl ?? d.links[0]?.url ?? "",
      });
    } catch (e) {
      console.error("パースエラー:", e.message, p.textContent.slice(0, 60));
    }
  };

  const splitCastSafe = (str) => {
    const result = [];
    let depth = 0;
    let buf = "";
    for (const ch of str) {
      if (ch === "(" || ch === "（") depth++;
      if (ch === ")" || ch === "）") depth--;
      if (ch === "、" && depth === 0) {
        result.push(buf);
        buf = "";
      } else {
        buf += ch;
      }
    }
    if (buf) result.push(buf);
    return result.map(s => s.trim()).filter(Boolean);
  };


// その作品の中での「役どころ」の重み
const personWeight = (name, i, len) => {
  const m = castMaster[name] ?? {};
  const pos = [12, 10, 8, 6, 5, 4, 3][i] ?? 2;
  const floor = m.rank === "star" ? 8 : m.rank === "veteran" ? 7 : 0;

  let w = Math.max(pos, floor);              // ランクは下限として効く
  if (i === len - 1 && len > 3) w += 2;      // 締めのクレジット
  w += Math.min(m._lead ?? 0, 3) * 0.5;      // 主演歴は少しだけ
  if (m._avgPos != null && m._avgPos <= 2) w += 1;

  return i === 0 ? w : Math.min(w, 11);      // 主演は超えない
};

// 2作品間の関連スコア
const calcRelationScore = (castA, castB, titleA = "", titleB = "") => {
  const posB = new Map(castB.map((name, j) => [name, j]));
  let score = titleA && titleA === titleB ? 12 : 0;   // シリーズもの

  castA.forEach((name, i) => {
    const j = posB.get(name);
    if (j === undefined) return;

    const m = castMaster[name] ?? {};
    // ランクのある人は割り引かない。無ランクの常連だけ少し割り引く
    const rarity = m.rank ? 1 : 1 / Math.sqrt(1 + (m._count ?? 0) / 10);
    score += Math.sqrt(
      personWeight(name, i, castA.length) *
      personWeight(name, j, castB.length)
    ) * rarity;
  });

  return score;
};

  // クラスタリング本体をスコアベースに変更
  const clusterCastWithinList = (list, targetCatId, threshold = 11) => {
    const targetIdxs = [];
    list.forEach((item, i) => { if (item.d.catId === targetCatId) targetIdxs.push(i); });
    if (targetIdxs.length < 2) return list;

    const targets = targetIdxs.map(i => list[i]);
    const castArrays = targets.map(t =>
      splitCastSafe(Array.isArray(t.d.cast) ? t.d.cast.join("、") : t.d.cast)
    );

    const n = targets.length;

    // スコア行列を作成
    const scoreMatrix = Array.from({ length: n }, () => new Array(n).fill(0));
    for (let i = 0; i < n; i++) {
      for (let j = i + 1; j < n; j++) {
        //const s = calcRelationScore(castArrays[i], castArrays[j]);
        const s = calcRelationScore(
          castArrays[i], castArrays[j],
          targets[i].d.title, targets[j].d.title
        );
        scoreMatrix[i][j] = s;
        scoreMatrix[j][i] = s;
      }
    }

    // 貪欲法：元の順番を起点に、スコアの高いものを隣接させながら並べ替え
    //const used = new Array(n).fill(false);
    //const order = [];

    /*
    const columns = [];

    for (let i = 0; i < n; i++) {           // 上(新しい方)から順に引く
      let bestCol = -1, bestScore = threshold;

      columns.forEach((col, c) => {
        const s = scoreMatrix[col.head][i];  // 列の先頭との関連度
        if (s > bestScore) { bestScore = s; bestCol = c; }
      });

      if (bestCol === -1) {
        columns.push({ head: i, members: [] });            // 新しい列
      } else {
        columns[bestCol].members.push({ idx: i, score: bestScore });
      }
    }

    // 各列の中をスコアの高い順に(同点は引いた順のまま)、列は左から順に並べる
    const order = columns.flatMap(col => [
      col.head,
      ...col.members.sort((a, b) => b.score - a.score).map(m => m.idx),
    ]);

    */

   // const columns = [];

    // しきい値を超えたペアをすべてつないでグループ化（Union-Find）
    const parent = targets.map((_, i) => i);
    const find = (i) => (parent[i] === i ? i : (parent[i] = find(parent[i])));
    const union = (a, b) => {
      const ra = find(a), rb = find(b);
      if (ra !== rb) parent[rb] = ra;
    };

    for (let i = 0; i < n; i++) {
      for (let j = i + 1; j < n; j++) {
        if (scoreMatrix[i][j] > threshold) union(i, j);
      }
    }

    const groups = new Map();
    for (let i = 0; i < n; i++) {
      const root = find(i);
      if (!groups.has(root)) groups.set(root, []);
      groups.get(root).push(i);
    }

    const orderByLeaderSubgroups = (members, castArrays, scoreMatrix, titles = []) => {
      const leadOf = (i) => castArrays[i][0];
      const appearance = new Map();
      const leadCount = new Map();
      for (const i of members) {
        for (const name of new Set(castArrays[i])) appearance.set(name, (appearance.get(name) ?? 0) + 1);
        leadCount.set(leadOf(i), (leadCount.get(leadOf(i)) ?? 0) + 1);
      }
      const isCandidate = (name) => (leadCount.get(name) ?? 0) > 0 && (appearance.get(name) ?? 0) >= 2;

      // 同タイトル（シリーズ）は分けずに1単位として扱う
      const units = [];
      const byTitle = new Map();
      for (const i of members) {
        const title = titles[i];
        if (title && members.filter(j => titles[j] === title).length > 1) {
          if (!byTitle.has(title)) { const u = []; byTitle.set(title, u); units.push(u); }
          byTitle.get(title).push(i);
        } else units.push([i]);
      }

      const subgroups = new Map(); // leader -> unit[]
      const assign = (leader, unit) => {
        if (!subgroups.has(leader)) subgroups.set(leader, []);
        subgroups.get(leader).push(unit);
      };

      for (const unit of units) {
        const ownCandidate = unit.map(leadOf).find(isCandidate);
        if (ownCandidate) { assign(ownCandidate, unit); continue; }
        // 自分の先頭が候補でない場合、2番手以降にいる候補リーダーへ付ける
        let best = null;
        for (const i of unit) {
          castArrays[i].slice(1).forEach((name, pos) => {
            if (!isCandidate(name)) return;
            const score = Math.max(...members.filter(j => leadOf(j) === name).map(j => scoreMatrix[i][j]));
            if (!best || score > best.score || (score === best.score && pos < best.pos)) best = { name, score, pos };
          });
        }
        assign(best?.name ?? leadOf(unit[0]), unit);
      }

      const groups = [...subgroups.entries()].map(([leader, us]) => {
        const own = us.filter(u => u.some(i => leadOf(i) === leader));
        const attached = us.filter(u => !own.includes(u));
        const ownCards = own.flat();
        attached.sort((a, b) => {
          const s = (u) => Math.max(...u.flatMap(i => ownCards.map(j => scoreMatrix[i][j])));
          return s(b) - s(a);
        });
        const cards = [...own, ...attached].flat();
        return { leader, cards, firstPos: Math.min(...cards.map(i => members.indexOf(i))) };
      });

      const placed = [];
      const rest = [...groups];
      placed.push(rest.splice(rest.reduce((bi, g, i) => g.firstPos < rest[bi].firstPos ? i : bi, 0), 1)[0]);
      while (rest.length) {
        let bestI = 0, bestBridge = -Infinity;
        rest.forEach((g, gi) => {
          const bridge = Math.max(...placed.flatMap(p => p.cards.flatMap(a => g.cards.map(b => scoreMatrix[a][b]))));
          if (bridge > bestBridge || (bridge === bestBridge && g.firstPos < rest[bestI].firstPos)) { bestBridge = bridge; bestI = gi; }
        });
        placed.push(rest.splice(bestI, 1)[0]);
      }
      return placed.flatMap(g => g.cards);
    };

    // グループ内：置いたものの中で一番近い相手の隣に挿入していく
    const orderGroup = (members) =>
      orderByLeaderSubgroups(members, castArrays, scoreMatrix, targets.map(t => t.d.title));

    /*
    const orderGroup = (members) => {
      if (members.length < 2) return members;
      const placed = [members[0]];
      const rest = new Set(members.slice(1));

      while (rest.size) {
        let next = -1, anchor = -1, best = -Infinity;
        for (const idx of rest) {
          for (const p of placed) {
            if (scoreMatrix[p][idx] > best) {
              best = scoreMatrix[p][idx];
              next = idx;
              anchor = p;
            }
          }
        }
        rest.delete(next);

        const at = placed.indexOf(anchor);
        const left  = at > 0 ? scoreMatrix[placed[at - 1]][anchor] : -Infinity;
        const right = at < placed.length - 1 ? scoreMatrix[anchor][placed[at + 1]] : -Infinity;
        // 既にある強い隣接は割らず、弱い側に入れる
        placed.splice(left <= right ? at : at + 1, 0, next);
      }
      return placed;
    };

    */

    // グループの位置は、その中で一番先に引いたカードの位置で決める
    const order = [...groups.values()]
      .sort((a, b) => a[0] - b[0])
      .flatMap(orderGroup);

    const reorderedTargets = order.map(i => targets[i]);
    const result = [...list];
    targetIdxs.forEach((slot, k) => { result[slot] = reorderedTargets[k]; });
    return result;
  };


  const sortByExpired = (selector, parseFn) => {
    const els = [...document.querySelectorAll(selector)];
    const parsed = els.flatMap(p => {
      try { return [{ p, d: parseFn(p) }]; }
      catch (e) {
        console.error("パースエラー:", e.message, p.textContent.slice(0, 60));
        return [];
      }
    });

    const active  = parsed.filter(x => !x.d.expired);
    const expired = parsed.filter(x =>  x.d.expired);

    // ドラマカテゴリのみ、それぞれの区分内でクラスタリング
    const clusteredActive  = clusterCastWithinList(active,  "drama");
    const clusteredExpired = clusterCastWithinList(expired, "drama");

    [...clusteredActive, ...clusteredExpired].forEach(({ p, d }) => {
      render(d, p);
      cards.push({
        p,
        thumbSrc: d.thumbSrc,
        fallbackSrc: d.fallbackSrc ?? null,
        linkUrl: d.thumbLinkUrl ?? d.links[0]?.url ?? "",
      });
    });
  };
/*
  // 要素を配列に取得してからexpired順にソート
  const sortByExpired = (selector, parseFn) => {
    const els = [...document.querySelectorAll(selector)];
    const parsed = els.flatMap(p => {
      try {
        return [{ p, d: parseFn(p) }];
      } catch (e) {
        console.error("パースエラー:", e.message, p.textContent.slice(0, 60));
        return [];
      }
    });

    // 配信中を先頭、終了済みを末尾
    parsed.sort((a, b) => (a.d.expired ? 1 : 0) - (b.d.expired ? 1 : 0));

    parsed.forEach(({ p, d }) => {
      render(d, p);
      cards.push({
        p,
        thumbSrc: d.thumbSrc,
        fallbackSrc: d.fallbackSrc ?? null,
        linkUrl: d.thumbLinkUrl ?? d.links[0]?.url ?? "",
      });
    });
  };
*/
  sortByExpired(".tver", parseTver);
  sortByExpired(".yt", parseYT);

  cards.forEach(({ p, thumbSrc, fallbackSrc, linkUrl }) =>
    loadThumbnail(p, thumbSrc, linkUrl, fallbackSrc)
  );
}

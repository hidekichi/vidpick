const STATUS = {
  expired:  { order: 2, label: "配信終了" },
  deadline: { order: 0, label: (d) => `あと${d.leftDay}日` },
  unknown:  { order: 1, label: "期限未記載" },
};

const getStatus = (d) =>
  d.expired ? "expired" : d.endOfDay ? "deadline" : "unknown";

const buildItem = (d) => {
  //console.log(d.title, "links:", d.links, "thumbLinkUrl:", d.thumbLinkUrl);
  const status = getStatus(d);
  const label  = typeof STATUS[status].label === "function"
    ? STATUS[status].label(d)
    : STATUS[status].label;

  // リストアイテムの日付とラベルを設定
  // youtubeには「配信」が入るのでそれを目印に
  const itemYear = d.year.includes("配信") ? d.year.replace("配信", "") : d.year;
  const itemYearLabel = d.year.includes("配信") ? d.year : `${d.year}年放送`;

  // 関数 - 14字以上のタイトルを12文字に丸めて「…」を付与
  // マウスホバー文字数対策
  const truncateTextSafe = (text) => {
    const chars = [...text];
    return chars.length >= 14 ? chars.slice(0, 12).join('') + '…' : text;
  };

  // タイトルを指定文字数で丸める
  const truncateTitle = truncateTextSafe(d.title);

  const castStr = d.cast.map(c => c.split("：")[0].trim()).join("、");
  const url = d.thumbLinkUrl ?? d.links[0]?.url ?? "";
  // list-item 表示部分
  return `<div class="list-item status-${status}" data-cast="${castStr}">
    <span class="list-badge status-${status}" title="${label}">${label}</span>
    <span class="list-item-year" title="${itemYearLabel}">${itemYear}</span>
    <a href="${url}" target="_blank" title="${truncateTitle} 動画ページへのリンク">
      ${d.title}${d.episode ? `　${d.episode}` : ""}
    </a>
  </div>`;
};

export const buildList = (data) => {
  // ステータス順 → 期限あり内は残日数昇順
  const sorted = [...data].sort((a, b) => {
    const sa = getStatus(a), sb = getStatus(b);
    if (sa !== sb) return STATUS[sa].order - STATUS[sb].order;
    if (sa === "deadline") return (a.leftDay || 99) - (b.leftDay || 99);
    return 0;
  });

  // catId別に振り分けてレンダリング
  sorted.forEach(d => {
    document.querySelector(`.list.${d.catId}`)
      ?.insertAdjacentHTML("beforeend", buildItem(d));
  });
};

// キャスト検索
export const initCastSearch = () => {
  document.querySelector("#cast-search")
    ?.addEventListener("input", ({ target }) => {
      const q = target.value.trim();
      document.querySelectorAll(".list-item").forEach(el => {
        el.hidden = q !== "" && !el.dataset.cast.includes(q);
      });
    });
};

// list-builder.js
export const initIndexCastSearch = () => {
  const input     = document.querySelector("#index-cast-search");
  const resultsEl = document.querySelector("#search-results");
  if (!input || !resultsEl) return;

  let dataPromise = null;
  const getData = () =>
    dataPromise ??= fetch("/posts-index.json").then(r => r.json());

  const escapeHtml = (str) =>
    str.replace(/[&<>"']/g, c => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    })[c]);


  input.addEventListener("input", async ({ target }) => {
    const q = target.value.trim();

    if (!q) {
      resultsEl.hidden = true;
      resultsEl.innerHTML = "";
      return;
    }

    const data = await getData();
    const matches = data.filter(post => post.cast.some(c => c.includes(q)));

    resultsEl.hidden = false;
    resultsEl.innerHTML = matches.length
      ? matches.map(post => `
        <div class="result-title">${escapeHtml(q)}</div>
        <article class="post-card">
          <div class="post-card-meta">
            <time>${post.date.slice(0, 10)}</time>
          </div>
          <h2 class="post-card-title">
            <a href="${post.url}">${post.title}</a>
            <svg role="img" width="13.35px" height="13.35px" class="line-left-to-up"><use href="#line-left-to-up"></use></svg>
          </h2>
        </article>`).join("")
      : `<p class="no-results">該当する番組が見つかりません</p>`;
  });
};

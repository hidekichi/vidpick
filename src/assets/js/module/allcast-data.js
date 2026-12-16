//import castMaster from "../../../_data/castMaster.json";
import castMaster from "../../../../src/_data/castMaster.json";

const getStarRankTop20 = () => {
  return Object.entries(castMaster)
    .filter(([, info]) => info?.rank === "star")
    .map(([name, info]) => ({
      name,
      yomi: info.yomi ?? "",
      count: info._count ?? 0,
      avgPos: info._avgPos ?? 0,
      lead: info._lead ?? 0,
    }))
    .sort((a, b) => {
      if (b.count !== a.count) return b.count - a.count;
      if (b.lead !== a.lead) return b.lead - a.lead;
      return a.avgPos - b.avgPos;
    })
    .slice(0, 20);
};

const collectDramaByCast = (starNames) => {
  const dramaByCast = new Map(starNames.map((name) => [name, []]));
  const dramaSection = document.getElementById("drama");
  if (!dramaSection) return dramaByCast;

  const castElements = dramaSection.querySelectorAll(".cast .cast");

  castElements.forEach((castEl) => {
    const castsInCard = (castEl.textContent ?? "")
      .split("、")
      .map((s) => s.trim())
      .filter(Boolean);

    if (castsInCard.length === 0) return;

    const card = castEl.closest(".tver");
    if (!card) return;

    const titleEl = card.querySelector(".head .title");
    const linkEl = card.querySelector(".link .part-link");
    const title = titleEl?.textContent?.trim() ?? "";
    const href = linkEl?.getAttribute("href") ?? linkEl?.href ?? "";

    if (!title || !href) return;

    for (const starName of starNames) {
      const matched = castsInCard.some((c) => c.includes(starName));
      if (matched) {
        dramaByCast.get(starName).push({ title, href });
      }
    }
  });

  return dramaByCast;
};

function createRuby(name, yomi) {
  if (!yomi) {
    return name;
  }

  if (name.includes("(")) {
    const [kanjiName, group] = name.split("(");
    return `<ruby>${kanjiName}<rt>${yomi}</rt></ruby>(${group}`;
  }

  return `<ruby>${name}<rt>${yomi}</rt></ruby>`;
}

export function starrank() {
  const container = document.querySelector(".startop20-month");
  if (!container) return;

  const top20 = getStarRankTop20();
  const starNames = top20.map((d) => d.name);
  const dramaByCast = collectDramaByCast(starNames);

  const fragment = document.createDocumentFragment();

  let rank = 1;
  let lastCount = null;

  for (const [index, { name, yomi, count }] of top20.entries()) {
    const position = index + 1;
    const nameEl = document.createElement("div");
    nameEl.className = "name";
    const nameYomi = createRuby(name, yomi);

    if (lastCount !== null && count !== lastCount) {
      //rank = position;

      rank = position > 1 ? position : rank;
    }
    lastCount = count;

    const outRank = `<span class="rank">${rank.toString().padStart(2, "0")}</span>`;
    //nameEl.textContent = name;
    //nameEl.innerHTML = `${ nameYomi }(${count})`;
    nameEl.innerHTML = `${outRank}${nameYomi}`;
    //console.log("yomi: ", yomi)

    const titlesEl = document.createElement("div");
    titlesEl.className = "titles";

    const truncateTextSafe = (text) => {
      const chars = [...text];
      return chars.length >= 14 ? chars.slice(0, 12).join('') + '…' : text;
    };


    const dramas = dramaByCast.get(name) ?? [];
    for (const { title, href } of dramas) {
      const targetLinkTitle = truncateTextSafe(`${title}`);
      const link = document.createElement("a");
      link.className = "perma-link block";
      link.href = href;
      link.target = "_blank";
      link.title = `${targetLinkTitle} 動画ページへのリンク`;
      link.rel = "noopener noreferrer";
      link.textContent = title;
      titlesEl.append(link);
    }

    nameEl.append(titlesEl);
    fragment.append(nameEl);
  }

  container.replaceChildren(fragment);
}

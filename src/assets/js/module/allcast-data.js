//import castMaster from "../../../_data/castMaster.json";
import castMaster from "../../../_data/castMaster.json";
import { appendRuby } from "./utils.js";  // rubyを作る関数

const compareRanking = (a, b) => {
  if (b.count !== a.count) return b.count - a.count;
  if (b.lead !== a.lead) return b.lead - a.lead;
  return a.avgPos - b.avgPos;
};

const getRankTop20 = (rankType) => {
  return Object.entries(castMaster)
    .filter( ([, info]) => info?.rank === rankType)
    .map(([name, info]) => ({
      name,
      yomi: info.yomi ?? "",
      count: info._count ?? 0,
      avgPos: info._avgPos ?? 0,
      lead: info._lead ?? 0,
    }))
    .sort(compareRanking)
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
    const episode = card.querySelector(".episode");
    const ep = episode?.textContent?.trim() ?? "";
    const broadcastYear = card.querySelector(".broadcastYear");
    const year = broadcastYear.querySelector(".season")?.textContent.trim() || broadcastYear.textContent.trim();

    if (!title || !href || !ep || !year) return;

    for (const starName of starNames) {
      const matched = castsInCard.some((c) => c.includes(starName));
      if (matched) {
        dramaByCast.get(starName).push({ title, href, ep, year });
      }
    }
  });

  return dramaByCast;
};


/*
const getStepColor = (rank) => {
    const maxSteps = 20;
    const startHue = 80;
    const endHue = 220;
    const clampedStep = Math.max(1, Math.min(rank, maxSteps));
    const ratio = (clampedStep - 1) / (maxSteps - 1);
    const hue = Math.round(startHue + (endHue - startHue) * ratio);

    return `hsl(${hue}, 90%, 50%)`;
};
console.log("color: ", getStepColor(1));
*/


/*
ranks | star, veteran, mix | string
*/
export function starrank(ranks) {
  const container = document.querySelector(".startop20-month");
  if (!container) return;

  const rankingData = {
    star: getRankTop20("star"),
    veteran: getRankTop20("veteran"),
  };

  rankingData.mix = [
    ...rankingData.star,
    ...rankingData.veteran,
  ]
    .sort(compareRanking)
    .slice(0, 20);

  const allNames = [
    ...new Set(
      Object.values(rankingData)
        .flat()
        .map((item) => item.name)
    ),
  ];

  const dramaByCast = collectDramaByCast(allNames);

  //console.log("cast",dramaByCast)

  const fragment = document.createDocumentFragment();

  let rank = 1;
  let lastCount = null;
  const top20 = rankingData[ranks];

  for (const [index, { name, yomi, count }] of top20.entries()) {
    const position = index + 1;
    const nameEl = document.createElement("div");
    nameEl.className = "name";
    //const nameYomi = createRuby(name, yomi);

    if (lastCount !== null && count !== lastCount) {
      rank = position;

      //rank = position > 1 ? position : rank;
    }
    lastCount = count;

    const outRankEl = document.createElement("span");
    outRankEl.className = "rank";
    //outRankEl.style.color = getStepColor(rank);
    outRankEl.textContent = rank.toString().padStart(2, "0");

    nameEl.append(outRankEl);
    appendRuby(nameEl, name, yomi);

    //const outRank = `<span class="rank">${rank.toString().padStart(2, "0")}</span>`;
    //nameEl.textContent = name;
    //nameEl.innerHTML = `${ nameYomi }(${count})`;
    //nameEl.innerHTML = `${outRank}${nameYomi}`;
    //console.log("yomi: ", yomi)

    const titlesEl = document.createElement("div");
    titlesEl.className = "titles";

    const truncateTextSafe = (text) => {
      const chars = [...text];
      return chars.length >= 14 ? chars.slice(0, 12).join('') + '…' : text;
    };

    const dramas = dramaByCast.get(name) ?? [];

    for (const { title, href, ep, year } of dramas) {
      const targetLinkTitle = truncateTextSafe(`${title}`);
      const link = document.createElement("a");
      link.className = "perma-link block";
      link.href = href;
      link.target = "_blank";
      link.title = `${targetLinkTitle} ${ep}へのリンク`;
      link.rel = "noopener noreferrer";
      link.textContent = `${title}(${year})`;
      titlesEl.append(link);
    }

    nameEl.append(titlesEl);
    fragment.append(nameEl);
  }

  container.replaceChildren(fragment);
}

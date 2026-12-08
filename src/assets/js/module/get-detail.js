const view = document.querySelector(".list-view");

function setViewPosition(link) {
  const rect = link.getBoundingClientRect();
  const linkWidth = link.outerWidth;

  const margin = 12;
  const gap = 48;

  // 上下の位置
  const viewHeight = view.offsetHeight;
  // const viewHeight = view.outerHeight;

  let top = rect.top;

  // 下にはみ出す場合は上へ移動
  if (top + viewHeight > window.innerHeight - margin) {
    top = window.innerHeight - viewHeight - margin;
  }

  // 上にはみ出す場合も補正
  top = Math.max(margin, top);

  view.style.top = `${top}px`;

  // 左右の位置
  if (rect.left < window.innerWidth / 2) {
    view.style.left = `${rect.right + gap}px`;
    view.style.right = "auto";
  } else {
    view.style.left = "auto";
    view.style.right =
      `${window.innerWidth - rect.left + gap}px`;
  }
}

function viewDetail(parent, targetLink, media) {
  if (!media.matches) return;

  if (view && parent) {
    view.classList.remove("hidden");
    view.classList.add("visible"); // 必要に応じて "visible" に統一してください
    view.append(parent);
  }

  setViewPosition(targetLink);
}

function deleteDetail() {
  if (!view) return;
  view.classList.remove("visible");
  view.classList.add("hidden");
}

function getCard(cat, title, link) {
  const category = document.getElementById(cat);
  if (!category) return null;

  const targetEl = Array.from(category.querySelectorAll(".head .title"));

/*
  const matchedTitleEl = targetEl.find((titleElement) => {
    const cardTitles = titleElement.textContent.trim();
    return cardTitles.length > 0 && title.includes(cardTitles);
  });

  if (!matchedTitleEl) return null;
*/
  const targetElLink = Array.from(category.querySelectorAll(".link a"));

  const matchedLinkEl = targetElLink.find((linkElement) => {
    const cardLink = linkElement.href.trim();
    return cardLink.length > 0 && link.includes(cardLink);
  });

  if (!matchedLinkEl) return null;

  const parentP = matchedLinkEl.closest("p");
  if (!parentP) return null;

  const clonedParent = parentP.cloneNode(true);
  //console.log("a: ", clonedParent);
  return clonedParent;
}

export function getDetail() {

  const media = window.matchMedia('(width >= 1000px)');

  document.querySelectorAll(".list-item a").forEach((list) => {
    list.addEventListener("mouseenter", (e) => {
      const targetLink = e.currentTarget;
      const listTitle = targetLink.textContent.trim();
      const listLink = targetLink.href;

      //console.log("link: ",listLink)

      // cardのcategoryを得る
      const parentList = targetLink.closest(".list");
      const category = parentList
        ? parentList.className.replace("list", "").trim()
        : "";

      const getcard = getCard(category, listTitle, listLink);
      //console.log("paremt: ", getcard);
      viewDetail(getcard, targetLink, media);
    });

    list.addEventListener("mouseleave", () => {
      if (!view) return;
      view.replaceChildren();
      deleteDetail();
    });
  });
}

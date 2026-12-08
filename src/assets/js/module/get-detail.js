const view = document.querySelector(".list-view");

function setViewPosition(link) {
  // ★重要：先に表示状態（または visibility: hidden で描画状態）にして高さを確定させる
  view.style.visibility = 'hidden';
  view.hidden = false; // すでに表示中なら不要

  const rect = link.getBoundingClientRect();
  const margin = 12;
  const gap = 48;

  // 表示状態にした後なので、正確な高さが取れる
  const viewHeight = view.offsetHeight;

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
    view.style.right = `${window.innerWidth - rect.left + gap}px`;
  }

  // 位置が決まったら見えるようにする
  view.style.visibility = 'visible';
}


function viewDetail(parent, targetLink, media) {
  if (!media.matches) return;

  if (view && parent) {
    //view.classList.remove("hidden");
    //view.classList.add("visible"); // 必要に応じて "visible" に統一してください
    view.style.visibility = "visible";
    view.append(parent);
  }

  setViewPosition(targetLink);
}

function deleteDetail() {
  if (!view) return;
  //view.classList.remove("visible");
  //view.classList.add("hidden");
  view.style.visibility = "hidden";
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

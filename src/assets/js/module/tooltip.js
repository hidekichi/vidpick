const MARGIN = 8;
const MAX_CHARS = 30;

function trimText(text, max) {
  if (!text) return '';
  return text.length > max ? text.slice(0, max) + '…' : text;
}

function getRectAtMouseX(el, mouseX) {
  const rects = Array.from(el.getClientRects());
  return rects.find(r => mouseX >= r.left && mouseX <= r.right) ?? rects[0];
}

function positionTooltip(tooltipEl, el, mouseX, mouseY) {
  const rect = getRectAtMouseX(el, mouseX);
  const tw   = tooltipEl.offsetWidth;
  const th   = tooltipEl.offsetHeight;
  const vw   = window.innerWidth;
  const vh   = window.innerHeight;

  let x = mouseX - tw / 2;
  x = Math.max(4, Math.min(vw - tw - 4, x));

  const img = el.querySelector('img');

  let y;

  if (img) {
    // 画像リンク：カーソル付近
    y = mouseY - th - MARGIN;

    // 上には置けない場合はカーソルの下
    if (y < 4) {
      y = mouseY + MARGIN;
    }
  } else {
    // 通常のテキストリンク：従来通り
    y = rect.top - th - MARGIN;

    if (y < 4) {
      y = rect.bottom + MARGIN;
    }
  }

  // 下端からはみ出す場合
  y = Math.max(4, Math.min(vh - th - 4, y));

  tooltipEl.style.left = x + 'px';
  tooltipEl.style.top  = y + 'px';
}

function showTooltip(tooltipEl, el, text, mouseX, mouseY) {
  tooltipEl.textContent = trimText(text, MAX_CHARS);
  tooltipEl.classList.add('visible');
  positionTooltip(tooltipEl, el, mouseX, mouseY);
}

function hideTooltip(tooltipEl) {
  tooltipEl.classList.remove('visible');
}

export function initTooltip(selector = '[title]', tooltipId = 'custom-tooltip') {
  const setup = () => {
    const tooltipEl = document.getElementById(tooltipId);

    if (!tooltipEl) {
      console.warn(`initTooltip: #${tooltipId} が見つかりません`);
      return;
    }

    // titleを取り除いて管理中の要素（外側→内側の順）
    let active = [];

    const clearFrom = (index) => {
      active.splice(index).forEach(el => {
        el.setAttribute('title', el.dataset.tooltip ?? '');
      });
    };

    document.addEventListener('mouseover', (e) => {
      // カーソルの下にあるtitle付き要素を、外側→内側の順に集める
      const chain = [];
      for (let node = e.target; node && node !== document; node = node.parentElement) {
        if (node.matches?.(selector) || active.includes(node)) {
          chain.unshift(node);
        }
      }

      // activeと共通する先頭部分はそのまま、違う部分だけ入れ替える
      let i = 0;
      while (i < active.length && i < chain.length && active[i] === chain[i]) i++;
      clearFrom(i);

      for (; i < chain.length; i++) {
        const el = chain[i];
        el.dataset.tooltip = el.getAttribute('title') ?? '';
        el.removeAttribute('title');
        active.push(el);
      }

      const innermost = active[active.length - 1];
      if (innermost) {
        showTooltip(tooltipEl, innermost, innermost.dataset.tooltip, e.clientX, e.clientY);
      } else {
        hideTooltip(tooltipEl);
      }
    });

    document.addEventListener('mousemove', (e) => {
      const innermost = active[active.length - 1];
      if (innermost) positionTooltip(tooltipEl, innermost, e.clientX, e.clientY);
    });

    document.addEventListener('mouseout', (e) => {
      // ウィンドウの外へ出たときだけ全部戻す
      if (!e.relatedTarget) {
        clearFrom(0);
        hideTooltip(tooltipEl);
      }
    });
  };

  // すでにDOMが構築済みならそのまま、まだならイベント待ち
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', setup);
  } else {
    setup();
  }
}

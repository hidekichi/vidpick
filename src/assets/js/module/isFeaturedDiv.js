const layout = document.querySelector(".layout");

function setFeaturedGenre(targetId) {
  document.querySelector('.layout > div.is-featured')?.classList.remove('is-featured');

  if (!targetId) {
    layout.scrollIntoView();
    return;
  }

  document.getElementById(targetId)?.classList.add('is-featured');

  const featured = layout.querySelector("div.is-featured");
  featured?.scrollTo({ top: 0,behavior: "smooth", });

  const header = document.querySelector(".nav-post-title") ?? document.querySelector(".post-title");
  header.scrollIntoView();
}

// todo  asyncを何とか活かして画像の読み込みを邪魔せず書き換える感じにしたい
export async function set_isFeatured() {
  const scope = [
    "youtube-ongoing", "nmb-channel", "akb-channel", "game-channel", "movie-channel"
  ];

  if (scope.find(f => location.pathname.includes(f))) {
    setFeaturedGenre('youtube');
    return;
  }

  const activeGenres = Array.from(
    document.querySelectorAll('.layout > div[id]:has(p)'),
    div => ({
      id: div.id,
      name: div.dataset.name || div.id
    })
  );

  document.getElementById('genre-menu').innerHTML = `<li data-target="" class="is-active">デフォルト</li>` +
    activeGenres
    .map(g => `<li data-target="${g.id}" title="${g.name}を先頭に表示">${g.name}</li>`)
    .join('');


  const genreMenu = document.querySelectorAll("#genre-menu > li");

  genreMenu.forEach((menu) => {

    menu.addEventListener("click", (e) => {
      const targetValue = e.currentTarget.dataset.target;

      if (!document.startViewTransition) {
        setFeaturedGenre(targetValue);
        return;
      }

      const transition = document.startViewTransition(() => {
        setFeaturedGenre(targetValue);
      });
    });

  });

};

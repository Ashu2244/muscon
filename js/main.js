(function () {
  const data = window.MUSCON;
  const { brand, products, articles, quiz } = data;
  const view = document.getElementById("view");
  const toastEl = document.getElementById("toast");
  const quizEl = document.getElementById("quiz");
  const soonEl = document.getElementById("soon");
  const quizBody = document.getElementById("quiz-body");
  const drawer = document.getElementById("drawer");
  const burger = document.getElementById("burger");
  const search = document.getElementById("search");
  const searchBtn = document.getElementById("search-btn");
  const searchInput = document.getElementById("search-input");
  const searchResults = document.getElementById("search-results");

  const LIST_KEY = "muscon-list";
  const scents = products;
  const articleImage = { "make-it-last": "main-character", layering: "soft-launch", "ten-seconds": "ghost-mode" };
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  let shopMood = "All";
  let quizStep = 0;
  let quizPicks = [];
  let carIndex = 2;
  let carTimer;
  let io;
  let toastTimer;

  document.documentElement.classList.add("js");

  function byline() {
    return `Muscone by ${brand.company || "Fragrance Fusion"}`;
  }

  function esc(s) {
    return String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  }

  function findProduct(slug) {
    return products.find((p) => p.slug === slug);
  }

  function img(p, cls) {
    return `<img class="${cls || ""}" src="images/${esc(p.slug)}.jpg" alt="${esc(p.name)} ${esc(p.concentration.toLowerCase())}" loading="lazy" draggable="false" />`;
  }

  function sizeLabel(p) {
    return p.mood === "Kit" ? p.sizes[0].label : "100 ml";
  }

  function metaLine(p) {
    return p.mood === "Kit" ? `${sizeLabel(p).toUpperCase()} · ${p.concentration.toUpperCase()}` : "100 ML · UNISEX";
  }

  function card(p, isNew) {
    return `<article class="card reveal">
      <a class="card__media" href="#/scent/${esc(p.slug)}" aria-label="${esc(p.name)}">
        ${img(p)}
        <span class="tag">${isNew ? "NEW" : "SOON"}</span>
      </a>
      <div class="card__body">
        <h3><a href="#/scent/${esc(p.slug)}"><span class="card__name">${esc(p.name)}</span> <span class="card__vol">(${esc(sizeLabel(p))})</span></a></h3>
        <p class="card__price">Coming soon</p>
        <p class="card__meta">${esc(metaLine(p))}</p>
        <p class="card__meta2">${p.mood === "Kit" ? "MIX · MATCH" : "100 ML · PARFUM"}</p>
        <button type="button" class="btn btn--block" data-open-soon data-scent="${esc(p.name)}">NOTIFY ME</button>
      </div>
    </article>`;
  }

  function parse() {
    let h = location.hash.replace(/^#/, "");
    if (h.startsWith("/")) h = h.slice(1);
    return h.split("/").filter(Boolean);
  }

  function toast(html) {
    toastEl.innerHTML = html;
    toastEl.classList.add("is-on");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove("is-on"), 2600);
  }

  function carousel() {
    return `<section class="car" aria-label="All scents">
      <div class="car__stage" id="car-stage">
        ${scents
          .map(
            (p, i) => `<a class="car__item" href="#/scent/${esc(p.slug)}" data-car="${i}" tabindex="-1" aria-hidden="true">
              ${img(p)}
            </a>`
          )
          .join("")}
        <button type="button" class="car__arrow car__arrow--prev" data-car-step="-1" aria-label="Previous slide">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>
        </button>
        <button type="button" class="car__arrow car__arrow--next" data-car-step="1" aria-label="Next slide">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7" /></svg>
        </button>
      </div>
      <div class="car__info" id="car-info" aria-live="polite"></div>
    </section>`;
  }

  function paintCarousel() {
    const stage = document.getElementById("car-stage");
    if (!stage) return;
    const n = scents.length;
    stage.querySelectorAll("[data-car]").forEach((el) => {
      const i = Number(el.dataset.car);
      let d = i - carIndex;
      if (d > n / 2) d -= n;
      if (d < -n / 2) d += n;
      el.dataset.pos = Math.abs(d) > 1 ? "out" : String(d);
      el.style.setProperty("--d", d);
      const cur = d === 0;
      el.setAttribute("aria-hidden", cur ? "false" : "true");
      el.tabIndex = cur ? 0 : -1;
    });
    const p = scents[carIndex];
    const info = document.getElementById("car-info");
    info.innerHTML = `<h3>${esc(p.name.toUpperCase())}</h3>
      <p>${esc(p.family.toUpperCase())}</p>
      <div class="car__btns">
        <button type="button" class="btn btn--sm" data-open-soon data-scent="${esc(p.name)}">Notify Me</button>
        <button type="button" class="btn btn--sm btn--line" data-spray=".car__item[data-pos='0'] img" data-color="${esc(p.color)}">Try Me</button>
      </div>`;
  }

  function stepCarousel(dir) {
    carIndex = (carIndex + dir + scents.length) % scents.length;
    paintCarousel();
  }

  function startCarousel() {
    clearInterval(carTimer);
    if (reduceMotion || !document.getElementById("car-stage")) return;
    carTimer = setInterval(() => {
      if (document.hidden) return;
      stepCarousel(1);
    }, 5000);
  }

  function slide(p) {
    return `<section class="slide" style="--tint:${esc(p.color)}">
      <a class="slide__media" href="#/scent/${esc(p.slug)}" aria-label="View ${esc(p.name)}" tabindex="-1">
        <img class="slide__bg" src="images/${esc(p.slug)}.jpg" alt="" loading="lazy" aria-hidden="true" />
        <img class="slide__img" src="images/${esc(p.slug)}.jpg" alt="${esc(p.name)} bottle" loading="lazy" />
      </a>
      <div class="slide__text reveal">
        <h2>${esc(p.name.toUpperCase())}</h2>
        <p>${esc(p.line)}</p>
        <a class="btn btn--light" href="#/scent/${esc(p.slug)}">Explore ${esc(p.name)}</a>
      </div>
    </section>`;
  }

  function home() {
    const arrived = scents;
    return {
      title: `Official Store - ${byline()}`,
      raw: true,
      html: `<section class="hero">
        <img class="hero__img" src="images/hero-banner.jpg" alt="Muscone luxury perfume mist" />
        <div class="hero__shade" aria-hidden="true"></div>
        <p class="hero__tag">DROP 01 · COMING SOON</p>
        <a class="hero__cta" href="#arrived" data-jump="arrived">Discover</a>
      </section>

      <section class="arrived" id="arrived">
        <p class="eyebrow eyebrow--lines reveal">Drop 01</p>
        <p class="intro-line reveal">${esc(byline())}</p>
        <h2 class="reveal">Smell like you meant it.</h2>
        <p class="arrived__sub reveal">Four signatures. One bottle. Colour is the mood.</p>
        <p class="slogan reveal">You're paying for the scent. Not a celebrity face.</p>
        <div class="arrived__grid">${arrived.map((p) => card(p, p.slug === "main-character" || p.slug === "soft-launch")).join("")}</div>
      </section>

      ${carousel()}

      ${scents.map(slide).join("")}

      <section class="house">
        <img class="house__img" src="images/house-banner.jpg" alt="Hands at a wooden table beside a Muscone bottle" loading="lazy" />
        <div class="house__text reveal">
          <p class="house__kick">Unisex in spirit. Honest in the bottle.</p>
          <h2>Named after a molecule. Built for a person.</h2>
          <a class="btn btn--light" href="#/story">Know Muscone</a>
        </div>
      </section>`,
    };
  }

  function shop() {
    const list = shopMood === "All" ? products : products.filter((p) => p.mood === shopMood);
    return {
      title: "All Fragrances",
      html: `<section class="arrived arrived--page">
        <p class="eyebrow eyebrow--lines">Collection</p>
        <h1>All Fragrances</h1>
        <p class="arrived__sub">Four fragrances in the house bottle. Coming soon on every size.</p>
        <div class="chips" role="group" aria-label="Filter">
          ${["All", "Fresh", "Warm", "Night"]
            .map((m) => `<button type="button" class="chip${shopMood === m ? " is-on" : ""}" data-filter="${m}">${m}</button>`)
            .join("")}
        </div>
        <div class="grid">${list.map((p) => card(p, p.slug === "main-character" || p.slug === "ghost-mode")).join("")}</div>
      </section>`,
    };
  }

  function productPage(slug) {
    const p = findProduct(slug);
    if (!p) return notFound();
    const included = (p.includes || []).map(findProduct).filter(Boolean);
    const more = products.filter((x) => x.slug !== p.slug).slice(0, 4);
    const notes = [
      ["Top", p.notes.top],
      ["Heart", p.notes.heart],
      ["Base", p.notes.base],
    ];
    return {
      title: `${p.name} (${sizeLabel(p)})`,
      html: `<section class="pdp">
        <div class="pdp__media">
          <div class="pdp__frame" id="pdp-bottle">${img(p)}</div>
          ${
            included.length
              ? `<div class="pdp__thumbs">${included
                  .map((x) => `<a href="#/scent/${esc(x.slug)}" aria-label="${esc(x.name)}">${img(x)}</a>`)
                  .join("")}</div>`
              : ""
          }
        </div>
        <div class="pdp__info">
          <p class="crumbs"><a href="#/">Home</a> / <a href="#/shop">Fragrances</a> / ${esc(p.name)}</p>
          <h1>${esc(p.name)} (${esc(sizeLabel(p))})</h1>
          <p class="pdp__price">Coming soon</p>
          <p class="pdp__meta">${esc(metaLine(p))}</p>
          <p class="pdp__line">${esc(p.line)}</p>
          <div class="pdp__sizes" role="group" aria-label="Size">
            ${p.sizes.map((s, i) => `<span class="size${i === p.sizes.length - 1 ? " is-on" : ""}">${esc(s.label.toUpperCase())}</span>`).join("")}
          </div>
          <button type="button" class="btn btn--block" data-open-soon data-scent="${esc(p.name)}">Notify Me</button>
          <button type="button" class="btn btn--block btn--line" data-spray="#pdp-bottle img" data-color="${esc(p.color)}">Try Me</button>
          <p class="pdp__story">${esc(p.story)}</p>
          <div class="acc">
            <details open>
              <summary>Fragrance Notes<i aria-hidden="true"></i></summary>
              <div class="notes">${notes
                .map(([k, list]) => `<div><span>${k}</span><p>${list.map(esc).join(" · ")}</p></div>`)
                .join("")}</div>
            </details>
            <details>
              <summary>Wear It<i aria-hidden="true"></i></summary>
              <p>${esc(p.wear)}</p>
              <p>Presence: ${esc(p.presence)}. Two to four sprays on pulse points. Don't rub your wrists.</p>
            </details>
            <details>
              <summary>Shipping &amp; Returns<i aria-hidden="true"></i></summary>
              <p>Drop 01 is coming soon. Shipping and returns publish with the bottles. Nothing ships yet.</p>
            </details>
          </div>
        </div>
      </section>
      <section class="arrived arrived--more">
        <p class="eyebrow eyebrow--lines">You may also like</p>
        <div class="grid">${more.map((x) => card(x, false)).join("")}</div>
      </section>`,
    };
  }

  function story() {
    return {
      title: "Know Muscone",
      raw: true,
      html: `<section class="house house--top">
        <img class="house__img" src="images/house-banner.jpg" alt="Hands at a wooden table beside a Muscone bottle" />
        <div class="house__text">
          <p class="house__kick">Est. ${brand.year} · ${esc(brand.city)}${brand.region ? `, ${esc(brand.region)}` : ""}</p>
          <h1>Know Muscone</h1>
        </div>
      </section>
      <section class="prose">
        <h2 class="reveal">Named after a molecule. Built for a person.</h2>
        <p class="reveal"><strong>${esc(byline())}</strong> — ${esc(brand.company)} from ${esc(brand.city)}${brand.region ? `, ${esc(brand.region)}` : ""}. Muscone is the molecule that makes musk feel like warm skin. The house takes its name — and that closeness — and leaves the animal out of it. No deer musk. No costume royalty. No one else's face on the box.</p>
        <p class="reveal">Drop 01 is four unisex eaux de parfum in one bottle design — gold crest, smoked glass, only the juice colour changes. The names sound like captions because the scents are meant to feel like moods, not monuments.</p>
        <div class="pillars">${data.principles
          .map((x) => `<article class="reveal"><span>${esc(x.n)}</span><h3>${esc(x.t)}</h3><p>${esc(x.d)}</p></article>`)
          .join("")}</div>
        <h2 class="reveal">Before you spray.</h2>
        <div class="acc acc--faq">${data.faq
          .map((f) => `<details class="reveal"><summary>${esc(f.q)}<i aria-hidden="true"></i></summary><p>${esc(f.a)}</p></details>`)
          .join("")}</div>
        <p class="center"><button type="button" class="btn" data-open-soon>Notify Me</button></p>
      </section>`,
    };
  }

  function journalCard(a) {
    const p = findProduct(articleImage[a.slug]) || scents[0];
    return `<a class="jcard reveal" href="#/journal/${esc(a.slug)}">
      <span class="jcard__media">${img(p)}</span>
      <span class="jcard__kick">${esc(a.kicker.toUpperCase())} · ${a.minutes} MIN</span>
      <strong>${esc(a.title)}</strong>
      <span class="jcard__dek">${esc(a.dek)}</span>
    </a>`;
  }

  function journal() {
    return {
      title: "Journal",
      html: `<section class="arrived arrived--page">
        <p class="eyebrow eyebrow--lines">Journal</p>
        <h1>Wear it like you know.</h1>
        <p class="arrived__sub">The wearing guides publish with the bottles.</p>
        <div class="jgrid">${articles.map(journalCard).join("")}</div>
      </section>`,
    };
  }

  function article(slug) {
    const a = articles.find((x) => x.slug === slug);
    if (!a) return notFound();
    return locked(a.title, "This note drops with the perfume. No excerpt, no spoiler.");
  }

  function locked(title, lede) {
    return {
      title,
      html: `<section class="locked">
        <p class="eyebrow eyebrow--lines">Coming soon</p>
        <h1>${esc(title)}</h1>
        <p>${esc(lede)}</p>
        <div class="locked__btns">
          <button type="button" class="btn" data-open-soon>Notify Me</button>
          <a class="btn btn--line" href="#/shop">View Fragrances</a>
        </div>
      </section>`,
    };
  }

  function notFound() {
    return locked("Page not found", "This page evaporated. The bottles are still here.");
  }

  function renderRoute(parts) {
    const [a, b] = parts;
    if (!a) return home();
    if (a === "shop") return shop();
    if (a === "scent") return productPage(b);
    if (a === "story") return story();
    if (a === "journal" && !b) return journal();
    if (a === "journal") return article(b);
    if (a === "cart") return locked("Your cart is locked", "Nothing is for sale yet. When Drop 01 opens, this is where a bottle will wait for you.");
    if (a === "checkout") return locked("Checkout is coming soon", "No UPI, no cash on delivery, no charge. Payment shows up with the bottles.");
    const policies = { shipping: "Orders & Shipping", terms: "Terms & Conditions", privacy: "Privacy Policy", cancellation: "Cancellation Policy", refund: "Refund Policy" };
    if (policies[a]) return locked(policies[a], "The full policy publishes with Drop 01.");
    return notFound();
  }

  function observe() {
    if (io) io.disconnect();
    const nodes = view.querySelectorAll(".reveal, .slide, .hero, .house");
    if (reduceMotion || !("IntersectionObserver" in window)) {
      nodes.forEach((n) => n.classList.add("is-in"));
      return;
    }
    io = new IntersectionObserver(
      (entries) => {
        entries.forEach((en) => {
          if (!en.isIntersecting) return;
          en.target.classList.add("is-in");
          io.unobserve(en.target);
        });
      },
      { threshold: 0.12, rootMargin: "0px 0px -6% 0px" }
    );
    nodes.forEach((n) => io.observe(n));
  }

  function route(opts) {
    const parts = parse();
    if (parts[0] === "arrived") return;
    const page = renderRoute(parts);
    document.title = page.title === home().title ? page.title : `${page.title} – Muscone`;
    view.innerHTML = page.html;
    document.body.classList.toggle("is-home", !parts[0]);
    document.querySelectorAll("[data-nav]").forEach((el) => {
      const key = parts[0] === "scent" ? "shop" : parts[0] || "";
      el.classList.toggle("is-active", el.dataset.nav === key);
    });
    if (!opts || opts.scroll !== false) window.scrollTo({ top: 0, left: 0, behavior: "instant" });
    paintCarousel();
    startCarousel();
    observe();
  }

  /* drawer */
  function paintDrawer() {
    document.getElementById("drawer-nav").innerHTML = `
      <details open>
        <summary>Fragrances<i aria-hidden="true"></i></summary>
        <ul>${scents.map((p) => `<li><a href="#/scent/${esc(p.slug)}">${esc(p.name)}</a></li>`).join("")}</ul>
      </details>
      <a href="#/shop">Shop All</a>
      <a href="#/story">Know Muscone</a>
      <a href="#/journal">Journal</a>
      <button type="button" class="linkish" data-open-quiz>Find Your Scent</button>`;
  }

  function openDrawer() {
    closeSearch();
    drawer.hidden = false;
    requestAnimationFrame(() => drawer.classList.add("is-open"));
    burger.setAttribute("aria-expanded", "true");
    document.body.classList.add("no-scroll");
  }

  function closeDrawer() {
    if (drawer.hidden) return;
    drawer.classList.remove("is-open");
    burger.setAttribute("aria-expanded", "false");
    document.body.classList.remove("no-scroll");
    setTimeout(() => {
      if (!drawer.classList.contains("is-open")) drawer.hidden = true;
    }, 350);
  }

  /* search */
  function paintSearch() {
    const q = searchInput.value.trim().toLowerCase();
    if (!q) {
      searchResults.innerHTML = "";
      return;
    }
    const hits = products.filter((p) =>
      [p.name, p.family, p.mood, p.tagline, ...p.notes.top, ...p.notes.heart, ...p.notes.base].join(" ").toLowerCase().includes(q)
    );
    searchResults.innerHTML = hits.length
      ? hits
          .map(
            (p) => `<a href="#/scent/${esc(p.slug)}">${img(p)}<span><strong>${esc(p.name)}</strong><small>${esc(p.family)}</small></span><em>Coming soon</em></a>`
          )
          .join("")
      : `<p>No results for “${esc(searchInput.value)}”.</p>`;
  }

  function openSearch() {
    search.hidden = false;
    searchBtn.setAttribute("aria-expanded", "true");
    searchInput.focus();
  }

  function closeSearch() {
    search.hidden = true;
    searchBtn.setAttribute("aria-expanded", "false");
    searchInput.value = "";
    searchResults.innerHTML = "";
  }

  /* quiz */
  function recommend(picks) {
    const tags = picks.flat();
    let best = scents[0];
    let score = -1;
    scents.forEach((p) => {
      const hits = tags.reduce((n, t) => n + (p.tags.includes(t) ? 1 : 0), 0);
      const s = hits / Math.sqrt(p.tags.length);
      if (s > score) {
        score = s;
        best = p;
      }
    });
    return best;
  }

  function paintQuiz() {
    if (quizStep >= quiz.length) {
      const p = recommend(quizPicks);
      quizBody.innerHTML = `<p class="eyebrow">Your scent</p>
        <div class="quiz__result">${img(p)}<div><h2>${esc(p.name)}</h2><p>${esc(p.line)}</p></div></div>
        <p>${esc(p.story)}</p>
        <div class="locked__btns">
          <button class="btn" type="button" data-open-soon data-scent="${esc(p.name)}">Notify Me</button>
          <a class="btn btn--line" href="#/scent/${esc(p.slug)}">View ${esc(p.name)}</a>
          <button class="btn btn--line" type="button" data-quiz-restart>Retake</button>
        </div>`;
      return;
    }
    const q = quiz[quizStep];
    quizBody.innerHTML = `<p class="eyebrow">0${quizStep + 1} / 0${quiz.length}</p>
      <h2>${esc(q.q)}</h2>
      ${q.options.map((opt, i) => `<button type="button" class="qopt" data-quiz-opt="${i}">${esc(opt.t)}</button>`).join("")}
      ${quizStep ? `<button type="button" class="linkish quiz__back" data-quiz-back>Back</button>` : ""}`;
  }

  function openQuiz() {
    closeDrawer();
    quizStep = 0;
    quizPicks = [];
    paintQuiz();
    if (typeof quizEl.showModal === "function") quizEl.showModal();
  }

  function openSoon(name) {
    closeDrawer();
    if (quizEl.open) quizEl.close();
    const copy = document.getElementById("soon-copy");
    const joined = localStorage.getItem(LIST_KEY);
    copy.textContent = joined
      ? `You're on the list as ${joined}. ${name ? name + " is" : "Everything is"} still coming soon.`
      : name
        ? `${name} is coming soon. Leave a phone or email and you'll hear first.`
        : "The bottles, the prices, the checkout — all of it opens together. Leave a way to reach you.";
    if (typeof soonEl.showModal === "function") soonEl.showModal();
  }

  /* events */
  document.addEventListener("click", (e) => {
    const t = e.target;
    const jump = t.closest("[data-jump]");
    if (jump) {
      e.preventDefault();
      document.getElementById(jump.dataset.jump)?.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth" });
      return;
    }
    const step = t.closest("[data-car-step]");
    if (step) {
      stepCarousel(Number(step.dataset.carStep));
      startCarousel();
      return;
    }
    const item = t.closest("[data-car]");
    if (item && item.dataset.pos !== "0") {
      e.preventDefault();
      carIndex = Number(item.dataset.car);
      paintCarousel();
      startCarousel();
      return;
    }
    const filter = t.closest("[data-filter]");
    if (filter) {
      shopMood = filter.dataset.filter;
      route({ scroll: false });
      return;
    }
    if (t.closest("[data-open-soon]")) return openSoon(t.closest("[data-open-soon]").dataset.scent || "");
    if (t.closest("[data-close-soon]")) return soonEl.close();
    if (t.closest("[data-open-quiz]")) return openQuiz();
    if (t.closest("[data-close-quiz]")) return quizEl.close();
    const opt = t.closest("[data-quiz-opt]");
    if (opt) {
      quizPicks[quizStep] = quiz[quizStep].options[Number(opt.dataset.quizOpt)].tags;
      quizStep += 1;
      return paintQuiz();
    }
    if (t.closest("[data-quiz-back]")) {
      quizStep = Math.max(0, quizStep - 1);
      return paintQuiz();
    }
    if (t.closest("[data-quiz-restart]")) {
      quizStep = 0;
      quizPicks = [];
      return paintQuiz();
    }
    if (t.closest("#drawer a")) closeDrawer();
    if (t.closest("#search-results a")) closeSearch();
  });

  [soonEl, quizEl].forEach((dlg) =>
    dlg.addEventListener("click", (e) => {
      if (e.target === dlg) dlg.close();
    })
  );

  burger.addEventListener("click", () => (drawer.hidden ? openDrawer() : closeDrawer()));
  document.getElementById("drawer-close").addEventListener("click", closeDrawer);
  document.getElementById("drawer-scrim").addEventListener("click", closeDrawer);
  searchBtn.addEventListener("click", () => (search.hidden ? openSearch() : closeSearch()));
  document.getElementById("search-close").addEventListener("click", closeSearch);
  searchInput.addEventListener("input", paintSearch);

  document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape") return;
    closeDrawer();
    closeSearch();
  });

  let swipeX = null;
  document.addEventListener("pointerdown", (e) => {
    if (e.target.closest("#car-stage")) swipeX = e.clientX;
  });
  document.addEventListener("pointerup", (e) => {
    if (swipeX == null) return;
    const dx = e.clientX - swipeX;
    swipeX = null;
    if (Math.abs(dx) > 50) {
      stepCarousel(dx < 0 ? 1 : -1);
      startCarousel();
    }
  });

  function saveContact(value, isEmailOnly) {
    const v = value.trim();
    const digits = v.replace(/[\s-]/g, "").replace(/^\+91/, "");
    const email = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
    const phone = !isEmailOnly && /^[6-9]\d{9}$/.test(digits);
    if (!email && !phone) {
      toast(isEmailOnly ? "That email looks off." : "Use a 10-digit mobile or an email.");
      return false;
    }
    localStorage.setItem(LIST_KEY, v);
    toast("You're on the list.");
    return true;
  }

  document.addEventListener("submit", (e) => {
    if (e.target.id === "soon-form") {
      e.preventDefault();
      if (saveContact(new FormData(e.target).get("contact").toString(), false)) {
        document.getElementById("soon-note").textContent = "Saved on this device. The drop is still coming soon.";
      }
    }
    if (e.target.id === "foot-mail") {
      e.preventDefault();
      if (saveContact(new FormData(e.target).get("email").toString(), true)) e.target.reset();
    }
  });

  window.addEventListener("hashchange", () => {
    if (location.hash === "#arrived") return;
    closeDrawer();
    closeSearch();
    if (quizEl.open) quizEl.close();
    if (soonEl.open) soonEl.close();
    route();
  });

  const ann = [...document.querySelectorAll(".ann__msg")];
  let annI = 0;
  if (!reduceMotion && ann.length > 1) {
    setInterval(() => {
      ann[annI].classList.remove("is-on");
      annI = (annI + 1) % ann.length;
      ann[annI].classList.add("is-on");
    }, 3500);
  }

  const wide = window.matchMedia("(min-width: 990px)");
  function syncFooter() {
    document.querySelectorAll("[data-foot]").forEach((d) => (d.open = wide.matches));
  }
  wide.addEventListener("change", syncFooter);

  const head = document.getElementById("head");
  window.addEventListener(
    "scroll",
    () => head.classList.toggle("is-stuck", window.scrollY > 40),
    { passive: true }
  );

  function mountContact() {
    const drawer = document.getElementById("drawer-contact");
    const footSlot = document.getElementById("foot-contact-emails");
    const addrs = [brand.email, brand.emailAlt].filter(Boolean);
    if (drawer) {
      drawer.innerHTML = `${addrs.map((addr) => `<a href="mailto:${esc(addr)}">${esc(addr)}</a>`).join("")}<span>Panipat · Haryana</span>`;
    }
    if (footSlot) {
      footSlot.outerHTML = addrs
        .map((addr) => `<li><a href="mailto:${esc(addr)}">${esc(addr)}</a></li>`)
        .join("");
    }
  }

  function boot() {
    document.getElementById("foot-scents").innerHTML = products
      .map((p) => `<li><a href="#/scent/${esc(p.slug)}">${esc(p.name)}</a></li>`)
      .join("");
    mountContact();
    paintDrawer();
    syncFooter();
    route();
    setTimeout(() => {
      document.getElementById("loader")?.classList.add("is-done");
      document.body.classList.add("is-ready");
    }, 700);
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();

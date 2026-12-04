(function () {
  const data = window.MUSCON;
  const { brand, products, articles, quiz } = data;
  const view = document.getElementById("view");
  const nav = document.getElementById("nav");
  const menu = document.getElementById("menu");
  const burger = document.getElementById("burger");
  const toastEl = document.getElementById("toast");
  const quizEl = document.getElementById("quiz");
  const soonEl = document.getElementById("soon");
  const quizBody = document.getElementById("quiz-body");
  const cursor = document.querySelector(".cursor");

  const CART_KEY = "muscon-cart";
  const LIST_KEY = "muscon-list";
  let shopMood = "All";
  let shopQuery = "";
  let shopSort = "featured";
  let orderPlaced = null;
  let quizStep = 0;
  let quizPicks = [];
  let io;
  let toastTimer;
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  document.documentElement.classList.add("js");

  function esc(s) {
    return String(s ?? "").replace(/[&<>"']/g, (c) => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    }[c]));
  }

  function money(n) {
    return "₹" + Number(n).toLocaleString("en-IN");
  }

  function findProduct(slug) {
    return products.find((p) => p.slug === slug);
  }

  function fromPrice(p) {
    return Math.min(...p.sizes.map((s) => s.price));
  }

  function defaultSize(p) {
    return p.sizes.find((s) => s.label === "100 ml") || p.sizes[0];
  }

  function presenceMeter(level) {
    const map = { Soft: 2, Steady: 3, Loud: 5, Mixed: 3 };
    const n = map[level] || 3;
    const bars = [1, 2, 3, 4, 5]
      .map((i) => `<i class="${i <= n ? "on" : ""}"></i>`)
      .join("");
    return `<span class="meter" aria-hidden="true">${bars}</span>${esc(level)}`;
  }

  function bottle(p, size) {
    const cls = size ? ` bottle--${size}` : "";
    return `<div class="bottle bottle--photo${cls}">
      <img src="images/${esc(p.slug)}.jpg" alt="${esc(p.name)} eau de parfum bottle" draggable="false" />
    </div>`;
  }

  function card(p) {
    return `<a class="pcard" href="#/scent/${esc(p.slug)}" style="--liquid:${esc(p.color)}">
      <div class="pcard__top">
        <span class="muted">${esc(p.family)}</span>
        <span class="badge">Coming soon</span>
      </div>
      <div class="pcard__bottle">${bottle(p)}</div>
      <h3>${esc(p.name)}</h3>
      <p>${esc(p.tagline)}</p>
      <div class="pcard__price">
        <span>Coming soon</span>
        <span class="muted">${esc(p.mood)}</span>
      </div>
    </a>`;
  }

  function notesBlock(p, dark) {
    const groups = [
      ["Top", p.notes.top],
      ["Heart", p.notes.heart],
      ["Drydown", p.notes.base],
    ];
    return `<div class="notes ${dark ? "dark-notes" : ""}">${groups
      .map(
        ([name, list]) =>
          `<article><span>${name}</span><ul>${list.map((n) => `<li>${esc(n)}</li>`).join("")}</ul></article>`
      )
      .join("")}</div>`;
  }

  function parse() {
    let h = location.hash.replace(/^#/, "");
    if (h.startsWith("/")) h = h.slice(1);
    return h.split("/").filter(Boolean);
  }

  function readCart() {
    let raw = [];
    try {
      raw = JSON.parse(localStorage.getItem(CART_KEY) || "[]");
    } catch (e) {
      raw = [];
    }
    if (!Array.isArray(raw)) return [];
    return raw
      .map((line) => {
        const p = findProduct(line.slug);
        if (!p) return null;
        const size = p.sizes.find((s) => s.label === line.size) || defaultSize(p);
        const qty = Math.max(1, Math.min(5, Number(line.qty) || 1));
        return { slug: p.slug, size: size.label, price: size.price, qty, compareAt: size.compareAt || 0 };
      })
      .filter(Boolean);
  }

  function writeCart(cart) {
    localStorage.setItem(CART_KEY, JSON.stringify(cart));
    updateBagCount(true);
    if (parse()[0] === "cart") route({ scroll: false });
  }

  function updateBagCount() {}

  function totals(cart) {
    const sub = cart.reduce((n, l) => n + l.price * l.qty, 0);
    const ship = sub === 0 || sub >= brand.freeShip ? 0 : brand.shipFee;
    return { sub, ship, total: sub + ship };
  }

  function shipNote(sub) {
    if (sub <= 0) return "Add a bottle to see shipping.";
    if (sub >= brand.freeShip) return "Free shipping unlocked.";
    return `${money(brand.freeShip - sub)} away from free shipping.`;
  }

  function toast(html) {
    toastEl.innerHTML = html;
    toastEl.classList.add("is-on");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove("is-on"), 2600);
  }

  function burst(x, y, color) {
    if (reduceMotion || !Number.isFinite(x)) return;
    for (let i = 0; i < 12; i++) {
      const s = document.createElement("i");
      s.className = "spark";
      s.style.left = x + "px";
      s.style.top = y + "px";
      s.style.background = color || "#dff56a";
      s.style.setProperty("--dx", Math.round(Math.random() * 140 - 70) + "px");
      s.style.setProperty("--dy", Math.round(Math.random() * -110 - 16) + "px");
      document.body.appendChild(s);
      s.addEventListener("animationend", () => s.remove());
    }
  }

  function addToCart(slug, sizeLabel, qty, event) {
    const p = findProduct(slug);
    if (!p) return;
    const size = p.sizes.find((s) => s.label === sizeLabel) || defaultSize(p);
    const cart = readCart();
    const i = cart.findIndex((l) => l.slug === slug && l.size === size.label);
    const nextQty = (i >= 0 ? cart[i].qty : 0) + qty;
    if (nextQty > 5) {
      toast("Five of each size is the max.");
      return;
    }
    if (i >= 0) cart[i].qty = nextQty;
    else cart.push({ slug, size: size.label, qty, price: size.price });
    localStorage.setItem(CART_KEY, JSON.stringify(cart));
    updateBagCount(true);
    if (parse()[0] === "cart") route({ scroll: false });
    toast(`${esc(p.name)} added. <a href="#/cart">View bag</a>`);
    if (event) burst(event.clientX, event.clientY, p.color);
  }

  function setQty(slug, size, qty) {
    const cart = readCart();
    const i = cart.findIndex((l) => l.slug === slug && l.size === size);
    if (i < 0) return;
    if (qty <= 0) cart.splice(i, 1);
    else cart[i].qty = Math.min(5, qty);
    writeCart(cart);
  }

  function filtered() {
    const q = shopQuery.trim().toLowerCase();
    let list = products.filter((p) => {
      const moodOk = shopMood === "All" || p.mood === shopMood;
      if (!moodOk) return false;
      if (!q) return true;
      const blob = [p.name, p.tagline, p.family, p.mood, p.story, ...p.notes.top, ...p.notes.heart, ...p.notes.base]
        .join(" ")
        .toLowerCase();
      return blob.includes(q);
    });
    list = list.slice();
    if (shopSort === "low") list.sort((a, b) => fromPrice(a) - fromPrice(b));
    if (shopSort === "high") list.sort((a, b) => fromPrice(b) - fromPrice(a));
    if (shopSort === "name") list.sort((a, b) => a.name.localeCompare(b.name));
    return list;
  }

  function cineWords(text, start) {
    let i = start || 0;
    return text
      .split(" ")
      .map(
        (word) =>
          `<span class="cw" aria-hidden="true">${[...word]
            .map((ch) => `<span class="cc" style="--i:${i++}">${esc(ch)}</span>`)
            .join("")}</span>`
      )
      .join(" ");
  }

  function ticker() {
    const names = products
      .filter((p) => p.mood !== "Kit")
      .map((p) => p.name.toUpperCase());
    const chunk = names.map((n) => `<span>${esc(n)} ✦</span>`).join("") + "<span>COMING SOON ✦</span>";
    return `<div class="marquee" aria-hidden="true"><div class="marquee__track">${chunk}${chunk}</div></div>`;
  }

  function home() {
    const hero = findProduct("main-character");
    const lineup = products.filter((p) => p.mood !== "Kit");
    const kits = products.filter((p) => p.mood === "Kit");
    const joined = localStorage.getItem(LIST_KEY);
    return {
      title: "Smell like you meant it",
      light: false,
      html: `<section class="hero">
        <div class="hero__grid">
          <div>
            <p class="eyebrow cine-fade" style="--d:.2s">Parfum house · Unisex · Drop 01</p>
            <h1 class="cine" aria-label="smell like you meant it.">${cineWords("smell like you")} <em>${cineWords("meant", 12)}</em> ${cineWords("it.", 17)}</h1>
            <p class="lede cine-fade" style="--d:1.5s">Six signatures. One house. The bottles are real in our heads and coming soon everywhere else — prices, checkout, and shipping stay locked until the drop.</p>
            <div class="row hero__actions cine-fade" style="--d:1.8s">
              <button class="btn" type="button" data-open-soon>Get on the list</button>
              <a class="btn btn--ghost" href="#/shop">Preview the scents</a>
            </div>
            <div class="hero__meta">
              <span>Coming soon</span>
              <span>Not for sale yet</span>
              <span>Mumbai · India</span>
            </div>
            <p class="stamp" aria-hidden="true"><b>Coming</b><span>soon</span></p>
          </div>
          <div class="stage3d" style="--liquid:${esc(hero.color)}">
            <div id="hero3d" class="stage3d__canvas" data-scent="${esc(hero.slug)}">
              <div class="stage3d__fallback">${bottle(hero, "lg")}</div>
            </div>
            <p class="stage3d__hint">Drag to turn it. Tap it to spray.</p>
            <div class="stage3d__bar">
              <div class="scent-dots" role="group" aria-label="Pick a scent">${products
                .filter((p) => p.mood !== "Kit")
                .map(
                  (p) =>
                    `<button type="button" class="scent-dot${p.slug === hero.slug ? " is-on" : ""}" data-scent3d="${esc(p.slug)}" style="--liquid:${esc(p.color)}" aria-label="${esc(p.name)}" title="${esc(p.name)}"></button>`
                )
                .join("")}</div>
              <button type="button" class="spray-btn" data-spray><span>Try me</span><i aria-hidden="true"></i></button>
            </div>
            <p class="stage3d__name" id="hero3d-name">${esc(hero.name)}</p>
          </div>
        </div>
      </section>
      ${ticker()}
      <section class="section">
        <div class="wrap">
          <div class="section__head reveal">
            <div>
              <p class="eyebrow">The lineup</p>
              <h2>Pick a <em>mood</em>, not a gender.</h2>
            </div>
            <div class="rail-nav">
              <button class="iconbtn" type="button" data-rail="-1" aria-label="Previous scents">←</button>
              <button class="iconbtn" type="button" data-rail="1" aria-label="Next scents">→</button>
            </div>
          </div>
          <div class="rail" id="rail">${lineup.map(card).join("")}</div>
          <p class="muted">Every bottle below is a preview. <strong>Coming soon</strong> — nothing here can be bought yet.</p>
        </div>
      </section>
      <section class="section" style="padding-top:0">
        <div class="wrap reveal">
          <div class="feature" style="--liquid:${esc(hero.color)}">
            <div class="feature__stage">${bottle(hero, "lg")}</div>
            <div>
              <p class="eyebrow">House signature · ${esc(hero.family)}</p>
              <h2>${esc(hero.name)}</h2>
              <p>${esc(hero.story)}</p>
              ${notesBlock(hero, false)}
              <div class="row">
                <button class="btn btn--ink" type="button" data-open-soon data-scent="${esc(hero.name)}">Notify me · coming soon</button>
                <a class="btn btn--ghost" href="#/scent/${esc(hero.slug)}">Read the notes</a>
              </div>
            </div>
          </div>
        </div>
      </section>
      <section class="section" style="padding-top:0">
        <div class="wrap">
          <div class="section__head reveal">
            <div>
              <p class="eyebrow">Kits</p>
              <h2>Start small. <em>Or don't.</em></h2>
            </div>
          </div>
          <div class="kits">${kits
            .map(
              (p) => `<a class="kit reveal" href="#/scent/${esc(p.slug)}" style="--liquid:${esc(p.color)}">
                <div>
                  <p class="eyebrow" style="color:#6e675f">Coming soon</p>
                  <h3>${esc(p.name)}</h3>
                  <p>${esc(p.tagline)}</p>
                  <p style="margin-top:12px"><strong>Coming soon</strong> · ${esc(p.sizes[0].label)}</p>
                </div>
                ${bottle(p)}
              </a>`
            )
            .join("")}</div>
        </div>
      </section>
      <section class="section" style="padding-top:10px">
        <div class="wrap reveal">
          <p class="eyebrow">The house</p>
          <p class="weather">Built for sun on the platform, <em>AC at the desk</em>, rain at seven.</p>
          <ul class="stats">
            <li><b>06</b><span>signatures</span></li>
            <li><b>02</b><span>sizes, 50 & 100 ml</span></li>
            <li><b>01</b><span>sampler, so you can choose</span></li>
            <li><b>00</b><span>celebrity faces</span></li>
          </ul>
          <div class="principles">${data.principles
            .map(
              (item) => `<article><b>${esc(item.n)}</b><h3>${esc(item.t)}</h3><p class="muted">${esc(item.d)}</p></article>`
            )
            .join("")}</div>
        </div>
      </section>
      <section class="section" style="padding-top:10px">
        <div class="wrap">
          <div class="section__head reveal">
            <div>
              <p class="eyebrow">The day</p>
              <h2>One day. <em>Four trails.</em></h2>
            </div>
          </div>
          <ol class="day">${data.day
            .map((slot) => {
              const p = findProduct(slot.slug);
              return `<li class="reveal" style="--liquid:${esc(p.color)}">
                <time>${esc(slot.time)}</time>
                <a href="#/scent/${esc(p.slug)}">
                  <span class="day__bar"></span>
                  <h3>${esc(p.name)}</h3>
                  <p>${esc(slot.line)}</p>
                </a>
                <span class="badge">Coming soon</span>
              </li>`;
            })
            .join("")}</ol>
        </div>
      </section>
      <section class="section" style="padding-top:20px">
        <div class="wrap">
          <div class="section__head reveal">
            <div>
              <p class="eyebrow">Journal</p>
              <h2>Wear it like <em>you know</em>.</h2>
            </div>
            <a class="btn btn--ghost" href="#/journal">All notes</a>
          </div>
          <div class="jgrid">${articles.map(journalCard).join("")}</div>
        </div>
      </section>
      <section class="section" style="padding-top:10px">
        <div class="wrap reveal">
          <p class="eyebrow">Questions</p>
          <h2 style="font-size:clamp(3rem,6vw,5rem);margin-bottom:18px">Before you spray.</h2>
          <div class="faq">${data.faq
            .map(
              (item) => `<details><summary>${esc(item.q)}</summary><p>${esc(item.a)}</p></details>`
            )
            .join("")}</div>
        </div>
      </section>
      <section class="section" style="padding-top:10px">
        <div class="wrap news reveal">
          <div>
            <p class="eyebrow">The drop list</p>
            <h2>No spam. <em>Bas the good drops.</em></h2>
          </div>
          <form id="news">
            ${
              joined
                ? `<p>You're on it${joined ? ` as ${esc(joined)}` : ""}. We'll only write when a bottle is worth it. Saved on this device for now.</p>`
                : `<label class="field"><span>Email</span><input name="email" type="email" required placeholder="you@email.com" autocomplete="email" /></label>
                   <button class="btn" type="submit">I'm in</button>
                   <p class="fine">Saved on this device until the list is actually live. No inbox theatre before that.</p>`
            }
          </form>
        </div>
      </section>`,
    };
  }

  function journalCard(a) {
    return `<a class="jcard reveal" href="#/journal/${esc(a.slug)}">
      <div>
        <p class="eyebrow">${esc(a.kicker)} · Coming soon</p>
        <h3>${esc(a.title)}</h3>
      </div>
      <p class="muted">${esc(a.dek)}</p>
    </a>`;
  }

  function shop() {
    const list = filtered();
    return {
      title: "Shop",
      light: false,
      html: `<div class="page">
        <p class="eyebrow">Shop</p>
        <h1 style="font-size:clamp(3.6rem,8vw,6.5rem)">Preview. <em>Not a shop.</em></h1>
        <p class="lede">Six signatures, a sampler, a duo. Prices, sizes you can buy, and checkout are all coming soon.</p>
        <div class="toolbar">
          ${["All", "Fresh", "Warm", "Night", "Kit"]
            .map(
              (m) =>
                `<button type="button" class="chipbtn${shopMood === m ? " is-on" : ""}" data-filter="${m}">${m === "Kit" ? "Kits" : m}</button>`
            )
            .join("")}
          <label class="search"><span class="sr">Search scents</span>
            <input id="q" type="search" placeholder="Search musk, saffron, night…" value="${esc(shopQuery)}" />
          </label>
          <label><span class="sr">Sort</span>
            <select id="sort">
              ${[
                ["featured", "Featured"],
                ["name", "Name"],
              ]
                .map(([v, l]) => `<option value="${v}"${shopSort === v ? " selected" : ""}>${l}</option>`)
                .join("")}
            </select>
          </label>
        </div>
        <p id="shop-count" class="muted">${list.length} ${list.length === 1 ? "scent" : "scents"}</p>
        <div class="grid" id="shop-grid">${list.length ? list.map(card).join("") : `<p class="empty">Nothing under that name. Try musk, night, or saffron.</p>`}</div>
        <div class="tablewrap" id="shop-table">${tableHTML(list.filter((p) => p.mood !== "Kit"))}</div>
      </div>`,
    };
  }

  function tableHTML(list) {
    if (!list.length) return "";
    return `<table>
      <thead><tr><th>Scent</th><th>Mood</th><th>Presence</th><th>Wear it when</th><th>Status</th></tr></thead>
      <tbody>${list
        .map(
          (p) => `<tr>
            <td><a href="#/scent/${esc(p.slug)}">${esc(p.name)}</a><div class="muted">${esc(p.family)}</div></td>
            <td>${esc(p.mood)}</td>
            <td>${presenceMeter(p.presence)}</td>
            <td>${esc(p.wear)}</td>
            <td>Coming soon</td>
          </tr>`
        )
        .join("")}</tbody>
    </table>`;
  }

  function paintShop() {
    const grid = document.getElementById("shop-grid");
    if (!grid) return;
    const list = filtered();
    const count = document.getElementById("shop-count");
    grid.innerHTML = list.length
      ? list.map(card).join("")
      : `<p class="empty">Nothing under that name. Try musk, night, or saffron.</p>`;
    if (count) count.textContent = `${list.length} ${list.length === 1 ? "scent" : "scents"}`;
    document.querySelectorAll("[data-filter]").forEach((b) => {
      b.classList.toggle("is-on", b.dataset.filter === shopMood);
    });
    const table = document.getElementById("shop-table");
    if (table) table.innerHTML = tableHTML(list.filter((p) => p.mood !== "Kit"));
    observe();
  }

  function productPage(slug) {
    const p = findProduct(slug);
    if (!p) return notFound();
    const pair = p.pair ? findProduct(p.pair) : null;
    const included = (p.includes || []).map(findProduct).filter(Boolean);
    return {
      title: p.name,
      light: false,
      html: `<div class="page">
        <div class="pdp">
          <div class="pdp__stage" style="--liquid:${esc(p.color)}" data-tilt>
            <div class="blob" style="opacity:.45"></div>
            <div class="bottle-float"><div class="tilt">${bottle(p, "lg")}</div></div>
          </div>
          <div>
            <p class="crumbs"><a href="#/">Home</a> / <a href="#/shop">Scents</a> / ${esc(p.name)}</p>
            <p class="eyebrow" style="margin-top:16px">${esc(p.concentration)} · ${esc(p.mood)} · ${esc(p.family)}</p>
            <h1>${esc(p.name)}</h1>
            <p class="lede">${esc(p.tagline)}</p>
            <p class="soon-mark">Coming soon</p>
            <p class="muted">Price, bottle size, and add-to-bag open with Drop 01. This page is a preview.</p>
            <div class="row">
              <button class="btn" type="button" data-open-soon data-scent="${esc(p.name)}">Notify me about ${esc(p.name)}</button>
            </div>
            <p style="margin-top:22px">${esc(p.story)}</p>
            <p><strong>Presence</strong> · ${presenceMeter(p.presence)}</p>
            <p class="muted">${esc(p.wear)}</p>
          </div>
        </div>
        <div style="margin-top:36px" class="reveal">
          <p class="eyebrow">The shape of a spray</p>
          ${notesBlock(p, true)}
          <div class="wearline">
            <div><b>Open</b><span class="muted">The first few minutes. Bright, a little loud, mostly alcohol leaving.</span></div>
            <div><b>Heart</b><span class="muted">The hour after. This is the part people actually recognise.</span></div>
            <div><b>Drydown</b><span class="muted">What stays on skin and cloth. Musk, wood, amber — the trail.</span></div>
          </div>
        </div>
        ${
          included.length
            ? `<div style="margin-top:28px"><p class="eyebrow">Inside</p><div class="includes">${included
                .map(
                  (item) =>
                    `<a href="#/scent/${esc(item.slug)}">${bottle(item, "sm")}<div>${esc(item.name)}</div></a>`
                )
                .join("")}</div></div>`
            : ""
        }
        ${
          pair
            ? `<a class="pair" href="#/scent/${esc(pair.slug)}">
                <span><span class="eyebrow">Pair it</span><strong style="font-family:var(--display);font-size:1.4rem">${esc(pair.name)}</strong><br><span class="muted">${esc(pair.tagline)}</span></span>
                ${bottle(pair, "sm")}
              </a>`
            : ""
        }
      </div>`,
    };
  }

  function story() {
    return {
      title: "The house",
      light: true,
      html: `<div class="page">
        <p class="eyebrow">The house · Est. ${brand.year} · ${esc(brand.city)}</p>
        <h1 class="manifesto">Named after a molecule. Built for a <em>person</em>.</h1>
        <div class="split prose">
          <div>
            <p>Muscone is the molecule that makes musk feel like warm skin. The house takes its name — and that closeness — and leaves the animal out of it. No deer musk. No costume royalty. No one else's face on the box.</p>
            <p>This is a first drop: six unisex eaux de parfum, a 10 ml sampler, and a layering duo. The names sound like captions because the scents are meant to feel like moods, not monuments.</p>
            <p>You still can't smell a screen, and you can't buy one here yet. Drop 01 — the six eaux de parfum, the sampler, the duo — is coming soon.</p>
          </div>
          <div>
            <h2>What we will say</h2>
            <p>They're eau de parfum. They're unisex. They're priced so a signature can be a weekday, not a wedding-only event. Full ingredients are printed on the bottle, not invented on a webpage.</p>
            <h2>What we won't say</h2>
            <p>We won't print a fake 18-hour test, a French address we don't have, or a certification we haven't earned. Heat, skin, and how many times you actually press the nozzle change everything.</p>
            <p><button class="btn btn--ink" type="button" data-open-soon>Get notified</button></p>
          </div>
        </div>
        <div class="principles" style="margin-top:36px">${data.principles
          .map(
            (item) =>
              `<article><b>${esc(item.n)}</b><h3>${esc(item.t)}</h3><p>${esc(item.d)}</p></article>`
          )
          .join("")}</div>
      </div>`,
    };
  }

  function journal() {
    return {
      title: "Journal",
      light: false,
      html: `<div class="page">
        <p class="eyebrow">Journal</p>
        <h1 style="font-size:clamp(3.4rem,7vw,6rem)">Notes, <em>coming soon</em>.</h1>
        <p class="lede">The wearing guides publish with the bottles. Titles are up. The pages are locked.</p>
        <div class="jgrid" style="margin-top:28px">${articles.map(journalCard).join("")}</div>
      </div>`,
    };
  }

  function article(slug) {
    const a = articles.find((item) => item.slug === slug);
    if (!a) return notFound();
    const more = articles.filter((item) => item.slug !== slug);
    return {
      title: a.title,
      light: true,
      html: `<div class="page article-hero">
        <p class="crumbs"><a href="#/journal">Journal</a> / ${esc(a.kicker)}</p>
        <p class="eyebrow" style="margin-top:18px">${esc(a.kicker)} · ${a.minutes} min read</p>
        <h1>${esc(a.title)}</h1>
        <p class="lede">${esc(a.dek)}</p>
        <p class="soon-mark">Coming soon</p>
        <p>This note drops with the perfume. No excerpt, no spoiler, no checkout hiding under it.</p>
        <button class="btn btn--ink" type="button" data-open-soon>Notify me when it lands</button>
        <div class="jgrid" style="margin-top:36px">${more.map(journalCard).join("")}</div>
      </div>`,
    };
  }

  function cartLines(cart) {
    if (!cart.length) {
      return `<div class="empty">
        <p class="eyebrow">Bag</p>
        <h1 style="font-size:clamp(3rem,7vw,5.5rem)">Nothing in here <em>yet</em>.</h1>
        <p class="lede">The sampler is the honest place to start.</p>
        <div class="row"><a class="btn" href="#/shop">Shop scents</a><a class="btn btn--ghost" href="#/scent/the-sampler">The Sampler · ${money(999)}</a></div>
      </div>`;
    }
    return cart
      .map((line) => {
        const p = findProduct(line.slug);
        return `<article class="cart-line">
          <a href="#/scent/${esc(p.slug)}" aria-label="${esc(p.name)}">${bottle(p, "sm")}</a>
          <div>
            <a href="#/scent/${esc(p.slug)}" style="text-decoration:none;font-family:var(--display);font-weight:800;font-size:1.25rem">${esc(p.name)}</a>
            <div class="muted">${esc(line.size)} · ${money(line.price)}</div>
            <div class="line-actions" style="margin-top:8px;display:flex;gap:8px;align-items:center">
              <div class="stepper">
                <button type="button" data-qty="-1" data-slug="${esc(line.slug)}" data-size="${esc(line.size)}" aria-label="Decrease ${esc(p.name)}">−</button>
                <span>${line.qty}</span>
                <button type="button" data-qty="1" data-slug="${esc(line.slug)}" data-size="${esc(line.size)}" aria-label="Increase ${esc(p.name)}">+</button>
              </div>
              <button type="button" class="btn btn--ghost" data-remove="1" data-slug="${esc(line.slug)}" data-size="${esc(line.size)}">Remove</button>
            </div>
          </div>
          <strong>${money(line.price * line.qty)}</strong>
        </article>`;
      })
      .join("");
  }

  function summaryBlock(cart) {
    const t = totals(cart);
    const pct = Math.min(100, Math.round((t.sub / brand.freeShip) * 100));
    return `<aside class="summary">
      <p class="eyebrow">Summary</p>
      <div class="shipbar" aria-hidden="true"><span style="width:${pct}%"></span></div>
      <p class="muted">${shipNote(t.sub)}</p>
      <div class="sum"><span>Subtotal</span><span>${money(t.sub)}</span></div>
      <div class="sum"><span>Shipping</span><span>${t.ship ? money(t.ship) : "Free"}</span></div>
      <div class="sum total"><span>To confirm</span><span>${money(t.total)}</span></div>
      <p class="fine">Nothing is charged here. You'll confirm UPI or cash on delivery over WhatsApp.</p>
      <a class="btn" href="#/checkout" style="width:100%;margin-top:8px">Checkout</a>
    </aside>`;
  }

  function cartPage() {
    const cart = readCart();
    return {
      title: "Bag",
      light: false,
      html: `<div class="page">
        <p class="eyebrow">Bag</p>
        <h1 style="font-size:clamp(3.2rem,7vw,5.6rem);margin-bottom:12px">Your <em>trail</em>.</h1>
        ${
          cart.length
            ? `<div class="cart-layout"><div>${cartLines(cart)}</div>${summaryBlock(cart)}</div>`
            : cartLines(cart)
        }
      </div>`,
    };
  }

  function checkout() {
    const cart = readCart();
    if (!cart.length && orderPlaced) return successPage(orderPlaced);
    if (!cart.length) {
      return {
        title: "Checkout",
        light: true,
        html: `<div class="page empty">
          <h1>Your bag is empty.</h1>
          <p><a class="btn btn--ink" href="#/shop">Back to scents</a></p>
        </div>`,
      };
    }
    const t = totals(cart);
    return {
      title: "Checkout",
      light: true,
      html: `<div class="page">
        <p class="eyebrow">Checkout</p>
        <h1 style="font-size:clamp(3rem,7vw,5.4rem)">Tell us where it <em>goes</em>.</h1>
        <p class="lede">This confirms a request. Payment happens on WhatsApp — UPI or cash on delivery. We don't take card details here.</p>
        <div class="check" style="margin-top:22px">
          <form id="checkout" novalidate>
            <label class="field"><span>Name</span><input name="name" autocomplete="name" required /><p class="err" data-err="name"></p></label>
            <label class="field"><span>Phone</span><input name="phone" inputmode="numeric" autocomplete="tel" placeholder="10-digit mobile" required /><p class="err" data-err="phone"></p></label>
            <div class="split">
              <label class="field"><span>City</span><input name="city" autocomplete="address-level2" required /><p class="err" data-err="city"></p></label>
              <label class="field"><span>Pincode</span><input name="pin" inputmode="numeric" autocomplete="postal-code" required /><p class="err" data-err="pin"></p></label>
            </div>
            <label class="field"><span>Address</span><textarea name="address" autocomplete="street-address" required></textarea><p class="err" data-err="address"></p></label>
            <fieldset class="pay">
              <legend>How do you want to pay once we confirm?</legend>
              <label><input type="radio" name="pay" value="UPI" checked /> UPI</label>
              <label><input type="radio" name="pay" value="Cash on delivery" /> Cash on delivery</label>
            </fieldset>
            <label class="field"><span>Note, if you want</span><textarea name="note" placeholder="Gift wrap, call before delivery…"></textarea></label>
            <button class="btn btn--ink" type="submit">Place request · ${money(t.total)}</button>
          </form>
          <aside class="summary">
            ${cart
              .map(
                (l) =>
                  `<div class="sum"><span>${esc(findProduct(l.slug).name)} × ${l.qty}<br><span class="fine">${esc(l.size)}</span></span><span>${money(l.price * l.qty)}</span></div>`
              )
              .join("")}
            <div class="sum"><span>Shipping</span><span>${t.ship ? money(t.ship) : "Free"}</span></div>
            <div class="sum total"><span>Total</span><span>${money(t.total)}</span></div>
          </aside>
        </div>
      </div>`,
    };
  }

  function orderText(order) {
    const lines = order.lines
      .map((l) => `${findProduct(l.slug).name} · ${l.size} × ${l.qty} · ${money(l.price * l.qty)}`)
      .join("\n");
    return [
      `Muscone order ${order.id}`,
      lines,
      `Shipping: ${order.totals.ship ? money(order.totals.ship) : "Free"}`,
      `Total: ${money(order.totals.total)}`,
      `Pay: ${order.pay}`,
      `${order.name} · ${order.phone}`,
      `${order.address}, ${order.city} ${order.pin}`,
      order.note ? `Note: ${order.note}` : "",
    ]
      .filter(Boolean)
      .join("\n");
  }

  function successPage(order) {
    return {
      title: "Request placed",
      light: true,
      html: `<div class="page success">
        <p class="eyebrow">Request ${esc(order.id)}</p>
        <h1>Locked in. <em>Not charged.</em></h1>
        <p class="lede">Send this on WhatsApp to confirm. We'll reply with UPI or a delivery window. Nothing was taken from your bank on this page.</p>
        <div class="orderbox">
          <pre style="white-space:pre-wrap;font-family:var(--sans);margin:0">${esc(orderText(order))}</pre>
        </div>
        <div class="row">
          <a class="btn btn--ink" id="wa" href="#" target="_blank" rel="noopener">Send on WhatsApp</a>
          <button class="btn btn--ghost" type="button" id="copy-order">Copy order</button>
          <a class="btn btn--ghost" href="#/shop">Keep browsing</a>
        </div>
      </div>`,
    };
  }

  function plainPage(title, kicker, body) {
    return {
      title,
      light: true,
      html: `<div class="page">
        <p class="eyebrow">${esc(kicker)}</p>
        <h1 style="font-size:clamp(3rem,7vw,5.4rem);max-width:12ch">${title}</h1>
        <div class="prose" style="margin-top:20px">${body}</div>
      </div>`,
    };
  }

  function shipping() {
    return plainPage(
      "Shipping & returns",
      "Care",
      `<p>We ship across India. Orders of ${money(brand.freeShip)} and above ship free. Under that, shipping is ${money(brand.shipFee)}.</p>
       <p>Placing a request on this site does not charge you. You confirm payment on WhatsApp, by UPI or cash on delivery, and we ship after that.</p>
       <p>Unopened bottles can come back within 7 days of delivery. Write to <a href="mailto:${esc(brand.email)}">${esc(brand.email)}</a> before you post anything. Sprayed fragrance can't be resold, so if you're unsure, start with The Sampler.</p>
       <p>Heat happens. If a bottle arrives damaged, photograph the box and the bottle the day it lands and we'll make it right.</p>`
    );
  }

  function privacy() {
    return plainPage(
      "Privacy",
      "House rules",
      `<p>Your bag lives in this browser (localStorage), not on a server. The drop-list email is saved on this device too, until a real mailing list exists.</p>
       <p>Checkout details are only turned into an order message you choose to send on WhatsApp or copy. We don't run ads, pixels, or a card form on this page.</p>
       <p>Questions: <a href="mailto:${esc(brand.email)}">${esc(brand.email)}</a>.</p>`
    );
  }

  function terms() {
    return plainPage(
      "Terms",
      "The fine print",
      `<p>Muscone is a new parfum house. Product names, prices, and policies on this site can change while the first drop is being finished. The price you confirm on WhatsApp is the price that counts.</p>
       <p>A checkout request is an offer to buy, not a completed payment. We can refuse an order we can't ship. You can cancel before it leaves.</p>
       <p>Fragrance is personal. Scent descriptions are a guide to mood and notes, not a promise that it will smell identical on every skin.</p>`
    );
  }

  function notFound() {
    return {
      title: "Lost",
      light: false,
      html: `<div class="page empty">
        <p class="eyebrow">404</p>
        <h1>This page <em>evaporated</em>.</h1>
        <p><a class="btn" href="#/shop">Back to the drop</a></p>
      </div>`,
    };
  }

  function locked(title, lede) {
    return {
      title: "Coming soon",
      light: false,
      html: `<div class="page soon-page">
        <p class="stamp stamp--inline" aria-hidden="true"><b>Drop</b><span>01</span></p>
        <p class="eyebrow">Coming soon</p>
        <h1 class="manifesto">${title}</h1>
        <p class="lede">${lede}</p>
        <div class="row" style="margin-top:18px">
          <button class="btn" type="button" data-open-soon>Notify me</button>
          <a class="btn btn--ghost" href="#/shop">Preview the scents</a>
        </div>
      </div>`,
    };
  }

  function renderRoute(parts) {
    const [a, b] = parts;
    if (!a) return home();
    if (a === "shop") return shop();
    if (a === "scent") return productPage(b);
    if (a === "story") return story();
    if (a === "journal" && !b) return journal();
    if (a === "journal") return article(b);
    if (a === "cart") return locked("The bag is <em>locked</em>.", "Nothing is for sale yet. When Drop 01 opens, this is where a bottle will wait for you.");
    if (a === "checkout") return locked("Checkout is <em>coming soon</em>.", "No UPI, no cash on delivery, no charge. Payment shows up with the bottles.");
    if (a === "shipping" || a === "terms" || a === "privacy") return locked("The fine print is <em>coming soon</em>.", "Shipping, returns, and the full policy publish with the drop.");
    return notFound();
  }

  function setNav(parts) {
    const key = parts[0] === "scent" ? "shop" : parts[0] || "";
    document.querySelectorAll("[data-nav]").forEach((el) => {
      el.classList.toggle("is-active", el.dataset.nav === key);
    });
  }

  function closeMenu() {
    nav.classList.remove("is-menu");
    burger.setAttribute("aria-expanded", "false");
    burger.setAttribute("aria-label", "Open menu");
  }

  function observe() {
    if (io) io.disconnect();
    const nodes = view.querySelectorAll(".reveal");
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
      { threshold: 0.14, rootMargin: "0px 0px -8% 0px" }
    );
    nodes.forEach((n) => io.observe(n));
  }

  function bindTilt() {
    if (reduceMotion || window.matchMedia("(pointer: coarse)").matches) return;
    view.querySelectorAll("[data-tilt]").forEach((stage) => {
      const target = stage.querySelector(".tilt");
      if (!target) return;
      stage.addEventListener("pointermove", (e) => {
        const r = stage.getBoundingClientRect();
        const px = (e.clientX - r.left) / r.width - 0.5;
        const py = (e.clientY - r.top) / r.height - 0.5;
        target.style.transform = `rotateY(${px * 18}deg) rotateX(${-py * 12}deg)`;
      });
      stage.addEventListener("pointerleave", () => {
        target.style.transform = "";
      });
    });
  }

  function bindSuccess() {
    const wa = document.getElementById("wa");
    const copy = document.getElementById("copy-order");
    if (!orderPlaced || (!wa && !copy)) return;
    const text = orderText(orderPlaced);
    if (wa) wa.href = "https://api.whatsapp.com/send?text=" + encodeURIComponent(text);
    if (copy) {
      copy.addEventListener("click", async () => {
        try {
          await navigator.clipboard.writeText(text);
          toast("Order copied.");
        } catch (e) {
          toast("Select the order text and copy it.");
        }
      });
    }
  }

  function route(opts) {
    const parts = parse();
    const page = renderRoute(parts);
    document.body.classList.toggle("is-light", !!page.light);
    document.title = page.title + " — MUSCONE";
    view.innerHTML = page.html;
    view.classList.remove("is-enter");
    void view.offsetWidth;
    view.classList.add("is-enter");
    setNav(parts);
    if (!opts || opts.scroll !== false) window.scrollTo({ top: 0, left: 0, behavior: "instant" });
    observe();
    bindTilt();
    bindSuccess();
    window.dispatchEvent(new CustomEvent("muscone:route", { detail: { parts } }));
  }

  function recommend(picks) {
    const tags = picks.flat();
    let best = null;
    let score = -1;
    products.forEach((p) => {
      if (p.mood === "Kit") return;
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
      quizBody.innerHTML = `<p class="eyebrow">Start here</p>
        <div style="display:flex;gap:18px;align-items:center;margin:10px 0 16px">
          ${bottle(p)}
          <div>
            <h2 style="font-size:clamp(2.4rem,6vw,3.6rem)">${esc(p.name)}</h2>
            <p class="muted" style="color:#c9c2b8">${esc(p.tagline)}</p>
          </div>
        </div>
        <p>${esc(p.story)}</p>
        <div class="row" style="margin-top:16px">
          <p class="soon-mark" style="font-size:2.4rem;margin:8px 0">Coming soon</p>
          <button class="btn" type="button" data-open-soon data-scent="${esc(p.name)}">Notify me</button>
          <a class="btn btn--ghost" href="#/scent/${esc(p.slug)}">Peek ${esc(p.name)}</a>
          <button class="btn btn--ghost" type="button" data-quiz-restart>Retake</button>
        </div>`;
      return;
    }
    const q = quiz[quizStep];
    quizBody.innerHTML = `<p class="eyebrow">0${quizStep + 1} / 0${quiz.length}</p>
      <h2>${esc(q.q)}</h2>
      ${q.options
        .map(
          (opt, i) =>
            `<button type="button" class="qopt" data-quiz-opt="${i}">${esc(opt.t)}</button>`
        )
        .join("")}
      ${quizStep ? `<p style="margin-top:14px"><button type="button" class="btn btn--ghost" data-quiz-back>Back</button></p>` : ""}`;
  }

  function openSoon(name) {
    closeMenu();
    if (quizEl.open) quizEl.close();
    const copy = document.getElementById("soon-copy");
    const joined = localStorage.getItem(LIST_KEY);
    if (copy) {
      copy.textContent = joined
        ? `You're on the list as ${joined}. ${name ? name + " is" : "Everything is"} still coming soon.`
        : name
          ? `${name} isn't for sale yet. Leave a phone or email and you'll hear first.`
          : "The bottles, the prices, the checkout — all of it opens together. Leave a way to reach you.";
    }
    if (soonEl && typeof soonEl.showModal === "function") soonEl.showModal();
  }

  function openQuiz() {
    closeMenu();
    quizStep = 0;
    quizPicks = [];
    paintQuiz();
    if (typeof quizEl.showModal === "function") quizEl.showModal();
    else quizEl.setAttribute("open", "");
  }

  function fieldError(form, name, message) {
    const el = form.querySelector(`[data-err="${name}"]`);
    if (el) el.textContent = message || "";
    const input = form.elements[name];
    if (input) input.setAttribute("aria-invalid", message ? "true" : "false");
  }

  document.addEventListener("click", (e) => {
    const filter = e.target.closest("[data-filter]");
    if (filter) {
      shopMood = filter.dataset.filter;
      paintShop();
      return;
    }

    const rail = e.target.closest("[data-rail]");
    if (rail) {
      const scroller = document.getElementById("rail");
      if (scroller) scroller.scrollBy({ left: Number(rail.dataset.rail) * 320, behavior: reduceMotion ? "auto" : "smooth" });
      return;
    }

    const pick = e.target.closest("[data-pick-size]");
    if (pick) {
      const slug = pick.dataset.pickSize;
      const p = findProduct(slug);
      const size = p.sizes.find((s) => s.label === pick.dataset.size);
      document.querySelectorAll(`[data-pick-size="${CSS.escape(slug)}"]`).forEach((btn) => {
        btn.classList.toggle("is-on", btn === pick);
      });
      const add = document.querySelector(`[data-add="${CSS.escape(slug)}"]`);
      if (add) add.dataset.size = size.label;
      const priceEl = document.getElementById("pdp-price");
      const compareEl = document.getElementById("pdp-compare");
      if (priceEl) {
        priceEl.innerHTML = `${money(size.price)} <span class="strike" id="pdp-compare"${size.compareAt ? "" : " hidden"}>${size.compareAt ? money(size.compareAt) : ""}</span>`;
      }
      const sizeNow = document.getElementById("size-now");
      if (sizeNow) sizeNow.textContent = size.label;
      if (compareEl && !priceEl) {
        compareEl.hidden = !size.compareAt;
        compareEl.textContent = size.compareAt ? money(size.compareAt) : "";
      }
      return;
    }

    const local = e.target.closest("[data-local-qty]");
    if (local) {
      const el = document.getElementById("local-qty");
      const n = Math.max(1, Math.min(5, Number(el.textContent) + Number(local.dataset.localQty)));
      el.textContent = String(n);
      return;
    }

    const add = e.target.closest("[data-add]");
    if (add) {
      const qty = Number(document.getElementById("local-qty")?.textContent || 1);
      const picked = document.querySelector(`[data-pick-size="${CSS.escape(add.dataset.add)}"].is-on`);
      addToCart(add.dataset.add, picked?.dataset.size || add.dataset.size, qty, e);
      return;
    }

    const qty = e.target.closest("[data-qty]");
    if (qty) {
      const cart = readCart();
      const line = cart.find((l) => l.slug === qty.dataset.slug && l.size === qty.dataset.size);
      if (line) setQty(line.slug, line.size, line.qty + Number(qty.dataset.qty));
      return;
    }

    const remove = e.target.closest("[data-remove]");
    if (remove) {
      setQty(remove.dataset.slug, remove.dataset.size, 0);
      return;
    }

    if (e.target.closest("[data-open-soon]")) {
      openSoon(e.target.closest("[data-open-soon]").dataset.scent || "");
      return;
    }
    if (e.target.closest("[data-close-soon]")) {
      soonEl.close();
      return;
    }
    if (e.target.closest("[data-open-quiz]")) {
      openQuiz();
      return;
    }
    if (e.target.closest("[data-close-quiz]")) {
      quizEl.close();
      return;
    }
    const opt = e.target.closest("[data-quiz-opt]");
    if (opt) {
      quizPicks[quizStep] = quiz[quizStep].options[Number(opt.dataset.quizOpt)].tags;
      quizStep += 1;
      paintQuiz();
      return;
    }
    if (e.target.closest("[data-quiz-back]")) {
      quizStep = Math.max(0, quizStep - 1);
      paintQuiz();
      return;
    }
    if (e.target.closest("[data-quiz-restart]")) {
      quizStep = 0;
      quizPicks = [];
      paintQuiz();
    }
  });

  document.addEventListener("input", (e) => {
    if (e.target.id === "q") {
      shopQuery = e.target.value;
      paintShop();
    }
  });

  document.addEventListener("change", (e) => {
    if (e.target.id === "sort") {
      shopSort = e.target.value;
      paintShop();
    }
  });

  document.addEventListener("submit", (e) => {
    if (e.target.id === "soon-form") {
      e.preventDefault();
      const contact = new FormData(e.target).get("contact").toString().trim();
      const digits = contact.replace(/[\s-]/g, "").replace(/^\+91/, "");
      const email = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact);
      const phone = /^[6-9]\d{9}$/.test(digits);
      if (!email && !phone) {
        toast("Use a 10-digit mobile or an email.");
        return;
      }
      localStorage.setItem(LIST_KEY, contact);
      toast("You're on the list.");
      const note = document.getElementById("soon-note");
      if (note) note.textContent = "Saved on this device. The drop is still coming soon.";
      return;
    }

    if (e.target.id === "news") {
      e.preventDefault();
      const email = new FormData(e.target).get("email").toString().trim();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        toast("That email looks off.");
        return;
      }
      localStorage.setItem(LIST_KEY, email);
      toast("You're on the list.");
      if (parse()[0] == null || !parse()[0]) route({ scroll: false });
      return;
    }

    if (e.target.id === "checkout") {
      e.preventDefault();
      const form = e.target;
      const get = (name) => form.elements[name].value.trim();
      const name = get("name");
      let phone = get("phone").replace(/[\s-]/g, "");
      if (phone.startsWith("+91")) phone = phone.slice(3);
      else if (phone.startsWith("91") && phone.length === 12) phone = phone.slice(2);
      const city = get("city");
      const pin = get("pin").replace(/\s+/g, "");
      const address = get("address");
      let ok = true;
      const check = (field, good, message) => {
        fieldError(form, field, good ? "" : message);
        if (!good) ok = false;
      };
      check("name", name.length >= 2, "Add the name we should put on the box.");
      check("phone", /^[6-9]\d{9}$/.test(phone), "Use a 10-digit Indian mobile, starting 6–9.");
      check("city", city.length >= 2, "Which city?");
      check("pin", /^\d{6}$/.test(pin), "Pincode should be 6 digits.");
      check("address", address.length >= 8, "Add a full address we can actually ship to.");
      if (!ok) {
        toast("Fix the highlighted bits.");
        return;
      }
      const cart = readCart();
      if (!cart.length) return;
      orderPlaced = {
        id: "MC" + Math.floor(10000 + Math.random() * 89999),
        name,
        phone,
        city,
        pin,
        address,
        note: get("note"),
        pay: new FormData(form).get("pay"),
        lines: cart,
        totals: totals(cart),
      };
      localStorage.setItem(CART_KEY, JSON.stringify([]));
      updateBagCount(true);
      route();
    }
  });

  burger.addEventListener("click", () => {
    const open = nav.classList.toggle("is-menu");
    burger.setAttribute("aria-expanded", open ? "true" : "false");
    burger.setAttribute("aria-label", open ? "Close menu" : "Open menu");
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") closeMenu();
  });

  window.addEventListener("hashchange", () => {
    closeMenu();
    if (quizEl.open) quizEl.close();
    if (soonEl && soonEl.open) soonEl.close();
    route();
  });

  window.addEventListener("resize", () => {
    if (window.innerWidth > 860) closeMenu();
  });

  if (cursor && window.matchMedia("(pointer: fine)").matches) {
    let x = -100;
    let y = -100;
    let tx = x;
    let ty = y;
    document.addEventListener("pointermove", (e) => {
      tx = e.clientX;
      ty = e.clientY;
      const hot = e.target.closest("a, button");
      cursor.style.width = hot ? "28px" : "10px";
      cursor.style.height = hot ? "28px" : "10px";
      cursor.style.marginLeft = hot ? "-14px" : "-5px";
      cursor.style.marginTop = hot ? "-14px" : "-5px";
    });
    const loop = () => {
      x += (tx - x) * 0.2;
      y += (ty - y) * 0.2;
      cursor.style.transform = `translate(${x}px, ${y}px)`;
      requestAnimationFrame(loop);
    };
    if (!reduceMotion) loop();
    else cursor.style.display = "none";
  }

  function mountFooter() {
    document.getElementById("foot-scents").innerHTML = products
      .map((p) => `<a href="#/scent/${esc(p.slug)}">${esc(p.name)}</a>`)
      .join("");
    document.getElementById("foot-journal").innerHTML = articles
      .map((a) => `<a href="#/journal/${esc(a.slug)}">${esc(a.title)}</a>`)
      .join("");
  }

  function boot() {
    try {
      mountFooter();
      updateBagCount(false);
      route();
    } finally {
      setTimeout(() => {
        document.getElementById("loader")?.classList.add("is-done");
        document.body.classList.add("is-ready");
      }, 900);
    }
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();

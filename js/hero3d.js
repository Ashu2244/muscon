const data = window.MUSCON;
const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

let stage = null;

function product(slug) {
  return data.products.find((p) => p.slug === slug) || data.products[0];
}

function rgb(hex) {
  const n = parseInt(hex.replace("#", ""), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/* Lens droplets live on a 2D canvas over the whole screen. */
const lens = (() => {
  const canvas = document.createElement("canvas");
  canvas.className = "lens";
  canvas.setAttribute("aria-hidden", "true");
  document.body.appendChild(canvas);
  const g = canvas.getContext("2d");
  const flash = document.createElement("div");
  flash.className = "mist-flash";
  flash.setAttribute("aria-hidden", "true");
  document.body.appendChild(flash);
  let drops = [];
  let running = false;
  let dpr = 1;

  function size() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = innerWidth * dpr;
    canvas.height = innerHeight * dpr;
  }
  size();
  window.addEventListener("resize", size);

  function drawDrop(d) {
    const a = Math.min(1, d.life / 0.6) * d.alpha;
    const { x, y, r } = d;
    g.save();
    g.globalAlpha = a;
    const body = g.createRadialGradient(x - r * 0.3, y - r * 0.35, r * 0.1, x, y, r);
    body.addColorStop(0, "rgba(255,255,255,.22)");
    body.addColorStop(0.55, `rgba(${d.tint},.12)`);
    body.addColorStop(0.85, "rgba(0,0,0,.22)");
    body.addColorStop(1, "rgba(255,255,255,.35)");
    g.fillStyle = body;
    g.beginPath();
    g.ellipse(x, y, r, r * d.squash, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = "rgba(255,255,255,.9)";
    g.beginPath();
    g.ellipse(x - r * 0.35, y - r * 0.4, r * 0.22, r * 0.14, -0.6, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = "rgba(255,255,255,.35)";
    g.beginPath();
    g.ellipse(x + r * 0.32, y + r * 0.42, r * 0.18, r * 0.08, 0.5, 0, Math.PI * 2);
    g.fill();
    g.restore();
  }

  function tick() {
    g.clearRect(0, 0, canvas.width, canvas.height);
    g.save();
    g.scale(dpr, dpr);
    const next = [];
    for (const d of drops) {
      d.life -= 1 / 60;
      if (d.delay > 0) {
        d.delay -= 1 / 60;
        next.push(d);
        continue;
      }
      if (d.slides && d.life < d.maxLife - 0.5) {
        d.vy = Math.min(d.vy + 0.05, 3.2);
        d.y += d.vy;
        d.x += Math.sin(d.y / 18) * 0.25;
        if (Math.random() < 0.06) {
          next.push({ x: d.x, y: d.y - d.r, r: d.r * 0.22, squash: 1, life: 0.9, maxLife: 0.9, alpha: 0.45, tint: d.tint, delay: 0 });
        }
      }
      if (d.life > 0 && d.y < innerHeight + 40) {
        drawDrop(d);
        next.push(d);
      }
    }
    g.restore();
    drops = next;
    if (drops.length) requestAnimationFrame(tick);
    else running = false;
  }

  function burst(cx, cy, color) {
    const tint = rgb(color).join(",");
    flash.style.setProperty("--x", `${cx}px`);
    flash.style.setProperty("--y", `${cy}px`);
    flash.style.setProperty("--tint", color);
    flash.classList.remove("is-on");
    void flash.offsetWidth;
    flash.classList.add("is-on");
    const n = innerWidth < 700 ? 34 : 60;
    for (let i = 0; i < n; i++) {
      const ang = Math.random() * Math.PI * 2;
      const dist = Math.pow(Math.random(), 0.65) * Math.max(innerWidth, innerHeight) * 0.62;
      const r = Math.random() < 0.18 ? 9 + Math.random() * 14 : 2 + Math.random() * 7;
      const life = 2.6 + Math.random() * 2.2;
      drops.push({
        x: cx + Math.cos(ang) * dist,
        y: cy + Math.sin(ang) * dist * 0.75,
        r,
        squash: 0.82 + Math.random() * 0.3,
        vy: 0,
        slides: r > 9,
        life,
        maxLife: life,
        alpha: 0.95,
        tint,
        delay: (dist / 1400) * 0.6,
      });
    }
    if (!running) {
      running = true;
      requestAnimationFrame(tick);
    }
  }

  return { burst };
})();

function mount(el) {
  let p = product(el.dataset.scent || "main-character");
  const root = el.closest(".stage3d");
  el.innerHTML = `
    <div class="turn">
      <div class="turn__card">
        <img class="turn__img" src="images/${p.slug}.jpg" alt="${p.name} eau de parfum bottle" draggable="false" />
        <span class="turn__shine" aria-hidden="true"></span>
      </div>
      <span class="turn__floor" aria-hidden="true"></span>
    </div>
    <canvas class="mist" aria-hidden="true"></canvas>`;
  const card = el.querySelector(".turn__card");
  const img = el.querySelector(".turn__img");
  const mistCv = el.querySelector(".mist");
  const mg = mistCv.getContext("2d");

  let angle = 0;
  let dragging = false;
  let dragX = 0;
  let dragAngle = 0;
  let spin = 0;
  let pressed = 0;
  let t0 = performance.now();
  let swapping = false;
  let spraying = false;
  let parts = [];

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    mistCv.width = el.clientWidth * dpr;
    mistCv.height = el.clientHeight * dpr;
    mg.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  const ro = new ResizeObserver(resize);
  ro.observe(el);
  resize();

  function nozzle() {
    const r = img.getBoundingClientRect();
    const host = el.getBoundingClientRect();
    return {
      x: r.left - host.left + r.width * 0.5,
      y: r.top - host.top + r.height * 0.14,
      sx: r.left + r.width * 0.5,
      sy: r.top + r.height * 0.14,
    };
  }

  function emit(n) {
    const o = nozzle();
    const [cr, cg, cb] = rgb(p.color);
    for (let i = 0; i < n; i++) {
      const a = -Math.PI / 2 + (Math.random() - 0.5) * 1.9;
      const s = 2 + Math.random() * 7;
      parts.push({
        x: o.x + (Math.random() - 0.5) * 6,
        y: o.y,
        vx: Math.cos(a) * s * 1.3,
        vy: Math.sin(a) * s,
        r: 6 + Math.random() * 18,
        life: 1,
        c: `${Math.round(200 + cr * 0.2)},${Math.round(200 + cg * 0.2)},${Math.round(200 + cb * 0.2)}`,
      });
    }
  }

  function drawMist() {
    mg.clearRect(0, 0, el.clientWidth, el.clientHeight);
    if (!parts.length) return;
    mg.globalCompositeOperation = "lighter";
    const next = [];
    for (const q of parts) {
      q.vx *= 0.955;
      q.vy = q.vy * 0.955 - 0.02;
      q.x += q.vx;
      q.y += q.vy;
      q.r += 0.9;
      q.life -= 0.014;
      if (q.life <= 0) continue;
      const grd = mg.createRadialGradient(q.x, q.y, 0, q.x, q.y, q.r);
      grd.addColorStop(0, `rgba(${q.c},${0.085 * q.life})`);
      grd.addColorStop(1, `rgba(${q.c},0)`);
      mg.fillStyle = grd;
      mg.beginPath();
      mg.arc(q.x, q.y, q.r, 0, Math.PI * 2);
      mg.fill();
      next.push(q);
    }
    mg.globalCompositeOperation = "source-over";
    parts = next;
  }

  function spray() {
    if (spraying) return;
    spraying = true;
    pressed = 1;
    el.classList.add("is-spraying");
    setTimeout(() => {
      if (!reduceMotion) {
        emit(140);
        setTimeout(() => emit(90), 110);
      }
      const o = nozzle();
      lens.burst(o.sx, o.sy, p.color);
    }, 160);
    setTimeout(() => {
      spraying = false;
      el.classList.remove("is-spraying");
    }, 1800);
  }

  function setScent(slug) {
    const next = product(slug);
    if (next.slug === p.slug || swapping) return;
    p = next;
    if (root) root.style.setProperty("--liquid", p.color);
    if (reduceMotion) {
      img.src = `images/${p.slug}.jpg`;
      img.alt = `${p.name} eau de parfum bottle`;
      return;
    }
    swapping = true;
    spin = 1;
    const pre = new Image();
    pre.src = `images/${p.slug}.jpg`;
    setTimeout(() => {
      img.src = pre.src;
      img.alt = `${p.name} eau de parfum bottle`;
    }, 260);
    setTimeout(() => (swapping = false), 620);
  }

  el.addEventListener("pointerdown", (e) => {
    dragging = true;
    dragX = e.clientX;
    dragAngle = angle;
    el.setPointerCapture(e.pointerId);
    el.dataset.downX = e.clientX;
    el.dataset.downT = performance.now();
  });
  el.addEventListener("pointermove", (e) => {
    if (!dragging) return;
    angle = Math.max(-55, Math.min(55, dragAngle + (e.clientX - dragX) * 0.35));
  });
  el.addEventListener("pointerup", (e) => {
    dragging = false;
    const moved = Math.abs(e.clientX - Number(el.dataset.downX));
    if (moved < 6 && performance.now() - Number(el.dataset.downT) < 400) spray();
    t0 = performance.now() - Math.asin(Math.max(-1, Math.min(1, angle / 28))) * 1400;
  });

  let visible = true;
  const io = new IntersectionObserver(([en]) => (visible = en.isIntersecting), { threshold: 0.01 });
  io.observe(el);

  let raf = 0;
  function frame(now) {
    raf = requestAnimationFrame(frame);
    if (!visible && !parts.length) return;
    if (!dragging && !reduceMotion) angle = Math.sin((now - t0) / 1400) * 28;

    let swing = 0;
    if (spin > 0) {
      spin = Math.max(0, spin - 1 / 36);
      swing = (1 - spin) * 360;
    }
    pressed *= 0.88;
    const float = reduceMotion ? 0 : Math.sin(now / 900) * 8;
    const scale = 1 - pressed * 0.04;
    card.style.transform = `translateY(${float}px) rotateY(${angle + swing}deg) scale(${scale})`;
    const light = 50 + angle * 1.6;
    card.style.setProperty("--shine", `${light}%`);
    const blur = spin > 0 ? Math.sin(spin * Math.PI) * 4 : 0;
    img.style.filter = blur ? `blur(${blur}px) brightness(${1 + blur * 0.08})` : "";
    drawMist();
  }
  raf = requestAnimationFrame(frame);

  el.classList.add("is-live");

  return {
    el,
    spray,
    setScent,
    dispose() {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
    },
  };
}

function sync() {
  const el = document.getElementById("hero3d");
  if (stage && stage.el !== el) {
    stage.dispose();
    stage = null;
  }
  if (el && !stage) stage = mount(el);
}

document.addEventListener("click", (e) => {
  const dot = e.target.closest("[data-scent3d]");
  if (dot) {
    document.querySelectorAll("[data-scent3d]").forEach((b) => b.classList.toggle("is-on", b === dot));
    const name = document.getElementById("hero3d-name");
    const p = product(dot.dataset.scent3d);
    if (name) {
      name.textContent = p.name;
      name.classList.remove("is-swap");
      void name.offsetWidth;
      name.classList.add("is-swap");
    }
    if (stage) stage.setScent(dot.dataset.scent3d);
    return;
  }
  if (e.target.closest("[data-spray]") && stage) stage.spray();
});

window.addEventListener("muscone:route", sync);
sync();

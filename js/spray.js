(function () {
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function rgb(hex) {
    const n = parseInt(String(hex || "#ffffff").replace("#", ""), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }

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
  let mist = [];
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

  function drawMist() {
    g.globalCompositeOperation = "lighter";
    const next = [];
    for (const q of mist) {
      q.vx *= 0.955;
      q.vy = q.vy * 0.955 - 0.02;
      q.x += q.vx;
      q.y += q.vy;
      q.r += 0.9;
      q.life -= 0.014;
      if (q.life <= 0) continue;
      const grd = g.createRadialGradient(q.x, q.y, 0, q.x, q.y, q.r);
      grd.addColorStop(0, `rgba(${q.c},${0.085 * q.life})`);
      grd.addColorStop(1, `rgba(${q.c},0)`);
      g.fillStyle = grd;
      g.beginPath();
      g.arc(q.x, q.y, q.r, 0, Math.PI * 2);
      g.fill();
      next.push(q);
    }
    g.globalCompositeOperation = "source-over";
    mist = next;
  }

  function tick() {
    g.clearRect(0, 0, canvas.width, canvas.height);
    g.save();
    g.scale(dpr, dpr);
    drawMist();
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
    if (drops.length || mist.length) requestAnimationFrame(tick);
    else running = false;
  }

  function start() {
    if (!running) {
      running = true;
      requestAnimationFrame(tick);
    }
  }

  function emitMist(x, y, color, n) {
    const [cr, cg, cb] = rgb(color);
    const c = `${Math.round(200 + cr * 0.2)},${Math.round(200 + cg * 0.2)},${Math.round(200 + cb * 0.2)}`;
    for (let i = 0; i < n; i++) {
      const a = -Math.PI / 2 + (Math.random() - 0.5) * 1.9;
      const s = 2 + Math.random() * 7;
      mist.push({ x: x + (Math.random() - 0.5) * 6, y, vx: Math.cos(a) * s * 1.3, vy: Math.sin(a) * s, r: 6 + Math.random() * 18, life: 1, c });
    }
    start();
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
    start();
  }

  function spray(target, color) {
    const r = target.getBoundingClientRect();
    const x = r.left + r.width / 2;
    const y = r.top + r.height * Number(target.dataset.nozzle || 0.18);
    target.classList.remove("is-spraying");
    void target.offsetWidth;
    target.classList.add("is-spraying");
    setTimeout(() => {
      if (!reduceMotion) {
        emitMist(x, y, color, 140);
        setTimeout(() => emitMist(x, y, color, 90), 110);
      }
      burst(x, y, color);
    }, 160);
  }

  document.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-spray]");
    if (!btn) return;
    const target = document.querySelector(btn.dataset.spray) || btn;
    spray(target, btn.dataset.color);
  });

  window.MusconeSpray = spray;
})();

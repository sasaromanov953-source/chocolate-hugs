(() => {
  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  // The shareable preview embeds its images in the page; the real site loads them as files.
  const ASSETS = window.EMBEDDED_ASSETS || {};
  const asset = (path) => ASSETS[path] || path;
  const EMBEDDED_FRAMES = window.EMBEDDED_FRAMES || null;

  /* ---------- Hero: frames scrubbed by scroll ---------- */
  // Works whether the window, the body or an embedding frame does the scrolling:
  // progress is read from the hero's position every animation frame.
  // If the page cannot scroll on its own (an auto-height embed), the frames play by themselves.
  const FRAME_COUNT = EMBEDDED_FRAMES ? EMBEDDED_FRAMES.d.length : 241;
  const hero = document.getElementById("hero");
  const canvas = hero.querySelector(".hero-canvas");
  const ctx = canvas.getContext("2d");
  const beats = [...hero.querySelectorAll(".beat")];
  const header = document.querySelector(".site-header");
  const BG = "#edc3d0";
  let set = null, frames = [], current = 0, target = 0, needsDraw = true, lastP = -1;
  let auto = false, autoStart = 0, heroVisible = true;

  const pad = (n) => String(n).padStart(3, "0");
  const portrait = () => canvas.clientWidth / Math.max(1, canvas.clientHeight) < 1;

  function loadSet(name) {
    if (set === name) return;
    set = name;
    frames = new Array(FRAME_COUNT);
    const order = [0];
    for (const step of [8, 4, 2, 1])
      for (let i = 0; i < FRAME_COUNT; i += step) if (!order.includes(i)) order.push(i);
    let next = 0;
    const worker = () => {
      if (next >= order.length || set !== name) return;
      const i = order[next++];
      const img = new Image();
      img.onload = () => { if (set === name) { frames[i] = img; needsDraw = true; } worker(); };
      img.onerror = worker;
      img.src = EMBEDDED_FRAMES ? EMBEDDED_FRAMES[name][i] : `assets/hero/${name}/${pad(i)}.webp`;
    };
    for (let k = 0; k < 6; k++) worker();
  }

  function nearestFrame(i) {
    for (let d = 0; d < FRAME_COUNT; d++) {
      if (frames[i - d]) return frames[i - d];
      if (frames[i + d]) return frames[i + d];
    }
    return null;
  }

  function sizeCanvas() {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    const w = Math.round(canvas.clientWidth * dpr), h = Math.round(canvas.clientHeight * dpr);
    if (!w || !h) return;
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    loadSet(portrait() ? "m" : "d");
    needsDraw = true;
  }

  function draw() {
    const img = nearestFrame(Math.round(current));
    if (!img || !canvas.width) return;
    const W = canvas.width, H = canvas.height;
    const iw = img.naturalWidth, ih = img.naturalHeight;
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.fillStyle = BG;
    ctx.fillRect(0, 0, W, H);
    if (set === "d") {
      const s = Math.max(W / iw, H / ih);
      const dw = iw * s, dh = ih * s;
      const x = clamp(W / 2 - dw * 0.64, W - dw, 0);
      ctx.drawImage(img, x, (H - dh) / 2, dw, dh);
    } else {
      const s = Math.max(W / iw, (H * 0.5) / ih);
      const dw = iw * s, dh = ih * s;
      const y = H - dh - H * 0.07;
      ctx.drawImage(img, (W - dw) / 2, y, dw, dh);
      const g = ctx.createLinearGradient(0, y, 0, y + dh * 0.22);
      g.addColorStop(0, BG); g.addColorStop(1, "rgba(237,195,208,0)");
      ctx.fillStyle = g; ctx.fillRect(0, y - 1, W, dh * 0.22);
    }
    hero.classList.add("drawn");
  }

  function updateBeats(p) {
    const f = 0.05;
    for (const b of beats) {
      const from = +b.dataset.from, to = +b.dataset.to;
      const fin = from === 0 ? 1 : clamp((p - from) / f);
      const o = Math.min(fin, to >= 1 ? 1 : clamp((to - p) / f)); // the last beat stays once the video has ended
      b.style.opacity = o;
      b.style.transform = reduceMotion ? "" : `translateY(${(1 - o) * (p < from + f ? 18 : -18)}px)`;
      b.classList.toggle("on", o > 0.5);
    }
  }

  function checkMode() {
    // An embed that grows to fit the page makes the viewport far taller than the screen.
    const tooTall = innerHeight > (screen.height || 1000) * 1.4;
    if (tooTall !== auto) {
      auto = tooTall;
      document.documentElement.classList.toggle("hero-auto", auto);
      autoStart = performance.now();
      sizeCanvas();
    }
  }

  function scrollProgress() {
    const r = hero.getBoundingClientRect();
    const run = r.height - canvas.clientHeight;
    return run > 0 ? clamp(-r.top / run) : 0;
  }

  function loop(now) {
    let p;
    if (auto) {
      // play 8 s, hold the box for 2 s, start again
      const t = heroVisible ? ((now - autoStart) % 10000) / 8000 : 0;
      p = reduceMotion ? 1 : clamp(t);
    } else {
      p = scrollProgress();
    }
    target = p * (FRAME_COUNT - 1);
    if (p !== lastP) { updateBeats(p); lastP = p; }
    const diff = target - current;
    if (diff) { current = auto || reduceMotion || Math.abs(diff) < 0.3 ? target : current + diff * 0.22; needsDraw = true; }
    if (needsDraw) { needsDraw = false; draw(); }
    header.classList.toggle("solid", hero.getBoundingClientRect().bottom < 80);
    requestAnimationFrame(loop);
  }

  if ("ResizeObserver" in window) new ResizeObserver(sizeCanvas).observe(canvas);
  if ("IntersectionObserver" in window)
    new IntersectionObserver(([e]) => { heroVisible = e.isIntersecting; if (heroVisible && auto) autoStart = performance.now(); }).observe(hero);
  addEventListener("resize", () => { checkMode(); sizeCanvas(); });
  checkMode();
  sizeCanvas();
  updateBeats(0);
  requestAnimationFrame(loop);

  /* ---------- Cart: the order goes to Дарья in Telegram as a ready message ---------- */
  const TG = "dashuly_fet"; // her personal chat; @choko_dasha is the group
  const cart = (() => {
    const KEY = "ch-cart";
    let lines = [];
    try { lines = JSON.parse(localStorage.getItem(KEY)) || []; } catch (e) { lines = []; }
    const fab = document.getElementById("cart-fab");
    const panel = document.getElementById("cart");
    const body = panel.querySelector(".cart-lines");
    const total = panel.querySelector(".cart-total b");
    const form = panel.querySelector("form");
    const toast = document.getElementById("toast");
    const money = (n) => n.toLocaleString("ru-RU") + " ₽";
    const sum = () => lines.reduce((a, l) => a + (l.price || 0) * l.qty, 0);
    const unpriced = () => lines.some((l) => l.price == null);
    const lineSum = (l) => l.price == null ? "цену уточнит Дарья" : money(l.price * l.qty);
    const totalText = () => money(sum()) + (unpriced() ? " + позиции с ценой по запросу" : "");
    const count = () => lines.reduce((a, l) => a + l.qty, 0);
    let toastTimer;
    const say = (t) => {
      const host = document.querySelector("dialog[open]") || document.body; // a modal dialog hides everything outside it
      if (toast.parentNode !== host) host.append(toast);
      toast.textContent = t; toast.classList.add("show");
      clearTimeout(toastTimer); toastTimer = setTimeout(() => toast.classList.remove("show"), 2600);
    };
    function save() { try { localStorage.setItem(KEY, JSON.stringify(lines)); } catch (e) {} }
    function render() {
      document.dispatchEvent(new CustomEvent("cart:change"));
      const c = count();
      fab.hidden = c === 0;
      fab.querySelector(".cart-count").textContent = c;
      body.innerHTML = lines.length ? lines.map((l, k) => `
        <li><span class="cart-name">${l.name}</span>
          <span class="qty"><button type="button" data-q="-1" data-k="${k}" aria-label="Меньше">−</button><b>${l.qty}</b><button type="button" data-q="1" data-k="${k}" aria-label="Больше">+</button></span>
          <span class="cart-sum">${lineSum(l)}</span></li>`).join("")
        : `<li class="cart-empty">Корзина пуста. Выберите набор в коллекциях.</li>`;
      total.innerHTML = money(sum()) + (unpriced() ? "<small>+ позиции, цену которых уточнит Дарья</small>" : "");
      form.querySelector("[type=submit]").disabled = !lines.length;
    }
    body.addEventListener("click", (e) => {
      const b = e.target.closest("[data-q]"); if (!b) return;
      const l = lines[+b.dataset.k];
      l.qty += +b.dataset.q;
      if (l.qty <= 0) lines.splice(+b.dataset.k, 1);
      save(); render();
    });
    const open = () => { panel.hidden = false; document.body.style.overflow = "hidden"; panel.querySelector(".cart-close").focus(); };
    const close = () => { panel.hidden = true; document.body.style.overflow = ""; sent.hidden = true; form.hidden = false; fab.focus(); };
    fab.addEventListener("click", open);
    panel.querySelectorAll("[data-cart-close]").forEach((b) => b.addEventListener("click", close));
    addEventListener("keydown", (e) => { if (e.key === "Escape" && !panel.hidden && !document.querySelector("dialog[open]")) close(); });
    function message() {
      const f = new FormData(form);
      const out = ["Здравствуйте, Дарья! Хочу сделать заказ:", ""];
      lines.forEach((l, k) => out.push(`${k + 1}. ${l.name} × ${l.qty} = ${lineSum(l)}`));
      out.push("", `Итого: ${totalText()}`);
      const name = (f.get("name") || "").trim(), date = (f.get("date") || "").trim(),
        how = f.get("how"), note = (f.get("note") || "").trim();
      if (name) out.push(`Имя: ${name}`);
      if (date) out.push(`Дата: ${date}`);
      out.push(`Получение: ${how}`);
      if (note) out.push(`Комментарий: ${note}`);
      return out.join("\n");
    }
    // Telegram does not always put ?text= into the message field (it depends on the app and browser),
    // so the order is copied first and the cart shows how to paste it.
    const sent = panel.querySelector(".cart-sent");
    function copy(text) {
      const fallback = () => {
        const t = document.createElement("textarea");
        t.value = text; t.setAttribute("readonly", ""); t.style.cssText = "position:fixed;top:0;left:0;opacity:0";
        document.body.append(t); t.select(); t.setSelectionRange(0, text.length);
        let ok = false; try { ok = document.execCommand("copy"); } catch (e) {}
        t.remove(); return ok;
      };
      try {
        if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(text).then(() => true, fallback);
      } catch (e) {}
      return Promise.resolve(fallback());
    }
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      if (!lines.length) return;
      const text = message();
      const url = `https://t.me/${TG}?text=${encodeURIComponent(text)}`;
      copy(text);
      sent.querySelector("[data-tg]").href = url;
      sent.querySelector(".cart-text").textContent = text;
      form.hidden = true; sent.hidden = false;
      panel.querySelector(".cart-panel").scrollTop = 0;
      window.open(url, "_blank", "noopener");
    });
    sent.querySelector("[data-copy]").addEventListener("click", () => {
      copy(sent.querySelector(".cart-text").textContent).then((ok) => say(ok ? "Текст заказа скопирован" : "Выделите текст ниже и скопируйте его"));
    });
    sent.querySelector("[data-back]").addEventListener("click", () => { sent.hidden = true; form.hidden = false; });
    render();
    return {
      qty: (id) => { const l = lines.find((x) => x.id === id); return l ? l.qty : 0; },
      // +1 / -1 from the card buttons; the line disappears at zero
      change(id, name, price, d) {
        const k = lines.findIndex((x) => x.id === id);
        if (k < 0) { if (d > 0) { lines.push({ id, name, price, qty: d }); say(`Добавлено в корзину: ${name}`); } }
        else { lines[k].qty += d; if (lines[k].qty <= 0) lines.splice(k, 1); }
        save(); render();
      },
    };
  })();

  /* ---------- Legal documents ---------- */
  document.addEventListener("click", (e) => {
    const a = e.target.closest("[data-doc]");
    if (a) {
      const d = document.getElementById(a.dataset.doc);
      if (d && d.showModal) { e.preventDefault(); if (!d.open) d.showModal(); d.scrollTop = 0; }
      return;
    }
    const d = e.target.closest(".doc");
    if (d && (e.target === d || e.target.closest(".doc-close"))) d.close();
  });

  /* ---------- Collections ---------- */
  // Texts and prices from her VK shop and the «Новый год» highlight (December prices).
  // Photos live in assets/img/p/<slug>.webp (or <slug>-<n>.webp for several), 3:4, shown whole (no cropping).
  const ph = (slug, n = 0) => n ? Array.from({ length: n }, (_, k) => [`assets/img/p/${slug}-${k + 1}.webp`]) : [[`assets/img/p/${slug}.webp`]];
  const products = [
    {
      name: "«Вечная классика»", kind: "Корпусные конфеты и трюфели", photos: ph("classic"),
      desc: "Для ценителей классических вкусов, без ярких экспериментов.", keep: "Хранится до 21 дня",
      flavors: [
        ["«Классический тёмный»", "трюфель: ганаш на тёмном шоколаде, обсыпка из печенья «Орео» и тёртого тёмного шоколада"],
        ["«Кофейное тепло»", "трюфель: ганаш на молочном шоколаде с кофе и солёной карамелью, обсыпка из вафли и песочного печенья"],
        ["«Солёная карамель»", "карамель с розовой солью в корпусе из молочного шоколада, полоски тёмного шоколада и криспи"],
        ["«Благородный миндаль»", "миндальная джандуя с дроблёным миндалём в корпусе из тёмного шоколада"],
      ],
      sizes: [[4, 790], [6, 1090], [9, 1690], [16, 2890]],
    },
    {
      name: "«Сырная симфония»", kind: "Корпусные конфеты и трюфели", photos: ph("cheese"),
      desc: "Подходят и к чашечке кофе, и к бокалу игристого.", keep: "Хранится до 7 дней",
      flavors: [
        ["«Молочный чеддер»", "ганаш на молочном шоколаде с чеддером, молочный корпус, дроблёный грецкий орех"],
        ["«Брусничный камамбер»", "ганаш на белом шоколаде с брусникой и камамбером, белый корпус, сушёная брусника"],
        ["«Пряно-вишнёвый бри»", "вишнёвая карамель с бобами тонка и розовым перцем, ганаш на белом шоколаде с бри, белый корпус"],
        ["«Хрустяще-абрикосовый гранд блю»", "абрикосовое желе, ганаш на тёмном шоколаде с гранд блю, хрустящий слой с курагой и вафлей, тёмный корпус"],
      ],
      sizes: [[4, 790], [6, 1190], [9, 1490], [16, 2890]],
    },
    {
      name: "«Сырное волшебство»", kind: "Сырные трюфели", photos: ph("magic"),
      desc: "Сыр и шоколад в неожиданных сочетаниях. Идеально к кофе и игристому.", keep: "Хранится до 7 дней",
      flavors: [
        ["«Манговый пармезан»", "белый шоколад, манговое пюре, пармезан, белый корпус, кусочки манго"],
        ["«Апельсиновый маасдам»", "белый шоколад, апельсиновый сок, маасдам, белый корпус"],
        ["«Ванильно-копчёный чеддер»", "белый шоколад, чеддер, бурбонская ваниль, перец чипотле, тёмный корпус"],
        ["«Гранатово-свекольный дорблю»", "тёмный шоколад, гранатовый сок, свекла, дорблю, тёмный корпус"],
      ],
      sizes: [[4, 1090], [6, 1540], [9, 1990], [16, 3590]],
    },
    {
      name: "Шоколадная пиньята", kind: "Сердце из бельгийского шоколада",
      desc: "Внутри трюфели и хрустящие шарики. По предварительной договорённости могу положить записку или подарочек внутрь сердечка.", photos: [4, 5, 1, 2, 3].map((n) => [`assets/img/p/pinata-${n}.webp`]), // broken heart first
      items: [["Пиньята-сердце", 1500]],
    },
    {
      name: "Пончики в шоколаде", kind: "С курагой и черносливом", photos: ph("donuts"),
      desc: "Цена за один пончик, количество выберите кнопками + и −.",
      items: [["Пончик в шоколаде", 350]],
    },
    {
      name: "Шоколадные плитки", kind: "100 г, бельгийский шоколад на выбор", photos: ph("plitki"),
      desc: "С сублимированными ягодами, фруктами, орехами или специями.",
      items: [["Плитка 100 г", 550]],
    },
    { name: "Шоколадные батончики", kind: "Шоколад и начинки на выбор", photos: ph("bars"), sizes: [[5, 1250], [7, 1590], [10, 1990]] },
    { name: "Финики в шоколаде", kind: "С орехами или мягким сыром", photos: ph("dates"), sizes: [[4, 1069], [9, 2409], [16, 4449]] },
  ];
  const rub = (n) => n == null ? "Цену уточню" : n.toLocaleString("ru-RU") + " ₽";
  const list = document.getElementById("products");
  const plainName = (p) => p.name.replace(/[«»]/g, "");

  // «В корзину» turns into − N + once the item is in the cart; every copy (card and window) follows the cart.
  const esc = (t) => String(t).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
  const ctl = (id, name, price) => `<div class="qty-ctl" data-id="${id}" data-name="${esc(name)}" data-price="${price == null ? "" : price}"></div>`;
  function paint(c) {
    const q = cart.qty(c.dataset.id), name = c.dataset.name;
    const had = c.contains(document.activeElement) ? document.activeElement.dataset.d : null;
    c.classList.toggle("in", q > 0);
    c.innerHTML = q
      ? `<button type="button" data-d="-1" aria-label="Убрать одну: ${esc(name)}">−</button><b aria-live="polite" aria-label="В корзине: ${q}">${q}</b><button type="button" data-d="1" aria-label="Добавить ещё: ${esc(name)}">+</button>`
      : `<button class="btn" type="button" data-d="1">В корзину</button>`;
    if (had) (c.querySelector(`[data-d="${had}"]`) || c.querySelector("button")).focus();
  }
  document.addEventListener("click", (e) => {
    const b = e.target.closest(".qty-ctl [data-d]"); if (!b) return;
    const c = b.closest(".qty-ctl"), d = c.dataset;
    cart.change(d.id, d.name, d.price === "" ? null : +d.price, +b.dataset.d);
  });
  document.addEventListener("cart:change", () => document.querySelectorAll(".qty-ctl").forEach(paint));

  // Text, flavours and the buy controls; the same markup goes into the card and the detail window.
  function info(p, i, where) {
    const flavors = p.flavors ? `
      <details class="flavors"${where === "pd" ? " open" : ""}><summary>Вкусы в наборе: ${p.flavors.length}</summary>
        <ul>${p.flavors.map(([n, c]) => `<li><b>${n}</b> ${c}</li>`).join("")}</ul>
      </details>` : "";
    const choice = p.sizes ? `
      <fieldset class="sizes"><legend>Размер набора</legend>
        ${p.sizes.map(([n], k) => `
          <label><input type="radio" name="${where}-size-${i}" value="${k}" ${k === 0 ? "checked" : ""}><span>${n} шт</span></label>`).join("")}
      </fieldset>
      <div class="buy"><span class="price">${rub(p.sizes[0][1])}</span>${ctl(`${i}-0`, `${plainName(p)}, ${p.sizes[0][0]} шт`, p.sizes[0][1])}</div>` : p.items.length === 1 ? `
      <div class="buy"><span class="price">${rub(p.items[0][1])}</span>${ctl(`${i}-i0`, p.items[0][0], p.items[0][1])}</div>` : `
      <ul class="items">${p.items.map(([n, price], k) => `<li><span>${n}</span><span>${rub(price)}</span>${ctl(`${i}-i${k}`, n, price)}</li>`).join("")}</ul>`;
    return `
      <h3>${p.name}</h3>
      <p class="kind">${p.kind}</p>
      ${p.desc ? `<p class="desc">${p.desc}${p.keep ? ` <span class="keep">${p.keep}.</span>` : ""}</p>` : ""}
      ${flavors}${choice}`;
  }
  function bind(root, p, i) {
    if (p.sizes) {
      root.querySelector(".sizes").addEventListener("change", (e) => {
        const k = +e.target.value, [n, price] = p.sizes[k];
        root.querySelector(".price").textContent = rub(price);
        const c = root.querySelector(".qty-ctl");
        Object.assign(c.dataset, { id: `${i}-${k}`, name: `${plainName(p)}, ${n} шт`, price: price == null ? "" : price });
        paint(c);
      });
    }
    root.querySelectorAll(".qty-ctl").forEach(paint);
  }

  products.forEach((p, i) => {
    const el = document.createElement("article");
    el.className = "product" + (i % 2 ? " dark" : "");
    el.id = `p-${i + 1}`;
    const n = p.photos ? p.photos.length : 0;
    const photo = n
      ? `<button class="photo" type="button" data-open aria-label="Открыть «${plainName(p)}»: фото и состав">
          <img src="${asset(p.photos[0][0])}" alt="${plainName(p)}, ${p.kind.toLowerCase()}" loading="lazy">
          <span class="photo-more">${n > 1 ? `Смотреть ${n} фото` : "Подробнее"}</span></button>`
      : `<div class="photo photo-soon"><span class="logo-mark" aria-hidden="true"></span><span>Фото скоро</span></div>`;
    el.innerHTML = info(p, i, "card") + photo;
    bind(el, p, i);
    if (n) {
      el.classList.add("openable");
      // the whole card opens the window, except its own controls (sizes, flavours, cart buttons)
      el.addEventListener("click", (e) => {
        if (e.target.closest("[data-open]") || !e.target.closest("button, a, input, label, details, fieldset, .qty-ctl")) openProduct(i);
      });
    }
    list.append(el);
  });

  /* ---------- Menu: the logo opens catalogue, information and contacts ---------- */
  const menu = document.getElementById("menu");
  const menuBtn = document.querySelector(".brand");
  menu.querySelector(".menu-catalog").innerHTML = products.map((p, i) => `<li><a href="#p-${i + 1}">${p.name}</a></li>`).join("");
  menuBtn.addEventListener("click", () => { menu.showModal(); menuBtn.setAttribute("aria-expanded", "true"); });
  menu.addEventListener("close", () => menuBtn.setAttribute("aria-expanded", "false"));
  menu.querySelector(".menu-close").addEventListener("click", () => menu.close());
  menu.addEventListener("click", (e) => {
    if (e.target === menu) return menu.close();
    const a = e.target.closest("a"); if (!a) return;
    menu.close();
    const card = a.hash && a.hash.startsWith("#p-") && document.querySelector(a.hash);
    if (card) { card.classList.remove("flash"); void card.offsetWidth; card.classList.add("flash"); }
  });

  /* ---------- Product window: all photos, uncropped, plus the full description ---------- */
  const pd = document.getElementById("pd");
  const pdSlides = pd.querySelector(".slides");
  const pdDots = pd.querySelector(".dots");
  const pdInfo = pd.querySelector(".pd-info");
  const pdCount = pd.querySelector(".pd-count");
  let pdN = 0;
  function pdAt() { return Math.round(pdSlides.scrollLeft / pdSlides.clientWidth); }
  function pdMark() {
    const k = pdAt();
    pdDots.querySelectorAll("span").forEach((d, j) => d.classList.toggle("on", j === k));
    pdCount.textContent = pdN > 1 ? `${k + 1} / ${pdN}` : "";
    const cap = pdSlides.children[k] && pdSlides.children[k].dataset.cap;
    pd.querySelector(".pd-cap").textContent = cap || "";
  }
  function openProduct(i) {
    const p = products[i];
    pdN = p.photos.length;
    pd.classList.toggle("dark", !!(i % 2));
    pdSlides.innerHTML = p.photos.map(([src, cap], k) =>
      `<figure data-cap="${cap || ""}"><img src="${asset(src)}" alt="${cap || plainName(p)}${pdN > 1 ? `, фото ${k + 1}` : ""}" ${k ? 'loading="lazy"' : ""}></figure>`).join("");
    pdDots.innerHTML = pdN > 1 ? p.photos.map((_, k) => `<span${k ? "" : ' class="on"'}></span>`).join("") : "";
    pd.querySelectorAll(".g-btn").forEach((b) => { b.hidden = pdN < 2; });
    pdInfo.innerHTML = info(p, i, "pd");
    bind(pdInfo, p, i);
    pd.showModal();
    document.body.style.overflow = "hidden";
    pdSlides.scrollLeft = 0; pdInfo.scrollTop = 0; pd.querySelector(".pd-box").scrollTop = 0;
    pdMark();
  }
  pdSlides.addEventListener("scroll", pdMark, { passive: true });
  pd.querySelectorAll(".g-btn").forEach((b) => b.addEventListener("click", () => {
    const k = (pdAt() + (b.classList.contains("g-next") ? 1 : -1) + pdN) % pdN;
    pdSlides.scrollTo({ left: k * pdSlides.clientWidth, behavior: "smooth" });
  }));
  pd.querySelector(".pd-close").addEventListener("click", () => pd.close());
  pd.addEventListener("click", (e) => { if (e.target === pd) pd.close(); });
  pd.addEventListener("close", () => { document.body.style.overflow = ""; });
  pd.addEventListener("keydown", (e) => {
    if (e.key === "ArrowRight" || e.key === "ArrowLeft") pd.querySelector(e.key === "ArrowRight" ? ".g-next" : ".g-prev").click();
  });

  /* ---------- Certificates: tap to see bigger ---------- */
  const certView = document.getElementById("cert-view");
  document.querySelectorAll(".cert").forEach((b) => b.addEventListener("click", () => {
    const img = certView.querySelector("img");
    img.src = b.querySelector("img").src; img.alt = b.getAttribute("aria-label");
    certView.showModal();
  }));
  certView.addEventListener("click", () => certView.close());

  /* ---------- Reviews pile + fullscreen viewer ---------- */
  const reviews = [1, 2, 3, 4, 5, 6, 7].map((n) => asset(`assets/reviews/${n}.svg`));
  // Bouquet: [tilt in degrees, extra height in px, width factor]. Fixed so it looks the same on every visit.
  const stems = [
    [-42, 0, 0.9], [-27, 70, 1], [-12, 30, 1.05], [1, 120, 1], [14, 45, 1.05], [28, 85, 0.95], [43, 10, 0.9],
  ];
  const bouquet = document.getElementById("bouquet");
  const narrow = () => innerWidth < 760;
  const thumbs = reviews.map((src, i) => {
    const [r, lift, s] = stems[i % stems.length];
    const b = document.createElement("button");
    b.type = "button";
    b.setAttribute("aria-label", `Открыть отзыв ${i + 1} из ${reviews.length}`);
    const center = Math.abs(i - (reviews.length - 1) / 2);
    b.style.setProperty("--r", r * (narrow() ? 0.8 : 1) + "deg");
    b.style.setProperty("--lift", lift * (narrow() ? 0.6 : 1) + "px");
    b.style.setProperty("--w", `calc(clamp(118px, 13vw, 150px) * ${s})`);
    b.style.setProperty("--z", String(10 - Math.round(center)));
    b.innerHTML = `<span class="card"><img src="${src}" alt="" loading="lazy"><span class="logo-mark" aria-hidden="true"></span></span>`;
    b.addEventListener("click", () => openViewer(i));
    bouquet.append(b);
    return b;
  });

  thumbs.forEach((b, i) => b.style.setProperty("--delay", (i * 0.09).toFixed(2) + "s"));
  if (!reduceMotion && "IntersectionObserver" in window) {
    bouquet.classList.add("ready");
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      io.disconnect();
      requestAnimationFrame(() => bouquet.classList.add("bloom"));
      setTimeout(() => bouquet.classList.add("settled"), 1500);
    }, { threshold: 0.35 });
    io.observe(bouquet);
  }

  const viewer = document.getElementById("viewer");
  const vImg = viewer.querySelector(".viewer-img");
  const vCount = viewer.querySelector(".viewer-count");
  const DUR = reduceMotion ? 0 : 420;
  let idx = -1, busy = false, lastFocus = null;

  function fitRect(img) {
    const maxW = innerWidth * 0.9, maxH = innerHeight * 0.82;
    const ar = img.naturalWidth / img.naturalHeight || 0.5;
    let w = maxW, h = w / ar;
    if (h > maxH) { h = maxH; w = h * ar; }
    return { left: (innerWidth - w) / 2, top: (innerHeight - h) / 2, width: w, height: h };
  }
  const tf = (from, to) => `translate(${from.left}px, ${from.top}px) scale(${from.width / to.width})`;

  function place(rect) {
    vImg.style.width = rect.width + "px";
    vImg.style.height = rect.height + "px";
  }

  async function openViewer(i) {
    if (busy) return;
    busy = true; idx = i; lastFocus = document.activeElement;
    const thumb = thumbs[i].querySelector("img");
    vImg.src = reviews[i];
    await vImg.decode().catch(() => {});
    viewer.hidden = false;
    const to = fitRect(thumb);
    const from = thumb.getBoundingClientRect();
    place(to);
    thumbs[i].style.visibility = "hidden";
    vCount.textContent = `${i + 1} из ${reviews.length}`;
    requestAnimationFrame(() => viewer.classList.add("open"));
    document.body.style.overflow = "hidden";
    await vImg.animate(
      [{ transform: tf(from, to) }, { transform: tf(to, to) }],
      { duration: DUR, easing: "cubic-bezier(.2,.8,.2,1)", fill: "forwards" }
    ).finished;
    viewer.querySelector(".viewer-close").focus();
    busy = false;
  }

  async function step(dir) {
    if (busy || idx < 0) return;
    const n = (idx + dir + reviews.length) % reviews.length;
    busy = true;
    const cur = fitRect(vImg);
    await vImg.animate(
      [{ transform: tf(cur, cur), opacity: 1 }, { transform: tf({ ...cur, left: cur.left - dir * 60 }, cur), opacity: 0 }],
      { duration: DUR * 0.5, easing: "ease-in", fill: "forwards" }
    ).finished;
    thumbs[idx].style.visibility = "";
    thumbs[n].style.visibility = "hidden";
    idx = n;
    vImg.src = reviews[n];
    await vImg.decode().catch(() => {});
    const to = fitRect(vImg);
    place(to);
    vCount.textContent = `${n + 1} из ${reviews.length}`;
    await vImg.animate(
      [{ transform: tf({ ...to, left: to.left + dir * 60 }, to), opacity: 0 }, { transform: tf(to, to), opacity: 1 }],
      { duration: DUR * 0.6, easing: "cubic-bezier(.2,.8,.2,1)", fill: "forwards" }
    ).finished;
    busy = false;
  }

  async function closeViewer() {
    if (busy || idx < 0) return;
    busy = true;
    const to = fitRect(vImg);
    const back = thumbs[idx].querySelector("img").getBoundingClientRect();
    viewer.classList.remove("open");
    await vImg.animate(
      [{ transform: tf(to, to) }, { transform: tf(back, to) }],
      { duration: DUR, easing: "cubic-bezier(.4,0,.2,1)", fill: "forwards" }
    ).finished;
    thumbs[idx].style.visibility = "";
    viewer.hidden = true;
    vImg.getAnimations().forEach((a) => a.cancel());
    document.body.style.overflow = "";
    idx = -1; busy = false;
    lastFocus && lastFocus.focus();
  }

  // A swipe must not also count as a tap on the backdrop (which closes the viewer).
  let swipedAt = 0;
  viewer.querySelectorAll("[data-close]").forEach((el) => el.addEventListener("click", () => {
    if (performance.now() - swipedAt < 400) return;
    closeViewer();
  }));
  viewer.querySelector(".viewer-prev").addEventListener("click", () => step(-1));
  viewer.querySelector(".viewer-next").addEventListener("click", () => step(1));
  addEventListener("keydown", (e) => {
    if (viewer.hidden) return;
    if (e.key === "Escape") closeViewer();
    if (e.key === "ArrowRight") step(1);
    if (e.key === "ArrowLeft") step(-1);
  });
  // Swipe left/right. The viewer has touch-action: none, so phones hand the gesture to the page
  // instead of cancelling it as a scroll.
  let sx = null, sy = null;
  viewer.addEventListener("pointerdown", (e) => { if (e.target.closest(".viewer-btn")) return; sx = e.clientX; sy = e.clientY; });
  const endSwipe = (e) => {
    if (sx == null) return;
    const dx = e.clientX - sx, dy = e.clientY - sy; sx = sy = null;
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) { swipedAt = performance.now(); step(dx < 0 ? 1 : -1); }
  };
  viewer.addEventListener("pointerup", endSwipe);
  viewer.addEventListener("pointercancel", endSwipe);
  vImg.draggable = false;
})();

(function () {
  "use strict";
  // Площадка: Telegram (Telegram.WebApp) или MAX (window.WebApp); подпись initData проверяет наш сервер
  var TG = window.Telegram && window.Telegram.WebApp && window.Telegram.WebApp.initData ? window.Telegram.WebApp : null;
  var MX = !TG && window.WebApp && window.WebApp.initData ? window.WebApp : null;
  var W = TG || MX;
  var Q = new URLSearchParams(location.search);
  var PLATFORM = TG ? "tg" : MX ? "max" : (Q.get("p") === "tg" ? "tg" : "max");
  var INIT = W ? W.initData : "";
  var PREVIEW = INIT ? "" : (Q.get("preview") || "");
  var API = "https://rinazolotareva.ru/kgiop-api/";  // посредник на reg.ru: адрес нашего сервера из России не открывается (02.12.2026)
  var SITE = "https://kristall2002-art.github.io/kgiop-spravki/";

  var S = { services: [], picked: [], order: "", address: "", files: 0, payUrl: "", price: 0, egrnBot: {},
            mode: "file", addr: "", addrOk: false, asked: 0, job: "" };
  function $(id) { return document.getElementById(id); }
  function show(id) {
    Array.prototype.forEach.call(document.querySelectorAll(".screen"), function (s) { s.classList.add("hidden"); });
    $(id).classList.remove("hidden"); window.scrollTo(0, 0);
  }
  function auth(o) { o.platform = PLATFORM; o.initData = INIT; if (PREVIEW) o.preview = PREVIEW; return o; }
  function post(path, body) {
    return fetch(API + path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(auth(body)) })
      .then(function (r) { return r.json(); });
  }
  function openLink(url) {
    try { if (TG) { TG.openLink(url); return; } } catch (e) {}
    try { if (MX && MX.openLink) { MX.openLink(url); return; } } catch (e) {}
    window.open(url, "_blank");
  }
  // Файл в телефон: MAX велит скачивать своим WebApp.downloadFile(url, имя) — ссылкой «не поддерживается»
  // (dev.max.ru/docs/webapps/bridge); в Telegram такой же метод с версии 8.0. Нет метода — ссылкой, как раньше.
  // Урок «Выписок ЕГРН», заказ 9d2606e1 13.12.2026: «не скачалась» при целом файле с сервера.
  function latin(n) {
    var L = "a b v g d e e zh z i y k l m n o p r s t u f kh ts ch sh sch  y  e yu ya".split(" "), A = "абвгдеёжзийклмнопрстуфхцчшщъыьэюя";
    return String(n || "file").replace(/[а-яё]/gi, function (c) {
      var i = A.indexOf(c.toLowerCase()), t = L[i] || ""; return c === c.toLowerCase() ? t : t.charAt(0).toUpperCase() + t.slice(1);
    }).replace(/[^\w.\-]+/g, "_").replace(/^_+|_+$/g, "") || "file";
  }
  function saveFile(url, name) {
    var fn = latin(name);
    try {
      if (TG && TG.downloadFile && TG.isVersionAtLeast && TG.isVersionAtLeast("8.0")) {
        TG.downloadFile({ url: url, file_name: fn }); return;
      }
      if (MX && MX.downloadFile) {
        Promise.resolve(MX.downloadFile(url, fn)).catch(function () {
          alert("Файл не скачался. Нажмите «Открыть» рядом с файлом или напишите нам.");
        });
        return;
      }
    } catch (e) {}
    openLink(url);
  }
  // Файл переписки или заказа: «Открыть» (PDF и картинки — на экране) и «Скачать»
  function fileRow(f, cls) {
    var d = document.createElement("div"); d.className = cls || "file";
    var url = API + "file?t=" + encodeURIComponent(f.token);
    var n = document.createElement("span"); n.style.flex = "1"; n.style.color = "var(--fg, inherit)"; n.textContent = "📄 " + f.name; d.appendChild(n);
    if (/\.(pdf|jpe?g|png)$/i.test(f.name || "")) {
      var o = document.createElement("a"); o.href = "#"; o.textContent = "Открыть";
      o.onclick = function (e) { e.preventDefault(); e.stopPropagation(); openLink(url + "&v=1"); };
      d.appendChild(o);
    }
    var s = document.createElement("a"); s.href = "#"; s.textContent = "Скачать";
    s.onclick = function (e) { e.preventDefault(); e.stopPropagation(); saveFile(url, f.name); };
    d.appendChild(s);
    return d;
  }
  function rub(n) { return n + " ₽"; }
  function total() { return S.services.filter(function (s) { return S.picked.indexOf(s.code) >= 0; }).reduce(function (a, s) { return a + s.price; }, 0); }

  // --- 1. услуги ---
  var TERMS = { spravki: "обычно 2–3 недели, официально до 30 дней", pismo: "до 1 месяца", ohrana: "до 1 месяца",
                zadanie: "оформим по доверенности или пришлём инструкцию, как заказать самому",
                egrn: "официальная, с планом помещения, если он есть в Росреестре; без ФИО собственника — так по закону. Можно и отдельно" };
  function kgiop() { return S.picked.some(function (c) { return c !== "egrn"; }); }
  function setEgrn(on) {
    var has = S.picked.indexOf("egrn") >= 0;
    if (on && !has) S.picked.push("egrn");
    if (!on && has) S.picked = S.picked.filter(function (c) { return c !== "egrn"; });
    S.picked = S.services.map(function (x) { return x.code; }).filter(function (c) { return S.picked.indexOf(c) >= 0; });
  }
  function renderSvc() {
    $("svc-list").innerHTML = "";
    S.services.forEach(function (s, i) {
      var l = document.createElement("label"); l.className = "svc";
      l.innerHTML = '<input type="checkbox"><div><b></b><small></small></div><span class="price"></span>';
      l.querySelector("b").textContent = (i + 1) + ". " + s.title;
      l.querySelector("small").textContent = (TERMS[s.code] || "") + (s.why ? ". " + s.why : "");
      l.querySelector(".price").textContent = rub(s.price);
      var cb = l.querySelector("input"); cb.checked = S.picked.indexOf(s.code) >= 0;
      cb.onchange = function () {
        S.picked = S.services.map(function (x) { return x.code; }).filter(function (c) {
          return c === s.code ? cb.checked : S.picked.indexOf(c) >= 0; });
        updSvc();
      };
      $("svc-list").appendChild(l);
    });
    updSvc();
  }
  function updSvc() {
    var b = $("to-egrn"), n = S.picked.length;
    b.disabled = !n; b.textContent = n ? "Далее — объект · " + rub(total()) : "Отметьте услугу";
  }
  $("to-egrn").onclick = function () { setMode(kgiop() ? S.mode : "address"); show("s-egrn"); };

  // --- 2. объект: своя выписка или адрес (с заказом выписки) ---
  function setMode(m) {
    S.mode = m;
    $("seg").classList.toggle("hidden", !kgiop());
    Array.prototype.forEach.call(document.querySelectorAll("#seg button"), function (b) { b.classList.toggle("on", b.getAttribute("data-mode") === m); });
    $("m-file").classList.toggle("hidden", m !== "file");
    $("m-address").classList.toggle("hidden", m !== "address");
    var cb = $("egrn-cb");
    if (m === "address") { setEgrn(true); cb.checked = true; cb.disabled = true; }
    var price = (S.services.filter(function (s) { return s.code === "egrn"; })[0] || {}).price || 0;
    $("egrn-cb-text").textContent = "Заказать расширенную выписку ЕГРН с планом на этот адрес — " + rub(price)
      + (kgiop() ? ". Без выписки справку не подать, добавим её в ту же оплату." : ".");
    updNext();
  }
  Array.prototype.forEach.call(document.querySelectorAll("#seg button"), function (b) {
    b.onclick = function () { var m = b.getAttribute("data-mode"); if (m === "file" && S.mode === "address" && S.autoEgrn) setEgrn(false); if (m === "address") S.autoEgrn = S.picked.indexOf("egrn") < 0; setMode(m); };
  });
  function updNext() {
    $("to-dest").disabled = S.mode === "file" ? !S.files : !S.addrOk;
  }
  function addrStatus(text, err) { var st = $("addr-status"); st.className = err ? "status err" : "status"; st.style.whiteSpace = "pre-line"; st.textContent = text; }
  $("addr-go").onclick = function () {
    var t = $("addr").value.trim(); if (!t) { addrStatus("Напишите адрес: улица, дом, квартира.", true); return; }
    S.addrOk = false; updNext(); addrStatus("⏳ Ищем адрес…");
    post("address", { text: t, asked: S.asked, order_id: S.order }).then(function (r) {
      if (!r.ok) { addrStatus(r.error || "Не получилось. Попробуйте ещё раз.", true); return; }
      S.order = r.order_id;
      if (r.status === "ask") { S.asked = r.asked; if (r.full) $("addr").value = r.full + ", "; $("addr").focus(); addrStatus(r.text, true); return; }
      S.asked = 0; S.addr = r.address;
      if (r.status === "checking") { addrStatus("🏠 " + r.address + "\n⏳ Сверяем объект в Росреестре… Можно идти дальше, сверка закончится сама."); S.addrOk = true; S.job = r.job; updNext(); poll(); return; }
      S.addrOk = true; updNext(); addrStatus("🏠 " + r.address + "\nАдрес принят. Сверим его перед заказом выписки.");
    }).catch(function () { addrStatus("Нет связи с сервером. Попробуйте ещё раз.", true); });
  };
  $("addr").onkeydown = function (e) { if (e.key === "Enter") $("addr-go").onclick(); };
  function poll() {
    var job = S.job;
    setTimeout(function () {
      if (job !== S.job) return;
      post("check", { job: job }).then(function (r) {
        if (job !== S.job) return;
        if (r.status === "checking") { poll(); return; }
        if (r.status === "found") { S.addr = r.address; addrStatus("✅ Объект найден в Росреестре\n🏠 " + r.address + (r.cad ? "\nКадастровый номер " + r.cad : "") + (r.area ? ", " + r.area + (/м/.test(r.area) ? "" : " м²") : "")); }
        else if (r.status === "unverified") addrStatus("🏠 " + S.addr + "\nАдрес принят. Сверим его перед заказом выписки.");
        if (!$("s-dest").classList.contains("hidden")) summary();
      }).catch(function () { poll(); });
    }, 4000);
  }

  // --- 2. выписка ---
  $("file").onchange = function () {
    var fs = this.files; if (!fs || !fs.length) return;
    var fd = new FormData(); var a = auth({});
    Object.keys(a).forEach(function (k) { fd.append(k, a[k]); });
    if (S.order) fd.append("order_id", S.order);
    Array.prototype.forEach.call(fs, function (f) { fd.append("files[]", f, f.name); });  // files[] — иначе PHP посредника оставит только последний файл (02.12.2026)
    var st = $("egrn-status"); st.className = "status"; st.textContent = "⏳ Проверяем выписку…";
    $("to-dest").disabled = true;
    fetch(API + "upload", { method: "POST", body: fd }).then(function (r) { return r.json(); }).then(function (d) {
      $("file").value = "";
      if (!d.ok) { st.className = "status err"; st.textContent = d.error || "Не получилось. Попробуйте ещё раз."; return; }
      S.order = d.order_id; S.files = d.files; S.address = d.address || "";
      var t = [];
      if (d.accepted) t.push("✅ Выписка получена" + (d.files > 1 ? ", файлов: " + d.files : "") + ".");
      if (d.skipped && d.skipped.length) t.push("Не похоже на выписку ЕГРН, не учитываем: " + d.skipped.join(", ") + ".");
      if (d.files) t.push(S.address ? "🏠 Адрес: " + S.address : "Адрес прочитать не удалось — после оплаты уточним его в " + (S.appOnly ? "переписке." : "чате."));
      if (d.files && d.images) t.push("Если это не все листы — добавьте остальные.");
      if (!d.files) t.push("Пришлите выписку ЕГРН: PDF-файлом или фотографиями всех листов.");
      st.className = d.files ? "status" : "status err"; st.textContent = t.join("\n");
      st.style.whiteSpace = "pre-line";
      $("drop-text").textContent = d.files ? "📎 Добавить ещё листы" : "📎 Выбрать файл выписки";
      updNext();
    }).catch(function () { st.className = "status err"; st.textContent = "Нет связи с сервером. Попробуйте ещё раз."; });
  };
  // выписку теперь заказывают здесь же, в корзине (01.12.2026) — кнопки «в бот выписок» больше нет
  $("to-dest").onclick = function () { summary(); show("s-dest"); };

  // --- 3. доставка и оплата ---
  function destLabel() { $("dest-chat").textContent = S.appOnly ? "Сюда, в приложение (раздел «Переписка»)" : PLATFORM === "tg" ? "В этот чат Telegram" : "В этот чат MAX"; }
  destLabel();
  Array.prototype.forEach.call(document.getElementsByName("dest"), function (r) {
    r.onchange = function () { $("email").classList.toggle("hidden", dest() !== "email"); };
  });
  function dest() { return document.querySelector('input[name="dest"]:checked').value; }
  function summary() {
    var items = S.services.filter(function (s) { return S.picked.indexOf(s.code) >= 0; });
    var addr = S.mode === "address" ? S.addr : S.address;
    var box = $("summary"); box.className = "summary cart"; box.innerHTML = "";
    items.forEach(function (s) { var d = document.createElement("div"); d.innerHTML = "<span></span><b></b>"; d.firstChild.textContent = s.short; d.lastChild.textContent = rub(s.price); box.appendChild(d); });
    var t = document.createElement("div"); t.className = "sum"; t.innerHTML = "<span>Итого, одной оплатой</span><b></b>"; t.lastChild.textContent = rub(total()); box.appendChild(t);
    if (addr) { var a = document.createElement("p"); a.className = "muted small"; a.textContent = "🏠 " + addr; box.appendChild(a); }
    $("pay").textContent = "Оплатить " + rub(total());
    return items.map(function (s) { return "• " + s.short + " — " + rub(s.price); }).join("\n") + (addr ? "\n🏠 " + addr : "") + "\n💰 Итого: " + rub(total());
  }
  $("offer").onclick = function (e) { e.preventDefault(); openLink(SITE + "offerta.html"); };
  function pay(dupOk) {
    var err = $("dest-error"); err.classList.add("hidden");
    var d = dest(), body = { order_id: S.order, services: S.picked, mode: S.mode,
      delivery: d === "email" ? "email" : (PLATFORM === "tg" ? "telegram" : "max_self"), email: $("email").value.trim() };
    if (dupOk) body.dup_ok = true;
    var b = $("pay"); b.disabled = true; b.textContent = "⏳ Создаём ссылку на оплату…";
    post("order", body).then(function (r) {
      b.disabled = false; summary();
      if (r.dup) {
        if (confirm("По адресу " + (r.address || "") + " такая услуга уже оформлялась (" + r.when + "). Нужна ещё одна?")) pay(true);
        return;
      }
      if (!r.ok) { err.textContent = (S.appOnly ? (r.error || "").replace("напишите нам в чат с ботом", "напишите нам в разделе «Переписка»") : r.error) || "Не получилось. Попробуйте ещё раз."; err.classList.remove("hidden"); return; }
      S.order = r.order_id; S.payUrl = r.pay_url || ""; S.price = r.price;
      $("pay-summary").textContent = "🧾 Заказ " + r.order_id + "\n" + summary();
      if (r.test) {
        $("pay-icon").textContent = "🧪"; $("pay-title").textContent = "Просмотр: оплата выключена";
        $("pay-text").textContent = "В настоящем приложении здесь откроется оплата ЮKassa, а в чат с ботом придёт заказ с кнопкой «Оплатить».";
        $("pay-again").classList.add("hidden");
      } else {
        $("pay-text").textContent = (r.again ? "Этот заказ уже создан — даём ту же ссылку. " : "")
          + "Оплатите заказ на странице ЮKassa. Оплата подтвердится сама в течение минуты. Ссылка действует 1 час."
          + (S.appOnly ? " Заказ с кнопкой оплаты есть и в разделе «Мои заказы»." : " Заказ с кнопкой оплаты продублировали в чат с ботом.");
        openLink(S.payUrl); watch();
      }
      show("s-pay");
    }).catch(function () { b.disabled = false; summary(); err.textContent = "Нет связи с сервером. Попробуйте ещё раз."; err.classList.remove("hidden"); });
  }
  $("pay").onclick = function () {
    if (dest() === "email" && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test($("email").value.trim())) {
      var e = $("dest-error"); e.textContent = "Проверьте адрес почты."; e.classList.remove("hidden"); return;
    }
    pay(false);
  };
  $("pay-again").onclick = function () { if (S.payUrl) openLink(S.payUrl); };
  $("close").onclick = function () { if (S.appOnly && window.KG && KG.openChat) { KG.openChat(); return; } try { if (W && W.close) { W.close(); return; } } catch (e) {} history.back(); };
  Array.prototype.forEach.call(document.querySelectorAll("[data-back]"), function (b) {
    b.onclick = function () { show(b.getAttribute("data-back")); };
  });

  var timer = null;
  function watch() {
    clearInterval(timer);
    timer = setInterval(function () {
      post("status", { order_id: S.order }).then(function (r) {
        if (r.ok && ["paid", "ordered", "delivered"].indexOf(r.status) >= 0) {
          clearInterval(timer);
          $("pay-icon").textContent = "✅"; $("pay-title").textContent = "Оплата получена";
          $("pay-text").textContent = S.appOnly ? "Заказ в работе. Следующие шаги и готовые документы — в разделе «Переписка»." : ((S.mode === "address" || !kgiop())
            ? "Заказ в работе. Заказываем выписку ЕГРН — готовую пришлём в чат с ботом" + (kgiop() ? ", затем по ней подтвердите адрес, и отправим запрос в КГИОП." : ".")
            : "Заказ в работе. Вернитесь в чат с ботом и подтвердите адрес объекта — после этого отправим запрос в КГИОП.");
          $("pay-again").classList.add("hidden");
        } else if (r.ok && r.status === "cancelled") {
          clearInterval(timer);
          $("pay-icon").textContent = "⌛"; $("pay-title").textContent = "Ссылка на оплату истекла";
          $("pay-text").textContent = "Деньги не списаны. Заказ сохранён: оплатить можно кнопкой " + (S.appOnly ? "в разделе «Мои заказы»." : "в чате с ботом.");
          $("pay-again").classList.add("hidden");
        }
      }).catch(function () {});
    }, 5000);
  }

  window.KG = { post: post, show: show, openLink: openLink, saveFile: saveFile, fileRow: fileRow, PLATFORM: PLATFORM, INIT: INIT, API: API, W: W, PREVIEW: PREVIEW,
                setAppOnly: function (v) { S.appOnly = !!v; destLabel(); $("close").textContent = v ? "Открыть переписку" : "Вернуться в чат"; } };  // кабинет админа — admin.js

  // --- старт ---
  if (TG) { TG.ready(); TG.expand(); }
  if (MX && MX.ready) { try { MX.ready(); } catch (e) {} }
  if (PREVIEW) $("preview-note").classList.remove("hidden");
  // пункты — под этого человека: подпись площадки уходит POST-ом (охранное обязательство пока видит только админ)
  post("config", {}).catch(function () { return fetch(API + "config").then(function (r) { return r.json(); }); }).then(function (c) {
    S.services = c.services; S.egrnBot = c.egrn_bot || {}; renderSvc(); window.KG.setAppOnly(c.app_only);
  }).catch(function () { $("svc-list").textContent = "Нет связи с сервером. Закройте и откройте приложение ещё раз."; });
})();

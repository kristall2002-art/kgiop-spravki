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
  var API = "https://kgiop-app.152-53-60-176.nip.io/api/";
  var SITE = "https://kristall2002-art.github.io/kgiop-spravki/";

  var S = { services: [], picked: [], order: "", address: "", files: 0, payUrl: "", price: 0, egrnBot: {} };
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
  function rub(n) { return n + " ₽"; }
  function total() { return S.services.filter(function (s) { return S.picked.indexOf(s.code) >= 0; }).reduce(function (a, s) { return a + s.price; }, 0); }

  // --- 1. услуги ---
  var TERMS = { spravki: "обычно 2–3 недели, официально до 30 дней", pismo: "до 1 месяца",
                zadanie: "оформим по доверенности или пришлём инструкцию, как заказать самому" };
  function renderSvc() {
    $("svc-list").innerHTML = "";
    S.services.forEach(function (s, i) {
      var l = document.createElement("label"); l.className = "svc";
      l.innerHTML = '<input type="checkbox"><div><b></b><small></small></div><span class="price"></span>';
      l.querySelector("b").textContent = (i + 1) + ". " + s.title;
      l.querySelector("small").textContent = TERMS[s.code] || "";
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
    b.disabled = !n; b.textContent = n ? "Далее — выписка ЕГРН · " + rub(total()) : "Отметьте услугу";
  }
  $("to-egrn").onclick = function () { show("s-egrn"); };

  // --- 2. выписка ---
  $("file").onchange = function () {
    var fs = this.files; if (!fs || !fs.length) return;
    var fd = new FormData(); var a = auth({});
    Object.keys(a).forEach(function (k) { fd.append(k, a[k]); });
    if (S.order) fd.append("order_id", S.order);
    Array.prototype.forEach.call(fs, function (f) { fd.append("files", f, f.name); });
    var st = $("egrn-status"); st.className = "status"; st.textContent = "⏳ Проверяем выписку…";
    $("to-dest").disabled = true;
    fetch(API + "upload", { method: "POST", body: fd }).then(function (r) { return r.json(); }).then(function (d) {
      $("file").value = "";
      if (!d.ok) { st.className = "status err"; st.textContent = d.error || "Не получилось. Попробуйте ещё раз."; return; }
      S.order = d.order_id; S.files = d.files; S.address = d.address || "";
      var t = [];
      if (d.accepted) t.push("✅ Выписка получена" + (d.files > 1 ? ", файлов: " + d.files : "") + ".");
      if (d.skipped && d.skipped.length) t.push("Не похоже на выписку ЕГРН, не учитываем: " + d.skipped.join(", ") + ".");
      if (d.files) t.push(S.address ? "🏠 Адрес: " + S.address : "Адрес прочитать не удалось — после оплаты уточним его в чате.");
      if (d.files && d.images) t.push("Если это не все листы — добавьте остальные.");
      if (!d.files) t.push("Пришлите выписку ЕГРН: PDF-файлом или фотографиями всех листов.");
      st.className = d.files ? "status" : "status err"; st.textContent = t.join("\n");
      st.style.whiteSpace = "pre-line";
      $("drop-text").textContent = d.files ? "📎 Добавить ещё листы" : "📎 Выбрать файл выписки";
      $("to-dest").disabled = !d.files;
    }).catch(function () { st.className = "status err"; st.textContent = "Нет связи с сервером. Попробуйте ещё раз."; });
  };
  $("egrn-bot").onclick = function () { if (S.egrnBot[PLATFORM]) openLink(S.egrnBot[PLATFORM]); };
  $("to-dest").onclick = function () { summary(); show("s-dest"); };

  // --- 3. доставка и оплата ---
  $("dest-chat").textContent = PLATFORM === "tg" ? "В этот чат Telegram" : "В этот чат MAX";
  Array.prototype.forEach.call(document.getElementsByName("dest"), function (r) {
    r.onchange = function () { $("email").classList.toggle("hidden", dest() !== "email"); };
  });
  function dest() { return document.querySelector('input[name="dest"]:checked').value; }
  function summary() {
    var names = S.services.filter(function (s) { return S.picked.indexOf(s.code) >= 0; }).map(function (s) { return "• " + s.short; });
    var txt = names.join("\n") + (S.address ? "\n🏠 " + S.address : "") + "\n💰 Сумма: " + rub(total());
    $("summary").textContent = txt; $("pay").textContent = "Оплатить " + rub(total());
    return txt;
  }
  $("offer").onclick = function (e) { e.preventDefault(); openLink(SITE + "offerta.html"); };
  function pay(dupOk) {
    var err = $("dest-error"); err.classList.add("hidden");
    var d = dest(), body = { order_id: S.order, services: S.picked,
      delivery: d === "email" ? "email" : (PLATFORM === "tg" ? "telegram" : "max_self"), email: $("email").value.trim() };
    if (dupOk) body.dup_ok = true;
    var b = $("pay"); b.disabled = true; b.textContent = "⏳ Создаём ссылку на оплату…";
    post("order", body).then(function (r) {
      b.disabled = false; summary();
      if (r.dup) {
        if (confirm("По адресу " + (r.address || "") + " такая услуга уже оформлялась (" + r.when + "). Нужна ещё одна?")) pay(true);
        return;
      }
      if (!r.ok) { err.textContent = r.error || "Не получилось. Попробуйте ещё раз."; err.classList.remove("hidden"); return; }
      S.order = r.order_id; S.payUrl = r.pay_url || ""; S.price = r.price;
      $("pay-summary").textContent = "🧾 Заказ " + r.order_id + "\n" + summary();
      if (r.test) {
        $("pay-icon").textContent = "🧪"; $("pay-title").textContent = "Просмотр: оплата выключена";
        $("pay-text").textContent = "В настоящем приложении здесь откроется оплата ЮKassa, а в чат с ботом придёт заказ с кнопкой «Оплатить».";
        $("pay-again").classList.add("hidden");
      } else {
        $("pay-text").textContent = (r.again ? "Этот заказ уже создан — даём ту же ссылку. " : "")
          + "Оплатите заказ на странице ЮKassa. Оплата подтвердится сама в течение минуты. Ссылка действует 1 час. Заказ с кнопкой оплаты продублировали в чат с ботом.";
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
  $("close").onclick = function () { try { if (W && W.close) { W.close(); return; } } catch (e) {} history.back(); };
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
          $("pay-text").textContent = "Заказ в работе. Вернитесь в чат с ботом и подтвердите адрес объекта — после этого отправим запрос в КГИОП.";
          $("pay-again").classList.add("hidden");
        } else if (r.ok && r.status === "cancelled") {
          clearInterval(timer);
          $("pay-icon").textContent = "⌛"; $("pay-title").textContent = "Ссылка на оплату истекла";
          $("pay-text").textContent = "Деньги не списаны. Заказ сохранён: оплатить можно кнопкой в чате с ботом.";
          $("pay-again").classList.add("hidden");
        }
      }).catch(function () {});
    }, 5000);
  }

  // --- старт ---
  if (TG) { TG.ready(); TG.expand(); }
  if (MX && MX.ready) { try { MX.ready(); } catch (e) {} }
  if (PREVIEW) $("preview-note").classList.remove("hidden");
  fetch(API + "config").then(function (r) { return r.json(); }).then(function (c) {
    S.services = c.services; S.egrnBot = c.egrn_bot || {}; renderSvc();
  }).catch(function () { $("svc-list").textContent = "Нет связи с сервером. Закройте и откройте приложение ещё раз."; });
})();

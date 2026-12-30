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
  var SITE = new URL("../", location.href).href;  // согласие и оферта — с того же адреса, что приложение: их два, github.io и spravki-app.vseti-site.ru (Проектирование e4b44c99)

  var S = { services: [], picked: [], order: "", address: "", files: 0, payUrl: "", price: 0, egrnBot: {},
            mode: "file", addr: "", addrOk: false, asked: 0, job: "" };
  function $(id) { return document.getElementById(id); }
  function show(id) {
    Array.prototype.forEach.call(document.querySelectorAll(".screen"), function (s) { s.classList.add("hidden"); });
    if (id !== "s-doc") S.cur = id;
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
  // ── Файлы по образцу «Выписок ЕГРН» (14.12.2026, Сергей принял у них): главная кнопка — скачать методом площадки
  // downloadFile (MAX велит так, ссылкой «не поддерживается», dev.max.ru/docs/webapps/bridge; Telegram — с версии 8.0);
  // «Открыть» — страницы картинками прямо здесь; «Прислать в чат» — файлом от бота; «На почту» — запасной путь.
  // Ссылку на файл в браузере не открываем никогда: там виден адрес посредника (Сергей через KATE 14.12.2026).
  function esc(t) { return String(t == null ? "" : t).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function latin(n) {
    var L = "a b v g d e e zh z i y k l m n o p r s t u f kh ts ch sh sch  y  e yu ya".split(" "), A = "абвгдеёжзийклмнопрстуфхцчшщъыьэюя";
    return String(n || "file").replace(/[а-яё]/gi, function (c) {
      var i = A.indexOf(c.toLowerCase()), t = L[i] || ""; return c === c.toLowerCase() ? t : t.charAt(0).toUpperCase() + t.slice(1);
    }).replace(/[^\w.\-]+/g, "_").replace(/^_+|_+$/g, "") || "file";
  }
  var PLAT = (W && W.platform) || "";
  var MOB = PLAT === "ios" || /^android/.test(PLAT);
  function fileUrl(f, adm) { return API + "file?t=" + encodeURIComponent(f.token) + (adm ? "&a=1" : ""); }
  function fpress(f, what) { post("fpress", { t: f.token, what: what, plat: PLAT }).catch(function () {}); }
  function say(box, html, kind) {
    if (!box) { if (html) alert(html.replace(/<[^>]+>/g, " ")); return; }
    box.className = "dlnote" + (kind ? " " + kind : "") + (html ? "" : " hidden"); box.innerHTML = html || "";
  }
  function saveFile(f, box, adm) {
    var url = fileUrl(f, adm), name = latin(f.name), t0 = Date.now();
    var place = PLAT === "ios" ? "Он сохранён в телефоне, ищите его в приложении «Файлы»" : MOB ? "Он в «Загрузках» телефона" : "Он в папке «Загрузки»";
    // Где искать — по телефону; второе скачивание того же файла за 15 минут — человек, похоже, не нашёл первый:
    // подсказка крупнее, с «Открыть» и почтой (Сергей через KATE 23.12.2026, по образцу «Выписок ЕГРН»)
    var how = PLAT === "ios" ? "Откройте приложение «Файлы» и найдите файл по названию." :
      MOB ? "Откройте приложение «Файлы» или «Мои файлы» → «Загрузки»." : "";
    var key = "dl:" + f.token, prev = 0;
    try { prev = +localStorage.getItem(key) || 0; if (!adm) localStorage.setItem(key, String(t0)); } catch (e) {}
    var again = !adm && prev && t0 - prev < 15 * 60000;
    var done = function () {
      if (!again) { say(box, "✅ <b>Файл скачан.</b> " + place + ":<br><b>" + esc(name) + "</b>" + (how ? "<br>" + how : ""), "good"); return; }
      say(box, "📂 <b>Этот файл уже у вас в телефоне</b> — скачан и в прошлый раз. " + place + ":<br><b>" + esc(name) + "</b>" +
        (how ? "<br>" + how : "") + "<br>Прочитать его можно и здесь — кнопка «Открыть». " +
        (f.mail && !f.mail.bounced ? "Он и на вашей почте " + esc(f.mail.to) + " — письмо " + esc(f.mail.at || "уже ушло") + ". Не видно — посмотрите «Спам»." :
         "Или пришлём его на почту — в «Моих заказах»."), "loud");
    };
    var fail = function () { if (!adm) fpress(f, "dl_fail"); say(box, "Телефон не скачал файл. Нажмите «Открыть» или «Прислать в чат».", "bad"); };
    var wait = function (left) {  // «скачан» пишем, когда сервер отдал файл целиком
      if (adm) { setTimeout(done, 1500); return; }
      post("fstate", { t: f.token }).then(function (d) {
        if (d.ago != null && d.ago * 1000 < Date.now() - t0 + 2000) { setTimeout(done, 800); return; }
        if (left > 0) setTimeout(function () { wait(left - 1); }, 1500);
        else say(box, "⏳ Файл ещё скачивается. Когда закончится: " + place.charAt(0).toLowerCase() + place.slice(1) + ". Нет файла? Нажмите «Прислать в чат».");
      }).catch(done);
    };
    var got = function () { if (!adm) fpress(f, "dl_ok"); wait(8); };
    var blob = function () {  // компьютер и веб-версия: обычное сохранение файла, без перехода по ссылке
      fetch(url).then(function (r) { if (!r.ok) throw new Error(r.status); return r.blob(); }).then(function (b) {
        var a = document.createElement("a"), u = URL.createObjectURL(b);
        a.href = u; a.download = f.name || name; document.body.appendChild(a); a.click(); a.remove();
        setTimeout(function () { URL.revokeObjectURL(u); }, 60000);
        if (!adm) fpress(f, "dl_ok"); done();
      }).catch(fail);
    };
    if (!adm) fpress(f, "press_dl");
    say(box, "⏳ Скачиваем файл…");
    try {
      if (TG && TG.downloadFile && TG.isVersionAtLeast && TG.isVersionAtLeast("8.0")) {
        TG.downloadFile({ url: url, file_name: name }, function (ok) {
          if (ok) got(); else { if (!adm) fpress(f, "dl_no"); say(box, "Скачивание отменено."); }
        });
        return;
      }
      if (MX && MX.downloadFile && PLAT !== "web") {
        Promise.resolve(MX.downloadFile(url, name)).then(function (r) {
          if (r && r.status === "cancelled") { if (!adm) fpress(f, "dl_no"); say(box, "Скачивание отменено."); } else got();
        }, function () { if (MOB) fail(); else blob(); });
        return;
      }
    } catch (e) {}
    if (MOB) fail(); else blob();
  }

  // Файл в чат с ботом. В Telegram бот без разрешения писать не может — сначала спрашиваем
  function toChat(f, box, cb) {
    say(box, "⏳ Отправляем в чат…");
    var go = function () {
      post("ftochat", { t: f.token }).then(function (d) {
        if (d.status === "ok") {
          f.mid = d.mid || f.mid || ""; f.bot = d.bot_url;
          say(box, "✅ " + (d.again ? "Файл уже" : "Файл") + " в чат с ботом. Там его можно открыть, сохранить и переслать." +
            '<button class="link" data-botchat="1">Открыть чат</button>' + (canShare(f) ? '<button class="link" data-share="1">Переслать в MAX</button>' : ""), "good");
          bindNote(f, box);
          if (cb) cb(d);
          return;
        }
        f.bot = d.bot_url;
        say(box, d.status === "nochat" ? "Чат с ботом у вас ещё не открыт. Откройте его, нажмите «Начать», вернитесь сюда и нажмите ещё раз." +
          '<button class="link" data-botchat="1">Открыть чат</button>' : "Отправить в чат не получилось. Скачайте файл или попробуйте ещё раз.", "bad");
        bindNote(f, box);
      }).catch(function () { say(box, "Нет связи. Попробуйте ещё раз.", "bad"); });
    };
    if (TG && TG.requestWriteAccess) { try { TG.requestWriteAccess(function () { go(); }); return; } catch (e) {} }
    go();
  }
  function canShare(f) { return MX && MX.shareMaxContent && PLAT !== "web" && !!f.mid; }
  function share(f, box) {  // переслать сообщение бота с файлом — окном выбора чата самого MAX
    if (!canShare(f)) { toChat(f, box, function () { if (canShare(f)) share(f, box); }); return; }
    Promise.resolve(MX.shareMaxContent({ mid: f.mid, chatType: "DIALOG" })).then(function (r) {
      if (r && r.status === "shared") { fpress(f, "share"); say(box, "✅ Переслали.", "good"); }
    }, function () { say(box, 'Переслать отсюда не получилось. Файл в чате с ботом, перешлите его оттуда.<button class="link" data-botchat="1">Открыть чат</button>', "bad"); bindNote(f, box); });
  }
  function openChat(url) {
    try {
      if (MX && MX.openMaxLink) { MX.openMaxLink(url); return; }
      if (TG && TG.openTelegramLink) { TG.openTelegramLink(url); return; }
    } catch (e) {}
    openLink(url);
  }
  function bindNote(f, box) {
    Array.prototype.forEach.call(box.querySelectorAll("[data-botchat]"), function (b) { b.onclick = function (e) { e.stopPropagation(); openChat(f.bot || (TG ? "https://t.me/kgiop_spravka_bot" : "https://max.ru/id780453702801_1_bot")); }; });
    Array.prototype.forEach.call(box.querySelectorAll("[data-share]"), function (b) { b.onclick = function (e) { e.stopPropagation(); share(f, box); }; });
  }

  // «Открыть»: страницы PDF картинками (сервер, pdftoppm), картинка — как есть; всё внутри приложения
  var DOC = { f: null, back: "s-chat", adm: false };
  function viewDoc(f, adm) {
    var box = $("doc-pages");
    DOC.f = f; DOC.adm = !!adm; DOC.back = S.cur || "s-chat";
    box.className = "doc"; $("doc-zoom").textContent = "🔍 Крупнее";
    say($("doc-note"), "");
    $("doc-share").classList.toggle("hidden", !!adm);
    $("doc-share").textContent = MX ? "📤 Поделиться" : "💬 Прислать в чат";
    show("s-doc");
    if (!adm) fpress(f, "press_open");
    if (/\.(jpe?g|png)$/i.test(f.name || "")) { box.innerHTML = '<img alt="" src="' + esc(fileUrl(f, true)) + '">'; return; }
    box.innerHTML = '<p class="muted">Готовим страницы…</p>';
    post("fview", { t: f.token }).then(function (r) {
      if (DOC.f !== f) return;
      if (r.status !== "ok") { box.innerHTML = '<p class="muted">Показать здесь не получилось. Скачайте файл кнопкой ниже или напишите нам.</p>'; return; }
      box.innerHTML = r.pages.map(function (p, i) {
        return '<img alt="Страница ' + (i + 1) + '" src="' + esc(API + p) + '"' + (i > 1 ? ' loading="lazy"' : "") + ">";
      }).join("") + (r.cut ? '<p class="muted">Показаны первые ' + r.pages.length + " страниц, остальные — в файле.</p>" : "");
    }).catch(function () { box.innerHTML = '<p class="muted">Нет связи. Вернитесь и попробуйте ещё раз.</p>'; });
  }

  // Блок файла. opt.full — выдача клиенту: главная «Скачать», «Открыть», «В чат» (почта — mailBox, одна на заказ);
  // иначе (файл клиента, просмотр Сергея) — строка «Открыть · Скачать». opt.adm — смотрит Сергей
  function fileRow(f, opt) {
    opt = opt || {};
    var pdf = /\.pdf$/i.test(f.name || ""), viewable = pdf || /\.(jpe?g|png)$/i.test(f.name || "");
    var d = document.createElement("div"); d.className = opt.full ? "fbox" : "file";
    d.onclick = function (e) { e.stopPropagation(); };
    var note = function () { var n = document.createElement("div"); n.className = "dlnote hidden"; return n; };
    var btn = function (cls, text, fn) { var b = document.createElement("button"); b.className = cls; b.textContent = text; b.onclick = fn; d.appendChild(b); return b; };
    var nm = document.createElement("span"); nm.className = "fname"; nm.textContent = "📄 " + f.name; d.appendChild(nm);
    if (!opt.full) {
      var n0 = note();
      if (viewable) btn("link", "Открыть", function () { viewDoc(f, opt.adm); });
      btn("link", "Скачать", function () { saveFile(f, n0, opt.adm); });
      d.appendChild(n0);
      return d;
    }
    var n1 = note(), n2 = note();
    btn("main", pdf ? "📥 Скачать файл PDF" : "📥 Скачать файл", function () { saveFile(f, n1); });
    d.appendChild(n1);
    if (viewable) btn("gb", "📄 Открыть", function () { viewDoc(f); });
    btn("gb", "💬 Прислать в чат " + (TG ? "Telegram" : "MAX"), function () { toChat(f, n2); });
    d.appendChild(n2);
    return d;
  }
  // Почта по заказу (Сергей через KATE 23.12.2026, по образцу «Выписок ЕГРН»): письмо уже уходило — видно, куда и когда,
  // и «Отправить на почту ещё раз» одним нажатием на ту же почту; вернулось — «не дошло» и сразу ввод адреса;
  // не уходило — «Отправить на почту» с вводом адреса
  function mailLine(m) {
    return "📧 Уже отправлено на почту <b>" + esc(m.to) + "</b>" + (m.at ? " " + esc(m.at) : "") + ". Не видно — посмотрите «Спам».";
  }
  function mailBox(o) {
    var box = document.createElement("div"); box.className = "mailbox";
    var area = document.createElement("div"), n = document.createElement("div"); n.className = "dlnote hidden";
    box.appendChild(area); box.appendChild(n);
    var send = function (b, args) {
      b.disabled = true; say(n, "⏳ Отправляем письмо…");
      args.order_id = o.id;
      post("fmail", args).then(function (r) {
        b.disabled = false;
        say(n, (r.status === "ok" ? "✅ " : "") + esc(r.text || "Письмо сейчас не ушло. Попробуйте ещё раз или напишите нам."), r.status === "ok" ? "good" : "bad");
        if (r.status === "ok" && r.mail) { o.mail = r.mail; (o.files || []).forEach(function (f) { f.mail = r.mail; }); draw(); }
      }).catch(function () { b.disabled = false; say(n, "Нет связи. Попробуйте ещё раз.", "bad"); });
    };
    var draw = function () {
      var m = o.mail, h = "";
      if (m && m.bounced) h = '<div class="dlnote bad">⚠️ Письмо на <b>' + esc(m.to) + "</b>" + (m.at ? " " + esc(m.at) : "") + " не дошло — проверьте адрес и введите верный:</div>";
      else if (m) h = '<div class="dlnote good">' + mailLine(m) + '</div><button class="gb" data-again="1">✉️ Отправить на почту ещё раз</button>' +
        '<button class="link" data-other="1">На другую почту</button>';
      else h = '<button class="gb" data-other="1">✉️ Отправить на почту</button>';
      area.innerHTML = h + '<div class="mailf' + (m && m.bounced ? "" : " hidden") + '"><input type="email" class="field" inputmode="email" autocomplete="email" placeholder="name@mail.ru"><button class="main">Отправить письмо</button></div>';
      var form = area.querySelector(".mailf"), inp = form.querySelector("input");
      var ag = area.querySelector("[data-again]"), ot = area.querySelector("[data-other]");
      if (ag) ag.onclick = function () { send(ag, { again: 1 }); };
      if (ot) ot.onclick = function () { form.classList.toggle("hidden"); if (!form.classList.contains("hidden")) inp.focus(); };
      form.querySelector("button").onclick = function () {
        var to = inp.value.trim();
        if (!to) { inp.focus(); return; }
        send(this, { email: to });
      };
    };
    draw();
    return box;
  }
  function rub(n) { return n + " ₽"; }
  $("doc-zoom").onclick = function () { var b = $("doc-pages"), big = b.classList.toggle("big"); this.textContent = big ? "🔍 Мельче" : "🔍 Крупнее"; };
  $("doc-save").onclick = function () { if (DOC.f) saveFile(DOC.f, $("doc-note"), DOC.adm); };
  $("doc-share").onclick = function () { if (!DOC.f) return; if (MX) share(DOC.f, $("doc-note")); else toChat(DOC.f, $("doc-note")); };
  $("doc-back").onclick = function () { DOC.f = null; show(DOC.back); };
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
    r.onchange = function () { $("email").classList.toggle("hidden", dest() !== "email"); contactBox(); };
  });
  // почта для чека и готового заказа — по желанию; выбрал ответ на Email — поле одно, обязательное (16.12.2026)
  function contactBox() { $("mail-label").classList.toggle("hidden", !S.askMail); $("contact").classList.toggle("hidden", !S.askMail || dest() === "email"); mailHint(); }
  // подсказка под полем; оплату не держит: негодную почту сервер в чек не берёт. Та же проверка — EMAIL_RE в receipts.py
  function mailHint() {
    var v = $(dest() === "email" ? "email" : "contact").value.trim();
    $("mail-bad").classList.toggle("hidden", !S.askMail || !v || (v !== S.badMail && /^[A-Za-z0-9_%+\-]+(\.[A-Za-z0-9_%+\-]+)*@[A-Za-z0-9\-]+(\.[A-Za-z0-9\-]+)*\.[A-Za-z0-9\-]{2,}$/.test(v)));
  }
  ["email", "contact"].forEach(function (id) {
    $(id).addEventListener("blur", mailHint);
    $(id).addEventListener("input", function () { if (!$("mail-bad").classList.contains("hidden")) mailHint(); });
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
  $("policy").onclick = function (e) { e.preventDefault(); openLink(SITE + "offerta.html#pd"); };
  $("offer").onclick = function (e) { e.preventDefault(); openLink(SITE + "offerta.html"); };
  function pay(dupOk) {
    var err = $("dest-error"); err.classList.add("hidden");
    var d = dest(), body = { order_id: S.order, services: S.picked, mode: S.mode,
      delivery: d === "email" ? "email" : (PLATFORM === "tg" ? "telegram" : "max_self"), email: $("email").value.trim() };
    if (S.askMail && d !== "email") body.contact = $("contact").value.trim();
    if (dupOk) body.dup_ok = true;
    var b = $("pay"); b.disabled = true; b.textContent = "⏳ Создаём ссылку на оплату…";
    post("order", body).then(function (r) {
      b.disabled = false; summary();
      if (r.dup) {
        if (confirm("По адресу " + (r.address || "") + " такая услуга уже оформлялась (" + r.when + "). Нужна ещё одна?")) pay(true);
        return;
      }
      if (!r.ok) { err.textContent = (S.appOnly ? (r.error || "").replace("напишите нам в чат с ботом", "напишите нам в разделе «Переписка»") : r.error) || "Не получилось. Попробуйте ещё раз."; err.classList.remove("hidden"); return; }
      S.order = r.order_id; S.payUrl = r.pay_url || ""; S.price = r.price; S.iphone = !!r.iphone_url;
      $("pay-summary").textContent = "🧾 Заказ " + r.order_id + "\n" + summary();
      if (r.test) {
        $("pay-icon").textContent = "🧪"; $("pay-title").textContent = "Просмотр: оплата выключена";
        $("pay-text").textContent = "В настоящем приложении здесь откроется оплата ЮKassa, а в чат с ботом придёт заказ с кнопкой «Оплатить».";
        $("pay-again").classList.add("hidden"); $("pay-iphone").classList.add("hidden");
      } else {
        $("pay-text").textContent = (r.again ? "Этот заказ уже создан — даём ту же ссылку. " : "")
          + "Оплатите заказ на странице ЮKassa. Оплата подтвердится сама в течение минуты. Ссылка действует 1 час."
          + (S.appOnly ? " Заказ с кнопкой оплаты есть и в разделе «Мои заказы»." : " Заказ с кнопкой оплаты продублировали в чат с ботом.");
        if (r.mail_bad) {  // в адресе ошибка или касса его не приняла: счёт создан без почты клиента
          S.badMail = (d === "email" ? body.email : body.contact) || ""; mailHint();
          $("pay-text").textContent += " В адресе почты, похоже, ошибка: чек туда не придёт, копия чека будет в разделе «Мои заказы».";
        }
        iphoneHint();
        $("pay-icon").textContent = "💳"; $("pay-title").textContent = "Оплата открыта"; $("pay-again").classList.remove("hidden");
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
  // Кнопка оплаты готового заказа: сервер спрашивает ЮKassa о прежних платежах и даёт рабочую ссылку (16.12.2026).
  // На экране оплаты «уже оплачен» не пишем: он сам сменится на «Оплата получена». Сервер не ответил — fallback, ссылка, что уже есть
  // «Оплатить в браузере» (iphone): во встроенном окне страница ЮKassa бывает белой (iPhone, Android) — сервер даёт адрес
  // страницы перехода, она открывает оплату в браузере телефона (KATE c9906409, ec29e237, 30.12.2026). Не дал — обычная ссылка.
  var IPHONE_LINE = "С iPhone или если страница оплаты не открывается, нажмите «Оплатить в браузере».";
  function iphoneHint() {
    $("pay-iphone").classList.toggle("hidden", !S.iphone);
    if (S.iphone) $("pay-text").textContent += " " + IPHONE_LINE;
  }
  function payOrder(id, fallback, btn, done, iphone) {
    var t = btn && btn.textContent;
    if (btn) { btn.disabled = true; btn.textContent = "⏳ Создаём ссылку на оплату…"; }
    function end(url, paid, error) {
      if (btn) { btn.disabled = false; btn.textContent = t; }
      if (url) openLink(url); else if (error && !(paid && btn && btn.id === "pay-again")) alert(S.appOnly ? error.replace("напишите нам в чат с ботом", "напишите нам в разделе «Переписка»") : error);
      if (done) done(url, paid);
    }
    post("order", { pay: id }).then(function (r) { end(r.ok ? (iphone && r.iphone_url) || r.pay_url : "", !!r.paid, r.error || "Не получилось. Попробуйте ещё раз."); })
      .catch(function () { end(fallback || "", false, "Нет связи с сервером. Попробуйте ещё раз."); });
  }
  $("pay-again").onclick = function () {
    payOrder(S.order, S.payUrl, this, function (url) {
      if (url) {
        S.payUrl = url; $("pay-icon").textContent = "💳"; $("pay-title").textContent = "Оплата открыта";
        $("pay-text").textContent = "Оплатите заказ на странице ЮKassa. Оплата подтвердится сама в течение минуты. Ссылка действует 1 час.";
        iphoneHint();
      }
      watch();  // оплачен по прежней ссылке — экран обновится сам
    });
  };
  $("pay-iphone").onclick = function () {
    payOrder(S.order, "", this, function () { watch(); }, true);
  };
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
          $("pay-again").classList.add("hidden"); $("pay-iphone").classList.add("hidden");
        } else if (r.ok && r.status === "cancelled") {
          clearInterval(timer);
          $("pay-icon").textContent = "⌛"; $("pay-title").textContent = "Ссылка на оплату истекла";
          $("pay-text").textContent = "Деньги не списаны. Заказ сохранён: оплатить можно кнопкой " + (S.appOnly ? "в разделе «Мои заказы»." : "в чате с ботом.");
        }
      }).catch(function () {});
    }, 5000);
  }

  window.KG = { post: post, show: show, openLink: openLink, payOrder: payOrder, saveFile: saveFile, fileRow: fileRow, mailBox: mailBox, viewDoc: viewDoc, DOC: DOC, share: share, toChat: toChat, PLATFORM: PLATFORM, INIT: INIT, API: API, W: W, PREVIEW: PREVIEW,
                setAppOnly: function (v) { S.appOnly = !!v; destLabel(); $("close").textContent = v ? "Открыть переписку" : "Вернуться в чат"; } };  // кабинет админа — admin.js

  // --- старт ---
  if (TG) { TG.ready(); TG.expand(); }
  if (MX && MX.ready) { try { MX.ready(); } catch (e) {} }
  if (PREVIEW) $("preview-note").classList.remove("hidden");
  // пункты — под этого человека: подпись площадки уходит POST-ом (охранное обязательство пока видит только админ)
  post("config", {}).catch(function () { return fetch(API + "config").then(function (r) { return r.json(); }); }).then(function (c) {
    S.services = c.services; S.egrnBot = c.egrn_bot || {}; renderSvc(); window.KG.setAppOnly(c.app_only); S.askMail = !!c.ask_mail; contactBox();
  }).catch(function () { $("svc-list").textContent = "Нет связи с сервером. Закройте и откройте приложение ещё раз."; });
})();

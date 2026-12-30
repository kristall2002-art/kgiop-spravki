(function () {
  "use strict";
  // «Мои заказы» и «Переписка» (11.12.2026): всё, что бот присылал клиенту, — с кнопками и файлами; вопрос — отсюда же
  var K = window.KG; if (!K) return;
  function $(id) { return document.getElementById(id); }
  var C = { msgs: [], sig: "", timer: null, seen: 0, busy: false };
  try { C.seen = +localStorage.getItem("kg_seen_" + K.PLATFORM) || 0; } catch (e) {}

  // --- навигация ---
  var NAV = ["s-svc", "s-orders", "s-chat"];
  var FLOW = ["s-svc", "s-egrn", "s-dest", "s-pay"];
  var show0 = K.show;
  K.show = function (id) {
    show0(id);
    var client = id.indexOf("s-cab") < 0 && id !== "s-feed";
    $("nav").classList.toggle("hidden", !client);
    var tab = FLOW.indexOf(id) >= 0 ? "s-svc" : id;
    Array.prototype.forEach.call(document.querySelectorAll("#nav button"), function (b) { b.classList.toggle("on", b.getAttribute("data-s") === tab); });
    clearInterval(C.timer);
    if (id === "s-chat") { load(true); C.timer = setInterval(load, 4000); }
    if (id === "s-orders") { orders(); C.timer = setInterval(function () { if (C.waitPay) orders(true); }, 5000); }
  };
  var lastFlow = "s-svc";
  Array.prototype.forEach.call(document.querySelectorAll("#nav button"), function (b) {
    b.onclick = function () {
      var cur = document.querySelector(".screen:not(.hidden)");
      if (cur && FLOW.indexOf(cur.id) >= 0) lastFlow = cur.id;
      var s = b.getAttribute("data-s");
      K.show(s === "s-svc" ? lastFlow : s);
    };
  });
  K.openChat = function () { K.show("s-chat"); };

  // --- текст бота: только безопасные теги ---
  var ALLOWED = { B: 1, STRONG: 1, I: 1, EM: 1, U: 1, S: 1, CODE: 1, PRE: 1, A: 1, BR: 1, BLOCKQUOTE: 1 };
  function safe(html, box) {
    var doc = new DOMParser().parseFromString("<div>" + (html || "") + "</div>", "text/html");
    (function walk(src, dst) {
      Array.prototype.forEach.call(src.childNodes, function (n) {
        if (n.nodeType === 3) { dst.appendChild(document.createTextNode(n.nodeValue)); return; }
        if (n.nodeType !== 1) return;
        if (!ALLOWED[n.tagName]) { walk(n, dst); return; }
        var el = document.createElement(n.tagName === "STRONG" ? "b" : n.tagName === "EM" ? "i" : n.tagName.toLowerCase());
        if (n.tagName === "A") {
          var href = n.getAttribute("href") || "";
          if (/^https?:\/\//i.test(href)) { el.href = href; el.onclick = function (e) { e.preventDefault(); K.openLink(href); }; }
        }
        walk(n, el); dst.appendChild(el);
      });
    })(doc.body.firstChild, box);
  }
  function when(ts) {
    if (!ts) return "";
    var d = new Date(ts * 1000), p = function (x) { return (x < 10 ? "0" : "") + x; };
    return p(d.getDate()) + "." + p(d.getMonth() + 1) + " " + p(d.getHours()) + ":" + p(d.getMinutes());
  }

  // «Скачать справку» (наш адрес spravki.vseti-site.ru): скачать методом площадки, без него — ссылкой
  function dlUrl(url) {
    var W = K.W, name = "spravka_kgiop.pdf";
    try {
      if (K.PLATFORM === "tg" && W && W.downloadFile && W.isVersionAtLeast && W.isVersionAtLeast("8.0")) { W.downloadFile({ url: url, file_name: name }); return; }
      if (K.PLATFORM === "max" && W && W.downloadFile) { W.downloadFile(url, name); return; }
    } catch (e) {}
    K.openLink(url);
  }

  // --- переписка ---
  function render() {
    var box = $("chat-list"); box.innerHTML = "";
    if (!C.msgs.length) { var p = document.createElement("p"); p.className = "muted"; p.textContent = "Пока сообщений нет. Здесь появятся шаги по заказу, готовые документы и наши ответы."; box.appendChild(p); return; }
    C.msgs.forEach(function (m) {
      var d = document.createElement("div"); d.className = "msg " + m.dir + (m.old ? " old" : "");
      var t = document.createElement("div"); safe(m.text, t); d.appendChild(t);
      (m.files || []).forEach(function (f) {
        d.appendChild(K.fileRow(f, { full: m.dir === "out" }));
      });
      if (m.buttons && m.buttons.length) {
        var kb = document.createElement("div"); kb.className = "kb";
        m.buttons.forEach(function (row) {
          var r = document.createElement("div");
          row.forEach(function (b) {
            var btn = document.createElement("button"); btn.textContent = b.t || "";
            btn.onclick = function () {
              if (b.pay) { K.payOrder(b.pay, b.url, btn, null, b.iphone); return; }  // оплата — всегда рабочей ссылкой, не той, что в кнопке
              if (b.url && /^https:\/\/spravki\.vseti-site\.ru\//.test(b.url)) { dlUrl(b.url); return; }  // «Скачать справку» — методом площадки
              if (b.url) { K.openLink(b.url); return; }
              if (b.cb === "order_start") { K.show("s-svc"); return; }  // заказ — экранами приложения: там же выписка и оплата
              Array.prototype.forEach.call(kb.querySelectorAll("button"), function (x) { x.disabled = true; });
              K.post("chat/press", { payload: b.cb, msg: m.id }).then(function (res) {
                if (!res.ok && res.error) alert(res.error);
                load(true); setTimeout(load, 1500);
              }).catch(function () { alert("Нет связи с сервером. Попробуйте ещё раз."); load(true); });
            };
            r.appendChild(btn);
          });
          kb.appendChild(r);
        });
        d.appendChild(kb);
      }
      if (m.dir !== "sys") { var w = document.createElement("span"); w.className = "when"; w.textContent = when(m.ts); d.appendChild(w); }
      box.appendChild(d);
    });
  }
  function load(scroll) {
    if (K.PREVIEW) { C.msgs = [{ id: 1, dir: "out", ts: Date.now() / 1000, text: "Просмотр: здесь будет переписка клиента с ботом.", buttons: [], files: [] }]; render(); return; }
    if (document.visibilityState === "hidden") return;  // приложение свёрнуто — клиент не в нём, уведомление об ответе должно уйти в чат
    if (C.busy) return; C.busy = true;
    var isOpen = !$("s-chat").classList.contains("hidden") && document.visibilityState !== "hidden";  // ответ клиент видит — серверу: уведомление прочитано
    K.post("chat", { open: isOpen ? 1 : 0 }).then(function (r) {
      C.busy = false;
      if (!r.ok) return;
      var sig = JSON.stringify(r.messages);
      var top = r.messages.length ? r.messages[r.messages.length - 1].id : 0;
      var onChat = !$("s-chat").classList.contains("hidden");
      if (onChat) { C.seen = Math.max(C.seen, top); try { localStorage.setItem("kg_seen_" + K.PLATFORM, C.seen); } catch (e) {} }
      var fresh = r.messages.filter(function (m) { return m.id > C.seen && m.dir === "out" && !m.old; }).length;
      $("n-chat").textContent = fresh ? fresh : "";
      if (r.orders) C.orders = r.orders;
      if (sig === C.sig) return;
      var grew = r.messages.length !== C.msgs.length;
      C.msgs = r.messages; C.sig = sig;
      if (onChat) { render(); if (scroll === true || grew) window.scrollTo(0, document.body.scrollHeight); }
    }).catch(function () { C.busy = false; });
  }
  function send() {
    var t = $("chat-text").value.trim(); if (!t) return;
    var b = $("chat-send"); b.disabled = true;
    K.post("chat/send", { text: t }).then(function (r) {
      b.disabled = false;
      if (!r.ok) { alert(r.error || "Не получилось. Попробуйте ещё раз."); return; }
      $("chat-text").value = ""; $("chat-text").rows = 1;
      load(true); setTimeout(load, 2500);
    }).catch(function () { b.disabled = false; alert("Нет связи с сервером. Попробуйте ещё раз."); });
  }
  $("chat-send").onclick = send;
  $("chat-file").onchange = function () {
    var fs = this.files; if (!fs || !fs.length) return;
    var fd = new FormData(); fd.append("platform", K.PLATFORM); fd.append("initData", K.INIT); if (K.PREVIEW) fd.append("preview", K.PREVIEW);
    Array.prototype.forEach.call(fs, function (f) { fd.append("files[]", f, f.name); });
    var inp = this;
    fetch(K.API + "chat/upload", { method: "POST", body: fd }).then(function (r) { return r.json(); }).then(function (d) {
      inp.value = "";
      if (!d.ok) { alert(d.error || "Не получилось. Попробуйте ещё раз."); return; }
      load(true);
    }).catch(function () { inp.value = ""; alert("Нет связи с сервером. Попробуйте ещё раз."); });
  };
  $("chat-text").oninput = function () { this.rows = Math.min(5, (this.value.match(/\n/g) || []).length + 1); };

  // --- мои заказы ---
  function orders(quiet) {
    var box = $("orders-list");
    if (K.PREVIEW) { box.innerHTML = '<p class="muted">Просмотр: здесь будут заказы клиента.</p>'; return; }
    if (!quiet) box.innerHTML = '<p class="muted">⏳ Загружаем…</p>';
    K.post("chat", { orders: 1, open: 0 }).then(function (r) {
      box.innerHTML = "";
      var list = (r && r.orders) || [];
      C.waitPay = list.some(function (o) { return o.id === C.focus && o.status === "pending"; });
      if (!list.length) { var p = document.createElement("p"); p.className = "muted"; p.textContent = "Заказов пока нет."; box.appendChild(p); return; }
      list.forEach(function (o) {
        var d = document.createElement("div"); d.className = "order" + (o.id === C.focus ? " focus" : "");
        var b = document.createElement("b"); b.textContent = o.services + " · " + o.sum + " ₽"; d.appendChild(b);
        if (o.address) { var a = document.createElement("small"); a.textContent = "🏠 " + o.address; d.appendChild(a); }
        var n = document.createElement("small"); n.textContent = "Заказ " + o.id + " от " + o.created.split("-").reverse().join("."); d.appendChild(n);
        var st = document.createElement("span"); st.className = "st"; st.textContent = o.status_text; d.appendChild(st);
        (o.files || []).forEach(function (f) {
          f.mail = o.mail;
          d.appendChild(K.fileRow(f, { full: true }));
        });
        if ((o.files || []).length) d.appendChild(K.mailBox(o));
        var acts = document.createElement("div"); acts.className = "acts2";
        if (o.pay_url) { var pb = document.createElement("button"); pb.textContent = "Оплатить"; pb.onclick = function () { K.payOrder(o.id, o.pay_url, pb, function () { orders(true); }); }; acts.appendChild(pb); }
        if (o.pay_url) { var ib = document.createElement("button"); ib.textContent = "🌐 Оплатить в браузере"; ib.onclick = function () { K.payOrder(o.id, o.pay_url, ib, function () { orders(true); }, true); }; acts.appendChild(ib); }
        var cb = document.createElement("button"); cb.className = "g"; cb.textContent = "Переписка"; cb.onclick = K.openChat; acts.appendChild(cb);
        if (o.receipt) {
          var rb = document.createElement("button"), rn = document.createElement("div"); rb.className = "g"; rb.textContent = "🧾 Копия чека";
          rb.onclick = function () {
            rb.disabled = true; rn.className = "dlnote"; rn.textContent = "⏳ Готовим копию чека…";
            K.post("receipt", { order_id: o.id }).then(function (r) {
              rb.disabled = false;
              if (!r.ok) { rn.textContent = r.error || "Не получилось. Попробуйте ещё раз."; return; }
              rn.className = "hidden"; rb.classList.add("hidden"); d.insertBefore(K.fileRow(r.file, { full: true }), acts);
            }).catch(function () { rb.disabled = false; rn.textContent = "Нет связи с сервером. Попробуйте ещё раз."; });
          };
          acts.appendChild(rb); d.appendChild(rn);
        }
        d.appendChild(acts);
        box.appendChild(d);
        if (o.id === C.focus && !quiet) setTimeout(function () { d.scrollIntoView({ block: "center" }); }, 50);
      });
    }).catch(function () { box.innerHTML = '<p class="muted">Нет связи с сервером. Попробуйте ещё раз.</p>'; });
  }

  // --- старт: из уведомления в чате — сразу в переписку ---
  var Q = new URLSearchParams(location.search), sp = "";
  try { sp = (K.W && K.W.initDataUnsafe && K.W.initDataUnsafe.start_param) || ""; } catch (e) {}
  if (/^o_/.test(sp)) { C.focus = sp.slice(2); K.show("s-orders"); }  // возврат после оплаты — на экран заказа
  else if (sp === "orders") K.show("s-orders");
  else if (sp === "services") { K.show("s-chat"); K.post("chat/press", { payload: "svc_header", msg: 0 }).then(function () { load(true); setTimeout(load, 2000); }); }
  else if (Q.get("open") === "chat" || sp === "chat") {  // кнопка бота: есть заказ или наш ответ — «Переписка», иначе остаёмся на начале заказа
    if (K.PREVIEW) K.show("s-chat");
    else K.post("chat", { enter: 1 }).then(function (r) {
      if (r && r.to_chat === false) load(); else if (!$("s-svc").classList.contains("hidden")) K.show("s-chat");
    }).catch(function () {});
  }
  else if (!K.PREVIEW) load();
  setInterval(function () { if ($("s-chat").classList.contains("hidden")) load(); }, 30000);
})();

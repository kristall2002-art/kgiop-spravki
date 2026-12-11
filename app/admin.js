(function () {
  "use strict";
  // Кабинет админа (01.12.2026): виден только тем, кого сервер по подписи площадки признал админом
  var K = window.KG; if (!K || !K.INIT) return;
  function $(id) { return document.getElementById(id); }
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  var D = null, tab = "orders", lastClient = "s-svc";

  K.post("whoami", {}).then(function (r) {
    if (!r.admin) return;
    $("adm-switch").classList.remove("hidden");
    Array.prototype.forEach.call(document.querySelectorAll("#adm-switch button"), function (b) {
      b.onclick = function () { view(b.getAttribute("data-v")); };
    });
  }).catch(function () {});

  function view(v) {
    Array.prototype.forEach.call(document.querySelectorAll("#adm-switch button"), function (b) { b.classList.toggle("on", b.getAttribute("data-v") === v); });
    if (v === "client") { K.show(lastClient); return; }
    var cur = document.querySelector(".screen:not(.hidden)");
    if (cur && cur.id.indexOf("s-cab") < 0 && cur.id !== "s-feed") lastClient = cur.id;
    K.show(v === "cab" ? "s-cab" : "s-feed");
    load();
  }

  function load() {
    return K.post("admin", {}).then(function (r) { if (!r.ok) return; D = r; render(); });
  }

  Array.prototype.forEach.call(document.querySelectorAll("#cab-tabs button"), function (b) {
    b.onclick = function () { tab = b.getAttribute("data-t"); render(); };
  });

  function said(box, list, err) {
    var s = $(box); s.className = err ? "status err" : "status"; s.style.whiteSpace = "pre-line";
    s.textContent = (list || []).join("\n") || "Готово."; s.classList.remove("hidden");
  }

  function act(body, box, btn) {
    if (btn) { btn.disabled = true; btn.dataset.t = btn.textContent; btn.textContent = "⏳"; }
    return K.post("admin/act", body).then(function (r) {
      said(box, r.said || [r.error], !r.ok);
      return load();
    }).catch(function () { said(box, ["Нет связи с сервером."], true); })
      .then(function () { if (btn) { btn.disabled = false; btn.textContent = btn.dataset.t; } });
  }

  function buttons(wrap, list, box) {
    (list || []).forEach(function (b) {
      if (b.url) { var a = el("a", "", b.text); a.href = "#"; a.onclick = function (e) { e.preventDefault(); K.openLink(b.url); }; wrap.appendChild(a); return; }
      var x = el("button", /отправ|верно|оформ|подтверд|✅/i.test(b.text) ? "pri" : "", b.text);
      x.onclick = function () { act({ kind: "press", payload: b.press, target: b.platform }, box, x); };
      wrap.appendChild(x);
    });
  }

  function replyBox(card, platform, uid) {
    var r = card.querySelector(".reply"); if (r) { r.remove(); return; }
    r = el("div", "reply"); var t = el("textarea"); t.placeholder = "Ответ клиенту — уйдёт от бота «Ответ техподдержки»";
    var go = el("button", "go", "Отправить ответ"); go.style.marginTop = "6px";
    go.onclick = function () { if (!t.value.trim()) return; act({ kind: "reply", uid: uid, text: t.value, target: platform }, "cab-said", go); };
    r.appendChild(t); r.appendChild(go); card.appendChild(r); t.focus();
  }

  // переписка клиента в приложении, с файлами (11.12.2026)
  function chatBox(card, platform, uid) {
    var r = card.querySelector(".cchat"); if (r) { r.remove(); return; }
    r = el("div", "cchat"); r.appendChild(el("p", "muted", "⏳ Загружаем переписку…")); card.appendChild(r);
    K.post("admin/chat", { target: platform, uid: uid }).then(function (d) {
      r.innerHTML = "";
      if (!d.ok || !d.messages.length) { r.appendChild(el("p", "muted", d.error || "В приложении переписки нет.")); return; }
      d.messages.forEach(function (m) {
        var t = (m.text || "").replace(/<br\s*\/?>/g, "\n").replace(/<[^>]+>/g, "").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
        var b = el("div", "msg " + m.dir, (m.dir === "in" ? "👤 " : m.dir === "sys" ? "" : "🤖 ") + t);
        (m.files || []).forEach(function (f) {
          var a = el("div", "file", "📄 " + f.name + " — скачать");
          a.onclick = function () { K.openLink(K.API + "file?t=" + encodeURIComponent(f.token)); };
          b.appendChild(a);
        });
        r.appendChild(b);
      });
    }).catch(function () { r.innerHTML = ""; r.appendChild(el("p", "muted", "Нет связи с сервером.")); });
  }

  function render() {
    if (!D) return;
    // наверху — кнопки, что были в панели админа бота
    var top = $("cab-top"); top.innerHTML = "";
    D.top.forEach(function (b) { var x = el("button", "", b.text); x.onclick = function () { act({ kind: "press", payload: b.press, target: b.platform }, "cab-said", x); }; top.appendChild(x); });
    var rb = el("button", "", "🔄 Обновить"); rb.onclick = function () { load(); }; top.appendChild(rb);
    $("code-box").classList.toggle("hidden", !D.login.need_code);
    var w = $("cab-wait"); w.classList.toggle("hidden", !D.wait.length);
    w.innerHTML = ""; if (D.wait.length) { w.appendChild(el("b", "", "⚠️ Ждут вас: ")); w.appendChild(document.createTextNode(D.wait.join(", "))); }
    $("n-orders").textContent = D.paid_open || ""; $("n-clients").textContent = D.clients.filter(function (c) { return c.waiting; }).length || "";
    Array.prototype.forEach.call(document.querySelectorAll("#cab-tabs button"), function (b) { b.classList.toggle("on", b.getAttribute("data-t") === tab); });
    ["orders", "week", "clients"].forEach(function (t) { $("t-" + t).classList.toggle("hidden", t !== tab); });

    var lo = $("t-orders"); lo.innerHTML = "";
    if (!D.orders.length) lo.appendChild(el("p", "muted", "Открытых заказов нет."));
    D.orders.forEach(function (o) {
      var c = el("div", "card"), top = el("div", "top");
      top.appendChild(el("div", "name", o.name)); top.appendChild(el("span", "chip " + (o.kind === "warn" ? "warn" : ""), o.chip)); c.appendChild(top);
      c.appendChild(el("div", "sub", o.services + " · " + o.sum + " ₽\n" + (o.address ? "🏠 " + o.address + "\n" : "") + o.why + "\n" + (o.platform === "max" ? "MAX" : "Telegram") + " · " + o.id + " · " + o.created));
      var a = el("div", "acts"); buttons(a, o.buttons, "cab-said");
      var m = el("button", "", "💬"); m.title = "Ответить клиенту"; m.onclick = function () { replyBox(c, o.platform, o.uid); }; a.appendChild(m);
      var v = el("button", "", "📄 Переписка"); v.onclick = function () { chatBox(c, o.platform, o.uid); }; a.appendChild(v);
      c.appendChild(a); lo.appendChild(c);
    });

    var wk = $("t-week"); wk.innerHTML = "";
    var tb = el("table", "week"), h = el("tr"); ["День", "Разговоры", "Заказы", "Оплачено", "Сумма"].forEach(function (x) { h.appendChild(el("th", "", x)); }); tb.appendChild(h);
    var tot = { talks: 0, orders: 0, paid: 0, sum: 0 };
    D.week.forEach(function (d) {
      var r = el("tr"); r.appendChild(el("td", "", d.day.slice(8) + "." + d.day.slice(5, 7)));
      ["talks", "orders", "paid"].forEach(function (k) { r.appendChild(el("td", "", d[k])); tot[k] += d[k]; });
      r.appendChild(el("td", "", d.sum + " ₽")); tot.sum += d.sum; tb.appendChild(r);
    });
    var tr = el("tr"); tr.style.fontWeight = "700"; tr.appendChild(el("td", "", "Итого"));
    ["talks", "orders", "paid"].forEach(function (k) { tr.appendChild(el("td", "", tot[k])); }); tr.appendChild(el("td", "", tot.sum + " ₽")); tb.appendChild(tr);
    wk.appendChild(tb);

    var lc = $("t-clients"); lc.innerHTML = "";
    if (!D.clients.length) lc.appendChild(el("p", "muted", "За неделю никто не писал."));
    D.clients.forEach(function (k) {
      var c = el("div", "card"), top = el("div", "top");
      top.appendChild(el("div", "name", k.name)); top.appendChild(el("span", "chip " + (k.waiting ? "warn" : "ok"), k.waiting ? "ждёт ответа" : "отвечено"));
      c.appendChild(top); c.appendChild(el("div", "sub", (k.platform === "max" ? "MAX" : "Telegram") + " · " + k.ago + "\n" + k.last));
      var a = el("div", "acts"), m = el("button", k.waiting ? "pri" : "", "💬 Ответить"); m.onclick = function () { replyBox(c, k.platform, k.uid); };
      var v = el("button", "", "📄 Переписка"); v.onclick = function () { chatBox(c, k.platform, k.uid); }; a.appendChild(v);
      a.appendChild(m); c.appendChild(a); lc.appendChild(c);
    });

    var lf = $("feed-list"); lf.innerHTML = "";
    if (!D.feed.length) lf.appendChild(el("p", "muted", "Пока пусто: здесь появятся новые сообщения ботов."));
    D.feed.forEach(function (f) {
      var c = el("div", "card"); c.appendChild(el("div", "src", (f.src === "max" ? "MAX-бот" : "Telegram-бот") + " · " + f.ago));
      var t = el("div", "sub", f.text); t.style.color = "var(--fg)"; c.appendChild(t);
      if (f.buttons.length || f.client) {
        var a = el("div", "acts"); buttons(a, f.buttons, "feed-said");
        if (f.client) { var v = el("button", "", "📄 Переписка клиента"); v.onclick = function () { chatBox(c, f.client.platform, f.client.uid); }; a.appendChild(v); }
        c.appendChild(a);
      }
      lf.appendChild(c);
    });
  }

  $("code-go").onclick = function () { act({ kind: "code", text: $("code").value }, "cab-said", $("code-go")); };
})();

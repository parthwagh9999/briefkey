// BriefKey — Universal Text Expansion Engine
(() => {
  if (window.__bkExpanderInjected) return;
  window.__bkExpanderInjected = true;

  const STARTERS = [
    { id: "s1", trigger: ";thanks", body: "Hi {{fill:Name}},\n\nThanks so much for your time today ({{date}})! Let's reconnect by {{date+2bd}}.\n\nBest," },
    { id: "s2", trigger: ";date", body: "{{date}}" }
  ];

  let snippets = [...STARTERS];
  let enabled = true;
  let isExpanding = false;

  function sortSnippets(list) {
    return [...(list || [])].sort((a, b) => (b.trigger?.length || 0) - (a.trigger?.length || 0));
  }

  chrome.storage.local.get(["bkSnippets", "bkEnabled", "bkInitialized"], (res) => {
    if (res.bkInitialized && Array.isArray(res.bkSnippets)) {
      snippets = sortSnippets(res.bkSnippets);
    } else if (Array.isArray(res.bkSnippets)) {
      snippets = sortSnippets(res.bkSnippets);
    } else {
      snippets = sortSnippets(STARTERS);
    }
    if (typeof res.bkEnabled === "boolean") enabled = res.bkEnabled;
  });

  chrome.storage.onChanged.addListener((c, area) => {
    if (area !== "local") return;
    if (Array.isArray(c.bkSnippets?.newValue)) snippets = sortSnippets(c.bkSnippets.newValue);
    if (typeof c.bkEnabled?.newValue === "boolean") enabled = c.bkEnabled.newValue;
  });

  function addBusinessDays(n) {
    const d = new Date();
    let added = 0;
    while (added < n) {
      d.setDate(d.getDate() + 1);
      if (d.getDay() !== 0 && d.getDay() !== 6) added++;
    }
    return d.toLocaleDateString([], { month: "short", day: "numeric", year: "numeric" });
  }

  function resolveStaticVars(template) {
    const now = new Date();
    return String(template || "")
      .replace(/\{\{date\}\}/gi, now.toLocaleDateString([], { month: "short", day: "numeric", year: "numeric" }))
      .replace(/\{\{time\}\}/gi, now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }))
      .replace(/\{\{day\}\}/gi, now.toLocaleDateString([], { weekday: "long" }))
      .replace(/\{\{url\}\}/gi, location.href)
      .replace(/\{\{title\}\}/gi, document.title || "")
      .replace(/\{\{date\+(\d+)bd\}\}/gi, (_, n) => addBusinessDays(Number(n)));
  }

  function promptFillModal(labels) {
    return new Promise((resolve) => {
      const host = document.createElement("div");
      const sh = host.attachShadow({ mode: "open" });

      const style = document.createElement("style");
      style.textContent = `
        .bg{position:fixed;inset:0;z-index:2147483647;background:rgba(15,23,42,0.55);backdrop-filter:blur(6px);display:grid;place-items:center;font-family:-apple-system,BlinkMacSystemFont,sans-serif;}
        .card{background:#fff;color:#0F172A;border-radius:16px;padding:16px;width:300px;box-shadow:0 20px 50px rgba(0,0,0,0.3);display:flex;flex-direction:column;gap:8px;}
        label{font-size:12px;font-weight:600;display:flex;flex-direction:column;gap:4px;}
        input{padding:7px 10px;border:1px solid #CBD5E1;border-radius:10px;font-size:13px;outline:none;}
        .row{display:flex;gap:8px;justify-content:flex-end;margin-top:4px;}
        button{border:none;border-radius:9999px;padding:6px 14px;font-weight:600;cursor:pointer;font-size:12px;}
        .ok{background:#4F46E5;color:#fff;} .no{background:#E2E8F0;color:#0F172A;}
      `;

      const bg = document.createElement("div");
      bg.className = "bg";
      const card = document.createElement("div");
      card.className = "card";
      const title = document.createElement("strong");
      title.style.fontSize = "13px";
      title.textContent = "BriefKey Fill-In";

      const fields = document.createElement("div");
      fields.style.cssText = "display:flex;flex-direction:column;gap:8px";
      const inputs = {};
      labels.forEach((lbl, idx) => {
        const lab = document.createElement("label");
        lab.textContent = lbl;
        const inp = document.createElement("input");
        inp.placeholder = lbl;
        if (idx === 0) setTimeout(() => inp.focus(), 20);
        lab.appendChild(inp);
        fields.appendChild(lab);
        inputs[lbl] = inp;
      });

      const row = document.createElement("div");
      row.className = "row";
      const cancelBtn = document.createElement("button");
      cancelBtn.className = "no";
      cancelBtn.textContent = "Cancel";
      const applyBtn = document.createElement("button");
      applyBtn.className = "ok";
      applyBtn.textContent = "Insert";
      row.append(cancelBtn, applyBtn);

      card.append(title, fields, row);
      bg.appendChild(card);
      sh.append(style, bg);

      const finish = (ok) => {
        const vals = {};
        if (ok) labels.forEach((l) => { vals[l] = inputs[l].value; });
        host.remove();
        resolve(ok ? vals : null);
      };
      cancelBtn.addEventListener("click", () => finish(false));
      applyBtn.addEventListener("click", () => finish(true));
      bg.addEventListener("click", (e) => { if (e.target === bg) finish(false); });
      sh.addEventListener("keydown", (e) => {
        if (e.key === "Enter") { e.preventDefault(); finish(true); }
        if (e.key === "Escape") { e.preventDefault(); finish(false); }
      });
      document.documentElement.appendChild(host);
    });
  }

  async function resolveAllVars(template) {
    let out = resolveStaticVars(template);
    const labels = [...new Set([...out.matchAll(/\{\{fill:([^}]+)\}\}/gi)].map((m) => m[1]))];
    if (labels.length) {
      const vals = await promptFillModal(labels);
      if (vals === null) return null;
      out = out.replace(/\{\{fill:([^}]+)\}\}/gi, (_, l) => vals[l] ?? "");
    }
    return out;
  }

  function recordSavedChars(delta) {
    if (delta <= 0) return;
    chrome.storage.local.get("bkSaved", ({ bkSaved = 0 }) => {
      chrome.storage.local.set({ bkSaved: bkSaved + delta });
    });
  }

  function expandInput(el, sn) {
    const pos = el.selectionStart || 0;
    const before = el.value.slice(0, pos);
    if (!before.endsWith(sn.trigger)) return false;
    (async () => {
      const resolved = await resolveAllVars(sn.body);
      if (resolved === null) { el.focus(); return; }
      const cursorOffset = resolved.indexOf("{{cursor}}");
      const finalTxt = resolved.replace(/\{\{cursor\}\}/gi, "");
      const start = pos - sn.trigger.length;
      isExpanding = true;
      try {
        el.focus();
        el.value = el.value.slice(0, start) + finalTxt + el.value.slice(pos);
        const newCaret = cursorOffset >= 0 ? start + cursorOffset : start + finalTxt.length;
        el.setSelectionRange(newCaret, newCaret);
        el.dispatchEvent(new InputEvent("input", { bubbles: true, inputType: "insertReplacementText", data: finalTxt }));
        recordSavedChars(finalTxt.length - sn.trigger.length);
      } finally {
        isExpanding = false;
      }
    })();
    return true;
  }

  function insertTextAtRangePreservingNewlines(range, text) {
    const lines = text.split("\n");
    const frag = document.createDocumentFragment();
    let lastNode = null;
    lines.forEach((line, idx) => {
      if (idx > 0) {
        const br = document.createElement("br");
        frag.appendChild(br);
        lastNode = br;
      }
      if (line.length > 0) {
        const tn = document.createTextNode(line);
        frag.appendChild(tn);
        lastNode = tn;
      }
    });
    range.deleteContents();
    range.insertNode(frag);
    if (lastNode) {
      const sel = window.getSelection();
      const after = document.createRange();
      if (lastNode.nodeType === Node.TEXT_NODE) {
        after.setStart(lastNode, lastNode.nodeValue.length);
      } else {
        after.setStartAfter(lastNode);
      }
      after.collapse(true);
      sel.removeAllRanges();
      sel.addRange(after);
    }
  }

  function expandContentEditable(el, sn) {
    const sel = window.getSelection();
    if (!sel || !sel.rangeCount) return false;
    const range = sel.getRangeAt(0);
    const node = range.startContainer;
    if (!node || node.nodeType !== Node.TEXT_NODE) return false;
    const pos = range.startOffset;
    const before = node.nodeValue.slice(0, pos);
    if (!before.endsWith(sn.trigger)) return false;

    const start = pos - sn.trigger.length;
    (async () => {
      const resolved = await resolveAllVars(sn.body);
      el.focus();
      if (resolved === null) return;
      const finalTxt = resolved.replace(/\{\{cursor\}\}/gi, "");
      isExpanding = true;
      try {
        const curSel = window.getSelection();
        const trigRange = document.createRange();
        trigRange.setStart(node, Math.max(0, start));
        trigRange.setEnd(node, Math.min(node.nodeValue.length, pos));
        curSel.removeAllRanges();
        curSel.addRange(trigRange);

        let inserted = false;
        try {
          inserted = document.execCommand("insertText", false, finalTxt);
        } catch {
          inserted = false;
        }
        if (!inserted) {
          insertTextAtRangePreservingNewlines(trigRange, finalTxt);
          el.dispatchEvent(new InputEvent("input", { bubbles: true, inputType: "insertReplacementText", data: finalTxt }));
        }
        recordSavedChars(finalTxt.length - sn.trigger.length);
      } finally {
        isExpanding = false;
      }
    })();
    return true;
  }

  document.addEventListener("input", (e) => {
    if (!enabled || isExpanding) return;
    const el = e.target;
    if (!el || (el.tagName === "INPUT" && /^(password|number|hidden|checkbox|radio)$/i.test(el.type))) return;
    if (el.tagName === "INPUT" || el.tagName === "TEXTAREA") {
      for (const sn of snippets) {
        if (sn.trigger && expandInput(el, sn)) break;
      }
    } else if (el.isContentEditable) {
      for (const sn of snippets) {
        if (sn.trigger && expandContentEditable(el, sn)) break;
      }
    }
  }, true);
})();

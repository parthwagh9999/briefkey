const $ = (id) => document.getElementById(id);
const STARTERS = [
  { id: "s1", trigger: ";thanks", body: "Hi {{fill:Name}},\n\nThanks so much for your time today ({{date}})! Let's reconnect by {{date+2bd}}.\n\nBest," },
  { id: "s2", trigger: ";date", body: "{{date}}" }
];

let editingId = null;

let toastTimer = null;
function toast(m) {
  const t = $("toast");
  t.textContent = m;
  t.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove("show"), 1800);
}

async function getSnippetsState() {
  const res = await chrome.storage.local.get(["bkSnippets", "bkSaved", "bkEnabled", "bkInitialized"]);
  let list;
  if (!res.bkInitialized && !Array.isArray(res.bkSnippets)) {
    list = STARTERS.map((s) => ({ ...s }));
    await chrome.storage.local.set({ bkSnippets: list, bkInitialized: true });
  } else {
    list = Array.isArray(res.bkSnippets) ? res.bkSnippets : [];
    if (!res.bkInitialized) await chrome.storage.local.set({ bkInitialized: true });
  }
  return {
    list,
    bkSaved: Number(res.bkSaved) || 0,
    bkEnabled: res.bkEnabled !== false
  };
}

function resetFormMode() {
  editingId = null;
  $("formTitle").textContent = "New Snippet";
  $("addBtn").textContent = "Save";
  $("cancelEditBtn").style.display = "none";
  $("trigInp").value = "";
  $("bodyInp").value = "";
}

async function render() {
  const { list, bkSaved, bkEnabled } = await getSnippetsState();
  $("enToggle").checked = bkEnabled;
  $("savedLbl").textContent = `${bkSaved} chars saved`;

  const q = $("snSearchInp").value.trim().toLowerCase();
  const visible = q
    ? list.filter((s) => s.trigger.toLowerCase().includes(q) || s.body.toLowerCase().includes(q))
    : list;

  const box = $("snList");
  box.textContent = "";
  if (!visible.length) {
    const empty = document.createElement("div");
    empty.className = "empty";
    empty.textContent = list.length ? "No matching snippets." : "No snippets yet — add one above or Restore Starters.";
    box.appendChild(empty);
    return;
  }

  visible.forEach((sn) => {
    const row = document.createElement("div");
    row.className = "list-item";
    const left = document.createElement("div");
    left.className = "truncate";
    left.style.flex = "1";
    const pill = document.createElement("span");
    pill.className = "pill";
    pill.style.cssText = "font-family:var(--font-mono);margin-right:6px";
    pill.textContent = sn.trigger;
    const prev = document.createElement("span");
    prev.textContent = sn.body.replace(/\s+/g, " ").slice(0, 36);
    left.append(pill, prev);

    const actions = document.createElement("div");
    actions.className = "row";
    actions.style.gap = "2px";

    const editBtn = document.createElement("button");
    editBtn.className = "btn btn-ghost";
    editBtn.textContent = "✎";
    editBtn.title = "Edit snippet";
    editBtn.style.padding = "2px 6px";
    editBtn.addEventListener("click", () => {
      editingId = sn.id;
      $("formTitle").textContent = `Edit ${sn.trigger}`;
      $("addBtn").textContent = "Update";
      $("cancelEditBtn").style.display = "inline-flex";
      $("trigInp").value = sn.trigger;
      $("bodyInp").value = sn.body;
      $("bodyInp").focus();
    });

    const rm = document.createElement("button");
    rm.className = "btn btn-ghost";
    rm.textContent = "×";
    rm.title = "Delete snippet";
    rm.style.padding = "2px 6px";
    rm.addEventListener("click", async () => {
      const { list: cur } = await getSnippetsState();
      await chrome.storage.local.set({ bkSnippets: cur.filter((x) => x.id !== sn.id), bkInitialized: true });
      if (editingId === sn.id) resetFormMode();
      toast(`Deleted ${sn.trigger}`);
      render();
    });

    actions.append(editBtn, rm);
    row.append(left, actions);
    box.appendChild(row);
  });
}

$("cancelEditBtn").addEventListener("click", resetFormMode);

$("enToggle").addEventListener("change", (e) => {
  chrome.storage.local.set({ bkEnabled: e.target.checked });
  toast(e.target.checked ? "Expander enabled" : "Expander paused");
});

$("expBtn").addEventListener("click", async () => {
  const { list } = await getSnippetsState();
  const url = URL.createObjectURL(new Blob([JSON.stringify({ bkSnippets: list }, null, 2)], { type: "application/json" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = "briefkey-snippets.json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  toast("Snippets exported!");
});

$("impBtn").addEventListener("click", () => $("impFile").click());
$("impFile").addEventListener("change", async (e) => {
  const f = e.target.files?.[0];
  e.target.value = "";
  if (!f) return;
  try {
    const parsed = JSON.parse(await f.text());
    if (Array.isArray(parsed.bkSnippets)) {
      await chrome.storage.local.set({ bkSnippets: parsed.bkSnippets, bkInitialized: true });
      toast(`Imported ${parsed.bkSnippets.length} snippet(s)`);
      render();
    } else toast("Invalid backup JSON");
  } catch { toast("Invalid JSON file"); }
});

function insertAtCursor(textarea, text) {
  const start = textarea.selectionStart ?? textarea.value.length;
  const end = textarea.selectionEnd ?? textarea.value.length;
  textarea.value = textarea.value.slice(0, start) + text + textarea.value.slice(end);
  const pos = start + text.length;
  textarea.focus();
  textarea.setSelectionRange(pos, pos);
}

document.querySelectorAll("[data-var]").forEach((b) => {
  b.addEventListener("click", () => insertAtCursor($("bodyInp"), b.dataset.var));
});

$("addBtn").addEventListener("click", async () => {
  const trigger = $("trigInp").value.trim();
  const body = $("bodyInp").value;
  if (!trigger || !body) return toast("Enter trigger and body");

  const { list } = await getSnippetsState();
  const dup = list.find((s) => s.trigger === trigger && s.id !== editingId);
  if (dup) return toast(`Trigger "${trigger}" already exists`);

  if (editingId) {
    const idx = list.findIndex((s) => s.id === editingId);
    if (idx !== -1) {
      list[idx] = { ...list[idx], trigger, body };
    }
    await chrome.storage.local.set({ bkSnippets: list, bkInitialized: true });
    toast(`Updated ${trigger}`);
  } else {
    list.unshift({ id: "s_" + Date.now(), trigger, body });
    await chrome.storage.local.set({ bkSnippets: list, bkInitialized: true });
    toast(`Saved ${trigger}`);
  }
  resetFormMode();
  render();
});

// Live Quick-Test Box inside popup
function addBusDaysPopup(n) {
  const d = new Date();
  let added = 0;
  while (added < n) {
    d.setDate(d.getDate() + 1);
    if (d.getDay() !== 0 && d.getDay() !== 6) added++;
  }
  return d.toLocaleDateString([], { month: "short", day: "numeric", year: "numeric" });
}

$("testInp").addEventListener("input", async () => {
  const el = $("testInp");
  const pos = el.selectionStart || 0;
  const before = el.value.slice(0, pos);
  const { list, bkEnabled } = await getSnippetsState();
  if (!bkEnabled) return;
  const sorted = [...list].sort((a, b) => (b.trigger?.length || 0) - (a.trigger?.length || 0));
  const hit = sorted.find((sn) => sn.trigger && before.endsWith(sn.trigger));
  if (!hit) return;

  const now = new Date();
  let resolved = hit.body
    .replace(/\{\{date\}\}/gi, now.toLocaleDateString([], { month: "short", day: "numeric", year: "numeric" }))
    .replace(/\{\{time\}\}/gi, now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }))
    .replace(/\{\{day\}\}/gi, now.toLocaleDateString([], { weekday: "long" }))
    .replace(/\{\{url\}\}/gi, "https://example.com")
    .replace(/\{\{title\}\}/gi, "Preview Page")
    .replace(/\{\{date\+(\d+)bd\}\}/gi, (_, n) => addBusDaysPopup(Number(n)))
    .replace(/\{\{fill:([^}]+)\}\}/gi, (_, lbl) => `[${lbl}]`);
  const cursorOffset = resolved.indexOf("{{cursor}}");
  const finalTxt = resolved.replace(/\{\{cursor\}\}/gi, "");
  const start = pos - hit.trigger.length;
  el.value = el.value.slice(0, start) + finalTxt + el.value.slice(pos);
  const caret = cursorOffset >= 0 ? start + cursorOffset : start + finalTxt.length;
  el.setSelectionRange(caret, caret);
});

$("clearTestBtn").addEventListener("click", () => {
  $("testInp").value = "";
  $("testInp").focus();
});

$("snSearchInp").addEventListener("input", render);

$("resetSavedBtn").addEventListener("click", async () => {
  await chrome.storage.local.set({ bkSaved: 0 });
  toast("Saved counter reset");
  render();
});

$("restoreStartersBtn").addEventListener("click", async () => {
  const { list } = await getSnippetsState();
  const merged = [...list];
  for (const st of STARTERS) {
    if (!merged.some((x) => x.trigger === st.trigger)) merged.push({ ...st });
  }
  await chrome.storage.local.set({ bkSnippets: merged, bkInitialized: true });
  toast("Starter snippets restored");
  render();
});

let clearAllConfirm = false;
let clearAllTimer = null;
$("clearAllSnBtn").addEventListener("click", async () => {
  if (!clearAllConfirm) {
    clearAllConfirm = true;
    $("clearAllSnBtn").textContent = "Confirm?";
    clearTimeout(clearAllTimer);
    clearAllTimer = setTimeout(() => {
      clearAllConfirm = false;
      $("clearAllSnBtn").textContent = "Clear All";
    }, 3000);
    return;
  }
  clearAllConfirm = false;
  clearTimeout(clearAllTimer);
  $("clearAllSnBtn").textContent = "Clear All";
  resetFormMode();
  await chrome.storage.local.set({ bkSnippets: [], bkInitialized: true });
  toast("All snippets cleared");
  render();
});

render();

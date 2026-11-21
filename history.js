// History page: list (GET /history), open (GET /history/{id} + image), delete (DELETE /history/{id})
const $ = (id) => document.getElementById(id);
let openId = null;

// Stored in UTC by S3; shown here in Riyadh time
function formatDate(iso) {
  const d = new Date(iso);
  if (isNaN(d)) return iso;
  return d.toLocaleString("en-GB", { timeZone: "Asia/Riyadh", dateStyle: "medium", timeStyle: "short" }) + " (Riyadh time)";
}

function setStatus(msg, isError = false) {
  const s = $("hist-status");
  s.textContent = msg;
  s.className = isError ? "error" : "";
  s.hidden = !msg;
}

function itemCard(it) {
  const card = document.createElement("div");
  card.className = "card hist-item";

  const img = document.createElement("img");
  img.className = "thumb";
  img.loading = "lazy";
  img.alt = it.title || it.prompt;
  img.src = api.historyImageUrl(it.id);

  const info = document.createElement("div");
  info.className = "hist-info";
  const h = document.createElement("h3");
  h.textContent = it.title || "(no title)";
  const p = document.createElement("p");
  p.textContent = it.prompt;
  const d = document.createElement("p");
  d.className = "muted";
  d.textContent = formatDate(it.created_at);

  const actions = document.createElement("div");
  actions.className = "toolbar";
  const openBtn = document.createElement("button");
  openBtn.textContent = "Open";
  openBtn.onclick = () => openItem(it.id);
  const delBtn = document.createElement("button");
  delBtn.textContent = "Delete";
  delBtn.className = "danger";
  delBtn.onclick = () => deleteItem(it.id, delBtn);
  actions.append(openBtn, delBtn);

  info.append(h, p, d, actions);
  card.append(img, info);
  return card;
}

async function loadList() {
  setStatus("Loading…");
  try {
    const items = await api.listHistory();
    const list = $("list");
    list.innerHTML = "";
    if (!items.length) {
      return setStatus("No saved results yet. Generate an image on the AI Generator page and click Save.");
    }
    items.forEach((it) => list.append(itemCard(it)));
    setStatus("");
  } catch (e) {
    setStatus(e.message, true);
  }
}

async function openItem(id) {
  try {
    const it = await api.getHistoryItem(id);
    openId = id;
    $("d-title").textContent = it.title || "(no title)";
    $("d-img").src = api.historyImageUrl(id);
    $("d-prompt").textContent = it.prompt;
    $("d-text").textContent = it.text || "";
    $("d-date").textContent = formatDate(it.created_at);
    $("detail").hidden = false;
    window.scrollTo({ top: 0, behavior: "smooth" });
  } catch (e) {
    setStatus(e.message, true);
  }
}

async function deleteItem(id, btn) {
  if (!confirm("Delete this saved result? This cannot be undone.")) return;
  btn.disabled = true;
  try {
    await api.deleteHistoryItem(id);
    if (openId === id) {
      $("detail").hidden = true;
      openId = null;
    }
    await loadList();
  } catch (e) {
    setStatus(e.message, true);
    btn.disabled = false;
  }
}

$("d-close").onclick = () => {
  $("detail").hidden = true;
  openId = null;
};

loadList();

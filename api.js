// All calls to the backend go through this file. Pages only call api.*
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ---------- fake data (used while CONFIG.USE_MOCK is true) ----------
function mockImage(text) {
  const label = String(text).slice(0, 30).replace(/[<&>]/g, "");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512">
    <rect width="100%" height="100%" fill="#dce6f1"/>
    <text x="50%" y="50%" font-family="Arial" font-size="22" text-anchor="middle" fill="#1f4e79">Fake image: ${label}</text>
  </svg>`;
  return { image_base64: btoa(unescape(encodeURIComponent(svg))), image_mime: "image/svg+xml" };
}
function mockLoad() { try { return JSON.parse(localStorage.getItem("mockHistory") || "[]"); } catch { return []; } }
function mockStore(items) { try { localStorage.setItem("mockHistory", JSON.stringify(items)); } catch {} }

// ---------- real REST calls ----------
async function rest(method, path, body) {
  const res = await fetch(CONFIG.BASE_URL + path, {
    method,
    headers: body ? { "Content-Type": "application/json" } : {},
    body: body ? JSON.stringify(body) : undefined,
  });
  if (res.status === 204) return null;
  let data = null;
  try { data = await res.json(); } catch {}
  if (!res.ok) {
    const err = new Error((data && data.error) || `Request failed (${res.status})`);
    err.status = res.status;
    throw err;
  }
  return data;
}

// ---------- the functions the pages use ----------
const api = {
  // S1: { lat, lon } or { city }  ->  location, lat, lon, temp_c, condition, description, icon_url
  async getWeather({ lat, lon, city } = {}) {
    if (CONFIG.USE_MOCK) {
      await sleep(400);
      if (city && city.trim().toLowerCase() === "nowhere") throw new Error("City not found.");
      return {
        location: city ? `${city}, SA` : "Dhahran, SA",
        lat: lat ?? 26.29, lon: lon ?? 50.11,
        temp_c: 31.2, condition: "Clear", description: "clear sky",
        icon_url: "https://openweathermap.org/img/wn/01d@2x.png",
      };
    }
    const q = city ? `city=${encodeURIComponent(city)}` : `lat=${lat}&lon=${lon}`;
    return rest("GET", `/weather?${q}`);
  },

  // S2: prompt  ->  prompt, text, image_base64, image_mime
  async generate(prompt) {
    if (CONFIG.USE_MOCK) {
      await sleep(1500);
      return { prompt, text: "This is a fake result for testing.", ...mockImage(prompt) };
    }
    try {
      return await rest("POST", "/generate", { prompt });
    } catch (e) {
      if (e.status && e.status < 500) throw e;        // bad input: don't retry
      return rest("POST", "/generate", { prompt });   // server or AI hiccup: try once more
    }
  },

  // S3: save  { prompt, text, title, image_base64, image_mime }  ->  id, created_at
  async saveResult(item) {
    if (CONFIG.USE_MOCK) {
      await sleep(400);
      const rec = {
        id: String(Date.now()),
        created_at: new Date().toISOString().slice(0, 19) + "Z",
        title: item.title || "", prompt: item.prompt, text: item.text || "",
        image_base64: item.image_base64, image_mime: item.image_mime,
      };
      mockStore([rec, ...mockLoad()]);
      return { id: rec.id, created_at: rec.created_at };
    }
    return rest("POST", "/history", item);
  },

  // S3: list  ->  [ { id, title, prompt, text, created_at } ]
  async listHistory() {
    if (CONFIG.USE_MOCK) {
      await sleep(400);
      return mockLoad().map(({ id, title, prompt, text, created_at }) => ({ id, title, prompt, text, created_at }));
    }
    return rest("GET", "/history");
  },

  // S3: one item
  async getHistoryItem(id) {
    if (CONFIG.USE_MOCK) {
      await sleep(300);
      const it = mockLoad().find((x) => x.id === id);
      if (!it) throw new Error("History item not found.");
      const { title, prompt, text, created_at } = it;
      return { id, title, prompt, text, created_at };
    }
    return rest("GET", `/history/${encodeURIComponent(id)}`);
  },

  // S3: delete
  async deleteHistoryItem(id) {
    if (CONFIG.USE_MOCK) {
      await sleep(300);
      mockStore(mockLoad().filter((x) => x.id !== id));
      return null;
    }
    return rest("DELETE", `/history/${encodeURIComponent(id)}`);
  },

  // S3: address of a saved image, for <img src="...">
  historyImageUrl(id) {
    if (CONFIG.USE_MOCK) {
      const it = mockLoad().find((x) => x.id === id);
      return it ? `data:${it.image_mime};base64,${it.image_base64}` : "";
    }
    return `${CONFIG.BASE_URL}/history/${encodeURIComponent(id)}/image`;
  },
};

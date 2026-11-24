// gql.js - REST / GraphQL switch (GraphQL extra credit)
// Loads after api.js. In GraphQL mode it replaces the api functions
// with GraphQL calls that return the same shape the pages already use.
(function () {
  const KEY = "apiMode";

  function getMode() {
    try {
      const m = localStorage.getItem(KEY);
      if (m === "rest" || m === "graphql") return m;
    } catch (e) {}
    return CONFIG.USE_GRAPHQL ? "graphql" : "rest";
  }
  function setMode(m) {
    try { localStorage.setItem(KEY, m); } catch (e) {}
  }

  async function gql(query, variables) {
    const res = await fetch(CONFIG.BASE_URL + "/graphql", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ query, variables }),
    });
    let body = {};
    try { body = await res.json(); } catch (e) {}
    if (!res.ok) {
      const err = new Error(body.error || "HTTP " + res.status);
      err.status = res.status;
      throw err;
    }
    if (body.errors && body.errors.length) throw new Error(body.errors[0].message);
    return body.data;
  }

  const num = (v) => (v === undefined || v === null || v === "" ? undefined : Number(v));
  const H = "id title prompt text createdAt";
  const toItem = (h) => ({
    id: h.id, title: h.title, prompt: h.prompt, text: h.text, created_at: h.createdAt,
  });

  const graphqlApi = {
    async getWeather({ lat, lon, city } = {}) {
      const d = await gql(
        "query($lat: Float, $lon: Float, $city: String) {" +
        " weather(lat: $lat, lon: $lon, city: $city) {" +
        " location lat lon tempC condition description iconUrl } }",
        { lat: num(lat), lon: num(lon), city: city || undefined }
      );
      const w = d.weather;
      return {
        location: w.location, lat: w.lat, lon: w.lon, temp_c: w.tempC,
        condition: w.condition, description: w.description, icon_url: w.iconUrl,
      };
    },

    async generate(prompt) {
      const q = "mutation($prompt: String!) { generate(prompt: $prompt) {" +
                " prompt text imageBase64 imageMime } }";
      let d;
      try { d = await gql(q, { prompt }); }
      catch (e) { if (e.status && e.status < 500) throw e; d = await gql(q, { prompt }); }
      const g = d.generate;
      return { prompt: g.prompt, text: g.text, image_base64: g.imageBase64, image_mime: g.imageMime };
    },

    async saveResult(item) {
      const d = await gql(
        "mutation($prompt: String!, $imageBase64: String!, $imageMime: String!," +
        " $title: String, $text: String) {" +
        " saveResult(prompt: $prompt, imageBase64: $imageBase64, imageMime: $imageMime," +
        " title: $title, text: $text) { id createdAt } }",
        { prompt: item.prompt, imageBase64: item.image_base64, imageMime: item.image_mime,
          title: item.title, text: item.text }
      );
      return { id: d.saveResult.id, created_at: d.saveResult.createdAt };
    },

    async listHistory() {
      const d = await gql("{ history { " + H + " } }");
      return d.history.map(toItem);
    },

    async getHistoryItem(id) {
      const d = await gql("query($id: String!) { historyItem(id: $id) { " + H + " } }", { id });
      return toItem(d.historyItem);
    },

    async deleteHistoryItem(id) {
      const d = await gql("mutation($id: String!) { deleteResult(id: $id) }", { id });
      if (!d.deleteResult) {
        const err = new Error("History item not found.");
        err.status = 404;
        throw err;
      }
      return null;
    },
  };

  const mode = getMode();
  if (!CONFIG.USE_MOCK && mode === "graphql") Object.assign(api, graphqlApi);

  function addToggle() {
    if (CONFIG.USE_MOCK) return;
    const box = document.createElement("div");
    box.style.cssText =
      "position:fixed;right:16px;bottom:16px;z-index:9999;background:#fff;color:#222;" +
      "border:1px solid #ccc;border-radius:8px;padding:6px 10px;" +
      "font:14px system-ui,sans-serif;box-shadow:0 2px 6px rgba(0,0,0,.15)";
    box.innerHTML = 'API: <select><option value="rest">REST</option>' +
                    '<option value="graphql">GraphQL</option></select>';
    document.body.appendChild(box);
    const sel = box.querySelector("select");
    sel.value = mode;
    sel.addEventListener("change", () => { setMode(sel.value); location.reload(); });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", addToggle);
  else addToggle();
})();

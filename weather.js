// Weather page: location on open (fallback Dhahran), city search, map click, °C/°F switch
const DHAHRAN = { lat: 26.29, lon: 50.11 };
const $ = (id) => document.getElementById(id);
let current = null;   // last weather result
let unit = "C";       // "C" or "F"
let map, marker;

function showStatus(msg, isError = false) {
  const s = $("weather-status");
  s.textContent = msg;
  s.className = isError ? "error" : "";
  s.hidden = false;
}

function formatTemp(c) {
  return unit === "C" ? `${c.toFixed(1)} °C` : `${(c * 9 / 5 + 32).toFixed(1)} °F`;
}

function render(w) {
  current = w;
  $("w-location").textContent = w.location;
  $("w-icon").src = w.icon_url;
  $("w-icon").alt = w.description;
  $("w-temp").textContent = formatTemp(w.temp_c);
  $("w-condition").textContent = w.condition;
  $("w-desc").textContent = w.description;
  $("weather-status").hidden = true;
  $("weather-result").hidden = false;
  moveMap(w.lat, w.lon);
}

function setUnit(u) {
  unit = u;
  $("unit-c").classList.toggle("selected", u === "C");
  $("unit-f").classList.toggle("selected", u === "F");
  if (current) $("w-temp").textContent = formatTemp(current.temp_c); // no new request
}

async function loadWeather(params) {
  showStatus("Loading weather…");
  $("search-btn").disabled = true;
  try {
    render(await api.getWeather(params));
  } catch (e) {
    showStatus(e.message, true);
    $("weather-result").hidden = true;
  } finally {
    $("search-btn").disabled = false;
  }
}

function initMap() {
  map = L.map("map").setView([DHAHRAN.lat, DHAHRAN.lon], 6);
  L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxZoom: 19,
    attribution: "&copy; OpenStreetMap contributors",
  }).addTo(map);
  marker = L.marker([DHAHRAN.lat, DHAHRAN.lon]).addTo(map);
  map.on("click", (e) =>
    loadWeather({ lat: +e.latlng.lat.toFixed(4), lon: +e.latlng.lng.toFixed(4) })
  );
}

function moveMap(lat, lon) {
  if (!map || lat == null || lon == null) return;
  marker.setLatLng([lat, lon]);
  map.panTo([lat, lon]);
}

$("search-form").addEventListener("submit", (e) => {
  e.preventDefault();
  const city = $("city").value.trim();
  if (city) loadWeather({ city });
});
$("unit-c").addEventListener("click", () => setUnit("C"));
$("unit-f").addEventListener("click", () => setUnit("F"));

function start() {
  initMap();
  if (!navigator.geolocation) return loadWeather(DHAHRAN);
  navigator.geolocation.getCurrentPosition(
    (pos) => loadWeather({ lat: pos.coords.latitude, lon: pos.coords.longitude }),
    () => loadWeather(DHAHRAN),
    { timeout: 8000 }
  );
}

start();

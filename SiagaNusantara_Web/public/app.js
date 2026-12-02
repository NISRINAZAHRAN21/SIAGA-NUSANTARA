const DEFAULT_LOCATION = {
  lat: -6.2088,
  lon: 106.8456,
  name: "Jakarta",
  region: "DKI Jakarta",
  source: "default"
};

const state = {
  location: loadLocation(),
  latestQuake: null,
  quakes: [],
  alerts: [],
  weather: null,
  notificationReady: false,
  alertFeedLoaded: false
};

const $ = (selector) => document.querySelector(selector);

function loadLocation() {
  try {
    const saved = JSON.parse(localStorage.getItem("sn-location"));
    if (saved && Number.isFinite(saved.lat) && Number.isFinite(saved.lon)) return saved;
  } catch {}
  return { ...DEFAULT_LOCATION };
}

function saveLocation() {
  localStorage.setItem("sn-location", JSON.stringify(state.location));
}

function showToast(message) {
  const toast = $("#toast");
  toast.textContent = message;
  toast.classList.add("show");
  window.clearTimeout(showToast.timer);
  showToast.timer = window.setTimeout(() => toast.classList.remove("show"), 2800);
}

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[char]));
}

async function api(path) {
  const response = await fetch(path, { cache: "no-store" });
  const text = await response.text();
  let data;
  try { data = JSON.parse(text); } catch { data = text; }
  if (!response.ok) {
    throw new Error(data && data.error ? data.error : `Gagal mengambil data (${response.status})`);
  }
  return data;
}

function updateLocationLabels() {
  const name = state.location.name || "Lokasi GPS";
  const suffix = state.location.source === "default" ? " · lokasi contoh" : "";
  $("#locationLabel").textContent = `${name}${suffix}`;
  $("#weatherLocation").textContent = `${name}${suffix}`;
  $("#locationDetail").textContent = `${name} · ${state.location.lat.toFixed(4)}, ${state.location.lon.toFixed(4)}`;
  $("#provinceFilter").value = state.location.region || "";
  $("#provinceFilterSettings").value = state.location.region || "";
}

function formatTime(value) {
  if (!value) return "Waktu tidak tersedia";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return new Intl.DateTimeFormat("id-ID", {
    dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Jakarta"
  }).format(date) + " WIB";
}

function parseQuakeTime(quake) {
  if (quake.DateTime) {
    const parsed = new Date(quake.DateTime);
    if (!Number.isNaN(parsed.getTime())) return parsed;
  }
  const raw = `${quake.Tanggal || ""} ${String(quake.Jam || "").replace(" WIB", "")}`.trim();
  const parsed = new Date(raw);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function parseCoordinatePart(value, direction) {
  if (value === undefined || value === null) return NaN;
  const text = String(value).trim().toUpperCase();
  const number = Number.parseFloat(text.replace(",", "."));
  if (!Number.isFinite(number)) return NaN;
  if (/[LSB]/.test(text) || direction === "S" || direction === "W") return -Math.abs(number);
  return number;
}

function quakeCoordinates(quake) {
  if (quake.Coordinates) {
    const parts = String(quake.Coordinates).split(",");
    if (parts.length >= 2) {
      const lat = Number.parseFloat(parts[0].trim());
      const lon = Number.parseFloat(parts[1].trim());
      if (Number.isFinite(lat) && Number.isFinite(lon)) {
        const latDirection = String(quake.Lintang || "").toUpperCase();
        const lonDirection = String(quake.Bujur || "").toUpperCase();
        return {
          lat: /LS/.test(latDirection) ? -Math.abs(lat) : lat,
          lon: /BB/.test(lonDirection) ? -Math.abs(lon) : lon
        };
      }
    }
  }
  const latText = String(quake.Lintang || "");
  const lonText = String(quake.Bujur || "");
  const lat = parseCoordinatePart(latText);
  const lon = parseCoordinatePart(lonText);
  return Number.isFinite(lat) && Number.isFinite(lon) ? { lat, lon } : null;
}

function distanceKm(a, b) {
  const rad = (n) => n * Math.PI / 180;
  const dLat = rad(b.lat - a.lat);
  const dLon = rad(b.lon - a.lon);
  const h = Math.sin(dLat / 2) ** 2 +
    Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

function getQuakeArray(payload) {
  const value = payload?.Infogempa?.gempa;
  if (Array.isArray(value)) return value;
  return value ? [value] : [];
}

function renderLatestQuake(quake) {
  const target = $("#quakeLatest");
  if (!quake) {
    target.innerHTML = '<p class="error-state">Data gempa terbaru belum tersedia.</p>';
    return;
  }

  const magnitude = Number.parseFloat(quake.Magnitude);
  const coords = quakeCoordinates(quake);
  const distance = coords ? distanceKm(state.location, coords) : null;
  const time = quake.DateTime ? formatTime(quake.DateTime) : `${quake.Tanggal || ""} ${quake.Jam || ""}`;
  const potential = quake.Potensi || "Informasi potensi tidak tersedia pada data ini.";
  const mapUrl = coords
    ? `https://www.google.com/maps?q=${coords.lat},${coords.lon}`
    : "https://data.bmkg.go.id/gempabumi/";

  target.innerHTML = `
    <div class="quake-feature">
      <div class="quake-magnitude"><strong>${Number.isFinite(magnitude) ? magnitude.toFixed(1) : "—"}</strong><span>MAGNITUDO</span></div>
      <div class="quake-detail">
        <h3>${escapeHtml(quake.Wilayah || "Lokasi tidak tersedia")}</h3>
        <p>${escapeHtml(time)}</p>
        <div class="quake-meta">
          <span>${escapeHtml(quake.Kedalaman || "Kedalaman —")}</span>
          ${distance !== null ? `<span>${Math.round(distance).toLocaleString("id-ID")} km dari lokasi</span>` : ""}
        </div>
      </div>
    </div>
    <div class="potential ${/tsunami/i.test(potential) ? "danger" : ""}">${escapeHtml(potential)}</div>
    <div class="panel-foot"><a href="${mapUrl}" target="_blank" rel="noopener">Lihat koordinat / peta ↗</a></div>
  `;
}

function renderQuakeList(quakes) {
  const target = $("#quakeLatest");
  if (!quakes.length) return;
  const latest = quakes[0];
  renderLatestQuake(latest);
}

function weatherLabel(code) {
  const map = {
    0: ["Cerah", "☀"], 1: ["Cerah berawan", "🌤"], 2: ["Berawan sebagian", "⛅"],
    3: ["Berawan", "☁"], 45: ["Berkabut", "🌫"], 48: ["Kabut tebal", "🌫"],
    51: ["Gerimis ringan", "🌦"], 53: ["Gerimis", "🌦"], 55: ["Gerimis lebat", "🌧"],
    56: ["Gerimis beku", "🌧"], 57: ["Gerimis beku lebat", "🌧"],
    61: ["Hujan ringan", "🌦"], 63: ["Hujan", "🌧"], 65: ["Hujan lebat", "🌧"],
    66: ["Hujan beku ringan", "🌧"], 67: ["Hujan beku lebat", "🌧"],
    71: ["Salju ringan", "🌨"], 73: ["Salju", "🌨"], 75: ["Salju lebat", "❄"],
    77: ["Butiran salju", "❄"], 80: ["Hujan lokal", "🌦"], 81: ["Hujan lokal", "🌧"],
    82: ["Hujan lokal lebat", "🌧"], 85: ["Hujan salju", "🌨"], 86: ["Hujan salju lebat", "🌨"],
    95: ["Badai petir", "⛈"], 96: ["Badai petir dan hujan es", "⛈"], 99: ["Badai petir kuat", "⛈"]
  };
  return map[code] || ["Kondisi tidak diketahui", "◌"];
}

function renderWeather(data) {
  state.weather = data;
  const current = data.current;
  if (!current) throw new Error("Data cuaca saat ini tidak tersedia.");

  const [description, symbol] = weatherLabel(current.weather_code);
  $("#weatherNow").innerHTML = `
    <div class="weather-current">
      <span class="weather-symbol" aria-hidden="true">${symbol}</span>
      <div><div class="weather-temp">${Math.round(current.temperature_2m)}°</div><div class="weather-desc">${description}</div></div>
    </div>
    <div class="weather-stats">
      <div class="weather-stat"><span>Terasa seperti</span><strong>${Math.round(current.apparent_temperature)}°C</strong></div>
      <div class="weather-stat"><span>Kelembapan</span><strong>${current.relative_humidity_2m}%</strong></div>
      <div class="weather-stat"><span>Angin</span><strong>${Math.round(current.wind_speed_10m)} km/j</strong></div>
    </div>
  `;
  $("#weatherTime").textContent = current.time ? formatTime(current.time) : "Waktu —";

  const daily = data.daily;
  if (!daily || !Array.isArray(daily.time)) {
    $("#forecastList").innerHTML = '<p class="error-state">Prakiraan belum tersedia.</p>';
    return;
  }

  $("#forecastList").innerHTML = daily.time.map((day, index) => {
    const [label, icon] = weatherLabel(daily.weather_code[index]);
    const date = new Date(`${day}T12:00:00`);
    const dayName = new Intl.DateTimeFormat("id-ID", { weekday: "short" }).format(date);
    return `
      <div class="forecast-day">
        <strong>${escapeHtml(dayName)}</strong>
        <span class="forecast-icon" aria-hidden="true">${icon}</span>
        <b>${Math.round(daily.temperature_2m_max[index])}° / ${Math.round(daily.temperature_2m_min[index])}°</b>
        <small>${escapeHtml(label)}</small>
        <small>Peluang hujan: ${daily.precipitation_probability_max?.[index] ?? "—"}%</small>
      </div>
    `;
  }).join("");
}

function renderAlerts(alerts, loaded = true) {
  state.alerts = alerts;
  state.alertFeedLoaded = loaded;
  const filter = ($("#provinceFilter").value || "").trim().toLocaleLowerCase("id-ID");
  const filtered = filter
    ? alerts.filter((item) => `${item.title} ${item.description}`.toLocaleLowerCase("id-ID").includes(filter))
    : alerts;

  $("#alertCount").textContent = `${filtered.length} ditemukan`;
  if (!loaded) {
    $("#weatherAlerts").innerHTML = '<p class="error-state">Peringatan BMKG gagal dimuat. Periksa koneksi dan buka kanal resmi BMKG.</p>';
    return;
  }
  if (!filtered.length) {
    const message = filter
      ? `Tidak ada judul/deskripsi peringatan yang cocok dengan “${escapeHtml($("#provinceFilter").value)}” pada feed yang berhasil dimuat. Periksa juga kanal resmi BMKG.`
      : "Feed tidak menampilkan peringatan aktif saat ini. Tetap pantau informasi resmi.";
    $("#weatherAlerts").innerHTML = `<div class="alert-empty">${message}</div>`;
    return;
  }

  $("#weatherAlerts").innerHTML = filtered.slice(0, 5).map((item) => `
    <article class="alert-item">
      <strong>${escapeHtml(item.title || "Peringatan dini cuaca")}</strong>
      <p>${escapeHtml(item.description || "Detail wilayah dapat dibuka pada halaman BMKG.")}</p>
      <a href="${escapeHtml(item.link || "https://data.bmkg.go.id/peringatan-dini-cuaca/")}" target="_blank" rel="noopener">Buka detail BMKG ↗</a>
    </article>
  `).join("");
}

function parseRss(xmlText) {
  const doc = new DOMParser().parseFromString(xmlText, "application/xml");
  if (doc.querySelector("parsererror")) throw new Error("Format feed peringatan tidak dapat dibaca.");
  return Array.from(doc.querySelectorAll("item")).map((node) => {
    const get = (name) => node.querySelector(name)?.textContent?.trim() || "";
    return {
      title: get("title"),
      description: get("description"),
      link: get("link"),
      pubDate: get("pubDate")
    };
  });
}

async function loadEarthquakes() {
  const [latestResult, recentResult, feltResult] = await Promise.allSettled([
    api("/api/earthquake/latest"),
    api("/api/earthquake/recent"),
    api("/api/earthquake/felt")
  ]);

  if (latestResult.status === "fulfilled") {
    const latest = getQuakeArray(latestResult.value)[0] || null;
    state.latestQuake = latest;
    renderLatestQuake(latest);
  } else {
    $("#quakeLatest").innerHTML = `<p class="error-state">Data gempa gagal dimuat: ${escapeHtml(latestResult.reason.message)}. Ini bukan berarti tidak ada gempa.</p>`;
  }

  const recent = recentResult.status === "fulfilled" ? getQuakeArray(recentResult.value) : [];
  const felt = feltResult.status === "fulfilled" ? getQuakeArray(feltResult.value) : [];
  const unique = new Map();
  [...recent, ...felt].forEach((quake) => {
    const key = `${quake.DateTime || quake.Tanggal + quake.Jam}|${quake.Magnitude}|${quake.Wilayah}`;
    if (!unique.has(key)) unique.set(key, quake);
  });
  state.quakes = Array.from(unique.values());
  checkEarthquakeNotification();
}

async function loadWeather() {
  const query = `/api/weather?lat=${encodeURIComponent(state.location.lat)}&lon=${encodeURIComponent(state.location.lon)}`;
  try {
    const data = await api(query);
    renderWeather(data);
  } catch (error) {
    $("#weatherNow").innerHTML = `<p class="error-state">Cuaca gagal dimuat: ${escapeHtml(error.message)}</p>`;
    $("#forecastList").innerHTML = '<p class="error-state">Prakiraan belum dapat dimuat.</p>';
  }
}

async function loadWeatherAlerts() {
  try {
    const xml = await api("/api/alerts");
    const alerts = parseRss(xml);
    renderAlerts(alerts, true);
    checkWeatherAlertNotification();
  } catch (error) {
    console.error(error);
    renderAlerts([], false);
  }
}

async function refreshAll() {
  $("#refreshBtn").disabled = true;
  $("#refreshBtn").textContent = "Memperbarui…";
  await Promise.allSettled([loadEarthquakes(), loadWeather(), loadWeatherAlerts()]);
  $("#lastUpdated").textContent = `DIPERBARUI ${new Intl.DateTimeFormat("id-ID", { hour: "2-digit", minute: "2-digit" }).format(new Date())} WIB`;
  $("#refreshBtn").disabled = false;
  $("#refreshBtn").innerHTML = '<span aria-hidden="true">↻</span> Perbarui data';
}

function requestLocation() {
  if (!navigator.geolocation) {
    showToast("Browser ini tidak mendukung GPS.");
    return;
  }
  showToast("Meminta izin lokasi…");
  navigator.geolocation.getCurrentPosition((position) => {
    state.location = {
      lat: position.coords.latitude,
      lon: position.coords.longitude,
      name: "Lokasi GPS Anda",
      region: state.location.region || "",
      source: "gps"
    };
    saveLocation();
    updateLocationLabels();
    refreshAll();
    showToast("Lokasi GPS berhasil diperbarui.");
  }, (error) => {
    const message = error.code === 1 ? "Izin lokasi ditolak." : "Lokasi tidak berhasil didapatkan.";
    showToast(`${message} Gunakan localhost atau HTTPS dan aktifkan GPS.`);
  }, { enableHighAccuracy: true, timeout: 12000, maximumAge: 60000 });
}

function updateProvince(value) {
  state.location.region = value.trim();
  saveLocation();
  $("#provinceFilter").value = value;
  $("#provinceFilterSettings").value = value;
  renderAlerts(state.alerts, state.alertFeedLoaded);
}

function notificationStatus() {
  const status = $("#notifyStatus");
  if (!("Notification" in window)) {
    status.textContent = "Browser ini tidak mendukung notifikasi.";
    return;
  }
  status.textContent = `Status izin notifikasi: ${Notification.permission}.`;
}

async function enableNotifications() {
  if (!("Notification" in window)) {
    showToast("Browser tidak mendukung notifikasi.");
    return;
  }
  const permission = await Notification.requestPermission();
  notificationStatus();
  if (permission === "granted") {
    state.notificationReady = true;
    showToast("Notifikasi diizinkan. Pemantauan berjalan selama halaman terbuka.");
    notifyUser("Siaga Nusantara aktif", "Pemantauan gempa dan peringatan cuaca telah diaktifkan pada halaman ini.", "sn-ready");
  } else {
    showToast("Izin notifikasi belum diberikan.");
  }
}

async function notifyUser(title, body, tag) {
  if (!("Notification" in window) || Notification.permission !== "granted") return;
  const options = {
    body,
    tag,
    icon: "/icon.svg",
    badge: "/icon.svg",
    renotify: false
  };
  try {
    const registration = await navigator.serviceWorker?.getRegistration();
    if (registration && registration.showNotification) {
      await registration.showNotification(title, options);
    } else {
      new Notification(title, options);
    }
  } catch (error) {
    console.warn("Notifikasi tidak dapat ditampilkan:", error);
  }
}

function quakeEventId(quake) {
  return `${quake.DateTime || `${quake.Tanggal || ""}-${quake.Jam || ""}`}|${quake.Magnitude}|${quake.Coordinates || quake.Wilayah}`;
}

function checkEarthquakeNotification() {
  if (!state.latestQuake || !("Notification" in window) || Notification.permission !== "granted") return;
  const candidates = [state.latestQuake, ...state.quakes];
  for (const quake of candidates) {
    const magnitude = Number.parseFloat(quake.Magnitude);
    const coords = quakeCoordinates(quake);
    const time = parseQuakeTime(quake);
    if (!Number.isFinite(magnitude) || magnitude < 5 || !coords || !time) continue;
    const ageMinutes = (Date.now() - time.getTime()) / 60000;
    const distance = distanceKm(state.location, coords);
    if (ageMinutes < -3 || ageMinutes > 60 || distance > 150) continue;

    const id = quakeEventId(quake);
    const key = `sn-notified-quake:${id}`;
    if (localStorage.getItem(key)) continue;
    localStorage.setItem(key, "1");
    notifyUser(
      `Gempa M${magnitude.toFixed(1)} terdeteksi`,
      `${quake.Wilayah || "Lokasi gempa tidak tersedia"} · sekitar ${Math.round(distance)} km dari lokasi pemantauan. Periksa informasi resmi BMKG.`,
      id
    );
  }
}

function checkWeatherAlertNotification() {
  if (!state.alerts.length || !("Notification" in window) || Notification.permission !== "granted") return;
  const region = (state.location.region || "").toLocaleLowerCase("id-ID");
  if (!region) return;
  for (const item of state.alerts) {
    const text = `${item.title} ${item.description}`.toLocaleLowerCase("id-ID");
    if (!text.includes(region)) continue;
    const id = `${item.title}|${item.pubDate}`;
    const key = `sn-notified-weather:${id}`;
    if (localStorage.getItem(key)) continue;
    localStorage.setItem(key, "1");
    notifyUser(
      "Peringatan dini cuaca BMKG",
      `${item.title}. Buka situs BMKG untuk wilayah terdampak dan masa berlaku.`,
      id
    );
  }
}

function setupChecklist() {
  const boxes = Array.from(document.querySelectorAll("[data-kit]"));
  boxes.forEach((box) => {
    box.checked = localStorage.getItem(`sn-kit-${box.dataset.kit}`) === "1";
    box.addEventListener("change", () => {
      localStorage.setItem(`sn-kit-${box.dataset.kit}`, box.checked ? "1" : "0");
      updateChecklistProgress();
    });
  });
  updateChecklistProgress();
}

function updateChecklistProgress() {
  const boxes = Array.from(document.querySelectorAll("[data-kit]"));
  const checked = boxes.filter((box) => box.checked).length;
  $("#kitProgress").textContent = `${checked} dari ${boxes.length} perlengkapan ditandai`;
}

function registerServiceWorker() {
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("/service-worker.js").catch((error) => {
      console.warn("Service worker tidak dapat didaftarkan:", error);
    });
  }
}

function bindEvents() {
  $("#refreshBtn").addEventListener("click", refreshAll);
  $("#locateBtn").addEventListener("click", requestLocation);
  $("#settingsLocateBtn").addEventListener("click", requestLocation);
  $("#notifyBtn").addEventListener("click", enableNotifications);
  $("#enableNotifySettings").addEventListener("click", enableNotifications);
  $("#testNotifyBtn").addEventListener("click", () => {
    if (Notification.permission !== "granted") {
      showToast("Izinkan notifikasi terlebih dahulu.");
      return;
    }
    notifyUser("SIMULASI — Siaga Nusantara", "Ini hanya notifikasi uji coba, bukan peringatan bencana nyata.", "sn-test");
  });
  $("#resetLocationBtn").addEventListener("click", () => {
    state.location = { ...DEFAULT_LOCATION };
    saveLocation();
    updateLocationLabels();
    refreshAll();
    showToast("Lokasi contoh Jakarta dipulihkan.");
  });
  $("#provinceFilter").addEventListener("input", (event) => updateProvince(event.target.value));
  $("#provinceFilterSettings").addEventListener("input", (event) => updateProvince(event.target.value));
}

function startPolling() {
  window.setInterval(() => {
    loadEarthquakes();
    loadWeatherAlerts();
  }, 60000);

  window.setInterval(() => {
    loadWeather();
  }, 10 * 60 * 1000);
}

function init() {
  updateLocationLabels();
  setupChecklist();
  bindEvents();
  registerServiceWorker();
  notificationStatus();
  refreshAll();
  startPolling();
}

document.addEventListener("DOMContentLoaded", init);

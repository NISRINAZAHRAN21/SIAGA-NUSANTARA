const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const { URL } = require("node:url");

const ROOT = path.join(__dirname, "public");
const PORT = Number(process.env.PORT || 3000);
const cache = new Map();

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".webmanifest": "application/manifest+json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".webp": "image/webp"
};

const SOURCES = {
  latest: "https://data.bmkg.go.id/DataMKG/TEWS/autogempa.json",
  recent: "https://data.bmkg.go.id/DataMKG/TEWS/gempaterkini.json",
  felt: "https://data.bmkg.go.id/DataMKG/TEWS/gempadirasakan.json",
  alerts: "https://www.bmkg.go.id/alerts/nowcast/id"
};

function send(res, status, body, type = "application/json; charset=utf-8") {
  res.writeHead(status, {
    "Content-Type": type,
    "X-Content-Type-Options": "nosniff",
    "Cache-Control": "no-store"
  });
  res.end(body);
}

async function fetchText(url, cacheKey, ttl = 30000) {
  const cached = cache.get(cacheKey);
  if (cached && Date.now() - cached.time < ttl) return cached.body;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12000);

  try {
    const response = await fetch(url, {
      signal: controller.signal,
      headers: {
        "User-Agent": "SiagaNusantaraWeb/1.0 (student project)",
        "Accept": "application/json, application/xml, text/xml, application/rss+xml, */*"
      }
    });

    if (!response.ok) {
      throw new Error(`Sumber mengembalikan HTTP ${response.status}`);
    }

    const body = await response.text();
    cache.set(cacheKey, { time: Date.now(), body });
    return body;
  } finally {
    clearTimeout(timeout);
  }
}

async function handleApi(req, res, url) {
  try {
    if (url.pathname === "/api/earthquake/latest") {
      const body = await fetchText(SOURCES.latest, "quake-latest", 20000);
      return send(res, 200, body);
    }

    if (url.pathname === "/api/earthquake/recent") {
      const body = await fetchText(SOURCES.recent, "quake-recent", 45000);
      return send(res, 200, body);
    }

    if (url.pathname === "/api/earthquake/felt") {
      const body = await fetchText(SOURCES.felt, "quake-felt", 45000);
      return send(res, 200, body);
    }

    if (url.pathname === "/api/alerts") {
      const body = await fetchText(SOURCES.alerts, "bmkg-alerts", 25000);
      return send(res, 200, body, "application/xml; charset=utf-8");
    }

    if (url.pathname === "/api/weather") {
      const lat = Number(url.searchParams.get("lat"));
      const lon = Number(url.searchParams.get("lon"));

      if (!Number.isFinite(lat) || !Number.isFinite(lon) ||
          lat < -90 || lat > 90 || lon < -180 || lon > 180) {
        return send(res, 400, JSON.stringify({ error: "Koordinat tidak valid." }));
      }

      const params = new URLSearchParams({
        latitude: String(lat),
        longitude: String(lon),
        current: [
          "temperature_2m",
          "relative_humidity_2m",
          "apparent_temperature",
          "precipitation",
          "weather_code",
          "wind_speed_10m",
          "wind_direction_10m"
        ].join(","),
        daily: [
          "weather_code",
          "temperature_2m_max",
          "temperature_2m_min",
          "precipitation_probability_max"
        ].join(","),
        forecast_days: "3",
        timezone: "auto"
      });

      const apiUrl = `https://api.open-meteo.com/v1/forecast?${params.toString()}`;
      const key = `weather:${lat.toFixed(3)}:${lon.toFixed(3)}`;
      const body = await fetchText(apiUrl, key, 5 * 60 * 1000);
      return send(res, 200, body);
    }

    return send(res, 404, JSON.stringify({ error: "Endpoint tidak ditemukan." }));
  } catch (error) {
    const message = error.name === "AbortError"
      ? "Waktu tunggu sumber data habis."
      : error.message || "Gagal mengambil data dari sumber.";

    return send(res, 502, JSON.stringify({
      error: message,
      note: "Coba perbarui beberapa saat lagi. Kegagalan mengambil data bukan berarti kondisi aman."
    }));
  }
}

function serveStatic(req, res, url) {
  let pathname;
  try {
    pathname = decodeURIComponent(url.pathname);
  } catch {
    return send(res, 400, "Alamat tidak valid.", "text/plain; charset=utf-8");
  }

  if (pathname === "/") pathname = "/index.html";

  const filePath = path.resolve(ROOT, `.${pathname}`);
  if (!filePath.startsWith(ROOT + path.sep) && filePath !== ROOT) {
    return send(res, 403, "Akses ditolak.", "text/plain; charset=utf-8");
  }

  fs.readFile(filePath, (error, data) => {
    if (error) {
      return send(res, 404, "File tidak ditemukan.", "text/plain; charset=utf-8");
    }

    const type = MIME[path.extname(filePath).toLowerCase()] || "application/octet-stream";
    res.writeHead(200, {
      "Content-Type": type,
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "public, max-age=300"
    });
    res.end(data);
  });
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || "localhost"}`);

  if (url.pathname.startsWith("/api/")) {
    return handleApi(req, res, url);
  }

  return serveStatic(req, res, url);
});

server.listen(PORT, () => {
  console.log(`Siaga Nusantara berjalan di http://localhost:${PORT}`);
});

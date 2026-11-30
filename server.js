// CGV Jadwal — server kecil yang membaca halaman publik www.cgv.id,
// mengambil data JSON yang sudah ada di HTML (Next.js RSC payload),
// lalu menyajikannya sebagai API sederhana + frontend statis.
//
// Tanpa dependency. Butuh Node.js 18+.  Jalankan:  node server.js

const http = require('http');
const fs = require('fs');
const path = require('path');
const { URL } = require('url');

const PORT = Number(process.env.PORT) || 3000;
const BASE = 'https://www.cgv.id/en';
const UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130 Safari/537.36';
const CITIES = JSON.parse(fs.readFileSync(path.join(__dirname, 'cities.json'), 'utf8'));
const PUBLIC = path.join(__dirname, 'public');

// ---------- cache + antrean (agar sopan ke server CGV) ----------
const cache = new Map(); // key -> { exp, value }
const inflight = new Map();
const TTL = {
  movies: 30 * 60e3,
  cinemas: 6 * 60 * 60e3,
  schedule: 5 * 60e3, // sisa kursi berubah terus, jadi pendek
};
const MIN_GAP_MS = 800; // jeda minimal antar request ke cgv.id
let lastFetch = 0;
let queue = Promise.resolve();

function throttled(fn) {
  const run = queue.then(async () => {
    const wait = lastFetch + MIN_GAP_MS - Date.now();
    if (wait > 0) await new Promise((r) => setTimeout(r, wait));
    lastFetch = Date.now();
    return fn();
  });
  queue = run.catch(() => {});
  return run;
}

async function cached(key, ttl, loader) {
  const hit = cache.get(key);
  if (hit && hit.exp > Date.now()) return hit.value;
  if (inflight.has(key)) return inflight.get(key);
  const p = loader()
    .then((value) => {
      cache.set(key, { exp: Date.now() + ttl, value });
      return value;
    })
    .finally(() => inflight.delete(key));
  inflight.set(key, p);
  return p;
}

// ---------- ambil + urai halaman CGV ----------
function cityCookie(cityId) {
  const c = CITIES.find((x) => x.id === cityId) || CITIES[0];
  return 'location=' + encodeURIComponent(JSON.stringify(c)).replace(/%3A/g, ':');
}

async function fetchPage(pathname, cityId) {
  return throttled(async () => {
    const headers = { 'user-agent': UA, 'accept-language': 'id,en;q=0.8' };
    if (cityId) headers.cookie = cityCookie(cityId);
    const res = await fetch(BASE + pathname, { headers, redirect: 'follow' });
    const html = await res.text();
    if (!res.ok || html.includes('<title>Access Restricted</title>')) {
      const err = new Error(`CGV menolak/ gagal (${res.status}) untuk ${pathname}`);
      err.status = 502;
      throw err;
    }
    return extractRsc(html);
  });
}

// Gabungkan semua self.__next_f.push([1,"..."]) menjadi satu teks.
function extractRsc(html) {
  const re = /self\.__next_f\.push\(\[1,"((?:[^"\\]|\\.)*)"\]\)/g;
  let out = '';
  let m;
  while ((m = re.exec(html))) {
    try {
      out += JSON.parse('"' + m[1] + '"');
    } catch {}
  }
  return out;
}

// Baca satu nilai JSON mulai dari posisi `start` (pencocokan kurung).
function readJsonAt(text, start) {
  const open = text[start];
  const close = open === '{' ? '}' : open === '[' ? ']' : null;
  if (!close) return undefined;
  let depth = 0;
  let inStr = false;
  for (let i = start; i < text.length; i++) {
    const ch = text[i];
    if (inStr) {
      if (ch === '\\') i++;
      else if (ch === '"') inStr = false;
      continue;
    }
    if (ch === '"') inStr = true;
    else if (ch === '{' || ch === '[') depth++;
    else if (ch === '}' || ch === ']') {
      depth--;
      if (depth === 0) {
        try {
          return JSON.parse(text.slice(start, i + 1));
        } catch {
          return undefined;
        }
      }
    }
  }
  return undefined;
}

// Cari `"key":{` atau `"key":[` dan kembalikan nilainya.
// `pred` opsional untuk memilih kemunculan yang benar.
function findKey(text, key, pred) {
  const re = new RegExp('"' + key + '":([\\[{])', 'g');
  let m;
  while ((m = re.exec(text))) {
    const v = readJsonAt(text, m.index + key.length + 3);
    if (v !== undefined && (!pred || pred(v))) return v;
  }
  return undefined;
}

// Next.js kadang memindahkan teks panjang ke referensi "$3d" -> baris "3d:T<len>,<teks>"
function resolveRef(text, val) {
  if (typeof val !== 'string' || !/^\$[0-9a-f]+$/.test(val)) return val;
  const id = val.slice(1);
  const m = new RegExp('(?:^|\\n|\\])' + id + ':T([0-9a-f]+),').exec(text);
  if (!m) return '';
  const start = m.index + m[0].length;
  const bytes = parseInt(m[1], 16);
  return Buffer.from(text.slice(start, start + bytes * 2), 'utf8').subarray(0, bytes).toString('utf8');
}

function parsePrice(s) {
  if (!s) return null;
  const n = String(s).replace(/[^0-9]/g, '');
  return n ? Number(n) : null;
}

function slimAudiTypes(list) {
  return (list || []).map((a) => ({
    id: a.id,
    name: a.displayed_name || a.name,
    color: a.background_color_code,
    logo: a.logo_white,
    title: a.title || null,
    description: a.description || null,
    priceImage: a.background_price || null,
  }));
}

function slimScheduleTypes(list) {
  return (list || []).map((st) => ({
    audiTypeId: st.auditorium_type_id,
    audiType: st.auditorium_type_name,
    format: st.movie_format,
    movieType: st.movie_type,
    auditorium: st.auditorium_name,
    priceText: st.price,
    price: parsePrice(st.price),
    priceIsFrom: /from|mulai/i.test(st.price || ''),
    shows: (st.schedules || []).map((s) => ({
      id: s.id,
      start: s.start_time,
      end: s.end_time,
      seatsLeft: s.remaining_seat_count,
      seatsTotal: s.total_seat_count,
      event: s.event_name || '',
    })),
  }));
}

function mergeById(a = [], b = []) {
  const map = new Map();
  for (const x of [...(a || []), ...(b || [])]) map.set(x.id, { ...(map.get(x.id) || {}), ...x });
  return [...map.values()];
}

function toIsoDate(yyyymmdd) {
  return `${yyyymmdd.slice(0, 4)}-${yyyymmdd.slice(4, 6)}-${yyyymmdd.slice(6, 8)}`;
}

// ---------- loader per resource ----------
async function loadMovies() {
  const t = await fetchPage('/movies');
  const slim = (m) => ({
    id: m.id,
    name: m.name,
    poster: m.image_url,
    genre: m.genre,
    duration: m.duration,
    rating: m.censor_rating,
    openingDate: m.opening_date,
    score: m.golden_egg || m.review_score || 0,
    audiTypes: (m.auditoriums || []).map((a) => a.name),
  });
  return {
    playing: (findKey(t, 'moviePlayings') || []).map(slim),
    upcoming: (findKey(t, 'movieUpcomings') || []).map(slim),
    fetchedAt: new Date().toISOString(),
  };
}

async function loadCinemas(cityId) {
  const t = await fetchPage('/cinemas', cityId);
  const list = findKey(t, 'cinemas', (v) => Array.isArray(v) && v[0] && v[0].location_id) || [];
  return list.map((c) => ({
    id: c.id,
    name: c.name,
    city: c.location_name,
    cityId: c.location_id,
    address: c.address,
    image: c.image_url,
    lat: c.latitude,
    lng: c.longitude,
    audiTypes: (c.auditoriumTypes || []).map((a) => a.displayed_name || a.name),
  }));
}

async function loadMovieSchedule(id, date, cityId) {
  const p = date ? `/movies/info/${id}/${date}` : `/movies/info/${id}`;
  const t = await fetchPage(p, cityId);
  const movie = findKey(t, 'movie', (v) => v && v.id === id) || {};
  const sch = findKey(t, 'schedules', (v) => v && Array.isArray(v.cinemas)) || { cinemas: [], dates: [] };
  return {
    movie: {
      id: movie.id,
      name: movie.name,
      poster: movie.image_url,
      trailer: movie.trailer_url,
      genre: movie.genre,
      language: movie.language,
      subtitle: movie.subtitle,
      duration: movie.duration,
      rating: movie.censor_rating,
      synopsis: resolveRef(t, movie.synopsis),
      openingDate: movie.opening_date,
      casts: movie.casts || [],
      link: movie.link,
    },
    audiTypes: slimAudiTypes(mergeById(sch.auditorium_types, movie.auditorium_types)),
    dates: (sch.dates || []).map(toIsoDate),
    cinemas: (sch.cinemas || []).map((c) => ({
      id: c.id,
      name: c.name,
      city: c.location_name,
      types: slimScheduleTypes(c.schedule_types),
    })),
    city: (CITIES.find((c) => c.id === cityId) || CITIES[0]).name,
    date,
    fetchedAt: new Date().toISOString(),
  };
}

async function loadCinemaSchedule(id, date) {
  const p = date ? `/schedule/cinema/${id}/${date}` : `/schedule/cinema/${id}`;
  const t = await fetchPage(p);
  const c = findKey(t, 'cinema', (v) => v && v.id === id) || {};
  const sch = findKey(t, 'schedules', (v) => v && Array.isArray(v.movies)) || { movies: [], dates: [] };
  return {
    cinema: {
      id: c.id,
      name: c.name,
      city: c.location_name,
      address: c.address,
      image: c.image_url,
      openHour: c.open_hour,
      parking: c.parking,
      phone: c.phone,
      priceFrom: c.price_from,
      link: c.link,
    },
    audiTypes: slimAudiTypes(c.auditorium_types),
    dates: (sch.dates || []).map(toIsoDate),
    movies: (sch.movies || []).map((m) => ({
      id: m.id,
      name: m.name,
      poster: m.image_url,
      genre: m.genre,
      duration: m.duration,
      rating: m.censor_rating,
      types: slimScheduleTypes(m.schedule_types),
    })),
    date,
    fetchedAt: new Date().toISOString(),
  };
}

// ---------- HTTP ----------
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.json': 'application/json' };

function send(res, code, body, type = 'application/json; charset=utf-8') {
  res.writeHead(code, { 'content-type': type, 'cache-control': 'no-store' });
  res.end(typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body));
}

const isId = (s) => /^\d{2,10}$/.test(s || '');
const isDate = (s) => !s || /^\d{4}-\d{2}-\d{2}$/.test(s);
const isCity = (s) => CITIES.some((c) => c.id === s);

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  const p = url.pathname;
  const q = url.searchParams;
  try {
    if (p === '/api/cities') return send(res, 200, CITIES);
    if (p === '/api/movies') return send(res, 200, await cached('movies', TTL.movies, loadMovies));
    if (p === '/api/cinemas') {
      const city = q.get('city') || '000';
      if (!isCity(city)) return send(res, 400, { error: 'city tidak dikenal' });
      return send(res, 200, await cached('cin:' + city, TTL.cinemas, () => loadCinemas(city)));
    }
    let m;
    if ((m = p.match(/^\/api\/movie\/([^/]+)$/))) {
      const id = m[1], date = q.get('date') || '', city = q.get('city') || '000';
      if (!isId(id) || !isDate(date) || !isCity(city)) return send(res, 400, { error: 'parameter tidak valid' });
      return send(res, 200, await cached(`mv:${id}:${date}:${city}`, TTL.schedule, () => loadMovieSchedule(id, date, city)));
    }
    if ((m = p.match(/^\/api\/cinema\/([^/]+)$/))) {
      const id = m[1], date = q.get('date') || '';
      if (!isId(id) || !isDate(date)) return send(res, 400, { error: 'parameter tidak valid' });
      return send(res, 200, await cached(`cn:${id}:${date}`, TTL.schedule, () => loadCinemaSchedule(id, date)));
    }
    if (p.startsWith('/api/')) return send(res, 404, { error: 'tidak ada' });

    // file statis
    const file = path.normalize(path.join(PUBLIC, p === '/' ? 'index.html' : p));
    if (!file.startsWith(PUBLIC) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
      return send(res, 200, fs.readFileSync(path.join(PUBLIC, 'index.html')), MIME['.html']);
    }
    return send(res, 200, fs.readFileSync(file), MIME[path.extname(file)] || 'application/octet-stream');
  } catch (e) {
    console.error(e);
    return send(res, e.status || 500, { error: e.message || 'error' });
  }
});

server.listen(PORT, () => console.log(`Aanjutawan Tiket jalan di http://localhost:${PORT}`));

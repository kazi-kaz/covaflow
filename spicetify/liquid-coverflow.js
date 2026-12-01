/*
 * Liquid Coverflow for Spicetify
 * ------------------------------------------------------------
 * A full-screen Cover Flow view of your albums, playlists and queue.
 *
 * Works two ways:
 *   1. As a theme script:   Themes/LiquidCoverflow/theme.js   (inject_theme_js = 1)
 *   2. As an extension:     Extensions/liquid-coverflow.js    (works with any theme)
 *
 * Open it with the Coverflow button in the top bar, or Ctrl+Shift+F.
 *
 *   ← → / scroll / drag   browse            click centre / Enter   flip to tracklist
 *   ↑ ↓ (when flipped)    pick a track      Enter (when flipped)   play picked track
 *   PgUp PgDn Home End    jump              type letters           jump to title / artist
 *   Space                 play / pause      Esc                    flip back / close
 */
(function liquidCoverflow() {
  "use strict";

  const S = window.Spicetify;
  if (!S || !S.Platform || !S.Player || !document.body) {
    setTimeout(liquidCoverflow, 300);
    return;
  }
  if (window.__liquidCoverflow) return;
  window.__liquidCoverflow = true;

  /* ================================================================
   * Settings
   * ================================================================ */
  const STORE = "liquid-coverflow:v1";
  const settings = Object.assign({ source: "albums", sort: "recent", reflections: true, hints: 0, ambient: 10 }, readJSON(STORE));
  if (!["albums", "playlists", "queue"].includes(settings.source)) settings.source = "albums";
  function readJSON(k) {
    try { return JSON.parse(localStorage.getItem(k)) || {}; } catch { return {}; }
  }
  function saveSettings() {
    try { localStorage.setItem(STORE, JSON.stringify(settings)); } catch { /* ignore */ }
  }

  /* ================================================================
   * Small helpers
   * ================================================================ */
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const el = (tag, cls, html) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (html != null) e.innerHTML = html;
    return e;
  };
  const svg = (p, s = 18) =>
    `<svg viewBox="0 0 24 24" width="${s}" height="${s}" fill="currentColor" aria-hidden="true">${p}</svg>`;
  const LINE = 'fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"';
  const ICON = {
    heart: `<path ${'fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"'} d="M12 20.2s-7.7-4.6-7.7-10.3A4.3 4.3 0 0 1 12 7.3a4.3 4.3 0 0 1 7.7 2.6c0 5.7-7.7 10.3-7.7 10.3z"/>`,
    heartOn: '<path d="M12 20.2s-7.7-4.6-7.7-10.3A4.3 4.3 0 0 1 12 7.3a4.3 4.3 0 0 1 7.7 2.6c0 5.7-7.7 10.3-7.7 10.3z"/>',
    flow: '<path d="M1.5 7.2 6.6 8.8v6.4l-5.1 1.6zM22.5 7.2l-5.1 1.6v6.4l5.1 1.6z" opacity=".55"/><rect x="7.8" y="4.6" width="8.4" height="14.8" rx="1.4"/>',
    play: '<path d="M8 5.6v12.8a1 1 0 0 0 1.52.85l10.4-6.4a1 1 0 0 0 0-1.7L9.52 4.75A1 1 0 0 0 8 5.6z"/>',
    pause: '<rect x="6.5" y="5" width="3.6" height="14" rx="1"/><rect x="13.9" y="5" width="3.6" height="14" rx="1"/>',
    prev: '<rect x="5" y="5" width="2.2" height="14" rx="1"/><path d="M19 6.2v11.6a.9.9 0 0 1-1.4.74l-8.3-5.8a.9.9 0 0 1 0-1.48l8.3-5.8A.9.9 0 0 1 19 6.2z"/>',
    next: '<rect x="16.8" y="5" width="2.2" height="14" rx="1"/><path d="M5 6.2v11.6a.9.9 0 0 0 1.4.74l8.3-5.8a.9.9 0 0 0 0-1.48l-8.3-5.8A.9.9 0 0 0 5 6.2z"/>',
    close: `<path ${LINE} d="M6.5 6.5l11 11M17.5 6.5l-11 11"/>`,
    open: `<path ${LINE} d="M9 6h9v9M18 6 6.5 17.5"/>`,
    refresh: `<path ${LINE} d="M19.5 12a7.5 7.5 0 1 1-2.2-5.3M19.5 4.5v4.6h-4.6"/>`,
    shuffle: `<path ${LINE} d="M3.5 7h3c2.2 0 3.3 1 4.4 2.8l2.2 4.4c1.1 1.8 2.2 2.8 4.4 2.8h2.9M17.5 14l3 3-3 3M3.5 17h3c1.3 0 2.2-.4 2.9-1M14 8c.8-.7 1.7-1 3-1h3.4M17.5 4l3 3-3 3"/>`,
    expand: `<path ${LINE} d="M4.5 9V4.5H9M19.5 9V4.5H15M4.5 15v4.5H9M19.5 15v4.5H15"/>`,
    shrink: `<path ${LINE} d="M9 4.5V9H4.5M15 4.5V9h4.5M9 19.5V15H4.5M15 19.5V15h4.5"/>`,
    moon: `<path ${LINE} d="M19.5 14.2A7.8 7.8 0 1 1 9.8 4.5a6.2 6.2 0 0 0 9.7 9.7z"/>`,
    plus: `<path ${LINE} d="M12 5.5v13M5.5 12h13"/>`,
    chevron: `<path ${LINE} d="M14.5 6 8.5 12l6 6"/>`,
    radio: `<circle cx="12" cy="12" r="2.1"/><path ${LINE} d="M8.3 15.7a5.2 5.2 0 0 1 0-7.4M15.7 8.3a5.2 5.2 0 0 1 0 7.4M5.5 18.5a9.2 9.2 0 0 1 0-13M18.5 5.5a9.2 9.2 0 0 1 0 13"/>`,
    flipBack: `<path ${LINE} d="M4.5 12a7.5 7.5 0 0 1 13.2-4.9M19.5 12a7.5 7.5 0 0 1-13.2 4.9M18 3.5v4h-4M6 20.5v-4h4"/>`,
  };
  const esc = (s) =>
    String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const keyOf = (s) =>
    String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/^(the|a|an)\s+/, "").trim();
  const fmt = (ms) => {
    const s = Math.max(0, Math.floor((ms || 0) / 1000));
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    return h ? `${h}:${String(m).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}` : `${m}:${String(s % 60).padStart(2, "0")}`;
  };
  const fmtLong = (ms) => {
    const m = Math.round((ms || 0) / 60000);
    return m >= 60 ? `${Math.floor(m / 60)} hr ${m % 60} min` : `${m} min`;
  };
  const hash = (s) => {
    let h = 0;
    for (const ch of String(s)) h = (h * 31 + ch.charCodeAt(0)) | 0;
    return Math.abs(h);
  };
  const idOf = (uri) => String(uri || "").split(":").pop();
  const typeOf = (uri) => {
    const u = String(uri);
    return u.includes(":playlist:") ? "playlist" : u.includes(":album:") ? "album" : u.includes(":track:") ? "track" : "";
  };
  const sameUri = (a, b) => !!a && !!b && (a === b || (typeOf(a) === typeOf(b) && idOf(a) === idOf(b)));

  /* ================================================================
   * Images
   * ================================================================ */
  function normImg(u) {
    if (!u || typeof u !== "string") return null;
    if (u.startsWith("spotify:image:")) return "https://i.scdn.co/image/" + u.slice(14);
    if (u.startsWith("spotify:mosaic:")) return "https://mosaic.scdn.co/640/" + u.slice(15).split(/[:,]/).join("");
    return u;
  }
  function pickImage(images) {
    if (!images) return null;
    if (typeof images === "string") return normImg(images);
    const list = Array.isArray(images) ? images : images.items || images.sources || [images];
    const flat = [];
    for (const im of list) {
      if (!im) continue;
      if (typeof im === "string") flat.push({ url: im, w: 0 });
      else if (im.url) flat.push({ url: im.url, w: im.width || im.maxWidth || 0 });
      else if (Array.isArray(im.sources)) for (const s of im.sources) flat.push({ url: s.url, w: s.width || s.maxWidth || 0 });
    }
    if (!flat.length) return null;
    flat.sort((a, b) => b.w - a.w);
    const pick = flat.find((f) => f.w && f.w <= 640) || flat[0];
    return normImg(pick.url);
  }

  /* ================================================================
   * Library loading (with fallbacks across Spotify versions)
   * ================================================================ */
  const artistNames = (list) => {
    if (!Array.isArray(list)) list = list?.items || [];
    return list.map((a) => a?.name || a?.profile?.name).filter(Boolean).join(", ");
  };

  function albumFrom(it) {
    const a = it?.album || it;
    const uri = a?.uri;
    if (typeof uri !== "string" || !uri.startsWith("spotify:album:")) return null;
    return {
      uri,
      name: a.name || "Untitled",
      sub: artistNames(a.artists) || a.artist?.name || "",
      img: pickImage(a.images || a.coverArt?.sources || a.covers || a.image),
      year: String(a.release_date || a.date?.isoString || a.year || "").slice(0, 4),
    };
  }

  function playlistFrom(it) {
    const uri = it?.uri;
    if (typeof uri !== "string" || !/^spotify:(user:[^:]+:)?playlist:/.test(uri)) return null;
    return {
      uri,
      name: it.name || "Untitled",
      sub: it.owner?.name || it.owner?.displayName || it.owner?.display_name || "",
      img: pickImage(it.images || it.image),
      year: "",
    };
  }

  function withKeys(x) {
    x.kName = keyOf(x.name);
    x.kSub = keyOf(x.sub);
    return x;
  }

  function dedupe(list) {
    const seen = new Set();
    const out = [];
    for (const x of list) {
      if (!x || seen.has(x.uri)) continue;
      seen.add(x.uri);
      x.order = out.length;
      out.push(withKeys(x));
    }
    return out;
  }

  function flatten(items, out = []) {
    for (const it of items || []) {
      if (!it) continue;
      if (it.type === "folder" || Array.isArray(it.items)) flatten(it.items, out);
      else out.push(it);
    }
    return out;
  }

  async function pagedLibrary(filters) {
    const api = S.Platform?.LibraryAPI;
    if (!api?.getContents) throw new Error("LibraryAPI unavailable");
    const out = [];
    const limit = 200;
    let offset = 0;
    for (let i = 0; i < 250; i++) {
      const opts = { offset, limit };
      if (filters) opts.filters = filters;
      const res = await api.getContents(opts);
      const page = res?.items || [];
      out.push(...page);
      offset += page.length;
      const total = res?.totalLength ?? res?.total ?? 0;
      if (!page.length || (total && offset >= total) || (!total && page.length < limit)) break;
    }
    return out;
  }

  async function webPaged(url, max = 10000) {
    const out = [];
    for (let i = 0; url && i < 200 && out.length < max; i++) {
      const r = await S.CosmosAsync.get(url);
      out.push(...(r?.items || []));
      url = r?.next;
    }
    return out;
  }

  async function loadAlbums() {
    let lastErr;
    for (const filters of [["0"], undefined]) {
      try {
        const items = dedupe((await pagedLibrary(filters)).map(albumFrom));
        if (items.length) return items;
      } catch (e) { lastErr = e; }
    }
    try {
      return dedupe((await webPaged("https://api.spotify.com/v1/me/albums?limit=50")).map(albumFrom));
    } catch (e) { lastErr = e; }
    throw lastErr || new Error("Couldn't load your albums.");
  }

  async function loadPlaylists() {
    let lastErr;
    try {
      const r = await S.Platform.RootlistAPI.getContents();
      const items = dedupe(flatten(r?.items).map(playlistFrom));
      if (items.length) return items;
    } catch (e) { lastErr = e; }
    try {
      const items = dedupe((await pagedLibrary(undefined)).map(playlistFrom));
      if (items.length) return items;
    } catch (e) { lastErr = e; }
    try {
      return dedupe((await webPaged("https://api.spotify.com/v1/me/playlists?limit=50")).map(playlistFrom));
    } catch (e) { lastErr = e; }
    throw lastErr || new Error("Couldn't load your playlists.");
  }

  /* ---------- queue ---------- */
  const QUEUE_PREV = 100;
  const QUEUE_NEXT = 200;

  function queueTrackFrom(t, offset) {
    const ct = t?.contextTrack || t;
    const md = ct?.metadata || {};
    const uri = ct?.uri;
    if (typeof uri !== "string" || !/^spotify:(track|episode|local):/.test(uri)) return null;
    return withKeys({
      uri,
      uid: ct.uid || t?.uid || "",
      offset,
      name: ct.name || md.title || "Unknown",
      sub: artistNames(ct.artists) || md.artist_name || "",
      img:
        pickImage(ct.album?.images || ct.album?.coverArt?.sources || ct.images) ||
        normImg(md.image_xlarge_url || md.image_large_url || md.image_url),
      album: ct.album?.uri || md.album_uri || "",
      albumName: ct.album?.name || md.album_title || "",
      year: "",
      queued: t?.provider === "queue" || ct?.provider === "queue",
    });
  }

  async function loadQueue() {
    let cur = null, next = [], prev = [];
    const q = S.Queue;
    if (q && (q.track || q.nextTracks)) {
      cur = q.track;
      next = q.nextTracks || [];
      prev = q.prevTracks || [];
    } else if (S.Platform.PlayerAPI?.getQueue) {
      const r = await S.Platform.PlayerAPI.getQueue();
      cur = r?.current;
      next = [...(r?.queued || []), ...(r?.nextUp || [])];
      prev = r?.prevTracks || r?.previous || [];
    }
    if (!queueTrackFrom(cur, 0)) cur = S.Player.data?.item || S.Player.data?.track;

    const out = [];
    const before = prev.map((t) => queueTrackFrom(t, 0)).filter(Boolean).slice(-QUEUE_PREV);
    before.forEach((t, i) => { t.offset = i - before.length; out.push(t); });
    const c = queueTrackFrom(cur, 0);
    if (c) out.push(c);
    let n = 0;
    for (const t of next) {
      if (n >= QUEUE_NEXT) break;
      const x = queueTrackFrom(t, n + 1);
      if (x) { out.push(x); n++; }
    }
    // Spotify only remembers ~20 previous songs. When the album/playlist can be read (any playlist,
    // including radios, from inside the desktop app), show everything before this song in its order.
    // Spotify only hands over its first ~80 upcoming songs: carry on with the rest of the playlist
    // (or of the artist-grouped order, if that's what's playing).
    const custom = c ? customActive(c, next) : false;
    if (c) {
      const later = custom ? customAfter(next) : await contextAfter(c, cur, next);
      later.forEach((x) => { x.offset = ++n; out.push(x); });
    }
    // While the grouped order plays, the playlist's own order no longer applies: the left side
    // shows what actually played.
    const earlier = c && !custom ? await contextBefore(c, cur, prev) : [];
    if (earlier.length) out.splice(0, out.findIndex((x) => x.offset >= 0), ...earlier);
    out.forEach((x, i) => (x.order = i));
    return out;
  }

  const CONTEXT_BEFORE = 500;
  const unreadable = new Set();
  async function contextTracks(ctx) {
    if (unreadable.has(ctx)) return [];
    try {
      if (/^spotify:(user:[^:]+:)?collection$/.test(ctx)) {
        if (!trackCache.has(ctx)) {
          trackCache.set(ctx, webPaged("https://api.spotify.com/v1/me/tracks?limit=50", 2000)
            .then((raw) => ({ tracks: raw.map(trackFrom).filter(Boolean) })));
        }
        return (await trackCache.get(ctx)).tracks;
      }
      if (typeOf(ctx) !== "album" && typeOf(ctx) !== "playlist") return [];
      return (await getTracks(ctx)).tracks;
    } catch {
      trackCache.delete(ctx);
      unreadable.add(ctx);
      return [];
    }
  }
  const providerOf = (t) => t?.provider || t?.contextTrack?.provider || "";
  // Where a song sits in the playlist: by its playlist entry (uid) when Spotify gives one, so a
  // song that's in the playlist twice is found in the right spot; otherwise by the song itself.
  function indexIn(tracks, uri, uid) {
    if (uid) {
      const j = tracks.findIndex((t) => t.uid && t.uid === uid);
      if (j >= 0) return j;
    }
    return tracks.findIndex((t) => sameUri(t.uri, uri));
  }
  const CONTEXT_AFTER = 500;
  const isShuffled = () => {
    try { if (typeof S.Player.getShuffle === "function") return !!S.Player.getShuffle(); } catch { /* fall back */ }
    const d = S.Player.data || {};
    return !!(d.shuffle ?? d.options?.shuffle ?? d.options?.shuffling_context);
  };
  async function contextAfter(c, cur, next) {
    if (isShuffled()) return []; // shuffled: Spotify doesn't say what comes after its list
    const d = S.Player.data || {};
    const ctx = d.context?.uri || d.context_uri || "";
    if (!ctx) return [];
    // The last playlist song in Spotify's upcoming list (or the current one, if it's from the playlist).
    let anchor = null;
    for (let i = next.length - 1; i >= 0 && !anchor; i--) {
      const p = providerOf(next[i]);
      if (p === "autoplay") return []; // the playlist already ends inside Spotify's list
      if (p !== "queue") anchor = next[i]?.contextTrack || next[i];
    }
    if (!anchor && providerOf(cur) !== "queue" && !c.queued) anchor = { uri: c.uri, uid: c.uid };
    if (!anchor?.uri) return [];
    const tracks = await contextTracks(ctx);
    const j = indexIn(tracks, anchor.uri, anchor.uid);
    if (j < 0) return [];
    const kind = typeOf(ctx) || "Liked Songs";
    const albumImg = kind === "album" ? nowPlaying().img : null;
    return tracks.slice(j + 1, j + 1 + CONTEXT_AFTER).map((t, i) => withKeys({
      uri: t.uri, uid: t.uid, ctx, index: j + 1 + i, ctxLabel: kind, later: true,
      name: t.name, sub: t.artist, img: t.img || albumImg, album: t.album || (kind === "album" ? ctx : ""),
      albumName: t.albumName || "", year: "",
    }));
  }
  /* ---------- playing the queue in the grouped (artist) order ---------- */
  // Like Spicetify's Shuffle+: hand Spotify a new list of upcoming songs, ending in a marker so it
  // doesn't append the rest of the playlist. The song that's playing carries on.
  const DELIM = "spotify:delimiter";
  let customOrder = null; // { ctx, list: [items], at: Map(uri -> index) }
  const uriOf = (t) => t?.contextTrack?.uri || t?.uri || "";
  function setUpcoming(uris) {
    const q = S.Platform?.PlayerAPI?._queue;
    const client = q?._client, state = q?._queue;
    if (!client?.setQueue || !state) throw new Error("This Spotify version doesn't allow changing the queue order");
    const nextTracks = [...uris, DELIM].map((uri) => ({
      contextTrack: { uri, uid: "", metadata: { is_queued: "false" } },
      removed: [], blocked: [], provider: "context",
    }));
    return client.setQueue({ nextTracks, prevTracks: state.prevTracks, queueRevision: state.queueRevision });
  }
  async function playInThisOrder() {
    const at = list.findIndex((x) => x.offset === 0);
    const upcoming = list.slice(at + 1).filter((x) => x.offset > 0 && /^spotify:(track|episode|local):/.test(x.uri));
    if (at < 0 || !upcoming.length) { notify("Nothing coming up to reorder"); return; }
    try {
      await setUpcoming(upcoming.map((x) => x.uri));
    } catch (e) {
      console.error("[Liquid Coverflow] reorder", e);
      notify(e?.message || "Couldn't change the play order", true);
      return;
    }
    const items = [list[at], ...upcoming].map((x) => withKeys({
      uri: x.uri, uid: "", name: x.name, sub: x.sub, img: x.img, album: x.album, albumName: x.albumName, year: "",
    }));
    customOrder = { ctx: S.Player.data?.context?.uri || "", list: items, at: new Map(items.map((x, i) => [x.uri, i])) };
    settings.queueOrder = "playback"; // what plays now matches what's shown
    saveSettings();
    syncChrome();
    notify(`Playing ${upcoming.length} songs grouped by artist`);
    followUntil = Date.now() + 4000;
    scheduleQueueRefresh(400);
  }
  // Is the grouped order still what's playing? (Spotify's upcoming songs still follow it.)
  function customActive(c, next) {
    if (!customOrder) return false;
    if ((S.Player.data?.context?.uri || "") !== customOrder.ctx) { customOrder = null; return false; }
    if (next.some((t) => uriOf(t) === DELIM)) return true;
    const p = customOrder.at.get(c.uri);
    if (p === undefined) { customOrder = null; return false; }
    const ahead = next.filter((t) => providerOf(t) !== "queue").slice(0, 3).map(uriOf);
    const ok = ahead.every((u, i) => customOrder.list[p + 1 + i]?.uri === u);
    if (!ok) customOrder = null;
    return ok;
  }
  // Past Spotify's ~80-song window, continue from the grouped list.
  function customAfter(next) {
    const shown = next.map(uriOf).filter((u) => u && u !== DELIM);
    if (next.some((t) => uriOf(t) === DELIM)) return [];
    const k = customOrder.at.get(shown[shown.length - 1]);
    if (k === undefined) return [];
    return customOrder.list.slice(k + 1).map((x, i) => ({ ...x, later: true, customAt: k + 1 + i }));
  }
  // Clicking one of those: restart the grouped order from that song.
  async function playCustomFrom(idx) {
    try {
      await setUpcoming(customOrder.list.slice(idx).map((x) => x.uri));
      S.Player.next();
    } catch (e) {
      notify("Couldn't jump there", true);
    }
  }

  async function contextBefore(c, cur, prev) {
    const d = S.Player.data || {};
    const ctx = d.context?.uri || d.context_uri || "";
    if (!ctx || !c?.uri) return [];
    const tracks = await contextTracks(ctx);
    if (!tracks.length) return [];
    // Songs you queued that already played since the last playlist song.
    let k = prev.length - 1;
    const queuedPlayed = [];
    while (k >= 0 && providerOf(prev[k]) === "queue") queuedPlayed.unshift(prev[k--]);
    const curQueued = providerOf(cur) === "queue" || c.queued ||
      (providerOf(d.item) === "queue" && sameUri(d.item?.uri, c.uri));
    let at;
    if (curQueued) {
      // A queued song is playing: the playlist is still where it left off (the last song that
      // played from it), even if this same song also appears somewhere else in the playlist.
      const last = prev[k]?.contextTrack || prev[k];
      if (!last?.uri) return [];
      const j = indexIn(tracks, last.uri, last.uid);
      if (j < 0) return [];
      at = j + 1;
    } else {
      at = indexIn(tracks, c.uri, c.uid);
      if (at < 0) return [];
    }
    const kind = typeOf(ctx) || "Liked Songs";
    const start = Math.max(0, at - CONTEXT_BEFORE);
    const albumImg = kind === "album" ? nowPlaying().img : null;
    const out = tracks.slice(start, at).map((t, i) => withKeys({
      uri: t.uri, uid: t.uid, ctx, index: start + i, ctxLabel: kind,
      name: t.name, sub: t.artist, img: t.img || albumImg, album: t.album || (kind === "album" ? ctx : ""),
      albumName: t.albumName || "", year: "",
    }));
    for (const t of queuedPlayed) {
      const x = queueTrackFrom(t, 0);
      if (x) out.push(x);
    }
    if (!out.length) return [];
    out.forEach((x, i) => (x.offset = i - out.length));
    return out;
  }

  const cache = {};
  async function loadSource(source, force) {
    if (source === "queue") return loadQueue();
    const c = cache[source];
    if (!force && c && Date.now() - c.t < 10 * 60 * 1000) return c.items;
    const items = source === "playlists" ? await loadPlaylists() : await loadAlbums();
    cache[source] = { items, t: Date.now() };
    return items;
  }

  const SORT_ORDER = ["recent", "name", "artist"];
  const sortLabel = () =>
    ({ recent: "Recent", name: "Title", artist: settings.source === "playlists" ? "Owner" : "Artist" }[settings.sort]);

  // Queue "Order: Artist": each side of now playing groups the same artist's songs together. The
  // artist nearest to now playing comes first, and songs keep their playback order within a group.
  const artistKey = (x) => keyOf(String(x.sub || "").split(",")[0]) || "\uffff";
  function groupSide(items) {
    const groups = new Map();
    for (const x of items) {
      const k = artistKey(x);
      if (!groups.has(k)) groups.set(k, []);
      groups.get(k).push(x);
    }
    return [...groups.values()].flat();
  }
  function groupByArtist(items) {
    const at = items.findIndex((x) => x.offset === 0);
    if (at < 0) return groupSide(items);
    const left = groupSide(items.slice(0, at).reverse()).reverse();
    return [...left, items[at], ...groupSide(items.slice(at + 1))];
  }
  function sorted(list) {
    if (settings.source === "queue") return settings.queueOrder === "artist" ? groupByArtist(list) : list.slice();
    const a = list.slice();
    if (settings.sort === "name") a.sort((x, y) => x.kName.localeCompare(y.kName));
    else if (settings.sort === "artist")
      a.sort((x, y) => x.kSub.localeCompare(y.kSub) || (x.year || "").localeCompare(y.year || "") || x.kName.localeCompare(y.kName));
    else a.sort((x, y) => x.order - y.order);
    return a;
  }

  /* ================================================================
   * Tracklists (for the flipped cover)
   * ================================================================ */
  const trackCache = new Map();

  function trackFrom(t, i) {
    const tr = t?.track || t?.itemV2?.data || t;
    const uri = tr?.uri;
    if (typeof uri !== "string" || !/^spotify:(track|episode|local):/.test(uri)) return null;
    return {
      uri,
      uid: t?.uid || tr?.uid || "",
      name: tr.name || "Unknown",
      artist: artistNames(tr.artists) || "",
      ms: tr.duration?.totalMilliseconds ?? tr.duration?.milliseconds ?? tr.duration_ms ?? (typeof tr.duration === "number" ? tr.duration : 0),
      num: tr.trackNumber ?? tr.track_number ?? i + 1,
      disc: tr.discNumber ?? tr.disc_number ?? 1,
      album: tr.album?.uri || tr.albumOfTrack?.uri || "",
      albumName: tr.album?.name || tr.albumOfTrack?.name || "",
      img: pickImage(tr.album?.images || tr.albumOfTrack?.coverArt?.sources),
    };
  }

  async function albumTracks(uri) {
    let lastErr;
    const gql = S.GraphQL;
    if (gql?.Request && gql.Definitions?.getAlbum) {
      try {
        const out = [];
        let meta = {};
        for (let offset = 0, i = 0; i < 40; i++) {
          const res = await gql.Request(gql.Definitions.getAlbum, {
            uri, locale: S.Locale?.getLocale?.() || "", offset, limit: 50,
          });
          const u = res?.data?.albumUnion;
          if (!u) throw new Error(res?.errors?.[0]?.message || "No album data");
          if (!offset)
            meta = {
              year: String(u.date?.isoString || u.date?.year || "").slice(0, 4),
              name: u.name || "",
              sub: artistNames(u.artists),
              img: pickImage(u.coverArt?.sources),
            };
          const tr = u.tracksV2 || u.tracks;
          const items = tr?.items || [];
          out.push(...items);
          offset += items.length;
          if (!items.length || offset >= (tr?.totalCount ?? 0)) break;
        }
        const tracks = out.map(trackFrom).filter(Boolean);
        if (tracks.length) return { tracks, ...meta };
      } catch (e) { lastErr = e; }
    }
    try {
      const a = await S.CosmosAsync.get(`https://api.spotify.com/v1/albums/${idOf(uri)}`);
      let raw = a?.tracks?.items || [];
      if (a?.tracks?.next) raw = raw.concat(await webPaged(a.tracks.next));
      const tracks = raw.map(trackFrom).filter(Boolean);
      if (tracks.length)
        return { tracks, name: a.name, sub: artistNames(a.artists), img: pickImage(a.images), year: String(a.release_date || "").slice(0, 4) };
    } catch (e) { lastErr = e; }
    throw lastErr || new Error("Couldn't load tracks");
  }

  async function playlistTracks(uri) {
    let lastErr;
    const api = S.Platform?.PlaylistAPI;
    if (api?.getContents) {
      try {
        const out = [];
        for (let offset = 0, i = 0; i < 40; i++) {
          const res = await api.getContents(uri, { offset, limit: 250 });
          const items = res?.items || [];
          out.push(...items);
          offset += items.length;
          const total = res?.totalLength ?? res?.total ?? 0;
          if (!items.length || (total && offset >= total) || (!total && items.length < 250) || out.length >= 2000) break;
        }
        const tracks = out.map(trackFrom).filter(Boolean);
        if (tracks.length || out.length === 0) return { tracks };
      } catch (e) { lastErr = e; }
    }
    try {
      const raw = await webPaged(`https://api.spotify.com/v1/playlists/${idOf(uri)}/tracks?limit=100`, 2000);
      return { tracks: raw.map(trackFrom).filter(Boolean) };
    } catch (e) { lastErr = e; }
    throw lastErr || new Error("Couldn't load tracks");
  }

  async function getTracks(uri) {
    if (trackCache.has(uri)) return trackCache.get(uri);
    const p = (typeOf(uri) === "playlist" ? playlistTracks(uri) : albumTracks(uri)).catch((e) => {
      trackCache.delete(uri);
      throw e;
    });
    trackCache.set(uri, p);
    return p;
  }

  /* ================================================================
   * Player helpers
   * ================================================================ */
  function nowPlaying() {
    const d = S.Player.data || {};
    const it = d.item || d.track || {};
    const md = it.metadata || {};
    return {
      uri: it.uri || "",
      album: it.album?.uri || md.album_uri || "",
      context: d.context?.uri || d.context_uri || "",
      name: it.name || md.title || "",
      artist: artistNames(it.artists) || md.artist_name || "",
      img: pickImage(it.album?.images || it.images) || normImg(md.image_xlarge_url || md.image_large_url || md.image_url),
    };
  }
  const isPlaying = () => {
    try { return !!S.Player.isPlaying(); } catch { return !(S.Player.data?.isPaused ?? true); }
  };
  function playingUri() {
    const np = nowPlaying();
    return settings.source === "albums" ? np.album : np.context;
  }
  function isItemPlaying(it) {
    if (!it) return false;
    if (it.offset !== undefined) return it.offset === 0; // a queue song
    const np = nowPlaying();
    return sameUri(it.uri, typeOf(it.uri) === "album" ? np.album : np.context);
  }

  async function playContext(uri, { shuffle = null, skipTo = null } = {}) {
    customOrder = null; // starting something else ends the grouped order
    try {
      if (shuffle !== null) {
        try { S.Player.setShuffle(shuffle); } catch { /* ignore */ }
      }
      const opts = {};
      if (skipTo) opts.skipTo = skipTo;
      if (shuffle !== null) opts.playerOptionsOverride = { shufflingContext: shuffle };
      await S.Player.playUri(uri, {}, opts);
      if (shuffle !== null) {
        try { S.Player.setShuffle(shuffle); } catch { /* ignore */ }
      }
    } catch (e) {
      console.error("[Liquid Coverflow] play failed", e);
      if (skipTo?.uri) {
        try { await S.Player.playUri(skipTo.uri); return; } catch { /* fall through */ }
      }
      notify("Couldn't start playback");
    }
  }

  async function skipToQueueItem(it) {
    followUntil = Date.now() + 8000;
    if (it.offset === 0) { S.Player.togglePlay(); return; }
    if (customOrder && it.offset > 0 && !it.queued) {
      const idx = it.customAt ?? customOrder.at.get(it.uri);
      if (idx !== undefined) return playCustomFrom(idx);
    }
    if (it.ctx && (it.offset < 0 || it.later)) {
      const skipTo = { uri: it.uri, index: it.index };
      if (it.uid) skipTo.uid = it.uid;
      return playContext(it.ctx, { skipTo });
    }
    const api = S.Platform?.PlayerAPI;
    if (api?.skipTo && it.uid) {
      try { await api.skipTo({ uri: it.uri, uid: it.uid }); return; } catch { /* step instead */ }
    }
    if (it.offset > 0) {
      for (let i = 0; i < it.offset; i++) { await S.Player.next(); await sleep(140); }
    } else {
      try { S.Player.seek(0); } catch { /* ignore */ }
      await sleep(80);
      for (let i = 0; i < -it.offset; i++) { await S.Player.back(); await sleep(140); }
    }
  }

  /* ================================================================
   * State
   * ================================================================ */
  let behind; // every cover except the front one lives here, so minimal mode can blur them as one layer
  let root, stage, statusBox, hintEl, jumpEl;
  let bgA, bgB, bgFront, bgUrl = "";
  let ui = {};
  let raw = [], list = [];
  let pos = 0, vel = 0, target = 0, raf = 0, lastT = 0;
  let centerIdx = -1;
  const cards = new Map();
  const G = { size: 360, center: 260, side: 90, depth: 300, angle: 64, drag: 100, R: 9, backW: 576, backH: 432 };
  let drag = null;
  let isOpen = false;
  let progressTimer = 0, bgTimer = 0, resizeTimer = 0, hintTimer = 0, jumpTimer = 0, snapTimer = 0, queueTimer = 0;
  let ta = "", taTimer = 0;
  let loadToken = 0;
  let currentPlaying = "";
  let followUntil = 0;
  // flip state
  let flip = 0, flipVel = 0, flipTarget = 0, flipIdx = -1, flipTracks = null, selRow = -1;

  /* ================================================================
   * Build DOM
   * ================================================================ */
  // Coverflow lives in its own shadow root: the browser then only checks Coverflow's own CSS when
  // covers move, instead of matching them against all of Spotify's (and the theme's) thousands of rules
  // on every frame, which was most of the time spent while scrolling.
  let host, shadow;
  function build() {
    host = el("div");
    host.id = "lcf-host";
    shadow = host.attachShadow({ mode: "open" });
    injectStyle();
    root = el("div");
    root.id = "lcf-root";
    root.innerHTML = `
      <div class="lcf-bg"><canvas class="lcf-bg-layer"></canvas><canvas class="lcf-bg-layer"></canvas><div class="lcf-bg-tint"></div></div>
      <div class="lcf-drag"></div>
      <div class="lcf-stage"><div class="lcf-behind"></div></div>
      <div class="lcf-status"></div>
      <nav class="lcf-top">
        <div class="lcf-top-left"><button class="lcf-count" data-act="nowplaying" title="Go to what's playing"></button></div>
        <div class="lcf-tabs">
          <button data-src="albums">Albums</button><button data-src="playlists">Playlists</button><button data-src="queue">Queue</button>
          <i class="lcf-tab-line"></i>
        </div>
        <div class="lcf-top-extra">
          <span class="lcf-sep lcf-sort-only"></span>
          <button class="lcf-text-btn lcf-sort-only" data-act="sort" title="Change sort">Sort <b></b></button>
          <span class="lcf-sep lcf-q-only"></span>
          <button class="lcf-text-btn lcf-q-only" data-act="qorder" title="Group songs by the same artist">Order <b></b></button>
          <button class="lcf-text-btn lcf-q-only lcf-grouped-only" data-act="playorder" title="Make Spotify play the upcoming songs in this grouped order">${svg(ICON.play, 10)}<span>Play this order</span></button>
          <span class="lcf-sep"></span>
          <button class="lcf-ib" data-act="ambient" title="Minimal mode when idle">${svg(ICON.moon, 15)}</button>
          <button class="lcf-ib" data-act="fullscreen" title="Full screen (F11)">${svg(ICON.expand, 15)}</button>
          <button class="lcf-ib" data-act="refresh" title="Reload">${svg(ICON.refresh, 15)}</button>
          <button class="lcf-ib" data-act="close" title="Close (Esc)">${svg(ICON.close, 15)}</button>
        </div>
      </nav>
      <div class="lcf-hint">Scroll or drag to browse · click a cover to flip it · double-click a song to queue it · right-click a song for its album · Esc to close</div>
      <div class="lcf-jump"></div>
      <section class="lcf-info">
        <div class="lcf-title">&nbsp;</div>
        <div class="lcf-sub">&nbsp;</div>
        <div class="lcf-actions">
          <button class="lcf-text-btn" data-act="play">${svg(ICON.play, 11)}<span>Play</span></button>
          <button class="lcf-text-btn lcf-coll-only" data-act="shuffle">${svg(ICON.shuffle, 13)}<span>Shuffle</span></button>
          <button class="lcf-text-btn" data-act="open">${svg(ICON.open, 12)}<span class="lcf-open-label">Open</span></button>
        </div>
      </section>
      <footer class="lcf-player">
        <div class="lcf-mp-bar"><div class="lcf-mp-fill"></div></div>
        <div class="lcf-mp-left">
          <img class="lcf-mp-art" alt="" draggable="false">
          <div class="lcf-mp-text"><div class="lcf-mp-title"></div><div class="lcf-mp-artist"></div></div>
          <button class="lcf-ib lcf-mp-like" data-act="like" title="Save to Liked Songs"></button>
        </div>
        <div class="lcf-mp-ctrl">
          <button class="lcf-ib" data-act="prev" title="Previous">${svg(ICON.prev, 16)}</button>
          <button class="lcf-ib lcf-mp-play" data-act="toggle" title="Play / pause (Space)">${svg(ICON.play, 16)}</button>
          <button class="lcf-ib" data-act="next" title="Next">${svg(ICON.next, 16)}</button>
        </div>
        <div class="lcf-mp-right"><span class="lcf-mp-time">0:00</span><span class="lcf-mp-slash">/</span><span class="lcf-mp-dur">0:00</span></div>
      </footer>`;
    shadow.appendChild(root);
    document.body.appendChild(host);

    const q = (s) => root.querySelector(s);
    stage = q(".lcf-stage");
    behind = q(".lcf-behind");
    statusBox = q(".lcf-status");
    hintEl = q(".lcf-hint");
    jumpEl = q(".lcf-jump");
    [bgA, bgB] = root.querySelectorAll(".lcf-bg-layer");
    bgFront = bgA;
    ui = {
      info: q(".lcf-info"), title: q(".lcf-title"), sub: q(".lcf-sub"), count: q(".lcf-count"),
      play: q('[data-act="play"]'), openLabel: q(".lcf-open-label"), sort: q('[data-act="sort"] b'), qorder: q('[data-act="qorder"] b'),
      tabs: q(".lcf-tabs"), tabLine: q(".lcf-tab-line"),
      mpArt: q(".lcf-mp-art"), mpTitle: q(".lcf-mp-title"), mpArtist: q(".lcf-mp-artist"),
      mpToggle: q('[data-act="toggle"]'), mpBar: q(".lcf-mp-bar"), mpFill: q(".lcf-mp-fill"),
      mpTime: q(".lcf-mp-time"), mpDur: q(".lcf-mp-dur"), mpLike: q(".lcf-mp-like"),
    };

    root.addEventListener("click", onClick);
    root.addEventListener("contextmenu", onContextMenu);
    stage.addEventListener("pointerdown", onDown);
    stage.addEventListener("pointermove", onMove);
    stage.addEventListener("pointerup", onUp);
    stage.addEventListener("pointercancel", onUp);
    root.addEventListener("wheel", onWheel, { passive: false });
    ui.mpBar.addEventListener("click", (e) => {
      const r = ui.mpBar.getBoundingClientRect();
      const dur = S.Player.getDuration?.() || 0;
      if (dur) S.Player.seek(Math.max(1, Math.round(((e.clientX - r.left) / r.width) * dur)));
    });

    syncChrome();
  }

  function syncChrome() {
    root.classList.toggle("lcf-reflect", !!settings.reflections);
    root.classList.toggle("lcf-q", settings.source === "queue");
    const ab = root.querySelector('[data-act="ambient"]');
    if (ab) {
      ab.classList.toggle("lcf-on", !!settings.ambient);
      ab.title = settings.ambient ? `Minimal mode after ${settings.ambient} s idle (click to change)` : "Minimal mode off (click to turn on)";
    }
    ui.sort.textContent = sortLabel();
    ui.qorder.textContent = settings.queueOrder === "artist" ? "Artist" : "Playback";
    root.classList.toggle("lcf-grouped", settings.queueOrder === "artist");
    ui.openLabel.textContent = settings.source === "queue" ? "Album" : "Open";
    ui.tabs.querySelectorAll("button").forEach((b) => b.classList.toggle("on", b.dataset.src === settings.source));
    requestAnimationFrame(moveTabLine);
  }
  function moveTabLine() {
    const b = ui.tabs.querySelector("button.on");
    if (!b) return;
    ui.tabLine.style.left = b.offsetLeft + "px";
    ui.tabLine.style.width = b.offsetWidth + "px";
  }

  /* ================================================================
   * Geometry & rendering
   * ================================================================ */
  function geometry() {
    const W = window.innerWidth, H = window.innerHeight;
    let size = Math.round(clamp(Math.min(H * 0.42, W * 0.27), 150, 460));
    G.size = size;
    G.center = size * 0.7;
    G.side = size * 0.24;
    G.depth = size * 0.9;
    G.angle = 64;
    G.drag = Math.max(48, size * 0.28);
    G.R = clamp(Math.ceil((W / 2 - G.center) / G.side) + 3, 4, 16);
    G.halfW = W / 2;
    const cy = Math.round(clamp(H * 0.42, 70 + size * 0.62, H));
    // flipped tracklist panel: as large as the space between the nav and the player allows
    G.backW = Math.round(Math.min(W * 0.9, Math.max(size * 1.6, 460)));
    G.backH = Math.round(clamp(2 * Math.min(cy - 62, H - 92 - cy), size * 1.1, size * 1.6));
    root.style.setProperty("--lcf-size", size + "px");
    root.style.setProperty("--lcf-cy", cy + "px");
    root.style.setProperty("--lcf-back-w", G.backW + "px");
    root.style.setProperty("--lcf-back-h", G.backH + "px");
    layout();
  }

  function frame(now) {
    let dt = Math.min(0.064, (now - lastT) / 1000);
    lastT = now;
    const k = drag && drag.moved ? 900 : 150 + Math.min(Math.abs(target - pos), 8) * 20;
    const c = 2 * Math.sqrt(k); // critically damped: smooth, no wobble
    const kf = 90, cf = 2 * Math.sqrt(kf);
    const ka = 26, ca = 2 * Math.sqrt(ka); // minimal-mode zoom: slow and soft
    while (dt > 0) {
      const s = Math.min(dt, 1 / 240);
      vel += (k * (target - pos) - c * vel) * s;
      pos += vel * s;
      flipVel += (kf * (flipTarget - flip) - cf * flipVel) * s;
      flip += flipVel * s;
      ambVel += (ka * (ambTarget - amb) - ca * ambVel) * s;
      amb += ambVel * s;
      dt -= s;
    }
    if (Math.abs(ambTarget - amb) < 1e-3 && Math.abs(ambVel) < 1e-3) { amb = ambTarget; ambVel = 0; }
    let sliding = false;
    const ease = 1 - Math.exp(-((now - lastSlideT) / 1000 || 0.016) * 7);
    lastSlideT = now;
    for (const card of cards.values()) {
      if (!card._from) continue;
      card._from *= 1 - ease;
      if (Math.abs(card._from) < 0.002) card._from = 0;
      else sliding = true;
    }
    if (!drag && Math.abs(target - pos) < 4e-4 && Math.abs(vel) < 4e-3) { pos = target; vel = 0; }
    if (Math.abs(flipTarget - flip) < 1e-3 && Math.abs(flipVel) < 1e-2) { flip = flipTarget; flipVel = 0; }
    layout();
    if (flip === 0 && flipTarget === 0 && flipIdx >= 0) clearFlip();
    const busy = pos !== target || vel !== 0 || flip !== flipTarget || flipVel !== 0 || amb !== ambTarget || ambVel !== 0 || sliding || drag;
    raf = busy ? requestAnimationFrame(frame) : 0;
  }
  let lastSlideT = 0;
  function kick() {
    if (!raf) {
      lastT = lastSlideT = performance.now();
      raf = requestAnimationFrame(frame);
    }
  }
  function go(i) {
    if (!list.length) return;
    const t = clamp(Math.round(i), 0, list.length - 1);
    if (flipIdx >= 0 && t !== flipIdx) unflip();
    target = t;
    kick();
  }

  function layout() {
    const n = list.length;
    if (!n || !root) return;
    const c = clamp(Math.round(pos), 0, n - 1);
    const lo = Math.max(0, c - G.R), hi = Math.min(n - 1, c + G.R);
    const spread = flip * Math.max(0, G.backW / 2 - G.size * 0.42);

    for (const [i, card] of cards) {
      if ((i < lo || i > hi) && i !== flipIdx) { card.remove(); cards.delete(i); }
    }
    for (let i = lo; i <= hi; i++) {
      let card = cards.get(i);
      if (!card) {
        card = makeCard(i);
        cards.set(i, card);
        (amb > 0 && i !== c ? behind : stage).appendChild(card);
      }
      const d = i + (card._from || 0) - pos, ad = Math.abs(d), t = clamp(d, -1, 1);
      let x = ad <= 1 ? d * G.center : Math.sign(d) * (G.center + (ad - 1) * G.side);
      if (i !== flipIdx) x += t * spread;
      x += t * G.size * 0.16 * amb; // minimal mode: neighbours make room for the bigger cover
      const z = -Math.min(ad, 1) * G.depth - Math.max(0, ad - 1) * G.size * 0.04;
      const rot = -t * G.angle;
      const near = 1 - Math.min(ad, 1);
      const scale = (1 + near * 0.04 * (1 - flip)) * (1 + near * 0.2 * amb);
      card.style.transform = `translate3d(${x.toFixed(2)}px,0,${z.toFixed(2)}px) rotateY(${rot.toFixed(3)}deg) scale(${scale.toFixed(4)})`;
      // Edge fade: each cover fades itself near the screen edge (cheap), instead of masking the whole stage.
      const P = G.size * 3.1, xp = (x * P) / (P - z); // where it lands on screen after perspective
      const edge = (Math.abs(xp) + G.size * 0.2) / G.halfW;
      const op = edge < 0.82 ? 1 : Math.round(clamp((1.02 - edge) / 0.2, 0, 1) * 25) / 25;
      if (card._op !== op) { card._op = op; card.style.opacity = op === 1 ? "" : String(op); }
      const zi = 10000 - Math.round(ad * 4); // coarse is enough: nearer covers just need to sit on top
      if (card._z !== zi) { card._z = zi; card.style.zIndex = String(zi); } // stacking: only when it changes
      // Only in minimal mode do the background covers move into their own (blurred) layer; moving
      // elements between containers forces a redraw, so it mustn't happen on every scroll step.
      const home = amb > 0 && i !== c ? behind : stage;
      if (card.parentNode !== home) home.appendChild(card);
      card.classList.toggle("lcf-center", i === c);
      // Shading repaints the cover (and its reflection), so only update it in small visible steps.
      const sh = Math.round(Math.min(0.66, ad <= 1 ? ad * 0.4 : 0.4 + (ad - 1) * 0.05) * 40) / 40;
      if (card._sh !== sh) { card._sh = sh; card.style.setProperty("--shade", String(sh)); }
      if (i === flipIdx) {
        card.firstChild.style.transform = `rotateY(${(flip * 180).toFixed(2)}deg)`;
      }
    }

    setStyle(ui.info, "opacity", flip ? String(clamp(1 - flip * 1.6, 0, 1)) : "");
    const lift = amb * window.innerHeight * 0.05;
    setStyle(stage, "transform", amb ? `translateY(${lift.toFixed(1)}px)` : "");
    setStyle(ui.info, "transform", amb ? `translate(-50%, ${(lift + G.size * 0.12 * amb).toFixed(1)}px)` : "");
    setStyle(ui.info, "pointerEvents", flip > 0.3 ? "none" : "");


    if (c !== centerIdx) {
      centerIdx = c;
      onCenter();
    }
  }

  // Write a style only when it changes (repeated identical writes still cost style work every frame).
  function setStyle(node, prop, val) {
    const key = "_s_" + prop;
    if (node[key] === val) return;
    node[key] = val;
    node.style[prop] = val;
  }

  function makeCard(i) {
    const it = list[i];
    const card = el("div", "lcf-card");
    card.dataset.i = String(i);
    const flipper = el("div", "lcf-flip");
    const front = el("div", "lcf-front");
    // The reflection is a mirrored copy drawn with the cover itself. (CSS box-reflect looked the same
    // but made the GPU render every cover's reflection in a separate pass each frame.)
    const refl = el("div", "lcf-refl");
    const art = (box) => {
      if (!it.img) { box.appendChild(placeholder(it)); return; }
      const img = new Image();
      img.decoding = "async";
      img.draggable = false;
      img.alt = "";
      img.onload = () => img.classList.add("lcf-loaded");
      img.onerror = () => { img.remove(); box.prepend(placeholder(it)); };
      img.src = it.img;
      box.appendChild(img);
    };
    art(front);
    art(refl);
    front.appendChild(el("div", "lcf-shade"));
    refl.appendChild(el("div", "lcf-shade"));
    flipper.appendChild(refl);
    flipper.appendChild(front);
    // The animated badge sits beside the cover, not inside it, so it isn't mirrored and doesn't
    // force the cover and its reflection to redraw on every animation frame.
    flipper.appendChild(el("div", "lcf-badge", "<i></i><i></i><i></i>"));
    card.appendChild(flipper);
    if (isItemPlaying(it)) card.classList.add("lcf-playing");
    if (it._new) {
      delete it._new;
      card.classList.add("lcf-enter");
      card.firstChild.addEventListener("animationend", () => card.classList.remove("lcf-enter"), { once: true });
    }
    return card;
  }

  function placeholder(it) {
    const hue = hash(it.name) % 360;
    const d = el("div", "lcf-ph");
    d.style.background = `linear-gradient(135deg, hsl(${hue} 45% 42%), hsl(${(hue + 40) % 360} 50% 18%))`;
    d.textContent = (it.name || "?").trim().charAt(0).toUpperCase();
    return d;
  }

  // Move existing cover elements to their new positions in a refreshed list (matched by song),
  // so a song change slides the row along instead of rebuilding every cover.
  function reuseCards(next, anchorShift = 0) {
    const pool = new Map();
    for (const [i, card] of cards) {
      const k = list[i]?.uri;
      if (!k) { card.remove(); continue; }
      card._was = i;
      if (!pool.has(k)) pool.set(k, []);
      pool.get(k).push(card);
    }
    cards.clear();
    // Songs that weren't in the list before drop in (see makeCard).
    const known = new Set(list.map((x) => x.uri));
    next.forEach((it) => { if (!known.has(it.uri)) it._new = true; });
    next.forEach((it, i) => {
      const card = pool.get(it.uri)?.shift();
      if (!card) return;
      // Slide from its old slot (relative to the row as a whole) instead of jumping.
      card._from = (card._from || 0) + (card._was - i) + anchorShift;
      if (Math.abs(card._from) > 6) card._from = 0;
      card.dataset.i = String(i);
      card.classList.toggle("lcf-playing", isItemPlaying(it));
      cards.set(i, card);
    });
    for (const rest of pool.values()) rest.forEach((c) => c.remove());
  }

  function resetCards() {
    flip = flipVel = flipTarget = 0;
    flipIdx = -1;
    flipTracks = null;
    backItem = null;
    backStack = [];
    selRow = -1;
    root?.classList.remove("lcf-flipped");
    for (const c of cards.values()) c.remove();
    cards.clear();
    centerIdx = -1;
  }

  function onCenter() {
    const it = list[centerIdx];
    if (!it) return;
    ui.title.textContent = it.name;
    ui.sub.textContent = [it.sub, it.year].filter(Boolean).join("  ·  ") || " ";
    if (settings.source === "queue") {
      ui.count.textContent =
        it.offset === 0 ? "Now playing" : it.offset > 0 ? `Up next · ${it.offset}`
          : it.ctxLabel ? `Earlier in ${it.ctxLabel === "Liked Songs" ? "Liked Songs" : "this " + it.ctxLabel}` : `Played · ${-it.offset} ago`;
    } else {
      ui.count.textContent = `${centerIdx + 1} / ${list.length}`;
    }
    updatePlayButton();
    clearTimeout(bgTimer);
    bgTimer = setTimeout(() => setBg(it.img), 140);
  }

  // The backdrop is blurred once into a small canvas and stretched, instead of
  // a live CSS blur that would be recomputed on every animation frame.
  function setBg(url) {
    if (!url || url === bgUrl) return;
    bgUrl = url;
    const img = new Image();
    img.onload = () => {
      if (bgUrl !== url) return;
      const next = bgFront === bgA ? bgB : bgA;
      const W = 180, H = Math.max(60, Math.round((W * window.innerHeight) / Math.max(1, window.innerWidth)));
      next.width = W;
      next.height = H;
      const ctx = next.getContext("2d");
      const s = Math.max(W / img.width, H / img.height);
      const w = img.width * s, h = img.height * s;
      ctx.filter = "blur(9px) saturate(170%) brightness(62%)";
      ctx.drawImage(img, (W - w) / 2, (H - h) / 2, w, h);
      ctx.filter = "none";
      next.classList.add("on");
      bgFront.classList.remove("on");
      bgFront = next;
    };
    img.src = url;
  }

  /* ================================================================
   * Flip: the back of the cover shows the tracklist
   * ================================================================ */
  // The flipped side shows a collection: normally the card's own album/playlist, but a queue
  // song flips to its album, and a song inside a playlist can open its album (with a way back).
  let backItem = null;
  let backStack = [];

  function collectionFor(it) {
    if (!it) return null;
    if (it.offset !== undefined) {
      if (!it.album) return null;
      return { uri: it.album, name: it.albumName || "", sub: it.sub, year: "", img: it.img, highlight: it.uri, queueMode: true };
    }
    return { uri: it.uri, name: it.name, sub: it.sub, year: it.year, img: it.img };
  }

  function flipOpen(i, coll) {
    coll = coll || collectionFor(list[i]);
    if (!coll || !list[i]) return;
    if (flipIdx >= 0 && flipIdx !== i) clearFlip();
    const card = cards.get(i);
    if (!card) return;
    flipIdx = i;
    flipTarget = 1;
    backStack = [];
    root.classList.add("lcf-flipped");
    card.classList.add("lcf-is-flipped");
    showOnBack(coll);
    kick();
  }

  function backSub(c) {
    return [c.sub, c.year].filter(Boolean).join("  ·  ");
  }

  function showOnBack(coll, push) {
    const card = cards.get(flipIdx);
    if (!card) return;
    const listNow = card.querySelector(".lcf-back-list");
    if (push && backItem) backStack.push({ item: backItem, scroll: listNow ? listNow.scrollTop : 0 });
    backItem = coll;
    selRow = -1;
    flipTracks = null;
    let back = card.querySelector(".lcf-back");
    if (!back) {
      back = el("div", "lcf-back");
      card.firstChild.appendChild(back);
    }
    const token = (back._token = (back._token || 0) + 1);
    const isPl = typeOf(coll.uri) === "playlist";
    const prev = backStack[backStack.length - 1];
    back.classList.toggle("lcf-back-q", !!coll.queueMode);
    back.innerHTML = `
      <div class="lcf-back-head">
        ${prev ? `<button class="lcf-ib" data-act="backup" title="Back to ${esc(prev.item.name)}">${svg(ICON.chevron, 17)}</button>` : ""}
        <div class="lcf-back-art">${coll.img ? `<img src="${esc(coll.img)}" alt="" draggable="false">` : ""}</div>
        <div class="lcf-back-meta">
          <div class="lcf-back-kind">${isPl ? "Playlist" : "Album"}</div>
          <div class="lcf-back-title">${esc(coll.name || "Album")}</div>
          <div class="lcf-back-sub">${esc(backSub(coll))}</div>
        </div>
        <button class="lcf-ib" data-act="open" title="Open page">${svg(ICON.open, 15)}</button>
        <button class="lcf-ib" data-act="unflip" title="Flip back (Esc)">${svg(ICON.flipBack, 16)}</button>
      </div>
      <div class="lcf-back-btns">${coll.queueMode ? `
        <button class="lcf-btn lcf-btn-solid" data-act="queuealbum">${svg(ICON.plus, 14)}<span>Queue album</span></button>
        <button class="lcf-btn" data-act="playall">${svg(ICON.play, 12)}<span>Play</span></button>` : `
        <button class="lcf-btn lcf-btn-solid" data-act="playall">${svg(ICON.play, 12)}<span>Play</span></button>
        <button class="lcf-btn" data-act="shuffle">${svg(ICON.shuffle, 14)}<span>Shuffle</span></button>`}
        <span class="lcf-back-stats"></span>
      </div>
      <div class="lcf-back-list"><div class="lcf-back-loading"><span class="lcf-spinner"></span></div></div>`;

    getTracks(coll.uri).then(
      (data) => {
        if (backItem !== coll || back._token !== token || !back.isConnected) return;
        flipTracks = data.tracks;
        let changed = false;
        for (const k of ["name", "sub", "year", "img"]) if (data[k] && !coll[k]) { coll[k] = data[k]; changed = true; }
        if (changed) {
          back.querySelector(".lcf-back-title").textContent = coll.name || "Album";
          back.querySelector(".lcf-back-sub").textContent = backSub(coll);
          const art = back.querySelector(".lcf-back-art");
          if (coll.img && !art.firstChild) art.innerHTML = `<img src="${esc(coll.img)}" alt="" draggable="false">`;
        }
        renderTracks(back, coll, data.tracks);
        const listEl = back.querySelector(".lcf-back-list");
        if (coll.highlight) {
          const at = data.tracks.findIndex((t) => sameUri(t.uri, coll.highlight));
          if (at >= 0) {
            selRow = at;
            markPlayingRow();
            listEl.querySelector(`.lcf-row[data-track="${at}"]`)?.scrollIntoView({ block: "center" });
          }
        } else if (coll._scroll) {
          listEl.scrollTop = coll._scroll;
          delete coll._scroll;
        }
      },
      (e) => {
        if (backItem !== coll || back._token !== token || !back.isConnected) return;
        console.error("[Liquid Coverflow] tracks", e);
        back.querySelector(".lcf-back-list").innerHTML =
          `<div class="lcf-back-empty">Couldn't load tracks.<br><small>${esc(e?.message || "")}</small></div>`;
      }
    );
  }

  function popBack() {
    const prev = backStack.pop();
    if (!prev) return false;
    prev.item._scroll = prev.scroll;
    showOnBack(prev.item);
    return true;
  }

  // Song → its album, shown on the flipped side
  function showSongAlbum(t) {
    if (!t?.album) return;
    showOnBack({ uri: t.album, name: t.albumName || "", sub: "", year: "", img: t.img || "", highlight: t.uri, queueMode: true }, true);
  }

  function renderTracks(back, it, tracks) {
    const isPl = typeOf(it.uri) === "playlist";
    const total = tracks.reduce((a, t) => a + (t.ms || 0), 0);
    back.querySelector(".lcf-back-stats").textContent =
      `${tracks.length} ${tracks.length === 1 ? "song" : "songs"}${total ? "  ·  " + fmtLong(total) : ""}`;
    const multiDisc = !isPl && tracks.some((t) => t.disc > 1);
    let html = "";
    let disc = 0;
    tracks.forEach((t, i) => {
      if (multiDisc && t.disc !== disc) {
        disc = t.disc;
        html += `<div class="lcf-disc">Disc ${disc}</div>`;
      }
      const showArtist = isPl || (t.artist && t.artist !== it.sub);
      const tip = it.queueMode ? "Click to add to queue · double-click to play" : isPl && t.album ? "Right-click to see the album" : "";
      html += `<div class="lcf-row" data-track="${i}"${tip ? ` title="${tip}"` : ""}>
        <span class="lcf-row-n"><em>${isPl ? i + 1 : t.num}</em><i class="lcf-row-eq"><b></b><b></b><b></b></i>${svg(it.queueMode ? ICON.plus : ICON.play, 12)}</span>
        <span class="lcf-row-t"><span class="lcf-row-name">${esc(t.name)}</span>${showArtist ? `<span class="lcf-row-artist">${esc(t.artist)}</span>` : ""}</span>
        <span class="lcf-row-d">${t.ms ? fmt(t.ms) : ""}</span>
      </div>`;
    });
    const listEl = back.querySelector(".lcf-back-list");
    listEl.innerHTML = html || `<div class="lcf-back-empty">No tracks.</div>`;
    markPlayingRow();
  }

  function markPlayingRow() {
    if (flipIdx < 0 || !flipTracks || !backItem) return;
    const back = cards.get(flipIdx)?.querySelector(".lcf-back");
    if (!back) return;
    const np = nowPlaying();
    const ctxMatch = sameUri(backItem.uri, typeOf(backItem.uri) === "album" ? np.album : np.context);
    const playing = isPlaying();
    back.querySelectorAll(".lcf-row").forEach((r) => {
      const t = flipTracks[+r.dataset.track];
      const cur = ctxMatch && t && sameUri(t.uri, np.uri);
      r.classList.toggle("lcf-row-cur", !!cur);
      r.classList.toggle("lcf-row-paused", !!cur && !playing);
      r.classList.toggle("lcf-row-sel", +r.dataset.track === selRow);
    });
  }

  function moveSel(delta) {
    if (!flipTracks?.length) return;
    selRow = clamp((selRow < 0 ? (delta > 0 ? -1 : flipTracks.length) : selRow) + delta, 0, flipTracks.length - 1);
    markPlayingRow();
    cards.get(flipIdx)?.querySelector(`.lcf-row[data-track="${selRow}"]`)?.scrollIntoView({ block: "nearest" });
  }

  function unflip() {
    if (flipIdx < 0 || flipTarget === 0) return;
    flipTarget = 0;
    selRow = -1;
    root.classList.remove("lcf-flipped");
    kick();
  }

  function clearFlip() {
    const card = cards.get(flipIdx);
    if (card) {
      card.classList.remove("lcf-is-flipped");
      card.querySelector(".lcf-back")?.remove();
      card.firstChild.style.transform = "";
    }
    flipIdx = -1;
    flipTracks = null;
    backItem = null;
    backStack = [];
    flip = flipVel = flipTarget = 0;
    if (queueRefreshPending) scheduleQueueRefresh(50);
  }

  function playTrack(i) {
    followUntil = Date.now() + 8000;
    const t = flipTracks?.[i];
    if (!backItem || !t) return;
    const skipTo = { uri: t.uri, index: i };
    if (t.uid) skipTo.uid = t.uid;
    playContext(backItem.uri, { skipTo });
  }

  /* ---------- queue ---------- */
  // Notifications: our own while Coverflow is open (Spotify's UI is hidden then), Spotify's otherwise.
  let toastTimer = 0;
  function notify(msg, isError) {
    if (!isOpen || !root) { S.showNotification?.(msg, isError); return; }
    let t = root.querySelector(".lcf-toast");
    if (!t) { t = el("div", "lcf-toast"); root.appendChild(t); }
    t.textContent = msg;
    t.classList.toggle("lcf-toast-err", !!isError);
    t.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove("show"), 2600);
  }

  let rowClickTimer = 0;
  async function queueUris(uris, label) {
    if (!uris.length) return;
    try {
      if (S.addToQueue) await S.addToQueue(uris.map((uri) => ({ uri })));
      else await S.Platform.PlayerAPI.addToQueue(uris.map((uri) => ({ uri })));
      notify(`Added to queue: ${label}`);
      scheduleQueueRefresh(400);
    } catch (e) {
      console.error("[Liquid Coverflow] add to queue", e);
      notify("Couldn't add to the queue", true);
    }
  }
  function queueTrack(i, rowEl) {
    const t = flipTracks?.[i];
    if (!t) return;
    queueUris([t.uri], t.name);
    rowEl?.classList.add("lcf-row-added");
    setTimeout(() => rowEl?.classList.remove("lcf-row-added"), 900);
  }

  /* ---------- "Show album in Coverflow" from anywhere in Spotify ---------- */
  async function resolveAlbum(uri) {
    if (typeOf(uri) === "album") return { uri };
    const gql = S.GraphQL;
    if (gql?.Request && gql.Definitions?.getTrack) {
      try {
        const r = await gql.Request(gql.Definitions.getTrack, { uri });
        const tu = r?.data?.trackUnion;
        const a = tu?.albumOfTrack;
        if (a?.uri)
          return {
            uri: a.uri, name: a.name || "", img: pickImage(a.coverArt?.sources),
            sub: artistNames(tu.firstArtist?.items || tu.artists?.items || a.artists?.items), highlight: uri,
          };
      } catch { /* fall back */ }
    }
    const t = await S.CosmosAsync.get(`https://api.spotify.com/v1/tracks/${idOf(uri)}`);
    const a = t?.album;
    if (!a?.uri) throw new Error("Couldn't find that song's album");
    return {
      uri: a.uri, name: a.name || "", img: pickImage(a.images), sub: artistNames(a.artists),
      year: String(a.release_date || "").slice(0, 4), highlight: uri,
    };
  }

  async function showAlbumFor(uri) {
    let coll;
    try { coll = { ...(await resolveAlbum(uri)), queueMode: true }; }
    catch (e) { notify("Couldn't find that album", true); return; }
    if (!isOpen) await open();
    if (settings.source !== "albums") {
      settings.source = "albums";
      saveSettings();
      syncChrome();
      await load(false, false);
    }
    let idx = list.findIndex((x) => sameUri(x.uri, coll.uri));
    if (idx < 0) {
      // Not saved in the library: slot it in next to where you are, just for now.
      idx = list.length ? clamp(Math.round(target) + 1, 0, list.length) : 0;
      list.splice(idx, 0, withKeys({ uri: coll.uri, name: coll.name || "Album", sub: coll.sub || "", img: coll.img, year: coll.year || "", order: 1e9 }));
      resetCards();
      setStatus("");
    }
    const it = list[idx];
    for (const k of ["name", "sub", "img", "year"]) if (!coll[k]) coll[k] = it[k];
    if (Math.abs(idx - pos) > G.R - 1) pos = clamp(idx - Math.sign(idx - pos) * 4, 0, list.length - 1);
    target = idx;
    vel = 0;
    layout();
    flipOpen(idx, coll);
    kick();
  }

  /* ---------- song radio ---------- */
  async function startRadio() {
    const np = nowPlaying();
    if (!/^spotify:track:/.test(np.uri)) {
      notify("Play a song first to start its radio");
      return;
    }
    notify(`Starting radio from “${np.name}”`);
    try {
      const r = await S.CosmosAsync.get(
        `https://spclient.wg.spotify.com/inspiredby-mix/v2/seed_to_playlist/${np.uri}?response-format=json`
      );
      const pl = r?.mediaItems?.[0]?.uri;
      if (pl) { await S.Player.playUri(pl); return; }
    } catch (e) {
      console.warn("[Liquid Coverflow] radio lookup failed, trying station URI", e);
    }
    try {
      await S.Player.playUri(`spotify:station:track:${idOf(np.uri)}`);
    } catch (e) {
      console.error("[Liquid Coverflow] radio", e);
      notify("Couldn't start a radio for this song", true);
    }
  }

  /* ================================================================
   * Status / hints
   * ================================================================ */
  function setStatus(kind, msg) {
    if (!kind) {
      statusBox.classList.remove("show");
      root.classList.remove("lcf-empty");
      return;
    }
    root.classList.add("lcf-empty");
    ui.count.textContent = "";
    statusBox.classList.add("show");
    const what = settings.source === "queue" ? "queue" : settings.source;
    if (kind === "loading") {
      statusBox.innerHTML = `<span class="lcf-spinner"></span><div>Loading ${esc(what)}</div>`;
    } else if (kind === "empty") {
      statusBox.innerHTML = `<div>${settings.source === "queue" ? "Nothing in the queue. Play something to fill it." : `No saved ${esc(what)} yet.`}</div>`;
    } else {
      statusBox.innerHTML = `<div>Couldn't load your ${esc(what)}.</div>
        <div class="lcf-err">${esc(msg || "")}</div>
        <button class="lcf-text-btn" data-act="refresh">${svg(ICON.refresh, 13)}<span>Try again</span></button>`;
    }
  }

  function showHint() {
    if ((settings.hints || 0) >= 3) return;
    settings.hints = (settings.hints || 0) + 1;
    saveSettings();
    hintEl.classList.add("show");
    clearTimeout(hintTimer);
    hintTimer = setTimeout(() => hintEl.classList.remove("show"), 5000);
  }

  /* ================================================================
   * Loading
   * ================================================================ */
  async function load(force, jumpToPlaying) {
    const token = ++loadToken;
    const source = settings.source;
    const keep = list[Math.round(target)]?.uri;
    if (force || source === "queue" || !cache[source]) {
      list = [];
      resetCards();
      if (source !== "queue") setStatus("loading");
    }
    try {
      raw = await loadSource(source, force);
      if (token !== loadToken) return;
      list = sorted(raw);
      resetCards();
      currentPlaying = playingUri();
      setStatus(list.length ? "" : "empty");
      if (!list.length) return;
      let idx = -1;
      if (source === "queue") idx = list.findIndex((x) => x.offset === 0);
      else if (jumpToPlaying) idx = list.findIndex((x) => sameUri(x.uri, currentPlaying));
      if (idx < 0 && keep) idx = list.findIndex((x) => x.uri === keep);
      if (idx < 0) idx = 0;
      target = idx;
      pos = clamp(idx - 6, 0, list.length - 1); // little fly-in
      vel = 0;
      layout();
      kick();
    } catch (e) {
      if (token !== loadToken) return;
      console.error("[Liquid Coverflow]", e);
      setStatus("error", e?.message || String(e));
    }
  }

  // Re-read the queue in place, keeping the view where it was (or following
  // the current track if that's what was centred).
  let queueRefreshPending = false;
  async function refreshQueue() {
    if (!isOpen || settings.source !== "queue") return;
    // Don't rebuild the covers under an open album (e.g. while you're adding songs); catch up when it closes.
    if (flipIdx >= 0) { queueRefreshPending = true; return; }
    queueRefreshPending = false;
    const token = ++loadToken;
    const before = list[Math.round(target)];
    const rel = before ? pos - Math.round(target) : 0;
    const following = !before || before.offset === 0 || Date.now() < followUntil;
    let fresh;
    try { fresh = await loadQueue(); } catch (e) { return; }
    if (token !== loadToken || settings.source !== "queue") return;
    raw = fresh;
    fresh = sorted(fresh);
    const curIdx = Math.max(0, fresh.findIndex((x) => x.offset === 0));
    const keyMatch = (x) => before && (before.uid ? x.uid === before.uid : x.uri === before.uri);
    let j = -1;
    if (before) {
      if (sameUri(fresh[curIdx]?.uri, before.uri)) j = curIdx;
      else {
        j = fresh.findIndex(keyMatch);
        if (j < 0) j = fresh.findIndex((x) => x.uri === before.uri && Math.sign(x.offset) === Math.sign(before.offset));
      }
    }
    reuseCards(fresh, j >= 0 ? j - Math.round(target) : 0); // keep the covers that are still there: no flash, no reload
    list = fresh.slice();
    centerIdx = -1;
    currentPlaying = playingUri();
    setStatus(list.length ? "" : "empty");
    if (!list.length) return;
    if (j >= 0) {
      pos = j + rel;
      target = following ? curIdx : j;
    } else {
      pos = target = curIdx;
    }
    vel = 0;
    layout();
    for (const x of list) delete x._new; // only covers on screen now get the drop-in
    kick();
  }
  function scheduleQueueRefresh(delay = 250) {
    if (settings.source !== "queue" || !isOpen) return;
    clearTimeout(queueTimer);
    queueTimer = setTimeout(refreshQueue, delay);
  }

  function resort() {
    const curIt = list[Math.round(target)], cur = curIt?.uri;
    list = sorted(raw);
    resetCards();
    let idx = list.indexOf(curIt);
    if (idx < 0) idx = Math.max(0, list.findIndex((x) => x.uri === cur));
    pos = target = idx;
    vel = 0;
    layout();
  }

  /* ================================================================
   * Actions
   * ================================================================ */
  function playItem(it, opts = {}) {
    if (!it) return;
    if (it.offset !== undefined) return skipToQueueItem(it);
    if (opts.shuffle == null && isItemPlaying(it)) { S.Player.togglePlay(); return; }
    return playContext(it.uri, { shuffle: opts.shuffle ?? false });
  }

  function openItem(it) {
    if (!it) return;
    let uri = it.uri;
    if (it.offset !== undefined) uri = it.album || "";
    if (!uri) return;
    const type = typeOf(uri) || "album";
    S.Platform.History.push(`/${type}/${idOf(uri)}`);
    close();
  }

  function onClick(e) {
    const row = e.target.closest(".lcf-row");
    if (row) {
      const i = +row.dataset.track;
      selRow = i;
      markPlayingRow();
      if (backItem?.queueMode) {
        clearTimeout(rowClickTimer);
        if (e.detail >= 2) { playTrack(i); return; } // double-click: play it now
        rowClickTimer = setTimeout(() => queueTrack(i, row), 240);
        return;
      }
      playTrack(i);
      return;
    }
    const src = e.target.closest("[data-src]");
    if (src && src.dataset.src !== settings.source) {
      settings.source = src.dataset.src;
      saveSettings();
      syncChrome();
      load(false, true);
      return;
    }
    const act = e.target.closest("[data-act]")?.dataset.act;
    if (!act) return;
    const it = flipIdx >= 0 && backItem ? backItem : list[Math.round(target)];
    switch (act) {
      case "close": close(); break;
      case "backup": popBack(); break;
      case "ambient": cycleAmbient(); break;
      case "nowplaying": {
        const idx = settings.source === "queue" ? list.findIndex((x) => x.offset === 0) : list.findIndex(isItemPlaying);
        if (idx >= 0) { if (flipIdx >= 0) unflip(); go(idx); }
        else notify(settings.source === "queue" ? "Nothing is playing" : `What's playing isn't in your ${settings.source}`);
        break;
      }
      case "fullscreen": toggleFullscreen(); break;
      case "radio": startRadio(); break;
      case "refresh": trackCache.clear(); load(true, false); break;
      case "play": playItem(it); break;
      case "playall": playItem(it, { shuffle: false }); break;
      case "queuealbum": queueUris((flipTracks || []).map((t) => t.uri), `${flipTracks?.length || 0} songs from ${backItem?.name || "the album"}`); break;
      case "shuffle": playItem(it, { shuffle: true }); break;
      case "open": openItem(it); break;
      case "unflip": unflip(); break;
      case "prev": S.Player.back(); break;
      case "next": S.Player.next(); break;
      case "toggle": S.Player.togglePlay(); break;
      case "like": toggleLike(); break;
      case "playorder": playInThisOrder(); break;
      case "qorder":
        settings.queueOrder = settings.queueOrder === "artist" ? "playback" : "artist";
        saveSettings();
        syncChrome();
        resort();
        notify(settings.queueOrder === "artist" ? "Grouped by artist (play order is unchanged)" : "Showing playback order");
        break;
      case "sort":
        settings.sort = SORT_ORDER[(SORT_ORDER.indexOf(settings.sort) + 1) % SORT_ORDER.length];
        saveSettings();
        syncChrome();
        resort();
        break;
    }
  }

  /* ================================================================
   * Input
   * ================================================================ */
  function onWheel(e) {
    if (e.target.closest(".lcf-top, .lcf-back-list")) return; // let the tracklist scroll natively
    e.preventDefault();
    if (!list.length) return;
    if (e.target.closest(".lcf-back")) return;
    const d = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
    if (!d) return;
    unflip();
    const notch = e.deltaMode !== 0 || (Math.abs(d) >= 50 && Number.isInteger(d));
    if (notch) {
      target = clamp(Math.round(target) + Math.sign(d), 0, list.length - 1);
    } else {
      // Trackpad: follow continuously, then settle on the nearest cover.
      target = clamp(target + d / 75, 0, list.length - 1);
      clearTimeout(snapTimer);
      snapTimer = setTimeout(() => go(target), 120);
    }
    kick();
  }

  function onDown(e) {
    if (e.button !== 0 || !list.length) return;
    if (e.target.closest(".lcf-back")) return;
    drag = {
      id: e.pointerId, x0: e.clientX, t0: target, lx: e.clientX, lt: performance.now(),
      v: 0, moved: false, card: e.target.closest(".lcf-card"),
    };
    stage.setPointerCapture(e.pointerId);
  }
  function onMove(e) {
    if (!drag || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.x0;
    if (!drag.moved && Math.abs(dx) > 5) {
      drag.moved = true;
      stage.classList.add("lcf-grabbing");
      unflip();
    }
    if (!drag.moved) return;
    const now = performance.now();
    const dt = Math.max(1, now - drag.lt) / 1000;
    const inst = -(e.clientX - drag.lx) / G.drag / dt;
    drag.v = drag.v * 0.6 + inst * 0.4;
    drag.lx = e.clientX;
    drag.lt = now;
    target = clamp(drag.t0 - dx / G.drag, -0.35, list.length - 0.65);
    kick();
  }
  function onUp(e) {
    if (!drag || e.pointerId !== drag.id) return;
    const d = drag;
    drag = null;
    stage.classList.remove("lcf-grabbing");
    if (!d.moved) {
      if (e.type === "pointerup") {
        if (d.card) tapCard(+d.card.dataset.i);
        else unflip(); // clicked empty space
      }
      kick();
      return;
    }
    const v = performance.now() - d.lt > 90 ? 0 : d.v;
    go(target + clamp(v * 0.2, -40, 40));
  }

  // Queue view: double-click a cover to add that song to the queue. A single click waits a beat
  // (to see if a second click follows) before playing. The first click may slide a side cover to
  // the centre, so a quick second click always means "the cover from the first click".
  let lastCardTap = { i: -1, t: 0 }, cardTapTimer = 0;
  function tapCard(i) {
    if (settings.source === "queue") {
      const now = performance.now();
      clearTimeout(cardTapTimer);
      if (lastCardTap.i >= 0 && now - lastCardTap.t < 320) {
        const it = list[lastCardTap.i];
        lastCardTap = { i: -1, t: 0 };
        if (it) queueUris([it.uri], it.name);
        return;
      }
      lastCardTap = { i, t: now };
      if (i !== Math.round(target)) { go(i); return; }
      cardTapTimer = setTimeout(() => playItem(list[i]), 280);
      return;
    }
    if (i !== Math.round(target)) { go(i); return; }
    if (flipIdx === i && flipTarget === 1) unflip();
    else flipOpen(i);
  }

  // Right-click: a song (queue cover, or a row in a playlist's flip side) shows its whole album.
  function onContextMenu(e) {
    e.preventDefault();
    const row = e.target.closest(".lcf-row");
    if (row && backItem && typeOf(backItem.uri) === "playlist") {
      showSongAlbum(flipTracks?.[+row.dataset.track]);
      return;
    }
    const card = e.target.closest(".lcf-card");
    if (!card || e.target.closest(".lcf-back")) return;
    const i = +card.dataset.i;
    const coll = collectionFor(list[i]);
    if (!coll) return;
    if (flipIdx === i && flipTarget === 1) {
      if (!sameUri(coll.uri, backItem?.uri)) showOnBack(coll, true);
      return;
    }
    go(i);
    flipOpen(i, coll);
  }

  function onKey(e) {
    if (!isOpen) return;
    wake(e); // this handler stops the event, so wake minimal mode from here
    if (e.target && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
    const c = Math.round(target);
    const flipped = flipIdx >= 0 && flipTarget === 1;
    let handled = true;
    switch (e.key) {
      case "ArrowRight": go(c + 1); break;
      case "ArrowLeft": go(c - 1); break;
      case "ArrowDown": flipped ? moveSel(1) : go(c + 1); break;
      case "ArrowUp": flipped ? moveSel(-1) : go(c - 1); break;
      case "PageDown": go(c + 10); break;
      case "PageUp": go(c - 10); break;
      case "Home": go(0); break;
      case "End": go(list.length - 1); break;
      case "Enter":
        if (flipped && selRow >= 0 && backItem?.queueMode && !e.shiftKey)
          queueTrack(selRow, cards.get(flipIdx)?.querySelector(`.lcf-row[data-track="${selRow}"]`));
        else if (flipped) selRow >= 0 ? playTrack(selRow) : playItem(backItem, { shuffle: false });
        else if (settings.source !== "queue") flipOpen(c);
        else playItem(list[c]);
        break;
      case " ": S.Player.togglePlay(); break;
      case "Escape":
        if (isFull()) toggleFullscreen(false);
        else if (flipped) popBack() || unflip();
        else close();
        break;
      case "F11": toggleFullscreen(); break;
      case "Backspace": flipped ? popBack() : (handled = false); break;
      default:
        if (!flipped && e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey && /\S/.test(e.key)) typeAhead(e.key);
        else handled = false;
    }
    if (handled) {
      e.preventDefault();
      e.stopPropagation();
      e.stopImmediatePropagation();
    }
  }

  function typeAhead(ch) {
    clearTimeout(taTimer);
    ta += ch.toLowerCase();
    taTimer = setTimeout(() => (ta = ""), 900);
    const field = settings.sort === "artist" && settings.source !== "queue" ? "kSub" : "kName";
    let i = list.findIndex((x) => x[field].startsWith(ta));
    if (i < 0) i = list.findIndex((x) => x[field].includes(ta));
    if (i >= 0) go(i);
    jumpEl.textContent = ta;
    jumpEl.classList.add("show");
    jumpEl.classList.toggle("lcf-miss", i < 0);
    hintEl.classList.remove("show");
    clearTimeout(jumpTimer);
    jumpTimer = setTimeout(() => jumpEl.classList.remove("show"), 900);
  }

  /* ================================================================
   * Mini player
   * ================================================================ */
  function updatePlayer() {
    if (!root) return;
    const np = nowPlaying();
    ui.mpTitle.textContent = np.name || "Nothing playing";
    ui.mpArtist.textContent = np.artist || " ";
    if (np.img) {
      if (ui.mpArt.getAttribute("src") !== np.img) ui.mpArt.src = np.img;
      ui.mpArt.style.visibility = "visible";
    } else {
      ui.mpArt.style.visibility = "hidden";
    }
    const playing = isPlaying();
    ui.mpToggle.innerHTML = svg(playing ? ICON.pause : ICON.play, 16);
    root.classList.toggle("lcf-paused", !playing);

    currentPlaying = playingUri();
    for (const [i, card] of cards) card.classList.toggle("lcf-playing", isItemPlaying(list[i]));
    updatePlayButton();
    markPlayingRow();
    updateProgress();
    refreshLike();
  }

  /* ---------- Liked Songs heart ---------- */
  let likeUri = "", liked = false, likeToken = 0;
  const likeable = (uri) => /^spotify:(track|episode):/.test(uri || "");
  function drawLike() {
    const b = ui.mpLike;
    if (!b) return;
    b.style.display = likeable(likeUri) ? "" : "none";
    b.classList.toggle("lcf-on", liked);
    b.innerHTML = svg(liked ? ICON.heartOn : ICON.heart, 17);
    b.title = liked ? "Remove from Liked Songs" : "Save to Liked Songs";
  }
  async function isLiked(uri) {
    const api = S.Platform?.LibraryAPI;
    try {
      if (api?.contains) { const r = await api.contains(uri); return Array.isArray(r) ? !!r[0] : !!r; }
    } catch { /* fall back */ }
    try { return !!S.Player.getHeart?.(); } catch { return false; }
  }
  async function refreshLike() {
    const uri = nowPlaying().uri;
    const token = ++likeToken;
    if (uri !== likeUri) { likeUri = uri; liked = false; drawLike(); }
    if (!likeable(uri)) return;
    const v = await isLiked(uri);
    if (token === likeToken && uri === likeUri) { liked = v; drawLike(); }
  }
  async function toggleLike() {
    const uri = likeUri;
    if (!likeable(uri)) return;
    const want = !liked;
    liked = want; // show it right away
    drawLike();
    ++likeToken;
    try {
      const api = S.Platform?.LibraryAPI;
      if (api?.add && api?.remove) await (want ? api.add({ uris: [uri] }) : api.remove({ uris: [uri] }));
      else S.Player.toggleHeart();
      notify(want ? "Added to Liked Songs" : "Removed from Liked Songs");
    } catch (e) {
      console.error("[Liquid Coverflow] like", e);
      if (uri === likeUri) { liked = !want; drawLike(); }
      notify("Couldn't update Liked Songs", true);
    }
  }
  function updatePlayButton() {
    const it = list[centerIdx];
    const showPause = isItemPlaying(it) && isPlaying();
    ui.play.innerHTML = svg(showPause ? ICON.pause : ICON.play, 11) + `<span>${showPause ? "Pause" : "Play"}</span>`;
  }
  function updateProgress() {
    const dur = S.Player.getDuration?.() || 0;
    const p = S.Player.getProgress?.() || 0;
    ui.mpFill.style.width = (dur ? clamp(p / dur, 0, 1) * 100 : 0).toFixed(2) + "%";
    ui.mpTime.textContent = fmt(p);
    ui.mpDur.textContent = fmt(dur);
  }

  /* ================================================================
   * Open / close
   * ================================================================ */
  function onResize() {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => { geometry(); moveTabLine(); }, 90);
  }

  /* ---------- minimal mode when left alone ---------- */
  const AMBIENT_STEPS = [10, 4, 0]; // seconds idle before minimal mode (0 = off)
  if (!AMBIENT_STEPS.includes(settings.ambient)) { settings.ambient = 10; saveSettings(); }
  let ambient = false, lastActivity = 0, ambientTimer = 0, lastMove = null;
  let amb = 0, ambVel = 0, ambTarget = 0;
  function wake(e) {
    if (e?.type === "pointermove") {
      // ignore sub-pixel jitter
      if (lastMove && Math.abs(e.screenX - lastMove.x) + Math.abs(e.screenY - lastMove.y) < 4) return;
      lastMove = { x: e.screenX, y: e.screenY };
    }
    lastActivity = Date.now();
    if (ambient) {
      ambient = false;
      root.classList.remove("lcf-ambient");
      ambTarget = 0;
      kick();
    }
  }
  function enterAmbient() {
    if (ambient || !list.length) return;
    ambient = true;
    if (flipIdx >= 0) unflip();
    root.classList.add("lcf-ambient");
    ambTarget = 1;
    kick();
    followPlaying();
  }
  // Glide to what's playing (used while minimal mode is showing).
  function followPlaying() {
    const idx = settings.source === "queue" ? list.findIndex((x) => x.offset === 0) : list.findIndex(isItemPlaying);
    if (idx >= 0 && idx !== Math.round(target)) go(idx);
  }
  function ambientTick() {
    const secs = settings.ambient || 0;
    if (!isOpen || !secs || ambient || drag) return;
    if (Date.now() - lastActivity >= secs * 1000) enterAmbient();
  }
  function cycleAmbient() {
    settings.ambient = AMBIENT_STEPS[(AMBIENT_STEPS.indexOf(settings.ambient) + 1) % AMBIENT_STEPS.length];
    saveSettings();
    syncChrome();
    notify(settings.ambient ? `Minimal mode after ${settings.ambient} seconds idle` : "Minimal mode off");
  }

  /* ---------- full screen ---------- */
  const isFull = () => !!root && (shadow?.fullscreenElement === root || document.fullscreenElement === root);
  async function toggleFullscreen(force) {
    const want = force ?? !isFull();
    try {
      if (want && !isFull()) await root.requestFullscreen({ navigationUI: "hide" });
      else if (!want && document.fullscreenElement) await document.exitFullscreen();
    } catch (e) {
      console.warn("[Liquid Coverflow] full screen", e);
      if (want) notify("Full screen isn't available here", true);
    }
  }
  document.addEventListener("fullscreenchange", () => {
    if (!root) return;
    const btn = root.querySelector('[data-act="fullscreen"]');
    if (btn) {
      btn.innerHTML = svg(isFull() ? ICON.shrink : ICON.expand, 15);
      btn.title = isFull() ? "Exit full screen (Esc)" : "Full screen (F11)";
    }
    root.classList.toggle("lcf-full", isFull());
    onResize();
  });

  async function open() {
    if (!root) build();
    if (isOpen) return;
    isOpen = true;
    root.classList.add("lcf-open");
    document.body.classList.add("lcf-is-open");
    window.addEventListener("keydown", onKey, true);
    window.addEventListener("resize", onResize);
    ["pointermove", "pointerdown", "wheel", "keydown"].forEach((t) => window.addEventListener(t, wake, true));
    lastActivity = Date.now();
    clearInterval(ambientTimer);
    ambientTimer = setInterval(ambientTick, 1000);
    geometry();
    syncChrome();
    updatePlayer();
    progressTimer = setInterval(updateProgress, 250);
    requestAnimationFrame(() => requestAnimationFrame(() => root.classList.add("lcf-visible")));
    showHint();
    await load(false, true);
  }

  function close() {
    if (!isOpen) return;
    isOpen = false;
    if (isFull()) toggleFullscreen(false);
    unflip();
    root.classList.remove("lcf-visible");
    document.body.classList.remove("lcf-is-open");
    window.removeEventListener("keydown", onKey, true);
    window.removeEventListener("resize", onResize);
    ["pointermove", "pointerdown", "wheel", "keydown"].forEach((t) => window.removeEventListener(t, wake, true));
    clearInterval(ambientTimer);
    ambient = false;
    amb = ambVel = ambTarget = 0;
    root.classList.remove("lcf-ambient");
    clearInterval(progressTimer);
    setTimeout(() => {
      if (!isOpen) root.classList.remove("lcf-open");
    }, 340);
  }
  const toggle = () => (isOpen ? close() : open());

  /* ================================================================
   * Hooks into Spotify
   * ================================================================ */
  S.Player.addEventListener?.("songchange", () => {
    if (!isOpen) return;
    updatePlayer();
    if (ambient) setTimeout(followPlaying, 600);
    scheduleQueueRefresh(350);
  });
  S.Player.addEventListener?.("onplaypause", () => isOpen && updatePlayer());
  try {
    S.Platform?.PlayerAPI?._events?.addListener?.("queue_update", () => scheduleQueueRefresh(300));
  } catch { /* optional */ }

  window.addEventListener("keydown", (e) => {
    if ((e.ctrlKey || e.metaKey) && e.shiftKey && !e.altKey && e.code === "KeyF") {
      e.preventDefault();
      e.stopPropagation();
      toggle();
    }
  }, true);

  (function addTopbarButton(tries) {
    if (S.Topbar?.Button) {
      try {
        new S.Topbar.Button(
          "Coverflow",
          `<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor">${ICON.flow}</svg>`,
          toggle
        );
        return;
      } catch (e) { console.warn("[Liquid Coverflow] topbar button failed", e); }
    }
    if (tries < 40) setTimeout(() => addTopbarButton(tries + 1), 500);
  })(0);

  (function addContextMenu(tries) {
    if (S.ContextMenu?.Item) {
      try {
        new S.ContextMenu.Item(
          "Show album in Coverflow",
          (uris) => showAlbumFor(uris[0]),
          (uris) => Array.isArray(uris) && uris.length === 1 && /^spotify:(track|album):/.test(uris[0]),
          "album"
        ).register();
        return;
      } catch (e) { console.warn("[Liquid Coverflow] context menu failed", e); }
    }
    if (tries < 40) setTimeout(() => addContextMenu(tries + 1), 500);
  })(0);

  window.LiquidCoverflow = { open, close, toggle, showAlbumFor, startRadio };

  /* ================================================================
   * Styles
   * ================================================================ */
  function injectStyle() {
    // Inside the shadow root: everything Coverflow draws.
    const st = el("style");
    st.textContent = CSS_TEXT;
    shadow.appendChild(st);
    // In Spotify's page: only the host element and hiding Spotify's own interface while open.
    if (!document.getElementById("lcf-style")) {
      const pg = el("style");
      pg.id = "lcf-style";
      pg.textContent = PAGE_CSS;
      document.head.appendChild(pg);
    }
  }
  const PAGE_CSS = `
#lcf-host{display:contents}
body.lcf-is-open > *:not(#lcf-host):not(script):not(style):not(link){visibility:hidden!important}`;

  const EASE = "cubic-bezier(.2,.8,.2,1)";
  const CSS_TEXT = `
#lcf-root{--lcf-size:360px;--lcf-cy:40vh;--lcf-dim:rgba(255,255,255,.5);--lcf-faint:rgba(255,255,255,.32);
  position:fixed;inset:0;z-index:2147483000;display:none;opacity:0;transition:opacity .3s ease;color:#fff;background:#050507;
  overflow:hidden;user-select:none;font-family:var(--font-family,SpotifyMixUI,CircularSp,"Helvetica Neue",system-ui,sans-serif);
  -webkit-font-smoothing:antialiased;-webkit-app-region:no-drag;contain:strict}
#lcf-root.lcf-open{display:block}
#lcf-root.lcf-visible{opacity:1}
:where(#lcf-root) button{all:unset;box-sizing:border-box;cursor:pointer;-webkit-app-region:no-drag}
:where(#lcf-root) button:focus-visible{outline:1px solid rgba(255,255,255,.7);outline-offset:3px}

/* backdrop */
.lcf-bg{position:absolute;inset:0;overflow:hidden;background:#050507}
.lcf-bg-layer{position:absolute;inset:-12%;width:124%;height:124%;opacity:0;transition:opacity 1.2s ease}
.lcf-bg-layer.on{opacity:1}
.lcf-bg-tint{position:absolute;inset:0;background:
  radial-gradient(120% 80% at 50% 36%,rgba(0,0,0,.05) 0,rgba(0,0,0,.4) 55%,rgba(0,0,0,.85) 100%),
  linear-gradient(180deg,rgba(0,0,0,.45),transparent 20%,transparent 55%,rgba(0,0,0,.7))}
.lcf-drag{position:absolute;top:0;left:0;right:0;height:30px;-webkit-app-region:drag;z-index:1}

.lcf-toast{position:absolute;left:50%;bottom:92px;z-index:30;max-width:70vw;padding:10px 16px;border-radius:8px;font-size:13px;
  background:rgba(20,20,24,.95);box-shadow:0 0 0 1px rgba(255,255,255,.08),0 10px 30px rgba(0,0,0,.5);color:#fff;white-space:nowrap;
  overflow:hidden;text-overflow:ellipsis;opacity:0;transform:translate(-50%,8px);transition:opacity .2s,transform .3s;pointer-events:none}
.lcf-toast.show{opacity:1;transform:translate(-50%,0)}
.lcf-toast.lcf-toast-err{box-shadow:0 0 0 1px rgba(255,90,90,.5),0 10px 30px rgba(0,0,0,.5)}
#lcf-root.lcf-ambient .lcf-toast{bottom:40px}


/* stage + covers */
.lcf-stage{position:absolute;inset:0;z-index:2;perspective:calc(var(--lcf-size) * 3.1);
  perspective-origin:50% var(--lcf-cy);touch-action:none;cursor:grab}
.lcf-stage.lcf-grabbing{cursor:grabbing}
.lcf-card{position:absolute;left:50%;top:var(--lcf-cy);width:var(--lcf-size);height:var(--lcf-size);
  margin:calc(var(--lcf-size) / -2) 0 0 calc(var(--lcf-size) / -2);will-change:transform;cursor:pointer;
  transform-style:preserve-3d;--shade:0}
.lcf-flip{position:absolute;inset:0;transform-style:preserve-3d}
.lcf-front{position:absolute;inset:0;border-radius:3px;overflow:hidden;background:#111;backface-visibility:hidden;
  box-shadow:0 calc(var(--lcf-size) * .06) calc(var(--lcf-size) * .12) calc(var(--lcf-size) * -.04) rgba(0,0,0,.85)}
.lcf-refl{position:absolute;left:0;right:0;top:calc(100% + 2px);height:100%;display:none;overflow:hidden;border-radius:3px;
  background:#111;pointer-events:none;transform:scaleY(-1);backface-visibility:hidden;
  -webkit-mask-image:linear-gradient(transparent 64%,rgba(0,0,0,.2));mask-image:linear-gradient(transparent 64%,rgba(0,0,0,.2))}
#lcf-root.lcf-reflect .lcf-refl{display:block}
.lcf-refl img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;opacity:0;transition:opacity .35s ease}
.lcf-refl img.lcf-loaded{opacity:1}
.lcf-refl .lcf-shade{box-shadow:none}
.lcf-front img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;opacity:0;transition:opacity .35s ease;
  pointer-events:none;-webkit-user-drag:none}
.lcf-front img.lcf-loaded{opacity:1}
.lcf-ph{position:absolute;inset:0;display:grid;place-items:center;font-size:calc(var(--lcf-size) * .3);font-weight:300;
  color:rgba(255,255,255,.7)}
.lcf-shade{position:absolute;inset:0;pointer-events:none;background:rgba(0,0,0,var(--shade));
  box-shadow:inset 0 0 0 1px rgba(255,255,255,.07)}
.lcf-badge{position:absolute;left:8px;bottom:8px;display:none;gap:2px;align-items:flex-end;width:22px;height:22px;
  transform:translateZ(1px);-webkit-backface-visibility:hidden;backface-visibility:hidden;will-change:transform;
  padding:5px;box-sizing:border-box;border-radius:3px;background:rgba(0,0,0,.6)}
.lcf-card.lcf-playing .lcf-badge{display:flex}
.lcf-badge i,.lcf-row-eq b{display:block;flex:1;height:100%;background:#fff;transform-origin:bottom;animation:lcf-eq .9s ease-in-out infinite}
.lcf-badge i:nth-child(2),.lcf-row-eq b:nth-child(2){animation-delay:-.35s}
.lcf-badge i:nth-child(3),.lcf-row-eq b:nth-child(3){animation-delay:-.65s}
#lcf-root.lcf-paused .lcf-badge i,.lcf-row-paused .lcf-row-eq b{animation-play-state:paused}
@keyframes lcf-eq{0%,100%{transform:scaleY(.25)}50%{transform:scaleY(1)}}

/* back of the cover */
.lcf-back{position:absolute;left:50%;top:50%;width:var(--lcf-back-w);height:var(--lcf-back-h);
  margin:calc(var(--lcf-back-h) / -2) 0 0 calc(var(--lcf-back-w) / -2);transform:rotateY(180deg);backface-visibility:hidden;
  display:flex;flex-direction:column;box-sizing:border-box;border-radius:4px;overflow:hidden;cursor:default;
  background:linear-gradient(180deg,#18181c,#0c0c0f);
  box-shadow:0 0 0 1px rgba(255,255,255,.08),0 30px 80px rgba(0,0,0,.7)}
.lcf-back-head{display:flex;align-items:center;gap:16px;padding:20px 18px 0 20px}
.lcf-back-art{flex:none;width:64px;height:64px;border-radius:2px;overflow:hidden;background:#222;box-shadow:0 4px 14px rgba(0,0,0,.5)}
.lcf-back-art img{width:100%;height:100%;object-fit:cover;display:block}
.lcf-back-meta{flex:1;min-width:0}
.lcf-back-kind{font-size:10px;letter-spacing:.16em;text-transform:uppercase;color:var(--lcf-faint);margin-bottom:4px}
.lcf-back-title{font-size:20px;font-weight:600;letter-spacing:-.015em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.lcf-back-sub{margin-top:3px;font-size:13px;color:var(--lcf-dim);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.lcf-back-btns{display:flex;align-items:center;gap:10px;padding:16px 20px 14px;border-bottom:1px solid rgba(255,255,255,.07)}
.lcf-btn{display:inline-flex;align-items:center;gap:8px;height:30px;padding:0 14px;border-radius:15px;font-size:12px;
  font-weight:600;letter-spacing:.04em;color:#fff;box-shadow:inset 0 0 0 1px rgba(255,255,255,.22);transition:background .15s,box-shadow .15s}
.lcf-btn:hover{background:rgba(255,255,255,.08);box-shadow:inset 0 0 0 1px rgba(255,255,255,.4)}
.lcf-btn-solid{background:#fff;color:#000;box-shadow:none}
.lcf-btn-solid:hover{background:#e6e6e6;box-shadow:none}
.lcf-back-stats{margin-left:auto;font-size:12px;color:var(--lcf-faint);font-variant-numeric:tabular-nums}
.lcf-back-list{flex:1;overflow-y:auto;padding:6px 8px 10px;overscroll-behavior:contain}
.lcf-back-list::-webkit-scrollbar{width:8px}
.lcf-back-list::-webkit-scrollbar-thumb{background:rgba(255,255,255,.14);border-radius:4px;border:2px solid transparent;background-clip:padding-box}
.lcf-back-loading,.lcf-back-empty{display:grid;place-items:center;height:100%;font-size:13px;color:var(--lcf-dim);text-align:center}
.lcf-back-empty small{color:var(--lcf-faint)}
.lcf-disc{padding:14px 12px 6px;font-size:10px;letter-spacing:.16em;text-transform:uppercase;color:var(--lcf-faint)}
.lcf-row{display:grid;grid-template-columns:32px minmax(0,1fr) auto;align-items:center;gap:10px;min-height:38px;padding:4px 12px;
  border-radius:3px;cursor:pointer;color:rgba(255,255,255,.82)}
.lcf-row:hover,.lcf-row-sel{background:rgba(255,255,255,.07)}
.lcf-row-n{position:relative;display:grid;place-items:center;height:16px;font-size:12px;color:var(--lcf-faint);font-variant-numeric:tabular-nums}
.lcf-row-n em{font-style:normal}
.lcf-row-n svg,.lcf-row-eq{display:none}
.lcf-row:hover .lcf-row-n em,.lcf-row-sel .lcf-row-n em{display:none}
.lcf-row:hover .lcf-row-n svg,.lcf-row-sel .lcf-row-n svg{display:block;color:#fff}
.lcf-row-eq{gap:2px;align-items:flex-end;width:12px;height:12px}
.lcf-row-cur .lcf-row-n em{display:none}
.lcf-row-cur .lcf-row-eq{display:flex}
.lcf-row-cur:hover .lcf-row-eq,.lcf-row-cur.lcf-row-sel .lcf-row-eq{display:none}
.lcf-row-cur{color:#fff}
.lcf-row-cur .lcf-row-name{font-weight:600}
.lcf-row-t{min-width:0;display:flex;flex-direction:column}
.lcf-row-name{font-size:13.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.lcf-row-artist{font-size:12px;color:var(--lcf-dim);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.lcf-row-d{font-size:12px;color:var(--lcf-faint);font-variant-numeric:tabular-nums}

/* top navigation */
.lcf-top{position:absolute;top:14px;left:50%;z-index:5;display:flex;align-items:center;gap:18px;height:36px;
  transform:translateX(-50%);transition:transform .5s ${EASE},opacity .4s}
#lcf-root:not(.lcf-visible) .lcf-top{transform:translate(-50%,-12px);opacity:0}
.lcf-top-extra{position:absolute;left:100%;top:0;bottom:0;display:flex;align-items:center;gap:18px;margin-left:18px;white-space:nowrap}
.lcf-tabs{position:relative;display:flex;gap:24px}
.lcf-tabs button{padding:9px 0;font-size:11px;font-weight:600;letter-spacing:.16em;text-transform:uppercase;
  color:var(--lcf-faint);transition:color .2s}
.lcf-tabs button:hover{color:rgba(255,255,255,.75)}
.lcf-tabs button.on{color:#fff}
.lcf-tab-line{position:absolute;bottom:3px;left:0;width:0;height:1px;background:#fff;
  transition:left .45s ${EASE},width .45s ${EASE}}
.lcf-sep{width:1px;height:12px;background:rgba(255,255,255,.16)}
#lcf-root.lcf-q .lcf-sort-only,#lcf-root.lcf-q .lcf-coll-only,#lcf-root:not(.lcf-q) .lcf-q-only,#lcf-root:not(.lcf-grouped) .lcf-grouped-only{display:none}
.lcf-text-btn{display:inline-flex;align-items:center;gap:7px;font-size:11px;font-weight:600;letter-spacing:.16em;
  text-transform:uppercase;color:var(--lcf-dim);transition:color .2s}
.lcf-text-btn b{font-weight:600;color:#fff;margin-left:2px}
.lcf-text-btn:hover{color:#fff}
.lcf-ib{display:inline-grid;place-items:center;width:30px;height:30px;border-radius:50%;color:var(--lcf-dim);transition:color .15s,background .15s}
.lcf-ib:hover{color:#fff;background:rgba(255,255,255,.08)}

/* title under the cover */
.lcf-info{position:absolute;left:50%;top:calc(var(--lcf-cy) + var(--lcf-size) / 2 + 30px);z-index:5;width:min(620px,88vw);
  transform:translateX(-50%);text-align:center}
.lcf-title{font-size:21px;font-weight:600;letter-spacing:-.015em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;
  text-shadow:0 1px 12px rgba(0,0,0,.5)}
.lcf-sub{margin-top:5px;font-size:13.5px;color:var(--lcf-dim);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.lcf-actions{display:flex;justify-content:center;gap:26px;margin-top:16px}
#lcf-root.lcf-empty .lcf-info{visibility:hidden}

.lcf-top-left{position:absolute;right:100%;top:0;bottom:0;display:flex;align-items:center;margin-right:22px;white-space:nowrap}
.lcf-count{font-size:11px;letter-spacing:.08em;font-variant-numeric:tabular-nums;color:var(--lcf-faint);transition:color .2s}
.lcf-count:hover{color:#fff}

/* now playing strip */
.lcf-player{position:absolute;left:0;right:0;bottom:0;z-index:5;display:grid;grid-template-columns:minmax(0,1fr) auto minmax(0,1fr);
  align-items:center;height:68px;padding:0 22px;background:linear-gradient(to top,rgba(0,0,0,.55),rgba(0,0,0,.3) 55%,rgba(0,0,0,0));transition:transform .5s ${EASE}}
#lcf-root:not(.lcf-visible) .lcf-player{transform:translateY(100%)}

/* songs added to the queue drop in */
@keyframes lcf-enter{0%{transform:translateY(-60%) scale(.82);opacity:0}55%{opacity:1}100%{transform:none;opacity:1}}
.lcf-card.lcf-enter>.lcf-flip{animation:lcf-enter .75s cubic-bezier(.2,.9,.3,1.12) both}

/* queue-first album view */
.lcf-row-added{background:rgba(255,255,255,.14)!important;transition:background .2s}
.lcf-row-added .lcf-row-name::after{content:"  ·  added";color:var(--lcf-dim);font-weight:400}

/* minimal mode: just the cover, title and artist */

/* background covers share one layer: minimal mode blurs it in a single pass (no per-cover edges) */
.lcf-behind{position:absolute;inset:0;perspective:inherit;perspective-origin:inherit;
  transition:filter 1.1s ease}
#lcf-root.lcf-ambient .lcf-behind{filter:blur(8px) brightness(.55) saturate(.9)}
.lcf-info{transition:opacity .4s}
.lcf-actions,.lcf-hint,.lcf-top{transition:opacity .6s ease,transform .6s ${EASE}}
#lcf-root.lcf-ambient{cursor:none}
#lcf-root.lcf-ambient .lcf-player{transform:translateY(110%);transition:transform 1.1s ${EASE}}
#lcf-root.lcf-ambient .lcf-top{opacity:0;transform:translate(-50%,-16px);pointer-events:none}
#lcf-root.lcf-ambient .lcf-actions,#lcf-root.lcf-ambient .lcf-hint,#lcf-root.lcf-ambient .lcf-jump{opacity:0;pointer-events:none}

#lcf-root.lcf-ambient .lcf-card.lcf-center{will-change:auto}
.lcf-ib.lcf-on{color:#fff}
.lcf-mp-bar{position:absolute;left:0;right:0;top:-6px;height:13px;cursor:pointer}
.lcf-mp-bar::before{content:"";position:absolute;left:0;right:0;top:6px;height:1px;background:rgba(255,255,255,.06)}
.lcf-mp-fill{position:absolute;left:0;top:6px;width:0;height:1px;background:rgba(255,255,255,.75);transition:height .15s,top .15s}
.lcf-mp-bar:hover .lcf-mp-fill{top:5px;height:3px}
.lcf-mp-left{display:flex;align-items:center;gap:12px;min-width:0}
.lcf-mp-art{flex:none;width:40px;height:40px;border-radius:2px;object-fit:cover;background:rgba(255,255,255,.06)}
.lcf-mp-text{min-width:0}
.lcf-mp-like{flex:none;width:32px;height:32px;margin-left:-2px}
.lcf-mp-like.lcf-on{color:#fff}
.lcf-mp-title{font-size:13px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.lcf-mp-artist{margin-top:2px;font-size:12px;color:var(--lcf-dim);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.lcf-mp-ctrl{display:flex;align-items:center;gap:14px}
.lcf-mp-ctrl .lcf-ib{color:rgba(255,255,255,.75)}
.lcf-mp-ctrl .lcf-ib:hover{color:#fff;background:none}
.lcf-mp-ctrl .lcf-mp-play{width:34px;height:34px;color:#000;background:#fff}
.lcf-mp-ctrl .lcf-mp-play:hover{color:#000;background:#fff;transform:scale(1.06)}
.lcf-mp-right{justify-self:end;display:flex;gap:6px;font-size:11px;font-variant-numeric:tabular-nums;color:var(--lcf-faint)}

/* status, hint, type-ahead */
.lcf-status{position:absolute;left:50%;top:var(--lcf-cy);z-index:4;display:none;flex-direction:column;align-items:center;gap:14px;
  max-width:min(420px,86vw);transform:translate(-50%,-50%);text-align:center;font-size:13px;color:rgba(255,255,255,.7)}
.lcf-status.show{display:flex}
.lcf-err{font-size:12px;color:var(--lcf-faint);word-break:break-word}
.lcf-spinner{display:inline-block;width:22px;height:22px;border-radius:50%;border:1.5px solid rgba(255,255,255,.15);
  border-top-color:rgba(255,255,255,.8);animation:lcf-spin .8s linear infinite}
@keyframes lcf-spin{to{transform:rotate(360deg)}}
.lcf-hint{position:absolute;top:60px;left:50%;z-index:4;transform:translateX(-50%);font-size:11px;letter-spacing:.06em;
  white-space:nowrap;color:var(--lcf-faint);opacity:0;transition:opacity .6s;pointer-events:none}
.lcf-hint.show{opacity:1}
.lcf-jump{position:absolute;top:58px;left:50%;z-index:6;font-size:26px;font-weight:300;letter-spacing:.04em;
  opacity:0;transform:translateX(-50%);transition:opacity .2s;pointer-events:none;text-shadow:0 2px 16px rgba(0,0,0,.6)}
.lcf-jump.show{opacity:1}
.lcf-jump.lcf-miss{color:var(--lcf-faint)}

@media (max-width:760px){
  .lcf-player{grid-template-columns:minmax(0,1fr) auto}
  .lcf-mp-right{display:none}
  .lcf-tabs{gap:16px}
}
@media (prefers-reduced-motion:reduce){
  .lcf-tab-line,.lcf-top,.lcf-player{transition-duration:.01s}
}
`;
})();

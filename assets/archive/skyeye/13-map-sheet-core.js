(function (root) {
  'use strict';
  const normalize = value => String(value ?? '').normalize('NFKC').trim();
  const placeKey = (map, seat) => JSON.stringify([map.id, map.site, map.zone, seat]);
  const mapIdPattern = /^[a-z0-9-]{1,44}$/;
  function titleParts(title) {
    const text = normalize(title);
    const m = /^圖資\s*-\s*([^\s]+)\s+([^\s]+)(?:\s+(.+))?$/.exec(text);
    if (!m) return null;
    const [, region, site, suffix = ''] = m;
    const floors = /^(B?[1-9]\d{0,2})\s*(?:樓|F)$/i.exec(suffix);
    if (floors) return { region, site, floor: floors[1].toUpperCase() + 'F', building: '' };
    if (suffix && /\d|樓|[／/]/.test(suffix)) return null;
    return { region, site, floor: '', building: suffix };
  }
  function registeredSeat(maps, site, mapId, number) {
    if (typeof mapId !== 'string' || !mapIdPattern.test(mapId) || !Number.isInteger(number) || number < 1 || number > 500) return null;
    const matches = maps.filter(m => m.id === mapId);
    if (matches.length !== 1 || matches[0].site !== site) return null;
    const map = matches[0];
    const seats = map.seats.filter(s => Number(s.number) === number);
    return seats.length === 1 ? { map, seat: seats[0], number } : null;
  }
  function catalog(entries) {
    const candidates = entries.filter(s => Number.isInteger(s.sheetId) && s.sheetId >= 0 && s.hidden === false)
      .map(s => ({ ...s, parts: titleParts(s.title) }))
      .filter(s => s.parts);
    return candidates.map(s => {
      const { region, site, floor, building } = s.parts;
      const duplicates = candidates.filter(o => o.parts.region === region && o.parts.site === site && o.parts.floor === floor && o.parts.building === building);
      return { ...s, ambiguous: duplicates.length > 1 || entries.filter(o => o.sheetId === s.sheetId).length !== 1 };
    });
  }
  function layoutSeats(cells, maps, site) {
    const labels = new Map();
    for (const cell of cells) {
      const label = normalize(cell.text).toUpperCase();
      if ((!cell.seat && !cell.isSeatLabel) || !label) continue;
      labels.set(label, (labels.get(label) || 0) + 1);
    }
    return cells.map(cell => {
      if (!cell.seat) return { ...cell, target: null };
      const label = normalize(cell.text).toUpperCase();
      const target = labels.get(label) === 1 && registeredSeat(maps, site, cell.seat.mapId, cell.seat.number);
      const known = target && [target.seat.code, target.seat.rawLabel].some(value => normalize(value).toUpperCase() === label);
      return { ...cell, target: known ? target : null };
    });
  }
  function validLayout(data, sheetId) {
    const ref = /^[A-Z]{1,3}[1-9]\d{0,3}$/;
    return data?.sheetId === sheetId && typeof data.revision === 'string' && /^[a-f0-9]{64}$/.test(data.revision) &&
      [data.width, data.height].every(n => Number.isInteger(n) && n > 0 && n <= 10000) &&
      Array.isArray(data.cells) && data.cells.length <= 6000 && new Set(data.cells.map(c => c?.ref)).size === data.cells.length &&
      data.cells.every(c => c && ref.test(c.ref) && typeof c.text === 'string' && c.text.length <= 500 &&
        [c.x, c.y, c.w, c.h].every(Number.isInteger) && c.x >= 0 && c.y >= 0 && c.w > 0 && c.h > 0 &&
        c.x + c.w <= data.width && c.y + c.h <= data.height);
  }
  function assigned(assets, map, seat) {
    const canon = [seat.code, seat.rawLabel].map(normalize).filter(Boolean);
    return [...new Map(assets.filter(a => {
      if (!a.code || a.site !== map.site || a.zone !== map.zone) return false;
      const v = normalize(a.seat);
      return v && (canon.includes(v) || /^\d{1,3}$/.test(v) && Number(v) === Number(seat.number));
    }).map(a => [a.code, a])).values()];
  }
  const api = Object.freeze({ titleParts, catalog, registeredSeat, layoutSeats, validLayout, assigned, placeKey });
  root.HelmMapSheetCore = api;
  if (typeof module !== 'undefined') module.exports = api;
})(globalThis);

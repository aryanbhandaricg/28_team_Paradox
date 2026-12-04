/* File validation, metadata hints and browser attachment storage. */
const Evidence = (() => {
  const limit = 20 * 1024 * 1024;
  const types = {jpg:'image/jpeg',jpeg:'image/jpeg',png:'image/png',webp:'image/webp',
    mp4:'video/mp4',mov:'video/quicktime',webm:'video/webm'};
  let database;
  const memory = new Map();

  function open() {
    if (!database) {
      database = new Promise((resolve, reject) => {
        if (!window.indexedDB) return reject(Error('Attachment storage is unavailable. You can submit written context.'));
        const request = indexedDB.open('signalproof-files-v2', 1);
        request.onupgradeneeded = () => request.result.createObjectStore('files');
        request.onsuccess = () => resolve(request.result);
        request.onerror = request.onblocked = () => reject(Error('Could not open attachment storage.'));
      }).catch(error => { database = undefined; throw error; });
    }
    return database;
  }

  async function storage(mode, run) {
    const db = await open();
    return new Promise((resolve, reject) => {
      const trx = db.transaction('files', mode);
      const request = run(trx.objectStore('files'));
      trx.oncomplete = () => resolve(request.result);
      trx.onerror = trx.onabort = () => reject(Error('Attachment storage failed. Retry or submit written context.'));
    });
  }

  function exif(view) {
    for (let offset = 2; offset + 4 < view.byteLength;) {
      if (view.getUint8(offset) !== 255) return {};
      const marker = view.getUint8(offset + 1);
      if (marker === 0xda || marker === 0xd9) return {};
      const length = view.getUint16(offset + 2);
      if (length < 2 || offset + length + 2 > view.byteLength) return {};
      if (marker === 0xe1 && length >= 18 && view.getUint32(offset + 4) === 0x45786966 && view.getUint16(offset + 8) === 0) {
        const start = offset + 10;
        const end = offset + length + 2;
        const little = view.getUint16(start) === 0x4949;
        if (view.getUint16(start + 2, little) !== 42) return {};
        const short = where => view.getUint16(where, little);
        const long = where => view.getUint32(where, little);
        const tags = where => {
          const result = {};
          if (where < start || where + 2 > end) return result;
          for (let index = 0, count = short(where); index < count; index++) {
            const at = where + 2 + 12 * index;
            if (at + 12 > end) break;
            result[short(at)] = at;
          }
          return result;
        };
        const text = at => {
          if (at == null || short(at + 2) !== 2) return '';
          const size = long(at + 4);
          const from = size <= 4 ? at + 8 : start + long(at + 8);
          if (size > 40 || from < start || from + size > end) return '';
          let value = '';
          for (let i = 0; i < size && view.getUint8(from + i); i++) value += String.fromCharCode(view.getUint8(from + i));
          return value.trim();
        };
        const root = tags(start + long(start + 4));
        const sub = root[0x8769] == null ? {} : tags(start + long(root[0x8769] + 8));
        const original = text(sub[0x9003]) || text(sub[0x9004]) || text(root[0x0132]);
        const zone = text(sub[0x9011]);
        const validZone = /^[+-]\d\d:\d\d$/.test(zone);
        const iso = original.replace(/^(\d{4}):(\d{2}):(\d{2}) /, '$1-$2-$3T');
        if (!iso.includes('T')) return {};
        return { captured: Date.parse(iso + (validZone ? zone : '+05:30')),
          source: (sub[0x9003] == null ? 'EXIF recorded time' : 'EXIF capture time') + (validZone ? '' : ' (IST assumed)') };
      }
      offset += length + 2;
    }
    return {};
  }

  function movieTime(view, start = 0, end = view.byteLength, depth = 0) {
    for (let at = start; at + 8 <= end;) {
      const type = view.getUint32(at + 4);
      let size = view.getUint32(at);
      let header = 8;
      if (size === 1 && at + 16 <= end) {
        size = Number(view.getBigUint64(at + 8));
        header = 16;
      } else if (size === 0) size = end - at;
      if (size < header || at + size > end) break;
      if (type === 0x6d6f6f76 && depth === 0) {
        const inner = movieTime(view, at + header, at + size, 1);
        if (inner.captured) return inner;
      }
      if (type === 0x6d766864 && at + header + 12 <= at + size) {
        const body = at + header;
        const version = view.getUint8(body);
        const seconds = version === 1 ? Number(view.getBigUint64(body + 4)) : view.getUint32(body + 4);
        const timestamp = (seconds - 2082844800) * 1000;
        if (version <= 1 && timestamp >= Date.UTC(1990,0,1) && timestamp <= Date.now() + 30 * Portal.day) {
          return { captured: timestamp, source: 'Video container creation time' };
        }
      }
      at += size;
    }
    return {};
  }

  async function inspect(file, existing) {
    const extension = file.name.toLowerCase().split('.').pop();
    const type = types[extension];
    if (!type || (file.type && file.type !== type)) throw Error(file.name + ' is not a supported photo or video.');
    if (file.size < 1 || file.size > limit) throw Error(file.name + ' must be at most 20 MB and contain data.');
    const bytes = await file.arrayBuffer();
    const view = new DataView(bytes);
    if (view.byteLength < 12) throw Error(file.name + ' does not contain readable media.');
    const magic = view.getUint32(0);
    const checkType = {
      'image/jpeg': view.getUint16(0) === 0xffd8,
      'image/png': magic === 0x89504e47,
      'image/webp': magic === 0x52494646 && view.getUint32(8) === 0x57454250,
      'video/webm': magic === 0x1a45dfa3,
      'video/mp4': [0x66747970,0x6d646174,0x6d6f6f76,0x66726565,0x77696465].includes(view.getUint32(4)),
      'video/quicktime': [0x66747970,0x6d646174,0x6d6f6f76,0x66726565,0x77696465].includes(view.getUint32(4))
    };
    if (!checkType[type]) throw Error(file.name + ' does not match its file extension.');
    if (!window.crypto?.subtle) throw Error('Open the portal in Chrome or Edge to check and store attachments.');
    const digest = await crypto.subtle.digest('SHA-256', bytes);
    const hash = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2,'0')).join('');
    if (existing.some(item => item.hash === hash)) throw Error(file.name + ' matches evidence already attached.');
    let metadata = {};
    try {
      if (type === 'image/jpeg') metadata = exif(view);
      if (['video/quicktime', 'video/mp4'].includes(type)) metadata = movieTime(view);
    } catch { /* Unreadable metadata does not invalidate the attachment. */ }
    const id = crypto.randomUUID();
    await storage('readwrite', store => store.put(new Blob([bytes], {type}), id));
    return { id, name: file.name, type, size: file.size, modified: file.lastModified, hash, ...metadata };
  }

  const get = id => storage('readonly', store => store.get(id));
  function draft(id) {
    try { return memory.get(id) || JSON.parse(localStorage.getItem('sp.draft.' + id)) || {}; }
    catch { return memory.get(id) || {}; }
  }
  function save(id, data) {
    try { localStorage.setItem('sp.draft.' + id, JSON.stringify(data)); memory.delete(id); return true; }
    catch { memory.set(id, data); return false; }
  }
  function clear(id) {
    memory.delete(id);
    try { localStorage.removeItem('sp.draft.' + id); } catch { /* The in-memory draft was cleared. */ }
  }

  function hint(file, incident) {
    if (!Number.isFinite(file.captured)) return { title: 'Capture time unavailable', style: 'neutral' };
    const gap = Math.abs(file.captured - incident);
    return gap > 10 * Portal.minute ? { title: 'Recorded time differs', style: 'warning' }
      : { title: 'Recorded time is close', style: 'good' };
  }
  return { inspect, get, draft, save, clear, hint };
})();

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
          if (size > 128 || from < start || from + size > end) return '';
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
        const software = text(root[0x0131]);
        if (!iso.includes('T')) return { software };
        return { captured: Date.parse(iso + (validZone ? zone : '+05:30')),
          source: (sub[0x9003] == null ? 'EXIF recorded time' : 'EXIF capture time') + (validZone ? '' : ' (IST assumed)'),
          software };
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

  function readText(view, start, end) {
    return new TextDecoder().decode(new Uint8Array(view.buffer, view.byteOffset + start, end - start));
  }

  function xmpTools(text) {
    const values = [];
    const fields = /(?:xmp:CreatorTool|tiff:Software)\s*=\s*["']([^"'<>]+)["']|<(?:xmp:CreatorTool|tiff:Software)>([^<>]+)</gi;
    for (const match of text.matchAll(fields)) values.push(match[1] || match[2]);
    return values;
  }

  function imageTools(view, type) {
    const tools = [];
    if (type === 'image/jpeg') {
      for (let at = 2; at + 4 <= view.byteLength;) {
        const marker = view.getUint16(at);
        const size = view.getUint16(at + 2);
        const end = at + size + 2;
        if (marker === 0xffda || (marker & 0xff00) !== 0xff00 || size < 2 || end > view.byteLength) break;
        if (marker === 0xffe1) tools.push(...xmpTools(readText(view,at+4,end)));
        at = end;
      }
    }
    if (type === 'image/png') {
      for (let at = 8; at + 12 <= view.byteLength;) {
        const size = view.getUint32(at);
        const end = at + 12 + size;
        if (end > view.byteLength) break;
        const kind = view.getUint32(at + 4);
        if (size <= 65_536 && (kind === 0x74455874 || kind === 0x69545874)) {
          const [keyword, ...parts] = readText(view,at+8,end-4).split('\0');
          const uncompressed = kind === 0x74455874 || (parts[0] === '' && parts[1] === '');
          const value = kind === 0x74455874 ? parts[0] : parts.slice(4).join('\0');
          if (uncompressed && value) {
            if (/^(software|creator tool|creation software)$/i.test(keyword)) tools.push(value);
            if (keyword === 'XML:com.adobe.xmp') tools.push(...xmpTools(value));
          }
        }
        at = end;
      }
    }
    if (type === 'image/webp') {
      for (let at = 12; at + 8 <= view.byteLength;) {
        const size = view.getUint32(at+4,true);
        const end = at + 8 + size;
        if (end > view.byteLength) break;
        if (view.getUint32(at) === 0x584d5020 && size <= 65_536) tools.push(...xmpTools(readText(view,at+8,end)));
        at = end + (size % 2);
      }
    }
    return tools;
  }

  function movieTools(view, start = 0, end = view.byteLength, depth = 0) {
    const tools = [];
    for (let at = start; at + 8 <= end;) {
      let size = view.getUint32(at);
      const type = view.getUint32(at + 4);
      let header = 8;
      if (size === 1 && at + 16 <= end) {
        size = Number(view.getBigUint64(at + 8));
        header = 16;
      } else if (!size) size = end - at;
      const body = at + header;
      const limit = at + size;
      if (size < header || limit > end) break;
      if (depth < 5 && [0x6d6f6f76,0x75647461,0x6d657461,0x696c7374].includes(type)) {
        tools.push(...movieTools(view,body+(type===0x6d657461?4:0),limit,depth+1));
      }
      if ([0xa9746f6f,0xa9737772,0xa9656e63].includes(type) && limit-body <= 4096 && limit-body >= 4) {
        const iTunes = limit-body >= 16 && view.getUint32(body+4) === 0x64617461;
        tools.push(readText(view,body+(iTunes?16:4),limit));
      }
      at = limit;
    }
    return tools;
  }

  function metadataFrom(bytes,type) {
    const view = new DataView(bytes);
    try {
      const video = ['video/quicktime','video/mp4'].includes(type);
      const recorded = video ? movieTime(view) : type === 'image/jpeg' ? exif(view) : {};
      const tags = video ? movieTools(view) : imageTools(view,type);
      const tools = [...new Set([recorded.software,...tags].filter(Boolean)
        .map(text=>text.replace(/[\u0000-\u001f]/g,'').trim().slice(0,128)).filter(Boolean))].slice(0,8);
      return { captured:recorded.captured, source:recorded.source, tools };
    } catch {
      return { tools:[] };
    }
  }

  async function checksum(bytes) {
    const digest = await crypto.subtle.digest('SHA-256', bytes);
    return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2,'0')).join('');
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
    const hash = await checksum(bytes);
    if (existing.some(item => item.hash === hash)) throw Error(file.name + ' matches evidence already attached.');
    const metadata = metadataFrom(bytes,type);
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

  async function review(row, records) {
    const matchesByHash = new Map();
    for (const other of records) {
      for (const [index,file] of (other.dispute?.files || []).entries()) {
        if (!file.hash) continue;
        if (!matchesByHash.has(file.hash)) matchesByHash.set(file.hash,[]);
        matchesByHash.get(file.hash).push({challan:other.id,index,name:file.name});
      }
    }
    const reports = [];
    for (const [index,file] of (row.dispute?.files || []).entries()) {
      let match = file;
      let originalAvailable = Boolean(file.url);
      if (file.id) {
        try {
          const original = await get(file.id);
          if (original) {
            originalAvailable = true;
            if (!Array.isArray(file.tools) || !file.hash) {
              const bytes = await original.arrayBuffer();
              const parsed = metadataFrom(bytes,file.type);
              match = { ...file, captured:parsed.captured ?? file.captured,
                source:parsed.source || file.source, tools:parsed.tools, hash:file.hash || await checksum(bytes) };
            }
          }
        } catch { /* Missing source files leave a limited report based on saved metadata. */ }
      }
      const concerns = [], limits = [];
      const findings = [];
      if (!originalAvailable) limits.push('The original attachment could not be read from this browser.');
      if (Number.isFinite(match.captured)) {
        const difference = Math.abs(match.captured - row.incident);
        if (difference > 10 * Portal.minute) concerns.push((match.source || 'Recorded time') +
          ' is about ' + Math.round(difference/Portal.minute) + ' minutes ' + (match.captured < row.incident ? 'before' : 'after') +
          ' the camera incident. The review threshold is 10 minutes. Check the device clock and original.');
        else findings.push((match.source || 'Recorded time') + ' is within 10 minutes of the incident.');
        if (!/^EXIF capture time$/.test(match.source || '')) limits.push('An exact capture time with a known time zone is unavailable.');
      } else limits.push('Capture time is unavailable in the metadata.');
      if ((match.tools || []).length) {
        for (const tool of match.tools) {
          if (/firefly|midjourney|stable diffusion|stability ai|comfyui|dall.{0,2}e|openai|gpt image/i.test(tool)) {
            concerns.push('A software tag names a possible generative tool: ' + tool + '.');
          } else if (/photoshop|lightroom|capcut|premiere|after effects|davinci|\bgimp\b|snapseed|canva|affinity/i.test(tool)) {
            concerns.push('A software tag names a possible editing tool: ' + tool + '.');
          } else findings.push('Reported software tag: ' + tool + '.');
        }
      } else findings.push('No readable software tag was found.');
      if (match.hash) {
        const others = (matchesByHash.get(match.hash) || []).filter(item=>item.challan !== row.id || item.index !== index);
        if (others.length) concerns.push('The SHA-256 fingerprint matches identical file bytes in ' +
          others.map(item=>item.challan + ', attachment ' + (item.index + 1) + ' (“' + item.name + '”)').join(' and ') + '.');
        else findings.push('No identical file fingerprint found in the local case register.');
      } else limits.push('A file fingerprint is unavailable for comparison.');
      reports.push({ name:file.name, concerns, limits, findings });
    }
    const status = reports.some(file => file.concerns.length) ? 'Indicators found'
      : !reports.length || reports.some(file => file.limits.length) ? 'Inconclusive' : 'No indicators found';
    return { status, reports };
  }
  return { inspect, get, draft, save, clear, hint, review };
})();

/* Sign-in and encrypted sync for the planner when it runs outside Claude.
   Same Supabase account, passphrase and encryption as the Notes app. Ratings, equipment and filter order are stored as one
   encrypted doc (kind "meta", id "gym-planner") in the same "docs" table. Inside Claude the artifact database is used instead. */
(function () {
  'use strict';
  if (window.claude && window.claude.use) return;
  var CFG = window.NOTES_CLOUD;
  if (!CFG || !window.supabase || !window.crypto || !crypto.subtle) return;
  var sb = window.supabase.createClient(CFG.url, CFG.key, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false, storageKey: 'notes-auth' } });
  var key = null, uid = null, ready = null;
  var b64e = function (u8) { var s = ''; for (var i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s); };
  var b64d = function (s) { var b = atob(s), u = new Uint8Array(b.length); for (var i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; };
  async function derive(pass, salt) {
    var km = await crypto.subtle.importKey('raw', new TextEncoder().encode(String(pass).normalize('NFKC')), 'PBKDF2', false, ['deriveKey']);
    return crypto.subtle.deriveKey({ name: 'PBKDF2', salt: salt, iterations: 600000, hash: 'SHA-256' }, km, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  }
  async function enc(str) { var iv = crypto.getRandomValues(new Uint8Array(12)); var ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: iv }, key, new TextEncoder().encode(str))); var o = new Uint8Array(12 + ct.length); o.set(iv, 0); o.set(ct, 12); return b64e(o); }
  async function dec(s) { var u = b64d(s); return new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: u.subarray(0, 12) }, key, u.subarray(12))); }
  /* the unlocked key is cached by the Notes app in this browser (same site), so a device that already unlocked Notes needs nothing */
  function kdb() { return new Promise(function (res) { try { var r = indexedDB.open('notes-keys-v1', 1); r.onupgradeneeded = function () { r.result.createObjectStore('k'); }; r.onsuccess = function () { res(r.result); }; r.onerror = function () { res(null); }; } catch (e) { res(null); } }); }
  async function keyGet() { var d = await kdb(); if (!d) return null; return new Promise(function (res) { try { var q = d.transaction('k').objectStore('k').get('main'); q.onsuccess = function () { res(q.result || null); }; q.onerror = function () { res(null); }; } catch (e) { res(null); } }); }
  async function keySet(v) { var d = await kdb(); if (!d) return; return new Promise(function (res) { try { var t = d.transaction('k', 'readwrite'); t.objectStore('k').put(v, 'main'); t.oncomplete = t.onerror = t.onabort = function () { res(); }; } catch (e) { res(); } }); }

  var css = document.createElement('style');
  css.textContent = '.gg{position:fixed;inset:0;z-index:100000;display:flex;align-items:center;justify-content:center;padding:20px;background:rgba(0,0,0,.55);-webkit-backdrop-filter:blur(14px);backdrop-filter:blur(14px);font:16px/1.4 -apple-system,BlinkMacSystemFont,"SF Pro Text",system-ui,sans-serif}' +
    '.gg form{width:min(100%,380px);box-sizing:border-box;padding:24px;border-radius:22px;background:#232326;color:#f2f2f4;box-shadow:0 20px 60px rgba(0,0,0,.5)}' +
    '.gg h2{margin:0 0 6px;font-size:21px}.gg p{margin:0 0 16px;color:#a1a1a6;font-size:14px}.gg label{display:block;margin:0 0 10px;font-size:13px;color:#a1a1a6}' +
    '.gg input{display:block;width:100%;box-sizing:border-box;margin-top:4px;padding:12px;font:16px inherit;border:0;border-radius:12px;background:#1b1b1d;color:#f2f2f4;outline:none}' +
    '.gg button{width:100%;margin-top:6px;padding:12px;border:0;border-radius:999px;font:600 16px inherit;background:rgba(255,255,255,.16);color:#fff;cursor:pointer}.gg button[disabled]{opacity:.5}' +
    '.gg .e{min-height:20px;margin:2px 0 6px;color:#ff6b6b;font-size:14px}';
  document.head.appendChild(css);
  function form(o) {
    return new Promise(function (resolve) {
      var ov = document.createElement('div'); ov.className = 'gg';
      ov.innerHTML = '<form novalidate><h2></h2><p></p>' + o.fields.map(function (x) { return '<label>' + x.label + '<input name="' + x.name + '" type="' + x.type + '" autocomplete="' + x.ac + '" required></label>'; }).join('') + '<div class="e" role="alert"></div><button type="submit"></button></form>';
      ov.querySelector('h2').textContent = o.title; ov.querySelector('p').textContent = o.text; ov.querySelector('.e').textContent = o.error || ''; ov.querySelector('button').textContent = o.button;
      document.body.appendChild(ov);
      var fm = ov.querySelector('form'); setTimeout(function () { try { fm.querySelector('input').focus(); } catch (e) { } }, 50);
      fm.addEventListener('submit', function (e) {
        e.preventDefault(); var v = {}, er = ov.querySelector('.e'), bt = ov.querySelector('button');
        o.fields.forEach(function (x) { v[x.name] = fm.elements[x.name].value; });
        if (o.fields.some(function (x) { return !v[x.name]; })) { er.textContent = 'Please fill in every field.'; return; }
        bt.disabled = true; resolve({ v: v, close: function () { ov.remove(); }, fail: function (m) { bt.disabled = false; er.textContent = m; } });
      });
    });
  }
  async function boot() {
    var s = (await sb.auth.getSession()).data.session, err = '';
    while (!s) {
      var r = await form({ title: 'Sign in to sync', text: 'Use the same account as your Notes app.', button: 'Sign in', error: err, fields: [{ name: 'email', label: 'Email', type: 'email', ac: 'username' }, { name: 'password', label: 'Password', type: 'password', ac: 'current-password' }] });
      var x = await sb.auth.signInWithPassword({ email: r.v.email.trim(), password: r.v.password });
      if (x.error) { err = /invalid login/i.test(x.error.message) ? 'That email and password do not match.' : x.error.message; r.close(); continue; }
      r.close(); s = x.data.session;
    }
    uid = s.user.id;
    var row = await sb.from('docs').select('data').eq('kind', 'meta').eq('id', 'key').maybeSingle();
    if (row.error) throw row.error;
    if (!row.data) throw new Error('Open the Notes app once first to create your passphrase.');
    var meta = JSON.parse(row.data.data), cached = await keyGet();
    if (cached && cached.uid === uid && cached.salt === meta.salt) { key = cached.key; try { if (await dec(meta.check) === 'notes-ok') return; } catch (e) { } key = null; }
    err = '';
    for (;;) {
      var p = await form({ title: 'Enter your passphrase', text: 'Same passphrase as your Notes app.', button: 'Unlock', error: err, fields: [{ name: 'p', label: 'Passphrase', type: 'password', ac: 'current-password' }] });
      key = await derive(p.v.p, b64d(meta.salt)); var ok = false; try { ok = (await dec(meta.check)) === 'notes-ok'; } catch (e) { }
      if (ok) { await keySet({ key: key, uid: uid, salt: meta.salt }); p.close(); return; }
      key = null; err = 'That passphrase is not right.'; p.close();
    }
  }
  function ref() {
    return {
      get: async function () {
        var r = await sb.from('docs').select('data').eq('kind', 'meta').eq('id', 'gym-planner').maybeSingle();
        if (r.error) throw r.error;
        if (!r.data || !r.data.data) return { exists: false, data: function () { return null; } };
        var d = JSON.parse(await dec(r.data.data)); return { exists: true, data: function () { return d; } };
      },
      set: async function (d) {
        var r = await sb.from('docs').upsert({ owner: uid, kind: 'meta', id: 'gym-planner', rev: 0, gone: false, data: await enc(JSON.stringify(d)), updated_at: new Date().toISOString() }, { onConflict: 'owner,kind,id' });
        if (r.error) throw r.error;
      }
    };
  }
  var db = { doc: function () { return ref(); } };
  /* the planner talks to this small shim exactly as it does to the artifact database */
  window.claude = { use: function (n) {
    if (n === 'user') return Promise.resolve({ id: function () { return ready.then(function () { return uid; }); } });
    if (n === 'db') return Promise.resolve(db);
    return Promise.resolve(null);
  } };
  ready = boot();
  ready.catch(function (e) { console.warn('gym sync', e && e.message); });
})();

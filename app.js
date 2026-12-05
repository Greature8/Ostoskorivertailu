(function () {
  const showErr = m => { const e = document.getElementById('boot-status'); if (e) { e.style.color = '#b91c1c'; e.innerText = m; } };
  if (!window.OKV || !window.OKV.V1 || !window.OKV.Views || typeof React === 'undefined') return showErr(`Tila: React=${typeof React!=='undefined'} core=${!!window.OKV} v1=${!!(window.OKV&&window.OKV.V1)} views=${!!(window.OKV&&window.OKV.Views)}`);

  const { useState, useEffect, useMemo } = React;
  const html = htm.bind(React.createElement);
  const { K, PT, today, eur, sleep, load, chainOf, findMatches, subsets, toB64, callGemini, DEMO_S, DEMO_P, DEMO_L } = window.OKV;
  const { ListTab, CompareTab, LibraryTab, SettingsTab, Modals } = window.OKV.Views;

  function App() {
    const [tab, setTab] = useState('list');
    const [apiKey, setApiKey] = useState(() => localStorage.getItem(K.API) || '');
    const [model, setModel] = useState(() => localStorage.getItem(K.MODEL) || 'gemini-3.5-flash-lite');
    const [stores, setStores] = useState(() => load(K.STORES, DEMO_S));
    const [products, setProducts] = useState(() => load(K.PRODS, DEMO_P));
    const [listText, setListText] = useState(() => localStorage.getItem(K.TEXT) || 'maitoa 2 l, 2 kg perunaa, kahvia');
    const [parsedList, setParsedList] = useState(() => load(K.LIST, DEMO_L));
    const [overrides, setOverrides] = useState(() => load(K.OVR, {}));
    const [settings, setSettings] = useState(() => load(K.SET, { maxStores: 2, radiusKm: 3, staleDays: 14 }));
    const [busy, setBusy] = useState(''); const [err, setErr] = useState(''); const [info, setInfo] = useState('');
    const [reparse, setReparse] = useState(null); const [extra, setExtra] = useState('');
    const [swap, setSwap] = useState(null); const [editP, setEditP] = useState(null);
    const [libQ, setLibQ] = useState(''); const [webQ, setWebQ] = useState(''); const [webRes, setWebRes] = useState([]);
    const [manual, setManual] = useState(false);

    useEffect(() => { try { localStorage.setItem(K.API, apiKey); localStorage.setItem(K.MODEL, model); localStorage.setItem(K.STORES, JSON.stringify(stores)); localStorage.setItem(K.PRODS, JSON.stringify(products)); localStorage.setItem(K.TEXT, listText); localStorage.setItem(K.LIST, JSON.stringify(parsedList)); localStorage.setItem(K.OVR, JSON.stringify(overrides)); localStorage.setItem(K.SET, JSON.stringify(settings)); } catch {} }, [apiKey, model, stores, products, listText, parsedList, overrides, settings]);

    const selStores = useMemo(() => stores.filter(s => s.selected), [stores]);
    const selIds = useMemo(() => new Set(selStores.map(s => s.id)), [selStores]);

    const cmp = useMemo(() => {
      if (!parsedList.length || !selStores.length) return { rows: [], singles: [], bestSingle: null, opt: null, save: null };
      const rows = parsedList.map(item => {
        const all = findMatches(item, products, selIds), byStore = {};
        selStores.forEach(st => {
          const m = all.filter(x => x.product.storeId === st.id);
          if (!m.length) { byStore[st.id] = null; return; }
          const ov = overrides[item.id]?.[st.id];
          byStore[st.id] = (ov && m.find(x => x.product.id === ov)) || m[0];
        });
        const av = Object.values(byStore).filter(Boolean).sort((a, b) => a.matchTier !== b.matchTier ? a.matchTier - b.matchTier : a.metrics.unitPrice - b.metrics.unitPrice);
        return { item, all, byStore, best: av[0] || null };
      });
      const singles = selStores.map(store => {
        let cost = 0; const miss = [], lines = [];
        rows.forEach(r => { const e = r.byStore[store.id]; if (!e) miss.push(r.item); else { cost += e.metrics.packCost; lines.push({ item: r.item, entry: e }); } });
        return { store, ok: !miss.length, miss, cost, lines };
      }).sort((a, b) => (a.ok !== b.ok ? (a.ok ? -1 : 1) : a.cost - b.cost));
      const bestSingle = singles.find(s => s.ok) || null;
      let opt = null;
      subsets(selStores.map(s => s.id), Math.min(Math.max(1, settings.maxStores || 2), selStores.length)).forEach(sub => {
        let cost = 0, ok = true; const bbs = {}; sub.forEach(id => bbs[id] = []);
        for (const r of rows) {
          const c = sub.map(id => r.byStore[id]).filter(Boolean).sort((a, b) => a.matchTier !== b.matchTier ? a.matchTier - b.matchTier : a.metrics.unitPrice - b.metrics.unitPrice);
          if (!c.length) { ok = false; break; }
          cost += c[0].metrics.packCost; bbs[c[0].product.storeId].push({ item: r.item, entry: c[0] });
        }
        if (ok) {
          const used = sub.filter(id => bbs[id].length);
          if (!opt || cost < opt.cost || (Math.abs(cost - opt.cost) < 0.001 && used.length < opt.used.length)) opt = { used, bbs, cost };
        }
      });
      return { rows, singles, bestSingle, opt, save: (opt && bestSingle) ? bestSingle.cost - opt.cost : null };
    }, [parsedList, products, selStores, selIds, overrides, settings.maxStores]);

    async function parseList() {
      if (!listText.trim()) return; setErr(''); setInfo(''); setBusy('Gemini tulkitsee kauppalistaa...');
      try {
        const lib = products.slice(0, 250).map(p => ({ id: p.id, name: p.name, brand: p.brand || '', size: `${p.packCount > 1 ? p.packCount + 'x' : ''}${p.singleSize}${p.unit}`, storeId: p.storeId }));
        const sys = `Pura suomenkielinen kauppalista JSON:ksi: { "items": [ { "id": "item_1", "rawText": "...", "name": "...", "quantity": 1, "unit": "kg"|"g"|"l"|"dl"|"ml"|"kpl", "searchKeywords": ["..."], "matchedProductIds": ["..."], "ambiguous": false, "clarificationQuestion": "" } ] }.`;
        const r = await callGemini({ apiKey, model, sys, parts: [{ text: `Lista:\n${listText}\n\nKirjasto:\n${JSON.stringify(lib)}` }], onStatus: setBusy });
        setParsedList(r.parsed.items || []); setOverrides({}); setInfo(`Tulkittu ${(r.parsed.items || []).length} tuotetta.`);
      } catch (e) { setErr(e.message); } finally { setBusy(''); }
    }

    async function doReparse(e) {
      e.preventDefault(); if (!reparse || !extra.trim()) return; setErr(''); setBusy('Tarkennetaan riviä...');
      try {
        const lib = products.slice(0, 250).map(p => ({ id: p.id, name: p.name, brand: p.brand || '', storeId: p.storeId }));
        const sys = `Tarkenna riviä lisätiedolla. Palauta JSON: { "name": "...", "quantity": numero, "unit": "kg"|"g"|"l"|"dl"|"ml"|"kpl", "searchKeywords": ["..."], "matchedProductIds": ["..."], "ambiguous": false, "clarificationQuestion": "" }`;
        const r = await callGemini({ apiKey, model, sys, parts: [{ text: `Rivi: ${JSON.stringify(reparse)}\nLisätieto: "${extra}"\nKirjasto: ${JSON.stringify(lib)}` }], onStatus: setBusy });
        setParsedList(prev => prev.map(x => x.id === reparse.id ? { ...x, ...r.parsed } : x));
        setReparse(null); setExtra(''); setInfo('Rivi päivitetty.');
      } catch (e) { setErr(e.message); } finally { setBusy(''); }
    }

    async function uploadFiles(e) {
      const files = Array.from(e.target.files || []); if (!files.length) return; e.target.value = ''; setErr(''); setInfo('');
      let added = 0, stList = [...stores];
      for (let i = 0; i < files.length; i++) {
        const f = files[i]; setBusy(`Luetaan ${i + 1}/${files.length}: ${f.name}...`);
        try {
          const b64 = await toB64(f), mime = f.type || (/\.pdf$/i.test(f.name) ? 'application/pdf' : 'image/jpeg');
          const sys = `Lue suomalainen kuitti/ostoskorikuva. Palauta JSON: { "storeName": "...", "chain": "K-Ryhmä"|"S-Ryhmä"|"Lidl"|"Muu", "sourceType": "screenshot"|"receipt", "date": "${today()}", "items": [ { "name": "selkeä nimi suomeksi", "brand": "", "price": numero, "packCount": 1, "singleSize": numero, "unit": "kg"|"g"|"l"|"dl"|"ml"|"kpl", "isLoose": boolean, "reportedUnitPrice": numero_tai_null, "priceType": "normal"|"offer"|"k_plussa"|"s_bonus"|"lidl_plus" } ] }.
TÄRKEÄÄ:
- Poimi YHDEN myyntipakkauksen hinta ("price"), älä kertaostoksen rivisummaa! Jos kuitissa on ostettu "3 x 0,99 = 2,97" tai korissa määrä 3, palauta price: 0.99 ja packCount: 1.
- packCount > 1 VAIN jos itse kaupan pakkaus on monipakkaus (esim. 6-pack 6x0,33 l).
- Jos tuote on punnittu irtotuote (esim. 0,784 kg x 1,99 €/kg = 1,56), aseta isLoose: true, packCount: 1, singleSize: 1, unit: "kg", price: 1.99 (kilohinta, EI ostetun pussin hinta 1,56!) ja reportedUnitPrice: 1.99.
- Poimi aina vertailuhinta (reportedUnitPrice €/kg, €/l tai €/kpl), jos se näkyy. Yhdistä alennukset ja jätä pantit/kassit pois.`;
          const r = await callGemini({ apiKey, model, sys, parts: [{ inlineData: { mimeType: mime, data: b64 } }, { text: `Tiedosto ${f.name}. Kaupat: ${stList.map(s => s.name).join(', ')}` }], onStatus: m => setBusy(`${i + 1}/${files.length}: ${m}`) });
          const p = r.parsed, sName = p.storeName || 'Tuntematon kauppa', ch = p.chain || chainOf(sName);
          let st = stList.find(s => s.name.toLowerCase() === sName.toLowerCase()) || (ch !== 'Muu' && (stList.find(s => s.selected && !s.isDemo && s.chain === ch) || stList.find(s => !s.isDemo && s.chain === ch)));
          if (!st) { st = { id: 'store_' + Date.now() + '_' + i, name: sName, chain: ch, distanceKm: null, selected: true }; stList.push(st); }
          const np = (p.items || []).map((it, idx) => {
            let price = Number(it.price) || 0, packCount = Number(it.packCount) || 1, singleSize = Number(it.singleSize) || 1;
            const unit = it.unit || 'kpl', isLoose = Boolean(it.isLoose), rep = it.reportedUnitPrice ? Number(it.reportedUnitPrice) : null;
            if (isLoose) {
              if (rep && rep > 0) { price = rep; singleSize = 1; }
              else if (singleSize > 0 && singleSize !== 1) { price = Number((price / singleSize).toFixed(2)); singleSize = 1; }
              packCount = 1;
            }
            return { id: `prod_${Date.now()}_${i}_${idx}`, storeId: st.id, name: it.name || 'Tuote', brand: it.brand || '', price, packCount, singleSize, unit, isLoose, reportedUnitPrice: rep, priceType: PT[it.priceType] ? it.priceType : 'normal', priceDate: p.date || today(), sourceType: p.sourceType || (mime === 'application/pdf' ? 'receipt' : 'screenshot'), uncertain: false };
          }).filter(x => x.price > 0);
          setProducts(prev => [...np, ...prev]); added += np.length;
          if (i < files.length - 1) await sleep(600);
        } catch (ex) { setErr(`Virhe (${f.name}): ${ex.message}`); }
      }
      setStores(stList); setBusy(''); if (added) setInfo(`Lisättiin ${added} tuotehintaa.`);
    }

    async function webSearch(e) {
      e.preventDefault(); if (!webQ.trim()) return; setErr(''); setBusy('Haetaan hintoja verkosta...');
      try {
        const sys = `Etsi suomalaisten kauppojen hintoja. Palauta VAIN JSON: { "results": [ { "name": "...", "brand": "", "storeChain": "K-Ryhmä"|"S-Ryhmä"|"Lidl", "price": numero, "packCount": 1, "singleSize": numero, "unit": "kg"|"g"|"l"|"ml"|"kpl", "priceType": "normal"|"offer"|"k_plussa"|"s_bonus"|"lidl_plus", "uncertain": boolean, "sourceNote": "" } ] }`;
        const r = await callGemini({ apiKey, model, sys, parts: [{ text: `Hae hinta kaupoista (${selStores.map(s => s.name).join(', ')}) tuotteelle: "${webQ}"` }], search: true });
        setWebRes(r.parsed.results || []);
      } catch (ex) { setErr(ex.message); } finally { setBusy(''); }
    }

    function findGPS() {
      if (!navigator.geolocation) return setErr('Selain ei tue GPS-sijaintia.');
      setErr(''); setBusy('Haetaan GPS-sijaintia...');
      const URLS = [
        'https://overpass.private.coffee/api/interpreter',
        'https://z.overpass-api.de/api/interpreter',
        'https://overpass-api.de/api/interpreter',
        'https://maps.mail.ru/osm/tools/overpass/api/interpreter',
      ];
      navigator.geolocation.getCurrentPosition(async pos => {
        try {
          const { latitude: lat, longitude: lon } = pos.coords, rad = Math.round((settings.radiusKm || 3) * 1000);
          const q = `[out:json][timeout:12];(node["shop"~"supermarket|convenience"](around:${rad},${lat},${lon});way["shop"~"supermarket|convenience"](around:${rad},${lat},${lon}););out center;`;
          let d = null;
          for (let i = 0; i < URLS.length; i++) {
            setBusy(`Haetaan lähikauppoja (${i + 1}/${URLS.length})...`);
            try {
              const ac = new AbortController(), t = setTimeout(() => ac.abort(), 10000);
              const resp = await fetch(URLS[i], { method: 'POST', body: 'data=' + encodeURIComponent(q), signal: ac.signal });
              clearTimeout(t);
              if (!resp.ok) continue;
              const j = await resp.json();
              if (j && Array.isArray(j.elements)) { d = j; break; }
            } catch {}
          }
          if (!d) throw new Error('Karttapalvelimet ovat nyt tilapäisesti ruuhkautuneet (502/timeout). Kokeile hetken päästä tai pienennä sädettä.');
          const seen = new Set(), found = [];
          d.elements.forEach(el => {
            const name = el.tags?.name, lt = el.lat || el.center?.lat, ln = el.lon || el.center?.lon;
            if (!name || !lt || !ln || seen.has(name.toLowerCase())) return;
            seen.add(name.toLowerCase());
            const R = 6371, dL = (lt - lat) * Math.PI / 180, dO = (ln - lon) * Math.PI / 180;
            const km = R * 2 * Math.atan2(Math.sqrt(Math.sin(dL / 2) ** 2 + Math.cos(lat * Math.PI / 180) * Math.cos(lt * Math.PI / 180) * Math.sin(dO / 2) ** 2), Math.sqrt(1 - (Math.sin(dL / 2) ** 2 + Math.cos(lat * Math.PI / 180) * Math.cos(lt * Math.PI / 180) * Math.sin(dO / 2) ** 2)));
            found.push({ id: `osm_${el.id}`, name, chain: chainOf(name), distanceKm: Number(km.toFixed(2)), selected: true });
          });
          found.sort((a, b) => a.distanceKm - b.distanceKm);
          if (!found.length) setInfo('Alueelta ei löytynyt kauppoja.');
          else {
            const hasProds = new Set(products.filter(p => !/^p\d+$/.test(p.id)).map(p => p.storeId));
            setStores(prev => {
              const kept = prev.filter(s => hasProds.has(s.id) && !s.isDemo), kNames = new Set(kept.map(s => s.name.toLowerCase()));
              return [...kept, ...found.filter(f => !kNames.has(f.name.toLowerCase()))].sort((a, b) => (a.distanceKm ?? 999) - (b.distanceKm ?? 999));
            });
            setInfo(`Löydettiin ${found.length} lähikauppaa.`);
          }
        } catch (ex) { setErr(ex.message); } finally { setBusy(''); }
      }, ex => { setBusy(''); setErr('GPS-virhe: ' + ex.message); }, { enableHighAccuracy: true, timeout: 12000 });
    }

    async function testApi() {
      setErr(''); setBusy('Testataan...');
      try { const r = await callGemini({ apiKey, model, sys: 'Vastaa lyhyesti.', parts: [{ text: 'Sano: OK' }], json: false, onStatus: setBusy }); setInfo(`✓ Toimii (${r.usedModel})`); }
      catch (e) { setErr(e.message); } finally { setBusy(''); }
    }

    return html`<div className="max-w-lg mx-auto min-h-screen flex flex-col">
      <header className="sticky top-0 z-20 bg-white/90 backdrop-blur border-b border-slate-200 px-4 py-3 flex items-center justify-between">
        <div><h1 className="text-lg font-extrabold text-slate-900">🛒 Ostoskorivertailu</h1><p className="text-[11px] text-slate-500">${selStores.length} kauppaa · ${products.length} hintaa</p></div>
        ${cmp.opt && html`<button onClick=${() => setTab('compare')} className="bg-emerald-100 text-emerald-800 text-xs font-bold px-3 py-1.5 rounded-full">Paras: ${eur(cmp.opt.cost)}</button>`}
      </header>
      <main className="flex-1 p-4 space-y-3">
        ${busy && html`<div className="bg-blue-50 border border-blue-200 text-blue-800 text-xs font-semibold p-3 rounded-xl animate-pulse">⏳ ${busy}</div>`}
        ${err && html`<div className="bg-rose-50 border border-rose-200 text-rose-800 text-xs p-3 rounded-xl flex justify-between gap-2"><span>⚠ ${err}</span><button onClick=${() => setErr('')}>✕</button></div>`}
        ${info && html`<div className="bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs p-3 rounded-xl flex justify-between gap-2"><span>✓ ${info}</span><button onClick=${() => setInfo('')}>✕</button></div>`}
        ${tab === 'list' && html`<${ListTab} listText=${listText} setListText=${setListText} parseList=${parseList} setTab=${setTab} parsedList=${parsedList} setParsedList=${setParsedList} setReparse=${setReparse} setExtra=${setExtra} products=${products} selIds=${selIds} />`}
        ${tab === 'compare' && html`<${CompareTab} products=${products} selIds=${selIds} selStores=${selStores} stores=${stores} settings=${settings} cmp=${cmp} setSwap=${setSwap} parsedList=${parsedList} />`}
        ${tab === 'library' && html`<${LibraryTab} uploadFiles=${uploadFiles} webSearch=${webSearch} webQ=${webQ} setWebQ=${setWebQ} webRes=${webRes} stores=${stores} selStores=${selStores} setProducts=${setProducts} setInfo=${setInfo} products=${products} manual=${manual} setManual=${setManual} libQ=${libQ} setLibQ=${setLibQ} setEditP=${setEditP} settings=${settings} />`}
        ${tab === 'settings' && html`<${SettingsTab} settings=${settings} setSettings=${setSettings} selStores=${selStores} findGPS=${findGPS} stores=${stores} setStores=${setStores} products=${products} setProducts=${setProducts} apiKey=${apiKey} setApiKey=${setApiKey} model=${model} setModel=${setModel} testApi=${testApi} setListText=${setListText} setParsedList=${setParsedList} setInfo=${setInfo} setErr=${setErr} listText=${listText} parsedList=${parsedList} />`}
      </main>
      <${Modals} reparse=${reparse} setReparse=${setReparse} doReparse=${doReparse} extra=${extra} setExtra=${setExtra} editP=${editP} setEditP=${setEditP} setProducts=${setProducts} setInfo=${setInfo} stores=${stores} swap=${swap} setSwap=${setSwap} products=${products} selIds=${selIds} overrides=${overrides} setOverrides=${setOverrides} settings=${settings} />
      <nav className="fixed bottom-0 left-0 right-0 z-30 bg-white border-t safe-bottom"><div className="max-w-lg mx-auto grid grid-cols-4 text-center">
        ${[['list','📝','Lista'],['compare','⚖️','Vertailu'],['library','🧾','Hintadata'],['settings','⚙️','Kaupat']].map(([id, ic, lb]) => html`<button key=${id} onClick=${() => setTab(id)} className=${`py-2.5 flex flex-col items-center text-xs font-semibold ${tab === id ? 'text-emerald-700' : 'text-slate-500'}`}><span className="text-lg leading-none mb-1">${ic}</span><span>${lb}</span></button>`)}
      </div></nav>
    </div>`;
  }

  try { ReactDOM.createRoot(document.getElementById('root')).render(html`<${App} />`); } catch (e) { showErr('Käynnistysvirhe: ' + e.message); }
})();

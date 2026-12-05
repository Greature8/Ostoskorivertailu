(function () {
  const K = { API: 'okv_gemini_api_key', MODEL: 'okv_gemini_model', STORES: 'okv_stores', PRODS: 'okv_products', TEXT: 'okv_list_text', LIST: 'okv_parsed_list', OVR: 'okv_overrides', SET: 'okv_settings' };
  const PT = {
    normal: { l: 'Normaali', c: 'bg-slate-100 text-slate-700' },
    offer: { l: 'Tarjous', c: 'bg-rose-100 text-rose-700' },
    k_plussa: { l: 'K-Plussa', c: 'bg-orange-100 text-orange-800' },
    s_bonus: { l: 'S-Bonus', c: 'bg-emerald-100 text-emerald-800' },
    lidl_plus: { l: 'Lidl Plus', c: 'bg-blue-100 text-blue-800' },
  };
  const CC = { 'K-Ryhmä': 'bg-orange-500 text-white', 'S-Ryhmä': 'bg-emerald-600 text-white', 'Lidl': 'bg-blue-700 text-white', 'Muu': 'bg-slate-600 text-white' };
  const CARD = 'bg-white rounded-2xl p-4 shadow-sm border border-slate-200';
  const today = () => new Date().toISOString().slice(0, 10);
  const ageDays = d => d ? Math.max(0, Math.round((new Date(today()) - new Date(d)) / 86400000)) : 999;
  const eur = v => (v == null || Number.isNaN(v)) ? '–' : v.toFixed(2).replace('.', ',') + ' €';
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) || d; } catch { return d; } };

  function chainOf(name) {
    const s = (name || '').toLowerCase();
    if (/k-market|k-supermarket|k-citymarket|k-ruoka|^k /.test(s)) return 'K-Ryhmä';
    if (/prisma|s-market|alepa|sale|sokos|s-ostos/.test(s)) return 'S-Ryhmä';
    return s.includes('lidl') ? 'Lidl' : 'Muu';
  }

  function toBase(sz, uRaw) {
    const u = (uRaw || 'kpl').toLowerCase().trim(), n = Number(sz) || 1;
    if (u === 'g' || u === 'gr') return { v: n / 1000, u: 'kg' };
    if (u === 'kg') return { v: n, u: 'kg' };
    if (u === 'ml') return { v: n / 1000, u: 'l' };
    if (u === 'cl') return { v: n / 100, u: 'l' };
    if (u === 'dl') return { v: n / 10, u: 'l' };
    if (/^(l|ltr|litra|litraa)$/.test(u)) return { v: n, u: 'l' };
    return { v: n, u: 'kpl' };
  }

  function prodStats(p) {
    const base = toBase(p.singleSize || 1, p.unit), total = (Number(p.packCount) || 1) * base.v;
    const unitPrice = total > 0 ? Number(p.price) / total : Number(p.price);
    const mismatch = p.reportedUnitPrice > 0 && Math.abs(unitPrice - p.reportedUnitPrice) / p.reportedUnitPrice > 0.12;
    return { baseUnit: base.u, totalBaseSize: total, unitPrice, unitPriceMismatch: mismatch };
  }

  function itemMetrics(item, p) {
    const need = toBase(item.quantity || 1, item.unit || 'kpl'), ps = prodStats(p);
    let packs = 1, cost = Number(p.price), amt = ps.totalBaseSize;
    if (need.u === ps.baseUnit) {
      if (p.isLoose) { packs = need.v; cost = need.v * ps.unitPrice; amt = need.v; }
      else { packs = Math.max(1, Math.ceil(need.v / ps.totalBaseSize)); cost = packs * Number(p.price); amt = packs * ps.totalBaseSize; }
    }
    const isOversize = !p.isLoose && need.u === ps.baseUnit && need.v > 0 && (amt / need.v) >= 1.5 && (amt - need.v) >= (ps.baseUnit === 'kpl' ? 2 : 0.35);
    return { ...ps, packsNeeded: packs, packCost: cost, purchasedBaseAmount: amt, isOversize };
  }

  const SUF = ['eita','eitä','oita','öitä','ujen','jen','den','ten','ssa','ssä','sta','stä','lla','llä','lta','ltä','lle','ksi','tta','ttä','na','nä','ja','jä','aa','ää','ea','eä','ia','iä','in','en','an','än','on','ön','un','yn','a','ä','n','t'];
  function normTok(raw) {
    let w = (raw || '').toLowerCase().replace(/[^a-zåäö0-9]/g, '');
    if (w.length <= 2) return w;
    for (const s of SUF) { if (w.endsWith(s) && w.length - s.length >= 3) { w = w.slice(0, -s.length); break; } }
    return w.replace(/([kptnls])\1/g, '$1').replace(/d/g, 't');
  }
  const toks = s => (s || '').toLowerCase().replace(/[^a-zåäö0-9]+/g, ' ').trim().split(/\s+/).filter(w => w.length >= 2);
  function triDice(a, b) {
    if (a.length < 4 || b.length < 4) return a === b ? 1 : 0;
    const s = new Set(); for (let i = 0; i <= a.length - 3; i++) s.add(a.slice(i, i + 3));
    let h = 0; for (let i = 0; i <= b.length - 3; i++) if (s.has(b.slice(i, i + 3))) h++;
    return (2 * h) / (s.size + b.length - 2);
  }

  function wordSim(qt, qOrig, pNorm, pTok) {
    let best = 0;
    pNorm.forEach((pt, j) => {
      if (pt === qt || pTok[j] === qOrig) best = Math.max(best, 1.0);
      else if (qt.length >= 3 && pt.endsWith(qt)) best = Math.max(best, 0.92); // esim. kevytmaito / paistijauheliha
      else if (pt.length >= 5 && qt.startsWith(pt)) best = Math.max(best, 0.85); // kuittilyhenne esim. jauhel -> jauheliha
      else if (qt.length >= 5 && pt.length >= 5 && triDice(qt, pt) >= 0.72) best = Math.max(best, 0.78);
    });
    return best;
  }

  function matchScore(item, p) {
    const pRaw = `${p.name} ${p.brand || ''}`.toLowerCase(), pTok = toks(pRaw), pNorm = pTok.map(normTok);
    const qTok = toks(item.name), qNorm = qTok.map(normTok).filter(t => t.length >= 2);
    const ai = Array.isArray(item.matchedProductIds) && item.matchedProductIds.includes(p.id);

    let hits = 0, headHit = false, score = 0;
    qNorm.forEach((qt, i) => {
      const s = wordSim(qt, qTok[i], pNorm, pTok);
      if (s >= 0.78) { hits++; if (i === qNorm.length - 1) headHit = true; }
      score += s;
    });

    // Hakusanat saavat täsmätä vain jos kaikki hakusanan osat osuvat (ei pelkkää yleissanaa)
    let kwFull = false;
    (item.searchKeywords || []).map(k => k.toLowerCase()).filter(k => k.length >= 3).forEach(kw => {
      const kn = toks(kw).map(normTok);
      if (qNorm.length <= 1 && pRaw.includes(kw)) kwFull = true;
      else if (kn.length >= 2 && kn.every(k => pNorm.some(pt => pt === k || pt.endsWith(k)))) kwFull = true;
    });

    if (ai) return { tier: 1, reason: 'AI', rel: 20 + score };
    if ((qNorm.length > 0 && hits >= qNorm.length) || kwFull) return { tier: 1, reason: 'Tarkka', rel: 10 + score };
    // Läheinen osuma vain jos monisanaisen haun pääsana (viimeinen sana, esim. jauheliha) osui suoraan
    if (qNorm.length >= 2 && headHit && hits >= 1) return { tier: 2, reason: 'Läheinen', rel: score };
    return null;
  }

  function findMatches(item, prods, storeIds) {
    const out = [];
    for (const p of prods) {
      if (storeIds && !storeIds.has(p.storeId)) continue;
      const m = matchScore(item, p);
      if (m) out.push({ product: p, metrics: itemMetrics(item, p), matchTier: m.tier, reason: m.reason, rel: m.rel });
    }
    return out.sort((a, b) => a.matchTier !== b.matchTier ? a.matchTier - b.matchTier : a.metrics.unitPrice - b.metrics.unitPrice);
  }

  function subsets(arr, maxK) {
    const res = [];
    (function bt(i, cur) {
      if (cur.length) res.push([...cur]);
      if (cur.length === maxK) return;
      for (let j = i; j < arr.length; j++) { cur.push(arr[j]); bt(j + 1, cur); cur.pop(); }
    })(0, []);
    return res;
  }

  const toB64 = f => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result.split(',')[1]); r.onerror = rej; r.readAsDataURL(f); });
  const parseJson = txt => {
    const c = txt.replace(/```json\s*/gi, '').replace(/```\s*/g, '').trim();
    try { return JSON.parse(c); } catch { const m = c.match(/(\{[\s\S]*\}|\[[\s\S]*\])/); if (m) return JSON.parse(m[1]); throw new Error('JSON-jäsennys epäonnistui.'); }
  };

  async function callGemini({ apiKey, model, sys, parts, json = true, search = false, onStatus }) {
    if (!apiKey) throw new Error('Lisää Gemini API -avain Kaupat-välilehdeltä.');
    const list = model === 'gemini-3.5-flash-lite' ? [model] : [model, 'gemini-3.5-flash-lite'];
    let lastErr;
    for (const m of list) {
      for (let a = 0; a < 2; a++) {
        const body = { systemInstruction: { parts: [{ text: sys }] }, contents: [{ role: 'user', parts }] };
        if (search) body.tools = [{ google_search: {} }]; else if (json) body.generationConfig = { responseMimeType: 'application/json' };
        const resp = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${m}:generateContent?key=${encodeURIComponent(apiKey)}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
        const data = await resp.json();
        if (resp.ok) {
          const txt = (data.candidates?.[0]?.content?.parts || []).map(p => p.text || '').join('\n');
          return { parsed: json ? parseJson(txt) : txt, rawText: txt, usedModel: m };
        }
        const msg = data?.error?.message || `Virhe (${resp.status})`;
        lastErr = new Error(msg);
        if (resp.status === 503 || resp.status === 429 || /high demand/i.test(msg)) {
          if (onStatus) onStatus(`Ruuhkaa (${m}), yritetään uudelleen...`);
          await sleep(2200); continue;
        }
        throw lastErr;
      }
    }
    throw lastErr;
  }

  const DEMO_S = [
    { id: 'store_k', name: 'K-Supermarket Kamppi (esimerkki)', chain: 'K-Ryhmä', distanceKm: 0.4, selected: true, isDemo: true },
    { id: 'store_s', name: 'S-market Sokos (esimerkki)', chain: 'S-Ryhmä', distanceKm: 0.6, selected: true, isDemo: true },
    { id: 'store_lidl', name: 'Lidl Graniittitalo (esimerkki)', chain: 'Lidl', distanceKm: 0.8, selected: true, isDemo: true },
  ];
  const DEMO_P = [
    { id: 'p1', storeId: 'store_k', name: 'K-Menu Kevytmaito', brand: 'K-Menu', price: 0.99, packCount: 1, singleSize: 1, unit: 'l', isLoose: false, reportedUnitPrice: 0.99, priceType: 'normal', priceDate: today(), sourceType: 'screenshot' },
    { id: 'p3', storeId: 'store_s', name: 'Kotimaista Kevytmaito', brand: 'Kotimaista', price: 0.95, packCount: 1, singleSize: 1, unit: 'l', isLoose: false, reportedUnitPrice: 0.95, priceType: 'normal', priceDate: today(), sourceType: 'screenshot' },
    { id: 'p5', storeId: 'store_lidl', name: 'Milbona Kevytmaito', brand: 'Milbona', price: 0.89, packCount: 1, singleSize: 1, unit: 'l', isLoose: false, reportedUnitPrice: 0.89, priceType: 'normal', priceDate: '2026-11-10', sourceType: 'receipt' },
    { id: 'p6', storeId: 'store_k', name: 'Pirkka Yleisperuna pussi', brand: 'Pirkka', price: 2.39, packCount: 1, singleSize: 2, unit: 'kg', isLoose: false, reportedUnitPrice: 1.20, priceType: 'normal', priceDate: today(), sourceType: 'screenshot' },
    { id: 'p7', storeId: 'store_s', name: 'Kotimaista Yleisperuna 5 kg säkki', brand: 'Kotimaista', price: 4.50, packCount: 1, singleSize: 5, unit: 'kg', isLoose: false, reportedUnitPrice: 0.90, priceType: 'offer', priceDate: today(), sourceType: 'screenshot' },
    { id: 'p9', storeId: 'store_lidl', name: 'Suomalainen Peruna 2 kg', brand: 'Lidl', price: 1.99, packCount: 1, singleSize: 2, unit: 'kg', isLoose: false, reportedUnitPrice: 1.00, priceType: 'lidl_plus', priceDate: today(), sourceType: 'receipt' },
    { id: 'p10', storeId: 'store_k', name: 'Juhla Mokka suodatinkahvi', brand: 'Paulig', price: 4.99, packCount: 1, singleSize: 500, unit: 'g', isLoose: false, reportedUnitPrice: 9.98, priceType: 'k_plussa', priceDate: today(), sourceType: 'screenshot' },
    { id: 'p11', storeId: 'store_s', name: 'Juhla Mokka suodatinkahvi', brand: 'Paulig', price: 6.29, packCount: 1, singleSize: 500, unit: 'g', isLoose: false, reportedUnitPrice: 12.58, priceType: 'normal', priceDate: today(), sourceType: 'screenshot' },
  ];
  const DEMO_L = [
    { id: 'item_1', rawText: 'maitoa 2 l', name: 'Kevytmaito', quantity: 2, unit: 'l', searchKeywords: ['maito'], matchedProductIds: ['p1', 'p3', 'p5'] },
    { id: 'item_2', rawText: '2 kg perunaa', name: 'Peruna', quantity: 2, unit: 'kg', searchKeywords: ['peruna'], matchedProductIds: ['p6', 'p7', 'p9'] },
    { id: 'item_3', rawText: 'kahvia 1 pkt', name: 'Suodatinkahvi', quantity: 1, unit: 'kpl', searchKeywords: ['kahvi', 'juhla mokka'], matchedProductIds: ['p10', 'p11'] },
  ];

  window.OKV = { K, PT, CC, CARD, today, ageDays, eur, sleep, load, chainOf, prodStats, findMatches, subsets, toB64, callGemini, DEMO_S, DEMO_P, DEMO_L };
})();

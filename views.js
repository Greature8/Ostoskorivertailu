(function () {
  if (!window.OKV || !window.OKV.V1 || typeof htm === 'undefined' || typeof React === 'undefined') return;
  const html = htm.bind(React.createElement);
  const { PT, CARD, today, ageDays, eur, prodStats, findMatches, DEMO_S, DEMO_P, DEMO_L } = window.OKV;
  const { Badges, ListTab, CompareTab } = window.OKV.V1;
  const INP = 'border border-slate-300 rounded-xl px-3 py-2 text-sm';
  const SM = 'border rounded-lg p-2 bg-white';

  function LibraryTab({ uploadFiles, webSearch, webQ, setWebQ, webRes, stores, selStores, setProducts, setInfo, products, manual, setManual, libQ, setLibQ, setEditP, settings }) {
    return html`<div className="space-y-4">
      <div className=${CARD}>
        <h2 className="font-bold">Tuo kuvakaappauksia ja kuitteja</h2>
        <label className="mt-2 flex flex-col items-center border-2 border-dashed border-emerald-400 bg-emerald-50/50 rounded-xl p-4 cursor-pointer">
          <span className="text-sm font-bold text-emerald-800">📷 Valitse kuvat tai PDF-kuitit</span>
          <input type="file" multiple accept="image/*,application/pdf" className="hidden" onChange=${uploadFiles} />
        </label>
      </div>
      <div className=${CARD}>
        <h2 className="font-bold">Hae hintoja verkosta</h2>
        <form onSubmit=${webSearch} className="flex gap-2 mt-2"><input className=${`flex-1 ${INP}`} placeholder="esim. Valio voi 500 g" value=${webQ} onInput=${e => setWebQ(e.target.value)} /><button className="bg-blue-600 text-white font-semibold px-4 rounded-xl text-sm">Hae</button></form>
        ${webRes.map((r, i) => html`<div key=${i} className="mt-2 p-2.5 rounded-xl bg-slate-50 border flex justify-between items-center text-xs">
          <div><strong>${r.name}</strong> (${r.singleSize} ${r.unit}) · ${r.storeChain} · <strong>${eur(Number(r.price))}</strong> ${r.uncertain && html`<span className="bg-amber-100 text-amber-800 px-1 rounded">Epävarma</span>`}</div>
          <button onClick=${() => { const ts = stores.find(s => s.chain === r.storeChain && s.selected) || selStores[0]; if (ts) { setProducts(p => [{ id: 'w_' + Date.now() + i, storeId: ts.id, name: r.name, brand: r.brand || '', price: Number(r.price) || 0, packCount: Number(r.packCount) || 1, singleSize: Number(r.singleSize) || 1, unit: r.unit || 'kpl', isLoose: false, priceType: PT[r.priceType] ? r.priceType : 'normal', priceDate: today(), sourceType: 'web', uncertain: Boolean(r.uncertain) }, ...p]); setInfo('Tallennettu!'); } }} className="bg-emerald-600 text-white px-3 py-1.5 rounded-lg font-semibold">+ Lisää</button>
        </div>`)}
      </div>
      <div className=${CARD}>
        <div className="flex justify-between mb-2"><h2 className="font-bold">Kirjasto (${products.length})</h2><button onClick=${() => setManual(!manual)} className="text-xs font-semibold text-emerald-700">${manual ? 'Sulje' : '+ Lisää käsin'}</button></div>
        ${manual && html`<form onSubmit=${e => { e.preventDefault(); const f = e.target; setProducts(p => [{ id: 'm_' + Date.now(), storeId: f.st.value, name: f.nm.value, brand: '', price: Number(f.pr.value.replace(',', '.')), packCount: Number(f.pc.value) || 1, singleSize: Number(f.sz.value.replace(',', '.')) || 1, unit: f.un.value, isLoose: f.lo.checked, priceType: f.pt.value, priceDate: today(), sourceType: 'manual' }, ...p]); setManual(false); }} className="bg-slate-50 p-3 rounded-xl border mb-3 space-y-2 text-xs">
          <input name="nm" required placeholder="Tuotteen nimi" className=${`w-full ${SM}`} />
          <div className="grid grid-cols-2 gap-2"><select name="st" className=${SM}>${stores.map(s => html`<option key=${s.id} value=${s.id}>${s.name}</option>`)}</select><input name="pr" required placeholder="Hinta €" className=${SM} /></div>
          <div className="grid grid-cols-3 gap-2"><input name="pc" defaultValue="1" type="number" min="1" className=${SM} /><input name="sz" defaultValue="1" className=${SM} /><select name="un" className=${SM}>${['kpl','kg','g','l','ml'].map(u => html`<option key=${u} value=${u}>${u}</option>`)}</select></div>
          <div className="flex justify-between items-center"><select name="pt" className="border rounded-lg p-1.5 bg-white">${Object.entries(PT).map(([k, v]) => html`<option key=${k} value=${k}>${v.l}</option>`)}</select><label><input type="checkbox" name="lo" /> Irto</label><button className="bg-emerald-600 text-white font-bold px-3 py-1.5 rounded-lg">Tallenna</button></div>
        </form>`}
        <input className=${`w-full ${INP} mb-3`} placeholder="Suodata kirjastoa..." value=${libQ} onInput=${e => setLibQ(e.target.value)} />
        <div className="space-y-2 max-h-[55vh] overflow-y-auto">${products.filter(p => !libQ.trim() || p.name.toLowerCase().includes(libQ.toLowerCase())).map(p => {
          const st = stores.find(s => s.id === p.storeId), ps = prodStats(p);
          return html`<div key=${p.id} className=${`p-3 rounded-xl border flex justify-between gap-2 ${ageDays(p.priceDate) > (settings.staleDays || 14) ? 'opacity-60 bg-slate-50' : ''}`}>
            <div className="text-xs"><div className="font-bold text-sm">${p.name}</div><div className="text-slate-600">${st?.name || '?'} · ${p.packCount > 1 ? `${p.packCount}×` : ''}${p.singleSize} ${p.unit}</div><${Badges} p=${p} staleDays=${settings.staleDays} /></div>
            <div className="text-right shrink-0"><div className="font-bold text-sm">${eur(p.price)}</div><div className="text-[11px] text-emerald-700 font-semibold">${eur(ps.unitPrice)}/${ps.baseUnit}</div>
              <div className="flex gap-2 justify-end mt-1"><button onClick=${() => setEditP({ ...p })} className="text-[11px] text-blue-700 font-semibold">Muokkaa</button><button onClick=${() => setProducts(x => x.filter(y => y.id !== p.id))} className="text-[11px] text-rose-600">Poista</button></div>
            </div>
          </div>`;
        })}</div>
      </div>
    </div>`;
  }

  function SettingsTab({ settings, setSettings, selStores, findGPS, stores, setStores, products, setProducts, apiKey, setApiKey, model, setModel, testApi, setListText, setParsedList, setInfo, setErr, listText, parsedList }) {
    return html`<div className="space-y-4">
      <div className=${CARD}>
        <h2 className="font-bold">Lähikaupat & GPS</h2>
        <div className="mt-2 flex justify-between text-xs font-semibold text-slate-600"><span>Säde: ${settings.radiusKm} km</span><span>Valittu: ${selStores.length}</span></div>
        <input type="range" min="0.5" max="15" step="0.5" value=${settings.radiusKm} onInput=${e => setSettings(s => ({ ...s, radiusKm: Number(e.target.value) }))} className="w-full accent-emerald-600 my-1" />
        <button onClick=${findGPS} className="w-full bg-slate-900 text-white font-semibold py-2.5 rounded-xl text-sm">📍 Hae lähikaupat GPS:llä</button>
        <div className="mt-3 space-y-2">${stores.map(st => html`<div key=${st.id} className="flex items-center justify-between p-2.5 rounded-xl border">
          <label className="flex items-center gap-2.5 flex-1"><input type="checkbox" checked=${st.selected} onChange=${() => setStores(p => p.map(x => x.id === st.id ? { ...x, selected: !x.selected } : x))} className="w-5 h-5 accent-emerald-600" />
            <div><div className="font-semibold text-sm">${st.name}</div><div className="text-xs text-slate-500">${st.chain}${st.distanceKm != null ? ` · ${st.distanceKm} km` : ''} · ${products.filter(p => p.storeId === st.id).length} hintaa</div></div>
          </label><button onClick=${() => setStores(p => p.filter(x => x.id !== st.id))} className="text-slate-400 px-2 text-xs">Poista</button>
        </div>`)}</div>
      </div>
      <div className=${`${CARD} space-y-3`}>
        <h2 className="font-bold">Vertailu & Gemini API</h2>
        <div><label className="block text-xs font-semibold mb-1">Max kauppoja jaossa: ${settings.maxStores}</label><input type="range" min="1" max="5" value=${settings.maxStores} onInput=${e => setSettings(s => ({ ...s, maxStores: Number(e.target.value) }))} className="w-full accent-emerald-600" /></div>
        <input type="password" placeholder="Gemini API -avain (AQ....)" value=${apiKey} onInput=${e => setApiKey(e.target.value.trim())} className=${`w-full ${INP}`} />
        <select value=${model} onChange=${e => setModel(e.target.value)} className=${`w-full ${INP} bg-white`}>
          <option value="gemini-3.5-flash-lite">gemini-3.5-flash-lite (suositeltu)</option><option value="gemini-3.8-flash">gemini-3.8-flash (tarkin)</option>
        </select>
        <button onClick=${testApi} className="w-full bg-blue-600 text-white font-semibold py-2.5 rounded-xl text-sm">Testaa API-avain</button>
        <div className="grid grid-cols-2 gap-2 pt-2 border-t text-xs font-semibold">
          <button onClick=${() => { const b = new Blob([JSON.stringify({ stores, products, listText, parsedList, settings })], { type: 'application/json' }); const u = URL.createObjectURL(b); const a = document.createElement('a'); a.href = u; a.download = `ostoskori-${today()}.json`; a.click(); }} className="bg-slate-100 py-2.5 rounded-xl">Vie varmuuskopio</button>
          <label className="bg-slate-100 py-2.5 rounded-xl text-center cursor-pointer">Tuo varmuuskopio<input type="file" accept=".json,application/json" className="hidden" onChange=${e => { const f = e.target.files?.[0]; if (!f) return; const r = new FileReader(); r.onload = () => { try { const d = JSON.parse(r.result); if (d.stores) setStores(d.stores); if (d.products) setProducts(d.products); if (d.listText) setListText(d.listText); if (d.parsedList) setParsedList(d.parsedList); setInfo('Palautettu!'); } catch { setErr('Virheellinen tiedosto'); } }; r.readAsText(f); }} /></label>
          <button onClick=${() => { setStores(DEMO_S); setProducts(DEMO_P); setParsedList(DEMO_L); setListText('maitoa 2 l, 2 kg perunaa, kahvia'); setInfo('Testidata ladattu!'); }} className="bg-slate-100 py-2.5 rounded-xl">Testidata</button>
          <button onClick=${() => { if (confirm('Tyhjennetäänkö hinnat?')) setProducts([]); }} className="bg-rose-50 text-rose-700 py-2.5 rounded-xl">Tyhjennä</button>
        </div>
      </div>
    </div>`;
  }

  function Modals({ reparse, setReparse, doReparse, extra, setExtra, editP, setEditP, setProducts, setInfo, stores, swap, setSwap, products, selIds, overrides, setOverrides, settings }) {
    return html`<div>
      ${reparse && html`<div className="fixed inset-0 z-50 bg-black/50 flex items-end sm:items-center justify-center p-4"><form onSubmit=${doReparse} className="bg-white w-full max-w-md rounded-2xl p-4 space-y-3">
        <h3 className="font-bold">Hae uudelleen: ${reparse.name}</h3>
        <input autoFocus className=${`w-full ${INP}`} placeholder="esim. laktoositon, 1 l" value=${extra} onInput=${e => setExtra(e.target.value)} />
        <div className="flex gap-2"><button type="button" onClick=${() => setReparse(null)} className="flex-1 bg-slate-100 py-2.5 rounded-xl font-semibold text-sm">Peruuta</button><button className="flex-1 bg-blue-600 text-white py-2.5 rounded-xl font-semibold text-sm">Hae</button></div>
      </form></div>`}
      ${editP && html`<div className="fixed inset-0 z-50 bg-black/50 flex items-end sm:items-center justify-center p-4"><form onSubmit=${e => { e.preventDefault(); setProducts(p => p.map(x => x.id === editP.id ? { ...editP, price: Number(String(editP.price).replace(',', '.')) || 0, packCount: Number(editP.packCount) || 1, singleSize: Number(String(editP.singleSize).replace(',', '.')) || 1 } : x)); setEditP(null); setInfo('Päivitetty.'); }} className="bg-white w-full max-w-md rounded-2xl p-4 space-y-2.5 text-xs">
        <h3 className="font-bold text-sm">Muokkaa tuotetta</h3>
        <input required className=${`w-full ${SM}`} value=${editP.name} onInput=${e => setEditP({ ...editP, name: e.target.value })} />
        <div className="grid grid-cols-2 gap-2"><select className=${SM} value=${editP.storeId} onChange=${e => setEditP({ ...editP, storeId: e.target.value })}>${stores.map(s => html`<option key=${s.id} value=${s.id}>${s.name}</option>`)}</select><input required className=${SM} value=${editP.price} onInput=${e => setEditP({ ...editP, price: e.target.value })} /></div>
        <div className="grid grid-cols-3 gap-2"><input type="number" min="1" className=${SM} value=${editP.packCount} onInput=${e => setEditP({ ...editP, packCount: e.target.value })} /><input className=${SM} value=${editP.singleSize} onInput=${e => setEditP({ ...editP, singleSize: e.target.value })} /><select className=${SM} value=${editP.unit} onChange=${e => setEditP({ ...editP, unit: e.target.value })}>${['kpl','kg','g','l','ml'].map(u => html`<option key=${u} value=${u}>${u}</option>`)}</select></div>
        <div className="flex gap-2 pt-2"><button type="button" onClick=${() => setEditP(null)} className="flex-1 bg-slate-100 py-2.5 rounded-xl font-semibold">Peruuta</button><button className="flex-1 bg-emerald-600 text-white py-2.5 rounded-xl font-semibold">Tallenna</button></div>
      </form></div>`}
      ${swap && html`<div className="fixed inset-0 z-50 bg-black/50 flex items-end sm:items-center justify-center p-4"><div className="bg-white w-full max-w-md rounded-2xl p-4 max-h-[80vh] flex flex-col">
        <div className="flex justify-between pb-2 border-b"><div><h3 className="font-bold">Vaihda: ${swap.item.name}</h3><p className="text-xs text-slate-500">Yksikköhintajärjestys</p></div><button onClick=${() => setSwap(null)} className="font-bold text-lg px-2">✕</button></div>
        <div className="overflow-y-auto py-3 space-y-2">${findMatches(swap.item, products, selIds).filter(m => !swap.storeId || m.product.storeId === swap.storeId).map(({ product: p, metrics: m, matchTier }) => {
          const st = stores.find(s => s.id === p.storeId), sel = overrides[swap.item.id]?.[p.storeId] === p.id;
          return html`<button key=${p.id} onClick=${() => { setOverrides(o => ({ ...o, [swap.item.id]: { ...(o[swap.item.id] || {}), [p.storeId]: p.id } })); setSwap(null); }} className=${`w-full text-left p-3 rounded-xl border ${sel ? 'border-emerald-500 bg-emerald-50' : ''}`}>
            <div className="flex justify-between gap-2">
              <div><div className="font-bold text-sm">${p.name} ${matchTier === 2 ? html`<span className="text-[10px] bg-blue-100 text-blue-700 px-1 rounded">≈ Fuzzy</span>` : ''}</div><div className="text-xs text-slate-500">${st?.name} · ${p.packCount > 1 ? `${p.packCount}×` : ''}${p.singleSize} ${p.unit}</div><${Badges} p=${p} staleDays=${settings.staleDays} /></div>
              <div className="text-right shrink-0"><div className="font-extrabold text-sm text-emerald-700">${eur(m.unitPrice)}/${m.baseUnit}</div><div className="text-xs text-slate-600">${eur(m.packCost)}</div></div>
            </div>
          </button>`;
        })}</div>
      </div></div>`}
    </div>`;
  }

  window.OKV.Views = { ListTab, CompareTab, LibraryTab, SettingsTab, Modals };
})();

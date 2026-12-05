(function () {
  if (!window.OKV || typeof htm === 'undefined' || typeof React === 'undefined') return;
  const html = htm.bind(React.createElement);
  const { PT, CC, CARD, today, ageDays, eur, prodStats, findMatches, DEMO_S, DEMO_P, DEMO_L } = window.OKV;

  function Badges({ p, staleDays }) {
    const pt = PT[p.priceType] || PT.normal, age = ageDays(p.priceDate), stale = age > (staleDays || 14);
    const src = p.sourceType === 'screenshot' ? 'Kuvakaappaus' : p.sourceType === 'receipt' ? 'Kuitti' : p.sourceType === 'web' ? 'Verkko' : 'Käsin';
    return html`<div className="flex flex-wrap gap-1 mt-1">
      <span className=${`text-[11px] px-1.5 py-0.5 rounded font-medium ${pt.c}`}>${pt.l}</span>
      <span className=${`text-[11px] px-1.5 py-0.5 rounded ${stale ? 'bg-slate-200 text-slate-500' : 'bg-slate-100 text-slate-600'}`}>${age === 0 ? 'Tänään' : `${age} pv sitten`}</span>
      <span className="text-[11px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-500">${src}</span>
      ${p.uncertain && html`<span className="text-[11px] px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 font-medium">Epävarma</span>`}
    </div>`;
  }

  function ListTab({ listText, setListText, parseList, setTab, parsedList, setParsedList, setReparse, setExtra, products, selIds }) {
    return html`<div className="space-y-4">
      <div className=${CARD}>
        <label className="block text-sm font-semibold mb-2">Kirjoita kauppalista</label>
        <textarea rows="3" className="w-full rounded-xl border border-slate-300 p-3 text-base" placeholder="esim. maitoa 2 l, 2 kg perunaa, naudan jauhelihaa" value=${listText} onInput=${e => setListText(e.target.value)} />
        <div className="flex gap-2 mt-3">
          <button onClick=${parseList} className="flex-1 bg-emerald-600 text-white font-semibold py-3 rounded-xl">Tulkitse listaksi</button>
          <button onClick=${() => setTab('compare')} className="bg-slate-100 text-slate-700 font-semibold py-3 px-4 rounded-xl">Vertaile →</button>
        </div>
      </div>
      <div className="flex justify-between px-1"><h2 className="text-sm font-bold uppercase text-slate-500">Rivit (${parsedList.length})</h2>
        <button onClick=${() => setParsedList(p => [...p, { id: 'i_' + Date.now(), name: 'Uusi tuote', quantity: 1, unit: 'kpl', searchKeywords: [], matchedProductIds: [] }])} className="text-xs font-semibold text-emerald-700">+ Lisää rivi</button>
      </div>
      ${parsedList.map(it => html`<div key=${it.id} className=${CARD}>
        <div className="flex justify-between gap-2">
          <div className="flex-1">
            <input className="font-bold text-base w-full border-b border-transparent focus:border-emerald-500 focus:outline-none" value=${it.name} onInput=${e => setParsedList(p => p.map(x => x.id === it.id ? { ...x, name: e.target.value } : x))} />
            <div className="flex gap-2 mt-1.5">
              <input type="number" step="0.1" className="w-20 text-sm border rounded-lg px-2 py-1" value=${it.quantity} onInput=${e => setParsedList(p => p.map(x => x.id === it.id ? { ...x, quantity: Number(e.target.value) || 1 } : x))} />
              <select className="text-sm border rounded-lg px-2 py-1 bg-white" value=${it.unit} onChange=${e => setParsedList(p => p.map(x => x.id === it.id ? { ...x, unit: e.target.value } : x))}>
                ${['kpl','kg','g','l','dl','ml'].map(u => html`<option key=${u} value=${u}>${u}</option>`)}
              </select>
            </div>
          </div>
          <button onClick=${() => setParsedList(p => p.filter(x => x.id !== it.id))} className="text-slate-400 p-1">✕</button>
        </div>
        ${it.ambiguous && html`<div className="mt-2 bg-amber-50 p-2 rounded-lg text-xs text-amber-900 font-semibold">${it.clarificationQuestion}</div>`}
        <div className="mt-2.5 flex justify-between items-center">
          <button onClick=${() => { setReparse(it); setExtra(''); }} className="text-xs font-semibold text-blue-700 bg-blue-50 px-3 py-1.5 rounded-lg">🔍 Hae uudelleen lisätiedolla</button>
          <span className="text-xs text-slate-400">${findMatches(it, products, selIds).length} osumaa</span>
        </div>
      </div>`)}
    </div>`;
  }

  function CompareTab({ products, selIds, selStores, stores, settings, cmp, setSwap, parsedList }) {
    if (!selStores.length) return html`<div className=${CARD}><p className="text-center font-semibold">Ei valittuja kauppoja</p></div>`;
    return html`<div className="space-y-4">
      ${!products.some(p => selIds.has(p.storeId)) && html`<div className="bg-amber-50 border border-amber-200 text-amber-900 rounded-2xl p-3 text-xs">Valituilla kaupoilla ei ole vielä hintoja. Lataa kuitteja <strong>Hintadata</strong>-välilehdellä.</div>`}
      <div className="bg-gradient-to-br from-emerald-600 to-teal-700 text-white rounded-2xl p-4 shadow-md">
        <div className="flex justify-between items-center">
          <span className="text-xs font-bold uppercase bg-white/20 px-2 py-0.5 rounded-full">Optimoitu jako (max ${settings.maxStores})</span>
          ${cmp.save > 0.01 && html`<span className="text-xs font-bold bg-amber-300 text-amber-950 px-2 py-0.5 rounded-full">Säästö ${eur(cmp.save)}</span>`}
        </div>
        ${cmp.opt ? html`<div className="mt-2">
          <div className="text-3xl font-extrabold">${eur(cmp.opt.cost)}</div>
          <p className="text-xs text-emerald-100">${cmp.opt.used.map(id => stores.find(s => s.id === id)?.name).join(' + ')}</p>
          ${cmp.bestSingle && html`<p className="text-xs text-emerald-100 mt-0.5">Vs. ${cmp.bestSingle.store.name}: ${eur(cmp.bestSingle.cost)}</p>`}
          <div className="mt-3 space-y-2">${cmp.opt.used.map(sid => {
            const st = stores.find(s => s.id === sid), lines = cmp.opt.bbs[sid], sub = lines.reduce((a, x) => a + x.entry.metrics.packCost, 0);
            return html`<div key=${sid} className="bg-white/10 rounded-xl p-3">
              <div className="flex justify-between font-bold text-sm border-b border-white/20 pb-1 mb-2"><span>${st?.name}</span><span>${eur(sub)}</span></div>
              <ul className="space-y-2 text-xs">${lines.map(({ item, entry }) => html`<li key=${item.id} className="flex justify-between gap-2">
                <div>
                  <div className="font-semibold">${entry.product.name}${entry.metrics.packsNeeded > 1 && !entry.product.isLoose ? ` (${entry.metrics.packsNeeded} kpl)` : ''}</div>
                  <div className="text-emerald-100">${eur(entry.metrics.unitPrice)}/${entry.metrics.baseUnit}${entry.matchTier === 2 ? ' · ≈ Fuzzy' : ''}</div>
                  ${entry.metrics.isOversize && html`<div className="mt-0.5 bg-amber-300 text-amber-950 font-semibold px-1.5 py-0.5 rounded inline-block">⚠ Iso pakkaus (${entry.metrics.purchasedBaseAmount} ${entry.metrics.baseUnit})</div>`}
                </div>
                <div className="text-right shrink-0"><div className="font-bold">${eur(entry.metrics.packCost)}</div>
                  <button onClick=${() => setSwap({ item, storeId: sid })} className="underline text-emerald-100 text-[11px]">Vaihda</button>
                </div>
              </li>`)}</ul>
            </div>`;
          })}</div>
        </div>` : html`<p className="text-sm mt-2 text-emerald-100">Valituista kaupoista ei löydy kaikkia tuotteita.</p>`}
      </div>

      <div className=${CARD}>
        <h2 className="text-sm font-bold uppercase text-slate-500 mb-2">Yksittäisen kaupan korit</h2>
        <div className="space-y-2">${cmp.singles.map((sc, i) => html`<div key=${sc.store.id} className=${`p-3 rounded-xl border ${sc.ok && i === 0 ? 'border-emerald-500 bg-emerald-50/50' : 'border-slate-200 bg-slate-50/50'}`}>
          <div className="flex justify-between items-center">
            <div><span className=${`text-[10px] font-bold px-2 py-0.5 rounded-full mr-1.5 ${CC[sc.store.chain] || CC.Muu}`}>${sc.store.chain}</span><span className="font-bold text-sm">${sc.store.name}</span>
              ${sc.ok && i === 0 && html`<div className="text-[11px] font-bold text-emerald-700 mt-0.5">★ Halvin yksittäinen kori</div>`}
              ${!sc.ok && html`<div className="text-xs text-rose-600 mt-0.5">Puuttuu ${sc.miss.length}: ${sc.miss.map(m => m.name).join(', ')}</div>`}
            </div>
            <div className="text-right"><div className=${`font-extrabold text-lg ${sc.ok ? '' : 'text-slate-400'}`}>${eur(sc.cost)}</div><div className="text-[11px] text-slate-500">${sc.lines.length}/${parsedList.length}</div></div>
          </div>
        </div>`)}</div>
      </div>

      ${cmp.rows.map(({ item, byStore, best, all }) => {
        const bSt = best ? stores.find(s => s.id === best.product.storeId) : null, qU = encodeURIComponent(item.name);
        return html`<div key=${item.id} className=${CARD}>
          <div className="flex justify-between items-start gap-2">
            <div><h3 className="font-bold">${item.name} <span className="font-normal text-slate-500 text-sm">(${item.quantity} ${item.unit})</span></h3>
              ${best ? html`<p className="text-xs text-emerald-700 font-semibold">Halvin: ${bSt?.name} — ${eur(best.metrics.unitPrice)}/${best.metrics.baseUnit} (koriin ${eur(best.metrics.packCost)})</p>` : html`<p className="text-xs text-rose-600 font-semibold">Hinta puuttuu</p>`}
            </div>
            ${all.length > 0 && html`<button onClick=${() => setSwap({ item, storeId: null })} className="text-xs font-semibold text-blue-700 bg-blue-50 px-2.5 py-1.5 rounded-lg shrink-0">Vaihda (${all.length})</button>`}
          </div>
          <div className="mt-2 flex gap-1.5">
            <a href=${`https://www.k-ruoka.fi/kauppa/tuotehaku?haku=${qU}`} target="_blank" className="text-[11px] font-semibold bg-orange-50 text-orange-800 px-2 py-1 rounded-lg border border-orange-200">🔍 K-Ruoka</a>
            <a href=${`https://www.s-kaupat.fi/hakutulokset?queryString=${qU}`} target="_blank" className="text-[11px] font-semibold bg-emerald-50 text-emerald-800 px-2 py-1 rounded-lg border border-emerald-200">🔍 S-kaupat</a>
          </div>
          <div className="mt-2 space-y-1.5">${selStores.map(st => {
            const e = byStore[st.id];
            if (!e) return html`<div key=${st.id} className="flex justify-between text-xs bg-slate-50 p-2 rounded-lg text-slate-400"><span>${st.name}</span><span>Hinta puuttuu</span></div>`;
            const stale = ageDays(e.product.priceDate) > (settings.staleDays || 14), isBest = best && best.product.id === e.product.id;
            const missW = e.metrics.baseUnit === 'kpl' && (item.unit === 'kg' || item.unit === 'g' || e.product.sourceType === 'receipt');
            return html`<div key=${st.id} onClick=${() => setSwap({ item, storeId: st.id })} className=${`p-2.5 rounded-xl border text-xs cursor-pointer ${isBest ? 'border-emerald-300 bg-emerald-50/40' : 'border-slate-100 bg-slate-50'} ${stale ? 'opacity-60' : ''}`}>
              <div className="flex justify-between gap-2">
                <div><strong>${st.name}:</strong> ${e.product.name} (${e.product.packCount > 1 ? `${e.product.packCount}×` : ''}${e.product.singleSize} ${e.product.unit})
                  <${Badges} p=${e.product} staleDays=${settings.staleDays} />
                  ${e.matchTier === 2 && html`<div className="text-[11px] text-blue-700 font-medium mt-0.5">≈ Fuzzy-osuma</div>`}
                  ${missW && html`<div className="text-[11px] text-amber-800 font-medium mt-0.5">⚠ Paino puuttuu (kpl)</div>`}
                  ${e.metrics.isOversize && html`<div className="text-[11px] text-amber-800 font-medium mt-0.5">⚠ Pakkaus tarvetta suurempi</div>`}
                  ${e.metrics.unitPriceMismatch && html`<div className="text-[11px] text-rose-700 font-medium mt-0.5">⚠ Vertailuhinta poikkeaa</div>`}
                </div>
                <div className="text-right shrink-0"><div className="font-bold text-sm">${eur(e.metrics.packCost)}</div><div className="text-[11px] font-semibold text-emerald-700">${eur(e.metrics.unitPrice)}/${e.metrics.baseUnit}</div></div>
              </div>
            </div>`;
          })}</div>
        </div>`;
      })}
    </div>`;
  }

  function LibraryTab({ uploadFiles, webSearch, webQ, setWebQ, webRes, stores, selStores, setProducts, setInfo, products, manual, setManual, libQ, setLibQ, setEditP, settings }) {
    return html`<div className="space-y-4">
      <div className=${CARD}>
        <h2 className="font-bold">Tuo kuvakaappauksia ja kuitteja</h2>
        <p className="text-xs text-slate-500 mt-1">K-Ruoka, S-ostoslista sekä Lidl-kuitit (kuvat & PDF:t).</p>
        <label className="mt-3 flex flex-col items-center border-2 border-dashed border-emerald-400 bg-emerald-50/50 rounded-xl p-4 cursor-pointer">
          <span className="text-sm font-bold text-emerald-800">📷 Valitse kuvat tai PDF-kuitit</span>
          <input type="file" multiple accept="image/*,application/pdf" className="hidden" onChange=${uploadFiles} />
        </label>
      </div>
      <div className=${CARD}>
        <h2 className="font-bold">Hae hintoja verkosta</h2>
        <form onSubmit=${webSearch} className="flex gap-2 mt-2"><input className="flex-1 border rounded-xl px-3 py-2 text-sm" placeholder="esim. Valio voi 500 g" value=${webQ} onInput=${e => setWebQ(e.target.value)} /><button className="bg-blue-600 text-white font-semibold px-4 rounded-xl text-sm">Hae</button></form>
        ${webRes.map((r, i) => html`<div key=${i} className="mt-2 p-2.5 rounded-xl bg-slate-50 border flex justify-between items-center text-xs">
          <div><strong>${r.name}</strong> (${r.singleSize} ${r.unit}) · ${r.storeChain} · <strong>${eur(Number(r.price))}</strong> ${r.uncertain && html`<span className="bg-amber-100 text-amber-800 px-1 rounded">Epävarma</span>`}</div>
          <button onClick=${() => { const ts = stores.find(s => s.chain === r.storeChain && s.selected) || selStores[0]; if (ts) { setProducts(p => [{ id: 'w_' + Date.now() + i, storeId: ts.id, name: r.name, brand: r.brand || '', price: Number(r.price) || 0, packCount: Number(r.packCount) || 1, singleSize: Number(r.singleSize) || 1, unit: r.unit || 'kpl', isLoose: false, priceType: PT[r.priceType] ? r.priceType : 'normal', priceDate: today(), sourceType: 'web', uncertain: Boolean(r.uncertain) }, ...p]); setInfo('Tallennettu!'); } }} className="bg-emerald-600 text-white px-3 py-1.5 rounded-lg font-semibold">+ Kirjastoon</button>
        </div>`)}
      </div>
      <div className=${CARD}>
        <div className="flex justify-between mb-2"><h2 className="font-bold">Hintakirjasto (${products.length})</h2><button onClick=${() => setManual(!manual)} className="text-xs font-semibold text-emerald-700">${manual ? 'Sulje' : '+ Lisää käsin'}</button></div>
        ${manual && html`<form onSubmit=${e => { e.preventDefault(); const f = e.target; setProducts(p => [{ id: 'm_' + Date.now(), storeId: f.st.value, name: f.nm.value, brand: '', price: Number(f.pr.value.replace(',', '.')), packCount: Number(f.pc.value) || 1, singleSize: Number(f.sz.value.replace(',', '.')) || 1, unit: f.un.value, isLoose: f.lo.checked, priceType: f.pt.value, priceDate: today(), sourceType: 'manual' }, ...p]); setManual(false); }} className="bg-slate-50 p-3 rounded-xl border mb-3 space-y-2 text-xs">
          <input name="nm" required placeholder="Tuotteen nimi" className="w-full border rounded-lg p-2 bg-white" />
          <div className="grid grid-cols-2 gap-2"><select name="st" className="border rounded-lg p-2 bg-white">${stores.map(s => html`<option key=${s.id} value=${s.id}>${s.name}</option>`)}</select><input name="pr" required placeholder="Hinta €" className="border rounded-lg p-2 bg-white" /></div>
          <div className="grid grid-cols-3 gap-2"><input name="pc" defaultValue="1" type="number" min="1" className="border rounded-lg p-2 bg-white" /><input name="sz" defaultValue="1" className="border rounded-lg p-2 bg-white" /><select name="un" className="border rounded-lg p-2 bg-white">${['kpl','kg','g','l','ml'].map(u => html`<option key=${u} value=${u}>${u}</option>`)}</select></div>
          <div className="flex justify-between items-center"><select name="pt" className="border rounded-lg p-1.5 bg-white">${Object.entries(PT).map(([k, v]) => html`<option key=${k} value=${k}>${v.l}</option>`)}</select><label><input type="checkbox" name="lo" /> Irtotuote</label><button className="bg-emerald-600 text-white font-bold px-3 py-1.5 rounded-lg">Tallenna</button></div>
        </form>`}
        <input className="w-full border rounded-xl px-3 py-2 text-sm mb-3" placeholder="Suodata kirjastoa..." value=${libQ} onInput=${e => setLibQ(e.target.value)} />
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
        <h2 className="font-bold">Lähikaupat & GPS-sijainti</h2>
        <div className="mt-2 flex justify-between text-xs font-semibold text-slate-600"><span>Hakusäde: ${settings.radiusKm} km</span><span>Valittu: ${selStores.length}</span></div>
        <input type="range" min="0.5" max="15" step="0.5" value=${settings.radiusKm} onInput=${e => setSettings(s => ({ ...s, radiusKm: Number(e.target.value) }))} className="w-full accent-emerald-600 my-1" />
        <button onClick=${findGPS} className="w-full bg-slate-900 text-white font-semibold py-2.5 rounded-xl text-sm">📍 Hae lähikaupat GPS-sijainnilla</button>
        <div className="mt-3 space-y-2">${stores.map(st => html`<div key=${st.id} className="flex items-center justify-between p-2.5 rounded-xl border">
          <label className="flex items-center gap-2.5 flex-1"><input type="checkbox" checked=${st.selected} onChange=${() => setStores(p => p.map(x => x.id === st.id ? { ...x, selected: !x.selected } : x))} className="w-5 h-5 accent-emerald-600" />
            <div><div className="font-semibold text-sm">${st.name}</div><div className="text-xs text-slate-500">${st.chain}${st.distanceKm != null ? ` · ${st.distanceKm} km` : ''} · ${products.filter(p => p.storeId === st.id).length} tuotetta</div></div>
          </label><button onClick=${() => setStores(p => p.filter(x => x.id !== st.id))} className="text-slate-400 px-2 text-xs">Poista</button>
        </div>`)}</div>
      </div>
      <div className=${`${CARD} space-y-3`}>
        <h2 className="font-bold">Vertailu & Gemini API</h2>
        <div><label className="block text-xs font-semibold mb-1">Kauppojen enimmäismäärä: ${settings.maxStores}</label><input type="range" min="1" max="5" value=${settings.maxStores} onInp

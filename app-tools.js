let curToolTab = 'tools', toolFilter = 'all', camStream = null, scanTimer = null;

function setToolFilter(f) {
  toolFilter = f;
  renderToolsMod();
}

async function uploadToolPhoto(inpIds) {
  const ids = Array.isArray(inpIds) ? inpIds : [inpIds];
  let rawFile = null;
  for (const id of ids) {
    const inp = document.getElementById(id);
    if (inp && inp.files && inp.files.length) { rawFile = inp.files.item(0); break; }
  }
  if (!rawFile) return null;
  try {
    return await new Promise(resolve => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, 800 / Math.max(img.width, img.height));
        const c = document.createElement('canvas');
        c.width = Math.round(img.width * scale);
        c.height = Math.round(img.height * scale);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        resolve(c.toDataURL('image/jpeg', 0.72));
      };
      img.onerror = () => resolve(null);
      img.src = URL.createObjectURL(rawFile);
    });
  } catch (e) {
    console.warn('Ошибка сжатия фото:', e);
    return null;
  }
}

function showToolTab(t) {
  curToolTab = t;
  ['tools', 'cons', 'logs', 'scan'].forEach(x => {
    document.getElementById('t-sec-' + x)?.classList.toggle('hidden', x !== t);
    document.getElementById('nt-' + x)?.classList.toggle('active', x === t);
  });
  stopCam();
  renderToolsMod();
}
let openLogMonths = {};
let logMonthLimits = {};
function toggleLogMonth(ym) { openLogMonths[ym] = !openLogMonths[ym]; renderToolsMod(); }
function moreLogMonth(ym) { logMonthLimits[ym] = (logMonthLimits[ym] || 40) + 40; renderToolsMod(); }
function formatCleanLogComment(l) {
  const raw = String(l.comment || '').trim();
  if (!raw) return '';
  if (l.action === 'Подотчётный чек') {
    const stMap = { 'ОЖИДАЕТ': 'На проверке', 'УТВЕРЖДЁН': 'Принят', 'ПРОРАБ': 'К возмещению', 'ВОЗМЕЩЕНО': 'Закрыто' };
    const stRaw = (raw.match(/^\[([^\]]+)\]/) || [])[1] || '';
    const stLabel = stMap[stRaw] || stRaw;
    const sum = Number((raw.match(/SUM:([0-9.]+)/) || [])[1]) || 0;
    const desc = raw.replace(/^\[[^\]]+\]\s*/, '').replace(/\s*\|\s*(SUM|QTY|UNIT|TGT|SID|DOC):[^\s|]+/g, '').trim();
    return [desc, sum > 0 ? `${sum.toLocaleString('ru-RU')} ₽` : '', stLabel ? `(${stLabel})` : ''].filter(Boolean).join(' · ');
  }
  return raw.replace(/^\[КУПЛЕНО\]\s*/, '✅ ');
}

function renderToolsMod() {
  if (!user) return;
  const isAdmin = user.role === 'admin';
  const isStaff = isAdmin || user.role === 'foreman';
  const consNavBtn = document.getElementById('nt-cons');
  if (consNavBtn) consNavBtn.classList.toggle('hidden', user.role === 'worker');
  const scBar = document.getElementById('sc-mode-bar');
  const scPrint = document.getElementById('sc-print-box');
  if (scBar) scBar.classList.toggle('hidden', !isStaff);
  if (scPrint) scPrint.classList.toggle('hidden', !isStaff);
  if (!isStaff && typeof setScanMode === 'function') setScanMode('single');
  const hdrEl = document.getElementById('t-hdr');
  if (hdrEl) {
    hdrEl.innerHTML = makeHdr('🧰 Склад');
  }

    if (curToolTab === 'tools') {
    const searchInp = document.getElementById('t-search');
    if (searchInp) {
      searchInp.placeholder = 'Поиск инструмента по названию, номеру или сотруднику...';
    }

    ['all', 'stock', 'work', 'repair'].forEach(f => {
      const b = document.getElementById('tf-' + f);
      if (b) {
        b.className = 'filter-pill' + (toolFilter === f ? ' active' : '');
        b.style.opacity = '1';
      }
    });
    const st = { stock: 'На складе', work: 'В работе', repair: 'В ремонте' };
    const q = (document.getElementById('t-search')?.value || '').trim().toLowerCase();
    const list = tools.filter(t => {
      const status = t.status || 'stock';
      if (toolFilter !== 'all' && status !== toolFilter) return false;
      if (!q) return true;
      const h = emps.find(e => e.id === t.holder_id);
      const code = (t.inv_number || ('TOOL-' + t.id)).toLowerCase();
      return t.name.toLowerCase().includes(q) || code.includes(q) || (h && h.name.toLowerCase().includes(q));
    });

              const isSelMode = !!window._toolSelectMode;
    const selSet = window._toolSelectedIds || (window._toolSelectedIds = new Set());
    const filterCard = document.getElementById('tf-all')?.closest('.card');
    if (filterCard) {
      let topAddTool = document.getElementById('btn-top-add-tool');
      if (!topAddTool && isStaff) {
        topAddTool = document.createElement('button');
        topAddTool.id = 'btn-top-add-tool';
        topAddTool.type = 'button';
        topAddTool.className = 'btn-green';
        topAddTool.style.cssText = 'width:100%;margin:0 0 8px;';
        topAddTool.textContent = '+ Добавить инструмент';
        topAddTool.onclick = () => openAddToolModal();
        filterCard.insertBefore(topAddTool, filterCard.firstChild);
      }
      if (topAddTool) topAddTool.classList.toggle('hidden', !isStaff || isSelMode);
    }

    const selBar = (isStaff && list.length > 0) ? `
      <div class="row" style="gap:6px;margin-bottom:8px;">
        <button type="button" onclick="toggleToolSelectMode()" class="btn-sm ${isSelMode ? 'btn-amber' : 'btn-dark'}" style="width:auto;margin:0;padding:6px 12px;">${isSelMode ? '✕ Отмена' : '☑️ Выбрать'}</button>
        ${isSelMode ? `<button type="button" onclick="toggleSelectAllTools()" class="btn-sm" style="width:auto;margin:0;padding:6px 10px;background:#e2e8f0;color:#1e293b;">${selSet.size === list.length ? 'Снять все' : 'Выбрать все'}</button>` : ''}
      </div>` : '';

    const bottomActions = (isSelMode && selSet.size > 0) ? `
      <div class="row" style="gap:6px;margin-top:10px;position:sticky;bottom:76px;background:#fff;padding:8px;border:1px solid #cbd5e1;border-radius:12px;box-shadow:0 6px 18px rgba(15,23,42,.12);z-index:15;">
        <button type="button" onclick="openBulkToolAssignModal()" class="btn-green" style="flex:1.4;margin:0;padding:10px 8px;font-size:13px;">Выдать (${selSet.size})</button>
        <button type="button" onclick="bulkToolReturnToStock()" class="btn-dark" style="flex:1;margin:0;padding:10px 8px;font-size:13px;">На склад (${selSet.size})</button>
      </div>` : '';

    document.getElementById('t-list').innerHTML = selBar + (list.map(t => {
      const h = emps.find(e => e.id === t.holder_id), o = objs.find(x => x.id === t.object_id);
      const code = t.inv_number || ('TOOL-' + t.id);
      const status = t.status || 'stock';
      const place = status === 'work' ? (o && o.id !== 1 ? o.name : 'На руках') : (status === 'repair' ? 'В ремонте' : 'Склад');
      const checked = selSet.has(Number(t.id));
      const clickAttr = isSelMode ? `toggleToolSelId(${t.id})` : `openToolCard(${t.id})`;
      return `<div class="list-row" onclick="${clickAttr}" style="cursor:pointer;${checked ? 'background:#eff6ff;border-radius:8px;padding-left:6px;padding-right:6px;' : ''}">
        ${isSelMode ? `<input type="checkbox" ${checked ? 'checked' : ''} onclick="event.stopPropagation();toggleToolSelId(${t.id})" style="width:18px;height:18px;margin:0 10px 0 0;accent-color:#2563eb;flex-shrink:0;">` : ''}
        <div style="flex:1;min-width:0;padding-right:8px;">
          <strong>${code}</strong> · ${t.name}<br>
          <small style="color:#64748b;">📍 ${place}${h ? ' · 👷 ' + h.name : ''}</small>
        </div>
        <span class="badge ${status}">${st[status] || 'На складе'}</span>
      </div>`;
    }).join('') || '<div style="text-align:center;color:#94a3b8;padding:12px;">Ничего не найдено</div>') + bottomActions;
  } else if (curToolTab === 'cons') {
    const q = (document.getElementById('c-search')?.value || '').trim().toLowerCase();
    const list = cons
      .filter(c => Number(c.qty || 0) > 0 && (!q || c.name.toLowerCase().includes(q)))
      .sort((a, b) => a.name.localeCompare(b.name, 'ru'));
    const totalBox = document.getElementById('c-total-box');
    if (totalBox) totalBox.classList.toggle('hidden', !isStaff);

    if (isStaff) {
      const totalStockSum = list.reduce((s, c) => s + (Number(c.qty) || 0) * (Number(c.price) || 0), 0);
      const sumEl = document.getElementById('c-total-sum');
      if (sumEl) sumEl.textContent = `${totalStockSum.toLocaleString('ru-RU')} ₽`;
    }

    const isSelMode = !!window._consSelectMode;
    const selSet = window._consSelectedIds || (window._consSelectedIds = new Set());
        const trashList = typeof getConsTrash === 'function' ? getConsTrash() : [];
    const consSearchInp = document.getElementById('c-search');
    const consFilterCard = consSearchInp?.closest('.card');
    if (consFilterCard) {
      let topAddCons = document.getElementById('btn-top-add-cons');
      if (!topAddCons && isStaff) {
        topAddCons = document.createElement('button');
        topAddCons.id = 'btn-top-add-cons';
        topAddCons.type = 'button';
        topAddCons.className = 'btn-green';
        topAddCons.style.cssText = 'width:100%;margin:0 0 8px;';
        topAddCons.textContent = '+ Добавить материал';
        topAddCons.onclick = () => openAddConsModal();
        consFilterCard.insertBefore(topAddCons, consFilterCard.firstChild);
      }
      if (topAddCons) topAddCons.classList.toggle('hidden', !isStaff || isSelMode);
    }

    const topActions = (isAdmin && (list.length > 0 || trashList.length > 0)) ? `
      <div class="row" style="justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:8px;">
        <div class="row" style="gap:6px;">
          ${list.length > 0 ? `<button type="button" onclick="toggleConsSelectMode()" class="btn-sm ${isSelMode ? 'btn-amber' : 'btn-dark'}" style="width:auto;margin:0;padding:6px 12px;">${isSelMode ? '✕ Отмена' : '☑️ Выбрать'}</button>` : ''}
          ${isSelMode ? `<button type="button" onclick="toggleSelectAllCons()" class="btn-sm" style="width:auto;margin:0;padding:6px 10px;background:#e2e8f0;color:#1e293b;">${selSet.size === list.length ? 'Снять все' : 'Выбрать все'}</button>` : ''}
        </div>
        ${trashList.length > 0 ? `<button type="button" onclick="openConsTrashModal()" class="btn-sm btn-amber" style="width:auto;margin:0;padding:6px 10px;">${UNDO_SVG} <span>Корзина (${trashList.length})</span></button>` : ''}
      </div>` : '';

        const bottomActions = (isSelMode && selSet.size > 0) ? `
      <div class="row" style="gap:6px;margin-top:10px;position:sticky;bottom:76px;background:#fff;padding:8px;border:1px solid #cbd5e1;border-radius:12px;box-shadow:0 6px 18px rgba(15,23,42,.12);z-index:15;">
        <button type="button" onclick="printSelectedConsQR()" class="btn-dark" style="flex:1.2;margin:0;padding:10px 6px;font-size:13px;">🖨️ QR (${selSet.size})</button>
        <button type="button" onclick="deleteSelectedConsToTrash()" class="btn-red" style="flex:1;margin:0;padding:10px 6px;font-size:13px;display:inline-flex;align-items:center;justify-content:center;gap:4px;">${TRASH_SVG} <span>В корзину</span></button>
      </div>` : '';

    document.getElementById('c-list').innerHTML = topActions + (list.map(c => {
      const pr = Number(c.price) || 0;
      const rowSum = (Number(c.qty) || 0) * pr;
      const priceSub = isStaff
        ? `<br><small style="color:#64748b;">Цена: ${pr > 0 ? pr.toLocaleString('ru-RU') + ' ₽/' + (c.unit || 'шт') : 'не указана'}${rowSum > 0 ? ' · Сумма: <strong style="color:#1e293b;">' + rowSum.toLocaleString('ru-RU') + ' ₽</strong>' : ''}</small>`
        : '';
      const checked = selSet.has(Number(c.id));
      const clickAttr = isSelMode ? `toggleConsSelId(${c.id})` : `openConsCard(${c.id})`;
      return `<div class="list-row" style="cursor:pointer;${checked ? 'background:#eff6ff;border-radius:8px;padding-left:6px;padding-right:6px;' : ''}" onclick="${clickAttr}">
        ${isSelMode ? `<input type="checkbox" ${checked ? 'checked' : ''} onclick="event.stopPropagation();toggleConsSelId(${c.id})" style="width:18px;height:18px;margin:0 10px 0 0;accent-color:#2563eb;flex-shrink:0;">` : ''}
        <div style="flex:1;min-width:0;padding-right:8px;">
          <strong>${c.name}</strong>${priceSub}
        </div>
        <span class="badge ${Number(c.qty) > 0 ? 'stock' : 'repair'}">${c.qty} ${c.unit || 'шт'}</span>
      </div>`;
    }).join('') || '<div style="text-align:center;color:#94a3b8;padding:12px;">Материалы не найдены</div>') + bottomActions;

   } else if (curToolTab === 'logs') {
    const logsBox = document.getElementById('t-logs-list');
    if (!logsBox) return;
    const q = (document.getElementById('t-log-search')?.value || '').trim().toLowerCase();
    const curMonth = new Date().toISOString().slice(0, 7);
    if (openLogMonths[curMonth] === undefined) openLogMonths[curMonth] = true;
    const mNames = ['Январь','Февраль','Март','Апрель','Май','Июнь','Июль','Август','Сентябрь','Октябрь','Ноябрь','Декабрь'];
    const fmtYm = ym => { const [y, m] = ym.split('-'); return `${mNames[Number(m) - 1] || m} ${y}`; };
    const getLogPlace = l => {
      const ob = objs.find(x => Number(x.id) === Number(l.object_id));
      if (ob && ob.id !== 1) return ob.name;
      const act = String(l.action || '').toLowerCase();
      if (act.includes('списание')) return 'Списано со склада';
      if (act.includes('склад') || act.includes('возврат') || act.includes('пополнил') || act.includes('добавил') || act.includes('ремонт')) return 'Склад';
      return 'На руках';
    };
    const list = (tLogs || []).filter(l => {
      if (l.action === 'Подотчётный чек' || l.action === 'Подотчёт аванс') return false;
      if (!q) return true;
      const tl = tools.find(x => x.id === l.tool_id), em = emps.find(x => x.id === l.employee_id);
      return [tl?.inv_number, tl?.name, l.action, em?.name, getLogPlace(l), formatCleanLogComment(l)].filter(Boolean).join(' ').toLowerCase().includes(q);
    });
    if (!list.length) { logsBox.innerHTML = '<div class="card" style="text-align:center;color:#94a3b8;">Записей не найдено</div>'; return; }
    const groups = {};
    list.forEach(l => {
      const ym = String(l.created_at || l.date || l.log_date || '').slice(0, 7) || 'Без даты';
      (groups[ym] = groups[ym] || []).push(l);
    });
    logsBox.innerHTML = Object.entries(groups).map(([ym, arr]) => {
      const isOpen = !!openLogMonths[ym] || !!q;
      const limit = logMonthLimits[ym] || 40;
      const rowsHtml = isOpen ? arr.slice(0, limit).map(l => {
        const tl = tools.find(x => x.id === l.tool_id), em = emps.find(x => x.id === l.employee_id);
        const rawDate = l.created_at || l.date || l.log_date;
        const dt = rawDate ? new Date(rawDate).toLocaleString('ru-RU', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '';
        const place = getLogPlace(l);
        const title = tl ? `${tl.inv_number ? '#' + tl.inv_number + ' ' : ''}${tl.name}` : l.action;
        const cleanComment = formatCleanLogComment(l);
        return `<div style="padding:10px 0;border-bottom:1px solid #f1f5f9;font-size:13px;"><div class="row" style="justify-content:space-between;align-items:flex-start;gap:8px;margin-bottom:4px;"><strong style="flex:1;min-width:0;line-height:1.25;color:#0f172a;">${title}</strong><span style="font-size:11px;color:#64748b;white-space:nowrap;flex-shrink:0;">${dt}</span></div><div style="font-size:12px;color:#475569;line-height:1.35;">${em ? `<strong>${em.name}</strong>` : ''}${tl ? ` · ${l.action}` : ''} <span class="badge ${place.includes('Списано') ? 'repair' : 'stock'}" style="font-size:10px;padding:1px 7px;margin-left:4px;">${place}</span>${cleanComment ? `<div style="color:#0f172a;margin-top:4px;font-size:12px;">💬 ${cleanComment}</div>` : ''}</div></div>`;
      }).join('') : '';
      const moreBtn = (isOpen && arr.length > limit) ? `<button type="button" onclick="moreLogMonth('${ym}')" class="btn-sm" style="width:100%;margin:8px 0 10px;">Показать ещё (${arr.length - limit})</button>` : '';
      return `<div class="card" style="padding:0;overflow:hidden;margin-bottom:10px;"><div onclick="toggleLogMonth('${ym}')" style="display:flex;justify-content:space-between;align-items:center;padding:11px 14px;background:#f8fafc;cursor:pointer;border-bottom:${isOpen ? '1px solid #e2e8f0' : 'none'};"><strong style="font-size:13px;color:#1e293b;">${isOpen ? '▾' : '▸'} ${fmtYm(ym)} <span style="color:#64748b;font-weight:normal;">(${arr.length})</span></strong><span style="font-size:12px;color:#64748b;">${arr.length} зап.</span></div><div style="padding:0 12px;">${rowsHtml}${moreBtn}</div></div>`;
    }).join('');
  }
}

function makeQR(txt) {
  if (window.qrcode) { const qr = qrcode(0, 'M'); qr.addData(txt); qr.make(); return qr.createDataURL(6, 4); }
  return '';
}

function printOneQR(id) {
  const t = tools.find(x => x.id === id);
  if (!t) return;
  const code = t.inv_number || ('TOOL-' + t.id);
  document.getElementById('print-area').innerHTML = `<div class="qr-sticker"><img src="${makeQR(code)}" style="width:110px;height:110px;"><div style="font-weight:bold;">${code}</div><div style="font-size:11px;">${t.name}</div></div>`;
  setTimeout(() => window.print(), 250);
}

async function printAllQR() {
  if (!tools || !tools.length) return alert('Список инструмента пуст');
  if (typeof html2pdf === 'undefined') return alert('Библиотека PDF не загружена');

  const cardsHtml = tools.map(t => {
    const code = t.inv_number || ('TOOL-' + t.id);
    const qrSrc = makeQR(code);
    return `<div style="border:1.5px dashed #94a3b8;border-radius:8px;padding:8px 6px;text-align:center;page-break-inside:avoid;break-inside:avoid;">
      <img src="${qrSrc}" style="width:105px;height:105px;display:block;margin:0 auto 5px;">
      <div style="font-size:12px;font-weight:700;color:#0f172a;">${code}</div>
      <div style="font-size:10px;color:#334155;line-height:1.2;margin-top:2px;max-height:24px;overflow:hidden;">${t.name}</div>
    </div>`;
  }).join('');

  const pdfHtml = `<div style="font-family:Arial,sans-serif;width:190mm;padding:4mm;box-sizing:border-box;">
    <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:8px;">${cardsHtml}</div>
  </div>`;

  html2pdf().from(pdfHtml).set({
    margin: 8,
    filename: 'QR-наклейки-инструмент.pdf',
    pagebreak: { mode: ['css', 'legacy'] },
    html2canvas: { scale: 2 },
    jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' }
  }).save();
}
function printSelectedConsQR() {
  const selSet = window._consSelectedIds || new Set();
  const items = cons.filter(c => selSet.has(Number(c.id)));
  if (!items.length) return alert('Отметьте галочками нужные материалы');
  if (typeof html2pdf === 'undefined') return alert('Библиотека PDF не загружена');

  const baseUrl = window.location.origin + window.location.pathname;
  const cardsHtml = items.map(c => {
    const targetUrl = `${baseUrl}?mat=${c.id}`;
    const qrSrc = makeQR(targetUrl);
    return `<div style="border:1.5px dashed #94a3b8;border-radius:8px;padding:8px 6px;text-align:center;page-break-inside:avoid;break-inside:avoid;">
      <img src="${qrSrc}" style="width:110px;height:110px;display:block;margin:0 auto 5px;">
      <div style="font-size:11px;font-weight:700;color:#0f172a;line-height:1.25;max-height:28px;overflow:hidden;">${c.name}</div>
      <div style="font-size:9.5px;color:#64748b;margin-top:2px;">ID #${c.id} · ${c.unit || 'шт'}</div>
    </div>`;
  }).join('');

  const pdfHtml = `<div style="font-family:Arial,sans-serif;width:190mm;padding:4mm;box-sizing:border-box;">
    <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:10px;">${cardsHtml}</div>
  </div>`;

  html2pdf().from(pdfHtml).set({
    margin: 8,
    filename: `QR-коробки-склад_${new Date().toISOString().slice(0, 10)}.pdf`,
    pagebreak: { mode: ['css', 'legacy'] },
    html2canvas: { scale: 2 },
    jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' }
  }).save();

  window._consSelectMode = false;
  window._consSelectedIds = new Set();
  renderToolsMod();
}

function openToolCard(id) {
  const t = tools.find(x => Number(x.id) === Number(id));
  if (!t) return;
  const h = emps.find(e => Number(e.id) === Number(t.holder_id));
  const o = objs.find(x => Number(x.id) === Number(t.object_id));
  const code = t.inv_number || ('TOOL-' + t.id);
  const noObjOpt = '<option value="1">🧤 На руках</option>';
  const objOpt = noObjOpt + objs.filter(x => x.id !== 1).map(x => `<option value="${x.id}">${x.name}</option>`).join('');
  const dtText = t.purchase_date ? new Date(t.purchase_date).toLocaleDateString('ru-RU') : '—';
  const prText = t.price ? Number(t.price).toLocaleString('ru-RU') + ' ₽' : '—';
  const status = t.status || 'stock';
  const place = status === 'work' ? (o && o.id !== 1 ? o.name : 'На руках') : (status === 'repair' ? 'В ремонте' : 'Склад');
  const holderText = status === 'stock' ? '—' : (h ? h.name : '—');

  const isSupply = user && (user.job_title === 'Снабженец' || (typeof getEmpPerms === 'function' && getEmpPerms(user).tools && !getEmpPerms(user).shifts && !getEmpPerms(user).price));
  const isStaff = user.role === 'admin' || user.role === 'foreman';
  const canEdit = isStaff || isSupply;
  const isMine = Number(t.holder_id) === Number(user.id);

  let actions = '';
  if (status === 'stock') {
    actions = `<select id="tk-obj">${objOpt}</select><button type="button" onclick="toolTake(${id})" class="btn-green">Взять инструмент себе</button>
      <div style="margin-top:10px;padding-top:10px;border-top:1px dashed #cbd5e1;">
        <input id="rp-comm" placeholder="Опишите поломку для ремонта..." style="margin-bottom:6px;">
        <button type="button" onclick="toolRepair(${id})" class="btn-red">🛠️ В ремонт со склада</button>
      </div>`;
  } else if (status === 'work') {
    if (isStaff || isMine) {
      actions = `<button type="button" onclick="toolReturn(${id})" class="btn-green">✅ Вернуть на склад</button>
        <div style="margin-top:10px;padding-top:10px;border-top:1px dashed #cbd5e1;">
          <input id="rp-comm" placeholder="Опишите поломку..." style="margin-bottom:6px;">
          <button type="button" onclick="toolRepair(${id})" class="btn-red">🛠️ В ремонт</button>
        </div>`;
    } else {
      actions = `<div style="background:#fef3c7;color:#92400e;padding:8px 10px;border-radius:10px;font-size:12px;margin-bottom:8px;">⚠️ Инструмент закреплён за сотрудником <strong>${h ? h.name : ''}</strong>. Чтобы взять его себе, текущий владелец должен сначала нажать «Вернуть на склад».</div>
        <input id="rp-comm" placeholder="Опишите поломку..." style="margin-bottom:6px;"><button type="button" onclick="toolRepair(${id})" class="btn-red">🛠️ В ремонт</button>`;
    }
  } else if (canEdit) {
    actions = `<button type="button" onclick="toolReturn(${id})" class="btn-green">✅ Вернуть из ремонта</button>`;
  }

  openModal(`
    <h3><span style="color:#2563eb;font-size:14px;margin-right:6px;">#${code}</span>${t.name}</h3>
    <div id="tool-photo-slot">${t.photo_url ? `<img src="${t.photo_url}" class="thumb">` : ''}</div>
    <p style="font-size:13px;color:#475569;margin-bottom:10px;">
      Место: <strong>${place}</strong> · У кого: <strong>${holderText}</strong><br>
      Поступил: <strong>${dtText}</strong>${canEdit ? ` · Стоимость: <strong>${prText}</strong>` : ''}${t.serial_number ? '<br>S/N: ' + t.serial_number : ''}
    </p>
    <div>${actions}</div>
    ${canEdit ? `<div class="row" style="margin-top:10px;border-top:1px solid #e2e8f0;padding-top:10px;gap:6px;">
      <button type="button" onclick="editToolModal(${t.id})" class="btn-dark btn-sm" style="flex:1;padding:8px 6px;display:inline-flex;align-items:center;justify-content:center;gap:4px;">${EDIT_SVG} <span>Изменить</span></button>
      <button type="button" onclick="toolWriteOff(${id})" class="btn-amber btn-sm" style="flex:1;padding:8px 6px;">📋 Списать</button>
      ${user.role === 'admin' ? `<button type="button" onclick="delTool(${id})" class="btn-red btn-sm" style="flex:1;padding:8px 6px;gap:4px;">${TRASH_SVG} Удалить</button>` : ''}
    </div>` : ''}
    ${canEdit ? `<div style="text-align:center;margin-top:12px;">
      <img src="${makeQR(code)}" style="width:110px;height:110px;border:1px solid #cbd5e1;padding:4px;border-radius:8px;">
      <div style="margin-top:6px;"><button type="button" onclick="printOneQR(${id})" class="btn-dark btn-sm" style="padding:7px 14px;">🖨️ Печать QR</button></div>
    </div>` : ''}
    <div style="height:2px;"></div>
  `);

  if (t.photo_url === undefined) {
    api(`tools?id=eq.${id}&select=photo_url`).then(res => {
      const url = res && res[0] ? (res[0].photo_url || null) : null;
      t.photo_url = url;
      const slot = document.getElementById('tool-photo-slot');
      if (slot && url) slot.innerHTML = `<img src="${url}" class="thumb">`;
    }).catch(() => {});
  }
}

function editToolModal(id) {
  const t = tools.find(x => Number(x.id) === Number(id));
  if (!t) return;
  const camSvg = typeof svgBox === 'function' ? svgBox(UI_SVG_PATHS['📷'], 15) : '';
  openModal(`
    <h3 style="display:flex;align-items:center;gap:6px;">${EDIT_SVG} <span>Редактировать инструмент</span></h3>
    <input id="ed-t-name" value="${String(t.name || '').replace(/"/g, '&quot;')}" placeholder="Наименование">
    <div class="row">
      <div style="flex:1;"><small style="color:#64748b;font-size:11px;">Инв. номер:</small><input id="ed-t-inv" value="${t.inv_number || ('TOOL-' + t.id)}" placeholder="Инв. номер" style="margin:2px 0 0;"></div>
      <div style="flex:1;"><small style="color:#64748b;font-size:11px;">Серийный номер:</small><input id="ed-t-sn" value="${t.serial_number || ''}" placeholder="S/N" style="margin:2px 0 0;"></div>
    </div>
    <div class="row" style="margin-top:6px;"><input id="ed-t-date" type="date" value="${t.purchase_date || ''}"><input id="ed-t-price" type="number" value="${t.price || ''}" placeholder="Стоимость, ₽"></div>
    <label style="font-size:12px;color:#64748b;margin-top:6px;display:block;">Новое фото (если нужно заменить):</label>
    <div class="row" style="gap:6px;margin-bottom:4px;">
      <label class="filter-pill" style="cursor:pointer;display:flex;align-items:center;justify-content:center;gap:5px;padding:9px 8px !important;">${camSvg} <span>Сделать фото</span><input type="file" id="ed-t-cam" accept="image/*" capture="environment" class="hidden" onchange="document.getElementById('ed-t-ph-st').textContent='Снимок с камеры выбран'"></label>
      <label class="filter-pill" style="cursor:pointer;display:flex;align-items:center;justify-content:center;gap:5px;padding:9px 8px !important;">${PHOTO_SVG} <span>Из галереи</span><input type="file" id="ed-t-photo" accept="image/*" class="hidden" onchange="document.getElementById('ed-t-ph-st').textContent='Фото из галереи выбрано'"></label>
    </div>
    <div id="ed-t-ph-st" style="font-size:11px;color:#059669;margin-bottom:6px;"></div>
    <div class="row"><button type="button" id="btn-save-tool" onclick="saveTool(${id})" class="btn-green">Сохранить</button><button type="button" onclick="openToolCard(${id})" class="btn-red">Отмена</button></div>
  `);
}

async function saveTool(id) {
  const prev = tools.find(x => Number(x.id) === Number(id));
  const btn = document.getElementById('btn-save-tool');
  if (btn) btn.textContent = 'Сохранение...';
  const name = document.getElementById('ed-t-name').value.trim();
  const inv = document.getElementById('ed-t-inv')?.value.trim() || (prev?.inv_number || ('TOOL-' + id));
  const purchaseDate = document.getElementById('ed-t-date').value || prev?.purchase_date || new Date().toISOString().slice(0, 10);
  const priceVal = document.getElementById('ed-t-price').value ? Number(document.getElementById('ed-t-price').value) : 0;

  const upd = {
    name,
    inv_number: inv,
    serial_number: document.getElementById('ed-t-sn').value.trim(),
    purchase_date: purchaseDate || null,
    price: priceVal > 0 ? priceVal : null
  };
  const newPhoto = await uploadToolPhoto(['ed-t-cam', 'ed-t-photo']);
  if (newPhoto) upd.photo_url = newPhoto;
  await api('tools?id=eq.' + id, 'PATCH', upd);

  const oldInv = prev?.inv_number || ('TOOL-' + id);
  await syncToolOverhead(oldInv, inv, name, priceVal, purchaseDate);

  await refresh();
  openToolCard(id);
}

async function toolTake(id) {
  const oid = Number(document.getElementById('tk-obj').value) || 1;
  await api('tools?id=eq.' + id, 'PATCH', { status: 'work', holder_id: user.id, object_id: oid });
  await api('logs', 'POST', { tool_id: id, employee_id: user.id, action: 'Взял в работу', object_id: oid, created_at: new Date().toISOString() });
  closeModal(); await refresh();
}

async function toolReturn(id) {
  await api('tools?id=eq.' + id, 'PATCH', { status: 'stock', holder_id: null, object_id: 1 });
  await api('logs', 'POST', { tool_id: id, employee_id: user.id, action: 'Вернул на склад', object_id: 1, created_at: new Date().toISOString() });
  closeModal(); await refresh();
}

async function toolTransfer(id) {
  const eid = Number(document.getElementById('tr-emp').value), oid = Number(document.getElementById('tr-obj').value) || 1;
  const next = emps.find(e => e.id === eid);
  await api('tools?id=eq.' + id, 'PATCH', { status: 'work', holder_id: eid, object_id: oid });
  await api('logs', 'POST', { tool_id: id, employee_id: user.id, action: 'Передал коллеге', object_id: oid, comment: next ? next.name : '', created_at: new Date().toISOString() });
  closeModal(); await refresh();
}

async function toolRepair(id) {
  const comment = document.getElementById('rp-comm').value.trim();
  await api('tools?id=eq.' + id, 'PATCH', { status: 'repair', holder_id: null, object_id: 1 });
  await api('logs', 'POST', { tool_id: id, employee_id: user.id, action: 'В ремонт', object_id: 1, comment, created_at: new Date().toISOString() });
  closeModal(); await refresh();
}

async function toolWriteOff(id) {
  const t = tools.find(x => Number(x.id) === Number(id));
  if (!t) return;
  const reason = await uiPrompt(`Причина списания «${t.name}» (например: неремонтопригоден, утерян, износ):`, 'Неремонтопригоден');
  if (reason === null) return;
  if (!reason.trim()) return alert('Укажите причину списания');
  const code = t.inv_number ? `#${t.inv_number} ` : '';
  await api('logs', 'POST', {
    tool_id: null,
    employee_id: user.id,
    action: 'Списание инструмента',
    object_id: 1,
    comment: `${code}${t.name} · Причина: ${reason.trim()}`,
    created_at: new Date().toISOString()
  });
  await api('logs?tool_id=eq.' + id, 'DELETE');
  await api('tools?id=eq.' + id, 'DELETE');
  closeModal(); await refresh();
}

async function delTool(id) {
  if (!(await uiConfirm('Удалить инструмент?'))) return;
  await api('logs?tool_id=eq.' + id, 'DELETE');
  await api('tools?id=eq.' + id, 'DELETE');
  closeModal(); await refresh();
}

function openAddToolModal() {
  const nextNum = tools.length ? Math.max(...tools.map(x => Number(x.id) || 0)) + 1 : 1;
  openModal(`<h3>🧰 Добавить инструмент</h3>
    <input id="t-name" placeholder="Название (напр. Перфоратор Bosch)">
    <div class="row">
      <div style="flex:1;"><small style="color:#64748b;font-size:11px;">Инв. номер:</small><input id="t-inv" value="${String(nextNum).padStart(3, '0')}" placeholder="Напр. 015 или EL-015" style="margin:2px 0 0;"></div>
      <div style="flex:1;"><small style="color:#64748b;font-size:11px;">Серийный номер:</small><input id="t-sn" placeholder="S/N (необязательно)" style="margin:2px 0 0;"></div>
    </div>
    <div class="row" style="margin-top:6px;">
      <div style="flex:1;"><small style="color:#64748b;font-size:11px;">Дата поступления:</small><input id="t-date" type="date" value="${new Date().toISOString().slice(0, 10)}" style="margin:2px 0 0;"></div>
      <div style="flex:1;"><small style="color:#64748b;font-size:11px;">Стоимость, ₽:</small><input id="t-cost" type="number" placeholder="0" style="margin:2px 0 0;"></div>
    </div>
    <label style="font-size:12px;color:#64748b;margin-top:8px;display:block;">Фото инструмента:</label>
    <div class="row" style="gap:6px;margin-top:4px;margin-bottom:6px;">
      <label class="filter-pill" style="cursor:pointer;display:flex;align-items:center;justify-content:center;gap:5px;padding:9px 8px !important;">📷 Сделать фото<input type="file" id="t-cam" accept="image/*" capture="environment" class="hidden" onchange="document.getElementById('t-ph-st').textContent='✅ Снимок с камеры выбран'"></label>
      <label class="filter-pill" style="cursor:pointer;display:flex;align-items:center;justify-content:center;gap:5px;padding:9px 8px !important;">${PHOTO_SVG} <span>Из галереи</span><input type="file" id="t-photo" accept="image/*" class="hidden" onchange="document.getElementById('t-ph-st').textContent='✅ Фото из галереи выбрано'"></label>
    </div>
    <div id="t-ph-st" style="font-size:11px;color:#059669;margin-bottom:6px;"></div>
    <div class="row" style="gap:8px;margin-top:8px;"><button type="button" id="btn-add-tool" onclick="addTool()" class="btn-green" style="flex:1;margin:0;">Сохранить</button><button type="button" onclick="closeModal()" class="btn-red" style="flex:1;margin:0;">Отмена</button></div>`);
}

async function syncToolOverhead(oldInv, newInv, name, priceVal, purchaseDate) {
  const existingOh = (overheads || []).find(o => {
    const txt = String(o.comment || o.name || o.title || '');
    return txt.startsWith('Покупка инструмента:') && (txt.includes(`(#${oldInv})`) || txt.includes(`(#${newInv})`));
  });
  const ohText = `Покупка инструмента: ${name} (#${newInv})`;

  if (priceVal > 0) {
    const payload = { category: 'Инструмент', comment: ohText, amount: priceVal, expense_date: purchaseDate };
    if (existingOh) {
      await api('overhead_expenses?id=eq.' + existingOh.id, 'PATCH', payload);
    } else {
      await api('overhead_expenses', 'POST', payload);
    }
  } else if (existingOh) {
    await api('overhead_expenses?id=eq.' + existingOh.id, 'DELETE').catch(() => {});
  }
}

async function addTool() {
  const name = document.getElementById('t-name').value.trim();
  const invRaw = document.getElementById('t-inv')?.value.trim();
  if (!name) return alert('Введите название');
  const btn = document.getElementById('btn-add-tool');
  if (btn) btn.textContent = 'Сохранение...';
  const purchaseDate = document.getElementById('t-date').value || new Date().toISOString().slice(0, 10);
  const priceVal = document.getElementById('t-cost').value ? Number(document.getElementById('t-cost').value) : 0;
  const photo_url = await uploadToolPhoto(['t-cam', 't-photo']);
  const created = await api('tools', 'POST', {
    name,
    serial_number: document.getElementById('t-sn').value.trim(),
    purchase_date: purchaseDate || null,
    price: priceVal > 0 ? priceVal : null,
    photo_url, status: 'stock', object_id: 1
  });
  const item = Array.isArray(created) ? created.at(0) : created;
  if (item) {
    const inv = invRaw || String(item.id).padStart(3, '0');
    await api('tools?id=eq.' + item.id, 'PATCH', { inv_number: inv });
    await api('logs', 'POST', { tool_id: item.id, employee_id: user.id, action: 'Поступил на склад', object_id: 1, created_at: new Date().toISOString() });
    if (priceVal > 0) {
      await syncToolOverhead(inv, inv, name, priceVal, purchaseDate);
    }
  }
  closeModal(); await refresh();
}

function onConsObjChange() {
  const oid = Number(document.getElementById('cs-obj')?.value || 0);
  const stSel = document.getElementById('cs-stage');
  if (!stSel) return;
  const oStages = stages.filter(s => Number(s.object_id) === oid);
  stSel.innerHTML = oStages.length
    ? oStages.map(s => `<option value="${s.id}">${s.name}</option>`).join('')
    : '<option value="0">⚠️ У объекта нет этапов (создайте этап)</option>';
}

function openConsCard(id) {
  const c = cons.find(x => Number(x.id) === Number(id));
  if (!c) return;
  const objOpt = objs.filter(x => x.id !== 1).map(x => `<option value="${x.id}">${x.name}</option>`).join('') || '<option value="1">На объект</option>';
  const isStaff = user.role === 'admin' || user.role === 'foreman';
  openModal(`
    <div class="row" style="justify-content:space-between;margin-bottom:6px;"><strong>${c.name}</strong><button type="button" onclick="closeModal()" class="btn-sm btn-icon">✕</button></div>
    <p style="font-size:13px;color:#64748b;margin-bottom:8px;">Остаток на складе: <strong>${c.qty} ${c.unit || 'шт'}</strong></p>
    <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;padding:8px;margin-bottom:8px;">
      <strong style="font-size:12px;color:#1e293b;display:block;margin-bottom:4px;">📤 Списать на объект:</strong>
      <input id="cs-qty" type="number" step="any" value="1" placeholder="Сколько списать">
      <select id="cs-obj" onchange="onConsObjChange()">${objOpt}</select>
      <select id="cs-stage"></select>
      <button type="button" onclick="consTake(${c.id})" class="btn-green" style="margin:0;">Списать на объект</button>
    </div>
    ${isStaff ? `<div style="background:#fffbeb;border:1px solid #fde68a;border-radius:10px;padding:8px;margin-bottom:8px;">
      <strong style="font-size:12px;color:#92400e;display:block;margin-bottom:4px;">📥 Пополнить остаток на складе:</strong>
      <div class="row" style="gap:6px;">
        <input id="cs-add-qty" type="number" step="any" placeholder="+ Кол-во (${c.unit || 'шт'})" style="margin:0;flex:1;">
        <button type="button" onclick="consAddQty(${c.id})" class="btn-amber" style="width:auto;margin:0;padding:10px 14px;">+ Пополнить</button>
      </div>
    </div>
    <div class="row" style="gap:6px;">
      <button type="button" onclick="printQrSticker('mat', ${c.id}, '${String(c.name).replace(/'/g, "\\'")}')" class="btn-sm" style="flex:1;padding:8px 8px;background:#e2e8f0;color:#0f172a;">🖨️ QR</button>
      <button type="button" onclick="editConsModal(${c.id})" class="btn-dark btn-sm" style="flex:1;padding:8px 8px;">✏️ Изменить</button>
      <button type="button" onclick="consDel(${c.id})" class="btn-red btn-sm" style="flex:1;padding:8px 8px;gap:4px;">${TRASH_SVG} Удалить</button>
    </div>` : ''}
  `);
  onConsObjChange();
}

function printQrSticker(kind, id, title) {
  const baseUrl = window.location.origin + window.location.pathname;
  const targetUrl = `${baseUrl}?${kind}=${id}`;
  const qrSrc = makeQR(targetUrl);
  openModal(`<h3 style="margin-bottom:6px;">🖨️ QR-этикетка на коробку / кейс</h3>
    <p style="font-size:12px;color:#64748b;margin:0 0 10px;">Наведите камеру телефона на этот код — сразу откроется карточка списания или пополнения:</p>
    <div id="qr-print-card" style="border:2px dashed #0f172a;border-radius:12px;padding:14px;text-align:center;background:#fff;margin-bottom:10px;">
      <img src="${qrSrc}" alt="QR" style="width:170px;height:170px;display:block;margin:0 auto 8px;">
      <div style="font-size:15px;font-weight:700;color:#0f172a;">${title}</div>
      <div style="font-size:11px;color:#64748b;margin-top:2px;">Склад · ID #${id}</div>
    </div>
    <div class="row">
      <button type="button" onclick="window.print()" class="btn-green">🖨️ Печать</button>
      <button type="button" onclick="closeModal()" class="btn-dark">Закрыть</button>
    </div>`);
}

function editConsModal(id) {
  const c = cons.find(x => x.id === id);
  if (!c) return;
  openModal(`
    <h3>✏️ Редактировать материал</h3>
    <label style="font-size:12px;color:#64748b;display:block;margin-bottom:3px;">Наименование материала:</label>
    <input id="ed-c-name" value="${String(c.name || '').replace(/"/g, '&quot;')}">
    <div class="row" style="gap:6px;margin-top:4px;align-items:flex-end;">
      <div style="flex:1;">
        <label style="font-size:12px;color:#64748b;display:block;margin-bottom:3px;">Остаток на складе:</label>
        <input id="ed-c-qty" type="number" step="any" value="${c.qty}" placeholder="Кол-во" style="margin:0;">
      </div>
      <div style="width:95px;">
        <label style="font-size:12px;color:#64748b;display:block;margin-bottom:3px;">Ед. изм.:</label>
        <select id="ed-c-unit" style="margin:0;">${renderUnitOptions(c.unit || 'шт')}</select>
      </div>
      <button type="button" onclick="addNewUnitPrompt('ed-c-unit')" class="btn-sm btn-dark" style="margin:0;padding:10px 12px;height:42px;" title="Добавить свою ед. изм.">+</button>
    </div>
    <label style="font-size:12px;color:#64748b;display:block;margin-top:8px;margin-bottom:3px;">Цена за 1 единицу, ₽:</label>
    <input id="ed-c-price" type="number" step="any" value="${c.price || ''}" placeholder="Цена за 1 ед., ₽">
    <div class="row" style="gap:8px;margin-top:6px;">
      <button type="button" onclick="saveCons(${id})" class="btn-green" style="flex:1.2;margin:0;">Сохранить</button>
      <button type="button" onclick="openConsCard(${id})" class="btn-red" style="flex:1;margin:0;">Отмена</button>
    </div>
  `);
}

async function saveCons(id) {
  await api('consumables?id=eq.' + id, 'PATCH', {
    name: document.getElementById('ed-c-name').value.trim(),
    qty: Number(document.getElementById('ed-c-qty').value) || 0,
    unit: document.getElementById('ed-c-unit').value.trim() || 'шт',
    price: Number(document.getElementById('ed-c-price').value) || 0
  });
  closeModal(); await refresh();
}

async function consTake(id) {
  const c = cons.find(x => x.id === id);
  const val = Number(document.getElementById('cs-qty').value);
  const oid = Number(document.getElementById('cs-obj').value) || 1;
  const sid = Number(document.getElementById('cs-stage')?.value || 0);
  if (!sid) return alert('У выбранного объекта нет этапов. Сначала создайте этап и выберите его!');
  if (val <= 0 || val > Number(c.qty)) return alert('Недостаточно на складе!');
  await api('consumables?id=eq.' + id, 'PATCH', { qty: Number(c.qty) - val });
  const costP = Number(c.price || 0);
  const markup = typeof getMatMarkupPct === 'function' ? getMatMarkupPct() : 20;
  const clientP = costP ? Math.round(costP * (1 + markup / 100)) : 0;
  const stObj = stages.find(s => Number(s.id) === sid);
  await api('stage_items', 'POST', { stage_id: sid, estimate_type: 'fact', item_kind: 'mat', name: c.name, unit: c.unit || 'шт', qty: val, cost_price: costP, client_price: clientP });
  await api('logs', 'POST', { employee_id: user.id, action: `Списал со склада: ${c.name}`, object_id: oid, comment: `${val} ${c.unit || 'шт'}${stObj ? ' · Этап: ' + stObj.name : ''}`, created_at: new Date().toISOString() });
  closeModal();
  await refresh();
}

async function consAddQty(id) {
  const c = cons.find(x => x.id === id);
  const val = Number(document.getElementById('cs-add-qty')?.value || 0);
  if (val <= 0) return alert('Укажите количество для пополнения');
  await api('consumables?id=eq.' + id, 'PATCH', { qty: Number(c.qty) + val });
  await api('logs', 'POST', { employee_id: user.id, action: `Пополнил склад: ${c.name}`, object_id: 1, comment: `+${val} ${c.unit || 'шт'}`, created_at: new Date().toISOString() });
  closeModal(); await refresh();
}

async function consDel(id) {
  if (!(await uiConfirm('Удалить позицию?'))) return;
  await api('consumables?id=eq.' + id, 'DELETE');
  closeModal(); await refresh();
}

function openAddConsModal() {
  const unitOpts = typeof renderUnitOptions === 'function' ? renderUnitOptions('шт') : '<option value="шт">шт</option><option value="м">м</option><option value="уп">уп</option><option value="рул">рул</option><option value="компл">компл</option><option value="кг">кг</option><option value="л">л</option>';
  openModal(`<h3>📦 Поступление / новый расходник</h3>
    <input id="c-name" placeholder="Название (напр. Кабель ВВГнг 3x2.5)">
    <div class="row" style="gap:6px;">
      <input id="c-qty" type="number" step="any" placeholder="Кол-во" style="margin:0;flex:1;">
      <select id="c-unit" style="margin:0;width:95px;">${unitOpts}</select>
      <button type="button" onclick="addNewUnitPrompt('c-unit')" class="btn-sm btn-dark" style="margin:0;padding:10px 12px;" title="Добавить свою ед. изм.">+</button>
    </div>
    <input id="c-price" type="number" step="any" placeholder="Цена за 1 ед., ₽" style="margin-top:8px;">
    <div class="row"><button onclick="addCons()" class="btn-green">Добавить на склад</button><button onclick="closeModal()" class="btn-red">Отмена</button></div>
    <div class="row" style="margin-top:8px;padding-top:8px;border-top:1px dashed #cbd5e1;">
      <button onclick="downloadConsTemplate()" class="btn-sm btn-amber" style="flex:1;">📥 Шаблон Excel</button>
      <label class="btn-sm btn-dark" style="color:#fff;flex:1;text-align:center;cursor:pointer;border-radius:10px;">📤 Загрузить Excel<input type="file" accept=".xlsx,.xls" class="hidden" onchange="importConsExcel(this)"></label>
    </div>`);
}

async function addCons() {
  const name = document.getElementById('c-name').value.trim(), qty = Number(document.getElementById('c-qty').value) || 0, unit = document.getElementById('c-unit').value.trim() || 'шт', price = Number(document.getElementById('c-price')?.value) || 0;
  if (!name) return alert('Введите название');
  await api('consumables', 'POST', { name, qty, unit, price });
  closeModal();
  await refresh();
}

function findToolByCode(raw) {
  const val = String(raw || '').trim().toUpperCase();
  if (!val) return null;
  const digits = val.replace(/\D/g, '');
  const numVal = digits ? Number(digits) : null;
  return tools.find(t => {
    const code = (t.inv_number || ('TOOL-' + t.id)).toUpperCase();
    if (code === val) return true;
    if (numVal !== null) {
      const codeDigits = code.replace(/\D/g, '');
      if (codeDigits && Number(codeDigits) === numVal) return true;
      if (Number(t.id) === numVal) return true;
    }
    return false;
  });
}

function manualScan() {
  const val = document.getElementById('manual-code')?.value.trim();
  if (!val) return;
  const found = findToolByCode(val);
  if (found) openToolCard(found.id); else alert('Не найдено: ' + val);
}

async function startCam() {
  const st = document.getElementById('scan-status'), vid = document.getElementById('qr-video');
  if (typeof jsQR === 'undefined') { if (st) st.textContent = 'Библиотека jsQR не подключена'; return; }
  stopCam();
  try {
    camStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
    vid.srcObject = camStream; vid.setAttribute('playsinline', true); vid.classList.remove('hidden'); await vid.play();
    if (st) st.innerHTML = `<button type="button" onclick="stopCam()" class="btn-red" style="margin:6px 0 8px;">Выключить камеру</button>`;
    const cvs = document.createElement('canvas'), ctx = cvs.getContext('2d');
    scanTimer = setInterval(() => {
      if (vid.readyState === vid.HAVE_ENOUGH_DATA) {
        cvs.width = vid.videoWidth; cvs.height = vid.videoHeight;
        ctx.drawImage(vid, 0, 0);
        const code = jsQR(ctx.getImageData(0, 0, cvs.width, cvs.height).data, cvs.width, cvs.height);
                if (code && code.data) {
          const raw = code.data.trim();
          const matMatch = raw.match(/[?&]mat=(\d+)/i);
          const toolMatch = raw.match(/[?&]tool=(\d+)/i);
          stopCam();
          if (matMatch && typeof openConsCard === 'function') {
            showToolTab('cons');
            openConsCard(Number(matMatch[1]));
          } else if (toolMatch) {
            showToolTab('tools');
            openToolCard(Number(toolMatch[1]));
          } else {
            const val = raw.toUpperCase();
            const found = tools.find(t => (t.inv_number || ('TOOL-' + t.id)).toUpperCase() === val);
            if (found) openToolCard(found.id); else alert('Неизвестный QR: ' + raw);
          }
        }

      }
    }, 300);
  } catch (e) { if (st) st.innerHTML = `<div style="color:#dc2626;margin-bottom:6px;">Нет доступа к камере</div><button type="button" onclick="startCam()" class="btn-green">Включить камеру</button>`; }
}

function stopCam() {
  if (scanTimer) { clearInterval(scanTimer); scanTimer = null; }
  if (camStream) { camStream.getTracks().forEach(t => t.stop()); camStream = null; }
  const vid = document.getElementById('qr-video');
  if (vid) vid.classList.add('hidden');
  const st = document.getElementById('scan-status');
  if (st) st.innerHTML = `<button type="button" onclick="startCam()" class="btn-green" style="margin:6px 0 8px;">Включить камеру сканера</button>`;
}
function downloadConsTemplate() {
  if (typeof XLSX === 'undefined') return alert('Excel библиотека не загружена');
  const ws = XLSX.utils.aoa_to_sheet([
    ['Наименование', 'Количество', 'Ед. изм.', 'Цена за ед., ₽'],
    ['Кабель ВВГнг-LS 3х2.5', 200, 'м', 115],
    ['Автомат 1П 16А', 15, 'шт', 320]
  ]);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Расходники');
  XLSX.writeFile(wb, 'Шаблон_расходники.xlsx');
}

async function importConsExcel(input) {
  const file = input.files.item(0);
  if (!file || typeof XLSX === 'undefined') return;
  const wb = XLSX.read(await file.arrayBuffer());
  const rows = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames.at(0)], { header: 1 }).slice(1);
  let count = 0;
  for (const r of rows) {
    if (!r || !r.at(0)) continue;
    const name = String(r.at(0)).trim();
    const qty = Number(r.at(1)) || 0;
    const unit = String(r.at(2) || 'шт').trim();
    const price = Number(r.at(3)) || 0;
    const existing = cons.find(c => c.name.toLowerCase() === name.toLowerCase() && (c.unit || 'шт').toLowerCase() === unit.toLowerCase());
    if (existing) {
      const upd = { qty: Number(existing.qty) + qty };
      if (price > 0) upd.price = price;
      await api('consumables?id=eq.' + existing.id, 'PATCH', upd);
    } else {
      await api('consumables', 'POST', { name, qty, unit, price });
    }
    count++;
  }
  input.value = '';
  alert(`Загружено позиций: ${count}`);
  await refresh();
}
// === РЕЖИМ ИНВЕНТАРИЗАЦИИ ===
let scanMode = 'single', invScope = 'stock', invFilter = 'all', invChecked = new Set();
let invCamStream = null, invScanTimer = null, lastInvCode = '', lastInvTime = 0;

function loadInvState() {
  try {
    const raw = localStorage.getItem('portal_inv_state');
    if (raw) {
      const data = JSON.parse(raw);
      invScope = data.scope || 'stock';
      invChecked = new Set(data.ids || []);
      const scEl = document.getElementById('inv-scope');
      if (scEl) scEl.value = invScope;
    }
  } catch (e) {}
}

function saveInvState() {
  try {
    localStorage.setItem('portal_inv_state', JSON.stringify({ scope: invScope, ids: Array.from(invChecked) }));
  } catch (e) {}
}

function beepInv() {
  try {
    if (navigator.vibrate) navigator.vibrate(120);
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const osc = ctx.createOscillator();
    osc.type = 'sine'; osc.frequency.value = 880;
    osc.connect(ctx.destination); osc.start();
    setTimeout(() => { osc.stop(); ctx.close(); }, 110);
  } catch (e) {}
}

function setScanMode(m) {
  const isSingle = m === 'single';
  document.getElementById('scan-single-box')?.classList.toggle('hidden', !isSingle);
  document.getElementById('scan-inv-box')?.classList.toggle('hidden', isSingle);
  const b1 = document.getElementById('sc-mode-single');
  const b2 = document.getElementById('sc-mode-inv');
  if (b1 && b2) {
    b1.style.cssText = isSingle
      ? 'margin:0;padding:8px 6px;border-radius:10px;white-space:nowrap;background:#ffffff;color:#0f172a;font-weight:700;box-shadow:0 2px 6px rgba(15,23,42,0.12);'
      : 'margin:0;padding:8px 6px;border-radius:10px;white-space:nowrap;background:transparent;color:#64748b;font-weight:500;box-shadow:none;';
    b2.style.cssText = !isSingle
      ? 'margin:0;padding:8px 6px;border-radius:10px;white-space:nowrap;background:#ffffff;color:#0f172a;font-weight:700;box-shadow:0 2px 6px rgba(15,23,42,0.12);'
      : 'margin:0;padding:8px 6px;border-radius:10px;white-space:nowrap;background:transparent;color:#64748b;font-weight:500;box-shadow:none;';
  }
  if (!isSingle && typeof renderInvList === 'function') renderInvList();
}

function setInvScopeTab(scope) {
  invScope = scope;
  const scEl = document.getElementById('inv-scope');
  if (scEl) scEl.value = scope;
  const b1 = document.getElementById('inv-sc-stock');
  const b2 = document.getElementById('inv-sc-all');
  if (b1 && b2) {
    b1.style.cssText = scope === 'stock'
      ? 'margin:0;flex:1;padding:8px;border-radius:9px;font-size:12.5px;font-weight:700;background:#ffffff;color:#0f172a;box-shadow:0 2px 6px rgba(15,23,42,.1);'
      : 'margin:0;flex:1;padding:8px;border-radius:9px;font-size:12.5px;font-weight:600;background:transparent;color:#64748b;';
    b2.style.cssText = scope === 'all'
      ? 'margin:0;flex:1;padding:8px;border-radius:9px;font-size:12.5px;font-weight:700;background:#ffffff;color:#0f172a;box-shadow:0 2px 6px rgba(15,23,42,.1);'
      : 'margin:0;flex:1;padding:8px;border-radius:9px;font-size:12.5px;font-weight:600;background:transparent;color:#64748b;';
  }
  saveInvState();
  renderInvList();
}

function changeInvScope() {
  setInvScopeTab(document.getElementById('inv-scope')?.value || 'stock');
}

function setInvFilter(f) {
  invFilter = f;
  renderInvList();
}

function getInvTargetTools() {
  return tools.filter(t => invScope === 'all' || (t.status || 'stock') === 'stock');
}

function toggleInvItem(id) {
  if (invChecked.has(id)) invChecked.delete(id);
  else invChecked.add(id);
  saveInvState();
  renderInvList();
}

function renderInvList() {
  const target = getInvTargetTools();
  const okCount = target.filter(t => invChecked.has(t.id)).length;
  document.getElementById('inv-counter').textContent = `Учтено: ${okCount} из ${target.length}`;

    ['all', 'miss', 'ok'].forEach(f => {
    const b = document.getElementById('if-' + f);
    if (b) b.className = 'filter-pill' + (invFilter === f ? ' active' : '');
  });

  const shown = target.filter(t => {
    const isOk = invChecked.has(t.id);
    if (invFilter === 'ok') return isOk;
    if (invFilter === 'miss') return !isOk;
    return true;
  });

  const stNames = { stock: 'Склад', work: 'В работе', repair: 'В ремонте' };
  document.getElementById('inv-list').innerHTML = shown.map(t => {
    const isOk = invChecked.has(t.id);
    const code = t.inv_number || ('TOOL-' + t.id);
    const h = emps.find(e => e.id === t.holder_id);
    return `<div class="list-row" onclick="toggleInvItem(${t.id})" style="cursor:pointer;background:${isOk ? '#f0fdf4' : '#fff'};padding:8px 6px;border-radius:8px;margin-bottom:4px;">
      <div style="padding-right:8px;">
        <strong>${code}</strong> · ${t.name}<br>
        <small style="color:#64748b;">${stNames[t.status || 'stock']}${h ? ' · 👷 ' + h.name : ''}</small>
      </div>
      <span style="font-size:18px;">${isOk ? '✅' : '⬜'}</span>
    </div>`;
  }).join('') || '<div style="text-align:center;color:#94a3b8;padding:12px;">Список пуст</div>';
}
function toggleInvCam() {
  if (invCamStream) stopInvCam();
  else startInvCam();
}

async function startInvCam() {
  const vid = document.getElementById('inv-video');
  const btn = document.getElementById('btn-inv-cam');
  const toast = document.getElementById('inv-toast');
  if (typeof jsQR === 'undefined') { toast.textContent = 'Библиотека jsQR не подключена'; return; }
  try {
    invCamStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
    vid.srcObject = invCamStream; vid.setAttribute('playsinline', true); vid.classList.remove('hidden');
    await vid.play();
    btn.textContent = '⏹️ Остановить камеру';
    btn.className = 'btn-red';
    toast.style.color = '#475569';
    toast.textContent = 'Наводите камеру по очереди на QR-коды...';

    const cvs = document.createElement('canvas'), ctx = canvasCtx = cvs.getContext('2d');
    invScanTimer = setInterval(() => {
      if (vid.readyState === vid.HAVE_ENOUGH_DATA) {
        cvs.width = vid.videoWidth; cvs.height = vid.videoHeight;
        ctx.drawImage(vid, 0, 0);
        const code = jsQR(ctx.getImageData(0, 0, cvs.width, cvs.height).data, cvs.width, cvs.height);
        if (code && code.data) {
          const val = code.data.trim().toUpperCase();
          const now = Date.now();
          if (val === lastInvCode && now - lastInvTime < 1800) return;
          lastInvCode = val; lastInvTime = now;
          handleInvScan(val);
        }
      }
    }, 250);
  } catch (e) { toast.textContent = 'Нет доступа к камере'; }
}

function stopInvCam() {
  if (invScanTimer) { clearInterval(invScanTimer); invScanTimer = null; }
  if (invCamStream) { invCamStream.getTracks().forEach(t => t.stop()); invCamStream = null; }
  const vid = document.getElementById('inv-video');
  const btn = document.getElementById('btn-inv-cam');
  if (vid) vid.classList.add('hidden');
  if (btn) { btn.textContent = '📷 Сканировать подряд'; btn.className = 'btn-green'; }
}

function handleInvScan(val) {
  const toast = document.getElementById('inv-toast');
  const guestBox = document.getElementById('inv-guest-box');
  guestBox.classList.add('hidden');

  const found = tools.find(t => (t.inv_number || ('TOOL-' + t.id)).toUpperCase() === val);
  if (!found) {
    toast.style.color = '#e11d48';
    toast.textContent = `❓ Неизвестный код: ${val}`;
    return;
  }

  const code = found.inv_number || ('TOOL-' + found.id);
  const status = found.status || 'stock';

  if (invScope === 'stock' && status !== 'stock') {
    beepInv();
    const h = emps.find(e => e.id === found.holder_id);
    toast.style.color = '#b45309';
    toast.textContent = `⚠️ ${code} числится: ${status === 'work' ? 'В работе' : 'В ремонте'}`;
    guestBox.classList.remove('hidden');
    guestBox.innerHTML = `<div><strong>${code} — ${found.name}</strong> сейчас числится ${status === 'work' ? 'в работе' + (h ? ' у ' + h.name : '') : 'в ремонте'}.</div>
      <button onclick="returnGuestToStock(${found.id})" class="btn-sm btn-green" style="margin-top:6px;width:100%;">✅ Вернуть на склад и учесть в ревизии</button>`;
    return;
  }

  if (invChecked.has(found.id)) {
    toast.style.color = '#2563eb';
    toast.textContent = `ℹ️ Уже учтён: ${code} — ${found.name}`;
    return;
  }

  invChecked.add(found.id);
  saveInvState();
  beepInv();
  toast.style.color = '#059669';
  toast.textContent = `✅ Учтено: ${code} — ${found.name}`;
  renderInvList();
}

async function returnGuestToStock(id) {
  await api('tools?id=eq.' + id, 'PATCH', { status: 'stock', holder_id: null, object_id: 1 });
  await api('logs', 'POST', { tool_id: id, employee_id: user.id, action: 'Вернул на склад (при инвентаризации)', object_id: 1, created_at: new Date().toISOString() });
  invChecked.add(id);
  saveInvState();
  document.getElementById('inv-guest-box').classList.add('hidden');
  document.getElementById('inv-toast').textContent = '✅ Возвращено на склад и учтено!';
  await refresh();
  renderInvList();
}

async function resetInv() {
  if (!(await uiConfirm('Сбросить все отметки текущей инвентаризации?'))) return;
  invChecked.clear();
  saveInvState();
  document.getElementById('inv-toast').textContent = '';
  document.getElementById('inv-guest-box').classList.add('hidden');
  renderInvList();
}

function exportInvExcel() {
  if (typeof XLSX === 'undefined') return alert('Excel библиотека не загружена');
  const target = getInvTargetTools();
  const stNames = { stock: 'На складе', work: 'В работе', repair: 'В ремонте' };
  const rows = [['Инв. номер', 'Наименование', 'Статус по базе', 'Ответственный', 'Результат ревизии']];
  target.forEach(t => {
    const h = emps.find(e => e.id === t.holder_id);
    rows.push([
      t.inv_number || ('TOOL-' + t.id),
      t.name,
      stNames[t.status || 'stock'],
      h ? h.name : '—',
      invChecked.has(t.id) ? 'В наличии' : 'НЕ НАЙДЕНО'
    ]);
  });
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(rows), 'Инвентаризация');
  XLSX.writeFile(wb, `Акт_инвентаризации_${new Date().toISOString().slice(0, 10)}.xlsx`);
}

async function finishInv() {
  stopInvCam();
  const target = getInvTargetTools();
  const okCount = target.filter(t => invChecked.has(t.id)).length;
  const missing = target.filter(t => !invChecked.has(t.id));
  const scopeLbl = invScope === 'stock' ? 'Склад' : 'Весь инструмент';
  const missText = missing.length
    ? 'Не найдено: ' + missing.map(t => `${t.inv_number || 'TOOL-' + t.id} (${t.name})`).join(', ')
    : 'Недостачи нет';

  if (!(await uiConfirm(`Завершить ревизию (${scopeLbl})?\nНайдено: ${okCount} из ${target.length}.\n${missText}\n\nИтог будет записан в Журнал.`))) return;

  await api('logs', 'POST', {
    employee_id: user.id,
    action: `Инвентаризация (${scopeLbl}): учтено ${okCount} из ${target.length}`,
    object_id: 1,
    comment: missText.slice(0, 250),
    created_at: new Date().toISOString()
  });

  invChecked.clear();
  saveInvState();
  await refresh();
  showToolTab('logs');
}
function canManageSupply() {
  if (!user) return false;
  if (user.role === 'admin' || user.role === 'foreman') return true;
  const p = typeof getEmpPerms === 'function' ? getEmpPerms(user) : {};
  return user.job_title === 'Снабженец' || (!!p.tools && !p.shifts && !p.price);
}

function openSupplyModal() {
  const reqs = (tLogs || []).filter(l => l.action === 'Заявка на закупку');
  const active = reqs.filter(l => !String(l.comment || '').startsWith('[КУПЛЕНО]'));
  const done = reqs.filter(l => String(l.comment || '').startsWith('[КУПЛЕНО]')).slice(0, 10);
  const isCreator = user.role === 'admin' || user.role === 'foreman';
  const canBuy = canManageSupply();

  const objOpts = `<option value="1">📦 На склад (общий запас)</option><option value="0">🧰 Покупка инструмента</option>` +
    objs.filter(o => o.id !== 1).map(o => `<option value="${o.id}">🏗️ Объект: ${o.name}</option>`).join('');

  const createHtml = isCreator ? `<div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;padding:8px;margin-bottom:10px;">
    <strong style="font-size:12px;color:#1e293b;display:block;margin-bottom:4px;">➕ Новая заявка снабженцу:</strong>
    <select id="sup-target" style="margin-bottom:6px;">${objOpts}</select>
    <input id="sup-text" placeholder="Наименование (напр. Кабель ВВГнг 3х2.5 или Перфоратор)" style="margin-bottom:6px;">
    <div class="row" style="gap:6px;margin-bottom:6px;">
      <input id="sup-qty" type="number" step="any" value="1" placeholder="Кол-во" style="margin:0;flex:1;">
      <select id="sup-unit" style="margin:0;width:100px;">${typeof renderUnitOptions === 'function' ? renderUnitOptions('шт') : '<option value="шт">шт</option><option value="м">м</option><option value="уп">уп</option>'}</select>
    </div>
    <button type="button" onclick="addSupplyReq()" class="btn-green" style="margin:0;">Отправить заявку</button>
  </div>` : '';

  const activeHtml = active.map(r => {
    const isToolReq = Number(r.object_id) === 0 || String(r.comment || '').startsWith('[ИНСТРУМЕНТ]');
    const ob = objs.find(o => Number(o.id) === Number(r.object_id));
    const em = emps.find(e => Number(e.id) === Number(r.employee_id));
    const targetLbl = isToolReq ? '🧰 Инструмент' : (ob && ob.id !== 1 ? '🏗️ ' + ob.name : '📦 На склад');
    const cleanText = String(r.comment || '').replace('[ИНСТРУМЕНТ] ', '');
    const dt = r.created_at ? new Date(r.created_at).toLocaleDateString('ru-RU') : '';
    return `<div class="list-row" style="align-items:flex-start;gap:8px;padding:8px 2px;">
      <div style="flex:1;min-width:0;font-size:12px;">
        <span class="badge work" style="font-size:10px;">${targetLbl}</span> <small style="color:#64748b;">${dt}${em ? ' · ' + em.name : ''}</small><br>
        <strong style="font-size:13px;display:block;margin-top:3px;">${cleanText}</strong>
      </div>
      ${canBuy ? `<button type="button" onclick="openSupplyBuyModal(${r.id})" class="btn-sm btn-green" style="width:auto;margin:0;white-space:nowrap;">✅ Куплено</button>` : ''}
    </div>`;
  }).join('') || '<div style="text-align:center;color:#94a3b8;font-size:12px;padding:10px;">Активных заявок на закупку нет</div>';

  const doneHtml = done.length ? `<details style="margin-top:8px;"><summary style="font-size:12px;color:#64748b;cursor:pointer;">📜 Выполненные закупки (${done.length})</summary>${done.map(r => `<div style="font-size:11px;color:#64748b;padding:4px 0;border-bottom:1px solid #f1f5f9;">${String(r.comment || '').replace('[КУПЛЕНО] ', '✅ ')}</div>`).join('')}</details>` : '';

  openModal(`<h3>🛒 Заявки на закупку (${active.length})</h3>${createHtml}<div style="max-height:48vh;overflow-y:auto;">${activeHtml}</div>${doneHtml}<button type="button" onclick="closeModal()" class="btn-dark" style="margin-top:10px;">Закрыть</button>`);
}

async function addSupplyReq() {
  const rawTarget = Number(document.getElementById('sup-target')?.value ?? 1);
  const txt = document.getElementById('sup-text')?.value.trim();
  const qty = Number(document.getElementById('sup-qty')?.value || 1);
  const unit = document.getElementById('sup-unit')?.value || 'шт';
  if (!txt) return alert('Напишите наименование позиции');
  if (qty <= 0) return alert('Укажите количество больше нуля');
  const isTool = rawTarget === 0;
  const fullComment = `${txt} — ${qty} ${unit}`;
  await api('logs', 'POST', {
    employee_id: user.id,
    action: 'Заявка на закупку',
    object_id: isTool ? 1 : rawTarget,
    comment: isTool ? `[ИНСТРУМЕНТ] ${fullComment}` : fullComment,
    created_at: new Date().toISOString()
  });
  await refresh();
  openSupplyModal();
}

function openSupplyBuyModal(id) {
  const r = (tLogs || []).find(x => Number(x.id) === Number(id));
  if (!r) return;
  const isTool = String(r.comment || '').startsWith('[ИНСТРУМЕНТ]');
  const rawText = String(r.comment || '').replace('[ИНСТРУМЕНТ] ', '');
  const m = rawText.match(/^(.*?)\s+—\s+([\d.,]+)\s+([^\s]+)$/);
  const parsedName = m ? m[1].trim() : rawText;
  const parsedQty = m ? Number(m[2].replace(',', '.')) || 1 : 1;
  const parsedUnit = m ? m[3].trim() : 'шт';

  const unitOpts = typeof renderUnitOptions === 'function' ? renderUnitOptions(parsedUnit) : `<option value="${parsedUnit}">${parsedUnit}</option>`;
  const oStages = !isTool && Number(r.object_id) > 1 ? stages.filter(s => Number(s.object_id) === Number(r.object_id)) : [];
  const stageSel = oStages.length ? `<label style="font-size:11px;color:#64748b;display:block;margin-top:6px;">Сразу списать в этап объекта:</label><select id="sb-stage"><option value="0">Оставить на складе</option>${oStages.map(s => `<option value="${s.id}" selected>🏗️ В этап: ${s.name}</option>`).join('')}</select>` : '';

  openModal(`<h3>✅ Оприходовать закупку</h3>
    <p style="font-size:12px;color:#64748b;margin-bottom:6px;">Заявка: <strong>${rawText}</strong></p>
    <input id="sb-name" value="${parsedName.replace(/"/g, '&quot;')}" placeholder="Точное наименование по чеку">
    <div class="row" style="gap:6px;">
      <input id="sb-qty" type="number" step="any" value="${parsedQty}" placeholder="Кол-во" style="margin:0;flex:1;">
      ${!isTool ? `<select id="sb-unit" style="margin:0;width:85px;">${unitOpts}</select><button type="button" onclick="addNewUnitPrompt('sb-unit')" class="btn-sm btn-dark" style="margin:0;padding:10px 10px;" title="Добавить ед. изм.">+</button>` : ''}
      <input id="sb-price" type="number" step="any" placeholder="Цена за 1 ед., ₽" style="margin:0;flex:1;">
    </div>
    ${stageSel}
    <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;padding:8px;margin-top:8px;">
      <label style="font-size:12px;color:#334155;font-weight:bold;display:block;margin-bottom:4px;">🧾 Чек (фото или QR):</label>
      <div class="row" style="gap:6px;">
        <label class="filter-pill" style="cursor:pointer;display:flex;align-items:center;justify-content:center;gap:4px;padding:8px !important;">📷 Фото чека<input id="sb-receipt" type="file" accept="image/*" capture="environment" class="hidden" onchange="document.getElementById('sb-rc-st').textContent='✅ Фото чека прикреплено'"></label>
        <button type="button" onclick="scanSupplyReceiptQR()" class="filter-pill" style="padding:8px !important;">🔍 QR чека</button>
      </div>
      <div id="sb-rc-st" style="font-size:11px;color:#059669;margin-top:4px;"></div>
    </div>
    <div class="row" style="margin-top:10px;gap:8px;">
      <button type="button" id="btn-sb-ok" onclick="confirmSupplyBuy(${id}, ${isTool})" class="btn-green" style="flex:1.4;margin:0;">Провести закупку</button>
      <button type="button" onclick="openSupplyModal()" class="btn-red" style="flex:1;margin:0;">Назад</button>
    </div>`);
}

function scanSupplyReceiptQR() {
  const inp = document.createElement('input');
  inp.type = 'file'; inp.accept = 'image/*'; inp.capture = 'environment';
  inp.onchange = () => {
    if (!inp.files || !inp.files[0] || typeof jsQR === 'undefined') return;
    const img = new Image();
    img.onload = () => {
      const c = document.createElement('canvas');
      c.width = img.width; c.height = img.height;
      const ctx = c.getContext('2d');
      ctx.drawImage(img, 0, 0);
      const idata = ctx.getImageData(0, 0, c.width, c.height);
      const code = jsQR(idata.data, c.width, c.height);
      if (code && code.data) {
        const m = code.data.match(/[?&]s=([0-9.]+)/);
        const qty = Number(document.getElementById('sb-qty')?.value) || 1;
        if (m && document.getElementById('sb-price')) {
          document.getElementById('sb-price').value = Math.round((Number(m[1]) / qty) * 100) / 100;
        }
        document.getElementById('sb-rc-st').textContent = '✅ QR чека считан: ' + (m ? m[1] + ' ₽' : code.data.slice(0, 30));
      } else {
        alert('QR-код на фото не распознан, введите цену вручную');
      }
    };
    img.src = URL.createObjectURL(inp.files[0]);
  };
  inp.click();
}

async function confirmSupplyBuy(id, isTool) {
  const r = (tLogs || []).find(x => Number(x.id) === Number(id));
  if (!r) return;
  const name = document.getElementById('sb-name')?.value.trim();
  const qty = Number(document.getElementById('sb-qty')?.value) || 1;
  const unit = document.getElementById('sb-unit')?.value || 'шт';
  const price = Number(document.getElementById('sb-price')?.value) || 0;
  const sid = Number(document.getElementById('sb-stage')?.value || 0);
  if (!name) return alert('Укажите наименование');

  const btn = document.getElementById('btn-sb-ok');
  if (btn) { btn.disabled = true; btn.textContent = 'Сохранение...'; }
  const receiptPhoto = await uploadToolPhoto('sb-receipt');

  if (isTool) {
    const created = await api('tools', 'POST', { name, purchase_date: new Date().toISOString().slice(0, 10), price: price || null, photo_url: receiptPhoto, status: 'stock', object_id: 1 });
    const item = Array.isArray(created) ? created[0] : created;
    if (item) await api('tools?id=eq.' + item.id, 'PATCH', { inv_number: String(item.id).padStart(3, '0') });
  } else {
    const existing = cons.find(c => c.name.trim().toLowerCase() === name.toLowerCase() && (c.unit || 'шт') === unit);
    const addToStock = sid > 0 ? 0 : qty;
    if (existing) {
      await api('consumables?id=eq.' + existing.id, 'PATCH', { qty: Number(existing.qty || 0) + addToStock, price: price || existing.price });
    } else if (addToStock > 0) {
      await api('consumables', 'POST', { name, qty: addToStock, unit, price });
    }
    if (sid > 0) {
      const markup = typeof getMatMarkupPct === 'function' ? getMatMarkupPct() : 20;
      const clientP = price ? Math.round(price * (1 + markup / 100)) : 0;
      await api('stage_items', 'POST', { stage_id: sid, estimate_type: 'fact', item_kind: 'mat', name, unit, qty, cost_price: price, client_price: clientP });
    }
    if (receiptPhoto && Number(r.object_id) > 1) {
      await api('object_docs', 'POST', { object_id: Number(r.object_id), title: `🧾 Чек закупки: ${name}`, url: receiptPhoto });
    }
  }

  const doneTxt = `[КУПЛЕНО] ${name} (${qty} ${isTool ? 'шт' : unit}${price ? ', ' + price + ' ₽' : ''}) — ${user.name}`;
  await api(`logs?id=eq.${id}`, 'PATCH', { comment: doneTxt.slice(0, 250) });
  await refresh();
  openSupplyModal();
}
function getConsTrash() {
  try {
    const raw = JSON.parse(localStorage.getItem('portal_cons_trash') || '[]');
    const dayMs = 24 * 60 * 60 * 1000;
    const valid = raw.filter(x => (Date.now() - Number(x.deletedAt || 0)) < dayMs);
    if (valid.length !== raw.length) localStorage.setItem('portal_cons_trash', JSON.stringify(valid));
    return valid;
  } catch (e) { return []; }
}

function toggleToolSelectMode() {
  window._toolSelectMode = !window._toolSelectMode;
  window._toolSelectedIds = new Set();
  renderToolsMod();
}

function toggleToolSelId(id) {
  const set = window._toolSelectedIds || (window._toolSelectedIds = new Set());
  const num = Number(id);
  if (set.has(num)) set.delete(num); else set.add(num);
  renderToolsMod();
}

function toggleSelectAllTools() {
  const q = (document.getElementById('t-search')?.value || '').trim().toLowerCase();
  const visible = tools.filter(t => {
    const status = t.status || 'stock';
    if (toolFilter !== 'all' && status !== toolFilter) return false;
    if (!q) return true;
    const h = emps.find(e => e.id === t.holder_id);
    const code = (t.inv_number || ('TOOL-' + t.id)).toLowerCase();
    return t.name.toLowerCase().includes(q) || code.includes(q) || (h && h.name.toLowerCase().includes(q));
  });
  const set = window._toolSelectedIds || (window._toolSelectedIds = new Set());
  if (set.size === visible.length) set.clear();
  else visible.forEach(t => set.add(Number(t.id)));
  renderToolsMod();
}

function openBulkToolAssignModal() {
  const set = window._toolSelectedIds || new Set();
  if (!set.size) return;
  const activeObjs = objs.filter(x => x.id !== 1);
  const empOpts = emps.filter(e => e.role !== 'office').map(e => `<option value="${e.id}" ${Number(e.id) === Number(user.id) ? 'selected' : ''}>${e.name}</option>`).join('');
  const objOpts = '<option value="1">На руках (без привязки к объекту)</option>' + activeObjs.map(o => `<option value="${o.id}">${o.name}</option>`).join('');

  openModal(`<h3>Выдать инструмент (${set.size} шт.)</h3>
    <label style="font-size:12px;color:#64748b;">Кому выдать:</label>
    <select id="bulk-t-emp">${empOpts}</select>
    <label style="font-size:12px;color:#64748b;">На какой объект:</label>
    <select id="bulk-t-obj">${objOpts}</select>
    <div class="row" style="margin-top:10px;gap:8px;">
      <button type="button" id="btn-bulk-assign" onclick="confirmBulkToolAssign()" class="btn-green" style="flex:1.3;margin:0;">Выдать</button>
      <button type="button" onclick="closeModal()" class="btn-red" style="flex:1;margin:0;">Отмена</button>
    </div>`);
}

async function confirmBulkToolAssign() {
  const set = window._toolSelectedIds || new Set();
  if (!set.size) return;
  const btn = document.getElementById('btn-bulk-assign');
  if (btn) btn.textContent = 'Сохранение...';
  const empId = Number(document.getElementById('bulk-t-emp')?.value || user.id);
  const objId = Number(document.getElementById('bulk-t-obj')?.value || 1);
  const nowIso = new Date().toISOString();

  for (const tid of Array.from(set)) {
    await api('tools?id=eq.' + tid, 'PATCH', { status: 'work', holder_id: empId, object_id: objId });
    await api('logs', 'POST', { tool_id: tid, employee_id: empId, action: 'Выдан в работу', object_id: objId, created_at: nowIso });
  }
  window._toolSelectMode = false;
  window._toolSelectedIds = new Set();
  closeModal();
  await refresh();
}

async function bulkToolReturnToStock() {
  const set = window._toolSelectedIds || new Set();
  if (!set.size) return;
  if (!(await uiConfirm(`Вернуть выбранный инструмент (${set.size} шт.) на склад?`))) return;
  const nowIso = new Date().toISOString();
  for (const tid of Array.from(set)) {
    await api('tools?id=eq.' + tid, 'PATCH', { status: 'stock', holder_id: null, object_id: 1 });
    await api('logs', 'POST', { tool_id: tid, employee_id: user.id, action: 'Возвращён на склад', object_id: 1, created_at: nowIso });
  }
  window._toolSelectMode = false;
  window._toolSelectedIds = new Set();
  await refresh();
}

function toggleConsSelectMode() {
  window._consSelectMode = !window._consSelectMode;
  window._consSelectedIds = new Set();
  renderToolsMod();
}

function toggleConsSelId(id) {
  const set = window._consSelectedIds || (window._consSelectedIds = new Set());
  const num = Number(id);
  if (set.has(num)) set.delete(num); else set.add(num);
  renderToolsMod();
}

function toggleSelectAllCons() {
  const q = (document.getElementById('c-search')?.value || '').trim().toLowerCase();
  const visible = cons.filter(c => Number(c.qty || 0) > 0 && (!q || c.name.toLowerCase().includes(q)));
  const set = window._consSelectedIds || (window._consSelectedIds = new Set());
  if (set.size === visible.length) set.clear();
  else visible.forEach(c => set.add(Number(c.id)));
  renderToolsMod();
}

async function deleteSelectedConsToTrash() {
  const set = window._consSelectedIds || new Set();
  if (!set.size) return;
  const selectedItems = cons.filter(c => set.has(Number(c.id)) && Number(c.qty || 0) > 0);
  if (!selectedItems.length) return;
  if (!(await uiConfirm(`Перенести выбранные материалы (${selectedItems.length} поз.) в корзину на 24 часа?`))) return;

  const prev = typeof getConsTrash === 'function' ? getConsTrash() : [];
  const now = Date.now();
  const nextTrash = [
    ...prev,
    ...selectedItems.map(c => ({ id: c.id, name: c.name, unit: c.unit || 'шт', qty: Number(c.qty || 0), price: Number(c.price || 0), deletedAt: now }))
  ];
  localStorage.setItem('portal_cons_trash', JSON.stringify(nextTrash));

  for (const c of selectedItems) {
    await api('consumables?id=eq.' + c.id, 'PATCH', { qty: 0 });
  }
  await api('logs', 'POST', { employee_id: user.id, object_id: 1, action: `Удаление со склада в корзину (${selectedItems.length} поз.)` });
  window._consSelectMode = false;
  window._consSelectedIds = new Set();
  await refresh();
}

function openConsTrashModal() {
  const list = getConsTrash();
  const rows = list.map((it, idx) => {
    const hrsLeft = Math.max(1, Math.ceil((24 * 60 * 60 * 1000 - (Date.now() - it.deletedAt)) / 3600000));
    return `<div class="list-row" style="padding:7px 0;">
      <div style="flex:1;min-width:0;"><strong>${it.name}</strong><br><small style="color:#64748b;">Остаток: ${it.qty} ${it.unit} · осталось ~${hrsLeft} ч.</small></div>
      <button type="button" onclick="restoreConsFromTrash(${idx})" class="btn-sm btn-green" style="width:auto;margin:0;padding:5px 10px;">Вернуть</button>
    </div>`;
  }).join('');

  openModal(`<h3>🗑️ Корзина склада (24 часа)</h3>
    <p style="font-size:12px;color:#64748b;margin-bottom:8px;">Удалённые остатки хранятся 24 часа, после чего очищаются автоматически:</p>
    <div style="max-height:42vh;overflow-y:auto;margin-bottom:10px;">${rows || '<div style="text-align:center;color:#94a3b8;padding:12px;">Корзина пуста</div>'}</div>
    <div class="row" style="gap:8px;">
      ${list.length > 0 ? `<button type="button" onclick="restoreAllConsFromTrash()" class="btn-green" style="flex:1.4;margin:0;">Вернуть всё (${list.length})</button>` : ''}
      <button type="button" onclick="closeModal()" class="btn-dark" style="flex:1;margin:0;">Закрыть</button>
    </div>`);
}

async function restoreConsFromTrash(idx) {
  const list = getConsTrash();
  const it = list[idx];
  if (!it) return;
  const exist = cons.find(c => Number(c.id) === Number(it.id));
  if (exist) {
    await api('consumables?id=eq.' + exist.id, 'PATCH', { qty: Number(exist.qty || 0) + Number(it.qty || 0) });
  } else {
    await api('consumables', 'POST', { name: it.name, unit: it.unit, qty: it.qty, price: it.price });
  }
  list.splice(idx, 1);
  localStorage.setItem('portal_cons_trash', JSON.stringify(list));
  await refresh();
  if (list.length) openConsTrashModal(); else closeModal();
}

async function restoreAllConsFromTrash() {
  const list = getConsTrash();
  if (!list.length) return;
  for (const it of list) {
    const exist = cons.find(c => Number(c.id) === Number(it.id));
    if (exist) {
      await api('consumables?id=eq.' + exist.id, 'PATCH', { qty: Number(exist.qty || 0) + Number(it.qty || 0) });
    } else {
      await api('consumables', 'POST', { name: it.name, unit: it.unit, qty: it.qty, price: it.price });
    }
  }
  localStorage.removeItem('portal_cons_trash');
  closeModal();
  await refresh();
}
function openAdvanceGiveModal() {
  const staff = (emps || []).filter(e => e.role !== 'admin');
  if (!staff.length) return alert('Сначала добавьте сотрудников');
  const opts = staff.map(e => `<option value="${e.id}">${e.name} (${e.job_title || roleName(e.role)})</option>`).join('');
  const today = new Date().toISOString().slice(0, 10);
  openModal(`<h3>💵 Выдать деньги в подотчёт</h3>
    <p style="font-size:12px;color:#64748b;margin:0 0 8px;">Аванс на закупку материалов и расходников (не вычитается из зарплаты):</p>
    <label style="font-size:12px;color:#64748b;">Сотрудник:</label>
    <select id="adv-emp">${opts}</select>
    <div class="row" style="gap:6px;">
      <div style="flex:1;"><label style="font-size:12px;color:#64748b;">Сумма, ₽:</label><input id="adv-sum" type="number" placeholder="Напр. 10000"></div>
      <div style="flex:1;"><label style="font-size:12px;color:#64748b;">Дата:</label><input id="adv-date" type="date" value="${today}"></div>
    </div>
    <input id="adv-note" placeholder="На что выдано (напр. Кабель и автоматы)">
    <div class="row">
      <button type="button" onclick="saveAdvanceGive()" class="btn-green">Выдать в подотчёт</button>
      <button type="button" onclick="closeModal()" class="btn-dark">Отмена</button>
    </div>`);
}

async function saveAdvanceGive() {
  const eid = Number(document.getElementById('adv-emp')?.value);
  const sum = Number(document.getElementById('adv-sum')?.value || 0);
  const dt = document.getElementById('adv-date')?.value || new Date().toISOString().slice(0, 10);
  const note = (document.getElementById('adv-note')?.value || '').trim();
  if (!eid || sum <= 0) return alert('Укажите сотрудника и сумму больше 0');
  const emp = (emps || []).find(e => Number(e.id) === eid);
  await api('logs', 'POST', {
    tool_id: null,
    employee_id: eid,
    action: 'Подотчёт аванс',
    comment: `SUM:${sum} | DATE:${dt} | ${emp ? emp.name : ''}${note ? ' · ' + note : ''}`
  });
  closeModal();
  await refresh();
}

async function delAdvanceLog(id) {
  if (!(await uiConfirm('Удалить запись о выдаче в подотчёт?'))) return;
  await api(`logs?id=eq.${id}`, 'DELETE');
  await refresh();
}

(function installAdvanceSubledger() {
  return;
  let busy = false;
  const renderAdvanceCard = () => {
    if (busy) return;
    const recBox = document.getElementById('s-sec-receipts');
    if (!recBox || recBox.classList.contains('hidden')) return;
    busy = true;
    try {
      let card = document.getElementById('advance-subledger-card');
      if (!card) {
        card = document.createElement('div');
        card.id = 'advance-subledger-card';
        card.className = 'card';
        card.style.cssText = 'background:#f8fafc;border:1px solid #cbd5e1;';
        recBox.insertBefore(card, recBox.firstChild);
      }

      const isAdmin = user?.role === 'admin';
      const advLogs = (tLogs || []).filter(l => l.action === 'Подотчёт аванс');
      const recLogs = (tLogs || []).filter(l => l.action === 'Подотчётный чек');

      const balances = {};
      advLogs.forEach(l => {
        const eid = Number(l.employee_id);
        const sum = Number((String(l.comment || '').match(/SUM:([0-9.]+)/) || [])[1]) || 0;
        balances[eid] = (balances[eid] || 0) + sum;
      });
      recLogs.forEach(l => {
        if (/^\[ВОЗМЕЩЕНО\]/.test(String(l.comment || ''))) return;
        const eid = Number(l.employee_id);
        const sum = Number((String(l.comment || '').match(/SUM:([0-9.]+)/) || [])[1]) || 0;
        balances[eid] = (balances[eid] || 0) - sum;
      });

      const visibleEmps = isAdmin ? (emps || []).filter(e => balances[e.id] && Math.abs(balances[e.id]) > 0) : (emps || []).filter(e => Number(e.id) === Number(user?.id));
      const balHtml = visibleEmps.map(e => {
        const b = balances[e.id] || 0;
        const statusTxt = b > 0
          ? `На руках у сотрудника: <strong style="color:#d97706;">${b.toLocaleString('ru-RU')} ₽</strong>`
          : (b < 0 ? `Перерасход (мы должны): <strong style="color:#e11d48;">${Math.abs(b).toLocaleString('ru-RU')} ₽</strong>` : `Расчёт в ноль: <strong style="color:#059669;">0 ₽</strong>`);
        return `<div style="font-size:12.5px;padding:4px 0;border-bottom:1px dashed #e2e8f0;"><strong>${e.name}:</strong> ${statusTxt}</div>`;
      }).join('');

      const recentAdv = advLogs.filter(l => isAdmin || Number(l.employee_id) === Number(user?.id)).slice(-5).reverse();
      const historyHtml = recentAdv.map(l => {
        const sum = Number((String(l.comment || '').match(/SUM:([0-9.]+)/) || [])[1]) || 0;
        const dtRaw = (String(l.comment || '').match(/DATE:([0-9-]+)/) || [])[1] || String(l.created_at || '').slice(0, 10);
        const cleanTxt = String(l.comment || '').replace(/SUM:[0-9.]+\s*\|\s*/g, '').replace(/DATE:[0-9-]+\s*\|\s*/g, '');
        return `<div class="list-row" style="padding:5px 0;font-size:12px;">
          <div><strong>+${sum.toLocaleString('ru-RU')} ₽</strong> <small style="color:#64748b;">(${fmtDate(dtRaw)}) · ${cleanTxt}</small></div>
          ${isAdmin ? `<button type="button" onclick="delAdvanceLog(${l.id})" class="btn-sm btn-red btn-icon" title="Удалить">✕</button>` : ''}
        </div>`;
      }).join('');

      const nextHtml = `<div class="row" style="justify-content:space-between;align-items:center;gap:6px;margin-bottom:6px;">
        <h4 style="margin:0;color:#0f172a;">💵 Деньги в подотчёт (на закупки)</h4>
        ${isAdmin ? `<button type="button" onclick="openAdvanceGiveModal()" class="btn-sm btn-green" style="width:auto;margin:0;padding:6px 10px;white-space:nowrap;">+ Выдать</button>` : ''}
      </div>
      ${balHtml || '<div style="font-size:12px;color:#64748b;">Активных подотчётных сумм нет</div>'}
      ${historyHtml ? `<div style="margin-top:6px;"><small style="color:#64748b;font-weight:700;">Последние выдачи:</small>${historyHtml}</div>` : ''}`;

      if (card.innerHTML !== nextHtml) card.innerHTML = nextHtml;
    } finally {
      setTimeout(() => { busy = false; }, 120);
    }
  };

  const obs = new MutationObserver(() => renderAdvanceCard());
  const init = () => {
    renderAdvanceCard();
    const recBox = document.getElementById('s-sec-receipts');
    if (recBox) obs.observe(recBox, { attributes: true, attributeFilter: ['class'] });
  };
  if (document.readyState === 'loading') window.addEventListener('DOMContentLoaded', init);
  else init();
})();

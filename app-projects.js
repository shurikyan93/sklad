let curObjId = null, curStageId = null, curEstType = 'fact', projFilter = 'all', curSalTab = 'works';
function stopReceiptCam() {}
let workMode = 'piece', recStream = null, recTimer = null, lastReceiptQR = '';

function renderProjectsMod() {
  if (!document.getElementById('p-view-list').classList.contains('hidden')) renderProjList();
  else if (!document.getElementById('p-view-stages').classList.contains('hidden')) openObj(curObjId);
  else if (!document.getElementById('p-view-stage-detail').classList.contains('hidden')) renderStageDetail();
}

function setProjFilter(f) { projFilter = f; renderProjList(); }

function backToObjList() {
  curObjId = null; curStageId = null;
  stopReceiptCam();
  document.getElementById('p-view-list').classList.remove('hidden');
  document.getElementById('p-view-stages').classList.add('hidden');
  document.getElementById('p-view-stage-detail').classList.add('hidden');
  document.getElementById('fab-add-stage')?.classList.add('hidden');
  const isStaff = user && (user.role === 'admin' || user.role === 'foreman');
  const fab = document.getElementById('fab-add-obj');
  if (fab) {
    fab.classList.toggle('hidden', !isStaff);
    fab.setAttribute('onclick', 'openAddObjModal()');
    fab.title = 'Добавить объект';
  }
  renderProjList();
}

function getStageStatus(s) {
  if (s.status !== 'done') return 'work';
  const items = stageItems.filter(i => Number(i.stage_id) === Number(s.id) && i.estimate_type === 'fact');
  const totalClient = items.reduce((a, b) => a + Number(b.qty || 0) * Number(b.client_price || 0), 0);
  const paidSum = stagePays.filter(p => Number(p.stage_id) === Number(s.id)).reduce((a, b) => a + Number(b.amount || 0), 0);
  return paidSum < totalClient ? 'wait_pay' : 'done';
}

function getObjStatus(oid) {
  const oStages = stages.filter(s => Number(s.object_id) === Number(oid));
  if (!oStages.length) return 'work';
  if (oStages.some(s => getStageStatus(s) === 'work')) return 'work';
  if (oStages.some(s => getStageStatus(s) === 'wait_pay')) return 'wait_pay';
  return 'done';
}

function getObjLastTs(oid) {
  const o = objs.find(x => Number(x.id) === Number(oid));
  let maxTs = o && o.created_at ? new Date(o.created_at).getTime() : Number(oid) * 1000;
  const oStages = stages.filter(s => Number(s.object_id) === Number(oid));
  const stIds = new Set(oStages.map(s => Number(s.id)));
  oStages.forEach(s => { if (s.created_at) maxTs = Math.max(maxTs, new Date(s.created_at).getTime()); });
  stageItems.filter(i => stIds.has(Number(i.stage_id))).forEach(i => { if (i.created_at) maxTs = Math.max(maxTs, new Date(i.created_at).getTime()); });
  stagePays.filter(p => Number(p.object_id) === Number(oid) || stIds.has(Number(p.stage_id))).forEach(p => { if (p.created_at) maxTs = Math.max(maxTs, new Date(p.created_at).getTime()); });
  wLogs.filter(w => Number(w.object_id) === Number(oid) || stIds.has(Number(w.stage_id))).forEach(w => { if (w.created_at) maxTs = Math.max(maxTs, new Date(w.created_at).getTime()); });
  return maxTs;
}

function renderProjList() {
  if (curObjId) return;
  const stNames = { work: 'В работе', wait_pay: 'Ждёт оплаты', done: 'Завершён' };
  const stOrder = { work: 1, wait_pay: 2, done: 3 };
  const q = (document.getElementById('p-search')?.value || '').trim().toLowerCase();
  const isStaff = user && (user.role === 'admin' || user.role === 'foreman');
  const fab = document.getElementById('fab-add-obj');
  if (fab) {
    fab.classList.toggle('hidden', !isStaff);
    fab.setAttribute('onclick', 'openAddObjModal()');
    fab.title = 'Добавить объект';
  }

  ['all', 'work', 'done'].forEach(f => {
    const b = document.getElementById('pf-' + f);
    if (b) {
      b.className = 'filter-pill' + (projFilter === f ? ' active' : '');
      b.style.opacity = '1';
    }
  });

  const list = objs.filter(o => o.id !== 1)
    .filter(o => (projFilter === 'all' || getObjStatus(o.id) === projFilter) && (!q || o.name.toLowerCase().includes(q) || (o.address || '').toLowerCase().includes(q)))
    .sort((a, b) => {
      const sa = stOrder[getObjStatus(a.id)] || 9;
      const sb = stOrder[getObjStatus(b.id)] || 9;
      if (sa !== sb) return sa - sb;
      return getObjLastTs(b.id) - getObjLastTs(a.id);
    });

    const trashCnt = typeof getDeletedItemsTrash === 'function' ? getDeletedItemsTrash().length : 0;
  const topBarBtns = isStaff
    ? `<div class="row" style="gap:8px;margin-bottom:8px;">
        <button type="button" onclick="openAddObjModal()" class="btn-green" style="flex:1;margin:0;">+ Добавить объект</button>
        ${trashCnt > 0 ? `<button type="button" onclick="openItemsTrashModal()" class="btn-sm btn-amber" style="width:auto;margin:0;padding:10px 12px;white-space:nowrap;">${TRASH_SVG} <span>Корзина (${trashCnt})</span></button>` : ''}
      </div>`
    : '';
  const topActsSlot = document.getElementById('p-top-actions');
  if (topActsSlot) topActsSlot.innerHTML = topBarBtns;

  document.getElementById('p-list').innerHTML = (list.map(o => {
    const st = getObjStatus(o.id);
    const oStages = stages.filter(s => Number(s.object_id) === Number(o.id));
    const stIds = new Set(oStages.map(s => Number(s.id)));
    const cleanAddr = cleanObjAddress(o.address);
    const badges = [];
    if (isStaff) {
      const paid = stagePays.filter(p => Number(p.object_id) === Number(o.id) || stIds.has(Number(p.stage_id))).reduce((s, p) => s + Number(p.amount || 0), 0);
      const matCost = stageItems.filter(i => i.estimate_type === 'fact' && i.item_kind === 'mat' && stIds.has(Number(i.stage_id))).reduce((s, i) => s + Number(i.qty || 0) * Number(i.cost_price || 0), 0);
      const wCost = wLogs.filter(w => w.status === 'approved' && (Number(w.object_id) === Number(o.id) || stIds.has(Number(w.stage_id)))).reduce((s, w) => s + Number(w.total || 0), 0);
      const stuckCnt = tools.filter(t => Number(t.object_id) === Number(o.id)).length;
      if (st === 'done' && stuckCnt > 0) badges.push(`<span class="badge work" style="font-size:10px;">🔧 Инструмент: ${stuckCnt} шт.</span>`);
      const profitObj = paid - (matCost + wCost);
      if (st === 'done') badges.push(`<span class="badge ${profitObj >= 0 ? 'stock' : 'repair'}" style="font-size:10px;">💰 Прибыль: ${profitObj >= 0 ? '+' : ''}${profitObj.toLocaleString('ru-RU')} ₽</span>`);
    }
    const tagsHtml = badges.length ? `<div class="row" style="gap:4px;margin-top:5px;flex-wrap:wrap;">${badges.join('')}</div>` : '';
        return `<div class="card" onclick="openObj(${o.id})" style="cursor:pointer;"><div class="row" style="justify-content:space-between;align-items:flex-start;"><div><strong>${o.name}</strong><br><small style="color:#64748b;">Этапов: ${oStages.length}${cleanAddr ? ' · ' + cleanAddr : ''}</small>${tagsHtml}</div><span class="badge ${st}">${stNames[st]}</span></div></div>`;
  }).join('') || '<div class="card" style="text-align:center;color:#94a3b8;">Объектов не найдено</div>');
}

function cleanObjAddress(addr) {
  return String(addr || '').replace(/\s*\[(cash|no_vat|vat)\]/gi, '').trim();
}

function getWorkPriceForObj(w) {
  return Number(w?.client_rate || 0);
}

function openAddObjModal() {
  openModal(`<h3>🏗️ Новый объект</h3>
    <input id="new-obj-name" placeholder="Название объекта (напр. ЖК Солнечный)">
    <input id="new-obj-addr" placeholder="Адрес объекта (улица, дом)">
    <div class="row"><button type="button" onclick="createNewObj()" class="btn-green">Создать</button><button type="button" onclick="closeModal()" class="btn-red">Отмена</button></div>`);
}

async function createNewObj() {
  const name = document.getElementById('new-obj-name').value.trim();
  const address = document.getElementById('new-obj-addr').value.trim();
  if (!name) return alert('Укажите название объекта');
  await api('objects', 'POST', { name, address, is_active: true });
  closeModal();
  await refresh();
}

function editObjModal(id) {
  const o = objs.find(x => Number(x.id) === Number(id));
  if (!o) return;
  const canDel = user && (user.role === 'admin' || user.role === 'foreman');
  openModal(`<h3>✏️ Редактировать объект</h3>
    <input id="ed-o-name" value="${String(o.name || '').replace(/"/g, '&quot;')}" placeholder="Название объекта">
    <input id="ed-o-addr" value="${cleanObjAddress(o.address).replace(/"/g, '&quot;')}" placeholder="Адрес">
    <div class="row"><button type="button" onclick="saveObjEdit(${id})" class="btn-green">Сохранить</button><button type="button" onclick="closeModal()" class="btn-dark">Отмена</button></div>
    ${canDel ? `<div style="margin-top:12px;padding-top:10px;border-top:1px solid #e2e8f0;"><button type="button" onclick="closeModal();delObj(${id})" class="btn-red" style="width:100%;display:inline-flex;align-items:center;justify-content:center;gap:6px;">${TRASH_SVG} <span>Удалить объект целиком</span></button></div>` : ''}`);
}

async function saveObjEdit(id) {
  const name = document.getElementById('ed-o-name').value.trim();
  const address = document.getElementById('ed-o-addr').value.trim();
  if (!name) return alert('Укажите название объекта');
  await api(`objects?id=eq.${id}`, 'PATCH', { name, address });
  closeModal();
  await refresh();
}

function copyClientLink(oid) {
  const o = objs.find(x => Number(x.id) === Number(oid));
  const base = location.origin + location.pathname;
  const link = `${base}?client_obj=${oid}`;
  const stIds = new Set(stages.filter(s => Number(s.object_id) === Number(oid)).map(s => Number(s.id)));
  const totalClient = stageItems.filter(i => i.estimate_type === 'fact' && stIds.has(Number(i.stage_id))).reduce((a, b) => a + Number(b.qty || 0) * Number(b.client_price || 0), 0);
  const paidTotal = stagePays.filter(p => Number(p.object_id) === Number(oid) || stIds.has(Number(p.stage_id))).reduce((a, b) => a + Number(b.amount || 0), 0);
  const rest = Math.max(0, totalClient - paidTotal);
  const msgOnly = `Здравствуйте! Ход выполнения работ и смета по объекту «${o ? o.name : ''}»${rest > 0 ? ` (текущий остаток к оплате: ${rest.toLocaleString('ru-RU')} ₽)` : ''}:`;
  const fullText = `${msgOnly}\n${link}`;

  if (navigator.share) {
    navigator.share({ title: o ? o.name : 'Кабинет заказчика', text: msgOnly, url: link }).catch(() => {});
  } else {
    const waUrl = 'https://wa.me' + '?text=' + encodeURIComponent(fullText);
    const tgUrl = 'https://t.me' + 'share/url?url=' + encodeURIComponent(link) + '&text=' + encodeURIComponent(msgOnly);
    openModal(`<h3>📲 Отправить ссылку заказчику</h3>
      <p style="font-size:12px;color:#475569;background:#f8fafc;padding:8px;border-radius:8px;white-space:pre-line;">${fullText}</p>
      <div class="row" style="margin-bottom:8px;">
        <a href="${waUrl}" target="_blank" rel="noopener" class="btn-green" style="flex:1;text-align:center;text-decoration:none;padding:10px;border-radius:10px;font-weight:bold;">WhatsApp</a>
        <a href="${tgUrl}" target="_blank" rel="noopener" class="btn-purple" style="flex:1;text-align:center;text-decoration:none;padding:10px;border-radius:10px;font-weight:bold;">Telegram</a>
      </div>
      <div class="row">
        <button type="button" onclick="navigator.clipboard?.writeText('${link}');alert('Ссылка скопирована!')" class="btn-dark">📋 Скопировать</button>
        <button type="button" onclick="closeModal()" class="btn-red">Закрыть</button>
      </div>`);
  }
}

function openAddDocModal(oid) {
  openModal(`<h3>📄 Добавить документ или схему</h3>
    <input id="doc-title" placeholder="Название (напр. Схема щита 1 этаж)">
    <label style="display:flex;align-items:center;justify-content:center;gap:6px;padding:11px;margin:4px 0 8px;background:#f8fafc;border:1px dashed #cbd5e1;border-radius:10px;font-size:13px;font-weight:600;color:#334155;cursor:pointer;">
      📷 <span id="doc-file-lbl">Выбрать фото или PDF с устройства</span>
      <input id="doc-file" type="file" accept="image/*,.pdf" class="hidden" onchange="onDocFilePicked(this)">
    </label>
    <div style="text-align:center;font-size:11px;color:#94a3b8;margin:4px 0;">— или вставьте ссылку на облако —</div>
    <input id="doc-url" placeholder="https://yandex.ru...">
    <div class="row"><button id="btn-save-doc" onclick="saveObjDoc(${oid})" class="btn-green">Сохранить</button><button onclick="closeModal()" class="btn-red">Отмена</button></div>`);
}

function onDocFilePicked(inp) {
  const f = inp?.files?.[0];
  const lbl = document.getElementById('doc-file-lbl');
  const titleInp = document.getElementById('doc-title');
  if (!f) {
    if (lbl) lbl.textContent = 'Выбрать фото или PDF с устройства';
    return;
  }
  const kb = Math.max(1, Math.round(f.size / 1024));
  const isPdf = f.type === 'application/pdf' || f.name.toLowerCase().endsWith('.pdf');
  if (lbl) lbl.textContent = `✅ ${isPdf ? 'PDF выбран' : 'Фото выбрано'} (${kb} КБ)`;
  if (titleInp && !titleInp.value.trim()) {
    const clean = f.name.replace(/\.[^.]+$/, '');
    titleInp.value = /^\d{8,}/.test(clean)
      ? `${isPdf ? 'Документ' : 'Фото / схема'} от ${new Date().toLocaleDateString('ru-RU')}`
      : clean;
  }
}

async function saveObjDoc(oid) {
  const title = document.getElementById('doc-title')?.value.trim();
  const fileInp = document.getElementById('doc-file');
  let url = document.getElementById('doc-url')?.value.trim();
  if (!title) return alert('Укажите название документа');

  const btn = document.getElementById('btn-save-doc');
  if (btn) { btn.disabled = true; btn.textContent = '⏳ Обработка...'; }

  if (fileInp && fileInp.files && fileInp.files.length) {
    const file = fileInp.files[0];
    if (file.type.startsWith('image/')) {
      if (btn) btn.textContent = '⏳ Сжимаем фото...';
      url = await new Promise(resolve => {
        const img = new Image();
        img.onload = () => {
          const scale = Math.min(1, 900 / Math.max(img.width, img.height));
          const c = document.createElement('canvas');
          c.width = Math.round(img.width * scale);
          c.height = Math.round(img.height * scale);
          c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
          resolve(c.toDataURL('image/jpeg', 0.72));
        };
        img.onerror = () => resolve(null);
        img.src = URL.createObjectURL(file);
      });
    } else if (file.size <= 2.5 * 1024 * 1024) {
      url = await new Promise(resolve => {
        const r = new FileReader();
        r.onload = () => resolve(r.result);
        r.onerror = () => resolve(null);
        r.readAsDataURL(file);
      });
    } else {
      if (btn) { btn.disabled = false; btn.textContent = 'Сохранить'; }
      return alert('PDF-файл больше 2.5 МБ лучше загрузить на Яндекс.Диск и вставить ссылку');
    }
  } else if (url && !/^https?:\/\//i.test(url)) {
    url = 'https://' + url;
  }

  if (!url) {
    if (btn) { btn.disabled = false; btn.textContent = 'Сохранить'; }
    return alert('Выберите файл с устройства или вставьте ссылку');
  }
  if (btn) btn.textContent = '⏳ Отправляем...';
  await api('object_docs', 'POST', { object_id: oid, title, url });
  closeModal();
  await refresh();
}

const SHARE_SVG = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.59" y1="13.51" x2="15.42" y2="17.49"/><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"/></svg>';
const DL_SVG = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>';

async function sendOrSavePdfWorker(worker, cleanName, title, text, shareMode) {
  if (shareMode && navigator.share && navigator.canShare) {
    try {
      const pdfBlob = await worker.outputPdf('blob');
      const pdfFile = new File([pdfBlob], cleanName, { type: 'application/pdf' });
      if (navigator.canShare({ files: [pdfFile] })) {
        await navigator.share({ files: [pdfFile], title, text });
        return;
      }
    } catch (e) { if (e && e.name === 'AbortError') return; }
  }
  worker.save();
}

function exportObjActPDF(oid) {
  const o = objs.find(x => Number(x.id) === Number(oid));
  if (!o) return;
  const oStages = stages.filter(s => Number(s.object_id) === Number(oid));
  if (!oStages.length) return alert('В этом объекте пока нет этапов');

  const rowsHtml = oStages.map(s => {
    const stSum = stageItems.filter(i => Number(i.stage_id) === Number(s.id) && i.estimate_type === 'fact').reduce((a, b) => a + Number(b.qty || 0) * Number(b.client_price || 0), 0);
    return `<label class="list-row" style="cursor:pointer;gap:10px;padding:8px 2px;"><input type="checkbox" class="rep-st-chk" value="${s.id}" checked style="width:19px;height:19px;margin:0;accent-color:#059669;"><div style="flex:1;min-width:0;"><strong>${s.name}</strong><br><small style="color:#64748b;">Выполнено: ${stSum.toLocaleString('ru-RU')} ₽</small></div></label>`;
  }).join('');

  openModal(`<h3>📄 Отчёт о выполненных работах</h3>
    <p style="font-size:12px;color:#64748b;margin:0 0 8px;">Отметьте этапы для включения в отчёт:</p>
    <div style="flex:1;min-height:140px;overflow-y:auto;border-top:1px solid #e2e8f0;margin-bottom:10px;">${rowsHtml}</div>
    <div class="row" style="gap:6px;">
      <button type="button" onclick="runSelectedStagesReportPDF(${oid}, true)" class="btn-green" title="Отправить в мессенджер" style="width:46px;height:42px;padding:0;margin:0;flex-shrink:0;">${SHARE_SVG}</button>
      <button type="button" onclick="runSelectedStagesReportPDF(${oid}, false)" class="btn-purple" style="flex:1;height:42px;margin:0;gap:6px;">${DL_SVG} <span>Скачать PDF</span></button>
      <button type="button" onclick="closeModal()" class="btn-dark" style="width:auto;height:42px;padding:0 14px;margin:0;">Отмена</button>
    </div>`);
}

async function sendJsPdfDoc(doc, cleanName, title, text, shareMode) {
  if (shareMode && navigator.share && navigator.canShare) {
    try {
      const pdfBlob = doc.output('blob');
      const pdfFile = new File([pdfBlob], cleanName, { type: 'application/pdf' });
      if (navigator.canShare({ files: [pdfFile] })) {
        await navigator.share({ files: [pdfFile], title, text });
        return;
      }
    } catch (e) { if (e && e.name === 'AbortError') return; }
  }
  doc.save(cleanName);
}

function drawJsPdfCompanyHeader(doc) {
  const cmp = typeof getCompanyProfile === 'function' ? getCompanyProfile() : {};
  let curY = 14;
  if (cmp.enabled && (cmp.name || cmp.phone || cmp.address || cmp.logo)) {
    if (cmp.logo) {
      try { doc.addImage(cmp.logo, 'PNG', 14, curY - 2, 26, 12, undefined, 'FAST'); } catch (e) {}
    }
    const textX = cmp.logo ? 196 : 14;
    const align = cmp.logo ? 'right' : 'left';
    doc.setFont('Roboto', 'bold'); doc.setFontSize(11); doc.setTextColor(15, 23, 42);
    if (cmp.name) { doc.text(cmp.name, textX, curY + 2, { align }); curY += 5; }
    doc.setFont('Roboto', 'normal'); doc.setFontSize(8.5); doc.setTextColor(71, 85, 105);
    const subLine = [cmp.phone ? `Тел.: ${cmp.phone}` : '', cmp.address || ''].filter(Boolean).join(' · ');
    if (subLine) { doc.text(subLine, textX, curY + 2, { align }); curY += 5; }
    curY = Math.max(curY + 2, cmp.logo ? 28 : curY + 2);
    doc.setDrawColor(15, 23, 42); doc.setLineWidth(0.5);
    doc.line(14, curY, 196, curY);
    curY += 7;
  }
  return curY;
}

function addJsPdfPageNumbers(doc) {
  const totalPages = doc.internal.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    doc.setFont('Roboto', 'normal'); doc.setFontSize(8); doc.setTextColor(148, 163, 184);
    doc.text(`Стр. ${p} из ${totalPages}`, 196, 290, { align: 'right' });
  }
}

async function runSelectedStagesReportPDF(oid, shareMode = false) {
  const JsPDFCtor = (window.jspdf && window.jspdf.jsPDF) || window.jsPDF;
  if (!JsPDFCtor || typeof JsPDFCtor.API?.autoTable !== 'function') return alert('Модуль таблиц PDF ещё загружается');
  const o = objs.find(x => Number(x.id) === Number(oid));
  if (!o) return;
  const selIds = Array.from(document.querySelectorAll('.rep-st-chk:checked')).map(c => Number(c.value));
  if (!selIds.length) return alert('Выберите хотя бы один этап');

  closeModal();
  const doc = new JsPDFCtor({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  try { await ensureRuPdfFont(doc); } catch (e) { return alert('Ошибка загрузки шрифта PDF: ' + e.message); }

  const cleanTag = str => String(str || '').replace(/\s*\[(cash|no_vat|vat)\]/gi, '').trim();
  const objName = cleanTag(o.name);
  const objAddr = typeof cleanObjAddress === 'function' ? cleanObjAddress(o.address) : cleanTag(o.address);
  let curY = drawJsPdfCompanyHeader(doc);

  doc.setFont('Roboto', 'bold'); doc.setFontSize(14); doc.setTextColor(15, 23, 42);
  doc.text('ОТЧЁТ О ВЫПОЛНЕННЫХ РАБОТАХ', 14, curY);
  curY += 5.5;
  doc.setFont('Roboto', 'normal'); doc.setFontSize(9); doc.setTextColor(51, 65, 85);
  doc.text(`Объект: ${objName}${objAddr ? ' (' + objAddr + ')' : ''} · Дата: ${new Date().toLocaleDateString('ru-RU')}`, 14, curY);
  curY += 7;

  const selStages = stages.filter(s => selIds.includes(Number(s.id)));
  let grandTotal = 0;

  const renderSubTable = (title, list, subTotal) => {
    if (curY > 258) { doc.addPage(); curY = 14; }
    doc.setFont('Roboto', 'bold'); doc.setFontSize(9.5); doc.setTextColor(30, 41, 59);
    doc.text(title, 14, curY + 4);
    curY += 5.5;

    const bodyRows = list.map((it, idx) => {
      const qty = Number(it.qty || 0);
      const pr = Number(it.client_price || 0);
      const sum = qty * pr;
      return [
        String(idx + 1),
        it.name,
        String(qty),
        String(it.unit || 'шт').replace(/\.$/, ''),
        pr.toLocaleString('ru-RU'),
        sum.toLocaleString('ru-RU')
      ];
    });
        bodyRows.push([{ content: `Итого по разделу: ${subTotal.toLocaleString('ru-RU')} руб.`, colSpan: 6, styles: { halign: 'right', fontStyle: 'bold', fillColor: 248 } }]);

    doc.autoTable({
      startY: curY,
      margin: { left: 14, right: 14, top: 14, bottom: 14 },
      head: [['№', 'Наименование', 'Кол-во', 'Ед.', 'Цена, руб.', 'Сумма, руб.']],
      body: bodyRows,
      theme: 'grid',
      styles: { font: 'Roboto', fontSize: 8.5, cellPadding: 2.1, lineColor: 203, lineWidth: 0.2, textColor: 15, valign: 'middle' },
      headStyles: { fillColor: 226, textColor: 15, fontStyle: 'bold' },
      columnStyles: {
        0: { cellWidth: 10, halign: 'center' },
        1: { cellWidth: 'auto' },
        2: { cellWidth: 16, halign: 'right' },
        3: { cellWidth: 14, halign: 'center' },
        4: { cellWidth: 22, halign: 'right' },
        5: { cellWidth: 25, halign: 'right', fontStyle: 'bold' }
      },
      didParseCell(data) {
        if (data.section === 'head') {
          if (data.column.index === 0 || data.column.index === 3) data.cell.styles.halign = 'center';
          if (data.column.index === 2 || data.column.index === 4 || data.column.index === 5) data.cell.styles.halign = 'right';
        }
      }
    });
    curY = doc.lastAutoTable.finalY + 4;
  };

  for (const s of selStages) {
    const items = stageItems.filter(i => Number(i.stage_id) === Number(s.id) && i.estimate_type === 'fact');
    const works = items.filter(i => i.item_kind === 'work'), mats = items.filter(i => i.item_kind === 'mat');
    const wSum = works.reduce((a, b) => a + Number(b.qty || 0) * Number(b.client_price || 0), 0);
    const mSum = mats.reduce((a, b) => a + Number(b.qty || 0) * Number(b.client_price || 0), 0);
    const stSum = wSum + mSum;
    grandTotal += stSum;

    if (curY > 252) { doc.addPage(); curY = 14; }
    doc.setFillColor(241, 245, 249);
    doc.rect(14, curY, 182, 8, 'F');
    doc.setFillColor(15, 23, 42);
    doc.rect(14, curY, 1.5, 8, 'F');
    doc.setFont('Roboto', 'bold'); doc.setFontSize(10); doc.setTextColor(15, 23, 42);
    doc.text(`Этап: ${s.name}`, 18, curY + 5.4);
    doc.text(`Итого по этапу: ${stSum.toLocaleString('ru-RU')} руб.`, 193, curY + 5.4, { align: 'right' });
    curY += 9;

    if (works.length) renderSubTable('1. Выполненные работы', works, wSum);
    if (mats.length) renderSubTable(`${works.length ? '2. ' : '1. '}Материалы и комплектующие`, mats, mSum);
    curY += 2;
  }

  const selSet = new Set(selIds);
  const allObjStagesCount = stages.filter(s => Number(s.object_id) === Number(oid)).length;
  const pays = stagePays.filter(p => selSet.has(Number(p.stage_id)) || (selIds.length === allObjStagesCount && Number(p.object_id) === Number(oid)));
  const totalPaid = pays.reduce((a, b) => a + Number(b.amount || 0), 0);
  const diff = grandTotal - totalPaid;

  if (curY > 256) { doc.addPage(); curY = 14; }
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(148, 163, 184);
  doc.rect(14, curY, 182, 23, 'FD');
  doc.setFont('Roboto', 'normal'); doc.setFontSize(9.5); doc.setTextColor(15, 23, 42);
  doc.text('Итого по объекту:', 18, curY + 6);
  doc.setFont('Roboto', 'bold');
  doc.text(`${grandTotal.toLocaleString('ru-RU')} руб.`, 192, curY + 6, { align: 'right' });

  doc.setFont('Roboto', 'normal');
  doc.text('Оплачено заказчиком:', 18, curY + 12.5);
  doc.setFont('Roboto', 'bold'); doc.setTextColor(5, 150, 105);
  doc.text(`${totalPaid.toLocaleString('ru-RU')} руб.`, 192, curY + 12.5, { align: 'right' });

  doc.setTextColor(diff > 0 ? 185 : 5, diff > 0 ? 28 : 150, diff > 0 ? 28 : 105);
  doc.text(diff > 0 ? 'Остаток к оплате:' : 'Баланс расчётов:', 18, curY + 19);
  doc.text(diff > 0 ? `${diff.toLocaleString('ru-RU')} руб.` : 'Оплачено полностью', 192, curY + 19, { align: 'right' });

  addJsPdfPageNumbers(doc);
  const cleanName = `Отчет_${objName}.pdf`.replace(/[\\/:*?"<>|]/g, '_');
  await sendJsPdfDoc(doc, cleanName, `Отчёт — ${objName}`, `Отчёт о выполненных работах: ${objName}`, shareMode);
}

async function delObjDoc(id) {
  if (!(await uiConfirm('Удалить документ?'))) return;
  await api('object_docs?id=eq.' + id, 'DELETE');
  await refresh();
}

function openObj(oid) {
  curObjId = oid; stopReceiptCam();
  const isWorker = user.role === 'worker';
  document.getElementById('p-view-list').classList.add('hidden');
  document.getElementById('p-view-stage-detail').classList.add('hidden');
  const fab = document.getElementById('fab-add-obj');
  if (fab) {
    fab.classList.toggle('hidden', isWorker);
    fab.setAttribute('onclick', 'openAddStageModal()');
    fab.title = 'Добавить этап';
  }
  const box = document.getElementById('p-view-stages');
  box.classList.remove('hidden');
  const o = objs.find(x => Number(x.id) === Number(oid));
  if (!o) return backToObjList();
  const oStages = stages.filter(s => Number(s.object_id) === Number(oid));
  const docs = (typeof objDocs !== 'undefined' ? objDocs : []).filter(d => Number(d.object_id) === Number(oid) && !String(d.title || '').startsWith('[STAGE:'));
  const stNames = { work: 'В работе', wait_pay: 'Ждёт оплаты', done: 'Завершён' };

  const openDocItem = d => (!d.url || d.url.startsWith('data:image/'))
    ? `<span onclick="viewDocPhoto(${d.id})" style="color:#2563eb;font-weight:bold;font-size:13px;cursor:pointer;flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">🖼️ ${d.title}</span>`
    : `<a href="${d.url}" download="${d.title}" target="_blank" rel="noopener" style="color:#2563eb;font-weight:bold;font-size:13px;text-decoration:none;flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">📄 ${d.title} ↗</a>`;

    const docsHtml = docs.length === 0
    ? (!isWorker ? `<button type="button" onclick="openAddDocModal(${o.id})" class="btn-sm" style="width:100%;margin:0 0 8px;padding:9px 12px;background:#f8fafc;border:1px dashed #cbd5e1;color:#334155;display:flex;align-items:center;justify-content:center;gap:6px;">📁 <span>Прикрепить документ или схему</span></button>` : '')
    : `<div class="card" style="background:#f8fafc;border:1px dashed #cbd5e1;box-shadow:none;">
      <div class="row" style="justify-content:space-between;margin-bottom:6px;">
        <h4 style="margin:0;color:#334155;">📁 Документы и схемы (${docs.length})</h4>
        ${!isWorker ? `<button type="button" onclick="openAddDocModal(${o.id})" class="btn-sm btn-green">+ Добавить</button>` : ''}
      </div>
      ${docs.map(d => `<div class="list-row" style="padding:5px 0;">
        ${openDocItem(d)}
        ${!isWorker ? `<button type="button" onclick="delObjDoc(${d.id})" class="btn-sm btn-red btn-icon" style="margin-left:6px;" title="Удалить">${TRASH_SVG}</button>` : ''}
      </div>`).join('')}
    </div>`;

    const stagesList = oStages.map(s => {
    const st = getStageStatus(s);
    const items = stageItems.filter(i => Number(i.stage_id) === Number(s.id) && i.estimate_type === 'fact');
    const totalClient = items.reduce((a, b) => a + Number(b.qty || 0) * Number(b.client_price || 0), 0);
    const paidSum = stagePays.filter(p => Number(p.stage_id) === Number(s.id)).reduce((a, b) => a + Number(b.amount || 0), 0);
    const sub = `<br><small style="color:#64748b;line-height:1.4;"><span style="white-space:nowrap;">Смета: ${totalClient.toLocaleString('ru-RU')} ₽</span> · <span style="white-space:nowrap;">Оплачено: ${paidSum.toLocaleString('ru-RU')} ₽</span></small>`;
    const editBtn = !isWorker
      ? `<button type="button" onclick="event.stopPropagation();renameStageModal(${s.id})" class="btn-sm btn-edit btn-icon" style="margin:0;flex-shrink:0;" title="Редактировать или удалить этап">${EDIT_SVG}</button>`
      : '';
    return `<div class="card" onclick="openStage(${s.id})" style="cursor:pointer;">
      <div class="row" style="justify-content:space-between;align-items:center;gap:8px;">
        <div style="flex:1;min-width:0;"><strong>${s.name}</strong>${sub}</div>
        <div class="row" style="gap:6px;flex-shrink:0;">
          <span class="badge ${st}">${stNames[st]}</span>
          ${editBtn}
        </div>
      </div>
    </div>`;
  }).join('') || '<div class="card" style="text-align:center;color:#94a3b8;">Этапов пока нет</div>';

    const stagesHtml = isWorker ? '' : `<div style="font-size:12px;font-weight:700;color:#64748b;text-transform:uppercase;letter-spacing:.4px;margin:14px 4px 6px;">Этапы работ (${oStages.length})</div>
    <button type="button" onclick="openAddStageModal()" class="btn-green" style="width:100%;margin:0 0 8px;">+ Добавить этап</button>${stagesList}`;

  box.innerHTML = `<div class="card">
    <div style="margin-bottom:10px;">
      <h3 style="margin:0 0 3px;font-size:17px;line-height:1.25;">${o.name}</h3>
      <small style="color:#64748b;display:block;">${cleanObjAddress(o.address) || 'Адрес не указан'}</small>
    </div>
    <div class="row" style="gap:6px;flex-wrap:nowrap;">
      ${!isWorker ? `<button type="button" onclick="copyClientLink(${o.id})" class="btn-sm btn-icon" title="Ссылка для заказчика">🔗</button>` : ''}
      ${!isWorker ? `<button type="button" onclick="editObjModal(${o.id})" class="btn-sm btn-icon" title="Редактировать">✏️</button>` : ''}
      ${!isWorker ? `<button type="button" onclick="exportObjActPDF(${o.id})" class="btn-sm btn-purple">📄 Отчёт PDF</button>` : ''}
      </div>
  </div>${docsHtml}${stagesHtml}`;
}

function openAddStageModal() {
  openModal(`<h3>🏗️ Новый этап</h3>
    <input id="new-stage-name" placeholder="Название этапа (напр. Черновой электромонтаж)">
    <div class="row" style="gap:8px;margin-top:6px;">
      <button type="button" onclick="addStage()" class="btn-green" style="flex:1.3;margin:0;">Добавить этап</button>
      <button type="button" onclick="closeModal()" class="btn-red" style="flex:1;margin:0;">Отмена</button>
    </div>`);
  setTimeout(() => document.getElementById('new-stage-name')?.focus(), 50);
}
async function returnStageMatsToStock(sid) {
  const mats = stageItems.filter(i => Number(i.stage_id) === Number(sid) && i.estimate_type === 'fact' && i.item_kind === 'mat');
  for (const m of mats) {
    const qty = Number(m.qty || 0);
    if (qty <= 0) continue;
    const unit = m.unit || 'шт';
    const ex = cons.find(c => c.name.trim().toLowerCase() === String(m.name || '').trim().toLowerCase() && (c.unit || 'шт') === unit);
    if (ex) {
      ex.qty = Number(ex.qty || 0) + qty;
      await api('consumables?id=eq.' + ex.id, 'PATCH', { qty: ex.qty }).catch(() => {});
    } else {
      await api('consumables', 'POST', { name: m.name, qty, unit, price: Number(m.cost_price || 0) }).catch(() => {});
    }
  }
}

function delStage(sid) {
  const st = stages.find(x => Number(x.id) === Number(sid));
  if (!st) return;
  const matCnt = stageItems.filter(i => Number(i.stage_id) === Number(sid) && i.estimate_type === 'fact' && i.item_kind === 'mat').length;

  openModal(`<h3 style="display:flex;align-items:center;gap:6px;color:#b91c1c;">${TRASH_SVG} <span>Удалить этап?</span></h3>
    <p style="font-size:13px;color:#334155;margin-bottom:8px;">Этап <strong>«${st.name}»</strong> будет удалён (сохранится в Корзине на 24 часа).</p>
    ${matCnt > 0 ? `<label class="list-row" style="cursor:pointer;gap:10px;padding:8px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;margin-bottom:10px;">
      <input type="checkbox" id="del-st-ret-mats" style="width:18px;height:18px;margin:0;accent-color:#059669;flex-shrink:0;">
      <div style="flex:1;min-width:0;font-size:12px;"><strong>Вернуть материалы на склад</strong><br><small style="color:#64748b;">Снимите галочку, если удаляете тестовые или сводные записи</small></div>
    </label>` : ''}
    <div class="row" style="gap:8px;">
      <button type="button" id="btn-confirm-del-st" onclick="confirmDelStage(${sid})" class="btn-red" style="flex:1.3;margin:0;display:inline-flex;align-items:center;justify-content:center;gap:6px;">${TRASH_SVG} <span>Удалить</span></button>
      <button type="button" onclick="closeModal()" class="btn-dark" style="flex:1;margin:0;">Отмена</button>
    </div>`);
}

async function confirmDelStage(sid) {
  const st = stages.find(x => Number(x.id) === Number(sid));
  const ob = st ? objs.find(o => Number(o.id) === Number(st.object_id)) : null;
  const returnMats = !!document.getElementById('del-st-ret-mats')?.checked;
  const btn = document.getElementById('btn-confirm-del-st');
  if (btn) btn.textContent = 'Удаление...';

  if (st) {
    const snap = {
      type: 'stage', deletedAt: Date.now(), title: `Этап: ${st.name}`, sub: ob ? ob.name : '',
      stage: st,
      items: stageItems.filter(i => Number(i.stage_id) === Number(sid)),
      pays: stagePays.filter(p => Number(p.stage_id) === Number(sid)),
      logs: wLogs.filter(w => Number(w.stage_id) === Number(sid))
    };
    const tr = getDeletedItemsTrash(); tr.unshift(snap);
    localStorage.setItem('portal_items_trash', JSON.stringify(tr.slice(0, 100)));
  }
  if (returnMats) await returnStageMatsToStock(sid);
  await api('stage_items?stage_id=eq.' + sid, 'DELETE').catch(() => {});
  await api('stage_payments?stage_id=eq.' + sid, 'DELETE').catch(() => {});
  await api('work_logs?stage_id=eq.' + sid, 'DELETE').catch(() => {});
  await api('object_stages?id=eq.' + sid, 'DELETE');
  closeModal();
  await refresh();
  if (curObjId) openObj(curObjId);
}

function delObj(oid) {
  const ob = objs.find(x => Number(x.id) === Number(oid));
  if (!ob) return;
  openModal(`<h3 style="display:flex;align-items:center;gap:6px;color:#b91c1c;">${TRASH_SVG} <span>Удалить объект?</span></h3>
    <p style="font-size:13px;color:#334155;margin-bottom:8px;">Объект <strong>«${ob.name}»</strong> и все его этапы будут удалены (сохранятся в Корзине на 24 часа).</p>
    <label class="list-row" style="cursor:pointer;gap:10px;padding:8px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;margin-bottom:10px;">
      <input type="checkbox" id="del-obj-ret-mats" style="width:18px;height:18px;margin:0;accent-color:#059669;flex-shrink:0;">
      <div style="flex:1;min-width:0;font-size:12px;"><strong>Вернуть материалы на склад</strong><br><small style="color:#64748b;">Оставьте снятой, если удаляете тестовые данные</small></div>
    </label>
    <div class="row" style="gap:8px;">
      <button type="button" id="btn-confirm-del-obj" onclick="confirmDelObj(${oid})" class="btn-red" style="flex:1.3;margin:0;display:inline-flex;align-items:center;justify-content:center;gap:6px;">${TRASH_SVG} <span>Удалить объект</span></button>
      <button type="button" onclick="closeModal()" class="btn-dark" style="flex:1;margin:0;">Отмена</button>
    </div>`);
}

async function confirmDelObj(oid) {
  const ob = objs.find(x => Number(x.id) === Number(oid));
  const oStages = stages.filter(s => Number(s.object_id) === Number(oid));
  const stIds = new Set(oStages.map(s => Number(s.id)));
  const returnMats = !!document.getElementById('del-obj-ret-mats')?.checked;
  const btn = document.getElementById('btn-confirm-del-obj');
  if (btn) btn.textContent = 'Удаление...';

  for (const s of oStages) {
    if (returnMats) await returnStageMatsToStock(s.id);
    await api('stage_items?stage_id=eq.' + s.id, 'DELETE').catch(() => {});
    await api('stage_payments?stage_id=eq.' + s.id, 'DELETE').catch(() => {});
    await api('work_logs?stage_id=eq.' + s.id, 'DELETE').catch(() => {});
  }
  await api('stage_payments?object_id=eq.' + oid, 'DELETE').catch(() => {});
  await api('work_logs?object_id=eq.' + oid, 'DELETE').catch(() => {});
  await api('object_docs?object_id=eq.' + oid, 'DELETE').catch(() => {});
  await api('object_stages?object_id=eq.' + oid, 'DELETE').catch(() => {});
  await api('tools?object_id=eq.' + oid, 'PATCH', { object_id: 1, status: 'stock', holder_id: null }).catch(() => {});
  await api('logs?object_id=eq.' + oid, 'PATCH', { object_id: 1 }).catch(() => {});

  try {
    await api('objects?id=eq.' + oid, 'DELETE');
  } catch (e) {
    closeModal();
    return alert('Не удалось удалить объект из базы: ' + e.message);
  }

  if (ob) {
    const snap = {
      type: 'obj', deletedAt: Date.now(), title: `Объект: ${ob.name}`, sub: cleanObjAddress(ob.address),
      obj: ob, stages: oStages,
      items: stageItems.filter(i => stIds.has(Number(i.stage_id))),
      pays: stagePays.filter(p => Number(p.object_id) === Number(oid) || stIds.has(Number(p.stage_id))),
      logs: wLogs.filter(w => Number(w.object_id) === Number(oid) || stIds.has(Number(w.stage_id)))
    };
    const tr = getDeletedItemsTrash(); tr.unshift(snap);
    localStorage.setItem('portal_items_trash', JSON.stringify(tr.slice(0, 100)));
  }
  closeModal();
  await refresh();
  backToObjList();
}

async function viewDocPhoto(docId) {
  let d = (objDocs || []).find(x => Number(x.id) === Number(docId));
  if (!d) return;
  if (!d.url) {
    openModal('<div style="text-align:center;padding:24px;">⏳ Загрузка фото...</div>');
    const res = await api(`object_docs?id=eq.${docId}&select=url`).catch(() => []);
    if (res && res[0] && res[0].url) { d.url = res[0].url; }
    else { closeModal(); return alert('Не удалось загрузить фото'); }
  }
  openModal(`<h4 style="margin:0 0 8px;">${d.title.replace(/^\[STAGE:\d+\]\s*/, '')}</h4>
    <img src="${d.url}" style="width:100%;max-height:70vh;object-fit:contain;border-radius:10px;background:#f8fafc;">
    <button type="button" onclick="closeModal()" class="btn-dark" style="margin-top:8px;">Закрыть</button>`);
}

async function openClientPortal(oid) {
  document.querySelectorAll('#login-screen, #hub-screen, [id^="mod-"], nav').forEach(el => el.classList.add('hidden'));
  let wrap = document.getElementById('client-portal-screen');
  if (!wrap) {
    wrap = document.createElement('div');
    wrap.id = 'client-portal-screen';
    wrap.style.cssText = 'max-width:680px;margin:0 auto;padding:12px;';
    document.body.appendChild(wrap);
  }
  wrap.classList.remove('hidden');
  wrap.innerHTML = '<div class="card" style="text-align:center;padding:24px;">⏳ Загрузка данных по объекту...</div>';

  try {
    const [oList, stList, siList, spList, docList] = await Promise.all([
      api(`objects?id=eq.${oid}`),
      api(`object_stages?object_id=eq.${oid}&order=id.asc`),
      api('stage_items?order=id.asc'),
      api(`stage_payments?object_id=eq.${oid}&order=id.desc`),
      api(`object_docs?object_id=eq.${oid}&order=id.desc`).catch(() => [])
    ]);
    const o = (oList || []).at(0);
    if (!o || o.id === 1) {
      wrap.innerHTML = '<div class="card" style="text-align:center;color:#e11d48;">Объект не найден или ссылка устарела.</div>';
      return;
    }
    objDocs = docList || [];

    const oStages = stList || [];
    const stageIds = new Set(oStages.map(s => Number(s.id)));
    const factItems = (siList || []).filter(i => i.estimate_type === 'fact' && stageIds.has(Number(i.stage_id)));
    const totalClient = factItems.reduce((a, b) => a + Number(b.qty || 0) * Number(b.client_price || 0), 0);
    const paidTotal = (spList || []).reduce((a, b) => a + Number(b.amount || 0), 0);
    const rest = totalClient - paidTotal;
    const doneCnt = oStages.filter(s => s.status === 'done').length;
    const cleanAddr = cleanObjAddress(o.address);

    const generalDocs = (docList || []).filter(d => !String(d.title || '').startsWith('[STAGE:'));
    const docsBlock = generalDocs.length ? `<div class="card">
      <h4>📁 Проекты, схемы и документы</h4>
      ${generalDocs.map(d => {
        const isImg = !d.url || d.url.startsWith('data:image/');
        return `<div class="list-row">${isImg
          ? `<span onclick="viewDocPhoto(${d.id})" style="color:#2563eb;font-weight:bold;cursor:pointer;">🖼️ ${d.title}</span>`
          : `<a href="${d.url}" target="_blank" rel="noopener" style="color:#2563eb;font-weight:bold;text-decoration:none;">📄 ${d.title} ↗</a>`}</div>`;
      }).join('')}
    </div>` : '';

        const buildClientTable = list => `
      <table style="width:100%;table-layout:fixed;border-collapse:collapse;font-size:12px;margin-top:6px;">
        <colgroup>
          <col>
          <col style="width:68px;">
          <col style="width:86px;">
        </colgroup>
        <thead>
          <tr style="background:#f8fafc;color:#64748b;border-bottom:1px solid #cbd5e1;">
            <th style="text-align:left;padding:6px 4px;font-weight:600;">Наименование</th>
            <th style="text-align:right;padding:6px 4px;font-weight:600;white-space:nowrap;">Кол-во</th>
            <th style="text-align:right;padding:6px 4px;font-weight:600;white-space:nowrap;">Сумма</th>
          </tr>
        </thead>
        <tbody>
          ${list.map(it => {
            const sum = Number(it.qty || 0) * Number(it.client_price || 0);
            return `<tr style="border-bottom:1px solid #f1f5f9;">
              <td style="padding:7px 4px;line-height:1.3;color:#0f172a;word-break:break-word;">${it.name}</td>
              <td style="padding:7px 4px;text-align:right;white-space:nowrap;color:#475569;vertical-align:top;">${Number(it.qty)} ${it.unit || 'шт'}</td>
              <td style="padding:7px 4px;text-align:right;white-space:nowrap;font-weight:700;color:#0f172a;vertical-align:top;">${sum.toLocaleString('ru-RU')} ₽</td>
            </tr>`;
          }).join('')}
        </tbody>
      </table>`;


    const stagesBlock = oStages.map(s => {
      const sItems = factItems.filter(i => Number(i.stage_id) === Number(s.id));
      const sWorks = sItems.filter(i => i.item_kind === 'work');
      const sMats = sItems.filter(i => i.item_kind === 'mat');
      const sSum = sItems.reduce((a, b) => a + Number(b.qty || 0) * Number(b.client_price || 0), 0);
      const isDone = s.status === 'done';
      const sPhotos = (docList || []).filter(d => String(d.title || '').startsWith(`[STAGE:${s.id}]`));
      const photosHtml = sPhotos.length ? `<div style="margin-top:10px;">
        <strong style="font-size:12px;display:block;margin-bottom:6px;color:#334155;">📸 Фотоотчёт по этапу (${sPhotos.length}):</strong>
        <div style="display:grid;grid-template-columns:repeat(2,1fr);gap:8px;">
          ${sPhotos.map(p => {
            const cap = String(p.title || '').replace(/^\[STAGE:\d+\]\s*/, '');
            return `<div onclick="viewDocPhoto(${p.id})" style="cursor:pointer;border:1px solid #e2e8f0;border-radius:10px;overflow:hidden;background:#f8fafc;">
              <img src="${p.url}" style="width:100%;height:110px;object-fit:cover;display:block;">
              <div style="padding:5px 7px;font-size:11px;color:#334155;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${cap}</div>
            </div>`;
          }).join('')}
        </div>
      </div>` : '';

      return `<div class="card">
        <div class="row" style="justify-content:space-between;margin-bottom:6px;">
          <strong style="font-size:15px;">${s.name}</strong>
          <span class="badge ${isDone ? 'done' : 'work'}">${isDone ? '✅ Завершён' : '🔨 В работе'}</span>
        </div>
        <div style="font-size:13px;color:#059669;font-weight:bold;margin-bottom:8px;">Стоимость этапа: ${sSum.toLocaleString('ru-RU')} ₽</div>
        ${sWorks.length ? `<div style="margin-top:8px;"><strong style="font-size:12px;color:#334155;display:inline-flex;align-items:center;gap:5px;">${typeof svgBox === 'function' ? svgBox(UI_SVG_PATHS['🛠️'], 14) : ''} Выполненные работы</strong>${buildClientTable(sWorks)}</div>` : ''}
        ${sMats.length ? `<div style="margin-top:10px;"><strong style="font-size:12px;color:#334155;display:inline-flex;align-items:center;gap:5px;">${typeof svgBox === 'function' ? svgBox(UI_SVG_PATHS['🧱'], 14) : ''} Материалы и комплектующие</strong>${buildClientTable(sMats)}</div>` : ''}
        ${photosHtml}
      </div>`;
    }).join('') || '<div class="card" style="text-align:center;color:#94a3b8;">Этапы работ скоро появятся</div>';

    wrap.innerHTML = `<div class="card" style="background:linear-gradient(135deg,#0f172a,#1e293b);color:#fff;">
      <small style="color:#94a3b8;">Кабинет заказчика · Ход выполнения работ</small>
      <h2 style="margin:4px 0;">${o.name}</h2>
      <div style="font-size:12px;color:#cbd5e1;margin-bottom:10px;">${cleanAddr ? cleanAddr + ' · ' : ''}Выполнено этапов: ${doneCnt} из ${oStages.length}</div>
      <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;">
        <div style="background:rgba(255,255,255,.08);padding:8px;border-radius:10px;"><small style="color:#94a3b8;display:block;font-size:11px;">Сумма работ и мат.</small><strong style="white-space:nowrap;">${totalClient.toLocaleString('ru-RU')} ₽</strong></div>
        <div style="background:rgba(255,255,255,.08);padding:8px;border-radius:10px;"><small style="color:#94a3b8;display:block;font-size:11px;">Оплачено</small><strong style="color:#34d399;white-space:nowrap;">${paidTotal.toLocaleString('ru-RU')} ₽</strong></div>
        <div style="background:rgba(255,255,255,.08);padding:8px;border-radius:10px;"><small style="color:#94a3b8;display:block;font-size:11px;">Остаток</small><strong style="color:${rest > 0 ? '#fbbf24' : '#34d399'};white-space:nowrap;">${Math.max(0, rest).toLocaleString('ru-RU')} ₽</strong></div>
      </div>
    </div>${docsBlock}${stagesBlock}`;
  } catch (e) {
    wrap.innerHTML = `<div class="card" style="color:#e11d48;">Не удалось загрузить данные объекта: ${e.message}</div>`;
  }
}

async function addStage() {
  const name = document.getElementById('new-stage-name').value.trim();
  if (!name) return;
  await api('object_stages', 'POST', { object_id: curObjId, name, status: 'work' });
  closeModal();
  await refresh();
}

function openStage(sid) {
  curStageId = sid; stopReceiptCam();
  curEstType = 'fact';
  document.getElementById('p-view-stages').classList.add('hidden');
  document.getElementById('p-view-stage-detail').classList.remove('hidden');
  document.getElementById('fab-add-obj')?.classList.add('hidden');
  renderStageDetail();
}

function setEstTab(t) { if (user.role === 'worker') t = 'fact'; curEstType = t; renderStageDetail(); }

async function exportStagePDF(type, shareMode = false) {
  const JsPDFCtor = (window.jspdf && window.jspdf.jsPDF) || window.jsPDF;
  if (!JsPDFCtor || typeof JsPDFCtor.API?.autoTable !== 'function') return alert('Модуль таблиц PDF ещё загружается');
  const s = stages.find(x => Number(x.id) === Number(curStageId)), o = objs.find(x => Number(x.id) === Number(curObjId));
  if (!s || !o) return;
  const items = stageItems.filter(i => Number(i.stage_id) === Number(s.id) && i.estimate_type === type);
  if (!items.length) return alert('В смете пока нет позиций');

  const doc = new JsPDFCtor({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  try { await ensureRuPdfFont(doc); } catch (e) { return alert('Ошибка загрузки шрифта PDF: ' + e.message); }

  const cleanTag = str => String(str || '').replace(/\s*\[(cash|no_vat|vat)\]/gi, '').trim();
  const objName = cleanTag(o.name);
  const objAddr = typeof cleanObjAddress === 'function' ? cleanObjAddress(o.address) : cleanTag(o.address);
  let curY = drawJsPdfCompanyHeader(doc);

  const isPrelim = type === 'prelim';
  const title = isPrelim ? 'КОММЕРЧЕСКОЕ ПРЕДЛОЖЕНИЕ (ПРЕДВАРИТЕЛЬНАЯ СМЕТА)' : 'АКТ / ОТЧЁТ ПО ЭТАПУ';
  doc.setFont('Roboto', 'bold'); doc.setFontSize(13); doc.setTextColor(15, 23, 42);
  doc.text(title, 14, curY);
  curY += 5.5;
  doc.setFont('Roboto', 'normal'); doc.setFontSize(9); doc.setTextColor(51, 65, 85);
  doc.text(`Объект: ${objName}${objAddr ? ' (' + objAddr + ')' : ''} · Этап: ${s.name} · Дата: ${new Date().toLocaleDateString('ru-RU')}`, 14, curY);
  curY += 7;

  const works = items.filter(i => i.item_kind === 'work'), mats = items.filter(i => i.item_kind === 'mat');
  const wSum = works.reduce((a, b) => a + Number(b.qty || 0) * Number(b.client_price || 0), 0);
  const mSum = mats.reduce((a, b) => a + Number(b.qty || 0) * Number(b.client_price || 0), 0);
  const total = wSum + mSum;

  const renderSection = (secTitle, list, secTotal) => {
    if (curY > 258) { doc.addPage(); curY = 14; }
    doc.setFont('Roboto', 'bold'); doc.setFontSize(9.5); doc.setTextColor(30, 41, 59);
    doc.text(secTitle, 14, curY + 4);
    curY += 5.5;
    const bodyRows = list.map((it, idx) => {
      const qty = Number(it.qty || 0), pr = Number(it.client_price || 0);
      return [String(idx + 1), it.name, String(qty), String(it.unit || 'шт').replace(/\.$/, ''), pr.toLocaleString('ru-RU'), (qty * pr).toLocaleString('ru-RU')];
    });
    bodyRows.push([{ content: `Итого: ${secTotal.toLocaleString('ru-RU')} руб.`, colSpan: 6, styles: { halign: 'right', fontStyle: 'bold', fillColor: 248 } }]);

    doc.autoTable({
      startY: curY,
      margin: { left: 14, right: 14, top: 14, bottom: 14 },
      head: [['№', 'Наименование', 'Кол-во', 'Ед.', 'Цена, руб.', 'Сумма, руб.']],
      body: bodyRows,
      theme: 'grid',
      styles: { font: 'Roboto', fontSize: 8.5, cellPadding: 2.1, lineColor: 203, lineWidth: 0.2, textColor: 15, valign: 'middle' },
      headStyles: { fillColor: 226, textColor: 15, fontStyle: 'bold' },
      columnStyles: {
        0: { cellWidth: 10, halign: 'center' },
        1: { cellWidth: 'auto' },
        2: { cellWidth: 16, halign: 'right' },
        3: { cellWidth: 14, halign: 'center' },
        4: { cellWidth: 22, halign: 'right' },
        5: { cellWidth: 25, halign: 'right', fontStyle: 'bold' }
      }
    });
    curY = doc.lastAutoTable.finalY + 5;
  };

  if (works.length) renderSection('1. Работы', works, wSum);
  if (mats.length) renderSection(`${works.length ? '2. ' : '1. '}Материалы и комплектующие`, mats, mSum);

  if (curY > 268) { doc.addPage(); curY = 14; }
  doc.setFillColor(241, 245, 249);
  doc.setDrawColor(148, 163, 184);
  doc.rect(14, curY, 182, 10, 'FD');
  doc.setFont('Roboto', 'bold'); doc.setFontSize(11); doc.setTextColor(15, 23, 42);
  doc.text('ИТОГО ПО СМЕТЕ:', 18, curY + 6.7);
  doc.text(`${total.toLocaleString('ru-RU')} руб.`, 192, curY + 6.7, { align: 'right' });

  addJsPdfPageNumbers(doc);
  const prefix = isPrelim ? 'КП' : 'Отчет';
  const cleanName = `${prefix}_${objName}_${s.name}.pdf`.replace(/[\\/:*?"<>|]/g, '_');
  await sendJsPdfDoc(doc, cleanName, `${prefix} — ${objName}`, `${title}: ${objName} (${s.name})`, shareMode);
}

function exportObjectActPDF(oid) {
  if (typeof html2pdf === 'undefined') return alert('Библиотека PDF не загружена');
  const o = objs.find(x => Number(x.id) === Number(oid));
  if (!o) return;
  const oStages = stages.filter(s => Number(s.object_id) === Number(oid));
  if (!oStages.length) return alert('У объекта пока нет этапов');

  const companyHdr = typeof buildPdfCompanyHeader === 'function' ? buildPdfCompanyHeader() : '';
  const cleanAddr = typeof cleanObjAddress === 'function' ? cleanObjAddress(o.address) : String(o.address || '').replace(/\s*\[(cash|no_vat|vat)\]/gi, '').trim();
  const tableHead = '<tr style="background:#e2e8f0;"><th style="border:1px solid #94a3b8;padding:4px;width:28px;">№</th><th style="border:1px solid #94a3b8;padding:4px;text-align:left;">Наименование</th><th style="border:1px solid #94a3b8;padding:4px;width:50px;">Кол-во</th><th style="border:1px solid #94a3b8;padding:4px;width:42px;">Ед.</th><th style="border:1px solid #94a3b8;padding:4px;width:70px;">Цена, ₽</th><th style="border:1px solid #94a3b8;padding:4px;width:80px;">Сумма, ₽</th></tr>';
  const makeRows = list => list.map((it, idx) => {
    const sum = Number(it.qty || 0) * Number(it.client_price || 0);
    return `<tr style="page-break-inside:avoid;break-inside:avoid;"><td style="border:1px solid #94a3b8;padding:4px;text-align:center;">${idx + 1}</td><td style="border:1px solid #94a3b8;padding:4px;">${it.name}</td><td style="border:1px solid #94a3b8;padding:4px;text-align:right;">${Number(it.qty)}</td><td style="border:1px solid #94a3b8;padding:4px;text-align:center;">${it.unit || 'шт'}</td><td style="border:1px solid #94a3b8;padding:4px;text-align:right;">${Number(it.client_price || 0).toLocaleString('ru-RU')}</td><td style="border:1px solid #94a3b8;padding:4px;text-align:right;"><strong>${sum.toLocaleString('ru-RU')}</strong></td></tr>`;
  }).join('');

  let grandTotal = 0;
  const blocksHtml = oStages.map((s, sIdx) => {
    const items = stageItems.filter(i => Number(i.stage_id) === Number(s.id) && i.estimate_type === 'fact');
    if (!items.length) return '';
    const works = items.filter(i => i.item_kind === 'work'), mats = items.filter(i => i.item_kind === 'mat');
    const stSum = items.reduce((a, b) => a + Number(b.qty || 0) * Number(b.client_price || 0), 0);
    grandTotal += stSum;
    return `<div style="margin-bottom:12px;">
      <h3 style="margin:8px 0 4px;font-size:14px;background:#f1f5f9;padding:5px 8px;border-left:3px solid #0f172a;">Этап ${sIdx + 1}: ${s.name}</h3>
      ${works.length ? `<div style="font-size:11px;font-weight:bold;margin:4px 0 2px;">Работы:</div><table style="width:100%;border-collapse:collapse;font-size:10px;margin-bottom:4px;">${tableHead}${makeRows(works)}</table>` : ''}
      ${mats.length ? `<div style="font-size:11px;font-weight:bold;margin:4px 0 2px;">Материалы:</div><table style="width:100%;border-collapse:collapse;font-size:10px;margin-bottom:4px;">${tableHead}${makeRows(mats)}</table>` : ''}
      <div style="text-align:right;font-size:12px;">Итого по этапу: <strong>${stSum.toLocaleString('ru-RU')} ₽</strong></div>
    </div>`;
  }).join('');

  const stIds = new Set(oStages.map(s => Number(s.id)));
  const objPays = stagePays
    .filter(p => Number(p.object_id) === Number(oid) || stIds.has(Number(p.stage_id)))
    .slice()
    .sort((a, b) => String(a.pay_date || a.created_at || '').localeCompare(String(b.pay_date || b.created_at || '')));
  const paidTotal = objPays.reduce((a, b) => a + Number(b.amount || 0), 0);
  const rest = grandTotal - paidTotal;

  const paysTableHtml = objPays.length ? `<div style="margin-top:12px;page-break-inside:avoid;break-inside:avoid;">
    <h3 style="margin:0 0 4px;font-size:13px;background:#f1f5f9;padding:5px 8px;border-left:3px solid #059669;">Сверка поступивших оплат от заказчика</h3>
    <table style="width:100%;border-collapse:collapse;font-size:10px;">
      <tr style="background:#e2e8f0;">
        <th style="border:1px solid #94a3b8;padding:4px;width:28px;">№</th>
        <th style="border:1px solid #94a3b8;padding:4px;width:72px;">Дата</th>
        <th style="border:1px solid #94a3b8;padding:4px;text-align:left;">Этап / Назначение платежа</th>
        <th style="border:1px solid #94a3b8;padding:4px;width:85px;">Сумма, ₽</th>
      </tr>
      ${objPays.map((p, idx) => {
        const stObj = oStages.find(s => Number(s.id) === Number(p.stage_id));
        const desc = [stObj ? stObj.name : '', p.comment || ''].filter(Boolean).join(' · ') || 'Оплата по объекту';
        const dt = fmtDate(p.pay_date || p.created_at);
        return `<tr>
          <td style="border:1px solid #94a3b8;padding:4px;text-align:center;">${idx + 1}</td>
          <td style="border:1px solid #94a3b8;padding:4px;text-align:center;">${dt}</td>
          <td style="border:1px solid #94a3b8;padding:4px;">${desc}</td>
          <td style="border:1px solid #94a3b8;padding:4px;text-align:right;"><strong>${Number(p.amount || 0).toLocaleString('ru-RU')}</strong></td>
        </tr>`;
      }).join('')}
    </table>
  </div>` : '';

  const pdfHtml = `<div style="font-family:Arial,sans-serif;color:#0f172a;width:190mm;padding:4mm;box-sizing:border-box;">
    ${companyHdr}
    <h2 style="margin:0 0 4px;font-size:17px;">АКТ ВЫПОЛНЕННЫХ РАБОТ И СВЕРКИ ВЗАИМОРАСЧЁТОВ</h2>
    <p style="font-size:12px;color:#334155;margin:0 0 10px;">Объект: <strong>${o.name}</strong>${cleanAddr ? ' (' + cleanAddr + ')' : ''} · Дата: ${new Date().toLocaleDateString('ru-RU')}</p>
    ${blocksHtml || '<p style="font-size:12px;color:#64748b;">Выполненных позиций пока нет</p>'}
    ${paysTableHtml}
    <div style="margin-top:12px;padding:10px;background:#f8fafc;border:1px solid #94a3b8;font-size:13px;line-height:1.5;page-break-inside:avoid;break-inside:avoid;">
      <div>Всего выполнено работ и материалов: <strong>${grandTotal.toLocaleString('ru-RU')} ₽</strong></div>
      <div>Всего оплачено заказчиком: <strong style="color:#059669;">${paidTotal.toLocaleString('ru-RU')} ₽</strong></div>
      <div style="font-size:15px;margin-top:4px;">${rest > 0 ? `Остаток задолженности заказчика: <strong style="color:#e11d48;">${rest.toLocaleString('ru-RU')} ₽</strong>` : `Взаиморасчёты закрыты полностью${rest < 0 ? ` (аванс / переплата: <strong>${Math.abs(rest).toLocaleString('ru-RU')} ₽</strong>)` : ''}`}</div>
    </div>
    <div style="display:flex;justify-content:space-between;gap:24px;margin-top:18px;font-size:11px;color:#334155;page-break-inside:avoid;break-inside:avoid;">
      <div style="flex:1;border-top:1px solid #94a3b8;padding-top:4px;">Исполнитель: ______________________</div>
      <div style="flex:1;border-top:1px solid #94a3b8;padding-top:4px;">Заказчик: ______________________</div>
    </div>
  </div>`;

  const cleanName = `Акт_сверки_${o.name}.pdf`.replace(/[\\/:*?"<>|]/g, '_');
  html2pdf().from(pdfHtml).set({
    margin: 8,
    filename: cleanName,
    pagebreak: { mode: ['avoid-all', 'css', 'legacy'], avoid: ['tr', 'thead'] },
    html2canvas: { scale: 2 },
    jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' }
  }).save();
}

let stageWorkQtyMap = {}, stageCustomWorks = [];

function renderStageWorkSheet() {
  const box = document.getElementById('st-work-sheet');
  if (!box) return;

  const q = (document.getElementById('st-wsearch')?.value || '').trim().toLowerCase();
  const baseList = typeof sortWorkTypes === 'function' ? sortWorkTypes(wTypes) : wTypes;

  const list = baseList.filter(w => !q || (w.name || '').toLowerCase().includes(q));

  const groups = {};
  list.forEach(w => {
    const c = w.category || 'Общие работы';
    if (!groups[c]) groups[c] = [];
    groups[c].push(w);
  });

  box.innerHTML = Object.keys(groups).sort((a, b) => a.localeCompare(b, 'ru')).map(c => {
    const items = groups[c];
    const pickedCnt = items.filter(w => Number(stageWorkQtyMap[w.id] || 0) > 0).length;
    const isOpen = q.length > 0 || openRefCats.has('st_' + c);
    const safeCat = ('st_' + c).replace(/'/g, "\\'");
    const rows = isOpen ? items.map(w => {
      const val = stageWorkQtyMap[w.id] || '';
      const activeBg = Number(val) > 0 ? 'background:#f0fdf4;' : '';
      const priceCol = user.role !== 'worker'
        ? `<div style="text-align:right;line-height:1.2;"><strong style="font-size:13px;color:#0f172a;">${getWorkPriceForObj(w, curObjId).toLocaleString('ru-RU')} ₽</strong><br><small style="color:#64748b;font-size:10px;">ЗП: ${Number(w.rate || 0).toLocaleString('ru-RU')} ₽</small></div>`
        : `<div style="text-align:right;font-size:12px;font-weight:bold;color:#059669;">${Number(w.rate || 0).toLocaleString('ru-RU')} ₽</div>`;
      return `<div class="list-row" style="padding:6px 2px;gap:8px;${activeBg}">
        <div style="flex:1;min-width:0;font-size:12px;"><strong>${w.name}</strong> <small style="color:#94a3b8;">(${w.unit || 'шт'})</small></div>
        ${priceCol}
        <input type="number" step="any" min="0" value="${val}" placeholder="0" oninput="onStageWorkSheetQty(${w.id}, this.value)" style="width:66px;margin:0;padding:6px 4px;text-align:center;font-weight:bold;">
      </div>`;
    }).join('') : '';

    return `<div style="margin:4px 0;border:1px solid #e2e8f0;border-radius:8px;overflow:hidden;">
      <div onclick="if(openRefCats.has('${safeCat}'))openRefCats.delete('${safeCat}');else openRefCats.add('${safeCat}');renderStageWorkSheet();" style="cursor:pointer;background:${pickedCnt ? '#ecfdf5' : '#f8fafc'};padding:7px 8px;display:flex;justify-content:space-between;align-items:center;font-size:12px;font-weight:bold;color:#1e293b;">
        <span style="display:inline-flex;align-items:center;gap:6px;">${typeof svgBox === 'function' ? svgBox(isOpen ? '<path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2v2"/><path d="M2 10h20l-2 9H4z"/>' : '<path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/>', 15) : ''}<span>${c}</span></span>
        <span style="font-size:11px;color:${pickedCnt ? '#059669' : '#64748b'};">${pickedCnt ? `✓ ${pickedCnt} из ` : ''}${items.length} ${isOpen ? '▲' : '▼'}</span>
      </div>
      ${isOpen ? `<div style="padding:2px 6px;">${rows}</div>` : ''}
    </div>`;
  }).join('') || '<div style="font-size:12px;color:#94a3b8;text-align:center;padding:10px;">Позиции не найдены</div>';

  const customBox = document.getElementById('st-wcustom-list');
  if (customBox) {
    customBox.innerHTML = stageCustomWorks.map((it, idx) => `<div class="list-row" style="padding:5px 0;font-size:12px;">
      <div><strong>✍️ ${it.name}</strong> (${it.qty} ${it.unit} · ЗП ${it.rate} ₽)</div>
      <button type="button" onclick="removeStageCustomWork(${idx})" class="btn-sm btn-red" style="padding:2px 7px;">✕</button>
    </div>`).join('');
  }
  updateStageWorkSummary();
}

function updateStageWorkSummary() {
  const sumEl = document.getElementById('st-work-summary');
  const btn = document.getElementById('st-work-submit');
  let cnt = 0, zSum = 0, cSum = 0;
  Object.entries(stageWorkQtyMap).forEach(([id, q]) => {
    const num = Number(q) || 0;
    if (num > 0) {
      const w = wTypes.find(x => Number(x.id) === Number(id));
      if (w) { cnt++; zSum += num * Number(w.rate || 0); cSum += num * getWorkPriceForObj(w, curObjId); }
    }
  });
  stageCustomWorks.forEach(it => { if (it.qty > 0) { cnt++; zSum += it.qty * it.rate; cSum += it.qty * it.cRate; } });
  if (sumEl) sumEl.innerHTML = `Выбрано: <strong>${cnt} поз.</strong> · ЗП: <strong style="color:#059669;">${zSum.toLocaleString('ru-RU')} ₽</strong>${user.role !== 'worker' ? ` · Клиенту: <strong>${cSum.toLocaleString('ru-RU')} ₽</strong>` : ''}`;
  if (btn) btn.textContent = cnt > 0 ? `Сохранить (${cnt} поз.)` : 'Сохранить';
}

function onStageWorkSheetQty(id, val) {
  const n = Number(val);
  if (n > 0) stageWorkQtyMap[id] = val; else delete stageWorkQtyMap[id];
  updateStageWorkSummary();
}

function addStageCustomWorkItem() {
  const name = document.getElementById('st-wc-name')?.value.trim();
  const unit = document.getElementById('st-wc-unit')?.value || 'шт';
  const qty = Number(document.getElementById('st-wc-qty')?.value || 0);
  const rate = Number(document.getElementById('st-wc-rate')?.value || 0);
  const cRate = Number(document.getElementById('st-wc-crate')?.value || 0) || rate;
  if (!name || qty <= 0) return alert('Укажите название работы и количество');
  stageCustomWorks.push({ name, unit, qty, rate, cRate });
  document.getElementById('st-wc-name').value = '';
  document.getElementById('st-wc-qty').value = '';
  document.getElementById('st-wc-rate').value = '';
  if (document.getElementById('st-wc-crate')) document.getElementById('st-wc-crate').value = '';
  renderStageWorkSheet();
}

function removeStageCustomWork(idx) {
  stageCustomWorks.splice(idx, 1);
  renderStageWorkSheet();
}

async function addStageWorkItem() {
  const items = [];
  Object.entries(stageWorkQtyMap).forEach(([id, q]) => {
    const qty = Number(q) || 0;
    if (qty > 0) {
      const w = wTypes.find(x => Number(x.id) === Number(id));
      if (w) items.push({ name: w.name, unit: w.unit || 'шт', qty, rate: Number(w.rate || 0), cRate: getWorkPriceForObj(w, curObjId) });
    }
  });
  stageCustomWorks.forEach(it => { if (it.qty > 0) items.push(it); });
  if (!items.length) return alert('Проставьте количество хотя бы в одной позиции');

  const btn = document.getElementById('st-work-submit');
  if (btn) { btn.disabled = true; btn.textContent = 'Сохранение...'; }

  for (const it of items) {
    await api('stage_items', 'POST', { stage_id: curStageId, estimate_type: curEstType, item_kind: 'work', name: it.name, unit: it.unit, qty: it.qty, cost_price: it.rate, client_price: it.cRate });
  }
  stageWorkQtyMap = {};
  stageCustomWorks = [];
  const curSt = stages.find(x => Number(x.id) === Number(curStageId));
  if (curSt && curSt.status === 'done') await api(`object_stages?id=eq.${curStageId}`, 'PATCH', { status: 'work' });
  await refresh();
}
function setStageMatModeTab(mode) {
  const inp = document.getElementById('st-m-mode');
  if (inp) inp.value = mode;
  const isStock = mode === 'stock';
  const b1 = document.getElementById('st-mtab-stock');
  const b2 = document.getElementById('st-mtab-manual');
  if (b1) b1.style.cssText = `margin:0;flex:1;padding:9px;border-radius:9px;font-size:13px;font-weight:700;background:${isStock ? '#059669' : 'transparent'};color:${isStock ? '#fff' : '#475569'};`;
  if (b2) b2.style.cssText = `margin:0;flex:1;padding:9px;border-radius:9px;font-size:13px;font-weight:700;background:${!isStock ? '#2563eb' : 'transparent'};color:${!isStock ? '#fff' : '#475569'};`;
  onStageMatModeChange();
}


function onStageMatModeChange() {
  const mode = document.getElementById('st-m-mode')?.value || 'stock';
  document.getElementById('st-m-stock-box')?.classList.toggle('hidden', mode !== 'stock');
  document.getElementById('st-m-manual-box')?.classList.toggle('hidden', mode !== 'manual');
  document.getElementById('st-m-unit-wrap')?.classList.toggle('hidden', mode !== 'manual');
  if (mode === 'stock') onStageStockMatChange();
}

function getMatMarkupPct() {
  return Number(localStorage.getItem('portal_mat_markup') || 0);
}

function setMatMarkupPct(val) {
  const pct = Math.max(0, Number(val) || 0);
  try { localStorage.setItem('portal_mat_markup', String(pct)); } catch (e) {}
  onStageStockMatChange();
}

function onStageStockSearchInput(q) {
  const drop = document.getElementById('st-m-stock-drop');
  const hid = document.getElementById('st-m-sel');
  if (!drop) return;
  if (hid) hid.value = '';
  const query = String(q || '').trim().toLowerCase();
  if (!query) { drop.classList.add('hidden'); drop.innerHTML = ''; return; }
  const matches = cons.filter(c => Number(c.qty || 0) > 0 && String(c.name || '').toLowerCase().includes(query)).slice(0, 12);
  drop.classList.remove('hidden');
  if (!matches.length) { drop.innerHTML = '<div style="padding:8px 10px;font-size:12px;color:#94a3b8;">Ничего не найдено на складе</div>'; return; }
  drop.innerHTML = matches.map(c => `<div onclick="pickStageStockItem(${c.id})" style="padding:8px 10px;border-bottom:1px solid #f1f5f9;cursor:pointer;display:flex;justify-content:space-between;align-items:center;gap:8px;"><div style="flex:1;min-width:0;font-size:13px;"><strong>${c.name}</strong></div><div style="text-align:right;white-space:nowrap;font-size:11.5px;color:#059669;font-weight:600;">${c.qty} ${c.unit || 'шт'} · ${Number(c.price || 0).toLocaleString('ru-RU')} ₽</div></div>`).join('');
}

function pickStageStockItem(id) {
  const c = cons.find(x => Number(x.id) === Number(id));
  if (!c) return;
  const hid = document.getElementById('st-m-sel'), inp = document.getElementById('st-m-stock-search'), drop = document.getElementById('st-m-stock-drop');
  if (hid) hid.value = c.id;
  if (inp) inp.value = `${c.name} (ост: ${c.qty} ${c.unit || 'шт'})`;
  if (drop) { drop.classList.add('hidden'); drop.innerHTML = ''; }
  onStageStockMatChange();
  document.getElementById('st-m-qty')?.focus();
}

function onStageStockMatChange() {
  const sel = document.getElementById('st-m-sel'), priceInp = document.getElementById('st-m-price'), cPriceInp = document.getElementById('st-m-cprice');
  if (!sel || !priceInp) return;
  const c = cons.find(x => Number(x.id) === Number(sel.value));
  const pr = c ? (Number(c.price) || 0) : 0;
  priceInp.value = pr || '';
  if (cPriceInp) cPriceInp.value = pr ? Math.round(pr * (1 + getMatMarkupPct() / 100)) : '';
}

function renderStageMatCart() {
  const box = document.getElementById('st-m-cart'), btn = document.getElementById('st-m-submit');
  if (!box) return;
  if (!stageMatCart.length) { box.classList.add('hidden'); box.innerHTML = ''; if (btn) btn.textContent = 'Сохранить в смету'; return; }
  box.classList.remove('hidden');
  const cSum = stageMatCart.reduce((s, x) => s + x.qty * x.clientPrice, 0);
  box.innerHTML = stageMatCart.map((it, idx) => `<div class="list-row" style="padding:5px 0;font-size:12px;"><div><strong>${idx + 1}. ${it.name}</strong> (${it.qty} ${it.unit})<br><small style="color:#64748b;">Закуп: ${it.costPrice} ₽${user.role !== 'worker' ? ' · Клиент: ' + it.clientPrice + ' ₽' : ''}</small></div><button type="button" onclick="removeStageMatCart(${idx})" class="btn-sm btn-red btn-icon" title="Удалить">${TRASH_SVG}</button></div>`).join('') + (user.role !== 'worker' ? `<div style="text-align:right;font-size:12px;margin-top:4px;color:#059669;">Итого клиенту: <strong>${cSum.toLocaleString('ru-RU')} ₽</strong></div>` : '');
  if (btn) btn.textContent = `Сохранить в смету (${stageMatCart.length} поз.)`;
}

function addStageMatToCart() {
  const mode = document.getElementById('st-m-mode')?.value || 'stock';
  const qty = Number(document.getElementById('st-m-qty')?.value || 0);
  const costPrice = Number(document.getElementById('st-m-price')?.value || 0);
  const autoClient = costPrice ? Math.round(costPrice * (1 + getMatMarkupPct() / 100)) : 0;
  const clientPrice = Number(document.getElementById('st-m-cprice')?.value) || autoClient || costPrice;
  if (qty <= 0) return alert('Укажите количество материала');
  let name = '', unit = 'шт', stockItem = null;
  if (mode === 'stock') {
    stockItem = cons.find(x => Number(x.id) === Number(document.getElementById('st-m-sel')?.value || 0));
    if (!stockItem) return alert('Выберите материал из поиска по складу');
    if (curEstType === 'fact' && qty > Number(stockItem.qty || 0)) return alert(`На складе доступно только ${stockItem.qty} ${stockItem.unit || 'шт'}`);
    name = stockItem.name; unit = stockItem.unit || 'шт';
  } else {
    name = (document.getElementById('st-m-name')?.value || '').trim();
    unit = (document.getElementById('st-m-unit')?.value || '').trim() || 'шт';
    if (!name) return alert('Введите название материала');
  }
  stageMatCart.push({ mode, stockItem, name, unit, qty, costPrice, clientPrice });
  document.getElementById('st-m-qty').value = '';
  if (document.getElementById('st-m-sel')) document.getElementById('st-m-sel').value = '';
  if (document.getElementById('st-m-stock-search')) document.getElementById('st-m-stock-search').value = '';
  if (document.getElementById('st-m-name')) document.getElementById('st-m-name').value = '';
  document.getElementById('st-m-price').value = '';
  if (document.getElementById('st-m-cprice')) document.getElementById('st-m-cprice').value = '';
  renderStageMatCart();
}

function removeStageMatCart(idx) {
  stageMatCart.splice(idx, 1);
  renderStageMatCart();
}

async function addStageMatItem() {
  if (!stageMatCart.length && Number(document.getElementById('st-m-qty')?.value || 0) > 0) {
    addStageMatToCart();
  }
  if (!stageMatCart.length) return alert('Добавьте хотя бы один материал в список');

  const btn = document.getElementById('st-m-submit');
  if (btn) { btn.disabled = true; btn.textContent = 'Сохранение...'; }

  for (const it of stageMatCart) {
    await api('stage_items', 'POST', { stage_id: curStageId, estimate_type: curEstType, item_kind: 'mat', name: it.name, unit: it.unit, qty: it.qty, cost_price: it.costPrice, client_price: it.clientPrice });
    if (it.mode === 'stock' && it.stockItem && curEstType === 'fact') {
      const nextQty = Math.max(0, (Number(it.stockItem.qty) || 0) - it.qty);
      await api(`consumables?id=eq.${it.stockItem.id}`, 'PATCH', { qty: nextQty });
      const st = stages.find(x => Number(x.id) === Number(curStageId));
      await api('logs', 'POST', { employee_id: user.id, object_id: curObjId, action: `Списание на этап (${it.qty} ${it.unit}) — ${it.name}`, comment: `Этап: ${st?.name || curStageId}` });
    }
  }
  stageMatCart = [];
  await refresh();
}

function editStageItemModal(id) {
  const it = stageItems.find(x => Number(x.id) === Number(id));
  if (!it) return;
  openModal(`<h3>✏️ Редактировать позицию</h3>
    <input id="esi-name" value="${it.name}" placeholder="Наименование">
    <div class="row"><input id="esi-qty" type="number" step="any" value="${Number(it.qty || 0)}" placeholder="Кол-во"><input id="esi-unit" value="${it.unit || 'шт'}" placeholder="Ед."></div>
    <label style="font-size:12px;color:#64748b;">Себестоимость / закупка за 1 ед., ₽:</label>
    <input id="esi-cost" type="number" step="any" value="${Number(it.cost_price || 0)}">
    <label style="font-size:12px;color:#64748b;">Цена для заказчика за 1 ед., ₽:</label>
    <input id="esi-client" type="number" step="any" value="${Number(it.client_price || 0)}">
    <div class="row"><button onclick="saveStageItemEdit(${id})" class="btn-green">Сохранить</button><button onclick="closeModal()" class="btn-red">Отмена</button></div>`);
}

async function saveStageItemEdit(id) {
  const name = document.getElementById('esi-name').value.trim();
  const qty = Number(document.getElementById('esi-qty').value) || 0;
  const unit = document.getElementById('esi-unit').value.trim() || 'шт';
  const cost_price = Number(document.getElementById('esi-cost').value) || 0;
  const client_price = Number(document.getElementById('esi-client').value) || 0;
  if (!name || qty <= 0) return alert('Укажите название и количество');
  await api(`stage_items?id=eq.${id}`, 'PATCH', { name, qty, unit, cost_price, client_price });
  closeModal();
  await refresh();
}

function editStagePayModal(id) {
  const p = stagePays.find(x => Number(x.id) === Number(id));
  if (!p) return;
  const dVal = p.pay_date || (p.created_at ? String(p.created_at).slice(0, 10) : new Date().toISOString().slice(0, 10));
  openModal(`<h3>✏️ Редактировать оплату</h3>
    <input id="esp-amt" type="number" step="any" value="${Number(p.amount || 0)}" placeholder="Сумма, ₽">
    <input id="esp-date" type="date" value="${dVal}">
    <input id="esp-note" value="${p.comment || ''}" placeholder="Комментарий">
    <div class="row"><button onclick="saveStagePayEdit(${id})" class="btn-green">Сохранить</button><button onclick="closeModal()" class="btn-red">Отмена</button></div>`);
}

async function saveStagePayEdit(id) {
  const amount = Number(document.getElementById('esp-amt').value) || 0;
  const pay_date = document.getElementById('esp-date').value || new Date().toISOString().slice(0, 10);
  const comment = document.getElementById('esp-note').value.trim();
  if (amount <= 0) return alert('Укажите сумму оплаты');
  await api(`stage_payments?id=eq.${id}`, 'PATCH', { amount, pay_date, comment });
  closeModal();
  await refresh();
}

function openStageCloseModal(stageId) {
  const st = stages.find(s => Number(s.id) === Number(stageId));
  if (!st) return;
  const factMats = stageItems.filter(i => Number(i.stage_id) === Number(stageId) && i.estimate_type === 'fact' && i.item_kind === 'mat');
  const rowsHtml = factMats.length ? factMats.map((m, idx) => `
    <div class="list-row" style="gap:8px;align-items:center;">
      <div style="flex:1;min-width:0;">
        <strong>${m.name}</strong><br>
        <small style="color:#64748b;">В отчёте: ${Number(m.qty || 0)} ${m.unit || 'шт'}</small>
      </div>
      <input type="number" step="any" min="0" max="${Number(m.qty || 0)}" id="ret-qty-${idx}" data-item-id="${m.id}" value="" placeholder="0" oninput="if(Number(this.value)>${Number(m.qty || 0)}){this.value=${Number(m.qty || 0)};}" style="width:92px;margin:0;padding:6px 8px;text-align:right;">
      <span style="font-size:12px;color:#475569;min-width:28px;">${m.unit || 'шт'}</span>
    </div>`).join('') : '<div style="text-align:center;color:#94a3b8;padding:10px;">Материалов в отчёте этапа нет</div>';

  const modal = document.createElement('div');
  modal.id = 'stage-close-modal';
  modal.style.cssText = 'position:fixed;inset:0;background:rgba(15,23,42,.55);z-index:9999;display:flex;align-items:center;justify-content:center;padding:12px;';
  modal.innerHTML = `<div class="card" style="width:100%;max-width:460px;max-height:85vh;overflow:auto;margin:0;">
    <h3>✅ Завершение этапа: ${st.name}</h3>
    <small style="display:block;color:#64748b;margin-bottom:8px;">Укажите количество только там, где излишки возвращаются на склад — они прибавятся на склад и вычтутся из отчёта этапа.</small>
    <div id="ret-mats-list">${rowsHtml}</div>
    <div class="row" style="margin-top:12px;">
      <button type="button" onclick="confirmCompleteStage(${stageId})" class="btn-green" style="flex:1;">Подтвердить и завершить</button>
      <button type="button" onclick="document.getElementById('stage-close-modal')?.remove()" class="btn-dark" style="flex:1;">Отмена</button>
    </div>
  </div>`;
  document.body.appendChild(modal);
}

async function confirmCompleteStage(stageId) {
  const st = stages.find(s => Number(s.id) === Number(stageId));
  const inputs = Array.from(document.querySelectorAll('#ret-mats-list input[data-item-id]'));
  for (const inp of inputs) {
    const retQty = Number(inp.value) || 0;
    if (retQty <= 0) continue;
    const item = stageItems.find(i => Number(i.id) === Number(inp.dataset.itemId));
    if (!item) continue;
    const curQty = Number(item.qty || 0);
    const actualRet = Math.min(retQty, curQty);
    const newItemQty = Math.max(0, curQty - actualRet);

    if (newItemQty > 0) await api(`stage_items?id=eq.${item.id}`, 'PATCH', { qty: newItemQty });
    else await api(`stage_items?id=eq.${item.id}`, 'DELETE');

    const cItem = cons.find(x => x.name.trim().toLowerCase() === item.name.trim().toLowerCase());
    if (cItem) {
      const nextStockQty = (Number(cItem.qty) || 0) + actualRet;
      const stockPrice = Number(cItem.price) || Number(item.cost_price) || 0;
      await api(`consumables?id=eq.${cItem.id}`, 'PATCH', { qty: nextStockQty, price: stockPrice });
    } else {
      const stockPrice = Number(item.cost_price) || 0;
      await api('consumables', 'POST', { name: item.name, qty: actualRet, unit: item.unit || 'шт', price: stockPrice });
    }
    await api('logs', 'POST', { employee_id: user.id, object_id: st?.object_id || curObjId, action: `Возврат остатка (${actualRet} ${item.unit || 'шт'}) — ${item.name}`, comment: `Этап: ${st?.name || stageId}` });
  }
    await api(`object_stages?id=eq.${stageId}`, 'PATCH', { status: 'done' });
  document.getElementById('stage-close-modal')?.remove();
  await refresh();
  const oid = Number(st?.object_id || curObjId);
  const hasActiveStages = stages.some(s => Number(s.object_id) === oid && getStageStatus(s) === 'work');
  const stuckTools = tools.filter(t => Number(t.object_id) === oid);
  if (!hasActiveStages && stuckTools.length > 0) {
    const tList = stuckTools.map(t => {
      const h = emps.find(e => Number(e.id) === Number(t.holder_id));
      return `• ${t.inv_number || ('TOOL-' + t.id)} ${t.name}${h ? ' (' + h.name + ')' : ''}`;
    }).join('\n');
    alert(`✅ Этап завершён!\n\n⚠️ Внимание: все этапы по объекту выполнены, но на объекте ещё числится инструмент (${stuckTools.length} шт.):\n${tList}\n\nНе забудьте вернуть его на склад!`);
  }
}

async function completeStage(id) {
  openStageCloseModal(id);
}
let shiftCalYear = new Date().getFullYear(), shiftCalMonth = new Date().getMonth();
let shiftSelectedDates = new Set([new Date().toISOString().slice(0, 10)]);

function changeShiftMonth(delta) {
  shiftCalMonth += delta;
  if (shiftCalMonth < 0) { shiftCalMonth = 11; shiftCalYear--; }
  if (shiftCalMonth > 11) { shiftCalMonth = 0; shiftCalYear++; }
  renderShiftCalendar();
}

function toggleShiftDate(iso) {
  if (shiftSelectedDates.has(iso)) shiftSelectedDates.delete(iso);
  else shiftSelectedDates.add(iso);
  renderShiftCalendar();
  updateStageShiftInfo();
}

function updateStageShiftInfo() {
  const info = document.getElementById('st-shift-info');
  if (!info) return;
  const cnt = shiftSelectedDates.size;
  const rate = Number(document.getElementById('st-shift-rate')?.value) || 0;
  info.textContent = `Выбрано смен: ${cnt} × ${rate.toLocaleString('ru-RU')} ₽ = ${(cnt * rate).toLocaleString('ru-RU')} ₽`;
}

function onStageWorkEmpChange() {
  const empSel = document.getElementById('st-w-emp');
  const emp = empSel ? (emps.find(e => Number(e.id) === Number(empSel.value)) || user) : user;
  const rateInp = document.getElementById('st-shift-rate');
  if (rateInp) rateInp.value = emp.salary_type === 'day' ? Number(emp.base_salary || 0) : 0;
  updateStageShiftInfo();
}

function toggleStageWorkMode() {
  const mode = document.getElementById('st-w-mode')?.value || 'piece';
  document.getElementById('st-piece-box')?.classList.toggle('hidden', mode !== 'piece');
  document.getElementById('st-shift-box')?.classList.toggle('hidden', mode !== 'shift');
  if (mode === 'shift') { renderShiftCalendar(); updateStageShiftInfo(); }
}

function renderShiftCalendar() {
  const box = document.getElementById('st-cal-box');
  if (!box) return;
  const months = ['Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь', 'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь'];
  const firstDay = (new Date(shiftCalYear, shiftCalMonth, 1).getDay() + 6) % 7;
  const daysInMonth = new Date(shiftCalYear, shiftCalMonth + 1, 0).getDate();
  let grid = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'].map(d => `<div style="text-align:center;font-size:11px;color:#64748b;font-weight:bold;">${d}</div>`).join('');
  for (let i = 0; i < firstDay; i++) grid += '<div></div>';
  for (let d = 1; d <= daysInMonth; d++) {
    const iso = `${shiftCalYear}-${String(shiftCalMonth + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    const active = shiftSelectedDates.has(iso);
    grid += `<button type="button" onclick="toggleShiftDate('${iso}')" style="margin:0;padding:6px 0;font-size:12px;border-radius:8px;background:${active ? '#059669' : '#fff'};color:${active ? '#fff' : '#1e293b'};border:1px solid ${active ? '#059669' : '#cbd5e1'};">${d}</button>`;
  }
  box.innerHTML = `<div class="row" style="justify-content:space-between;margin-bottom:6px;"><button type="button" onclick="changeShiftMonth(-1)" class="btn-sm btn-dark" style="padding:4px 10px;">◀</button><strong style="font-size:13px;">${months[shiftCalMonth]} ${shiftCalYear}</strong><button type="button" onclick="changeShiftMonth(1)" class="btn-sm btn-dark" style="padding:4px 10px;">▶</button></div><div style="display:grid;grid-template-columns:repeat(7,1fr);gap:4px;">${grid}</div>`;
}
function openStageWorksModal() {
  stageWorkQtyMap = {}; stageCustomWorks = [];
  const isWorker = user.role === 'worker';
  openModal(`<h3>🛠️ Работы в ${curEstType === 'fact' ? 'отчёт' : 'КП'}</h3>
    <div style="margin-bottom:8px;flex-shrink:0;">
      <input id="st-wsearch" placeholder="Поиск по прайсу..." oninput="renderStageWorkSheet()" style="margin:0;padding:8px;font-size:13px;width:100%;">
    </div>
    <div id="st-work-sheet" style="border:1px solid #cbd5e1;border-radius:10px;padding:4px 8px;flex:1;min-height:200px;overflow-y:auto;background:#fff;"></div>
    <details style="margin-top:8px;border:1px dashed #93c5fd;border-radius:10px;background:#eff6ff;flex-shrink:0;">
      <summary style="list-style:none;font-size:13px;font-weight:bold;color:#2563eb;cursor:pointer;display:flex;align-items:center;justify-content:center;gap:6px;padding:9px;width:100%;box-sizing:border-box;">${typeof svgBox === 'function' ? svgBox('<path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"/>', 15) : ''}<span>+ Своя работа (не из прайса)</span></summary>
      <div style="padding:0 10px 10px;">
        <input id="st-wc-name" placeholder="Наименование работы">
        <div class="row">
          <select id="st-wc-unit"><option value="шт">шт</option><option value="м">м</option><option value="кв.м">кв.м</option><option value="выезд">выезд</option><option value="час">час</option><option value="услуга">услуга</option><option value="комплекс">комплекс</option></select>
          <input id="st-wc-qty" type="number" step="any" placeholder="Кол-во">
        </div>
        <div class="row">
          <input id="st-wc-rate" type="number" step="any" placeholder="Себест. / ЗП, ₽">
          ${!isWorker ? `<input id="st-wc-crate" type="number" step="any" placeholder="Цена клиенту, ₽">` : ''}
        </div>
        <button type="button" onclick="addStageCustomWorkItem()" class="btn-sm btn-amber" style="width:100%;">Добавить в список</button>
      </div>
    </details>
    <div id="st-wcustom-list" style="margin-top:4px;flex-shrink:0;"></div>
    <div style="background:#ffffff;padding:8px 0 4px;margin-top:auto;border-top:1px solid #e2e8f0;flex-shrink:0;">
      <div id="st-work-summary" style="font-size:13px;margin-bottom:6px;text-align:right;"></div>
      <div class="row" style="gap:8px;margin:0;"><button type="button" id="st-work-submit" onclick="saveStageWorksFromModal()" class="btn-green" style="flex:1.3;margin:0;white-space:nowrap;">Сохранить</button><button type="button" onclick="closeModal()" class="btn-red" style="flex:1;margin:0;white-space:nowrap;">Отмена</button></div>
    </div>`);
  renderStageWorkSheet();
}

async function saveStageWorksFromModal() { await addStageWorkItem(); closeModal(); }

function filterStageStockList(q) {
  const sel = document.getElementById('st-m-sel');
  if (!sel) return;
  const query = String(q || '').trim().toLowerCase();
  const availCons = cons.filter(c => Number(c.qty || 0) > 0 && (!query || String(c.name || '').toLowerCase().includes(query)));
  sel.innerHTML = availCons.length
    ? availCons.map(c => `<option value="${c.id}">${c.name} (ост: ${c.qty} ${c.unit || 'шт'})</option>`).join('')
    : '<option value="">Ничего не найдено на складе</option>';
  onStageStockMatChange();
}

function openStageMatsModal() {
  stageMatCart = [];
  const isWorker = user.role === 'worker', markupPct = getMatMarkupPct();
  const hasTools = typeof getFeatures === 'function' ? !!getFeatures().tools : true;
  const unitOpts = typeof renderUnitOptions === 'function' ? renderUnitOptions('шт') : '<option value="шт">шт</option><option value="м">м</option><option value="уп">уп</option><option value="компл">компл</option><option value="кг">кг</option><option value="л">л</option>';

  const modeTabsHtml = hasTools ? `<div style="background:#e2e8f0;padding:4px;border-radius:12px;display:flex;gap:4px;margin-bottom:8px;flex-shrink:0;">
    <button type="button" id="st-mtab-stock" onclick="setStageMatModeTab('stock')" style="margin:0;flex:1;padding:9px;border-radius:9px;font-size:13px;font-weight:700;background:#059669;color:#fff;">📦 Со склада</button>
    <button type="button" id="st-mtab-manual" onclick="setStageMatModeTab('manual')" style="margin:0;flex:1;padding:9px;border-radius:9px;font-size:13px;font-weight:700;background:transparent;color:#475569;">✍️ Вручную</button>
  </div>` : '';

  openModal(`<h3>📦 Материалы в ${curEstType === 'fact' ? 'отчёт' : 'КП'}</h3>
    <input type="hidden" id="st-m-mode" value="${hasTools ? 'stock' : 'manual'}">
    ${modeTabsHtml}
    <div id="st-m-stock-box" class="${!hasTools ? 'hidden' : ''}" style="position:relative;">
      <input type="hidden" id="st-m-sel" value="">
      <input id="st-m-stock-search" autocomplete="off" placeholder="🔍 Начните вводить название материала..." oninput="onStageStockSearchInput(this.value)" style="margin:0;padding:10px;font-size:13.5px;">
      <div id="st-m-stock-drop" class="hidden" style="border:1px solid #cbd5e1;border-top:none;border-radius:0 0 10px 10px;background:#fff;max-height:190px;overflow-y:auto;box-shadow:0 6px 16px rgba(15,23,42,.1);"></div>
    </div>
    <div id="st-m-manual-box" class="${hasTools ? 'hidden' : ''}"><input id="st-m-name" placeholder="Название материала (с чека / накладной)"></div>
    <div class="row" style="gap:4px;align-items:flex-end;margin-top:6px;">
      <div id="st-m-unit-wrap" class="${hasTools ? 'hidden' : ''}" style="width:72px;flex-shrink:0;"><small style="color:#64748b;font-size:10px;display:block;">Ед.:</small><select id="st-m-unit" style="margin:2px 0 0;padding:9px 4px;font-size:13px;">${unitOpts}</select></div>
      <div style="flex:1;min-width:0;"><small style="color:#64748b;font-size:10px;display:block;">Кол-во:</small><input id="st-m-qty" type="number" step="any" placeholder="0" style="margin:2px 0 0;padding:9px 6px;font-size:13px;"></div>
      <div style="flex:1;min-width:0;"><small style="color:#64748b;font-size:10px;display:block;">Закуп, ₽:</small><input id="st-m-price" type="number" step="any" placeholder="0" oninput="if(document.getElementById('st-m-cprice')) document.getElementById('st-m-cprice').value = this.value ? Math.round(Number(this.value)*(1+getMatMarkupPct()/100)) : ''" style="margin:2px 0 0;padding:9px 6px;font-size:13px;"></div>
      ${!isWorker ? `<div style="width:62px;flex-shrink:0;"><small style="color:#64748b;font-size:10px;display:block;">Нац. %:</small><input type="number" step="any" min="0" value="${markupPct}" onchange="setMatMarkupPct(this.value)" style="margin:2px 0 0;padding:9px 4px;font-size:13px;text-align:center;"></div>
      <div style="flex:1;min-width:0;"><small style="color:#64748b;font-size:10px;display:block;">Клиент, ₽:</small><input id="st-m-cprice" type="number" step="any" placeholder="0" style="margin:2px 0 0;padding:9px 6px;font-size:13px;"></div>` : ''}
    </div>
    <button type="button" onclick="addStageMatToCart()" class="btn-sm btn-amber" style="width:100%;margin:8px 0;">+ Добавить в список</button>
    <div id="st-m-cart" class="hidden" style="border:1px solid #cbd5e1;border-radius:10px;padding:8px;margin-bottom:8px;background:#f8fafc;flex:1;min-height:100px;overflow-y:auto;"></div>
    <div class="row" style="margin-top:auto;"><button type="button" id="st-m-submit" onclick="saveStageMatsFromModal()" class="btn-green">Сохранить в смету</button><button type="button" onclick="closeModal()" class="btn-red">Отмена</button></div>`);
  renderStageMatCart();
}

async function saveStageMatsFromModal() { await addStageMatItem(); closeModal(); }
function openStagePayModal() {
  const todayIso = new Date().toISOString().slice(0, 10);
  const items = stageItems.filter(i => Number(i.stage_id) === Number(curStageId) && i.estimate_type === 'fact');
  const totalClient = items.reduce((a, b) => a + Number(b.qty || 0) * Number(b.client_price || 0), 0);
  const paidSum = stagePays.filter(p => Number(p.stage_id) === Number(curStageId)).reduce((a, b) => a + Number(b.amount || 0), 0);
  const rest = Math.max(0, Math.round((totalClient - paidSum) * 100) / 100);
  openModal(`<h3>💵 Оплата от заказчика</h3>
    <div class="row"><input id="st-pay-amt" type="number" step="any" value="${rest || ''}" placeholder="Сумма, ₽"><input id="st-pay-date" type="date" value="${todayIso}"></div>
    <input id="st-pay-note" placeholder="Комментарий">
    <div class="row"><button onclick="saveStagePayFromModal()" class="btn-green">Внести оплату</button><button onclick="closeModal()" class="btn-red">Отмена</button></div>`);
}

async function saveStagePayFromModal() { await addStagePay(); closeModal(); }
function renderStageDetail() {
  const s = stages.find(x => Number(x.id) === Number(curStageId)), o = objs.find(x => Number(x.id) === Number(curObjId));
  if (!s || !o) return backToObjList();
  const isWorker = user.role === 'worker', isAdmin = user.role === 'admin';
  const hasPrelimMode = typeof getFeatures === 'function' ? !!getFeatures().prelim : true;
  if (isWorker || !hasPrelimMode) curEstType = 'fact';
  const isPrelim = curEstType === 'prelim';

  const items = stageItems.filter(i => Number(i.stage_id) === Number(s.id) && i.estimate_type === curEstType);
  const prelimItems = stageItems.filter(i => Number(i.stage_id) === Number(s.id) && i.estimate_type === 'prelim');
  const works = items.filter(i => i.item_kind === 'work'), mats = items.filter(i => i.item_kind === 'mat');
  const pays = stagePays.filter(p => Number(p.stage_id) === Number(s.id));
  const totalClient = items.reduce((a, b) => a + Number(b.qty || 0) * Number(b.client_price || 0), 0);
  const totalCost = items.reduce((a, b) => a + Number(b.qty || 0) * Number(b.cost_price || 0), 0);
  const paidSum = pays.reduce((a, b) => a + Number(b.amount || 0), 0);
  const diff = totalClient - paidSum;
  const balHtml = diff < 0
    ? `<span style="white-space:nowrap;">Переплата: <strong style="color:#059669;">+${Math.abs(diff).toLocaleString('ru-RU')} ₽</strong></span>`
    : `<span style="white-space:nowrap;">Остаток: <strong style="color:${diff > 0 ? '#e11d48' : '#059669'};">${diff.toLocaleString('ru-RU')} ₽</strong></span>`;

  const stageLogs = wLogs.filter(w => Number(w.stage_id) === Number(s.id) && w.status === 'approved');
  const shiftSalarySum = stageLogs.filter(w => w.unit === 'смена').reduce((a, b) => a + Number(b.total || 0), 0);
  const pieceSalarySum = stageLogs.filter(w => w.unit !== 'смена').reduce((a, b) => a + Number(b.total || 0), 0);

  const marginVal = totalClient - totalCost;
  const marginPct = totalClient > 0 ? Math.round((marginVal / totalClient) * 100) : 0;

  const mFactCost = mats.reduce((a, b) => a + Number(b.qty || 0) * Number(b.cost_price || 0), 0);
  const stageProfit = totalClient - mFactCost - shiftSalarySum - pieceSalarySum;
    const salaryRowsHtml = (!isWorker && !isPrelim)
    ? `<details style="margin-top:8px;padding-top:6px;border-top:1px dashed #cbd5e1;font-size:12.5px;color:#334155;">
        <summary style="cursor:pointer;list-style:none;display:flex;justify-content:space-between;align-items:center;font-weight:600;">
          <span>📊 Прибыль этапа (нажмите для деталей) ▾</span>
          <strong style="color:${stageProfit >= 0 ? '#059669' : '#e11d48'};white-space:nowrap;">${stageProfit >= 0 ? '+' : ''}${stageProfit.toLocaleString('ru-RU')} ₽</strong>
        </summary>
        <div style="margin-top:6px;padding:6px 8px;background:#fff;border-radius:8px;font-size:12px;line-height:1.5;">
          <div style="display:flex;justify-content:space-between;"><span>Закупка материалов (факт):</span><strong>${mFactCost.toLocaleString('ru-RU')} ₽</strong></div>
          <div style="display:flex;justify-content:space-between;"><span>ЗП по сменам:</span><strong>${shiftSalarySum.toLocaleString('ru-RU')} ₽</strong></div>
          <div style="display:flex;justify-content:space-between;"><span>ЗП по прайсам:</span><strong>${pieceSalarySum.toLocaleString('ru-RU')} ₽</strong></div>
        </div>
      </details>`
    : (!isWorker && isPrelim)
      ? `<div style="font-size:12px;margin-top:6px;padding:6px 8px;border-radius:8px;background:#eff6ff;color:#1e40af;">💰 Себестоимость КП: <strong style="white-space:nowrap;">${totalCost.toLocaleString('ru-RU')} ₽</strong> · Маржа: <strong style="color:${marginVal >= 0 ? '#059669' : '#e11d48'};white-space:nowrap;">${marginVal >= 0 ? '+' : ''}${marginVal.toLocaleString('ru-RU')} ₽ (${marginPct}%)</strong></div>`
      : '';

  const stagePhotos = (objDocs || []).filter(d => Number(d.object_id) === Number(o.id) && String(d.title || '').startsWith(`[STAGE:${s.id}]`));
  const photosStrip = stagePhotos.length
    ? `<div style="display:flex;gap:6px;overflow-x:auto;margin-top:8px;padding-bottom:4px;">${stagePhotos.map((p, idx) => p.url
        ? `<img src="${p.url}" onclick="viewDocPhoto(${p.id})" style="width:64px;height:64px;object-fit:cover;border-radius:10px;border:1px solid #cbd5e1;flex-shrink:0;cursor:pointer;">`
        : `<button type="button" onclick="viewDocPhoto(${p.id})" class="btn-sm" style="margin:0;padding:8px 10px;background:#e2e8f0;color:#1e293b;flex-shrink:0;">🖼️ Фото ${idx + 1}</button>`
      ).join('')}</div>`
    : '';

  const photoBtnHtml = !isPrelim ? `<div style="margin-top:8px;">
    <button type="button" onclick="openStagePhotoModal(${o.id}, ${s.id})" class="btn-sm btn-dark" style="width:100%;padding:8px;">📸 Фотоотчёт по этапу (${stagePhotos.length})</button>
    ${photosStrip}
  </div>` : '';

  const transferBanner = (!isWorker && isPrelim && prelimItems.length > 0)
    ? `<div style="background:#eff6ff;border:1px solid #bfdbfe;border-radius:10px;padding:8px 10px;margin-bottom:8px;display:flex;justify-content:space-between;align-items:center;gap:8px;">
        <div style="font-size:12px;color:#1e3a8a;">В КП <strong>${prelimItems.length} поз.</strong></div>
        <button type="button" onclick="copyPrelimToFact(${s.id})" class="btn-sm btn-blue" style="margin:0;width:auto;padding:6px 10px;white-space:nowrap;">➡️ Перенести в Отчёт</button>
      </div>`
    : (!isWorker && !isPrelim && items.length === 0 && prelimItems.length > 0)
      ? `<div style="background:#eff6ff;border:1px solid #bfdbfe;border-radius:10px;padding:8px 10px;margin-bottom:8px;display:flex;justify-content:space-between;align-items:center;gap:8px;">
          <div style="font-size:12px;color:#1e3a8a;">Согласовано КП (<strong>${prelimItems.length} поз.</strong>)</div>
          <button type="button" onclick="copyPrelimToFact(${s.id})" class="btn-sm btn-green" style="margin:0;width:auto;padding:6px 10px;white-space:nowrap;">➡️ Перенести из КП</button>
        </div>`
      : '';

  const tabsHtml = hasPrelimMode ? `
    <div style="background:#e2e8f0;padding:4px;border-radius:12px;display:flex;gap:4px;margin-bottom:8px;">
      <button onclick="setEstTab('fact')" style="margin:0;flex:1;padding:9px;border-radius:9px;font-size:13px;background:${!isPrelim ? '#059669' : 'transparent'};color:${!isPrelim ? '#fff' : '#475569'};">📑 Отчёт (факт)</button>
      <button onclick="setEstTab('prelim')" style="margin:0;flex:1;padding:9px;border-radius:9px;font-size:13px;background:${isPrelim ? '#2563eb' : 'transparent'};color:${isPrelim ? '#fff' : '#475569'};">📋 КП (предвар.)</button>
    </div>` : '';

    const kpPdfBtnHtml = isPrelim ? `<div class="row" style="gap:6px;margin-bottom:8px;">
    <button type="button" onclick="exportStagePDF('prelim', true)" class="btn-sm btn-green" title="Отправить КП в мессенджер" style="width:42px;height:38px;padding:0;margin:0;flex-shrink:0;">${SHARE_SVG}</button>
    <button type="button" onclick="exportStagePDF('prelim', false)" class="btn-sm btn-amber" style="flex:1;height:38px;margin:0;gap:6px;">${DL_SVG} <span>Скачать КП в PDF</span></button>
  </div>` : '';

  const clientBlockHtml = !isPrelim
    ? `<div style="display:flex;justify-content:space-between;margin-bottom:3px;"><span>Сумма этапа:</span><strong>${totalClient.toLocaleString('ru-RU')} ₽</strong></div>
       <div style="display:flex;justify-content:space-between;margin-bottom:3px;"><span>Оплачено заказчиком:</span><strong style="color:#059669;">${paidSum.toLocaleString('ru-RU')} ₽</strong></div>
       <div style="display:flex;justify-content:space-between;"><span>${diff < 0 ? 'Переплата:' : 'Остаток к оплате:'}</span><strong style="color:${diff > 0 ? '#e11d48' : '#059669'};">${diff < 0 ? '+' + Math.abs(diff).toLocaleString('ru-RU') : diff.toLocaleString('ru-RU')} ₽</strong></div>`
    : `<div style="display:flex;justify-content:space-between;"><span>Итого по КП клиенту:</span><strong>${totalClient.toLocaleString('ru-RU')} ₽</strong></div>`;

  const modeSwitcher = !isWorker ? `
    ${tabsHtml}
    ${transferBanner}
    ${kpPdfBtnHtml}
    <div style="font-size:13px;background:#f8fafc;padding:9px 10px;border-radius:10px;line-height:1.4;">
      ${clientBlockHtml}
      ${salaryRowsHtml}
    </div>${photoBtnHtml}`
    : `<div style="font-size:13px;background:#f0fdf4;padding:8px;border-radius:10px;color:#065f46;">📑 Объёмы работ и материалов по этапу</div>${photoBtnHtml}`;

  const wSumClient = works.reduce((a, b) => a + Number(b.qty || 0) * Number(b.client_price || 0), 0);
  const mSumClient = mats.reduce((a, b) => a + Number(b.qty || 0) * Number(b.client_price || 0), 0);
  const renderItemRow = it => {
    const sumCl = Number(it.qty || 0) * Number(it.client_price || 0);
    const sumCs = Number(it.qty || 0) * Number(it.cost_price || 0);
    return `<div class="list-row" style="gap:8px;align-items:center;">
      <div style="flex:1;min-width:0;">
        <strong style="display:block;line-height:1.3;">${it.name}</strong>
        <small style="color:#64748b;">${Number(it.qty)} ${it.unit || 'шт'}</small>
      </div>
      ${!isWorker ? `<div style="text-align:right;flex-shrink:0;line-height:1.25;">
        <strong style="font-size:13.5px;color:#0f172a;white-space:nowrap;">${sumCl.toLocaleString('ru-RU')} ₽</strong><br>
        <small style="color:#94a3b8;font-size:11px;white-space:nowrap;">себест. ${sumCs.toLocaleString('ru-RU')} ₽</small>
      </div>
      <div class="row" style="gap:4px;flex-shrink:0;">
        <button type="button" onclick="editStageItemModal(${it.id})" class="btn-sm btn-edit btn-icon" title="Редактировать">${EDIT_SVG}</button>
        <button type="button" onclick="delStageItem(${it.id})" class="btn-sm btn-red btn-icon" title="Удалить">${TRASH_SVG}</button>
      </div>` : ''}
    </div>`;
  };

     const plusBtn = fn => `<button type="button" onclick="${fn}" class="btn-sm btn-green" style="width:36px;height:36px;min-height:36px;padding:0;margin:0;border-radius:10px;font-size:20px;font-weight:700;display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;">+</button>`;

  const worksListHtml = `<div class="card">
    <div class="row" style="justify-content:space-between;align-items:center;gap:8px;margin-bottom:8px;">
      <div>
        <h4 style="margin:0;">🛠️ Работы (${works.length})</h4>
        ${!isWorker ? `<small style="color:#64748b;">Итого: ${wSumClient.toLocaleString('ru-RU')} ₽</small>` : ''}
      </div>
      ${!isWorker ? plusBtn('openStageWorksModal()') : ''}
    </div>
    ${works.map(renderItemRow).join('') || '<div style="font-size:12px;color:#94a3b8;">Работ пока нет</div>'}
  </div>`;

  const matsListHtml = `<div class="card">
    <div class="row" style="justify-content:space-between;align-items:center;gap:8px;margin-bottom:8px;">
      <div>
        <h4 style="margin:0;">🧱 Материалы (${mats.length})</h4>
        ${!isWorker ? `<small style="color:#64748b;">Итого: ${mSumClient.toLocaleString('ru-RU')} ₽</small>` : ''}
      </div>
      ${!isWorker ? plusBtn('openStageMatsModal()') : ''}
    </div>
    ${mats.map(renderItemRow).join('') || '<div style="font-size:12px;color:#94a3b8;">Материалов пока нет</div>'}
  </div>`;

    const paysHtml = (!isWorker && !isPrelim) ? `<div class="card">
    <div class="row" style="justify-content:space-between;align-items:center;gap:8px;margin-bottom:8px;">
      <div>
        <h4 style="margin:0;">💵 Оплаты от заказчика (${pays.length})</h4>
        <small style="color:#64748b;">Итого: ${paidSum.toLocaleString('ru-RU')} ₽</small>
      </div>
      ${plusBtn('openStagePayModal()')}
    </div>

    ${pays.map(p => {
      const rawD = p.pay_date || (p.created_at ? String(p.created_at).slice(0, 10) : '');
      const pDate = rawD ? fmtDate(rawD) : '';
      return `<div class="list-row" style="gap:8px;align-items:center;">
        <div style="flex:1;min-width:0;"><strong style="white-space:nowrap;">${Number(p.amount).toLocaleString('ru-RU')} ₽</strong> <small style="color:#64748b;">${pDate ? '· ' + pDate : ''}${p.comment ? ' · ' + p.comment : ''}</small></div>
        <div class="row" style="gap:4px;flex-shrink:0;">
          <button type="button" onclick="editStagePayModal(${p.id})" class="btn-sm btn-edit btn-icon" title="Редактировать">${EDIT_SVG}</button>
          ${isAdmin ? `<button type="button" onclick="delStagePay(${p.id})" class="btn-sm btn-red btn-icon" title="Удалить">${TRASH_SVG}</button>` : ''}
        </div>
      </div>`;
    }).join('') || '<div style="font-size:12px;color:#94a3b8;">Оплат пока нет</div>'}
  </div>` : '';

  const completeHtml = (!isWorker && !isPrelim && !['done', 'completed', 'завершен', 'Завершен'].includes(String(s.status || ''))) ? `<div class="card"><button type="button" onclick="completeStage(${s.id})" class="btn-green">✅ Завершить этап и вернуть остатки на склад</button></div>` : '';

  document.getElementById('p-view-stage-detail').innerHTML = `<div class="card">
    <div style="margin-bottom:8px;">
      <small style="color:#64748b;">${o.name}</small>
      <h3 style="margin:2px 0 0;">${s.name}</h3>
    </div>
    ${modeSwitcher}
  </div>${worksListHtml}${matsListHtml}${paysHtml}${completeHtml}`;
}

function renameStageModal(sid) {
  const s = stages.find(x => Number(x.id) === Number(sid));
  if (!s) return;
  const canDel = user && (user.role === 'admin' || user.role === 'foreman');
  openModal(`<h3 style="display:flex;align-items:center;gap:6px;">${EDIT_SVG} <span>Редактировать этап</span></h3>
    <input id="ed-st-name" value="${String(s.name || '').replace(/"/g, '&quot;')}" placeholder="Название этапа">
    <div class="row"><button type="button" onclick="saveStageName(${sid})" class="btn-green">Сохранить</button><button type="button" onclick="closeModal()" class="btn-dark">Отмена</button></div>
    ${canDel ? `<div style="margin-top:12px;padding-top:10px;border-top:1px solid #e2e8f0;">
      <button type="button" onclick="closeModal();delStage(${sid})" class="btn-red" style="width:100%;display:inline-flex;align-items:center;justify-content:center;gap:6px;">${TRASH_SVG} <span>Удалить этап целиком</span></button>
    </div>` : ''}`);
}
async function saveStageName(sid) {
  const inp = document.getElementById('ed-stage-name') || document.getElementById('rn-stage-name') || document.querySelector('#modal-body input[type="text"], #modal-body input:not([type])');
  const name = (inp?.value || '').trim();
  if (!name) return alert('Укажите название этапа');
  await api(`object_stages?id=eq.${sid}`, 'PATCH', { name });
  closeModal();
  await refresh();
}

function onCopyTargetObjChange() {
  const oid = Number(document.getElementById('cp-target-obj')?.value || 0);
  const stSel = document.getElementById('cp-target-stage');
  if (!stSel) return;
  const list = stages.filter(s => Number(s.object_id) === oid);
  stSel.innerHTML = list.length
    ? list.map(s => `<option value="${s.id}">${s.name}</option>`).join('')
    : '<option value="">У объекта нет этапов</option>';
}

function openCopyStageModal(sid) {
  const prelimCnt = stageItems.filter(i => Number(i.stage_id) === Number(sid) && i.estimate_type === 'prelim').length;
  const factCnt = stageItems.filter(i => Number(i.stage_id) === Number(sid) && i.estimate_type === 'fact').length;
  const allObjs = objs.filter(o => o.id !== 1);

  openModal(`<h3>📋 Копирование и перенос</h3>
    ${prelimCnt > 0 ? `<div style="background:#eff6ff;border:1px solid #bfdbfe;border-radius:10px;padding:10px;margin-bottom:12px;">
      <strong style="font-size:13px;color:#1e3a8a;display:block;margin-bottom:4px;">➡️ Внутри этого этапа (${prelimCnt} поз. в КП)</strong>
      <button type="button" onclick="copyPrelimToFact(${sid})" class="btn-green" style="margin:0;">Перенести всё из КП в Отчёт (факт)</button>
    </div>` : ''}
    <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;padding:10px;">
      <strong style="font-size:13px;color:#1e293b;display:block;margin-bottom:6px;">📑 Скопировать в другой этап:</strong>
      <select id="cp-src-type">
        <option value="prelim" ${prelimCnt >= factCnt ? 'selected' : ''}>Источник: КП (${prelimCnt} поз.)</option>
        <option value="fact" ${factCnt > prelimCnt ? 'selected' : ''}>Источник: Отчёт (${factCnt} поз.)</option>
      </select>
      <select id="cp-what">
        <option value="all">Работы + материалы (без списания со склада)</option>
        <option value="work">Только работы</option>
      </select>
      <select id="cp-target-obj" onchange="onCopyTargetObjChange()">${allObjs.map(o => `<option value="${o.id}" ${Number(o.id) === Number(curObjId) ? 'selected' : ''}>${o.name}</option>`).join('')}</select>
      <select id="cp-target-stage"></select>
      <select id="cp-dst-type">
        <option value="prelim">Куда: в КП (предвар.)</option>
        <option value="fact">Куда: в Отчёт (факт)</option>
      </select>
      <button type="button" id="btn-cp-stage" onclick="runCopyStageItems(${sid})" class="btn-amber" style="margin:4px 0 0;">Скопировать позиции</button>
    </div>
    <button type="button" onclick="closeModal()" class="btn-dark" style="margin-top:10px;">Закрыть</button>`);
  onCopyTargetObjChange();
}

async function copyPrelimToFact(sid) {
  const src = stageItems.filter(i => Number(i.stage_id) === Number(sid) && i.estimate_type === 'prelim');
  if (!src.length) return alert('В КП нет позиций');
  if (!(await uiConfirm(`Перенести ${src.length} поз. из КП в Отчёт (факт)?`))) return;
  for (const it of src) {
    await api('stage_items', 'POST', { stage_id: sid, estimate_type: 'fact', item_kind: it.item_kind, name: it.name, unit: it.unit || 'шт', qty: it.qty, cost_price: it.cost_price, client_price: it.client_price });
  }
  curEstType = 'fact';
  closeModal();
  await refresh();
}

async function runCopyStageItems(srcSid) {
  const srcType = document.getElementById('cp-src-type')?.value || 'prelim';
  const what = document.getElementById('cp-what')?.value || 'all';
  const dstSid = Number(document.getElementById('cp-target-stage')?.value || 0);
  const dstType = document.getElementById('cp-dst-type')?.value || 'prelim';
  if (!dstSid) return alert('Выберите целевой этап');

  const src = stageItems.filter(i => Number(i.stage_id) === Number(srcSid) && i.estimate_type === srcType && (what === 'all' || i.item_kind === 'work'));
  if (!src.length) return alert('В выбранном источнике нет позиций для копирования');

  const btn = document.getElementById('btn-cp-stage');
  if (btn) { btn.disabled = true; btn.textContent = 'Копирование...'; }
  for (const it of src) {
    await api('stage_items', 'POST', { stage_id: dstSid, estimate_type: dstType, item_kind: it.item_kind, name: it.name, unit: it.unit || 'шт', qty: it.qty, cost_price: it.cost_price, client_price: it.client_price });
  }
  closeModal();
  await refresh();
  alert(`✅ Скопировано позиций: ${src.length}`);
}

let payVisibleLimit = 20;
function resetPayLimit() { payVisibleLimit = 20; }
function showMorePays() { payVisibleLimit += 20; renderSalaryMod(); }

function onWorkerObjChange() {
  const oid = Number(document.getElementById('sw-obj')?.value || 0);
  const stSel = document.getElementById('sw-stage');
  if (!stSel) return;
  const list = stages.filter(s => Number(s.object_id) === oid && s.status !== 'done');
  if (!list.length) {
    stSel.innerHTML = '<option value="">Нет активных этапов</option>';
    return;
  }
  const lastId = list[list.length - 1].id;
  stSel.innerHTML = list.map(s => `<option value="${s.id}" ${Number(s.id) === Number(lastId) ? 'selected' : ''}>${s.name}</option>`).join('');
}

function setWorkerModeTab(m) {
  const inp = document.getElementById('sw-mode');
  if (inp) inp.value = m;
  const isShift = m === 'shift';
  const b1 = document.getElementById('sw-tab-shift');
  const b2 = document.getElementById('sw-tab-piece');
  if (b1) b1.style.cssText = `margin:0;flex:1;padding:9px;border-radius:9px;font-size:13px;font-weight:700;background:${isShift ? '#059669' : 'transparent'};color:${isShift ? '#fff' : '#475569'};`;
  if (b2) b2.style.cssText = `margin:0;flex:1;padding:9px;border-radius:9px;font-size:13px;font-weight:700;background:${!isShift ? '#2563eb' : 'transparent'};color:${!isShift ? '#fff' : '#475569'};`;
  toggleWorkerWorkMode();
}

function toggleWorkerWorkMode() {
  const m = document.getElementById('sw-mode')?.value || 'shift';
  const isShift = m === 'shift';
  document.getElementById('sw-shift-box')?.classList.toggle('hidden', !isShift);
  document.getElementById('sw-piece-box')?.classList.toggle('hidden', isShift);
  toggleShiftVolsOverlay(false);
  const crateInp = document.getElementById('sw-crate');
  if (crateInp) crateInp.classList.toggle('hidden', isShift);
  if (isShift) renderWorkerShiftCal();
  renderWorkerSheet();
}

function changeWorkerShiftMonth(d) {
  shiftCalMonth += d;
  if (shiftCalMonth < 0) { shiftCalMonth = 11; shiftCalYear--; }
  if (shiftCalMonth > 11) { shiftCalMonth = 0; shiftCalYear++; }
  renderWorkerShiftCal();
}

function toggleWorkerShiftDate(iso) {
  if (shiftSelectedDates.has(iso)) shiftSelectedDates.delete(iso);
  else shiftSelectedDates.add(iso);
  renderWorkerShiftCal();
  updateWorkerShiftInfo();
}

function updateWorkerShiftInfo() {
  const info = document.getElementById('sw-shift-info');
  const lbl = document.getElementById('sw-dates-btn-lbl');
  const daysList = Array.from(shiftSelectedDates).sort();
  const cnt = daysList.length;
  const todayIso = new Date().toISOString().slice(0, 10);
  if (lbl) {
    if (!cnt) lbl.textContent = '📅 Даты не выбраны';
    else if (cnt === 1 && daysList[0] === todayIso) lbl.textContent = '📅 Даты: Сегодня (1 дн.)';
    else if (cnt === 1) lbl.textContent = `📅 Дата: ${fmtDate(daysList[0])} (1 дн.)`;
    else lbl.textContent = `📅 Выбрано дней: ${cnt} шт.`;
  }
  if (!info) return;
  const rate = user.salary_type === 'day' ? Number(user.base_salary || 0) : 0;
  info.textContent = `Выбрано смен: ${cnt}${rate > 0 ? ` × ${rate.toLocaleString('ru-RU')} ₽ = ${(cnt * rate).toLocaleString('ru-RU')} ₽` : ''}`;
}

function renderWorkerShiftCal() {
  const box = document.getElementById('sw-cal-box');
  if (!box) return;
  const months = ['Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь', 'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь'];
  const firstDay = (new Date(shiftCalYear, shiftCalMonth, 1).getDay() + 6) % 7;
  const daysInMonth = new Date(shiftCalYear, shiftCalMonth + 1, 0).getDate();
  let grid = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'].map(d => `<div style="text-align:center;font-size:11px;color:#64748b;font-weight:bold;">${d}</div>`).join('');
  for (let i = 0; i < firstDay; i++) grid += '<div></div>';
  for (let d = 1; d <= daysInMonth; d++) {
    const iso = `${shiftCalYear}-${String(shiftCalMonth + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    const active = shiftSelectedDates.has(iso);
    grid += `<button type="button" onclick="toggleWorkerShiftDate('${iso}')" style="margin:0;padding:6px 0;font-size:12px;border-radius:8px;background:${active ? '#059669' : '#fff'};color:${active ? '#fff' : '#1e293b'};border:1px solid ${active ? '#059669' : '#cbd5e1'};">${d}</button>`;
  }
  box.innerHTML = `<div class="row" style="justify-content:space-between;margin-bottom:6px;"><button type="button" onclick="changeWorkerShiftMonth(-1)" class="btn-sm btn-dark" style="padding:4px 10px;">◀</button><strong style="font-size:13px;">${months[shiftCalMonth]} ${shiftCalYear}</strong><button type="button" onclick="changeWorkerShiftMonth(1)" class="btn-sm btn-dark" style="padding:4px 10px;">▶</button></div><div style="display:grid;grid-template-columns:repeat(7,1fr);gap:4px;">${grid}</div>`;
}

let workerQtyMap = {}, workerCustomItems = [];

function renderWorkerSheet() {
  const box = document.getElementById('sw-sheet-list');
  const sumEl = document.getElementById('sw-sheet-summary');
  const btn = document.getElementById('sw-submit-btn');
  if (!box) return;

  const isShift = (document.getElementById('sw-mode')?.value || 'shift') === 'shift';
  const cat = document.getElementById('sw-cat-filter')?.value || 'all';
  const q = (document.getElementById('sw-search')?.value || '').trim().toLowerCase();

    const list = sortWorkTypes(wTypes).filter(w => {
    const wCat = w.category || 'Общие работы';
    if (cat !== 'all' && wCat !== cat) return false;
    return !q || (w.name || '').toLowerCase().includes(q);
  });


  box.innerHTML = list.map(w => {
    const val = workerQtyMap[w.id] || '';
    const activeBg = Number(val) > 0 ? 'background:#f0fdf4;' : '';
    const subInfo = isShift ? `${w.unit || 'шт'}` : `${Number(w.rate || 0).toLocaleString('ru-RU')} ₽ / ${w.unit || 'шт'}`;
    return `<div class="list-row" style="padding:6px 4px;gap:8px;${activeBg}">
      <div style="flex:1;min-width:0;font-size:12px;">
        <strong>${w.name}</strong><br>
        <small style="color:#64748b;">${subInfo}</small>
      </div>
      <input type="number" step="any" min="0" value="${val}" placeholder="0" oninput="onWorkerSheetQty(${w.id}, this.value)" style="width:74px;margin:0;padding:6px 8px;text-align:center;font-weight:bold;">
    </div>`;
  }).join('') || '<div style="font-size:12px;color:#94a3b8;text-align:center;padding:10px;">Позиции не найдены</div>';

  const customBox = document.getElementById('sw-custom-list');
  if (customBox) {
    customBox.innerHTML = workerCustomItems.map((it, idx) => `<div class="list-row" style="padding:5px 0;font-size:12px;">
      <div><strong>✍️ ${it.name}</strong> (${it.qty} ${it.unit}${!isShift ? ` × ${it.rate} ₽` : ''})</div>
      <button type="button" onclick="removeWorkerCustom(${idx})" class="btn-sm btn-red" style="padding:2px 7px;">✕</button>
    </div>`).join('');
  }

  let cnt = 0, total = 0;
  Object.entries(workerQtyMap).forEach(([id, qty]) => {
    const n = Number(qty) || 0;
    if (n > 0) {
      const w = wTypes.find(x => Number(x.id) === Number(id));
      if (w) { cnt++; total += n * Number(w.rate || 0); }
    }
  });
  workerCustomItems.forEach(it => { if (it.qty > 0) { cnt++; total += it.qty * it.rate; } });

  if (sumEl) {
    sumEl.innerHTML = isShift
      ? (cnt > 0 ? `Добавлено позиций в отчёт этапа: <strong>${cnt}</strong>` : '')
      : `Выбрано позиций: <strong>${cnt}</strong> · На сумму: <strong style="color:#059669;">${total.toLocaleString('ru-RU')} ₽</strong>`;
  }
    if (btn) {
    btn.textContent = (!isShift && cnt > 0) ? `Отправить (${cnt} поз.)` : 'Отправить';
  }

}

function updateWorkerSheetSummary() {
  const sumEl = document.getElementById('sw-sheet-summary');
  const btn = document.getElementById('sw-submit-btn');
  const isShift = (document.getElementById('sw-mode')?.value || 'shift') === 'shift';
  let cnt = 0, total = 0;
  Object.entries(workerQtyMap).forEach(([id, qty]) => {
    const n = Number(qty) || 0;
    if (n > 0) {
      const w = wTypes.find(x => Number(x.id) === Number(id));
      if (w) { cnt++; total += n * Number(w.rate || 0); }
    }
  });
  workerCustomItems.forEach(it => { if (it.qty > 0) { cnt++; total += it.qty * it.rate; } });

  const badge = document.getElementById('sw-vols-cnt');
  if (badge) badge.textContent = cnt > 0 ? ` (${cnt} поз.)` : '';

  if (sumEl) {
    sumEl.innerHTML = isShift
      ? (cnt > 0 ? `Добавлено позиций в отчёт этапа: <strong>${cnt}</strong>` : '')
      : `Выбрано позиций: <strong>${cnt}</strong> · На сумму: <strong style="color:#059669;">${total.toLocaleString('ru-RU')} ₽</strong>`;
  }
  if (btn && !isShift) {
    btn.textContent = cnt > 0 ? `✅ Отправить наряд (${cnt} поз.)` : 'Отправить на проверку';
  }
}

function onWorkerSheetQty(id, val) {
  const n = Number(val);
  if (n > 0) workerQtyMap[id] = val; else delete workerQtyMap[id];
  updateWorkerSheetSummary();
}

function addWorkerCustomItem() {
  const name = document.getElementById('sw-cname')?.value.trim();
  const unit = document.getElementById('sw-cunit')?.value || 'шт';
  const qty = Number(document.getElementById('sw-crate-qty')?.value || 0);
  const rate = Number(document.getElementById('sw-crate')?.value || 0);
  if (!name || qty <= 0) return alert('Укажите название работы и количество');
  workerCustomItems.push({ name, unit, qty, rate, cRate: rate });
  document.getElementById('sw-cname').value = '';
  document.getElementById('sw-crate-qty').value = '';
  document.getElementById('sw-crate').value = '';
  renderWorkerSheet();
}

function removeWorkerCustom(idx) {
  workerCustomItems.splice(idx, 1);
  renderWorkerSheet();
}

function openWorkerWorkModal() {
  workerQtyMap = {};
  workerCustomItems = [];
  shiftSelectedDates = new Set([new Date().toISOString().slice(0, 10)]);
  const activeObjs = objs.filter(o => o.id !== 1 && getObjStatus(o.id) !== 'done');
  const cats = Array.from(new Set(wTypes.map(w => w.category || 'Общие работы'))).sort((a, b) => a.localeCompare(b, 'ru'));
  const hidePrice = typeof getEmpPerms === 'function' && getEmpPerms(user).price === false;
  const unitOpts = typeof renderUnitOptions === 'function' ? renderUnitOptions('шт') : '<option value="шт">шт</option><option value="м">м</option><option value="кв.м">кв.м</option><option value="уп">уп</option><option value="компл">компл</option><option value="час">час</option>';

  const modeTabsHtml = !hidePrice ? `<div style="background:#e2e8f0;padding:4px;border-radius:12px;display:flex;gap:4px;margin-bottom:8px;flex-shrink:0;">
    <button type="button" id="sw-tab-shift" onclick="setWorkerModeTab('shift')" style="margin:0;flex:1;padding:9px;border-radius:9px;font-size:13px;font-weight:700;background:#059669;color:#fff;">📅 Смена</button>
    <button type="button" id="sw-tab-piece" onclick="setWorkerModeTab('piece')" style="margin:0;flex:1;padding:9px;border-radius:9px;font-size:13px;font-weight:700;background:transparent;color:#475569;">🛠️ Сдельно</button>
  </div>` : '';

  openModal(`<h3>➕ Сдать смену или работы</h3>
    <input type="hidden" id="sw-mode" value="shift">
    ${modeTabsHtml}
    <div class="row" style="gap:6px;margin-bottom:2px;flex-shrink:0;">
      <div style="flex:1;min-width:0;"><select id="sw-obj" onchange="onWorkerObjChange()">${activeObjs.length ? activeObjs.map(o => `<option value="${o.id}">${o.name}</option>`).join('') : '<option value="">Нет активных объектов</option>'}</select></div>
      <div style="flex:1;min-width:0;"><select id="sw-stage"></select></div>
    </div>
    <div id="sw-shift-box" style="flex-shrink:0;">
      <button type="button" onclick="document.getElementById('sw-cal-wrap').classList.toggle('hidden')" style="width:100%;height:42px;min-height:42px;margin:0 0 8px;padding:0 12px;background:#f8fafc;border:1px solid #cbd5e1;border-radius:10px;color:#0f172a;font-size:13.5px;font-weight:600;display:flex;justify-content:space-between;align-items:center;">
        <span id="sw-dates-btn-lbl">📅 Даты: Сегодня (1 дн.)</span>
        <span style="color:#2563eb;font-size:12px;">Календарь ▾</span>
      </button>
      <div id="sw-cal-wrap" class="hidden" style="border:1px solid #cbd5e1;border-radius:10px;padding:8px;margin-bottom:8px;background:#f8fafc;">
        <div id="sw-cal-box"></div>
      </div>
      <div id="sw-shift-info" style="font-weight:bold;color:#059669;font-size:12.5px;margin-bottom:6px;"></div>
      <input id="sw-shift-note" placeholder="Комментарий к сменам (необязательно)">
      ${(typeof getFeatures === 'function' && getFeatures().shift_vols) ? `<button type="button" onclick="toggleShiftVolsOverlay(true)" class="btn-sm btn-amber" style="width:100%;padding:9px;margin-bottom:6px;">📋 Указать выполненные объёмы (в отчёт этапа)<strong id="sw-vols-cnt"></strong></button>` : ''}
    </div>
    <div id="sw-piece-box" class="hidden" style="flex:1;min-height:0;display:flex;flex-direction:column;">
      <div id="sw-vols-modal-wrap" style="flex:1;min-height:0;display:flex;flex-direction:column;">
        <div id="sw-vols-hdr" class="hidden" style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
          <h3 style="margin:0;">📋 Выполненные объёмы</h3>
          <button type="button" onclick="toggleShiftVolsOverlay(false)" class="btn-sm btn-green" style="margin:0;">✅ Готово</button>
        </div>
        <div id="sw-piece-host" style="flex:1;min-height:0;display:flex;flex-direction:column;">
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-bottom:6px;flex-shrink:0;">
            <select id="sw-cat-filter" onchange="renderWorkerSheet()" style="margin:0;padding:8px;font-size:12px;width:100%;min-width:0;"><option value="all">Все категории</option>${cats.map(c => `<option value="${c}">${c}</option>`).join('')}</select>
            <input id="sw-search" placeholder="Поиск по прайсу..." oninput="renderWorkerSheet()" style="margin:0;padding:8px;font-size:12px;width:100%;min-width:0;">
          </div>
          <div id="sw-sheet-list" style="border:1px solid #cbd5e1;border-radius:10px;padding:4px 8px;flex:1;min-height:180px;overflow-y:auto;background:#fff;"></div>
          <details style="margin-top:8px;border:1px dashed #93c5fd;border-radius:10px;background:#eff6ff;flex-shrink:0;">
            <summary style="list-style:none;font-size:13px;font-weight:bold;color:#2563eb;cursor:pointer;display:flex;align-items:center;justify-content:center;gap:6px;padding:9px;width:100%;box-sizing:border-box;"><span>+ Своя работа (не из прайса)</span></summary>
            <div style="padding:0 10px 10px;">
              <input id="sw-cname" placeholder="Наименование работы">
              <div class="row" style="gap:6px;">
                <select id="sw-cunit" style="margin:0;flex:1;">${unitOpts}</select>
                <button type="button" onclick="addNewUnitPrompt('sw-cunit')" class="btn-sm btn-dark" style="margin:0;padding:10px 11px;">+</button>
                <input id="sw-crate-qty" type="number" step="any" placeholder="Кол-во" style="margin:0;flex:1;">
                <input id="sw-crate" type="number" step="any" placeholder="Ставка, ₽" style="margin:0;flex:1;">
              </div>
              <button type="button" onclick="addWorkerCustomItem()" class="btn-sm btn-amber" style="width:100%;margin-top:6px;">Добавить в список</button>
            </div>
          </details>
          <div id="sw-custom-list" style="margin-top:4px;flex-shrink:0;"></div>
        </div>
      </div>
    </div>
    <label style="display:flex;align-items:center;justify-content:center;gap:6px;padding:8px;margin-top:6px;background:#f8fafc;border:1px dashed #cbd5e1;border-radius:10px;font-size:12px;color:#334155;cursor:pointer;flex-shrink:0;">
      📸 <span>Прикрепить фотоотчёт к этапу (необязательно)</span>
      <input id="sw-photo-inp" type="file" accept="image/*" multiple class="hidden" onchange="this.previousElementSibling.textContent = this.files.length ? 'Выбрано фото: ' + this.files.length + ' шт.' : 'Прикрепить фотоотчёт к этапу (необязательно)'">
    </label>
    <div style="background:#ffffff;padding:8px 0 4px;margin-top:auto;border-top:1px solid #e2e8f0;flex-shrink:0;">
      <div id="sw-sheet-summary" style="font-size:13px;margin-bottom:6px;text-align:right;"></div>
      <div class="row" style="margin:0;"><button type="button" id="sw-submit-btn" onclick="submitWorkerWork()" class="btn-green">Отправить</button><button type="button" onclick="closeModal()" class="btn-red">Отмена</button></div>
    </div>`);
  onWorkerObjChange();
  toggleWorkerWorkMode();
  updateWorkerShiftInfo();
}

function toggleShiftVolsOverlay(show) {
  const wrap = document.getElementById('sw-vols-modal-wrap');
  const hdr = document.getElementById('sw-vols-hdr');
  const pBox = document.getElementById('sw-piece-box');
  const isShift = (document.getElementById('sw-mode')?.value || 'shift') === 'shift';
  if (!wrap) return;
  if (show) {
    if (pBox) pBox.classList.remove('hidden');
    wrap.style.cssText = 'position:fixed;inset:0;background:rgba(15,23,42,.55);z-index:1200;padding:12px;overflow-y:auto;display:flex;flex-direction:column;align-items:center;';
    if (hdr) {
      hdr.classList.remove('hidden');
      hdr.style.cssText = 'width:100%;max-width:640px;background:#ffffff;padding:12px 14px 8px;border-radius:14px 14px 0 0;display:flex;justify-content:space-between;align-items:center;margin:0;';
    }
    const host = document.getElementById('sw-piece-host');
    if (host) host.style.cssText = 'width:100%;max-width:640px;background:#ffffff;padding:0 14px 14px;border-radius:0 0 14px 14px;box-shadow:0 10px 25px rgba(15,23,42,.2);';
    renderWorkerSheet();
  } else {
    wrap.style.cssText = '';
    if (hdr) { hdr.classList.add('hidden'); hdr.style.cssText = ''; }
    const host = document.getElementById('sw-piece-host');
    if (host) host.style.cssText = '';
    if (pBox && isShift) pBox.classList.add('hidden');
    updateWorkerSheetSummary();
  }
}

async function submitWorkerWork() {
  const oid = Number(document.getElementById('sw-obj')?.value || 0);
  const sid = Number(document.getElementById('sw-stage')?.value || 0);
  const mode = document.getElementById('sw-mode')?.value || 'shift';
  if (!oid || !sid) return alert('Выберите объект и активный этап');

  const items = [];
  Object.entries(workerQtyMap).forEach(([id, q]) => {
    const qty = Number(q) || 0;
    if (qty > 0) {
      const w = wTypes.find(x => Number(x.id) === Number(id));
      if (w) items.push({ name: w.name, unit: w.unit || 'шт', qty, rate: Number(w.rate || 0), cRate: Number(w.client_rate || 0) });
    }
  });
  workerCustomItems.forEach(it => { if (it.qty > 0) items.push(it); });

  const btn = document.getElementById('sw-submit-btn');
  if (btn) { btn.disabled = true; btn.textContent = 'Отправка...'; }

        if (mode === 'shift') {
    const daysList = Array.from(shiftSelectedDates).sort();
    if (!daysList.length) {
      if (btn) { btn.disabled = false; btn.textContent = 'Отправить'; }
      return alert('Выберите хотя бы один день в календаре');
    }
    const rate = user.salary_type === 'day' ? Number(user.base_salary || 0) : 0;
    const note = document.getElementById('sw-shift-note')?.value.trim() || '';
    const batchId = 'SHF-' + Date.now();
    for (const dIso of daysList) {
      const comment = ['Даты: ' + dIso, note].filter(Boolean).join(' · ');
      await api('work_logs', 'POST', {
        employee_id: user.id, object_id: oid, stage_id: sid,
        work_name: 'Смена (оклад за день)', unit: 'смена',
        qty: 1, rate, total: rate, comment,
        status: 'pending', batch_id: batchId,
        created_at: dIso + 'T12:00:00'
      });
    }
    for (const it of items) {
      await api('work_logs', 'POST', { employee_id: user.id, object_id: oid, stage_id: sid, work_name: it.name, unit: it.unit, qty: it.qty, rate: 0, total: 0, comment: 'Объём в рамках оклада', status: 'pending', batch_id: batchId, created_at: daysList[0] + 'T12:00:00' });
    }
    shiftSelectedDates = new Set([new Date().toISOString().slice(0, 10)]);
    workerQtyMap = {};
    workerCustomItems = [];
            const photoInp = document.getElementById('sw-photo-inp');
  if (photoInp && photoInp.files && photoInp.files.length && oid && sid) {
    for (const file of Array.from(photoInp.files)) {
      const dataUrl = await new Promise(res => {
        const img = new Image();
        img.onload = () => {
          const sc = Math.min(1, 1000 / Math.max(img.width, img.height));
          const c = document.createElement('canvas');
          c.width = Math.round(img.width * sc); c.height = Math.round(img.height * sc);
          c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
          res(c.toDataURL('image/jpeg', 0.75));
        };
        img.onerror = () => res(null);
        img.src = URL.createObjectURL(file);
      });
      if (dataUrl) {
        await api('object_docs', 'POST', { object_id: Number(oid), title: `[STAGE:${sid}] Фото от ${user.name} (${new Date().toLocaleDateString('ru-RU')})`, url: dataUrl });
      }
    }
  }

    closeModal();
    return await refresh();
  }

  if (!items.length) {
    if (btn) { btn.disabled = false; btn.textContent = 'Отправить на проверку'; }
    return alert('Проставьте количество хотя бы в одной позиции');
  }

  const batchId = 'ORD-' + Date.now();
  for (const it of items) {
    await api('work_logs', 'POST', { employee_id: user.id, object_id: oid, stage_id: sid, work_name: it.name, unit: it.unit, qty: it.qty, rate: it.rate, total: it.qty * it.rate, comment: '', status: 'pending', batch_id: batchId });
    await api('stage_items', 'POST', { stage_id: sid, estimate_type: 'fact', item_kind: 'work', name: it.name, unit: it.unit, qty: it.qty, cost_price: it.rate, client_price: it.cRate });
  }

  workerQtyMap = {};
  workerCustomItems = [];
    const photoInp = document.getElementById('sw-photo-inp');
  if (photoInp && photoInp.files && photoInp.files.length && oid && sid) {
    for (const file of Array.from(photoInp.files)) {
      const dataUrl = await new Promise(res => {
        const img = new Image();
        img.onload = () => {
          const sc = Math.min(1, 1000 / Math.max(img.width, img.height));
          const c = document.createElement('canvas');
          c.width = Math.round(img.width * sc); c.height = Math.round(img.height * sc);
          c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
          res(c.toDataURL('image/jpeg', 0.75));
        };
        img.onerror = () => res(null);
        img.src = URL.createObjectURL(file);
      });
      if (dataUrl) {
        await api('object_docs', 'POST', { object_id: Number(oid), title: `[STAGE:${sid}] Фото от ${user.name} (${new Date().toLocaleDateString('ru-RU')})`, url: dataUrl });
      }
    }
  }
  closeModal();
  await refresh();
}

let journalTypeFilter = 'all';
let sjCalYear = new Date().getFullYear(), sjCalMonth = new Date().getMonth(), sjDateFrom = '', sjDateTo = '';

function setJournalTypeFilter(t) { journalTypeFilter = t; renderStaffWorkJournal(); }

function updateSjDateLabel() {
  const lbl = document.getElementById('sj-date-lbl');
  if (!lbl) return;
  lbl.textContent = (!sjDateFrom && !sjDateTo)
    ? '📅 Период'
    : (sjDateFrom && (!sjDateTo || sjDateFrom === sjDateTo))
      ? `📅 ${sjDateFrom}`
      : `📅 ${sjDateFrom || '...'} — ${sjDateTo || '...'}`;
}

function toggleSjCal() {
  const box = document.getElementById('sj-cal-box');
  if (!box) return;
  box.classList.toggle('hidden');
  if (!box.classList.contains('hidden')) renderSjCal();
}

function changeSjCalMonth(d) {
  sjCalMonth += d;
  if (sjCalMonth < 0) { sjCalMonth = 11; sjCalYear--; }
  if (sjCalMonth > 11) { sjCalMonth = 0; sjCalYear++; }
  renderSjCal();
}

function pickSjDate(iso) {
  if (!sjDateFrom || (sjDateFrom && sjDateTo)) { sjDateFrom = iso; sjDateTo = ''; }
  else if (iso < sjDateFrom) { sjDateTo = sjDateFrom; sjDateFrom = iso; }
  else { sjDateTo = iso; }
  updateSjDateLabel();
  renderSjCal();
  renderStaffWorkJournal();
}

function clearSjDates() {
  sjDateFrom = ''; sjDateTo = '';
  updateSjDateLabel();
  renderSjCal();
  renderStaffWorkJournal();
}

function renderSjCal() {
  const box = document.getElementById('sj-cal-box');
  if (!box) return;
  const months = ['Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь', 'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь'];
  const firstDay = (new Date(sjCalYear, sjCalMonth, 1).getDay() + 6) % 7;
  const daysInMonth = new Date(sjCalYear, sjCalMonth + 1, 0).getDate();
  let grid = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'].map(d => `<div style="text-align:center;font-size:11px;color:#64748b;font-weight:bold;">${d}</div>`).join('');
  for (let i = 0; i < firstDay; i++) grid += '<div></div>';
  for (let d = 1; d <= daysInMonth; d++) {
    const iso = `${sjCalYear}-${String(sjCalMonth + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    const inSel = (sjDateFrom && iso === sjDateFrom) || (sjDateTo && iso === sjDateTo) || (sjDateFrom && sjDateTo && iso > sjDateFrom && iso < sjDateTo);
    grid += `<button type="button" onclick="pickSjDate('${iso}')" style="margin:0;padding:6px 0;font-size:12px;border-radius:8px;background:${inSel ? '#059669' : '#fff'};color:${inSel ? '#fff' : '#1e293b'};border:1px solid ${inSel ? '#059669' : '#cbd5e1'};">${d}</button>`;
  }
  box.innerHTML = `<div class="row" style="justify-content:space-between;margin-bottom:6px;"><button type="button" onclick="changeSjCalMonth(-1)" class="btn-sm btn-dark" style="padding:4px 10px;">◀</button><strong style="font-size:13px;">${months[sjCalMonth]} ${sjCalYear}</strong><button type="button" onclick="changeSjCalMonth(1)" class="btn-sm btn-dark" style="padding:4px 10px;">▶</button></div><div style="display:grid;grid-template-columns:repeat(7,1fr);gap:4px;">${grid}</div><div class="row" style="justify-content:space-between;margin-top:8px;"><button type="button" onclick="clearSjDates()" class="btn-sm btn-dark">Сбросить</button><button type="button" onclick="toggleSjCal()" class="btn-sm btn-green">Готово</button></div>`;
}

function showSalTab(t) {
  curSalTab = t;
  const isWorker = user && user.role === 'worker';
  const isForeman = user && user.role === 'foreman';
  const navSal = document.getElementById('nav-salary');
  const hasRec = typeof getFeatures === 'function' ? !!getFeatures().receipts : false;
  if (isForeman && activeMod === 'salary') t = 'receipts';
  curSalTab = t;
  if (navSal) {
    navSal.classList.toggle('hidden', (!isWorker && activeMod === 'journal') || isForeman || !hasRec);
  }
  document.getElementById('ns-journal')?.classList.toggle('hidden', !isWorker);
  document.getElementById('ns-pays')?.classList.toggle('hidden', isForeman);
  document.getElementById('ns-receipts')?.classList.toggle('hidden', !hasRec);
  ['pays', 'journal', 'receipts'].forEach(x => {
    document.getElementById('s-sec-' + x)?.classList.toggle('hidden', x !== t);
    document.getElementById('ns-' + x)?.classList.toggle('active', x === t);
  });
  const fab = document.getElementById('fab-add-work');
  if (fab) {
    if (t === 'pays') {
      fab.classList.add('hidden');
    } else if (t === 'receipts') {
      fab.classList.remove('hidden');
      fab.setAttribute('onclick', 'openSubmitReceiptModal()');
      fab.title = 'Подать чек';
    } else {
      fab.classList.remove('hidden');
      fab.setAttribute('onclick', user.role === 'worker' ? 'openWorkerWorkModal()' : 'openQuickWorkModal()');
      fab.title = 'Добавить работы или смену';
    }
  }
  if (t === 'receipts' && typeof renderReceiptsTab === 'function') renderReceiptsTab();
  else renderSalaryMod();
}

function renderStaffWorkJournal() {
  updateSjDateLabel();
  const empSel = document.getElementById('sj-filter-emp');
  const objSel = document.getElementById('sj-filter-obj');
  if (!empSel || !objSel) return;

  const isWorker = user.role === 'worker', isStaff = user.role === 'admin' || user.role === 'foreman';
  empSel.classList.toggle('hidden', isWorker);

  const curE = empSel.value || 'all', curO = objSel.value || 'all';
  if (!isWorker) {
    empSel.innerHTML = '<option value="all">Все сотрудники</option>' + emps.filter(e => e.role !== 'office').map(e => `<option value="${e.id}" ${String(e.id) === curE ? 'selected' : ''}>${e.name}</option>`).join('');
  }
  objSel.innerHTML = '<option value="all">Все объекты</option>' + objs.filter(o => o.id !== 1).map(o => `<option value="${o.id}" ${String(o.id) === curO ? 'selected' : ''}>${o.name}</option>`).join('');

  ['all', 'shift', 'piece'].forEach(k => {
    const b = document.getElementById('sj-t-' + k);
    if (b) {
      b.className = 'filter-pill' + (journalTypeFilter === k ? ' active' : '');
      b.style.opacity = '1';
    }
  });

  const fEmp = isWorker ? String(user.id) : (empSel.value || 'all');
  const fObj = objSel.value || 'all';
  const dFrom = sjDateFrom, dTo = sjDateTo || sjDateFrom;
  const inDateRange = d => (!dFrom || d >= dFrom) && (!dTo || d <= dTo);

  const entries = [];
  const pieceGroups = {};

  wLogs.filter(w => w.unit !== 'мес' && (isWorker ? Number(w.employee_id) === Number(user.id) : w.status === 'approved')).forEach(w => {
    if (!isWorker && fEmp !== 'all' && String(w.employee_id) !== fEmp) return;
    if (fObj !== 'all' && String(w.object_id) !== fObj) return;
    const isShift = w.unit === 'смена';
    if (journalTypeFilter === 'shift' && !isShift) return;
    if (journalTypeFilter === 'piece' && isShift) return;

    if (isShift) {
      const matchDates = w.comment ? w.comment.match(/\d{4}-\d{2}-\d{2}/g) : null;
      const datesList = (matchDates && matchDates.length) ? matchDates : [w.created_at ? String(w.created_at).slice(0, 10) : new Date().toISOString().slice(0, 10)];
      const perDayRate = Number(w.rate || 0) || (Number(w.total || 0) / datesList.length);
      datesList.forEach(d => {
        if (inDateRange(d)) entries.push({ date: d, isShift: true, key: 'SINGLE-' + w.id, items: [w], sum: perDayRate, qtyText: '1 смена' });
      });
    } else {
      const d = w.created_at ? String(w.created_at).slice(0, 10) : new Date().toISOString().slice(0, 10);
      if (!inDateRange(d)) return;
      const key = w.batch_id ? w.batch_id : ('SINGLE-' + w.id);
      if (!pieceGroups[key]) {
        pieceGroups[key] = { date: d, isShift: false, key, items: [], sum: 0, qtyText: '' };
        entries.push(pieceGroups[key]);
      }
      pieceGroups[key].items.push(w);
      pieceGroups[key].sum += Number(w.total || 0);
    }
  });

  entries.forEach(en => {
    if (!en.isShift) {
      en.qtyText = en.items.length > 1 ? `Наряд (${en.items.length} поз.)` : `${en.items.at(0).qty} ${en.items.at(0).unit || 'шт'}`;
    }
  });

  entries.sort((a, b) => b.date.localeCompare(a.date) || Number(b.items.at(0).id) - Number(a.items.at(0).id));

  const byDate = {};
  entries.forEach(en => { if (!byDate[en.date]) byDate[en.date] = []; byDate[en.date].push(en); });
  const dates = Object.keys(byDate).sort((a, b) => b.localeCompare(a));

    const monthsGen = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
  const monthsNom = ['Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь', 'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь'];
  const daysWeek = ['воскресенье', 'понедельник', 'вторник', 'среда', 'четверг', 'пятница', 'суббота'];
  const colors = ['#059669', '#2563eb', '#d97706', '#7c3aed', '#e11d48', '#0891b2'];

  if (!window._openJournalMonths) window._openJournalMonths = {};
  const curYm = new Date().toISOString().slice(0, 7);
  if (window._openJournalMonths[curYm] === undefined) window._openJournalMonths[curYm] = true;
  const hasActiveFilter = !!(dFrom || dTo || fObj !== 'all' || (!isWorker && fEmp !== 'all'));

  const byMonth = {};
  dates.forEach(d => {
    const ym = d.slice(0, 7) || '0000-00';
    (byMonth[ym] = byMonth[ym] || []).push(d);
  });

  const renderDayCard = d => {
    const dtObj = new Date(d + 'T12:00:00');
    const title = isNaN(dtObj) ? d : `${dtObj.getDate()} ${monthsGen[dtObj.getMonth()]}, ${daysWeek[dtObj.getDay()]}`;
    const itemsHtml = byDate[d].map(en => {
      const first = en.items.at(0);
      const emp = emps.find(e => Number(e.id) === Number(first.employee_id));
      const ob = objs.find(o => Number(o.id) === Number(first.object_id));
      const st = stages.find(s => Number(s.id) === Number(first.stage_id));
      const eName = emp ? emp.name : 'Сотрудник';
      const ini = getEmpInitials(eName);
      const bg = colors[Number(first.employee_id || 0) % colors.length];

      const isRej = first.status === 'rejected';
      const isPend = first.status === 'pending';
      const stBadge = isPend ? ' <span class="badge wait_pay">На проверке</span>' : isRej ? ' <span class="badge repair">↩️ На исправление</span>' : '';
      const rejReasonHtml = isRej && first.comment ? `<div style="color:#e11d48;font-size:11px;font-weight:bold;margin-top:2px;">Причина: ${first.comment}</div>` : '';

      const canManage = isStaff || (isWorker && (isPend || isRej));
      const editFn = en.isShift ? `editShiftModal(${first.id}, '${d}')` : `editOrderBatchModal('${en.key}', ${isRej})`;
      const delFn = en.isShift ? `delWorkLog(${first.id})` : `delOrderBatch('${en.key}')`;
      const btnsHtml = canManage
        ? `<div class="row" style="gap:4px;"><button onclick="${editFn}" class="btn-sm btn-icon" title="Редактировать">✏️</button><button onclick="${delFn}" class="btn-sm btn-red btn-icon" title="Удалить">${TRASH_SVG}</button></div>`
        : '';

      const innerLines = en.items.map((x, idx) => `<div style="padding:2px 0;">${en.items.length > 1 ? (idx + 1) + '. ' : ''}${x.work_name} — <strong>${x.qty} ${x.unit || 'шт'}</strong> × ${Number(x.rate || 0).toLocaleString('ru-RU')} ₽ = <strong>${Number(x.total || 0).toLocaleString('ru-RU')} ₽</strong></div>`).join('');
      const linesBox = !en.isShift
        ? (en.items.length > 1
          ? `<details style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;padding:5px 8px;margin-top:5px;font-size:12px;color:#334155;"><summary style="cursor:pointer;font-weight:bold;color:#2563eb;">📋 Показать позиции (${en.items.length} шт.)</summary><div style="margin-top:4px;border-top:1px dashed #cbd5e1;padding-top:4px;">${innerLines}</div></details>`
          : `<div style="background:#f8fafc;border-radius:8px;padding:5px 8px;margin-top:5px;font-size:12px;color:#334155;">${innerLines}</div>`)
        : '';

      return `<div class="list-row" style="flex-direction:column;align-items:stretch;gap:4px;"><div class="row" style="gap:8px;"><div style="width:36px;height:36px;border-radius:50%;background:${bg};color:#fff;font-weight:bold;font-size:13px;display:flex;align-items:center;justify-content:center;flex-shrink:0;">${ini}</div><div style="flex:1;min-width:0;"><strong>${eName}</strong>${stBadge}<br><small style="color:#64748b;">${ob ? ob.name : 'Без объекта'}${st ? ' · ' + st.name : ''}</small>${rejReasonHtml}</div><div style="text-align:right;white-space:nowrap;"><strong style="font-size:13px;">${en.qtyText}</strong><br><small style="color:#059669;">${Math.round(en.sum).toLocaleString('ru-RU')} ₽</small></div>${btnsHtml}</div>${linesBox}</div>`;
    }).join('');
    const daySum = byDate[d].reduce((s, x) => s + Math.round(x.sum || 0), 0);
    return `<div class="card"><div class="row" style="justify-content:space-between;margin-bottom:6px;padding-bottom:6px;border-bottom:1px solid #f1f5f9;"><strong>📅 ${title}</strong><strong style="color:#059669;white-space:nowrap;">${daySum.toLocaleString('ru-RU')} ₽</strong></div>${itemsHtml}</div>`;
  };

  document.getElementById('s-journal-list').innerHTML = Object.entries(byMonth).map(([ym, mDates]) => {
    const [y, m] = ym.split('-');
    const mTitle = Number(m) ? `${monthsNom[Number(m) - 1]} ${y}` : 'Без даты';
    const mSum = mDates.reduce((acc, d) => acc + byDate[d].reduce((s, x) => s + Math.round(x.sum || 0), 0), 0);
    const isOpen = !!window._openJournalMonths[ym] || hasActiveFilter;
    const bodyHtml = isOpen ? `<div style="margin-top:8px;">${mDates.map(renderDayCard).join('')}</div>` : '';
    return `<div style="margin-bottom:10px;">
      <div onclick="window._openJournalMonths['${ym}']=!window._openJournalMonths['${ym}'];renderStaffWorkJournal();" style="display:flex;justify-content:space-between;align-items:center;padding:11px 14px;background:#ffffff;border:1px solid #cbd5e1;border-radius:12px;cursor:pointer;box-shadow:0 1px 3px rgba(15,23,42,.04);">
        <strong style="font-size:14px;color:#0f172a;">${isOpen ? '▾' : '▸'} ${mTitle} <span style="color:#64748b;font-weight:normal;font-size:12px;">(${mDates.length} дн.)</span></strong>
        <strong style="font-size:14px;color:#059669;white-space:nowrap;">${mSum.toLocaleString('ru-RU')} ₽</strong>
      </div>
      ${bodyHtml}
    </div>`;
  }).join('') || '<div class="card" style="text-align:center;color:#94a3b8;">Записей в журнале пока нет</div>';
}

async function delWorkLog(id) {
  if (!(await uiConfirm('Удалить запись о смене?'))) return;
  await api('work_logs?id=eq.' + id, 'DELETE');
  await refresh();
}

async function delOrderBatch(key) {
  const items = getBatchLogs(key);
  if (!items.length || !confirm(`Удалить наряд (${items.length} поз.) из журнала и сметы?`)) return;
  for (const w of items) {
    await api('work_logs?id=eq.' + w.id, 'DELETE');
    if (w.stage_id) {
      const stItem = stageItems.find(i => Number(i.stage_id) === Number(w.stage_id) && i.estimate_type === 'fact' && i.item_kind === 'work' && i.name === w.work_name && Number(i.qty) === Number(w.qty));
      if (stItem) await api(`stage_items?id=eq.${stItem.id}`, 'DELETE');
    }
  }
  await refresh();
}
let quickQtyMap = {}, quickCustomItems = [];

function renderQuickSheet() {
  const box = document.getElementById('qw-sheet-list');
  const sumEl = document.getElementById('qw-sheet-summary');
  if (!box) return;

  const q = (document.getElementById('qw-search')?.value || '').trim().toLowerCase();
  const baseList = typeof sortWorkTypes === 'function' ? sortWorkTypes(wTypes) : wTypes;

    const list = baseList.filter(w => !q || (w.name || '').toLowerCase().includes(q));

  const groups = {};
  list.forEach(w => {
    const c = w.category || 'Общие работы';
    if (!groups[c]) groups[c] = [];
    groups[c].push(w);
  });

  box.innerHTML = Object.keys(groups).sort((a, b) => a.localeCompare(b, 'ru')).map(c => {
    const items = groups[c];
    const pickedCnt = items.filter(w => Number(quickQtyMap[w.id] || 0) > 0).length;
    const isOpen = q.length > 0 || openRefCats.has('qw_' + c);
    const safeCat = ('qw_' + c).replace(/'/g, "\\'");
    const rows = isOpen ? items.map(w => {
      const val = quickQtyMap[w.id] || '';
      const activeBg = Number(val) > 0 ? 'background:#f0fdf4;' : '';
      return `<div class="list-row" style="padding:6px 2px;gap:8px;${activeBg}">
        <div style="flex:1;min-width:0;font-size:12px;"><strong>${w.name}</strong> <small style="color:#94a3b8;">(${w.unit || 'шт'})</small></div>
        <div style="text-align:right;line-height:1.2;"><strong style="font-size:13px;color:#0f172a;">${Number(w.client_rate || 0).toLocaleString('ru-RU')} ₽</strong><br><small style="color:#64748b;font-size:10px;">ЗП: ${Number(w.rate || 0).toLocaleString('ru-RU')} ₽</small></div>
        <input type="number" step="any" min="0" value="${val}" placeholder="0" oninput="onQuickSheetQty(${w.id}, this.value)" style="width:66px;margin:0;padding:6px 4px;text-align:center;font-weight:bold;">
      </div>`;
    }).join('') : '';

    return `<div style="margin:4px 0;border:1px solid #e2e8f0;border-radius:8px;overflow:hidden;">
      <div onclick="if(openRefCats.has('${safeCat}'))openRefCats.delete('${safeCat}');else openRefCats.add('${safeCat}');renderQuickSheet();" style="cursor:pointer;background:${pickedCnt ? '#ecfdf5' : '#f8fafc'};padding:7px 8px;display:flex;justify-content:space-between;align-items:center;font-size:12px;font-weight:bold;color:#1e293b;">
        <span style="display:inline-flex;align-items:center;gap:6px;">${typeof svgBox === 'function' ? svgBox(isOpen ? '<path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2v2"/><path d="M2 10h20l-2 9H4z"/>' : '<path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/>', 15) : ''}<span>${c}</span></span>
        <span style="font-size:11px;color:${pickedCnt ? '#059669' : '#64748b'};">${pickedCnt ? `✓ ${pickedCnt} из ` : ''}${items.length} ${isOpen ? '▲' : '▼'}</span>
      </div>
      ${isOpen ? `<div style="padding:2px 6px;">${rows}</div>` : ''}
    </div>`;
  }).join('') || '<div style="font-size:12px;color:#94a3b8;text-align:center;padding:10px;">Позиции не найдены</div>';

  const customBox = document.getElementById('qw-custom-list');
  if (customBox) {
    customBox.innerHTML = quickCustomItems.map((it, idx) => `<div class="list-row" style="padding:5px 0;font-size:12px;">
      <div><strong>✍️ ${it.name}</strong> (${it.qty} ${it.unit} · ЗП ${it.rate} ₽)</div>
      <button type="button" onclick="removeQuickCustom(${idx})" class="btn-sm btn-red" style="padding:2px 7px;">✕</button>
    </div>`).join('');
  }

  let cnt = 0, total = 0;
  Object.entries(quickQtyMap).forEach(([id, qty]) => {
    const n = Number(qty) || 0;
    if (n > 0) {
      const w = wTypes.find(x => Number(x.id) === Number(id));
      if (w) { cnt++; total += n * Number(w.rate || 0); }
    }
  });
  quickCustomItems.forEach(it => { if (it.qty > 0) { cnt++; total += it.qty * it.rate; } });
  if (sumEl) sumEl.innerHTML = `Выбрано позиций: <strong>${cnt}</strong> · Итого ЗП: <strong style="color:#059669;">${total.toLocaleString('ru-RU')} ₽</strong>`;
}

function onQuickSheetQty(id, val) {
  const n = Number(val);
  if (n > 0) quickQtyMap[id] = val; else delete quickQtyMap[id];
  const sumEl = document.getElementById('qw-sheet-summary');
  let cnt = 0, total = 0;
  Object.entries(quickQtyMap).forEach(([wid, q]) => {
    const num = Number(q) || 0;
    if (num > 0) {
      const w = wTypes.find(x => Number(x.id) === Number(wid));
      if (w) { cnt++; total += num * Number(w.rate || 0); }
    }
  });
  quickCustomItems.forEach(it => { if (it.qty > 0) { cnt++; total += it.qty * it.rate; } });
  if (sumEl) sumEl.innerHTML = `Выбрано позиций: <strong>${cnt}</strong> · Итого ЗП: <strong style="color:#059669;">${total.toLocaleString('ru-RU')} ₽</strong>`;
}

function addQuickCustomItem() {
  const name = document.getElementById('qw-cname')?.value.trim();
  const unit = document.getElementById('qw-cunit')?.value || 'шт';
  const qty = Number(document.getElementById('qw-crate-qty')?.value || 0);
  const rate = Number(document.getElementById('qw-crate')?.value || 0);
  const cRate = Number(document.getElementById('qw-ccrate')?.value || 0) || rate;
  if (!name || qty <= 0) return alert('Укажите название работы и количество');
  quickCustomItems.push({ name, unit, qty, rate, cRate });
  document.getElementById('qw-cname').value = '';
  document.getElementById('qw-crate-qty').value = '';
  document.getElementById('qw-crate').value = '';
  document.getElementById('qw-ccrate').value = '';
  renderQuickSheet();
}

function removeQuickCustom(idx) {
  quickCustomItems.splice(idx, 1);
  renderQuickSheet();
}
let qwShiftDates = new Set([new Date().toISOString().slice(0, 10)]), qwCalY = new Date().getFullYear(), qwCalM = new Date().getMonth();
let qwSelEmpIds = new Set(), qwEmpRates = {};

function toggleQwAllEmps(checked) {
  const fieldEmps = emps.filter(e => e.role !== 'office');
  if (checked) {
    fieldEmps.forEach(e => {
      qwSelEmpIds.add(Number(e.id));
      if (qwEmpRates[e.id] === undefined) qwEmpRates[e.id] = e.salary_type === 'day' ? Number(e.base_salary || 0) : 0;
    });
  } else {
    qwSelEmpIds.clear();
  }
  renderQwEmpPickerList();
}

function openQwEmpPickerModal() {
  let ov = document.getElementById('qw-emp-picker-ov');
  if (ov) ov.remove();
  ov = document.createElement('div');
  ov.id = 'qw-emp-picker-ov';
  ov.style.cssText = 'position:fixed;inset:0;background:rgba(15,23,42,.55);z-index:2600;display:flex;align-items:center;justify-content:center;padding:12px;';
  ov.onclick = e => { if (e.target === ov) { ov.remove(); updateQwSummaryBar(); } };
  ov.innerHTML = `<div class="card" style="width:100%;max-width:440px;max-height:82vh;display:flex;flex-direction:column;margin:0;padding:14px;border-radius:18px;">
    <div class="row" style="justify-content:space-between;margin-bottom:8px;">
      <h3 style="margin:0;">👷 Сотрудники и ставка за смену</h3>
      <button type="button" onclick="document.getElementById('qw-emp-picker-ov')?.remove();updateQwSummaryBar();" class="btn-sm btn-icon" style="margin:0;">✕</button>
    </div>
    <div class="row" style="gap:6px;margin-bottom:8px;">
      <button type="button" onclick="toggleQwAllEmps(true)" class="btn-sm" style="flex:1;margin:0;background:#e2e8f0;color:#1e293b;">Выбрать всех</button>
      <button type="button" onclick="toggleQwAllEmps(false)" class="btn-sm" style="flex:1;margin:0;background:#e2e8f0;color:#1e293b;">Снять всех</button>
    </div>
    <div id="qw-emp-picker-list" style="flex:1;overflow-y:auto;border:1px solid #e2e8f0;border-radius:10px;padding:0 8px;margin-bottom:10px;"></div>
    <button type="button" onclick="document.getElementById('qw-emp-picker-ov')?.remove();updateQwSummaryBar();" class="btn-green" style="width:100%;margin:0;">Готово</button>
  </div>`;
  document.body.appendChild(ov);
  renderQwEmpPickerList();
}

function renderQwEmpPickerList() {
  const box = document.getElementById('qw-emp-picker-list');
  if (!box) return;
  const isShift = (document.getElementById('qw-mode')?.value || 'shift') === 'shift';
  const fieldEmps = emps.filter(e => e.role !== 'office');
  box.innerHTML = fieldEmps.map(e => {
    const eid = Number(e.id);
    const chk = qwSelEmpIds.has(eid);
    const rate = qwEmpRates[eid] !== undefined ? qwEmpRates[eid] : (e.salary_type === 'day' ? Number(e.base_salary || 0) : 0);
    const rateInpHtml = isShift
      ? `<div class="row" style="gap:4px;flex-shrink:0;">
          <input type="number" step="any" value="${rate || ''}" placeholder="0" oninput="qwEmpRates[${eid}]=Number(this.value)||0;qwSelEmpIds.add(${eid});" style="width:80px;height:36px;min-height:36px;margin:0;padding:4px 6px;font-size:13px;text-align:right;font-weight:600;">
          <small style="color:#64748b;font-size:11px;">₽</small>
        </div>`
      : '';
    return `<div class="list-row" style="gap:8px;padding:8px 2px;">
      <label style="display:flex;align-items:center;gap:8px;flex:1;min-width:0;cursor:pointer;margin:0;">
        <input type="checkbox" ${chk ? 'checked' : ''} onchange="if(this.checked){qwSelEmpIds.add(${eid});if(qwEmpRates[${eid}]===undefined)qwEmpRates[${eid}]=${rate};}else{qwSelEmpIds.delete(${eid});}" style="width:18px;height:18px;margin:0;accent-color:#059669;flex-shrink:0;">
        <span style="flex:1;min-width:0;font-size:13.5px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${e.name}</span>
      </label>
      ${rateInpHtml}
    </div>`;
  }).join('');
}

function setQwModeTab(m) {
  const inp = document.getElementById('qw-mode');
  if (inp) inp.value = m;
  const isShift = m === 'shift';
  const b1 = document.getElementById('qw-tab-shift');
  const b2 = document.getElementById('qw-tab-piece');
  if (b1) b1.style.cssText = `margin:0;flex:1;padding:9px;border-radius:9px;font-size:13px;font-weight:700;background:${isShift ? '#059669' : 'transparent'};color:${isShift ? '#fff' : '#475569'};`;
  if (b2) b2.style.cssText = `margin:0;flex:1;padding:9px;border-radius:9px;font-size:13px;font-weight:700;background:${!isShift ? '#2563eb' : 'transparent'};color:${!isShift ? '#fff' : '#475569'};`;
  toggleQuickWorkMode();
}

function openQuickWorkModal() {
  if (user.role === 'worker') return openWorkerWorkModal();
  quickQtyMap = {};
  quickCustomItems = [];
  qwSelEmpIds = new Set();
  qwEmpRates = {};
  const now = new Date();
  qwCalY = now.getFullYear();
  qwCalM = now.getMonth();
  qwShiftDates = new Set([now.toISOString().slice(0, 10)]);
  const activeObjs = objs.filter(o => o.id !== 1 && getObjStatus(o.id) !== 'done');
  const fieldEmps = emps.filter(e => e.role !== 'office');

  openModal(`<h3>➕ Записать смены или работы</h3>
    <input type="hidden" id="qw-mode" value="shift">
    <div style="background:#e2e8f0;padding:4px;border-radius:12px;display:flex;gap:4px;margin-bottom:8px;flex-shrink:0;">
      <button type="button" id="qw-tab-shift" onclick="setQwModeTab('shift')" style="margin:0;flex:1;padding:9px;border-radius:9px;font-size:13px;font-weight:700;background:#059669;color:#fff;">📅 Смены</button>
      <button type="button" id="qw-tab-piece" onclick="setQwModeTab('piece')" style="margin:0;flex:1;padding:9px;border-radius:9px;font-size:13px;font-weight:700;background:transparent;color:#475569;">🛠️ Сдельно</button>
    </div>

    <div id="qw-multi-emp-box" style="margin-bottom:8px;flex-shrink:0;">
      <button type="button" onclick="openQwEmpPickerModal()" style="width:100%;height:42px;min-height:42px;margin:0;padding:0 12px;background:#ffffff;border:1px solid #cbd5e1;border-radius:10px;color:#0f172a;font-size:13.5px;font-weight:600;display:flex;justify-content:space-between;align-items:center;">
        <span id="qw-emp-btn-lbl">👷 Выбрать сотрудников и ставки...</span>
        <span style="color:#64748b;">▾</span>
      </button>
    </div>

    <select id="qw-emp" class="hidden" onchange="onQuickWorkEmpChange()">
      <option value="">— Выберите сотрудника —</option>
      ${fieldEmps.map(e => `<option value="${e.id}">${e.name}</option>`).join('')}
    </select>

    <div class="row" style="gap:6px;margin-bottom:2px;flex-shrink:0;">
      <div style="flex:1;min-width:0;"><select id="qw-obj" onchange="onQuickWorkObjChange()"><option value="">— Объект —</option>${activeObjs.map(o => `<option value="${o.id}">${o.name}</option>`).join('')}</select></div>
      <div style="flex:1;min-width:0;"><select id="qw-stage"><option value="">— Этап —</option></select></div>
    </div>

    <div id="qw-shift-box" style="flex-shrink:0;">
      <button type="button" onclick="document.getElementById('qw-cal-wrap').classList.toggle('hidden')" style="width:100%;height:42px;min-height:42px;margin:0 0 8px;padding:0 12px;background:#f8fafc;border:1px solid #cbd5e1;border-radius:10px;color:#0f172a;font-size:13.5px;font-weight:600;display:flex;justify-content:space-between;align-items:center;">
        <span id="qw-dates-btn-lbl">📅 Даты: Сегодня (1 дн.)</span>
        <span style="color:#2563eb;font-size:12px;">Календарь ▾</span>
      </button>
      <div id="qw-cal-wrap" class="hidden" style="border:1px solid #cbd5e1;border-radius:10px;padding:8px;margin-bottom:8px;background:#f8fafc;">
        <div id="qw-cal-box"></div>
      </div>
      <div id="qw-shift-info" style="font-weight:bold;color:#059669;font-size:12.5px;margin-bottom:6px;"></div>
      <input id="qw-note" placeholder="Комментарий (необязательно)">
    </div>

    <div id="qw-piece-box" class="hidden" style="flex:1;min-height:0;display:flex;flex-direction:column;">
      <div style="margin-bottom:6px;flex-shrink:0;">
        <input id="qw-search" placeholder="Поиск по прайсу..." oninput="renderQuickSheet()" style="margin:0;padding:8px;font-size:13px;width:100%;">
      </div>
      <div id="qw-sheet-list" style="border:1px solid #cbd5e1;border-radius:10px;padding:4px 8px;flex:1;min-height:180px;overflow-y:auto;background:#fff;"></div>
      <details style="margin-top:8px;border:1px dashed #93c5fd;border-radius:10px;background:#eff6ff;flex-shrink:0;">
        <summary style="list-style:none;font-size:13px;font-weight:bold;color:#2563eb;cursor:pointer;display:flex;align-items:center;justify-content:center;gap:6px;padding:9px;width:100%;box-sizing:border-box;"><span>+ Своя работа (не из прайса)</span></summary>
        <div style="padding:0 10px 10px;">
          <input id="qw-cname" placeholder="Наименование работы">
          <div class="row">
            <select id="qw-cunit"><option value="шт">шт</option><option value="м">м</option><option value="кв.м">кв.м</option><option value="выезд">выезд</option><option value="час">час</option><option value="услуга">услуга</option><option value="комплекс">комплекс</option></select>
            <input id="qw-crate-qty" type="number" step="any" placeholder="Кол-во">
          </div>
          <div class="row">
            <input id="qw-crate" type="number" step="any" placeholder="ЗП работнику, ₽">
            <input id="qw-ccrate" type="number" step="any" placeholder="Цена клиенту, ₽">
          </div>
          <button type="button" onclick="addQuickCustomItem()" class="btn-sm btn-amber" style="width:100%;">Добавить в наряд</button>
        </div>
      </details>
      <div id="qw-custom-list" style="margin-top:4px;flex-shrink:0;"></div>
    </div>

    <div style="background:#ffffff;padding:8px 0 4px;margin-top:auto;border-top:1px solid #e2e8f0;flex-shrink:0;">
      <div id="qw-sheet-summary" class="hidden" style="font-size:13px;margin-bottom:6px;text-align:right;"></div>
      <div class="row" style="margin:0;"><button type="button" id="btn-qw-save" onclick="saveQuickWork()" class="btn-green">Сохранить</button><button type="button" onclick="closeModal()" class="btn-red">Отмена</button></div>
    </div>`);
onQuickWorkObjChange();
renderQuickSheet();
renderQwShiftCal();
}
function onQuickWorkEmpChange() {}

function onQuickWorkObjChange() {
  const oid = Number(document.getElementById('qw-obj')?.value || 0);
  const stSel = document.getElementById('qw-stage');
  if (!stSel) return;
  if (!oid) {
    stSel.innerHTML = '<option value="">— Выберите этап —</option>';
    return;
  }
  const list = stages.filter(s => Number(s.object_id) === oid && s.status !== 'done');
  if (!list.length) {
    stSel.innerHTML = '<option value="">Нет активных этапов</option>';
    return;
  }
  const lastId = list[list.length - 1].id;
  stSel.innerHTML = list.map(s => `<option value="${s.id}" ${Number(s.id) === Number(lastId) ? 'selected' : ''}>${s.name}</option>`).join('');
}

function toggleQuickWorkMode() {
  const m = document.getElementById('qw-mode')?.value || 'shift';
  const isShift = m === 'shift';
  document.getElementById('qw-shift-box')?.classList.toggle('hidden', !isShift);
  document.getElementById('qw-piece-box')?.classList.toggle('hidden', isShift);
  document.getElementById('qw-sheet-summary')?.classList.toggle('hidden', isShift);
  updateQwSummaryBar();
}

function updateQwSummaryBar() {
  const empBtnLbl = document.getElementById('qw-emp-btn-lbl');
  const datesBtnLbl = document.getElementById('qw-dates-btn-lbl');
  const info = document.getElementById('qw-shift-info');
  const isShift = (document.getElementById('qw-mode')?.value || 'shift') === 'shift';

  const cntEmps = qwSelEmpIds.size;
  const perDayTotal = Array.from(qwSelEmpIds).reduce((s, eid) => s + (Number(qwEmpRates[eid]) || 0), 0);
  if (empBtnLbl) {
    if (!cntEmps) {
      empBtnLbl.textContent = isShift ? '👷 Выбрать сотрудников и ставки...' : '👷 Выбрать сотрудников...';
    } else if (isShift) {
      empBtnLbl.textContent = `👷 Выбрано: ${cntEmps} чел. (${perDayTotal.toLocaleString('ru-RU')} ₽/день)`;
    } else {
      empBtnLbl.textContent = cntEmps > 1 ? `👷 Бригада: ${cntEmps} чел. (делим поровну)` : `👷 Выбран: 1 сотрудник`;
    }
  }

  const daysList = Array.from(qwShiftDates).sort();
  const todayIso = new Date().toISOString().slice(0, 10);
  if (datesBtnLbl) {
    if (!daysList.length) datesBtnLbl.textContent = '📅 Даты не выбраны';
    else if (daysList.length === 1 && daysList[0] === todayIso) datesBtnLbl.textContent = '📅 Даты: Сегодня (1 дн.)';
    else if (daysList.length === 1) datesBtnLbl.textContent = `📅 Дата: ${fmtDate(daysList[0])} (1 дн.)`;
    else datesBtnLbl.textContent = `📅 Выбрано дней: ${daysList.length} шт.`;
  }

  if (info) {
    info.textContent = cntEmps
      ? `Сотрудников: ${cntEmps} · Дней: ${daysList.length} · Итого: ${(perDayTotal * daysList.length).toLocaleString('ru-RU')} ₽`
      : 'Нажмите «Выбрать сотрудников» сверху';
  }
}

function renderQwShiftCal() {
  const box = document.getElementById('qw-cal-box');
  if (!box) return;
  const months = ['Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь', 'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь'];
  const firstDay = (new Date(qwCalY, qwCalM, 1).getDay() + 6) % 7;
  const daysInMonth = new Date(qwCalY, qwCalM + 1, 0).getDate();
  let grid = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'].map(d => `<div style="text-align:center;font-size:11px;color:#64748b;font-weight:bold;">${d}</div>`).join('');
  for (let i = 0; i < firstDay; i++) grid += '<div></div>';
  for (let d = 1; d <= daysInMonth; d++) {
    const iso = `${qwCalY}-${String(qwCalM + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    const sel = qwShiftDates.has(iso);
    grid += `<button type="button" onclick="toggleQwShiftDate('${iso}')" style="margin:0;padding:6px 0;font-size:12px;border-radius:8px;background:${sel ? '#059669' : '#fff'};color:${sel ? '#fff' : '#1e293b'};border:1px solid ${sel ? '#059669' : '#cbd5e1'};">${d}</button>`;
  }
  box.innerHTML = `<div class="row" style="justify-content:space-between;margin-bottom:6px;"><button type="button" onclick="shiftQwCalMonth(-1)" class="btn-sm btn-dark" style="padding:4px 10px;">◀</button><strong style="font-size:13px;">${months[qwCalM]} ${qwCalY}</strong><button type="button" onclick="shiftQwCalMonth(1)" class="btn-sm btn-dark" style="padding:4px 10px;">▶</button></div><div style="display:grid;grid-template-columns:repeat(7,1fr);gap:4px;">${grid}</div>`;
  updateQwSummaryBar();
}

function shiftQwCalMonth(d) {
  qwCalM += d;
  if (qwCalM < 0) { qwCalM = 11; qwCalY--; }
  if (qwCalM > 11) { qwCalM = 0; qwCalY++; }
  renderQwShiftCal();
}

function toggleQwShiftDate(iso) {
  if (qwShiftDates.has(iso)) qwShiftDates.delete(iso); else qwShiftDates.add(iso);
  renderQwShiftCal();
}

async function saveQuickWork() {
  const oid = Number(document.getElementById('qw-obj')?.value || 0);
  const sid = Number(document.getElementById('qw-stage')?.value || 0);
  const m = document.getElementById('qw-mode')?.value || 'shift';

  if (m === 'shift') {
    const empIds = Array.from(qwSelEmpIds);
    if (!empIds.length) return alert('Выберите хотя бы одного сотрудника');
    if (!oid || !sid) return alert('Выберите объект и этап');
    const daysList = Array.from(qwShiftDates).sort();
    if (!daysList.length) return alert('Выберите хотя бы одну дату в календаре');

    const note = document.getElementById('qw-note')?.value.trim() || '';
    const btn = document.getElementById('btn-qw-save');
    if (btn) { btn.disabled = true; btn.textContent = 'Сохранение...'; }

    for (const eid of empIds) {
      const rate = Number(qwEmpRates[eid]) || 0;
      const batchId = 'SHF-' + Date.now() + '-' + eid;
      for (const dIso of daysList) {
        const comment = ['Даты: ' + dIso, note].filter(Boolean).join(' · ');
        await api('work_logs', 'POST', {
          employee_id: eid, object_id: oid, stage_id: sid,
          work_name: 'Смена (оклад за день)', unit: 'смена',
          qty: 1, rate, total: rate, comment,
          status: 'approved', batch_id: batchId,
          created_at: dIso + 'T12:00:00'
        });
      }
    }
    } else {
    const empIds = Array.from(qwSelEmpIds);
    if (!empIds.length) return alert('Выберите хотя бы одного сотрудника');
    if (!oid || !sid) return alert('Выберите объект и этап');
    const items = [];
    Object.entries(quickQtyMap).forEach(([id, q]) => {
      const qty = Number(q) || 0;
      if (qty > 0) {
        const w = wTypes.find(x => Number(x.id) === Number(id));
        if (w) items.push({ name: w.name, unit: w.unit || 'шт', qty, rate: Number(w.rate || 0), cRate: Number(w.client_rate || 0) });
      }
    });
    quickCustomItems.forEach(it => { if (it.qty > 0) items.push(it); });
    if (!items.length) return alert('Проставьте количество хотя бы в одной позиции');

    const btn = document.getElementById('btn-qw-save');
    if (btn) { btn.disabled = true; btn.textContent = 'Сохранение...'; }
    const shareCnt = empIds.length;
    const shareNote = shareCnt > 1 ? `Бригадный наряд (1/${shareCnt})` : '';

    for (const eid of empIds) {
      const batchId = 'ORD-' + Date.now() + '-' + eid;
      for (const it of items) {
        const empTotal = Math.round(((it.qty * it.rate) / shareCnt) * 100) / 100;
        const empRate = shareCnt === 1 ? it.rate : Math.round((it.rate / shareCnt) * 100) / 100;
        await api('work_logs', 'POST', { employee_id: eid, object_id: oid, stage_id: sid, work_name: it.name, unit: it.unit, qty: it.qty, rate: empRate, total: empTotal, comment: shareNote, status: 'approved', batch_id: batchId });
      }
    }
    for (const it of items) {
      await api('stage_items', 'POST', { stage_id: sid, estimate_type: 'fact', item_kind: 'work', name: it.name, unit: it.unit, qty: it.qty, cost_price: it.rate, client_price: it.cRate });
    }
  }

  quickQtyMap = {};
  quickCustomItems = [];
  closeModal();
  await refresh();
}

let officeAutoChecked = false;
async function processAutoOfficeSalaries() { return; }
 function renderSalaryMod() {
  processAutoOfficeSalaries();
  const isWorker = user.role === 'worker', isForeman = user.role === 'foreman', isAdmin = user.role === 'admin';
  document.getElementById('s-worker-form')?.classList.add('hidden');
  document.getElementById('s-worker-summary')?.classList.toggle('hidden', !isWorker || curSalTab !== 'pays');
  document.getElementById('s-worker-logs')?.classList.add('hidden');
  const canApprove = typeof getEmpPerms === 'function' ? !!getEmpPerms(user).approve : (isAdmin || isForeman);
  document.getElementById('s-approve-box').classList.toggle('hidden', !canApprove);
  document.getElementById('s-debt-box').classList.toggle('hidden', !isAdmin);
  document.getElementById('s-history-box').classList.remove('hidden');

  const fabWork = document.getElementById('fab-add-work');
  if (fabWork && curSalTab === 'journal') {
    fabWork.setAttribute('onclick', isWorker ? 'openWorkerWorkModal()' : 'openQuickWorkModal()');
  }

  if (isWorker) {
    const myLogs = wLogs.filter(w => Number(w.employee_id) === Number(user.id));
    const earned = myLogs.filter(w => w.status === 'approved').reduce((s, w) => s + Number(w.total || 0), 0);
    const pendingSum = myLogs.filter(w => w.status === 'pending').reduce((s, w) => s + Number(w.total || 0), 0);
    const paid = salPays.filter(p => Number(p.employee_id) === Number(user.id)).reduce((s, p) => s + Number(p.amount || 0), 0);
    const debt = earned - paid;
    const rejCount = myLogs.filter(w => w.status === 'rejected').length;
    const rejAlert = rejCount > 0 ? `<div onclick="showSalTab('journal')" style="background:#fef2f2;border:1px solid #fecaca;color:#b91c1c;padding:8px 10px;border-radius:10px;margin-bottom:8px;font-size:12px;font-weight:bold;cursor:pointer;">⚠️ Есть позиции на исправлении (${rejCount} шт.) — нажмите, чтобы открыть журнал и исправить ➔</div>` : '';
    document.getElementById('s-worker-summary').innerHTML = `<h3>💰 Мой баланс по ЗП</h3>${rejAlert}<div class="list-row"><span>Подтверждено (начислено):</span><strong>${earned.toLocaleString('ru-RU')} ₽</strong></div><div class="list-row"><span>На проверке у прораба:</span><strong style="color:#d97706;">${pendingSum.toLocaleString('ru-RU')} ₽</strong></div><div class="list-row"><span>Выплачено:</span><strong style="color:#059669;">${paid.toLocaleString('ru-RU')} ₽</strong></div><div class="list-row"><strong>Остаток к выплате:</strong><strong style="color:${debt > 0 ? '#e11d48' : '#059669'};font-size:15px;">${debt.toLocaleString('ru-RU')} ₽</strong></div>`;
  }

    if (isAdmin || isForeman) {
    const pend = wLogs.filter(w => w.status === 'pending');
    const groups = [], byBatch = {};
    pend.forEach(w => {
      const key = w.batch_id ? w.batch_id : ('SINGLE-' + w.id);
      if (!byBatch[key]) { byBatch[key] = { key, items: [] }; groups.push(byBatch[key]); }
      byBatch[key].items.push(w);
    });
    const appBox = document.getElementById('s-approve-box');
    if (appBox) appBox.classList.toggle('hidden', !canApprove || groups.length === 0);
    document.getElementById('s-pending-list').innerHTML = groups.map(g => {
      const first = g.items.at(0), emp = emps.find(e => Number(e.id) === Number(first.employee_id));
      const st = stages.find(s => Number(s.id) === Number(first.stage_id)), ob = objs.find(o => Number(o.id) === Number(first.object_id));
      const totalSum = g.items.reduce((s, x) => s + Number(x.total || 0), 0);
      const linesHtml = g.items.map((x, idx) => `<div style="font-size:12px;color:#334155;padding:2px 0;">${g.items.length > 1 ? (idx + 1) + '. ' : ''}${x.work_name} — <strong>${x.qty} ${x.unit || 'шт'}</strong> × ${Number(x.rate || 0).toLocaleString('ru-RU')} ₽ = <strong>${Number(x.total || 0).toLocaleString('ru-RU')} ₽</strong>${x.comment ? ' <small style="color:#64748b;">(' + x.comment + ')</small>' : ''}</div>`).join('');
      return `<div class="list-row" style="flex-direction:column;align-items:stretch;gap:6px;"><div class="row" style="justify-content:space-between;"><div><strong>${emp ? emp.name : 'Сотрудник'}</strong> · <strong style="color:#059669;">${totalSum.toLocaleString('ru-RU')} ₽</strong><br><small style="color:#64748b;">${ob ? ob.name : ''}${st ? ' · ' + st.name : ''}${g.items.length > 1 ? ' · Позиций: ' + g.items.length : ''}</small></div><div class="row" style="gap:4px;"><button onclick="editOrderBatchModal('${g.key}')" class="btn-sm btn-icon" title="Изменить">✏️</button><button onclick="approveOrderBatch('${g.key}')" class="btn-sm btn-green btn-icon" title="Утвердить">✓</button><button onclick="rejectOrderBatchModal('${g.key}')" class="btn-sm btn-red btn-icon" title="Вернуть на исправление">↩️</button></div></div><div style="background:#f8fafc;border-radius:8px;padding:6px 8px;">${linesHtml}</div></div>`;
    }).join('');
  }

        if (isAdmin) {
    let totalDebt = 0;
    document.getElementById('s-debt-list').innerHTML = emps.map(e => {
      const advBal = getEmpAdvanceBalance(e.id);
      const recDebt = getEmpUnpaidReceiptsSum(e.id);
      const subParts = [];

      if (isFixedSalEmpGlobal(e)) {
        const baseSal = Number(e.base_salary || 0);
        const payDay = getEmpPayDay(e);
        const salDebt = calcFixedEmpDebt(e);
        const debt = salDebt + recDebt;
        if (debt > 0) totalDebt += debt;
        subParts.push(`Оклад: ${baseSal.toLocaleString('ru-RU')} ₽/мес · ${payDay}-е число`);
        if (recDebt > 0) subParts.push(`🧾 Чеки: +${recDebt.toLocaleString('ru-RU')} ₽`);
        if (advBal > 0) subParts.push(`💵 В подотчёте: ${advBal.toLocaleString('ru-RU')} ₽`);
        return `<div class="list-row" style="gap:8px;padding:10px 0;">
          <div onclick="openPayModal(${e.id})" style="flex:1;min-width:0;cursor:pointer;">
            <strong style="font-size:14px;color:#0f172a;">${e.name}</strong>
            <br><small style="color:#64748b;">${subParts.join(' · ')}</small>
          </div>
          <div class="row" style="gap:8px;flex-shrink:0;">
            <strong onclick="openPayModal(${e.id})" style="cursor:pointer;white-space:nowrap;font-size:14px;color:${debt > 0 ? '#e11d48' : '#059669'};">${debt.toLocaleString('ru-RU')} ₽</strong>
            <button type="button" onclick="openEmpStatementModal(${e.id})" class="btn-sm btn-dark btn-icon" title="Выписка движений за период">📄</button>
          </div>
        </div>`;
      }

      const earned = wLogs.filter(w => Number(w.employee_id) === Number(e.id) && w.status === 'approved').reduce((s, w) => s + Number(w.total || 0), 0);
      const paid = salPays.filter(p => Number(p.employee_id) === Number(e.id)).reduce((s, p) => s + Number(p.amount || 0), 0);
      const salDebt = Math.max(0, earned - paid);
      const debt = salDebt + recDebt;
      if (debt > 0) totalDebt += debt;
      if (recDebt > 0) subParts.push(`ЗП: ${salDebt.toLocaleString('ru-RU')} ₽ · 🧾 Чеки: +${recDebt.toLocaleString('ru-RU')} ₽`);
      if (advBal > 0) subParts.push(`💵 В подотчёте: ${advBal.toLocaleString('ru-RU')} ₽`);
      const subLine = subParts.length ? `<br><small style="color:#64748b;">${subParts.join(' · ')}</small>` : '';
      return `<div class="list-row" style="gap:8px;padding:10px 0;">
        <div onclick="openPayModal(${e.id})" style="flex:1;min-width:0;cursor:pointer;">
          <strong style="font-size:14px;color:#0f172a;">${e.name}</strong>${subLine}
        </div>
        <div class="row" style="gap:8px;flex-shrink:0;">
          <strong onclick="openPayModal(${e.id})" style="cursor:pointer;white-space:nowrap;font-size:14px;color:${debt > 0 ? '#e11d48' : '#059669'};">${debt.toLocaleString('ru-RU')} ₽</strong>
          <button type="button" onclick="openEmpStatementModal(${e.id})" class="btn-sm btn-dark btn-icon" title="Выписка движений за период">📄</button>
        </div>
      </div>`;
    }).join('');
    document.getElementById('s-total-debt').textContent = `${totalDebt.toLocaleString('ru-RU')} ₽`;
  }

  const filterSel = document.getElementById('sp-filter-emp');
  document.getElementById('s-hist-title').textContent = isWorker ? '📜 Мои выплаты' : '📜 Журнал выплат';
  filterSel.classList.toggle('hidden', isWorker);
  if (!isWorker) {
    const curF = filterSel.value || 'all';
    filterSel.innerHTML = '<option value="all">Все сотрудники</option>' + emps.map(e => `<option value="${e.id}" ${String(e.id) === curF ? 'selected' : ''}>${e.name}</option>`).join('');
  }
  const fEmp = isWorker ? String(user.id) : (filterSel.value || 'all');
  const filteredPays = salPays.filter(p => fEmp === 'all' || Number(p.employee_id) === Number(fEmp));
  const monthsNom = ['Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь', 'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь'];
  const groupsMap = new Map();
  filteredPays.forEach(p => {
    const ym = String(p.pay_date || p.created_at || '').slice(0, 7) || '0000-00';
    if (!groupsMap.has(ym)) groupsMap.set(ym, []);
    groupsMap.get(ym).push(p);
  });

  let idxM = 0;
  const groupedHtml = Array.from(groupsMap.entries()).map(([ym, list]) => {
    const [y, m] = ym.split('-');
    const title = Number(m) ? `${monthsNom[Number(m) - 1]} ${y}` : 'Без даты';
    const mSum = list.reduce((s, x) => s + Number(x.amount || 0), 0);
    const isOpen = idxM++ === 0 ? 'open' : '';
    const rowsHtml = list.map(p => {
      const e = emps.find(x => Number(x.id) === Number(p.employee_id));
      return `<div class="list-row" style="padding:7px 2px;"><div><strong>${isWorker ? '' : (e ? e.name + ' · ' : '')}${Number(p.amount || 0).toLocaleString('ru-RU')} ₽</strong><br><small style="color:#64748b;">${fmtDate(p.pay_date || p.created_at)}${p.comment ? ' · ' + p.comment : ''}</small></div>${isAdmin ? `<div class="row" style="gap:4px;"><button onclick="editPayModal(${p.id})" class="btn-sm btn-icon" title="Редактировать">✏️</button><button onclick="delPay(${p.id})" class="btn-sm btn-red btn-icon" title="Удалить">${TRASH_SVG}</button></div>` : ''}</div>`;
    }).join('');
    return `<details ${isOpen} style="border:1px solid #e2e8f0;border-radius:10px;padding:6px 10px;margin-bottom:6px;background:#f8fafc;"><summary style="cursor:pointer;font-size:13px;font-weight:bold;display:flex;justify-content:space-between;align-items:center;"><span>📅 ${title} (${list.length})</span><span style="color:#059669;white-space:nowrap;">${mSum.toLocaleString('ru-RU')} ₽</span></summary><div style="margin-top:6px;background:#fff;border-radius:8px;padding:2px 6px;">${rowsHtml}</div></details>`;
  }).join('');

  document.getElementById('s-pay-history').innerHTML = groupedHtml || '<div style="font-size:12px;color:#94a3b8;">Выплат пока нет</div>';
  document.getElementById('sp-more-btn')?.classList.add('hidden');
  renderStaffWorkJournal();
}

function isFixedSalEmpGlobal(e) {
  if (!e) return false;
  if (e.role === 'office') return true;
  if (e.role === 'foreman') {
    const p = typeof getEmpPerms === 'function' ? getEmpPerms(e) : {};
    return p.pay_type !== 'shift' && Number(e.base_salary || 0) > 0;
  }
  return false;
}

function getEmpPayDay(e) {
  const raw = String(e?.pin || '').replace('AUTO-', '');
  const d = Number(raw);
  return (d >= 1 && d <= 31) ? d : 1;
}

function getFixedEmpMonthPaidMap(emp) {
  const map = {};
  const baseSal = Number(emp?.base_salary || 0);
  const myPays = salPays
    .filter(p => Number(p.employee_id) === Number(emp.id))
    .slice()
    .sort((a, b) => String(a.pay_date || a.created_at || '').localeCompare(String(b.pay_date || b.created_at || '')));

  for (const p of myPays) {
    let rem = Number(p.amount || 0);
    if (rem <= 0) continue;
    const mTag = String(p.comment || '').match(/\[МЕС:\s*([^\]]+)\]/);
    let targetMonths = [];
    if (mTag) {
      targetMonths = mTag[1].split(',').map(s => s.trim()).filter(Boolean);
    } else {
      const dtYm = String(p.pay_date || p.created_at || '').slice(0, 7);
      if (dtYm) targetMonths = [dtYm];
    }

    if (targetMonths.length === 1) {
      const ym = targetMonths[0];
      if (baseSal > 0 && rem > baseSal && !mTag) {
        let [y, m] = ym.split('-').map(Number);
        while (rem > 0 && y >= 2020) {
          const curKey = `${y}-${String(m).padStart(2, '0')}`;
          const add = Math.min(baseSal - (map[curKey] || 0), rem);
          if (add > 0) { map[curKey] = (map[curKey] || 0) + add; rem -= add; }
          m--; if (m < 1) { m = 12; y--; }
        }
      } else {
        map[ym] = (map[ym] || 0) + rem;
      }
    } else if (targetMonths.length > 1) {
      const perM = Math.round((rem / targetMonths.length) * 100) / 100;
      targetMonths.forEach(ym => { map[ym] = (map[ym] || 0) + perM; });
    }
  }
  return map;
}

function calcFixedEmpDebt(emp) {
  const baseSal = Number(emp?.base_salary || 0);
  if (baseSal <= 0) return 0;
  const now = new Date();
  const curYm = now.toISOString().slice(0, 7);
  const payDay = getEmpPayDay(emp);
  if (now.getDate() < payDay) return 0;
  const paidMap = getFixedEmpMonthPaidMap(emp);
  return Math.max(0, Math.round(baseSal - (paidMap[curYm] || 0)));
}

let paySelMonths = new Set(), payCalYear = new Date().getFullYear(), payCurEmpId = null;

function onPayTypeChange() {
  const isAdv = document.getElementById('pm-type')?.value === 'Подотчёт';
  document.getElementById('pm-months-box')?.classList.toggle('hidden', isAdv);
  const amtInp = document.getElementById('pm-amt');
  if (amtInp && isAdv && amtInp.dataset.autoDebt) amtInp.value = '';
}

function openPayModal(empId) {
  const e = emps.find(x => Number(x.id) === Number(empId));
  if (!e) return;
  const isFixed = isFixedSalEmpGlobal(e);
  const advBal = typeof getEmpAdvanceBalance === 'function' ? getEmpAdvanceBalance(e.id) : 0;
  const advBadge = advBal > 0 ? `<div style="font-size:12px;color:#b45309;margin-bottom:6px;">💵 Сейчас в подотчёте на руках: <strong>${advBal.toLocaleString('ru-RU')} ₽</strong></div>` : '';

  if (!isFixed) {
    const earned = wLogs.filter(w => Number(w.employee_id) === Number(e.id) && w.status === 'approved').reduce((s, w) => s + Number(w.total || 0), 0);
    const paid = salPays.filter(p => Number(p.employee_id) === Number(e.id)).reduce((s, p) => s + Number(p.amount || 0), 0);
    const recDebt = typeof getEmpUnpaidReceiptsSum === 'function' ? getEmpUnpaidReceiptsSum(e.id) : 0;
    const debt = Math.max(0, earned - paid + recDebt);
    openModal(`<h3>Выплата: ${e.name}</h3>
      <p style="font-size:13px;color:#64748b;margin-bottom:4px;">К выплате (ЗП + чеки): <strong style="color:#e11d48;">${debt.toLocaleString('ru-RU')} ₽</strong></p>
      ${advBadge}
      <select id="pm-type" onchange="onPayTypeChange()"><option value="ЗП">ЗП</option><option value="Аванс">Аванс</option><option value="Премия">Премия</option><option value="Подотчёт">💵 Подотчёт (на закупки)</option></select>
      <input id="pm-amt" type="number" step="any" data-auto-debt="1" value="${debt || ''}" placeholder="Сумма, ₽">
      <input id="pm-date" type="date" value="${new Date().toISOString().slice(0, 10)}">
      <input id="pm-note" placeholder="Комментарий">
      <div class="row"><button type="button" onclick="savePay(${e.id})" class="btn-green">Провести</button><button type="button" onclick="closeModal()" class="btn-red">Отмена</button></div>`);
    return;
  }

  payCurEmpId = e.id;
  payCalYear = new Date().getFullYear();
  paySelMonths = new Set();
  const baseSal = Number(e.base_salary || 0);
  const payDay = getEmpPayDay(e);
  const curYm = new Date().toISOString().slice(0, 7);
  const paidMap = getFixedEmpMonthPaidMap(e);
  if ((paidMap[curYm] || 0) < baseSal) paySelMonths.add(curYm);

  openModal(`<h3>Выплата: ${e.name}</h3>
    <p style="font-size:12px;color:#64748b;margin-bottom:4px;">Оклад: <strong>${baseSal.toLocaleString('ru-RU')} ₽/мес</strong> · День выплаты: <strong>${payDay}-е число</strong></p>
    ${advBadge}
    <select id="pm-type" onchange="onPayTypeChange()"><option value="ЗП">ЗП</option><option value="Аванс">Аванс</option><option value="Премия">Премия</option><option value="Подотчёт">💵 Подотчёт (на закупки)</option></select>
    <div id="pm-months-box" style="border:1px solid #cbd5e1;border-radius:10px;padding:8px;margin-bottom:8px;background:#f8fafc;"></div>
    <input id="pm-amt" type="number" step="any" placeholder="Сумма, ₽">
    <input id="pm-date" type="date" value="${new Date().toISOString().slice(0, 10)}">
    <input id="pm-note" placeholder="Комментарий">
    <div class="row"><button type="button" onclick="savePay(${e.id})" class="btn-green">Провести</button><button type="button" onclick="closeModal()" class="btn-red">Отмена</button></div>`);
  renderPayMonthsGrid();
}

function shareEmpStatementMessenger(empId) {
  const emp = emps.find(e => Number(e.id) === Number(empId));
  if (!emp) return;
  const dFrom = document.getElementById('stmt-from')?.value || '';
  const dTo = document.getElementById('stmt-to')?.value || '';
  const rows = typeof getEmpStatementRows === 'function' ? getEmpStatementRows(empId) : [];
  const sumPlus = rows.reduce((s, r) => s + r.plus, 0);
  const sumMinus = rows.reduce((s, r) => s + r.minus, 0);
  const diff = sumPlus - sumMinus;

  const lines = rows.slice(-15).map(r => `${r.date.slice(5)}: ${r.title} (${r.plus ? '+' + r.plus.toLocaleString('ru-RU') : '−' + r.minus.toLocaleString('ru-RU')} ₽)`).join('\n');
  const text = `📋 Расчётный листок: ${emp.name}\nПериод: ${dFrom} — ${dTo}\n\n${lines ? lines + '\n\n' : ''}✅ Начислено: ${sumPlus.toLocaleString('ru-RU')} ₽\n💸 Выплачено: ${sumMinus.toLocaleString('ru-RU')} ₽\n💰 Остаток к выплате: ${diff.toLocaleString('ru-RU')} ₽`;

  if (navigator.share) {
    navigator.share({ title: `Табель ЗП — ${emp.name}`, text }).catch(() => {});
  } else {
    openModal(`<h3>📲 Отправить расчётный листок</h3>
      <pre style="font-size:12px;background:#f8fafc;padding:10px;border-radius:10px;white-space:pre-wrap;border:1px solid #e2e8f0;margin-bottom:8px;">${text}</pre>
      <div class="row" style="margin-bottom:6px;">
        <a href="${'https://wa.me' + '?text=' + encodeURIComponent(text)}" target="_blank" rel="noopener" class="btn-green" style="flex:1;text-align:center;text-decoration:none;padding:10px;border-radius:10px;font-weight:bold;">WhatsApp</a>
        <a href="${'https://t.me' + 'share/url?url=' + encodeURIComponent(' ') + '&text=' + encodeURIComponent(text)}" target="_blank" rel="noopener" class="btn-purple" style="flex:1;text-align:center;text-decoration:none;padding:10px;border-radius:10px;font-weight:bold;">Telegram</a>
      </div>
      <div class="row">
        <button type="button" onclick="navigator.clipboard?.writeText(\`${text.replace(/`/g, '')}\`);alert('Скопировано!')" class="btn-dark">📋 Скопировать</button>
        <button type="button" onclick="closeModal()" class="btn-red">Закрыть</button>
      </div>`);
  }
}

function openEmpStatementModal(empId) {
  const emp = emps.find(e => Number(e.id) === Number(empId));
  if (!emp) return;
  const yearStart = new Date().getFullYear() + '-01-01';
  const todayIso = new Date().toISOString().slice(0, 10);
  openModal(`<h3>📄 Выписка: ${emp.name}</h3>
    <div class="row" style="margin-bottom:8px;">
      <div style="flex:1;"><small style="color:#64748b;font-size:11px;">С даты:</small><input id="stmt-from" type="date" value="${yearStart}" onchange="renderEmpStatement(${empId})" style="margin:2px 0 0;"></div>
      <div style="flex:1;"><small style="color:#64748b;font-size:11px;">По дату:</small><input id="stmt-to" type="date" value="${todayIso}" onchange="renderEmpStatement(${empId})" style="margin:2px 0 0;"></div>
    </div>
    <div id="stmt-summary" style="background:#f8fafc;padding:8px;border-radius:10px;font-size:12px;margin-bottom:8px;"></div>
    <div id="stmt-list" style="max-height:46vh;overflow-y:auto;border:1px solid #e2e8f0;border-radius:10px;padding:6px;"></div>
    <div class="row" style="margin-top:8px;">
      <button type="button" onclick="exportEmpStatementExcel(${empId})" class="btn-green">📊 В Excel</button>
      <button type="button" onclick="closeModal()" class="btn-dark">Закрыть</button>
      <button type="button" onclick="shareEmpStatementMessenger(${empId})" class="btn-sm btn-green">📲 В мессенджер</button>
    </div>`);
  renderEmpStatement(empId);
}

function getEmpStatementRows(empId) {
  const dFrom = document.getElementById('stmt-from')?.value || '2000-01-01';
  const dTo = document.getElementById('stmt-to')?.value || '2099-12-31';
  const rows = [];
  wLogs.filter(w => Number(w.employee_id) === Number(empId) && w.status === 'approved').forEach(w => {
    const dt = String(w.created_at || '').slice(0, 10);
    if (dt < dFrom || dt > dTo) return;
    const ob = objs.find(o => Number(o.id) === Number(w.object_id));
    const st = stages.find(s => Number(s.id) === Number(w.stage_id));
    const objFull = [ob && ob.id !== 1 ? ob.name : '', st ? st.name : ''].filter(Boolean).join(' / ');
    const opType = w.unit === 'смена' ? 'Смена (оклад)' : 'Сдельная работа';
    rows.push({
      date: dt, opType, objFull: objFull || '—',
      title: `${w.work_name} (${w.qty} ${w.unit || 'шт'})`,
      workName: w.work_name, qty: Number(w.qty || 0), unit: w.unit || 'шт', rate: Number(w.rate || 0),
      sub: [objFull, w.comment].filter(Boolean).join(' · '), comment: w.comment || '',
      plus: Number(w.total || 0), minus: 0
    });
  });
  salPays.filter(p => Number(p.employee_id) === Number(empId)).forEach(p => {
    const dt = String(p.pay_date || p.created_at || '').slice(0, 10);
    if (dt < dFrom || dt > dTo) return;
    rows.push({
      date: dt, opType: 'Выплата / аванс', objFull: '—',
      title: '💸 Выплата / аванс', workName: p.comment || 'Выдача зарплаты',
      qty: '', unit: '', rate: '', sub: p.comment || '', comment: p.comment || '',
      plus: 0, minus: Number(p.amount || 0)
    });
  });
  rows.sort((a, b) => a.date.localeCompare(b.date));
  let bal = 0;
  rows.forEach(r => { bal += r.plus - r.minus; r.bal = bal; });
  return rows;
}

function renderEmpStatement(empId) {
  const emp = emps.find(e => Number(e.id) === Number(empId));
  const isFixed = emp && (emp.role === 'office' || (emp.role === 'foreman' && Number(emp.base_salary || 0) > 0 && (typeof getEmpPerms !== 'function' || getEmpPerms(emp).pay_type !== 'shift')));
  const rows = getEmpStatementRows(empId);
  const sumPlus = rows.reduce((s, r) => s + r.plus, 0);
  const sumMinus = rows.reduce((s, r) => s + r.minus, 0);
  const diff = sumPlus - sumMinus;

  document.getElementById('stmt-summary').innerHTML = isFixed
    ? `Оклад в карточке: <strong>${Number(emp.base_salary || 0).toLocaleString('ru-RU')} ₽/мес</strong> · Выплачено за период: <strong style="color:#059669;white-space:nowrap;">${sumMinus.toLocaleString('ru-RU')} ₽</strong>`
    : `Начислено: <strong>${sumPlus.toLocaleString('ru-RU')} ₽</strong> · Выплачено: <strong style="color:#059669;">${sumMinus.toLocaleString('ru-RU')} ₽</strong> · Итог за период: <strong style="color:${diff > 0 ? '#e11d48' : '#059669'};white-space:nowrap;">${diff.toLocaleString('ru-RU')} ₽</strong>`;

  document.getElementById('stmt-list').innerHTML = rows.slice().reverse().map(r => `<div class="list-row" style="padding:5px 2px;font-size:12px;">
    <div style="flex:1;min-width:0;padding-right:6px;"><strong>${r.date}</strong> · ${r.title}${r.sub ? `<br><small style="color:#64748b;">${r.sub}</small>` : ''}</div>
    <div style="text-align:right;white-space:nowrap;">${r.plus ? `<strong style="color:#059669;">+${r.plus.toLocaleString('ru-RU')} ₽</strong>` : `<strong style="color:${isFixed ? '#059669' : '#e11d48'};">${isFixed ? '' : '−'}${r.minus.toLocaleString('ru-RU')} ₽</strong>`}${!isFixed ? `<br><small style="color:#64748b;font-size:10px;">Ост: ${r.bal.toLocaleString('ru-RU')} ₽</small>` : ''}</div>
  </div>`).join('') || '<div style="text-align:center;color:#94a3b8;padding:12px;font-size:12px;">Движений за выбранный период нет</div>';
}

function exportEmpStatementExcel(empId) {
  if (typeof XLSX === 'undefined') return alert('Excel библиотека не загружена');
  const emp = emps.find(e => Number(e.id) === Number(empId));
  const dFrom = document.getElementById('stmt-from')?.value || '';
  const dTo = document.getElementById('stmt-to')?.value || '';
  const rows = getEmpStatementRows(empId);
  const sumPlus = rows.reduce((s, r) => s + r.plus, 0);
  const sumMinus = rows.reduce((s, r) => s + r.minus, 0);

  const data = [
    ['РАСЧЁТНЫЙ ЛИСТОК / ВЫПИСКА ПО ЗАРПЛАТЕ'],
    ['Сотрудник:', emp ? emp.name : '', '', 'Период:', `${dFrom} — ${dTo}`],
    [],
    ['Дата', 'Тип операции', 'Объект / Этап', 'Наименование / Комментарий', 'Кол-во', 'Ед.', 'Ставка, ₽', 'Начислено, ₽', 'Выплачено, ₽', 'Остаток, ₽']
  ];
  rows.forEach(r => {
    const desc = r.comment && r.comment !== r.workName ? `${r.workName} (${r.comment})` : r.workName;
    data.push([r.date, r.opType, r.objFull, desc, r.qty, r.unit, r.rate, r.plus || '', r.minus || '', r.bal]);
  });
  data.push([]);
  data.push(['', '', '', 'ИТОГО ЗА ПЕРИОД:', '', '', '', sumPlus, sumMinus, sumPlus - sumMinus]);

  const ws = XLSX.utils.aoa_to_sheet(data);
  ws['!cols'] = [{ wch: 12 }, { wch: 16 }, { wch: 24 }, { wch: 32 }, { wch: 9 }, { wch: 7 }, { wch: 11 }, { wch: 14 }, { wch: 14 }, { wch: 14 }];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Сверка ЗП');
  XLSX.writeFile(wb, `Табель_ЗП_${emp ? emp.name : empId}_${new Date().toISOString().slice(0, 10)}.xlsx`);
}

let editShiftDates = new Set(), editShiftOrigDate = '', editShiftCalY = new Date().getFullYear(), editShiftCalM = new Date().getMonth();

function renderEditShiftCal() {
  const box = document.getElementById('es-cal-box');
  const info = document.getElementById('es-cal-info');
  if (!box) return;
  const months = ['Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь', 'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь'];
  const firstDay = (new Date(editShiftCalY, editShiftCalM, 1).getDay() + 6) % 7;
  const daysInMonth = new Date(editShiftCalY, editShiftCalM + 1, 0).getDate();
  let grid = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'].map(d => `<div style="text-align:center;font-size:11px;color:#64748b;font-weight:bold;">${d}</div>`).join('');
  for (let i = 0; i < firstDay; i++) grid += '<div></div>';
  for (let d = 1; d <= daysInMonth; d++) {
    const iso = `${editShiftCalY}-${String(editShiftCalM + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    const sel = editShiftDates.has(iso);
    grid += `<button type="button" onclick="toggleEditShiftDate('${iso}')" style="margin:0;padding:6px 0;font-size:12px;border-radius:8px;background:${sel ? '#059669' : '#fff'};color:${sel ? '#fff' : '#1e293b'};border:1px solid ${sel ? '#059669' : '#cbd5e1'};">${d}</button>`;
  }
  box.innerHTML = `<div class="row" style="justify-content:space-between;margin-bottom:6px;"><button type="button" onclick="shiftEditCalMonth(-1)" class="btn-sm btn-dark" style="padding:4px 10px;">◀</button><strong style="font-size:13px;">${months[editShiftCalM]} ${editShiftCalY}</strong><button type="button" onclick="shiftEditCalMonth(1)" class="btn-sm btn-dark" style="padding:4px 10px;">▶</button></div><div style="display:grid;grid-template-columns:repeat(7,1fr);gap:4px;">${grid}</div>`;
  const picked = Array.from(editShiftDates)[0] || '';
  if (info) info.textContent = picked ? `Дата смены: ${fmtDate(picked)}` : 'Выберите дату смены';
}

function shiftEditCalMonth(d) {
  editShiftCalM += d;
  if (editShiftCalM < 0) { editShiftCalM = 11; editShiftCalY--; }
  if (editShiftCalM > 11) { editShiftCalM = 0; editShiftCalY++; }
  renderEditShiftCal();
}

function toggleEditShiftDate(iso) {
  editShiftDates = new Set([iso]);
  renderEditShiftCal();
}

function onEditShiftObjChange(preselectStageId) {
  const oid = Number(document.getElementById('es-obj')?.value || 0);
  const stSel = document.getElementById('es-stage');
  if (!stSel) return;
  const list = stages.filter(s => Number(s.object_id) === oid);
  stSel.innerHTML = list.length
    ? list.map(s => `<option value="${s.id}" ${Number(s.id) === Number(preselectStageId) ? 'selected' : ''}>${s.name}</option>`).join('')
    : '<option value="">Нет этапов у объекта</option>';
}

function editShiftModal(id, targetDate = '') {
  const w = wLogs.find(x => Number(x.id) === Number(id));
  if (!w) return;
  const isStaff = user.role === 'admin' || user.role === 'foreman';
  const matchDates = w.comment ? w.comment.match(/\d{4}-\d{2}-\d{2}/g) : null;
  const fallbackDate = (matchDates && matchDates.length) ? matchDates[0] : (w.created_at ? String(w.created_at).slice(0, 10) : new Date().toISOString().slice(0, 10));
  const singleDate = targetDate || fallbackDate;
  editShiftOrigDate = singleDate;
  editShiftDates = new Set([singleDate]);
  const d0 = new Date(singleDate + 'T12:00:00');
  if (!isNaN(d0)) { editShiftCalY = d0.getFullYear(); editShiftCalM = d0.getMonth(); }
  const cleanNote = (w.comment || '').replace(/Даты:\s*[\d\-,\s]+(·\s*)?/g, '').trim();
  const allObjs = objs.filter(o => o.id !== 1);

  openModal(`<h3>📅 Редактировать смену</h3>
    <div class="row" style="gap:6px;margin-bottom:6px;">
      <div style="flex:1;min-width:0;"><small style="font-size:11px;color:#64748b;display:block;margin-bottom:2px;">Объект:</small><select id="es-obj" onchange="onEditShiftObjChange()" style="margin:0;">${allObjs.map(o => `<option value="${o.id}" ${Number(o.id) === Number(w.object_id) ? 'selected' : ''}>${o.name}</option>`).join('')}</select></div>
      <div style="flex:1;min-width:0;"><small style="font-size:11px;color:#64748b;display:block;margin-bottom:2px;">Этап:</small><select id="es-stage" style="margin:0;"></select></div>
    </div>
    <div id="es-cal-box" style="border:1px solid #cbd5e1;border-radius:10px;padding:8px;margin-bottom:6px;background:#f8fafc;"></div>
    <div id="es-cal-info" style="font-size:12px;font-weight:bold;color:#059669;margin-bottom:8px;"></div>
    ${isStaff ? `<label style="font-size:12px;color:#64748b;">Ставка за смену, ₽:</label><input id="es-rate" type="number" step="any" value="${Number(w.rate || 0)}">` : ''}
    <input id="es-note" value="${cleanNote.replace(/"/g, '&quot;')}" placeholder="Комментарий">
    <div class="row"><button type="button" onclick="saveShiftEdit(${id})" class="btn-green">Сохранить</button><button type="button" onclick="closeModal()" class="btn-red">Отмена</button></div>`);
  onEditShiftObjChange(w.stage_id);
  renderEditShiftCal();
}

async function saveShiftEdit(id) {
  const w = wLogs.find(x => Number(x.id) === Number(id));
  if (!w) return;
  const pickedDate = Array.from(editShiftDates)[0];
  if (!pickedDate) return alert('Выберите дату смены');
  const oid = Number(document.getElementById('es-obj')?.value || w.object_id || 0);
  const sid = Number(document.getElementById('es-stage')?.value || 0);
  if (!oid || !sid) return alert('Выберите объект и этап');

  const isStaff = user.role === 'admin' || user.role === 'foreman';
  const rate = isStaff ? (Number(document.getElementById('es-rate')?.value) || 0) : Number(w.rate || 0);
  const note = document.getElementById('es-note')?.value.trim() || '';
  const comment = ['Даты: ' + pickedDate, note].filter(Boolean).join(' · ');
  const nextStatus = (!isStaff && w.status === 'rejected') ? 'pending' : w.status;

  const oldDates = w.comment ? (w.comment.match(/\d{4}-\d{2}-\d{2}/g) || []) : [];
  if (oldDates.length > 1) {
    const restDates = oldDates.filter(d => d !== editShiftOrigDate);
    if (restDates.length === 0) restDates.push(...oldDates.slice(1));
    const oldRate = Number(w.rate || 0) || (Number(w.total || 0) / oldDates.length);
    const oldCleanNote = (w.comment || '').replace(/Даты:\s*[\d\-,\s]+(·\s*)?/g, '').trim();
    await api('work_logs?id=eq.' + id, 'PATCH', {
      qty: restDates.length,
      total: restDates.length * oldRate,
      comment: ['Даты: ' + restDates.join(', '), oldCleanNote].filter(Boolean).join(' · '),
      created_at: restDates[0] + 'T12:00:00'
    });
    await api('work_logs', 'POST', {
      employee_id: w.employee_id, object_id: oid, stage_id: sid,
      work_name: w.work_name || 'Смена (оклад за день)', unit: 'смена',
      qty: 1, rate, total: rate, comment, status: nextStatus,
      batch_id: w.batch_id || ('SHF-' + Date.now()), created_at: pickedDate + 'T12:00:00'
    });
  } else {
    await api('work_logs?id=eq.' + id, 'PATCH', {
      object_id: oid, stage_id: sid, qty: 1, rate, total: rate,
      comment, status: nextStatus, created_at: pickedDate + 'T12:00:00'
    });
  }
  closeModal();
  await refresh();
}

function getBatchLogs(key) {
  if (String(key).startsWith('SINGLE-')) {
    const id = Number(String(key).replace('SINGLE-', ''));
    return wLogs.filter(w => Number(w.id) === id);
  }
  return wLogs.filter(w => w.batch_id === key);
}

async function addLineToBatch(key, isResubmit) {
  const items = getBatchLogs(key);
  const first = items.at(0);
  if (!first) return;
  const selId = Number(document.getElementById('ob-add-sel')?.value || 0);
  const customName = document.getElementById('ob-add-cname')?.value.trim();
  const qty = Number(document.getElementById('ob-add-qty')?.value || 0);
  if (qty <= 0) return alert('Укажите количество');

  const isReportOnly = String(first.comment || '').includes('В рамках оклада');
  let work_name = '', unit = 'шт', rate = 0;
  if (customName) {
    work_name = customName;
    unit = document.getElementById('ob-add-cunit')?.value || 'шт';
    rate = isReportOnly ? 0 : (Number(document.getElementById('ob-add-crate')?.value) || 0);
  } else {
    const wt = wTypes.find(x => Number(x.id) === selId);
    if (!wt) return alert('Выберите работу из прайса');
    work_name = wt.name;
    unit = wt.unit || 'шт';
    rate = isReportOnly ? 0 : Number(wt.rate || 0);
  }

  await api('work_logs', 'POST', {
    employee_id: first.employee_id,
    object_id: first.object_id,
    stage_id: first.stage_id,
    work_name, unit, qty, rate,
    total: qty * rate,
    comment: first.comment || '',
    status: first.status,
    batch_id: first.batch_id || key,
    created_at: first.created_at
  });
  await refresh();
  editOrderBatchModal(key, isResubmit);
}

function editOrderBatchModal(key, isResubmit = false) {
  const items = getBatchLogs(key);
  if (!items.length) return;
  const first = items.at(0);
  const isStaff = user.role === 'admin' || user.role === 'foreman';
  const isShiftBatch = items.every(x => x.unit === 'смена');
  const curDate = first.created_at ? String(first.created_at).slice(0, 10) : new Date().toISOString().slice(0, 10);
  const sortedWt = typeof sortWorkTypes === 'function' ? sortWorkTypes(wTypes) : wTypes;

  const rowsHtml = items.map(w => {
    const mDate = w.comment ? (w.comment.match(/\d{4}-\d{2}-\d{2}/) || [])[0] : '';
    const dStr = mDate || (w.created_at ? String(w.created_at).slice(0, 10) : '');
    const rowTitle = w.unit === 'смена'
      ? `📅 Смена${dStr ? ' · ' + fmtDate(dStr) : ''}`
      : `${w.work_name} <small style="color:#64748b;">(${w.unit || 'шт'})</small>`;
    return `<div id="ob-row-${w.id}" style="border-bottom:1px solid #e2e8f0;padding:8px 0;">
      <div class="row" style="justify-content:space-between;align-items:center;gap:8px;margin-bottom:6px;">
        <strong style="font-size:13px;flex:1;min-width:0;">${rowTitle}</strong>
        <button type="button" onclick="deleteBatchLine(${w.id}, '${key}', ${isResubmit})" class="btn-sm btn-red btn-icon" title="Удалить">${TRASH_SVG}</button>
      </div>
      <div class="row" style="align-items:center;gap:6px;">
        <div style="width:76px;flex-shrink:0;"><small style="color:#64748b;font-size:11px;display:block;margin-bottom:2px;">Кол-во:</small><input id="ob-qty-${w.id}" type="number" step="any" value="${Number(w.qty || 0)}" oninput="recalcBatchLine(${w.id})" style="margin:0;padding:6px;text-align:center;"></div>
        <div style="width:94px;flex-shrink:0;"><small style="color:#64748b;font-size:11px;display:block;margin-bottom:2px;">Цена, ₽:</small><input id="ob-rate-${w.id}" type="number" step="any" value="${Number(w.rate || 0)}" ${!isStaff ? 'readonly style="margin:0;padding:6px;background:#f1f5f9;text-align:right;"' : 'oninput="recalcBatchLine(' + w.id + ')" style="margin:0;padding:6px;text-align:right;"'}></div>
        <div style="flex:1;min-width:0;text-align:right;padding-right:2px;"><small style="color:#64748b;font-size:11px;display:block;margin-bottom:2px;">Сумма:</small><div id="ob-sum-${w.id}" style="font-weight:700;color:#059669;padding-top:8px;font-size:13.5px;white-space:nowrap;">${Number(w.total || 0).toLocaleString('ru-RU')} ₽</div></div>
      </div>
    </div>`;
  }).join('');

  const addBoxHtml = first.unit !== 'смена' ? `<details style="margin-top:8px;border:1px dashed #cbd5e1;border-radius:10px;padding:6px 8px;background:#f8fafc;">
    <summary style="font-size:12px;font-weight:bold;color:#2563eb;cursor:pointer;">➕ Добавить позицию в наряд</summary>
    <div style="margin-top:6px;">
      <select id="ob-add-sel" style="margin-bottom:4px;">${sortedWt.map(w => `<option value="${w.id}">[${w.category || 'Общие'}] ${w.name} (${w.rate} ₽/${w.unit || 'шт'})</option>`).join('')}</select>
      <input id="ob-add-cname" placeholder="Или своя работа (не из прайса)" style="margin-bottom:4px;">
      <div class="row">
        <select id="ob-add-cunit" style="margin:0;"><option value="шт">шт</option><option value="м">м</option><option value="кв.м">кв.м</option><option value="выезд">выезд</option><option value="час">час</option><option value="услуга">услуга</option><option value="комплекс">комплекс</option></select>
        <input id="ob-add-qty" type="number" step="any" placeholder="Кол-во" style="margin:0;">
        <input id="ob-add-crate" type="number" step="any" placeholder="Ставка (своя)" style="margin:0;">
      </div>
      <button type="button" onclick="addLineToBatch('${key}', ${isResubmit})" class="btn-sm btn-amber" style="width:100%;margin-top:6px;">+ Вставить строку</button>
    </div>
  </details>` : '';

  const dateRowHtml = !isShiftBatch ? `<div class="row" style="align-items:center;margin-bottom:8px;">
    <small style="color:#64748b;white-space:nowrap;">Дата выполнения:</small>
    <input id="ob-date" type="date" value="${curDate}" style="margin:0;padding:6px;">
  </div>` : '';

  openModal(`<h3>${isResubmit ? '✏️ Исправить и отправить' : '✏️ Редактирование наряда'}</h3>
    ${dateRowHtml}
    <div style="flex:1;min-height:140px;overflow-y:auto;overflow-x:hidden;">${rowsHtml}</div>
    ${addBoxHtml}
    <div class="row" style="margin-top:10px;gap:8px;">
      <button type="button" onclick="saveOrderBatch('${key}', ${isResubmit})" class="btn-green" style="flex:1.3;margin:0;">${isResubmit ? 'Отправить повторно' : 'Сохранить'}</button>
      <button type="button" onclick="closeModal()" class="btn-red" style="flex:1;margin:0;">Отмена</button>
    </div>`);
}

function recalcBatchLine(id) {
  const q = Number(document.getElementById('ob-qty-' + id)?.value || 0);
  const r = Number(document.getElementById('ob-rate-' + id)?.value || 0);
  const el = document.getElementById('ob-sum-' + id);
  if (el) el.textContent = Math.round(q * r).toLocaleString('ru-RU') + ' ₽';
}

async function deleteBatchLine(id, key, isResubmit) {
  const w = wLogs.find(x => Number(x.id) === Number(id));
  if (!(await uiConfirm('Удалить эту позицию из наряда?'))) return;
  await api('work_logs?id=eq.' + id, 'DELETE');
  if (w && w.unit !== 'смена' && w.stage_id) {
    const stItem = stageItems.find(i => Number(i.stage_id) === Number(w.stage_id) && i.estimate_type === 'fact' && i.item_kind === 'work' && i.name === w.work_name && Number(i.qty) === Number(w.qty));
    if (stItem) await api(`stage_items?id=eq.${stItem.id}`, 'DELETE');
  }
  await refresh();
  if (getBatchLogs(key).length) editOrderBatchModal(key, isResubmit); else closeModal();
}

async function saveOrderBatch(key, isResubmit) {
  const items = getBatchLogs(key);
  const newDate = document.getElementById('ob-date')?.value || '';
  for (const w of items) {
    const qty = Number(document.getElementById('ob-qty-' + w.id)?.value || 0);
    const rate = Number(document.getElementById('ob-rate-' + w.id)?.value || 0);
    if (qty <= 0) continue;
    const upd = { qty, rate, total: qty * rate };
    if (newDate && w.unit !== 'смена') upd.created_at = newDate + 'T12:00:00';
    if (isResubmit) { upd.status = 'pending'; upd.comment = ''; }
    await api('work_logs?id=eq.' + w.id, 'PATCH', upd);
    if (w.unit !== 'смена' && w.stage_id) {
      const stItem = stageItems.find(i => Number(i.stage_id) === Number(w.stage_id) && i.estimate_type === 'fact' && i.item_kind === 'work' && i.name === w.work_name && Number(i.qty) === Number(w.qty));
      if (stItem) await api(`stage_items?id=eq.${stItem.id}`, 'PATCH', { qty, cost_price: rate });
    }
  }
  closeModal();
  await refresh();
}

async function approveOrderBatch(key) {
  const items = getBatchLogs(key);
  for (const w of items) {
    await api(`work_logs?id=eq.${w.id}`, 'PATCH', { status: 'approved' });
    if (w.unit !== 'смена' && w.stage_id) {
      const wt = wTypes.find(x => x.name === w.work_name);
      const clientPrice = wt ? getWorkPriceForObj(wt, w.object_id) : Number(w.rate || 0);
      const existing = stageItems.find(i => Number(i.stage_id) === Number(w.stage_id) && i.estimate_type === 'fact' && i.item_kind === 'work' && i.name === w.work_name);
      if (existing) {
        await api(`stage_items?id=eq.${existing.id}`, 'PATCH', { qty: Number(existing.qty || 0) + Number(w.qty || 0), cost_price: Number(w.rate || 0), client_price: clientPrice });
      } else {
        await api('stage_items', 'POST', { stage_id: w.stage_id, estimate_type: 'fact', item_kind: 'work', name: w.work_name, unit: w.unit || 'шт', qty: Number(w.qty || 0), cost_price: Number(w.rate || 0), client_price: clientPrice });
      }
      const st = stages.find(x => Number(x.id) === Number(w.stage_id));
      if (st && st.status === 'done') await api(`object_stages?id=eq.${w.stage_id}`, 'PATCH', { status: 'work' });
    }
  }
  await refresh();
}

function rejectOrderBatchModal(key) {
  openModal(`<h3>↩️ Вернуть наряд на исправление</h3>
    <input id="rej-reason" placeholder="Укажите, что нужно исправить (напр. уточнить метраж кабеля)">
    <div class="row"><button onclick="confirmRejectBatch('${key}')" class="btn-red">Вернуть работнику</button><button onclick="closeModal()" class="btn-dark">Отмена</button></div>`);
}

async function confirmRejectBatch(key) {
  const reason = document.getElementById('rej-reason')?.value.trim() || 'Возвращено прорабом на исправление';
  const items = getBatchLogs(key);
  for (const w of items) await api('work_logs?id=eq.' + w.id, 'PATCH', { status: 'rejected', comment: reason });
  closeModal();
  await refresh();
}
async function compressAndSaveStagePhoto(oid, sid, fileInputId) {
  const inp = document.getElementById(fileInputId);
  if (!inp || !inp.files || !inp.files.length) return;
  const customTitle = (document.getElementById('st-photo-title')?.value || '').trim();
  const dt = new Date().toLocaleDateString('ru-RU');
  const label = customTitle || `Фотоотчёт от ${dt}`;

  for (const file of Array.from(inp.files)) {
    const dataUrl = await new Promise(resolve => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, 1000 / Math.max(img.width, img.height));
        const c = document.createElement('canvas');
        c.width = Math.round(img.width * scale);
        c.height = Math.round(img.height * scale);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        resolve(c.toDataURL('image/jpeg', 0.75));
      };
      img.onerror = () => resolve(null);
      img.src = URL.createObjectURL(file);
    });
    if (dataUrl) {
      await api('object_docs', 'POST', { object_id: oid, title: `[STAGE:${sid}] ${label}`, url: dataUrl });
    }
  }
  await refresh();
  openStagePhotoModal(oid, sid);
}

async function delStagePhoto(docId, oid, sid) {
  if (!(await uiConfirm('Удалить фото из отчёта?'))) return;
  await api('object_docs?id=eq.' + docId, 'DELETE');
  await refresh();
  openStagePhotoModal(oid, sid);
}

async function openStagePhotoModal(oid, sid) {
  let photos = (objDocs || []).filter(d => Number(d.object_id) === Number(oid) && String(d.title || '').startsWith(`[STAGE:${sid}]`));
  if (photos.some(p => !p.url)) {
    openModal(`<h3>📸 Фотоотчёт по этапу (${photos.length})</h3><div style="text-align:center;padding:24px;">⏳ Загрузка фотографий...</div>`);
    const full = await api(`object_docs?object_id=eq.${oid}&order=id.desc`).catch(() => []);
    (full || []).forEach(f => { const local = objDocs.find(x => Number(x.id) === Number(f.id)); if (local) local.url = f.url; });
    photos = (objDocs || []).filter(d => Number(d.object_id) === Number(oid) && String(d.title || '').startsWith(`[STAGE:${sid}]`));
  }

  const grid = photos.map(p => {
    const cap = String(p.title || '').replace(/^\[STAGE:\d+\]\s*/, '');
    return `<div style="position:relative;border:1px solid #cbd5e1;border-radius:10px;overflow:hidden;background:#f8fafc;">
      <img src="${p.url}" onclick="viewDocPhoto(${p.id})" style="width:100%;height:105px;object-fit:cover;display:block;cursor:pointer;">
      <div style="padding:4px 6px;font-size:11px;color:#334155;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${cap}</div>
      <button type="button" onclick="delStagePhoto(${p.id}, ${oid}, ${sid})" class="btn-sm btn-red btn-icon" style="position:absolute;top:4px;right:4px;width:26px;height:26px;">${TRASH_SVG}</button>
    </div>`;
  }).join('');

  openModal(`<h3>📸 Фотоотчёт по этапу (${photos.length})</h3>
    <input id="st-photo-title" placeholder="Название фото (напр. Щит в сборе, Трасса 2 этаж)" style="margin-bottom:8px;">
    <div class="row" style="margin-bottom:10px;gap:6px;">
      <label class="filter-pill" style="cursor:pointer;display:flex;align-items:center;justify-content:center;gap:5px;padding:10px 8px !important;">📷 Сделать фото<input id="st-cam-inp" type="file" accept="image/*" capture="environment" class="hidden" onchange="compressAndSaveStagePhoto(${oid}, ${sid}, 'st-cam-inp')"></label>
      <label class="filter-pill" style="cursor:pointer;display:flex;align-items:center;justify-content:center;gap:5px;padding:10px 8px !important;">🖼️ Из галереи<input id="st-gal-inp" type="file" accept="image/*" multiple class="hidden" onchange="compressAndSaveStagePhoto(${oid}, ${sid}, 'st-gal-inp')"></label>
    </div>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;max-height:46vh;overflow-y:auto;">${grid || '<div style="grid-column:1/-1;text-align:center;color:#94a3b8;padding:16px;font-size:12px;">Фотографий пока нет</div>'}</div>
    <button type="button" onclick="closeModal()" class="btn-dark" style="margin-top:10px;">Готово</button>`);
}

function shiftPayCalYear(d) {
  payCalYear += d;
  renderPayMonthsGrid();
}

function togglePayMonth(ym) {
  if (paySelMonths.has(ym)) paySelMonths.delete(ym);
  else paySelMonths.add(ym);
  renderPayMonthsGrid();
}

function renderPayMonthsGrid() {
  const box = document.getElementById('pm-months-box');
  const amtInp = document.getElementById('pm-amt');
  const emp = emps.find(x => Number(x.id) === Number(payCurEmpId));
  if (!box || !emp) return;

  const baseSal = Number(emp.base_salary || 0);
  const payDay = getEmpPayDay(emp);
  const now = new Date();
  const curYm = now.toISOString().slice(0, 7);
  const paidMap = getFixedEmpMonthPaidMap(emp);
  const mNames = ['Янв', 'Фев', 'Мар', 'Апр', 'Май', 'Июн', 'Июл', 'Авг', 'Сен', 'Окт', 'Ноя', 'Дек'];

  let cells = '';
  for (let m = 1; m <= 12; m++) {
    const ym = `${payCalYear}-${String(m).padStart(2, '0')}`;
    const paid = paidMap[ym] || 0;
    const isFull = baseSal > 0 && paid >= baseSal - 0.5;
    const isPart = paid > 0 && !isFull;
    const isDue = (ym < curYm) || (ym === curYm && now.getDate() >= payDay);
    const isSel = paySelMonths.has(ym);

    let bg = '#ffffff', col = '#1e293b', bdr = '#cbd5e1', sub = '0 ₽';
    if (isFull) { bg = '#dcfce7'; col = '#15803d'; bdr = '#86efac'; sub = 'Оплачен'; }
    else if (isPart) { bg = '#fef3c7'; col = '#b45309'; bdr = '#fcd34d'; sub = `${Math.round(paid / 1000)}к/${Math.round(baseSal / 1000)}к`; }
    else if (isDue) { bg = '#fee2e2'; col = '#b91c1c'; bdr = '#fca5a5'; sub = 'Долг'; }

    if (isSel) { bg = '#2563eb'; col = '#ffffff'; bdr = '#1d4ed8'; }

    cells += `<button type="button" onclick="togglePayMonth('${ym}')" style="margin:0;padding:6px 2px;border-radius:8px;background:${bg};color:${col};border:1.5px solid ${bdr};line-height:1.2;">
      <strong style="font-size:12px;display:block;">${mNames[m - 1]}</strong>
      <small style="font-size:9px;opacity:.9;">${sub}</small>
    </button>`;
  }

  box.innerHTML = `<div class="row" style="justify-content:space-between;margin-bottom:6px;">
      <button type="button" onclick="shiftPayCalYear(-1)" class="btn-sm btn-dark" style="padding:3px 9px;">◀</button>
      <strong style="font-size:13px;">Месяцы оплаты (${payCalYear} г.)</strong>
      <button type="button" onclick="shiftPayCalYear(1)" class="btn-sm btn-dark" style="padding:3px 9px;">▶</button>
    </div>
    <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:5px;">${cells}</div>
    <div style="font-size:10px;color:#64748b;margin-top:6px;text-align:center;">Зелёный — закрыт · Жёлтый — аванс · Красный — наступил срок</div>`;

  if (amtInp) {
    let calcSum = 0;
    paySelMonths.forEach(ym => {
      const already = paidMap[ym] || 0;
      const rest = Math.max(0, baseSal - already);
      calcSum += rest > 0 ? rest : baseSal;
    });
    amtInp.value = calcSum > 0 ? calcSum : '';
  }
}

async function savePay(empId) {
  const emp = emps.find(x => Number(x.id) === Number(empId));
  const amt = Number(document.getElementById('pm-amt').value) || 0;
  const pay_date = document.getElementById('pm-date').value || new Date().toISOString().slice(0, 10);
  const tp = document.getElementById('pm-type')?.value || 'ЗП';
  const note = document.getElementById('pm-note').value.trim();
  if (amt <= 0) return alert('Введите сумму');

  if (tp === 'Подотчёт') {
    await api('logs', 'POST', {
      tool_id: null,
      employee_id: empId,
      object_id: 1,
      action: 'Подотчёт аванс',
      comment: `SUM:${amt} | DATE:${pay_date} | ${emp ? emp.name : ''}${note ? ' · ' + note : ''}`
    });
    closeModal();
    await refresh();
    return;
  }

  const monthsList = isFixedSalEmpGlobal(emp) ? Array.from(paySelMonths).sort() : [];
  const mTag = monthsList.length ? `[МЕС: ${monthsList.join(', ')}]` : '';
  const comment = [tp, note, mTag].filter(Boolean).join(' · ');
  await api('salary_payments', 'POST', { employee_id: empId, amount: amt, pay_date, comment });

  if (typeof settleEmpReceiptsOnPay === 'function') {
    await settleEmpReceiptsOnPay(empId);
  }
  closeModal();
  await refresh();
}

function editPayModal(id) {
  const p = salPays.find(x => Number(x.id) === Number(id));
  if (!p) return;
  openModal(`<h3>✏️ Редактировать выплату</h3><input id="epm-amt" type="number" value="${p.amount}"><input id="epm-date" type="date" value="${p.pay_date || ''}"><input id="epm-note" value="${p.comment || ''}"><div class="row"><button onclick="updatePay(${id})" class="btn-green">Сохранить</button><button onclick="closeModal()" class="btn-red">Отмена</button></div>`);
}

async function updatePay(id) {
  await api('salary_payments?id=eq.' + id, 'PATCH', { amount: Number(document.getElementById('epm-amt').value) || 0, pay_date: document.getElementById('epm-date').value, comment: document.getElementById('epm-note').value.trim() });
  closeModal();
  await refresh();
}

async function delPay(id) {
  if (!(await uiConfirm('Удалить выплату?'))) return;
  await api('salary_payments?id=eq.' + id, 'DELETE');
  await refresh();
}
let ohCalYear = new Date().getFullYear(), ohCalMonth = new Date().getMonth(), ohDateFrom = '', ohDateTo = '';

function updateOhDateLabel() {
  const lbl = document.getElementById('oh-date-lbl');
  if (!lbl) return;
  lbl.textContent = (!ohDateFrom && !ohDateTo)
    ? '📅 Период'
    : (ohDateFrom && (!ohDateTo || ohDateFrom === ohDateTo))
      ? `📅 ${fmtDate(ohDateFrom)}`
      : `📅 ${fmtDate(ohDateFrom)} — ${fmtDate(ohDateTo)}`;
}

function toggleOhCal() {
  const box = document.getElementById('oh-cal-box');
  if (!box) return;
  box.classList.toggle('hidden');
  if (!box.classList.contains('hidden')) renderOhCal();
}

function changeOhCalMonth(d) {
  ohCalMonth += d;
  if (ohCalMonth < 0) { ohCalMonth = 11; ohCalYear--; }
  if (ohCalMonth > 11) { ohCalMonth = 0; ohCalYear++; }
  renderOhCal();
}

function pickOhDate(iso) {
  if (!ohDateFrom || (ohDateFrom && ohDateTo)) { ohDateFrom = iso; ohDateTo = ''; }
  else if (iso < ohDateFrom) { ohDateTo = ohDateFrom; ohDateFrom = iso; }
  else { ohDateTo = iso; }
  updateOhDateLabel();
  renderOhCal();
  renderOverheads();
}

function getPresetPeriodRange(type) {
  const now = new Date();
  const y = now.getFullYear(), m = now.getMonth();
  const pad = n => String(n).padStart(2, '0');
  if (type === 'cur_m') {
    const lastD = new Date(y, m + 1, 0).getDate();
    return { from: `${y}-${pad(m + 1)}-01`, to: `${y}-${pad(m + 1)}-${pad(lastD)}`, y, m };
  }
  if (type === 'prev_m') {
    const dPrev = new Date(y, m - 1, 1);
    const py = dPrev.getFullYear(), pm = dPrev.getMonth();
    const lastD = new Date(py, pm + 1, 0).getDate();
    return { from: `${py}-${pad(pm + 1)}-01`, to: `${py}-${pad(pm + 1)}-${pad(lastD)}`, y: py, m: pm };
  }
  return { from: `${y}-01-01`, to: `${y}-12-31`, y, m };
}

function setOhPreset(type) {
  const r = getPresetPeriodRange(type);
  ohDateFrom = r.from; ohDateTo = r.to; ohCalYear = r.y; ohCalMonth = r.m;
  updateOhDateLabel();
  renderOhCal();
  renderOverheads();
}

function clearOhDates() {
  ohDateFrom = ''; ohDateTo = '';
  updateOhDateLabel();
  renderOhCal();
  renderOverheads();
}

function renderOhCal() {
  const box = document.getElementById('oh-cal-box');
  if (!box) return;
  const months = ['Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь', 'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь'];
  const firstDay = (new Date(ohCalYear, ohCalMonth, 1).getDay() + 6) % 7;
  const daysInMonth = new Date(ohCalYear, ohCalMonth + 1, 0).getDate();
  let grid = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'].map(d => `<div style="text-align:center;font-size:11px;color:#64748b;font-weight:bold;">${d}</div>`).join('');
  for (let i = 0; i < firstDay; i++) grid += '<div></div>';
  for (let d = 1; d <= daysInMonth; d++) {
    const iso = `${ohCalYear}-${String(ohCalMonth + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    const inSel = (ohDateFrom && iso === ohDateFrom) || (ohDateTo && iso === ohDateTo) || (ohDateFrom && ohDateTo && iso > ohDateFrom && iso < ohDateTo);
    grid += `<button type="button" onclick="pickOhDate('${iso}')" style="margin:0;padding:6px 0;font-size:12px;border-radius:8px;background:${inSel ? '#7c3aed' : '#fff'};color:${inSel ? '#fff' : '#1e293b'};border:1px solid ${inSel ? '#7c3aed' : '#cbd5e1'};">${d}</button>`;
  }
  const presets = `<div class="row" style="gap:4px;margin-bottom:8px;">
    <button type="button" onclick="setOhPreset('cur_m')" class="btn-sm" style="flex:1;margin:0;padding:5px;font-size:11px;background:#f3e8ff;color:#6b21a8;">Этот мес.</button>
    <button type="button" onclick="setOhPreset('prev_m')" class="btn-sm" style="flex:1;margin:0;padding:5px;font-size:11px;background:#f3e8ff;color:#6b21a8;">Прошлый мес.</button>
    <button type="button" onclick="setOhPreset('year')" class="btn-sm" style="flex:1;margin:0;padding:5px;font-size:11px;background:#f3e8ff;color:#6b21a8;">Этот год</button>
  </div>`;
  box.innerHTML = `${presets}<div class="row" style="justify-content:space-between;margin-bottom:6px;"><button type="button" onclick="changeOhCalMonth(-1)" class="btn-sm btn-dark" style="padding:4px 10px;">◀</button><strong style="font-size:13px;">${months[ohCalMonth]} ${ohCalYear}</strong><button type="button" onclick="changeOhCalMonth(1)" class="btn-sm btn-dark" style="padding:4px 10px;">▶</button></div><div style="display:grid;grid-template-columns:repeat(7,1fr);gap:4px;">${grid}</div><div class="row" style="justify-content:space-between;margin-top:8px;"><button type="button" onclick="clearOhDates()" class="btn-sm btn-dark">Сбросить даты</button><button type="button" onclick="toggleOhCal()" class="btn-sm btn-green">Готово</button></div>`;
}

function getOverheadCats() {
  const base = ['Бензин/ГСМ', 'Аренда гаража', 'Расходы на авто', 'Спецодежда', 'Ремонт инструмента', 'Прочее'];
  let custom = [];
  try { custom = JSON.parse(localStorage.getItem('portal_custom_oh_cats') || '[]'); } catch (e) {}
  let hidden = [];
  try { hidden = JSON.parse(localStorage.getItem('portal_hidden_oh_cats') || '[]'); } catch (e) {}
  const fromData = (overheads || []).map(o => o.category).filter(Boolean);
  const res = Array.from(new Set([...base, ...custom, ...fromData])).filter(c => !hidden.includes(c) || fromData.includes(c));
  return res.length ? res : ['Без категории'];
}

function openOhCatsModal(returnSelId = '') {
  const cats = getOverheadCats();
  const rows = cats.map((c, i) => `<div class="list-row" style="padding:5px 0;">
    <strong style="font-size:13px;">${c}</strong>
    <div class="row" style="gap:4px;">
      <button type="button" onclick="renameOhCat(${i}, '${returnSelId}')" class="btn-sm btn-edit btn-icon" title="Переименовать">${EDIT_SVG}</button>
      ${cats.length > 1 ? `<button type="button" onclick="delOhCat(${i}, '${returnSelId}')" class="btn-sm btn-red btn-icon" title="Удалить">${TRASH_SVG}</button>` : ''}
    </div>
  </div>`).join('');

  openModal(`<h3>📁 Категории расходов</h3>
    <div class="row" style="margin-bottom:8px;">
      <input id="new-oh-cat-inp" placeholder="Новая категория (напр. Аренда офиса)" style="margin:0;">
      <button type="button" onclick="addOhCatFromModal('${returnSelId}')" class="btn-sm btn-green" style="width:auto;padding:10px 14px;margin:0;">+</button>
    </div>
    <div style="max-height:42vh;overflow-y:auto;margin-bottom:8px;">${rows}</div>
    <button type="button" onclick="closeModal()" class="btn-dark">Готово</button>`);
}

function addOhCatFromModal(returnSelId) {
  const clean = (document.getElementById('new-oh-cat-inp')?.value || '').trim();
  if (!clean) return;
  let custom = [];
  try { custom = JSON.parse(localStorage.getItem('portal_custom_oh_cats') || '[]'); } catch (e) {}
  if (!custom.includes(clean)) { custom.push(clean); localStorage.setItem('portal_custom_oh_cats', JSON.stringify(custom)); }
  let hidden = [];
  try { hidden = JSON.parse(localStorage.getItem('portal_hidden_oh_cats') || '[]'); } catch (e) {}
  if (hidden.includes(clean)) { localStorage.setItem('portal_hidden_oh_cats', JSON.stringify(hidden.filter(x => x !== clean))); }
  openOhCatsModal(returnSelId);
  renderOverheads();
}

async function renameOhCat(idx, returnSelId) {
  const cats = getOverheadCats();
  const oldName = cats.at(idx);
  if (!oldName) return;
  const newName = (await uiPrompt('Новое название категории:', oldName))?.trim();
  if (!newName || newName === oldName) return;
  let custom = [];
  try { custom = JSON.parse(localStorage.getItem('portal_custom_oh_cats') || '[]'); } catch (e) {}
  custom = custom.map(x => x === oldName ? newName : x);
  if (!custom.includes(newName)) custom.push(newName);
  localStorage.setItem('portal_custom_oh_cats', JSON.stringify(custom));
  let hidden = [];
  try { hidden = JSON.parse(localStorage.getItem('portal_hidden_oh_cats') || '[]'); } catch (e) {}
  if (!hidden.includes(oldName)) { hidden.push(oldName); localStorage.setItem('portal_hidden_oh_cats', JSON.stringify(hidden)); }
  for (const o of overheads.filter(x => x.category === oldName)) {
    await api('overhead_expenses?id=eq.' + o.id, 'PATCH', { category: newName });
  }
  await refresh();
  openOhCatsModal(returnSelId);
}

async function delOhCat(idx, returnSelId) {
  const cats = getOverheadCats();
  const name = cats.at(idx);
  if (!name || cats.length <= 1) return;
  const fallbackCat = cats.find(c => c !== name) || 'Без категории';
  if (!(await uiConfirm(`Удалить категорию «${name}»?`))) return;
  let custom = [];
  try { custom = JSON.parse(localStorage.getItem('portal_custom_oh_cats') || '[]'); } catch (e) {}
  localStorage.setItem('portal_custom_oh_cats', JSON.stringify(custom.filter(x => x !== name)));
  let hidden = [];
  try { hidden = JSON.parse(localStorage.getItem('portal_hidden_oh_cats') || '[]'); } catch (e) {}
  if (!hidden.includes(name)) { hidden.push(name); localStorage.setItem('portal_hidden_oh_cats', JSON.stringify(hidden)); }
  for (const o of overheads.filter(x => x.category === name)) {
    await api('overhead_expenses?id=eq.' + o.id, 'PATCH', { category: fallbackCat });
  }
  await refresh();
  openOhCatsModal(returnSelId);
}

let openOhMonths = {};

function toggleOhMonth(ym) {
  openOhMonths[ym] = !openOhMonths[ym];
  renderOverheads();
}

let ohCatFilter = 'all';

function setOhCatFilter(cat) {
  ohCatFilter = ohCatFilter === cat ? 'all' : cat;
  renderOverheads();
}

function renderOverheads() {
  const listEl = document.getElementById('oh-list');
  const chartEl = document.getElementById('oh-chart');
  if (!listEl) return;

    const topCard = chartEl?.closest('.card');
  if (topCard && !topCard.dataset.rearranged) {
    topCard.dataset.rearranged = '1';
    const addBtn = topCard.querySelector('button[onclick*="openAddOverheadModal"]');
    const catBtn = topCard.querySelector('button[onclick*="openOhCatsModal"]');
    const perBtn = topCard.querySelector('button[onclick*="toggleOhCal"]') || document.getElementById('oh-date-lbl')?.closest('button') || document.getElementById('oh-date-lbl');
    const h3El = topCard.querySelector('h3, h4');
    if (h3El) h3El.style.display = 'none';
    if (addBtn && catBtn && perBtn) {
      const topRow = document.createElement('div');
      topRow.className = 'row';
      topRow.style.cssText = 'gap:6px;margin-bottom:8px;';
      addBtn.style.cssText = 'flex:1;margin:0;';
      catBtn.innerHTML = svgBox(UI_SVG_PATHS['⚙️'], 17);
      catBtn.title = 'Категории расходов';
      catBtn.style.cssText = 'width:42px;height:42px;min-height:42px;padding:0;margin:0;flex-shrink:0;';
      topRow.appendChild(addBtn);
      topRow.appendChild(catBtn);

      const totBar = document.createElement('div');
      totBar.id = 'oh-inline-total';
      totBar.style.cssText = 'display:flex;justify-content:space-between;align-items:center;padding:8px 10px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;font-size:13px;font-weight:700;color:#0f172a;margin-bottom:8px;gap:6px;';
      perBtn.style.cssText = 'width:auto;min-height:auto;margin:0;padding:5px 9px;font-size:12px;white-space:nowrap;flex-shrink:0;';

      topCard.insertBefore(topRow, topCard.firstChild);
      topCard.insertBefore(totBar, topRow.nextSibling);
      window._ohPerBtnRef = perBtn;
    }
  }
}

  const q = String(document.getElementById('oh-search')?.value || '').trim().toLowerCase();
  const curMonth = new Date().toISOString().slice(0, 7);
  if (openOhMonths[curMonth] === undefined) openOhMonths[curMonth] = true;

  const mNames = ['Январь','Февраль','Март','Апрель','Май','Июнь','Июль','Август','Сентябрь','Октябрь','Ноябрь','Декабрь'];
  const fmtYm = ym => { const [y, m] = ym.split('-'); return `${mNames[Number(m) - 1] || m} ${y}`; };

  let byPeriod = [...(overheads || [])];
  if (typeof ohDateFrom !== 'undefined' && ohDateFrom) byPeriod = byPeriod.filter(o => String(o.expense_date || o.created_at || '').slice(0, 10) >= ohDateFrom);
  if (typeof ohDateTo !== 'undefined' && ohDateTo) byPeriod = byPeriod.filter(o => String(o.expense_date || o.created_at || '').slice(0, 10) <= ohDateTo);

  const byCat = {};
  byPeriod.forEach(o => { const c = o.category || 'Прочее'; byCat[c] = (byCat[c] || 0) + Number(o.amount || 0); });
  const allPeriodSum = byPeriod.reduce((s, o) => s + Number(o.amount || 0), 0);

  if (ohCatFilter !== 'all' && !byCat[ohCatFilter]) ohCatFilter = 'all';

  if (chartEl) {
    const entries = Object.entries(byCat).sort((a, b) => b[1] - a[1]);
    if (entries.length) {
      const allChip = `<button type="button" onclick="setOhCatFilter('all')" style="width:auto;min-height:auto;margin:0;padding:5px 9px;border-radius:8px;font-size:11.5px;font-weight:600;border:1px solid ${ohCatFilter === 'all' ? '#0f172a' : '#cbd5e1'};background:${ohCatFilter === 'all' ? '#0f172a' : '#ffffff'};color:${ohCatFilter === 'all' ? '#ffffff' : '#334155'};">Все · ${allPeriodSum.toLocaleString('ru-RU')} ₽</button>`;
      const catChips = entries.map(([c, v]) => {
        const active = ohCatFilter === c;
        const safeC = c.replace(/'/g, "\\'");
        return `<button type="button" onclick="setOhCatFilter('${safeC}')" style="width:auto;min-height:auto;margin:0;padding:5px 9px;border-radius:8px;font-size:11.5px;font-weight:600;border:1px solid ${active ? '#0f172a' : '#cbd5e1'};background:${active ? '#0f172a' : '#ffffff'};color:${active ? '#ffffff' : '#334155'};">${c} · ${v.toLocaleString('ru-RU')} ₽</button>`;
      }).join('');
      chartEl.innerHTML = `<div style="display:flex;flex-wrap:wrap;gap:5px;">${allChip}${catChips}</div>`;
    } else {
      chartEl.innerHTML = '<div style="font-size:12px;color:#94a3b8;">За выбранный период расходов нет</div>';
    }
  }

  let filtered = byPeriod.filter(o => ohCatFilter === 'all' || (o.category || 'Прочее') === ohCatFilter);
  if (q) filtered = filtered.filter(o => String(o.category || '').toLowerCase().includes(q) || String(o.comment || '').toLowerCase().includes(q));

  const totalSum = filtered.reduce((s, o) => s + Number(o.amount || 0), 0);
  const inlineTot = document.getElementById('oh-inline-total');
  if (inlineTot) {
    const labelTxt = ohCatFilter === 'all' ? 'Итого за период:' : `Итого (${ohCatFilter}):`;
      if (inlineTot) {
    const labelTxt = ohCatFilter === 'all' ? 'Итого:' : `${ohCatFilter}:`;
    inlineTot.innerHTML = `<div style="min-width:0;"><span style="color:#64748b;font-weight:600;">${labelTxt}</span> <span style="color:#0f172a;font-size:14px;white-space:nowrap;">${totalSum.toLocaleString('ru-RU')} ₽</span></div>`;
    if (window._ohPerBtnRef) inlineTot.appendChild(window._ohPerBtnRef);
  }


  if (!filtered.length) { listEl.innerHTML = '<div style="text-align:center;color:#94a3b8;padding:12px;">Список расходов пуст</div>'; return; }

  const groups = {};
  filtered.sort((a, b) => String(b.expense_date || b.created_at || '').localeCompare(String(a.expense_date || a.created_at || ''))).forEach(o => {
    const ym = String(o.expense_date || o.created_at || '').slice(0, 7) || 'Без даты';
    (groups[ym] = groups[ym] || []).push(o);
  });

  listEl.innerHTML = Object.entries(groups).map(([ym, arr]) => {
    const mSum = arr.reduce((s, o) => s + Number(o.amount || 0), 0);
    const isOpen = !!openOhMonths[ym] || !!q || ohCatFilter !== 'all';
    const rowsHtml = isOpen ? arr.map(o => `<div style="display:flex;justify-content:space-between;align-items:center;padding:8px 0;border-bottom:1px solid #f1f5f9;"><div style="padding-right:8px;"><div style="font-weight:600;font-size:13px;color:#0f172a;">${o.category || 'Расход'} · <strong>${Number(o.amount || 0).toLocaleString('ru-RU')} ₽</strong></div><div style="font-size:11px;color:#64748b;">${fmtDate(o.expense_date || o.created_at)}${o.comment ? ' — ' + o.comment : ''}</div></div><div style="display:flex;gap:4px;flex-shrink:0;"><button type="button" onclick="openEditOverheadModal(${o.id})" class="btn-sm btn-edit btn-icon" title="Редактировать">${EDIT_SVG}</button><button type="button" onclick="delOverhead(${o.id})" class="btn-sm btn-red btn-icon" title="Удалить">${TRASH_SVG}</button></div></div>`).join('') : '';
    return `<div style="border:1px solid #e2e8f0;border-radius:10px;margin-bottom:8px;overflow:hidden;background:#fff;"><div onclick="toggleOhMonth('${ym}')" style="display:flex;justify-content:space-between;align-items:center;padding:10px 12px;background:#f8fafc;cursor:pointer;"><strong style="font-size:13px;color:#1e293b;">${isOpen ? '▾' : '▸'} ${fmtYm(ym)} <span style="color:#64748b;font-weight:normal;">(${arr.length})</span></strong><strong style="font-size:13px;color:#0f172a;">${mSum.toLocaleString('ru-RU')} ₽</strong></div>${isOpen ? `<div style="padding:0 12px;">${rowsHtml}</div>` : ''}</div>`;
  }).join('');
}

function openAddOverheadModal() {
  const cats = getOverheadCats();
  openModal(`<h3>🧾 Новый расход</h3>
    <select id="oh-cat">${cats.map(c => `<option value="${c}">${c}</option>`).join('')}</select>
    <div class="row"><input id="oh-amount" type="number" step="any" placeholder="Сумма, ₽"><input id="oh-date" type="date" value="${new Date().toISOString().slice(0, 10)}"></div>
    <input id="oh-note" placeholder="Комментарий (необязательно)">
    <div class="row"><button type="button" onclick="addOverhead()" class="btn-green">Добавить расход</button><button type="button" onclick="closeModal()" class="btn-red">Отмена</button></div>`);
}

function openEditOverheadModal(id) {
  const item = (overheads || []).find(o => Number(o.id) === Number(id));
  if (!item) return;
  const cats = getOverheadCats();
  if (item.category && !cats.includes(item.category)) cats.unshift(item.category);
  const dtVal = String(item.expense_date || item.created_at || new Date().toISOString()).slice(0, 10);
  openModal(`<h3>✏️ Редактировать расход</h3>
    <select id="edit-oh-cat">${cats.map(c => `<option value="${c}" ${c === item.category ? 'selected' : ''}>${c}</option>`).join('')}</select>
    <div class="row"><input id="edit-oh-amount" type="number" step="any" value="${Number(item.amount || 0)}" placeholder="Сумма, ₽"><input id="edit-oh-date" type="date" value="${dtVal}"></div>
    <input id="edit-oh-note" value="${String(item.comment || '').replace(/"/g, '&quot;')}" placeholder="Комментарий (необязательно)">
    <div class="row"><button type="button" onclick="saveEditedOverhead(${item.id})" class="btn-green">Сохранить</button><button type="button" onclick="closeModal()" class="btn-red">Отмена</button></div>`);
}

async function saveEditedOverhead(id) {
  const category = document.getElementById('edit-oh-cat')?.value || 'Прочее';
  const amount = Number(document.getElementById('edit-oh-amount')?.value || 0);
  const expense_date = document.getElementById('edit-oh-date')?.value || new Date().toISOString().slice(0, 10);
  const comment = (document.getElementById('edit-oh-note')?.value || '').trim();
  if (!amount || amount <= 0) return alert('Укажите сумму расхода');
  await api('overhead_expenses?id=eq.' + id, 'PATCH', { category, amount, expense_date, comment });
  closeModal();
  await refresh();
  renderOverheads();
}

async function addOverhead() {
  const category = document.getElementById('oh-cat').value;
  const amount = Number(document.getElementById('oh-amount').value) || 0;
  const expense_date = document.getElementById('oh-date').value || new Date().toISOString().slice(0, 10);
  const comment = document.getElementById('oh-note').value.trim();
  if (amount <= 0) return alert('Укажите сумму расхода');
  await api('overhead_expenses', 'POST', { category, amount, expense_date, comment });
  closeModal();
  await refresh();
}

function editOverheadModal(id) { const o = overheads.find(x => x.id === id); if (!o) return; const cats = getOverheadCats(); openModal(`<h3>✏️ Редактировать расход</h3><select id="ed-oh-cat">${cats.map(c => `<option value="${c}" ${o.category === c ? 'selected' : ''}>${c}</option>`).join('')}</select><input id="ed-oh-amt" type="number" value="${Number(o.amount)}"><input id="ed-oh-date" type="date" value="${o.expense_date || ''}"><input id="ed-oh-note" value="${o.comment || ''}" placeholder="Комментарий"><div class="row"><button onclick="saveOverhead(${id})" class="btn-green">Сохранить</button><button onclick="closeModal()" class="btn-red">Отмена</button></div>`); }
async function saveOverhead(id) { await api('overhead_expenses?id=eq.' + id, 'PATCH', { category: document.getElementById('ed-oh-cat').value, amount: Number(document.getElementById('ed-oh-amt').value) || 0, expense_date: document.getElementById('ed-oh-date').value, comment: document.getElementById('ed-oh-note').value.trim() }); closeModal(); await refresh(); }
async function delOverhead(id) { if (confirm('Удалить запись о расходе?')) { await api('overhead_expenses?id=eq.' + id, 'DELETE'); await refresh(); } }
let repCalYear = new Date().getFullYear(), repCalMonth = new Date().getMonth(), repDateFrom = '', repDateTo = '';
function initReports() {
  const objSel = document.getElementById('rep-obj');
  const stSel = document.getElementById('rep-stage');
  const empSel = document.getElementById('rep-emp');
  if (objSel) {
    objSel.innerHTML = '<option value="all">Все объекты</option>' + objs.filter(o => o.id !== 1).map(o => `<option value="${o.id}">${o.name}</option>`).join('');
  }
  if (stSel) {
    stSel.classList.add('hidden');
    stSel.innerHTML = '<option value="all">Все этапы объекта</option>';
  }
  if (empSel) {
    empSel.innerHTML = '<option value="all">Все сотрудники</option>' + emps.map(e => `<option value="${e.id}">${e.name}</option>`).join('');
  }
  if (typeof updateRepDateLabel === 'function') updateRepDateLabel();
  renderReports();
}
function onReportObjChange() {
  const oid = document.getElementById('rep-obj')?.value || 'all';
  const stSel = document.getElementById('rep-stage');
  if (stSel) {
    if (oid === 'all') {
      stSel.classList.add('hidden');
      stSel.innerHTML = '<option value="all">Все этапы объекта</option>';
    } else {
      const oSt = stages.filter(s => Number(s.object_id) === Number(oid));
      stSel.innerHTML = '<option value="all">Все этапы объекта</option>' + oSt.map(s => `<option value="${s.id}">${s.name}</option>`).join('');
      stSel.classList.remove('hidden');
    }
  }
  renderReports();
}
function updateRepDateLabel() {
  const lbl = document.getElementById('rep-date-lbl');
  if (!lbl) return;
  const calSvg = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0;"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>';
  lbl.style.cssText = 'display:inline-flex;align-items:center;gap:6px;';
  if (!repDateFrom && !repDateTo) {
    lbl.innerHTML = `${calSvg} <span>Период</span>`;
  } else {
    const f = repDateFrom ? fmtDate(repDateFrom) : '...';
    const t = repDateTo ? fmtDate(repDateTo) : '...';
    lbl.innerHTML = `${calSvg} <span>${f} — ${t}</span>`;
  }
}
function setRepPreset(type) {
  const r = getPresetPeriodRange(type);
  repDateFrom = r.from; repDateTo = r.to; repCalYear = r.y; repCalMonth = r.m;
  updateRepDateLabel();
  renderRepCal();
  renderReports();
}
function toggleRepCal() { const box = document.getElementById('rep-cal-box'); if (!box) return; box.classList.toggle('hidden'); if (!box.classList.contains('hidden')) renderRepCal(); }
function changeRepCalMonth(d) { repCalMonth += d; if (repCalMonth < 0) { repCalMonth = 11; repCalYear--; } if (repCalMonth > 11) { repCalMonth = 0; repCalYear++; } renderRepCal(); }
function pickRepDate(iso) { if (!repDateFrom || (repDateFrom && repDateTo)) { repDateFrom = iso; repDateTo = ''; } else if (iso < repDateFrom) { repDateTo = repDateFrom; repDateFrom = iso; } else { repDateTo = iso; } updateRepDateLabel(); renderRepCal(); renderReports(); }
function clearRepDates() { repDateFrom = ''; repDateTo = ''; updateRepDateLabel(); renderRepCal(); renderReports(); }
function renderRepCal() {
  const box = document.getElementById('rep-cal-box'); if (!box) return;
  const months = ['Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь', 'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь'];
  const firstDay = (new Date(repCalYear, repCalMonth, 1).getDay() + 6) % 7, daysInMonth = new Date(repCalYear, repCalMonth + 1, 0).getDate();
  let grid = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'].map(d => `<div style="text-align:center;font-size:11px;color:#64748b;font-weight:bold;">${d}</div>`).join('');
  for (let i = 0; i < firstDay; i++) grid += '<div></div>';
  for (let d = 1; d <= daysInMonth; d++) {
    const iso = `${repCalYear}-${String(repCalMonth + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    const inSel = (repDateFrom && iso === repDateFrom) || (repDateTo && iso === repDateTo) || (repDateFrom && repDateTo && iso > repDateFrom && iso < repDateTo);
    grid += `<button type="button" onclick="pickRepDate('${iso}')" style="margin:0;padding:6px 0;font-size:12px;border-radius:8px;background:${inSel ? '#2563eb' : '#fff'};color:${inSel ? '#fff' : '#1e293b'};border:1px solid ${inSel ? '#2563eb' : '#cbd5e1'};">${d}</button>`;
  }
  const presets = `<div class="row" style="gap:4px;margin-bottom:8px;">
    <button type="button" onclick="setRepPreset('cur_m')" class="btn-sm" style="flex:1;margin:0;padding:5px;font-size:11px;background:#dbeafe;color:#1e40af;">Этот мес.</button>
    <button type="button" onclick="setRepPreset('prev_m')" class="btn-sm" style="flex:1;margin:0;padding:5px;font-size:11px;background:#dbeafe;color:#1e40af;">Прошлый мес.</button>
    <button type="button" onclick="setRepPreset('year')" class="btn-sm" style="flex:1;margin:0;padding:5px;font-size:11px;background:#dbeafe;color:#1e40af;">Этот год</button>
  </div>`;
  box.innerHTML = `${presets}<div class="row" style="justify-content:space-between;margin-bottom:6px;"><button type="button" onclick="changeRepCalMonth(-1)" class="btn-sm btn-dark" style="padding:4px 10px;">◀</button><strong style="font-size:13px;">${months[repCalMonth]} ${repCalYear}</strong><button type="button" onclick="changeRepCalMonth(1)" class="btn-sm btn-dark" style="padding:4px 10px;">▶</button></div><div style="display:grid;grid-template-columns:repeat(7,1fr);gap:4px;">${grid}</div><div class="row" style="justify-content:space-between;margin-top:8px;"><button type="button" onclick="clearRepDates()" class="btn-sm btn-dark">Сбросить даты</button><button type="button" onclick="toggleRepCal()" class="btn-sm btn-green">Готово</button></div>`;
}

function getFilteredReportData() {
  const from = repDateFrom, to = repDateTo || repDateFrom;
  const oid = document.getElementById('rep-obj').value;
  const sid = document.getElementById('rep-stage')?.value || 'all';
  const inRange = d => { if (!d) return true; const day = String(d).slice(0, 10); return (!from || day >= from) && (!to || day <= to); };
  const matchObj = id => oid === 'all' || Number(id) === Number(oid);
  const matchStage = id => sid === 'all' || Number(id) === Number(sid);
  const isFiltered = oid !== 'all' || sid !== 'all';

  const pays = stagePays.filter(p => inRange(p.pay_date || p.created_at) && matchObj(p.object_id) && matchStage(p.stage_id));
  const allApprovedWorks = wLogs.filter(w => w.status === 'approved' && inRange(w.created_at));
  const officeWorks = allApprovedWorks.filter(w => w.unit === 'мес');
  const works = allApprovedWorks.filter(w => w.unit !== 'мес' && matchObj(w.object_id) && matchStage(w.stage_id));
  const mats = stageItems.filter(i => { if (i.estimate_type !== 'fact' || i.item_kind !== 'mat') return false; const st = stages.find(s => Number(s.id) === Number(i.stage_id)); return st && inRange(st.created_at) && matchObj(st.object_id) && matchStage(st.id); });
  const estWorks = stageItems.filter(i => { if (i.estimate_type !== 'fact' || i.item_kind !== 'work') return false; const st = stages.find(s => Number(s.id) === Number(i.stage_id)); return st && inRange(st.created_at) && matchObj(st.object_id) && matchStage(st.id); });
  const oh = !isFiltered ? overheads.filter(o => inRange(o.expense_date || o.created_at)) : [];
  const offSum = (oid === 'all' && sid === 'all') ? officeWorks.reduce((s, w) => s + Number(w.total || 0), 0) : 0;
  return { pays, works, mats, estWorks, oh, offSum, isFiltered };
}

function renderReports() {
  const oid = document.getElementById('rep-obj')?.value || 'all';
  const sid = document.getElementById('rep-stage')?.value || 'all';
  const eid = document.getElementById('rep-emp')?.value || 'all';
  const isAllObj = oid === 'all';
  const isAllSt = sid === 'all';
  const isAllEmp = eid === 'all';
  const showBonusReserve = typeof getFeatures === 'function' && !!getFeatures().bonus_reserve;

  const stIds = new Set(
    stages
      .filter(s => (isAllObj || Number(s.object_id) === Number(oid)) && (isAllSt || Number(s.id) === Number(sid)))
      .map(s => Number(s.id))
  );

  const inRepPeriod = d => {
    const dt = String(d || '').slice(0, 10);
    if (typeof repDateFrom !== 'undefined' && repDateFrom && dt < repDateFrom) return false;
    if (typeof repDateTo !== 'undefined' && repDateTo && dt > repDateTo) return false;
    return true;
  };

  const isFixedSalEmp = emp => {
    if (!emp) return false;
    if (emp.role === 'office') return true;
    if (emp.role === 'foreman') {
      const p = typeof getEmpPerms === 'function' ? getEmpPerms(emp) : {};
      return p.pay_type !== 'shift' && Number(emp.base_salary || 0) > 0;
    }
    return false;
  };

  const isLegacySalLog = w => w.unit === 'мес' || String(w.work_name || '').startsWith('Оклад ');

  const inc = isAllEmp ? stagePays
    .filter(p => (isAllObj ? true : (isAllSt ? (Number(p.object_id) === Number(oid) || stIds.has(Number(p.stage_id))) : Number(p.stage_id) === Number(sid))) && inRepPeriod(p.pay_date || p.created_at))
    .reduce((a, b) => a + Number(b.amount || 0), 0) : 0;

  const mat = isAllEmp ? stageItems
    .filter(i => i.estimate_type === 'fact' && i.item_kind === 'mat' && stIds.has(Number(i.stage_id)) && inRepPeriod(i.created_at))
    .reduce((a, b) => a + Number(b.qty || 0) * Number(b.cost_price || 0), 0) : 0;

  const workLogs = wLogs.filter(w =>
    w.status === 'approved' &&
    !isLegacySalLog(w) &&
    (isAllObj ? true : (isAllSt ? (Number(w.object_id) === Number(oid) || stIds.has(Number(w.stage_id))) : Number(w.stage_id) === Number(sid))) &&
    (isAllEmp || Number(w.employee_id) === Number(eid)) &&
    inRepPeriod(w.created_at)
  );
  const work = workLogs.reduce((a, b) => a + Number(b.total || 0), 0);

  const estWorkCost = isAllEmp ? stageItems
    .filter(i => i.estimate_type === 'fact' && i.item_kind === 'work' && stIds.has(Number(i.stage_id)) && inRepPeriod(i.created_at))
    .reduce((a, b) => a + Number(b.qty || 0) * Number(b.cost_price || 0), 0) : 0;
  const shiftLogsCost = workLogs.filter(w => w.unit === 'смена').reduce((a, b) => a + Number(b.total || 0), 0);
  const bonusReserve = estWorkCost - shiftLogsCost;

  const oh = (isAllObj && isAllSt && isAllEmp) ? overheads.filter(o => inRepPeriod(o.expense_date || o.created_at)).reduce((a, b) => a + Number(b.amount || 0), 0) : 0;
  const officeSal = (isAllObj && isAllSt) ? salPays.filter(p => {
    const emp = emps.find(e => Number(e.id) === Number(p.employee_id));
    return isFixedSalEmp(emp) && (isAllEmp || Number(p.employee_id) === Number(eid)) && inRepPeriod(p.pay_date || p.created_at);
  }).reduce((a, b) => a + Number(b.amount || 0), 0) : 0;

  const profit = inc - mat - work - oh - officeSal;

  const box = document.getElementById('rep-summary');
  if (!box) return;
  box.innerHTML = `
    ${isAllEmp ? `<div class="list-row"><span>Поступило от заказчиков:</span><strong>${inc.toLocaleString('ru-RU')} ₽</strong></div>
    <div class="list-row"><span>Закупка материалов (факт):</span><strong>${mat.toLocaleString('ru-RU')} ₽</strong></div>` : ''}
    <div class="list-row"><span>Подтверждённая ЗП на объектах:</span><strong>${work.toLocaleString('ru-RU')} ₽</strong></div>
    ${(isAllObj && isAllSt) ? `<div class="list-row"><span>Оклады (АУП и прораб):</span><strong>${officeSal.toLocaleString('ru-RU')} ₽</strong></div>
    ${isAllEmp ? `<div class="list-row"><span>Накладные расходы компании:</span><strong>${oh.toLocaleString('ru-RU')} ₽</strong></div>` : ''}` : ''}
    ${(isAllEmp && showBonusReserve) ? `<div class="list-row" style="background:#f8fafc;padding:8px;border-radius:8px;margin-top:4px;">
      <span>Индикатор эффективности бригады<br><small style="color:#64748b;">(Сметная ЗП − Оклад по сменам)</small></span>
      <strong style="color:${bonusReserve >= 0 ? '#059669' : '#e11d48'};">${bonusReserve >= 0 ? '+' : ''}${bonusReserve.toLocaleString('ru-RU')} ₽</strong>
    </div>` : ''}
    ${isAllEmp ? `<div class="list-row" style="border-top:2px solid #cbd5e1;margin-top:6px;padding-top:8px;">
      <strong>Итоговый баланс за период:</strong>
      <strong style="font-size:16px;color:${profit >= 0 ? '#059669' : '#e11d48'};">${profit.toLocaleString('ru-RU')} ₽</strong>
    </div>` : ''}`;
}

function exportReportExcel() {
  if (typeof XLSX === 'undefined') return alert('Excel библиотека не загружена');
  const oid = document.getElementById('rep-obj')?.value || 'all';
  const sid = document.getElementById('rep-stage')?.value || 'all';
  const eid = document.getElementById('rep-emp')?.value || 'all';
  const isAllObj = oid === 'all', isAllSt = sid === 'all', isAllEmp = eid === 'all';
  const stIds = new Set(stages.filter(s => (isAllObj || Number(s.object_id) === Number(oid)) && (isAllSt || Number(s.id) === Number(sid))).map(s => Number(s.id)));
  const inRepPeriod = d => {
    const dt = String(d || '').slice(0, 10);
    if (typeof repDateFrom !== 'undefined' && repDateFrom && dt < repDateFrom) return false;
    if (typeof repDateTo !== 'undefined' && repDateTo && dt > repDateTo) return false;
    return true;
  };
  const isLegacySalLog = w => w.unit === 'мес' || String(w.work_name || '').startsWith('Оклад ');

  const inc = isAllEmp ? stagePays.filter(p => (isAllObj ? true : (isAllSt ? (Number(p.object_id) === Number(oid) || stIds.has(Number(p.stage_id))) : Number(p.stage_id) === Number(sid))) && inRepPeriod(p.pay_date || p.created_at)).reduce((a, b) => a + Number(b.amount || 0), 0) : 0;
  const mat = isAllEmp ? stageItems.filter(i => i.estimate_type === 'fact' && i.item_kind === 'mat' && stIds.has(Number(i.stage_id)) && inRepPeriod(i.created_at)).reduce((a, b) => a + Number(b.qty || 0) * Number(b.cost_price || 0), 0) : 0;
  const workLogs = wLogs.filter(w => w.status === 'approved' && !isLegacySalLog(w) && (isAllObj ? true : (isAllSt ? (Number(w.object_id) === Number(oid) || stIds.has(Number(w.stage_id))) : Number(w.stage_id) === Number(sid))) && (isAllEmp || Number(w.employee_id) === Number(eid)) && inRepPeriod(w.created_at));
  const work = workLogs.reduce((a, b) => a + Number(b.total || 0), 0);
  const estWorkCost = isAllEmp ? stageItems.filter(i => i.estimate_type === 'fact' && i.item_kind === 'work' && stIds.has(Number(i.stage_id)) && inRepPeriod(i.created_at)).reduce((a, b) => a + Number(b.qty || 0) * Number(b.cost_price || 0), 0) : 0;
  const shiftLogsCost = workLogs.filter(w => w.unit === 'смена').reduce((a, b) => a + Number(b.total || 0), 0);
  const bonusReserve = estWorkCost - shiftLogsCost;
  const oh = (isAllObj && isAllSt && isAllEmp) ? overheads.filter(o => inRepPeriod(o.expense_date || o.created_at)).reduce((a, b) => a + Number(b.amount || 0), 0) : 0;
  const officeSal = (isAllObj && isAllSt) ? salPays.filter(p => {
    const emp = emps.find(e => Number(e.id) === Number(p.employee_id));
    return (typeof isFixedSalEmpGlobal === 'function' ? isFixedSalEmpGlobal(emp) : (emp && emp.role === 'office')) && (isAllEmp || Number(p.employee_id) === Number(eid)) && inRepPeriod(p.pay_date || p.created_at);
  }).reduce((a, b) => a + Number(b.amount || 0), 0) : 0;

  const rows = [['Показатель', 'Сумма, ₽']];
  if (isAllEmp) {
    rows.push(['Поступило от заказчиков', inc]);
    rows.push(['Закупка материалов (факт)', mat]);
  }
  rows.push(['Подтверждённая ЗП на объектах', work]);
  if (isAllObj && isAllSt) {
    rows.push(['Оклады (АУП и прораб)', officeSal]);
    if (isAllEmp) rows.push(['Накладные расходы компании', oh]);
  }
  if (isAllEmp && typeof getFeatures === 'function' && getFeatures().bonus_reserve) {
    rows.push(['Индикатор эффективности бригады (Сметная ЗП - Смены)', bonusReserve]);
  }
  if (isAllEmp) {
    rows.push(['Итоговый баланс за период', inc - mat - work - oh - officeSal]);
  }
  const ws = XLSX.utils.aoa_to_sheet(rows), wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Отчёт');
  XLSX.writeFile(wb, `Финансовый_отчет_${new Date().toISOString().slice(0, 10)}.xlsx`);
}

function getDeletedItemsTrash() {
  try {
    const now = Date.now();
    const list = JSON.parse(localStorage.getItem('portal_items_trash') || '[]').filter(x => now - x.deletedAt < 86400000);
    localStorage.setItem('portal_items_trash', JSON.stringify(list));
    return list;
  } catch (e) { return []; }
}

function pushToItemsTrash(itemsList) {
  try {
    const trash = getDeletedItemsTrash();
    const now = Date.now();
    itemsList.forEach(it => {
      const ob = objs.find(o => stages.some(s => Number(s.id) === Number(it.stage_id) && Number(s.object_id) === Number(o.id)));
      const st = stages.find(s => Number(s.id) === Number(it.stage_id));
      trash.unshift({ deletedAt: now, objName: ob ? ob.name : '', stageName: st ? st.name : '', item: it });
    });
    localStorage.setItem('portal_items_trash', JSON.stringify(trash.slice(0, 300)));
  } catch (e) {}
}

async function delStageItem(id) {
  if (!(await uiConfirm('Удалить позицию из сметы?'))) return;
  await api('stage_items?id=eq.' + id, 'DELETE');
  await refresh();
}

function openItemsTrashModal() {
  const trash = getDeletedItemsTrash();
  const rows = trash.map((t, idx) => {
    const leftHrs = Math.max(1, Math.round((86400000 - (Date.now() - t.deletedAt)) / 3600000));
    const title = t.title || (t.item ? `${t.item.name} (${t.item.qty} ${t.item.unit || 'шт'})` : 'Запись');
    const sub = t.sub || [t.objName, t.stageName].filter(Boolean).join(' / ');
    return `<div class="list-row" style="padding:7px 2px;gap:6px;">
      <div style="flex:1;min-width:0;font-size:12px;">
        <strong>${title}</strong><br>
        <small style="color:#64748b;">${sub ? sub + ' · ' : ''}ещё ${leftHrs} ч.</small>
      </div>
      <button type="button" onclick="restoreTrashItem(${idx})" class="btn-sm btn-green" style="margin:0;">♻️ Вернуть</button>
      <button type="button" onclick="purgeTrashItem(${idx})" class="btn-sm btn-red btn-icon" style="margin:0;" title="Удалить окончательно и вернуть материалы на склад">${TRASH_SVG}</button>
    </div>`;
  }).join('') || '<div style="text-align:center;color:#94a3b8;padding:16px;font-size:12px;">Корзина пуста (удалённые данные хранятся 24 часа)</div>';

    openModal(`<h3 style="display:flex;align-items:center;gap:6px;">${TRASH_SVG} <span>Корзина (${trash.length})</span></h3>
    <div style="max-height:50vh;overflow-y:auto;margin-bottom:8px;">${rows}</div>
    <button type="button" onclick="closeModal()" class="btn-dark">Закрыть</button>`);
}

async function purgeTrashItem(idx) {
  const trash = getDeletedItemsTrash();
  const entry = trash[idx];
  if (!entry) return;
  if (!(await uiConfirm('Удалить окончательно? Материалы из фактической сметы вернутся на склад.'))) return;

  const rawItems = entry.items ? entry.items : (entry.item ? [entry.item] : []);
  const factMats = rawItems.filter(it => it.estimate_type === 'fact' && it.item_kind === 'mat' && Number(it.qty || 0) > 0);
  const placeName = entry.title || [entry.objName, entry.stageName].filter(Boolean).join(' / ') || 'Удалённый этап';

  for (const m of factMats) {
    const qty = Number(m.qty || 0);
    const existing = (cons || []).find(c => String(c.name || '').trim().toLowerCase() === String(m.name || '').trim().toLowerCase());
    if (existing) {
      const newQty = Number(existing.qty || 0) + qty;
      await api('consumables?id=eq.' + existing.id, 'PATCH', { qty: newQty });
      existing.qty = newQty;
    } else {
      await api('consumables', 'POST', { name: m.name, qty, unit: m.unit || 'шт', price: Number(m.cost_price || 0) });
    }
    await api('logs', 'POST', {
      employee_id: user.id,
      action: `Возврат на склад: ${m.name}`,
      object_id: 1,
      comment: `+${qty} ${m.unit || 'шт'} (при удалении: ${placeName})`,
      created_at: new Date().toISOString()
    });
  }

  trash.splice(idx, 1);
  try { localStorage.setItem('portal_items_trash', JSON.stringify(trash)); } catch (e) {}
  await refresh();
  openItemsTrashModal();
}

async function restoreTrashItem(idx) {
  const trash = getDeletedItemsTrash();
  const entry = trash[idx];
  if (!entry) return;
  if (entry.type === 'stage' && entry.stage) {
    const stData = { ...entry.stage }; delete stData.id; delete stData.created_at;
    const res = await api('object_stages', 'POST', stData);
    const newSt = Array.isArray(res) ? res[0] : res;
    if (newSt) {
      for (const it of (entry.items || [])) { const d = { ...it, stage_id: newSt.id }; delete d.id; delete d.created_at; await api('stage_items', 'POST', d); }
      for (const p of (entry.pays || [])) { const d = { ...p, stage_id: newSt.id }; delete d.id; delete d.created_at; await api('stage_payments', 'POST', d); }
      for (const w of (entry.logs || [])) { const d = { ...w, stage_id: newSt.id }; delete d.id; delete d.created_at; await api('work_logs', 'POST', d); }
    }
  } else if (entry.type === 'obj' && entry.obj) {
    const obData = { ...entry.obj }; delete obData.id; delete obData.created_at;
    const resO = await api('objects', 'POST', obData);
    const newOb = Array.isArray(resO) ? resO[0] : resO;
    if (newOb) {
      const stMap = {};
      for (const s of (entry.stages || [])) {
        const oldId = s.id; const sd = { ...s, object_id: newOb.id }; delete sd.id; delete sd.created_at;
        const rS = await api('object_stages', 'POST', sd);
        const nS = Array.isArray(rS) ? rS[0] : rS;
        if (nS) stMap[oldId] = nS.id;
      }
      for (const it of (entry.items || [])) { const d = { ...it, stage_id: stMap[it.stage_id] || null }; delete d.id; delete d.created_at; await api('stage_items', 'POST', d); }
      for (const p of (entry.pays || [])) { const d = { ...p, object_id: newOb.id, stage_id: stMap[p.stage_id] || null }; delete d.id; delete d.created_at; await api('stage_payments', 'POST', d); }
      for (const w of (entry.logs || [])) { const d = { ...w, object_id: newOb.id, stage_id: stMap[w.stage_id] || null }; delete d.id; delete d.created_at; await api('work_logs', 'POST', d); }
    }
  } else if (entry.item) {
    const it = { ...entry.item }; delete it.id; delete it.created_at;
    await api('stage_items', 'POST', it);
  }
  trash.splice(idx, 1);
  try { localStorage.setItem('portal_items_trash', JSON.stringify(trash)); } catch (e) {}
  await refresh();
  openItemsTrashModal();
}

async function addStagePay() {
  const amount = Number(document.getElementById('st-pay-amt').value) || 0;
  const pay_date = document.getElementById('st-pay-date')?.value || new Date().toISOString().slice(0, 10);
  const comment = document.getElementById('st-pay-note').value.trim();
  if (amount <= 0) return alert('Укажите сумму оплаты');
  await api('stage_payments', 'POST', { object_id: curObjId, stage_id: curStageId, amount, pay_date, comment });
  document.getElementById('st-pay-amt').value = '';
  document.getElementById('st-pay-note').value = '';
  await refresh();
}
async function delStagePay(id) { if (!(await uiConfirm('Удалить запись об оплате?'))) return; await api('stage_payments?id=eq.' + id, 'DELETE'); await refresh(); }
// === ПОДОТЧЁТ И ВОЗМЕЩЕНИЕ ЧЕКОВ СОТРУДНИКОВ ===
function parseRecLog(l) {
  const raw = String(l.comment || '');
  const stMatch = raw.match(/^\[([^\]]+)\]/);
  const stRaw = stMatch ? stMatch[1] : 'ОЖИДАЕТ';
  const isDone = stRaw === 'ВОЗМЕЩЕНО' || stRaw === 'СПИСАНО_ПОДОТЧЁТ';
  const isApprovedByForeman = stRaw === 'К_ВОЗМЕЩЕНИЮ';
  const isRejected = stRaw === 'ВОЗВРАТ';
  const sum = Number((raw.match(/SUM:([0-9.]+)/) || [])[1]) || 0;
  const docIdsStr = (raw.match(/DOC:([0-9,]+)/) || [])[1] || '';
  const docIds = docIdsStr ? docIdsStr.split(',').map(Number).filter(Boolean) : [];
  const desc = raw.replace(/^\[[^\]]+\]\s*/, '').replace(/\s*\|\s*(SUM|QTY|UNIT|TGT|SID|DOC):[^\s|]+/g, '').trim();
  return { id: l.id, empId: l.employee_id, date: String(l.created_at || '').slice(0, 10), stRaw, isDone, isApprovedByForeman, isRejected, sum, docId: docIds[0] || 0, docIds, desc };
}

function getEmpAdvanceBalance(empId) {
  const logs = Array.isArray(tLogs) ? tLogs : [];
  const advGiven = logs.filter(l => l.action === 'Подотчёт аванс' && Number(l.employee_id) === Number(empId))
    .reduce((s, l) => s + (Number((String(l.comment || '').match(/SUM:([0-9.]+)/) || [])[1]) || 0), 0);
  const advSpent = logs.filter(l => l.action === 'Подотчётный чек' && Number(l.employee_id) === Number(empId) && String(l.comment || '').startsWith('[СПИСАНО_ПОДОТЧЁТ]'))
    .reduce((s, l) => s + (Number((String(l.comment || '').match(/SUM:([0-9.]+)/) || [])[1]) || 0), 0);
  return Math.max(0, Math.round((advGiven - advSpent) * 100) / 100);
}

function getEmpUnpaidReceiptsSum(empId) {
  const logs = Array.isArray(tLogs) ? tLogs : [];
  return logs.filter(l => l.action === 'Подотчётный чек' && Number(l.employee_id) === Number(empId) && String(l.comment || '').startsWith('[К_ВОЗМЕЩЕНИЮ]'))
    .reduce((s, l) => s + (Number((String(l.comment || '').match(/SUM:([0-9.]+)/) || [])[1]) || 0), 0);
}

async function settleEmpReceiptsOnPay(empId) {
  const logs = Array.isArray(tLogs) ? tLogs : [];
  const unpaid = logs.filter(l => l.action === 'Подотчётный чек' && Number(l.employee_id) === Number(empId) && String(l.comment || '').startsWith('[К_ВОЗМЕЩЕНИЮ]'));
  for (const rawLog of unpaid) {
    const r = parseRecLog(rawLog);
    const docsTag = r.docIds.length ? ` | DOC:${r.docIds.join(',')}` : '';
    await api('logs?id=eq.' + r.id, 'PATCH', { comment: `[ВОЗМЕЩЕНО] ${r.desc} | SUM:${r.sum}${docsTag}`.slice(0, 250) });
  }
}

let openRecMonths = {};
function toggleRecMonth(ym) { openRecMonths[ym] = !openRecMonths[ym]; renderReceiptsTab(); }

function renderReceiptsTab() {
  const box = document.getElementById('s-sec-receipts');
  if (!box) return;
  const isAdmin = user.role === 'admin', isForeman = user.role === 'foreman';
  const isStaff = isAdmin || isForeman;
  const logs = Array.isArray(tLogs) ? tLogs : [];
  const all = logs.filter(l => l.action === 'Подотчётный чек').map(parseRecLog);
  const myItems = isStaff ? all : all.filter(x => Number(x.empId) === Number(user.id));

  const curMonth = new Date().toISOString().slice(0, 7);
  if (openRecMonths[curMonth] === undefined) openRecMonths[curMonth] = true;
  const mNames = ['Январь','Февраль','Март','Апрель','Май','Июнь','Июль','Август','Сентябрь','Октябрь','Ноябрь','Декабрь'];
  const fmtYm = ym => { const [y, m] = ym.split('-'); return `${mNames[Number(m) - 1] || m} ${y}`; };

  const myAdv = getEmpAdvanceBalance(user.id);
  const myAdvBanner = (!isAdmin && myAdv > 0)
    ? `<div style="background:#fffbeb;border:1px solid #fde68a;color:#92400e;padding:8px 10px;border-radius:10px;margin-bottom:8px;font-size:13px;display:flex;justify-content:space-between;align-items:center;"><span>💵 У вас в подотчёте на руках:</span><strong>${myAdv.toLocaleString('ru-RU')} ₽</strong></div>`
    : '';

  const unpaidTotal = myItems.filter(x => x.isApprovedByForeman).reduce((s, x) => s + x.sum, 0);
  const summaryBanner = unpaidTotal > 0
    ? `<div style="background:#fef2f2;border:1px solid #fecaca;color:#b91c1c;padding:8px 10px;border-radius:10px;margin-bottom:10px;font-size:13px;display:flex;justify-content:space-between;align-items:center;"><span>Принято чеков к выплате:</span><strong>${unpaidTotal.toLocaleString('ru-RU')} ₽</strong></div>`
    : '';

  let bodyHtml = '';
  if (!myItems.length) {
    bodyHtml = '<div style="text-align:center;color:#94a3b8;font-size:12px;padding:12px;">Чеков пока нет</div>';
  } else {
    const groups = {};
    [...myItems].sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')) || Number(b.id) - Number(a.id)).forEach(r => {
      const ym = String(r.date || '').slice(0, 7) || 'Без даты';
      (groups[ym] = groups[ym] || []).push(r);
    });

    bodyHtml = Object.entries(groups).map(([ym, arr]) => {
      const mSum = arr.reduce((s, r) => s + Number(r.sum || 0), 0);
      const isOpen = !!openRecMonths[ym];
      const rowsHtml = isOpen ? arr.map(r => {
        const emp = emps.find(e => Number(e.id) === Number(r.empId));
        let badge = '<span class="badge wait_pay">На проверке у прораба</span>';
        if (r.stRaw === 'СПИСАНО_ПОДОТЧЁТ') badge = '<span class="badge stock">Списано с подотчёта</span>';
        else if (r.stRaw === 'ВОЗМЕЩЕНО') badge = '<span class="badge stock">Выплачено</span>';
        else if (r.isApprovedByForeman) badge = '<span class="badge prelim-tag">Проверен · В расчёт ЗП</span>';
        else if (r.isRejected) badge = '<span class="badge repair">↩️ На исправление</span>';

        const photoBtns = r.docIds.map((did, idx) => `<button type="button" onclick="viewDocPhoto(${did})" class="btn-sm btn-dark btn-icon" title="Фото чека ${r.docIds.length > 1 ? idx + 1 : ''}">${svgBox(UI_SVG_PATHS['🖼️'], 14)}</button>`).join('');
        const canEdit = isStaff || (!r.isDone && Number(r.empId) === Number(user.id));
        const editDelBtns = canEdit ? `<button type="button" onclick="editReceiptLog(${r.id})" class="btn-sm btn-edit btn-icon" title="Редактировать">${EDIT_SVG}</button><button type="button" onclick="forceDelReceiptLog(${r.id})" class="btn-sm btn-red btn-icon" title="Удалить">${TRASH_SVG}</button>` : '';

        let actBtns = '';
        if (r.stRaw === 'ОЖИДАЕТ' && isStaff && Number(r.empId) !== Number(user.id)) {
          actBtns = `<button type="button" onclick="acceptReceiptAutopilot(${r.id})" class="btn-sm btn-green" style="flex:1;margin:0;">✅ Принять чек</button>
            <button type="button" onclick="rejectReceiptModal(${r.id})" class="btn-sm btn-red" style="margin:0;">↩️ Вернуть</button>`;
        } else if (r.stRaw === 'ОЖИДАЕТ' && isAdmin) {
          actBtns = `<button type="button" onclick="acceptReceiptAutopilot(${r.id})" class="btn-sm btn-green" style="flex:1;margin:0;">✅ Провести чек</button>`;
        }

        return `<div class="list-row" style="flex-direction:column;align-items:stretch;gap:5px;padding:9px 0;">
          <div class="row" style="justify-content:space-between;align-items:flex-start;">
            <div style="padding-right:6px;min-width:0;flex:1;">
              <strong>${emp ? emp.name : 'Сотрудник'}</strong> · <strong style="color:#0f172a;white-space:nowrap;">${r.sum.toLocaleString('ru-RU')} ₽</strong> ${badge}
              <br><small style="color:#64748b;">${fmtDate(r.date)}${r.desc ? ' · ' + r.desc : ''}</small>
            </div>
            <div class="row" style="gap:4px;flex-shrink:0;">${photoBtns}${editDelBtns}</div>
          </div>
          ${actBtns ? `<div class="row" style="gap:6px;margin-top:2px;">${actBtns}</div>` : ''}
        </div>`;
      }).join('') : '';

      return `<div style="border:1px solid #e2e8f0;border-radius:10px;margin-bottom:8px;overflow:hidden;background:#fff;">
        <div onclick="toggleRecMonth('${ym}')" style="display:flex;justify-content:space-between;align-items:center;padding:10px 12px;background:#f8fafc;cursor:pointer;">
          <strong style="font-size:13px;color:#1e293b;">${isOpen ? '▾' : '▸'} ${fmtYm(ym)} <span style="color:#64748b;font-weight:normal;">(${arr.length})</span></strong>
          <strong style="font-size:13px;color:#0f172a;white-space:nowrap;">${mSum.toLocaleString('ru-RU')} ₽</strong>
        </div>
        ${isOpen ? `<div style="padding:0 12px;">${rowsHtml}</div>` : ''}
      </div>`;
    }).join('');
  }

  box.innerHTML = `<div class="card"><h3 style="margin:0 0 10px;">🧾 Чеки (${myItems.length})</h3><button type="button" onclick="openSubmitReceiptModal()" class="btn-green" style="width:100%;margin:0 0 10px;">+ Добавить чек</button>${myAdvBanner}${summaryBanner}${bodyHtml}</div>`;
}

function openSubmitReceiptModal() {
  const recSvg = svgBox(UI_SVG_PATHS['🧾'], 18);
  openModal(`<h3 style="display:flex;align-items:center;gap:7px;">${recSvg} <span>Подать чек</span></h3>
    <input id="rc-sum" type="number" step="any" placeholder="Общая сумма по чеку, ₽">
    <input id="rc-name" placeholder="Объект и что куплено (напр. ЖК Морской, кабель)">
    <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;padding:8px;margin-top:6px;">
      <div class="row" style="gap:6px;">
        <label class="filter-pill" style="cursor:pointer;display:flex;align-items:center;justify-content:center;gap:5px;padding:9px 8px !important;">${svgBox(UI_SVG_PATHS['📷'], 15)} <span>Камера</span><input id="rc-photo" type="file" accept="image/*" capture="environment" class="hidden" onchange="updateRecPhotosLabel()"></label>
        <label class="filter-pill" style="cursor:pointer;display:flex;align-items:center;justify-content:center;gap:5px;padding:9px 8px !important;">${svgBox(UI_SVG_PATHS['🖼️'], 15)} <span>Галерея (можно несколько)</span><input id="rc-gal" type="file" accept="image/*" multiple class="hidden" onchange="updateRecPhotosLabel()"></label>
      </div>
      <div id="rc-ph-st" style="font-size:11px;color:#059669;margin-top:4px;"></div>
    </div>
    <div class="row" style="margin-top:10px;gap:8px;">
      <button type="button" id="btn-rc-send" onclick="submitReceiptClaim()" class="btn-green" style="flex:1.4;margin:0;">Отправить</button>
      <button type="button" onclick="closeModal()" class="btn-red" style="flex:1;margin:0;">Отмена</button>
    </div>`);
}

function updateRecPhotosLabel() {
  const f1 = document.getElementById('rc-photo')?.files?.length || 0;
  const f2 = document.getElementById('rc-gal')?.files?.length || 0;
  const total = f1 + f2;
  const lbl = document.getElementById('rc-ph-st');
  if (lbl) lbl.textContent = total > 0 ? `✅ Выбрано фото чеков: ${total} шт.` : '';
}

async function compressImageFile(file) {
  return await new Promise(resolve => {
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, 950 / Math.max(img.width, img.height));
      const c = document.createElement('canvas');
      c.width = Math.round(img.width * scale);
      c.height = Math.round(img.height * scale);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      resolve(c.toDataURL('image/jpeg', 0.74));
    };
    img.onerror = () => resolve(null);
    img.src = URL.createObjectURL(file);
  });
}

async function submitReceiptClaim() {
  const sum = Number(document.getElementById('rc-sum')?.value) || 0;
  const desc = (document.getElementById('rc-name')?.value || '').trim();
  if (sum <= 0) return alert('Укажите сумму по чеку');

  const btn = document.getElementById('btn-rc-send');
  if (btn) { btn.disabled = true; btn.textContent = 'Отправка...'; }

  const files = [
    ...Array.from(document.getElementById('rc-photo')?.files || []),
    ...Array.from(document.getElementById('rc-gal')?.files || [])
  ];
  const docIds = [];
  for (const f of files) {
    const dataUrl = await compressImageFile(f);
    if (dataUrl) {
      const resD = await api('object_docs', 'POST', { object_id: 1, title: `Чек (${user.name}): ${desc || sum + ' ₽'}`, url: dataUrl }).catch(() => []);
      if (Array.isArray(resD) && resD[0]) docIds.push(resD[0].id);
    }
  }

  const initStatus = user.role === 'admin' ? (getEmpAdvanceBalance(user.id) >= sum ? 'СПИСАНО_ПОДОТЧЁТ' : 'К_ВОЗМЕЩЕНИЮ') : 'ОЖИДАЕТ';
  const comment = `[${initStatus}] ${desc} | SUM:${sum}${docIds.length ? ' | DOC:' + docIds.join(',') : ''}`;
  await api('logs', 'POST', { employee_id: user.id, object_id: 1, action: 'Подотчётный чек', comment: comment.slice(0, 250), created_at: new Date().toISOString() });
  closeModal();
  await refresh();
  renderReceiptsTab();
}

async function acceptReceiptAutopilot(id) {
  const rawLog = (tLogs || []).find(x => Number(x.id) === Number(id));
  if (!rawLog) return;
  const r = parseRecLog(rawLog);
  const emp = emps.find(e => Number(e.id) === Number(r.empId));
  const advBal = getEmpAdvanceBalance(r.empId);
  const docsTag = r.docIds.length ? ` | DOC:${r.docIds.join(',')}` : '';

  if (advBal > 0) {
    const ok = await uiConfirm(`У сотрудника (${emp ? emp.name : ''}) в подотчёте ${advBal.toLocaleString('ru-RU')} ₽.\n\nПринять чек на ${r.sum.toLocaleString('ru-RU')} ₽ и автоматически списать его с подотчёта?`, 'Принять и списать', 'btn-green');
    if (!ok) return;
    await api('logs?id=eq.' + id, 'PATCH', { comment: `[СПИСАНО_ПОДОТЧЁТ] ${r.desc} | SUM:${r.sum}${docsTag}`.slice(0, 250) });
  } else {
    const ok = await uiConfirm(`Принять чек от ${emp ? emp.name : 'сотрудника'} на ${r.sum.toLocaleString('ru-RU')} ₽?\n\nСумма автоматически добавится к его выплате в разделе «Финансы».`, 'Принять в выплату', 'btn-green');
    if (!ok) return;
    await api('logs?id=eq.' + id, 'PATCH', { comment: `[К_ВОЗМЕЩЕНИЮ] ${r.desc} | SUM:${r.sum}${docsTag}`.slice(0, 250) });
  }
  await refresh();
  renderReceiptsTab();
}

function rejectReceiptModal(id) {
  openModal(`<h3>↩️ Вернуть чек на исправление</h3>
    <input id="rec-rej-reason" placeholder="Причина (напр. не видно сумму или не тот объект)">
    <div class="row">
      <button type="button" onclick="confirmRejectReceipt(${id})" class="btn-green">Вернуть</button>
      <button type="button" onclick="closeModal()" class="btn-red">Отмена</button>
    </div>`);
}

async function confirmRejectReceipt(id) {
  const rawLog = (tLogs || []).find(x => Number(x.id) === Number(id));
  if (!rawLog) return;
  const r = parseRecLog(rawLog);
  const reason = (document.getElementById('rec-rej-reason')?.value || '').trim();
  const nextDesc = reason ? `${r.desc} (Возврат: ${reason})` : r.desc;
  const docsTag = r.docIds.length ? ` | DOC:${r.docIds.join(',')}` : '';
  await api('logs?id=eq.' + id, 'PATCH', { comment: `[ВОЗВРАТ] ${nextDesc} | SUM:${r.sum}${docsTag}`.slice(0, 250) });
  closeModal();
  await refresh();
  renderReceiptsTab();
}

function editReceiptLog(id) {
  const rawLog = (tLogs || []).find(x => Number(x.id) === Number(id));
  if (!rawLog) return;
  const r = parseRecLog(rawLog);
  const isStaff = user.role === 'admin' || user.role === 'foreman';
  const stSelectHtml = isStaff
    ? `<select id="edit-rec-st" style="margin:0;flex:1;">
        <option value="ОЖИДАЕТ" ${r.stRaw === 'ОЖИДАЕТ' ? 'selected' : ''}>На проверке</option>
        <option value="СПИСАНО_ПОДОТЧЁТ" ${r.stRaw === 'СПИСАНО_ПОДОТЧЁТ' ? 'selected' : ''}>Списано с подотчёта</option>
        <option value="К_ВОЗМЕЩЕНИЮ" ${r.stRaw === 'К_ВОЗМЕЩЕНИЮ' ? 'selected' : ''}>В расчёт ЗП</option>
        <option value="ВОЗМЕЩЕНО" ${r.stRaw === 'ВОЗМЕЩЕНО' ? 'selected' : ''}>Выплачено</option>
      </select>`
    : '';
  openModal(`<h3 style="display:flex;align-items:center;gap:6px;">${EDIT_SVG} <span>Редактировать чек</span></h3>
    <input id="edit-rec-sum" type="number" step="any" value="${r.sum}" placeholder="Сумма, ₽">
    <input id="edit-rec-desc" value="${String(r.desc || '').replace(/"/g, '&quot;')}" placeholder="Комментарий">
    <div class="row" style="gap:6px;margin-top:6px;">
      <input id="edit-rec-date" type="date" value="${r.date}" style="margin:0;flex:1;">
      ${stSelectHtml}
    </div>
    <div class="row" style="margin-top:10px;"><button type="button" onclick="saveEditedReceiptLog(${r.id})" class="btn-green">Сохранить</button><button type="button" onclick="closeModal()" class="btn-red">Отмена</button></div>`);
}

async function saveEditedReceiptLog(id) {
  const rawLog = (tLogs || []).find(x => Number(x.id) === Number(id));
  if (!rawLog) return;
  const r = parseRecLog(rawLog);
  const sum = Number(document.getElementById('edit-rec-sum')?.value) || 0;
  const desc = (document.getElementById('edit-rec-desc')?.value || '').trim();
  const dateVal = document.getElementById('edit-rec-date')?.value || r.date;
  const stEl = document.getElementById('edit-rec-st');
  const st = stEl ? stEl.value : (r.isRejected ? 'ОЖИДАЕТ' : r.stRaw);
  if (sum <= 0) return alert('Укажите корректную сумму чека');

  const docsTag = r.docIds.length ? ` | DOC:${r.docIds.join(',')}` : '';
  const patchData = { comment: `[${st}] ${desc} | SUM:${sum}${docsTag}`.slice(0, 250) };
  if (/^\d{4}-\d{2}-\d{2}$/.test(dateVal)) patchData.created_at = dateVal + 'T12:00:00';
  await api('logs?id=eq.' + id, 'PATCH', patchData);
  closeModal();
  await refresh();
  renderReceiptsTab();
}

async function forceDelReceiptLog(id) {
  if (!(await uiConfirm('Удалить этот чек?', 'Удалить'))) return;
  await api('logs?id=eq.' + id, 'DELETE');
  await refresh();
  renderReceiptsTab();
}

function getPriceArraySafe() {
  if (typeof wTypes !== 'undefined' && Array.isArray(wTypes)) return wTypes;
  if (typeof prices !== 'undefined' && Array.isArray(prices)) return prices;
  if (typeof priceList !== 'undefined' && Array.isArray(priceList)) return priceList;
  return [];
}

function splitPriceCatAndName(w) {
  const rawName = String(w.name || '').trim();
  if (w.category && String(w.category).trim()) {
    return { cat: String(w.category).trim(), name: rawName };
  }
  const m = rawName.match(/^\[([^\]]+)\]\s*(.+)$/);
  if (m) return { cat: m[1].trim(), name: m[2].trim() };
  return { cat: 'Общие работы', name: rawName };
}

function openClientPricePdfModal() {
  const list = getPriceArraySafe();
  if (!list.length) return alert('Прайс-лист пока пуст');

  const parsed = list.map(w => ({ ...w, ...splitPriceCatAndName(w) }));
  const cats = Array.from(new Set(parsed.map(x => x.cat))).sort((a, b) => a.localeCompare(b, 'ru'));
  const savedTitle = localStorage.getItem('portal_price_pdf_title') || 'ПРАЙС-ЛИСТ НА РАБОТЫ И УСЛУГИ';

  const catsHtml = cats.map(cat => {
    const cnt = parsed.filter(x => x.cat === cat).length;
    return `<label class="list-row" style="cursor:pointer;gap:10px;padding:8px 2px;">
      <input type="checkbox" class="pdf-price-cat-chk" value="${cat.replace(/"/g, '&quot;')}" checked style="width:18px;height:18px;margin:0;accent-color:#2563eb;flex-shrink:0;">
      <div style="flex:1;min-width:0;"><strong>${cat}</strong></div>
      <small style="color:#64748b;">${cnt} поз.</small>
    </label>`;
  }).join('');

  openModal(`
    <h3>📄 Прайс-лист для заказчика (PDF)</h3>
    <label style="font-size:11px;color:#64748b;display:block;margin-bottom:3px;">Заголовок в шапке документа:</label>
    <input id="pdf-price-title" value="${savedTitle.replace(/"/g, '&quot;')}" placeholder="ПРАЙС-ЛИСТ НА РАБОТЫ И УСЛУГИ" style="margin-bottom:8px;">
    <p style="font-size:12px;color:#64748b;margin-bottom:8px;">Отметьте разделы, которые нужно включить в прайс:</p>
    <div class="row" style="gap:6px;margin-bottom:8px;">
      <button type="button" onclick="document.querySelectorAll('.pdf-price-cat-chk').forEach(c=>c.checked=true)" class="btn-sm" style="flex:1;margin:0;background:#e2e8f0;color:#1e293b;">Выбрать все</button>
      <button type="button" onclick="document.querySelectorAll('.pdf-price-cat-chk').forEach(c=>c.checked=false)" class="btn-sm" style="flex:1;margin:0;background:#e2e8f0;color:#1e293b;">Снять все</button>
    </div>
    <div style="max-height:42vh;overflow-y:auto;border-top:1px solid #e2e8f0;border-bottom:1px solid #e2e8f0;margin-bottom:10px;">
      ${catsHtml}
    </div>
              <div class="row" style="gap:6px;">
      <button type="button" onclick="exportClientPricePDF(true)" class="btn-green" title="Отправить прайс в мессенджер" style="width:46px;height:42px;padding:0;margin:0;flex-shrink:0;">${SHARE_SVG}</button>
      <button type="button" onclick="exportClientPricePDF(false)" class="btn-dark" style="flex:1;height:42px;margin:0;gap:6px;">${DL_SVG} <span>Скачать PDF</span></button>
      <button type="button" onclick="closeModal()" class="btn-red" style="width:auto;height:42px;padding:0 14px;margin:0;">Отмена</button>
    </div>
  `);
}

let _ruPdfFontB64 = null;
async function ensureRuPdfFont(doc) {
  if (!_ruPdfFontB64) {
    const res = await fetch('./Roboto-Regular.ttf');
    const buf = await res.arrayBuffer();
    const bytes = new Uint8Array(buf);
    let bin = '';
    for (let i = 0; i < bytes.length; i += 8192) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 8192));
    _ruPdfFontB64 = btoa(bin);
  }
  doc.addFileToVFS('Roboto.ttf', _ruPdfFontB64);
  doc.addFont('Roboto.ttf', 'Roboto', 'normal');
  doc.addFont('Roboto.ttf', 'Roboto', 'bold');
  doc.setFont('Roboto', 'normal');
}

async function exportClientPricePDF(shareMode = false) {
  const JsPDFCtor = (window.jspdf && window.jspdf.jsPDF) || window.jsPDF;
  if (!JsPDFCtor || typeof JsPDFCtor.API?.autoTable !== 'function') {
    return alert('Модуль таблиц PDF ещё загружается, обновите страницу и попробуйте снова');
  }
  const selectedCats = new Set(Array.from(document.querySelectorAll('.pdf-price-cat-chk:checked')).map(c => c.value));
  if (!selectedCats.size) return alert('Выберите хотя бы один раздел прайс-листа');

  const docTitle = (document.getElementById('pdf-price-title')?.value || '').trim() || 'ПРАЙС-ЛИСТ НА РАБОТЫ И УСЛУГИ';
  try { localStorage.setItem('portal_price_pdf_title', docTitle); } catch (e) {}

  const parsed = getPriceArraySafe()
    .map(w => ({ ...w, ...splitPriceCatAndName(w) }))
    .filter(x => selectedCats.has(x.cat));
  if (!parsed.length) return alert('В выбранных разделах нет позиций');

  closeModal();
  const doc = new JsPDFCtor({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  try { await ensureRuPdfFont(doc); } catch (e) { return alert('Не удалось загрузить шрифт для PDF: ' + e.message); }

  const cmp = typeof getCompanyProfile === 'function' ? getCompanyProfile() : {};
  let curY = 14;

  if (cmp.enabled && (cmp.name || cmp.phone || cmp.address || cmp.logo)) {
    if (cmp.logo) {
      try { doc.addImage(cmp.logo, 'PNG', 14, curY - 2, 26, 12, undefined, 'FAST'); } catch (e) {}
    }
    const textX = cmp.logo ? 196 : 14;
    const align = cmp.logo ? 'right' : 'left';
    doc.setFont('Roboto', 'bold'); doc.setFontSize(11); doc.setTextColor(15, 23, 42);
    if (cmp.name) { doc.text(cmp.name, textX, curY + 2, { align }); curY += 5; }
    doc.setFont('Roboto', 'normal'); doc.setFontSize(8.5); doc.setTextColor(71, 85, 105);
    const subLine = [cmp.phone ? `Тел.: ${cmp.phone}` : '', cmp.address || ''].filter(Boolean).join(' · ');
    if (subLine) { doc.text(subLine, textX, curY + 2, { align }); curY += 5; }
    curY = Math.max(curY + 2, cmp.logo ? 28 : curY + 2);
    doc.setDrawColor(15, 23, 42); doc.setLineWidth(0.5);
    doc.line(14, curY, 196, curY);
    curY += 7;
  }

  doc.setFont('Roboto', 'bold'); doc.setFontSize(15); doc.setTextColor(15, 23, 42);
  doc.text(docTitle, 14, curY);
  curY += 5.5;
  doc.setFont('Roboto', 'normal'); doc.setFontSize(8.5); doc.setTextColor(100, 116, 139);
  doc.text(`Актуален на ${new Date().toLocaleDateString('ru-RU')} · Указаны базовые расценки на работы без учёта стоимости материалов`, 14, curY);
  curY += 6;

  let rowNum = 1;
  for (const cat of Array.from(selectedCats)) {
    const items = parsed.filter(x => x.cat === cat);
    if (!items.length) continue;

    if (curY > 262) { doc.addPage(); curY = 14; }

    doc.setFillColor(241, 245, 249);
    doc.rect(14, curY, 182, 7.5, 'F');
    doc.setFillColor(15, 23, 42);
    doc.rect(14, curY, 1.4, 7.5, 'F');
    doc.setFont('Roboto', 'bold'); doc.setFontSize(10); doc.setTextColor(15, 23, 42);
    doc.text(cat, 18, curY + 5.2);
    curY += 7.5;

    const bodyRows = items.map(it => {
      const pr = Number(it.client_rate ?? it.client_price ?? it.rate_client ?? it.price ?? 0);
      const unitClean = String(it.unit || 'шт').replace(/\.$/, '');
      return [
        String(rowNum++),
        it.name,
        unitClean,
        pr > 0 ? pr.toLocaleString('ru-RU') : 'по договор.'
      ];
    });

    doc.autoTable({
      startY: curY,
      margin: { left: 14, right: 14, top: 14, bottom: 14 },
      head: [['№', 'Наименование работ', 'Ед. изм.', 'Цена, руб']],
      body: bodyRows,
      theme: 'grid',
      styles: {
        font: 'Roboto',
        fontSize: 8.8,
        cellPadding: 2.3,
        lineColor: 203,
        lineWidth: 0.2,
        textColor: 15,
        valign: 'middle'
      },
      headStyles: {
        fillColor: 226,
        textColor: 15,
        fontStyle: 'bold',
        halign: 'left'
      },
      alternateRowStyles: { fillColor: 250 },
      columnStyles: {
        0: { cellWidth: 11, halign: 'center' },
        1: { cellWidth: 'auto' },
        2: { cellWidth: 20, halign: 'center' },
        3: { cellWidth: 26, halign: 'right', fontStyle: 'bold' }
      },
      didParseCell(data) {
        if (data.section === 'head' && (data.column.index === 0 || data.column.index === 2)) data.cell.styles.halign = 'center';
        if (data.section === 'head' && data.column.index === 3) data.cell.styles.halign = 'right';
      }
    });

    curY = doc.lastAutoTable.finalY + 5;
  }

  const totalPages = doc.internal.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    doc.setFont('Roboto', 'normal'); doc.setFontSize(8); doc.setTextColor(148, 163, 184);
    doc.text(`Стр. ${p} из ${totalPages}`, 196, 290, { align: 'right' });
  }

  const cleanName = `Прайс_лист_${new Date().toISOString().slice(0, 10)}.pdf`;
  if (shareMode && navigator.share && navigator.canShare) {
    try {
      const pdfBlob = doc.output('blob');
      const pdfFile = new File([pdfBlob], cleanName, { type: 'application/pdf' });
      if (navigator.canShare({ files: [pdfFile] })) {
        await navigator.share({ files: [pdfFile], title: docTitle, text: 'Актуальный прайс-лист на работы' });
        return;
      }
    } catch (e) { if (e && e.name === 'AbortError') return; }
  }
  doc.save(cleanName);
}


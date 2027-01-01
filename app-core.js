const SB_URL = 'https://d5dnsqhfi4mvms5g04a6.z7jmlavt.apigw.yandexcloud.net';
const SB_KEY = 'sb_publishable_ROfy0OkzwSF-mA9xZEt0UQ_dZ0agsaQ';

let user = null, activeMod = null;
let emps = [], objs = [], wTypes = [], stages = [], stageItems = [], stagePays = [];
let wLogs = [], salPays = [], overheads = [];
let tools = [], cons = [], tLogs = [], objDocs = [];
function fmtDate(d) {
  if (!d) return '';
  const m = String(d).match(/(\d{4})-(\d{2})-(\d{2})/);
  return m ? `${m[3]}-${m[2]}-${m[1]}` : String(d);
}
async function forceAppUpdate() {
  try {
    if ('serviceWorker' in navigator) {
      const regs = await navigator.serviceWorker.getRegistrations();
      for (const r of regs) await r.unregister();
    }
    if ('caches' in window) {
      const keys = await caches.keys();
      for (const k of keys) await caches.delete(k);
    }
  } catch (e) {}
  const baseUrl = window.location.href.split('?')[0];
  window.location.replace(baseUrl + '?v=' + Date.now());
}
const svgBox = (inner, size = 15) => `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0;">${inner}</svg>`;

const TRASH_SVG = svgBox('<polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/><line x1="10" y1="11" x2="10" y2="17"/><line x1="14" y1="11" x2="14" y2="17"/>');
const EDIT_SVG = svgBox('<path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>');
const PHOTO_SVG = svgBox('<rect x="3" y="3" width="18" height="18" rx="2" ry="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/>');
const DOC_SVG = svgBox('<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/>');
const LINK_SVG = svgBox('<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>');
const CHECK_SVG = svgBox('<polyline points="20 6 9 17 4 12"/>');
const UNDO_SVG = svgBox('<polyline points="9 14 4 9 9 4"/><path d="M20 20v-7a4 4 0 0 0-4-4H4"/>');

const UI_SVG_PATHS = {
  '🧰': '<path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/>',
  '🛠️': '<path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/>',
  '🔧': '<path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/>',
  '🏗️': '<rect x="4" y="2" width="16" height="20" rx="2"/><path d="M9 22v-4h6v4"/><path d="M8 6h.01M16 6h.01M8 10h.01M16 10h.01M8 14h.01M16 14h.01"/>',
  '💰': '<rect x="2" y="5" width="20" height="14" rx="2"/><line x1="2" y1="10" x2="22" y2="10"/>',
  '💳': '<rect x="2" y="5" width="20" height="14" rx="2"/><line x1="2" y1="10" x2="22" y2="10"/>',
  '🧾': '<path d="M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1V2l-2 1-2-1-2 1-2-1-2 1-2-1-2 1Z"/><line x1="8" y1="8" x2="16" y2="8"/><line x1="8" y1="12" x2="16" y2="12"/><line x1="8" y1="16" x2="12" y2="16"/>',
  '📊': '<line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/>',
  '📈': '<polyline points="23 6 13.5 15.5 8.5 10.5 1 18"/><polyline points="17 6 23 6 23 12"/>',
  '📚': '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/>',
  '📦': '<path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/><polyline points="3.27 6.96 12 12.01 20.73 6.96"/><line x1="12" y1="22.08" x2="12" y2="12"/>',
  '🧱': '<rect x="3" y="3" width="18" height="18" rx="2"/><line x1="3" y1="9" x2="21" y2="9"/><line x1="3" y1="15" x2="21" y2="15"/><line x1="12" y1="3" x2="12" y2="9"/><line x1="8" y1="9" x2="8" y2="15"/><line x1="16" y1="9" x2="16" y2="15"/><line x1="12" y1="15" x2="12" y2="21"/>',
  '📜': '<circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>',
  '⏳': '<circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>',
  '💸': '<rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="2"/><path d="M6 12h.01M18 12h.01"/>',
  '💵': '<rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="2"/><path d="M6 12h.01M18 12h.01"/>',
  '👷': '<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
  '📑': '<line x1="8" y1="6" x2="21" y2="6"/><line x1="8" y1="12" x2="21" y2="12"/><line x1="8" y1="18" x2="21" y2="18"/><line x1="3" y1="6" x2="3.01" y2="6"/><line x1="3" y1="12" x2="3.01" y2="12"/><line x1="3" y1="18" x2="3.01" y2="18"/>',
  '⚙️': '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"/>',
  '🔄': '<polyline points="23 4 23 10 17 10"/><polyline points="1 20 1 14 7 14"/><path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15"/>',
  '🏠': '<path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/>',
  '📅': '<rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/>',
  '📷': '<path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/>',
  '📸': '<path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/>',
  '📄': '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/>',
  '📁': '<path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/>',
  '📂': '<path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/>',
  '📋': '<rect x="9" y="9" width="13" height="13" rx="2" ry="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
  '➡️': '<line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/>',
  '🛒': '<circle cx="9" cy="21" r="1"/><circle cx="20" cy="21" r="1"/><path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"/>',
  '🖨️': '<polyline points="6 9 6 2 18 2 18 9"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/>',
  '📍': '<path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/>',
  '💬': '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>',
  '⚠️': '<path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/>',
  '✅': '<path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/>',
  '🎯': '<circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/>',
  '📥': '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/>',
  '📤': '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/>',
  '🔍': '<circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>',
  '📁': '<path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/>',
  '📂': '<path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2v2"/><path d="M2 10h20l-2 9H4z"/>',
  '✍️': '<path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"/>',
  '🖼️': '<rect x="3" y="3" width="18" height="18" rx="2" ry="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/>',
  '☑️': '<polyline points="9 11 12 14 22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/>',
  '➕': '<line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>',
  '✏️': '<path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>',
  '↩️': '<polyline points="9 14 4 9 9 4"/><path d="M20 20v-7a4 4 0 0 0-4-4H4"/>'
};

function getEmpInitials(name) {
  const parts = String(name || '').trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return '??';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}

function getAllUnits() {
  const base = ['шт', 'м', 'кв.м', 'уп', 'компл', 'рул', 'бухт', 'точка', 'услуга', 'выезд', 'час', 'пролет', 'кг', 'л'];
  let custom = [];
  try { custom = JSON.parse(localStorage.getItem('portal_custom_units') || '[]'); } catch (e) {}
  return Array.from(new Set([...base, ...custom]));
}

function renderUnitOptions(selected = 'шт') {
  return getAllUnits().map(u => `<option value="${u}" ${u === selected ? 'selected' : ''}>${u}</option>`).join('');
}

function addNewUnitPrompt(selId) {
  const name = prompt('Введите новую единицу измерения (напр. бухта, точка, км):');
  if (!name || !name.trim()) return;
  const clean = name.trim();
  let custom = [];
  try { custom = JSON.parse(localStorage.getItem('portal_custom_units') || '[]'); } catch (e) {}
  if (!custom.includes(clean)) {
    custom.push(clean);
    localStorage.setItem('portal_custom_units', JSON.stringify(custom));
  }
  const sel = document.getElementById(selId);
  if (sel) sel.innerHTML = renderUnitOptions(clean);
}

function isDemoMode() {
  return localStorage.getItem('portal_demo_mode') === '1';
}

function getDemoDb(emptyStart = false) {
  try {
    const raw = localStorage.getItem('portal_demo_db');
    if (raw) return JSON.parse(raw);
  } catch (e) {}

  const today = new Date().toISOString().slice(0, 10);
  const initDb = emptyStart ? {
    employees: [{ id: 1, name: 'Руководитель (Тест)', role: 'admin', job_title: 'Руководитель', pin: '0000', salary_type: 'month', base_salary: 0 }],
    objects: [{ id: 1, name: 'Системный склад', address: '{"tools":true,"salary":true,"price":true,"overhead":true,"reports":true,"kpi":true,"receipts":true}' }],
    work_types: [], object_stages: [], stage_items: [], stage_payments: [],
    work_logs: [], salary_payments: [], overhead_expenses: [],
    tools: [], consumables: [], logs: [], object_docs: []
  } : {
    employees: [
      { id: 1, name: 'Руководитель (Тест)', role: 'admin', job_title: 'Руководитель', pin: '0000', salary_type: 'month', base_salary: 0 },
      { id: 2, name: 'Алексей Смирнов', role: 'worker', job_title: 'Монтажник', pin: '1111', salary_type: 'day', base_salary: 4500 },
      { id: 3, name: 'Дмитрий Волков', role: 'foreman', job_title: 'Прораб', pin: '2222', salary_type: 'month', base_salary: 80000 }
    ],
    objects: [
      { id: 1, name: 'Системный склад', address: '{"tools":true,"salary":true,"price":true,"overhead":true,"reports":true,"kpi":true,"receipts":true}' },
      { id: 2, name: 'ЖК Морской Квартал (Пример)', address: 'ул. Приморская, 14, кв. 42' }
    ],
    work_types: [
      { id: 1, category: 'Монтаж', name: 'Прокладка кабеля ВВГнг 3х2.5', unit: 'м', rate: 60, client_rate: 120 },
      { id: 2, category: 'Монтаж', name: 'Установка и расключение подрозетника', unit: 'шт', rate: 150, client_rate: 300 },
      { id: 3, category: 'Щитовое оборудование', name: 'Сборка и монтаж щита на 24 модуля', unit: 'шт', rate: 3500, client_rate: 7000 }
    ],
    object_stages: [
      { id: 1, object_id: 2, name: 'Этап 1: Черновой электромонтаж', status: 'work', created_at: today + 'T10:00:00' }
    ],
    stage_items: [
      { id: 1, stage_id: 1, estimate_type: 'fact', item_kind: 'work', name: 'Прокладка кабеля ВВГнг 3х2.5', unit: 'м', qty: 180, cost_price: 60, client_price: 120, created_at: today + 'T11:00:00' },
      { id: 2, stage_id: 1, estimate_type: 'fact', item_kind: 'work', name: 'Установка и расключение подрозетника', unit: 'шт', qty: 24, cost_price: 150, client_price: 300, created_at: today + 'T11:05:00' },
      { id: 3, stage_id: 1, estimate_type: 'fact', item_kind: 'mat', name: 'Кабель ВВГнг-LS 3х2.5 (ГОСТ)', unit: 'м', qty: 200, cost_price: 95, client_price: 115, created_at: today + 'T11:10:00' }
    ],
    stage_payments: [
      { id: 1, object_id: 2, stage_id: 1, amount: 30000, pay_date: today, comment: 'Аванс на материалы и старт работ', created_at: today + 'T12:00:00' }
    ],
    work_logs: [
      { id: 1, employee_id: 2, object_id: 2, stage_id: 1, work_name: 'Смена (оклад за день)', unit: 'смена', qty: 1, rate: 4500, total: 4500, status: 'approved', comment: 'Даты: ' + today, created_at: today + 'T18:00:00' }
    ],
    salary_payments: [],
    overhead_expenses: [
      { id: 1, category: 'ГСМ и транспорт', amount: 2500, expense_date: today, comment: 'Доставка материала на объект', created_at: today + 'T13:00:00' }
    ],
    tools: [
      { id: 1, inv_number: '001', name: 'Перфоратор Bosch GBH 2-26', status: 'work', object_id: 2, holder_id: 2, price: 18500, purchase_date: today }
    ],
    consumables: [
      { id: 1, name: 'Кабель ВВГнг-LS 3х2.5 (бухта)', unit: 'м', qty: 300, price: 95 },
      { id: 2, name: 'Автомат 1П 16А ABB', unit: 'шт', qty: 20, price: 380 }
    ],
    logs: [],
    object_docs: []
  };
  localStorage.setItem('portal_demo_db', JSON.stringify(initDb));
  return initDb;
}

function saveDemoDb(db) {
  try { localStorage.setItem('portal_demo_db', JSON.stringify(db)); } catch (e) {}
}

async function startDemoMode() {
  localStorage.setItem('portal_demo_mode', '1');
  const db = getDemoDb(false);
  saveSession(db.employees[0]);
  await refresh();
  openHub();
  document.getElementById('login-screen')?.classList.add('hidden');
}

async function resetDemoMode(emptyStart = true) {
  const msg = emptyStart
    ? 'Очистить все примеры и начать с абсолютно чистого листа?'
    : 'Загрузить стартовый пример с готовым объектом и сметой?';
  if (!(await uiConfirm(msg))) return;
  localStorage.removeItem('portal_demo_db');
  const db = getDemoDb(emptyStart);
  saveSession(db.employees[0]);
  await refresh();
  openHub();
}

function exitDemoMode() {
  localStorage.removeItem('portal_demo_mode');
  localStorage.removeItem('portal_demo_db');
  logout();
}

async function api(path, method = 'GET', body = null, attempt = 1) {
  if (isDemoMode()) {
    const db = getDemoDb();
    const [tbl, qs] = String(path).replace(/^\/+/, '').split('?');
    if (!db[tbl]) db[tbl] = [];
    const rows = db[tbl];
    const params = new URLSearchParams(qs || '');
    let filterId = null;
    params.forEach((v, k) => { if (k === 'id' && v.startsWith('eq.')) filterId = Number(v.slice(3)); });

    if (method === 'GET') {
      return filterId !== null ? rows.filter(r => Number(r.id) === filterId) : [...rows];
    }
    if (method === 'POST') {
      const items = Array.isArray(body) ? body : [body];
      const created = items.map((it, idx) => {
        const nextId = rows.reduce((m, r) => Math.max(m, Number(r.id) || 0), 0) + 1 + idx;
        const rec = { id: nextId, created_at: new Date().toISOString(), ...it };
        rows.unshift(rec);
        return rec;
      });
      saveDemoDb(db);
      return created;
    }
    if (method === 'PATCH') {
      rows.forEach(r => { if (filterId === null || Number(r.id) === filterId) Object.assign(r, body); });
      saveDemoDb(db);
      return rows.filter(r => filterId === null || Number(r.id) === filterId);
    }
    if (method === 'DELETE') {
      db[tbl] = filterId === null ? [] : rows.filter(r => Number(r.id) !== filterId);
      saveDemoDb(db);
      return [];
    }
    return [];
  }

  const headers = { apikey: SB_KEY, 'Content-Type': 'application/json', Prefer: 'return=representation' };
  headers.Authorization = 'Bearer ' + SB_KEY;
  const opts = { method, headers };
  if (body) opts.body = JSON.stringify(body);
  try {
    const cleanPath = String(path).replace(/^\/+/, '');
    const res = await fetch(`${SB_URL}/rest/v1/${cleanPath}`, opts);
    const txt = await res.text();
    if (!res.ok) throw new Error(`${res.status}: ${txt}`);
    return txt ? JSON.parse(txt) : null;
  } catch (e) {
    if (attempt < 3 && String(e.message).includes('Failed to fetch')) {
      await new Promise(r => setTimeout(r, 1200));
      return api(path, method, body, attempt + 1);
    }
    throw e;
  }
}

function roleName(r) { return r === 'admin' ? 'Руководитель' : r === 'foreman' ? 'Прораб' : r === 'office' ? 'Офис / АУП' : 'Монтажник'; }

function saveSession(u) {
  user = u;
  try { localStorage.setItem('portal_user_id', String(u.id)); } catch (e) {}
}

function clearSession() {
  user = null;
  try { localStorage.removeItem('portal_user_id'); } catch (e) {}
}

function renderLoginUsers() {
  const sel = document.getElementById('login-emp-sel');
  if (!sel) return;
  sel.innerHTML = emps.filter(e => e.role !== 'office').map(e => `<option value="${e.id}">${e.name} (${roleName(e.role)})</option>`).join('');

  const loginScreen = document.getElementById('login-screen');
  if (loginScreen && !document.getElementById('btn-start-demo')) {
    const card = loginScreen.querySelector('.card') || loginScreen;
    const demoBtn = document.createElement('button');
    demoBtn.id = 'btn-start-demo';
    demoBtn.type = 'button';
    demoBtn.className = 'btn-amber';
    demoBtn.style.cssText = 'width:100%;margin-top:10px;';
    demoBtn.textContent = '🧪 Демо-режим (тест с чистого листа)';
    demoBtn.onclick = startDemoMode;
    card.appendChild(demoBtn);
  }
}

async function login() {
  const sel = document.getElementById('login-emp-sel');
  const err = document.getElementById('login-err');
  err.textContent = '';
  if (!sel || !sel.value) { err.textContent = 'Выберите сотрудника из списка'; return; }
  try {
    const found = emps.find(e => Number(e.id) === Number(sel.value));
    if (!found) { err.textContent = 'Сотрудник не найден'; return; }
    saveSession(found);
    await refresh();
    openHub();
    document.getElementById('login-screen').classList.add('hidden');
  } catch (e) {
    clearSession();
    document.getElementById('login-screen').classList.remove('hidden');
    err.textContent = 'Ошибка входа: ' + e.message;
  }
}

function logout() {
  localStorage.removeItem('portal_demo_mode');
  clearSession();
  activeMod = null;
  if (typeof stopCam === 'function') stopCam();
  if (typeof stopReceiptCam === 'function') stopReceiptCam();
  document.querySelectorAll('[id^="mod-"], nav, #hub-screen').forEach(el => el.classList.add('hidden'));
  document.getElementById('login-screen').classList.remove('hidden');
  initLoginScreen();
}

function updateAppBadges() {
  if (!user) return;
  const isAdmin = user.role === 'admin', isForeman = user.role === 'foreman', isWorker = user.role === 'worker';
  const canApprove = typeof getEmpPerms === 'function' ? !!getEmpPerms(user).approve : (isAdmin || isForeman);

  const pendWorks = canApprove ? (wLogs || []).filter(w => w.status === 'pending').length : 0;
  const pendReceipts = canApprove ? (tLogs || []).filter(l => l.action === 'Подотчётный чек' && String(l.comment || '').startsWith('[ОЖИДАЕТ]')).length : 0;
  const rejWorks = isWorker ? (wLogs || []).filter(w => Number(w.employee_id) === Number(user.id) && w.status === 'rejected').length : 0;

  const jourBadgeCnt = pendWorks + rejWorks;
  const salBadgeCnt = isWorker ? 0 : pendReceipts;
  const totalBadgeCnt = jourBadgeCnt + salBadgeCnt;

  try {
    if ('setAppBadge' in navigator) {
      if (totalBadgeCnt > 0) navigator.setAppBadge(totalBadgeCnt).catch(() => {});
      else navigator.clearAppBadge().catch(() => {});
    }
  } catch (e) {}

  const applyHubBadge = (btnId, cnt) => {
    const btn = document.getElementById(btnId);
    if (!btn) return;
    btn.style.position = 'relative';
    let b = btn.querySelector('.hub-act-badge');
    if (cnt > 0) {
      if (!b) {
        b = document.createElement('span');
        b.className = 'hub-act-badge';
        b.style.cssText = 'position:absolute;top:10px;right:10px;background:#e11d48;color:#fff;font-size:11px;font-weight:700;min-width:20px;height:20px;padding:0 6px;border-radius:999px;display:flex;align-items:center;justify-content:center;box-shadow:0 2px 6px rgba(225,29,72,.35);';
        btn.appendChild(b);
      }
      b.textContent = cnt;
    } else if (b) {
      b.remove();
    }
  };

  applyHubBadge('hub-journal-btn', jourBadgeCnt);
  applyHubBadge('hub-salary-btn', salBadgeCnt);
  applyHubBadge('hub-tools-btn', 0);
}

async function refresh() {
  const prevScroll = window.scrollY || 0;
  const [e, o, wt, st] = await Promise.all([
    api('employees?order=name.asc'),
    api('objects?order=id.desc'),
    api('work_types?order=id.asc'),
    api('object_stages?order=id.asc')
  ]);
  const [si, sp, wl, sal] = await Promise.all([
    api('stage_items?order=id.asc'),
    api('stage_payments?order=id.desc'),
    api('work_logs?order=created_at.desc'),
    api('salary_payments?order=created_at.desc')
  ]);
  const [oh, tl, cn, tlg, docs] = await Promise.all([
    api('overhead_expenses?order=expense_date.desc,id.desc'),
    api('tools?select=id,name,inv_number,serial_number,purchase_date,price,status,object_id,holder_id&order=id.desc').catch(() => api('tools?order=id.desc')),
    api('consumables?order=id.asc'),
    api('logs?order=created_at.desc&limit=80'),
    api('object_docs?select=id,object_id,title,created_at&order=id.desc').catch(() => [])
  ]);
  emps = e || []; objs = o || []; wTypes = wt || [];
  stages = st || []; stageItems = si || []; stagePays = sp || [];
  wLogs = wl || []; salPays = sal || []; overheads = oh || [];
  tools = tl || []; cons = cn || []; tLogs = tlg || []; objDocs = docs || [];
  if (user) {
    const fresh = emps.find(x => x.id === user.id);
    if (fresh) saveSession(fresh);
  }
  updateAppBadges();
  renderActiveView();
  if (prevScroll > 0) requestAnimationFrame(() => window.scrollTo(0, prevScroll));
}

let hubPeriod = 'month';

function setHubPeriod(p) {
  hubPeriod = p;
  openHub();
}
const DEFAULT_FEATURES = { tools: false, salary: false, price: false, overhead: false, reports: false, kpi: false, receipts: false, prelim: false };

function getSysConfigObj() {
  const sysObj = objs.find(o => Number(o.id) === 1);
  if (sysObj && sysObj.address && sysObj.address.startsWith('{')) {
    try { return JSON.parse(sysObj.address); } catch (e) {}
  }
  return {};
}

function getFeatures() {
  const parsed = getSysConfigObj();
  if (Object.keys(parsed).length > 0) {
    const hasPrelimItems = typeof stageItems !== 'undefined' && Array.isArray(stageItems) && stageItems.some(i => i.estimate_type === 'prelim');
    return {
      ...DEFAULT_FEATURES,
      ...(parsed.prelim === undefined && hasPrelimItems ? { prelim: true } : {}),
      ...parsed
    };
  }
  if (objs.length > 2 || tools.length > 0 || emps.length > 1) {
    return { tools: true, salary: true, price: true, overhead: true, reports: true, kpi: true, receipts: false, prelim: true };
  }
  return { ...DEFAULT_FEATURES };
}

async function saveFeatures(cfg) {
  const sysObj = objs.find(o => Number(o.id) === 1);
  const raw = JSON.stringify(cfg);
  if (sysObj) {
    sysObj.address = raw;
    await api('objects?id=eq.1', 'PATCH', { address: raw });
  }
  openHub();
}

async function setFeaturePreset(isFull) {
  const prev = getFeatures();
  const cfg = { ...prev, tools: isFull, salary: isFull, price: isFull, overhead: isFull, reports: isFull, kpi: isFull };
  await saveFeatures(cfg);
  openFeaturesModal();
}

async function toggleFeature(key, val) {
  const cfg = getFeatures();
  if (key === 'finance_all') {
    cfg.kpi = !!val;
    cfg.overhead = !!val;
    cfg.reports = !!val;
  } else {
    cfg[key] = !!val;
  }
  await saveFeatures(cfg);
}
function getCompanyProfile() {
  const sysCfg = getSysConfigObj();
  let local = {};
  try { local = JSON.parse(localStorage.getItem('portal_company_profile') || '{}'); } catch (e) {}
  return {
    enabled: true,
    name: '',
    phone: '',
    address: '',
    logo: '',
    ...local,
    ...(sysCfg.company_profile || {})
  };
}

let _cmpSaveTimer = null;
function saveCompanyProfileData() {
  const prev = getCompanyProfile();
  const next = {
    enabled: !!document.getElementById('cmp-pdf-en')?.checked,
    name: (document.getElementById('cmp-name')?.value || '').trim(),
    phone: (document.getElementById('cmp-phone')?.value || '').trim(),
    address: (document.getElementById('cmp-addr')?.value || '').trim(),
    logo: prev.logo || ''
  };
  try { localStorage.setItem('portal_company_profile', JSON.stringify(next)); } catch (e) {}
  clearTimeout(_cmpSaveTimer);
  _cmpSaveTimer = setTimeout(async () => {
    const cfg = getFeatures();
    cfg.company_profile = next;
    const sysObj = objs.find(o => Number(o.id) === 1);
    const raw = JSON.stringify(cfg);
    if (sysObj) {
      sysObj.address = raw;
      await api('objects?id=eq.1', 'PATCH', { address: raw }).catch(() => {});
    }
  }, 500);
}

function onCompanyLogoUpload(inp) {
  const file = inp?.files?.[0];
  if (!file) return;
  const img = new Image();
  img.onload = async () => {
    const scale = Math.min(1, 220 / Math.max(img.width, img.height));
    const c = document.createElement('canvas');
    c.width = Math.round(img.width * scale);
    c.height = Math.round(img.height * scale);
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    const dataUrl = c.toDataURL('image/png');
    const cur = getCompanyProfile();
    cur.logo = dataUrl;
    try { localStorage.setItem('portal_company_profile', JSON.stringify(cur)); } catch (e) {}
    const cfg = getFeatures();
    cfg.company_profile = cur;
    await saveFeatures(cfg);
    openFeaturesModal();
  };
  img.src = URL.createObjectURL(file);
}

async function removeCompanyLogo() {
  const cur = getCompanyProfile();
  cur.logo = '';
  try { localStorage.setItem('portal_company_profile', JSON.stringify(cur)); } catch (e) {}
  const cfg = getFeatures();
  cfg.company_profile = cur;
  await saveFeatures(cfg);
  openFeaturesModal();
}

function buildPdfCompanyHeader() {
  const c = getCompanyProfile();
  if (!c.enabled || (!c.name && !c.phone && !c.address && !c.logo)) return '';
  const logoHtml = c.logo ? `<img src="${c.logo}" style="max-height:54px;max-width:160px;object-fit:contain;display:block;">` : '';
  const infoHtml = `
    <div style="text-align:${c.logo ? 'right' : 'left'};font-size:11px;line-height:1.4;color:#334155;">
      ${c.name ? `<div style="font-size:14px;font-weight:700;color:#0f172a;">${c.name}</div>` : ''}
      ${c.phone ? `<div>Тел.: <strong>${c.phone}</strong></div>` : ''}
      ${c.address ? `<div>${c.address}</div>` : ''}
    </div>`;
  return `<div style="display:flex;justify-content:space-between;align-items:center;gap:12px;padding-bottom:10px;margin-bottom:12px;border-bottom:2px solid #0f172a;">
    ${logoHtml ? `<div>${logoHtml}</div>` : ''}
    <div style="flex:1;">${infoHtml}</div>
  </div>`;
}

function downloadUnifiedExcelTemplate() {
  if (typeof XLSX === 'undefined') return alert('Excel библиотека не загружена');
  const wb = XLSX.utils.book_new();
  const wsPrice = XLSX.utils.aoa_to_sheet([
    ['Категория', 'Наименование', 'Ед. изм.', 'ЗП работнику', 'Цена клиенту'],
    ['Монтаж', 'Прокладка кабеля ВВГнг 3х2.5', 'м', 60, 120]
  ]);
  const wsStock = XLSX.utils.aoa_to_sheet([
    ['Наименование', 'Ед. изм.', 'Количество', 'Цена за 1 ед.'],
    ['Кабель ВВГнг-LS 3х2.5 (ГОСТ)', 'м', 200, 95]
  ]);
  const wsEmps = XLSX.utils.aoa_to_sheet([
    ['ФИО', 'Должность', 'Оклад или ставка за смену', 'Тип оплаты (месяц / смена)'],
    ['Иванов Иван', 'Монтажник', 4500, 'смена']
  ]);
  XLSX.utils.book_append_sheet(wb, wsPrice, 'Прайс');
  XLSX.utils.book_append_sheet(wb, wsStock, 'Склад');
  XLSX.utils.book_append_sheet(wb, wsEmps, 'Сотрудники');
  XLSX.writeFile(wb, 'Шаблон_импорта_Портал_бригады.xlsx');
}

async function importUnifiedExcel(inp) {
  const file = inp?.files?.[0];
  if (!file || typeof XLSX === 'undefined') return;
  try {
    const buf = await file.arrayBuffer();
    const wb = XLSX.read(buf, { type: 'array' });
    const parseNum = v => Number(String(v || '0').replace(/\s+/g, '').replace(',', '.').replace(/[^\d.]/g, '')) || 0;
    let cntPrice = 0, cntStock = 0, cntEmps = 0;

    for (const sName of wb.SheetNames) {
      const low = sName.toLowerCase();
      const rows = XLSX.utils.sheet_to_json(wb.Sheets[sName], { header: 1 });
      if (rows.length <= 1) continue;

      if (low.includes('прайс') || low.includes('работ') || wb.SheetNames.length === 1) {
        const toAdd = [];
        for (let i = 1; i < rows.length; i++) {
          const r = rows[i]; if (!r || !r.length) continue;
          const cat = String(r[0] || 'Общие работы').trim() || 'Общие работы';
          const name = String(r[1] || '').trim();
          if (!name || name.toLowerCase().includes('итого')) continue;
          if (wTypes.some(w => w.name.trim().toLowerCase() === name.toLowerCase())) continue;
          toAdd.push({ category: cat, name, unit: String(r[2] || 'шт').trim() || 'шт', rate: parseNum(r[3]), client_rate: parseNum(r[4]) || parseNum(r[3]) });
        }
        if (toAdd.length) { await api('work_types', 'POST', toAdd); cntPrice += toAdd.length; }
      } else if (low.includes('склад') || low.includes('матер') || low.includes('расход')) {
        const toAdd = [];
        for (let i = 1; i < rows.length; i++) {
          const r = rows[i]; if (!r || !r.length) continue;
          const name = String(r[0] || '').trim();
          if (!name || name.toLowerCase().includes('итого')) continue;
          const unit = String(r[1] || 'шт').trim() || 'шт';
          const qty = parseNum(r[2]), price = parseNum(r[3]);
          const ex = cons.find(c => c.name.trim().toLowerCase() === name.toLowerCase());
          if (ex) { await api('consumables?id=eq.' + ex.id, 'PATCH', { qty: Number(ex.qty || 0) + qty, price: price || ex.price }); cntStock++; }
          else toAdd.push({ name, unit, qty, price });
        }
        if (toAdd.length) { await api('consumables', 'POST', toAdd); cntStock += toAdd.length; }
      } else if (low.includes('сотруд') || low.includes('бригад')) {
        const toAdd = [];
        for (let i = 1; i < rows.length; i++) {
          const r = rows[i]; if (!r || !r.length) continue;
          const name = String(r[0] || '').trim();
          if (!name || emps.some(e => e.name.trim().toLowerCase() === name.toLowerCase())) continue;
          const job = String(r[1] || 'Монтажник').trim() || 'Монтажник';
          const sal = parseNum(r[2]);
          const tRaw = String(r[3] || '').toLowerCase();
          const sType = tRaw.includes('мес') ? 'month' : (tRaw.includes('смен') || tRaw.includes('дн') ? 'day' : (sal > 15000 ? 'month' : 'day'));
          toAdd.push({ name, role: job.toLowerCase().includes('прораб') ? 'foreman' : 'worker', job_title: job, pin: '1111', salary_type: sType, base_salary: sal });
        }
        if (toAdd.length) { await api('employees', 'POST', toAdd); cntEmps += toAdd.length; }
      }
    }
    inp.value = '';
    closeModal();
    await refresh();
    alert(`✅ Импорт завершён!\nПрайс: +${cntPrice} поз.\nСклад: +${cntStock} поз.\nСотрудники: +${cntEmps} чел.`);
  } catch (e) { alert('Ошибка чтения Excel: ' + e.message); }
}

function openFeaturesModal() {
  const f = getFeatures();
  const c = getCompanyProfile();
  const finChecked = !!(f.kpi || f.overhead || f.reports);
  const row = (key, title, desc, checked) => `<label class="list-row" style="cursor:pointer;gap:10px;padding:9px 2px;">
    <div style="flex:1;min-width:0;"><strong>${title}</strong><br><small style="color:#64748b;">${desc}</small></div>
    <input type="checkbox" ${checked ? 'checked' : ''} onchange="toggleFeature('${key}', this.checked)" style="width:20px;height:20px;margin:0;accent-color:#059669;">
  </label>`;

  openModal(`<h3>⚙️ Настройки приложения</h3>
    <div style="border-top:1px solid #e2e8f0;margin-bottom:10px;">
      ${row('prelim', 'Предварительное КП (два режима сметы)', 'Разделение этапа на КП (предвар.) и Отчёт (факт)', !!f.prelim)}
      ${row('shift_vols', 'Объёмы работ при подаче смены', 'Кнопка указания выполненных работ внутри окладной смены', !!f.shift_vols)}
      ${row('tools', 'Склад и инструмент', 'Учёт остатков, инструмента и QR-сканер', f.tools)}
      ${row('salary', 'Бригада, табель и ЗП', 'Сотрудники, смены и выплаты', f.salary)}
      ${row('receipts', 'Подотчёт и чеки сотрудников', 'Реестр чеков на возмещение в модуле ЗП', !!f.receipts)}
      ${row('price', 'Прайс-лист работ', 'Справочник расценок для сметы', f.price)}
      ${row('finance_all', 'Финансы, накладные и отчёты', 'Накладные расходы и сводная аналитика', finChecked)}
      ${row('bonus_reserve', 'Индикатор эффективности бригады', 'Сравнение сметной ЗП с выплаченными окладами', !!f.bonus_reserve)}
    </div>

    <div style="background:#f8fafc;border:1px solid #cbd5e1;border-radius:12px;padding:10px;margin-bottom:10px;">
      <strong style="font-size:13px;color:#0f172a;display:block;margin-bottom:6px;">📥 Перенос данных из Excel (единый шаблон)</strong>
      <div class="row" style="gap:6px;">
        <button type="button" onclick="downloadUnifiedExcelTemplate()" class="btn-sm btn-amber" style="flex:1;margin:0;">📥 Скачать шаблон</button>
        <label class="btn-sm btn-green" style="flex:1;margin:0;text-align:center;cursor:pointer;">📤 Загрузить Excel<input type="file" accept=".xlsx,.xls" onchange="importUnifiedExcel(this)" class="hidden"></label>
      </div>
    </div>

    <div style="background:#f8fafc;border:1px solid #cbd5e1;border-radius:12px;padding:10px;margin-bottom:10px;">
      <div class="row" style="justify-content:space-between;align-items:center;margin-bottom:6px;">
        <strong style="font-size:13px;color:#0f172a;">🏢 Шапка компании в PDF (КП и Отчёты)</strong>
        <input type="checkbox" id="cmp-pdf-en" ${c.enabled ? 'checked' : ''} onchange="saveCompanyProfileData()" style="width:18px;height:18px;margin:0;accent-color:#059669;">
      </div>
      <input id="cmp-name" value="${String(c.name || '').replace(/"/g, '&quot;')}" oninput="saveCompanyProfileData()" placeholder="Название компании или ИП" style="margin:4px 0;">
      <div class="row" style="gap:6px;margin:4px 0;">
        <input id="cmp-phone" value="${String(c.phone || '').replace(/"/g, '&quot;')}" oninput="saveCompanyProfileData()" placeholder="Телефон" style="margin:0;flex:1;">
        <input id="cmp-addr" value="${String(c.address || '').replace(/"/g, '&quot;')}" oninput="saveCompanyProfileData()" placeholder="Город / Адрес / Сайт" style="margin:0;flex:1.2;">
      </div>
      <div class="row" style="gap:6px;margin-top:6px;align-items:center;">
        ${c.logo ? `<img src="${c.logo}" style="height:34px;max-width:90px;object-fit:contain;border:1px solid #cbd5e1;border-radius:6px;background:#fff;padding:2px;">` : ''}
        <label class="btn-sm btn-dark" style="cursor:pointer;margin:0;flex:1;text-align:center;">${c.logo ? 'Заменить логотип' : 'Загрузить логотип'}<input type="file" accept="image/*" class="hidden" onchange="onCompanyLogoUpload(this)"></label>
        ${c.logo ? `<button type="button" onclick="removeCompanyLogo()" class="btn-sm btn-red" style="width:auto;margin:0;padding:7px 10px;">✕</button>` : ''}
      </div>
    </div>

    <button type="button" onclick="saveCompanyProfileData();closeModal()" class="btn-dark">Готово</button>`);
}

function getHubGoalConfig() {
  const sysCfg = getSysConfigObj();
  const y = new Date().getFullYear();
  const amount = Number(sysCfg.goal_amount || sysCfg.month_plan || localStorage.getItem('portal_month_plan') || 500000);
  const from = sysCfg.goal_from || localStorage.getItem('portal_goal_from') || `${y}-01-01`;
  const to = sysCfg.goal_to || localStorage.getItem('portal_goal_to') || `${y}-12-31`;
  return { amount, from, to };
}

function editHubPlanModal() {
  const g = getHubGoalConfig();
  openModal(`<h3>🎯 Цель чистой прибыли</h3>
    <label style="font-size:12px;color:#64748b;display:block;margin-bottom:3px;">Целевая сумма прибыли за период, ₽:</label>
    <input id="hub-plan-inp" type="number" step="any" value="${g.amount}" placeholder="Напр. 3000000" style="font-size:16px;font-weight:700;margin-bottom:8px;">
    <div class="row" style="gap:6px;margin-bottom:8px;">
      <div style="flex:1;"><small style="color:#64748b;font-size:11px;display:block;margin-bottom:2px;">Дата начала:</small><input id="hub-goal-from" type="date" value="${g.from}" style="margin:0;"></div>
      <div style="flex:1;"><small style="color:#64748b;font-size:11px;display:block;margin-bottom:2px;">Дата окончания:</small><input id="hub-goal-to" type="date" value="${g.to}" style="margin:0;"></div>
    </div>
    <div class="row" style="margin-top:8px;">
      <button type="button" onclick="saveHubPlanFromModal()" class="btn-green">Сохранить</button>
      <button type="button" onclick="closeModal()" class="btn-red">Отмена</button>
    </div>`);
  setTimeout(() => document.getElementById('hub-plan-inp')?.select(), 50);
}

async function saveHubPlanFromModal() {
  const num = Math.max(0, Number(document.getElementById('hub-plan-inp')?.value) || 0);
  const from = document.getElementById('hub-goal-from')?.value || `${new Date().getFullYear()}-01-01`;
  const to = document.getElementById('hub-goal-to')?.value || `${new Date().getFullYear()}-12-31`;
  try {
    localStorage.setItem('portal_month_plan', String(num));
    localStorage.setItem('portal_goal_from', from);
    localStorage.setItem('portal_goal_to', to);
  } catch (e) {}
  const cfg = getFeatures();
  cfg.goal_amount = num;
  cfg.goal_from = from;
  cfg.goal_to = to;
  closeModal();
  await saveFeatures(cfg);
}

function openHub() {
  activeMod = null;
  if (typeof stopCam === 'function') stopCam();
  if (typeof stopReceiptCam === 'function') stopReceiptCam();
  document.querySelectorAll('[id^="mod-"], nav').forEach(el => el.classList.add('hidden'));
  document.getElementById('hub-screen').classList.remove('hidden');
  const uPerms = typeof getEmpPerms === 'function' ? getEmpPerms(user) : {};
  const feat = getFeatures();
  const isAdmin = user.role === 'admin', isForeman = user.role === 'foreman', isWorker = user.role === 'worker';

  const hubHdrCard = document.querySelector('#hub-screen > .card:first-child');
  let demoBar = document.getElementById('hub-demo-banner');
if (isDemoMode()) {
  if (!demoBar && hubHdrCard) {
    demoBar = document.createElement('div');
    demoBar.id = 'hub-demo-banner';
    hubHdrCard.parentNode.insertBefore(demoBar, hubHdrCard.nextSibling);
  }
              if (demoBar) {
        const r = user?.role || 'admin';
        const rBtn = (rl, lbl) => `<button type="button" onclick="setDemoRole('${rl}')" class="btn-sm" style="width:auto;margin:0;padding:4px 8px;font-size:11px;background:${r === rl ? '#0f172a' : '#fff'};color:${r === rl ? '#fff' : '#78350f'};border:1px solid #f59e0b;">${lbl}</button>`;
        demoBar.innerHTML = `<div class="card" style="background:#fef3c7;border:1px solid #fcd34d;padding:8px 10px;">
          <div class="row" style="justify-content:space-between;align-items:center;gap:6px;margin-bottom:6px;">
            <div style="font-size:12px;color:#92400e;"><strong>🧪 Демо-режим</strong></div>
            <div class="row" style="gap:4px;">
              <button type="button" onclick="resetDemoMode(true)" class="btn-sm btn-red" style="width:auto;margin:0;padding:4px 8px;font-size:11px;">С нуля</button>
              <button type="button" onclick="resetDemoMode(false)" class="btn-sm btn-amber" style="width:auto;margin:0;padding:4px 8px;font-size:11px;">Пример</button>
            </div>
          </div>
          <div class="row" style="gap:4px;flex-wrap:wrap;align-items:center;">
            <span style="font-size:11px;color:#92400e;font-weight:600;">Роль:</span>
            ${rBtn('admin', '👑 Руководитель')}
            ${rBtn('foreman', '👷 Прораб')}
            ${rBtn('worker', '🛠️ Монтажник')}
          </div>
        </div>`;
      }

} else if (demoBar) demoBar.remove();
  if (hubHdrCard) {
    const topRow = hubHdrCard.querySelector('.row');
    if (topRow) {
      topRow.style.cssText = 'display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:8px;';
      topRow.innerHTML = `
        <div style="min-width:0;flex:1;">
          <div id="hub-user" style="font-size:18px;font-weight:700;color:#ffffff;line-height:1.2;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${user.name}</div>
          <div id="hub-role" style="font-size:12px;color:#94a3b8;margin-top:2px;">${user.job_title || roleName(user.role)}</div>
        </div>
        <div class="row" style="gap:6px;flex-shrink:0;">
          <button type="button" onclick="openHelpModal('hub')" class="hdr-btn" style="padding:7px 10px;font-weight:700;" title="Быстрый старт">?</button>
          ${isAdmin ? `<button type="button" onclick="openFeaturesModal()" class="hdr-btn" title="Настройки модулей">⚙️</button>` : ''}
          <button type="button" onclick="forceAppUpdate()" class="hdr-btn" title="Обновить приложение">🔄</button>
          <button type="button" onclick="logout()" class="hdr-btn hdr-btn-danger">Выйти</button>
        </div>`;
    }
  }

  document.getElementById('hub-tools-btn')?.classList.toggle('hidden', uPerms.tools === false || !feat.tools);
  const alertEl = document.getElementById('hub-worker-alert');
  if (alertEl) {
    const rejCnt = isWorker ? wLogs.filter(w => Number(w.employee_id) === Number(user.id) && w.status === 'rejected').length : 0;
    alertEl.innerHTML = rejCnt > 0
      ? `<div onclick="openModule('salary');showSalTab('journal')" class="card" style="background:#fef2f2;border:1px solid #fecaca;color:#b91c1c;padding:10px 12px;cursor:pointer;margin-bottom:8px;">
          <strong>⚠️ Отчёт возвращён на корректировку (${rejCnt} поз.)</strong><br>
          <small style="color:#991b1b;">Нажмите сюда, чтобы открыть журнал и исправить ➔</small>
        </div>`
      : '';
  }

  document.getElementById('hub-proj-btn')?.classList.toggle('hidden', isWorker);
  document.getElementById('hub-journal-btn')?.classList.toggle('hidden', !feat.salary);
  const jLbl = document.getElementById('hub-journal-lbl');
  if (jLbl) jLbl.textContent = isWorker ? 'Мои работы и ЗП' : 'Работы';
  document.getElementById('hub-salary-btn')?.classList.toggle('hidden', !feat.salary || (!isAdmin && !isForeman));
  document.getElementById('hub-overhead-btn')?.classList.toggle('hidden', !isAdmin || !feat.overhead);
  document.getElementById('hub-reports-btn')?.classList.toggle('hidden', !isAdmin || !feat.reports);
  document.getElementById('hub-emps-btn')?.classList.toggle('hidden', !isAdmin || !feat.salary);
  document.getElementById('hub-price-btn')?.classList.toggle('hidden', !isAdmin || !feat.price);

  const realObjsCount = objs.filter(x => Number(x.id) !== 1).length;
  let onbBox = document.getElementById('hub-onboarding-card');
  if (isAdmin && realObjsCount === 0) {
    if (!onbBox) {
      onbBox = document.createElement('div');
      onbBox.id = 'hub-onboarding-card';
      hubHdrCard?.parentNode?.insertBefore(onbBox, hubHdrCard.nextSibling);
    }
    const step1Done = wTypes.length > 0;
    const step2Done = emps.length > 1;
    onbBox.innerHTML = `<div class="card" style="background:#eff6ff;border:1px solid #bfdbfe;">
      <strong style="font-size:14px;color:#1e3a8a;display:block;margin-bottom:6px;">🚀 Быстрый старт за 3 шага</strong>
      <div onclick="openModule('price')" style="cursor:pointer;padding:6px 0;font-size:13px;color:${step1Done ? '#059669' : '#1e293b'};">${step1Done ? '✅' : '1️⃣'} Заполнить прайс-лист работ (${wTypes.length} поз.) ➔</div>
      <div onclick="openModule('emps')" style="cursor:pointer;padding:6px 0;font-size:13px;color:${step2Done ? '#059669' : '#1e293b'};">${step2Done ? '✅' : '2️⃣'} Добавить сотрудников и оклады (${emps.length} чел.) ➔</div>
      <div onclick="openModule('projects');openAddObjModal()" style="cursor:pointer;padding:6px 0;font-size:13px;font-weight:700;color:#2563eb;">3️⃣ Создать первый объект ➔</div>
    </div>`;
  } else if (onbBox) {
    onbBox.remove();
  }
  const statsEl = document.getElementById('admin-hub-stats');
  if (isAdmin) {
    statsEl.classList.remove('hidden');
        const activeObjsList = objs.filter(x => x.id !== 1 && (typeof getObjStatus === 'function' ? getObjStatus(x.id) !== 'done' : x.status !== 'done'));
    const clientDebt = activeObjsList.reduce((sum, o) => {
      const oStIds = new Set(stages.filter(s => Number(s.object_id) === Number(o.id)).map(s => Number(s.id)));
      const oTotal = stageItems.filter(i => i.estimate_type === 'fact' && oStIds.has(Number(i.stage_id))).reduce((s, i) => s + Number(i.qty || 0) * Number(i.client_price || 0), 0);
      const oPaid = stagePays.filter(p => Number(p.object_id) === Number(o.id) || oStIds.has(Number(p.stage_id))).reduce((s, p) => s + Number(p.amount || 0), 0);
      return sum + Math.max(0, oTotal - oPaid);
    }, 0);

    const isFixedSalHub = emp => {
      if (!emp) return false;
      if (emp.role === 'office') return true;
      if (emp.role === 'foreman') {
        const p = typeof getEmpPerms === 'function' ? getEmpPerms(emp) : {};
        return p.pay_type !== 'shift' && Number(emp.base_salary || 0) > 0;
      }
      return false;
    };
    const isLegacySalHub = w => w.unit === 'мес' || String(w.work_name || '').startsWith('Оклад ');

    const staffDebt = emps.reduce((sum, e) => {
      if (isFixedSalHub(e)) return sum;
      const earned = wLogs.filter(w => Number(w.employee_id) === Number(e.id) && w.status === 'approved' && !isLegacySalHub(w)).reduce((s, w) => s + Number(w.total || 0), 0);
      const paid = salPays.filter(p => Number(p.employee_id) === Number(e.id)).reduce((s, p) => s + Number(p.amount || 0), 0);
      return sum + Math.max(0, earned - paid);
    }, 0);

    const goal = getHubGoalConfig();
    const inPeriod = d => {
      const day = String(d || '').slice(0, 10);
      if (!day) return false;
      return (!goal.from || day >= goal.from) && (!goal.to || day <= goal.to);
    };
    const pInc = stagePays.filter(p => inPeriod(p.pay_date || p.created_at)).reduce((s, p) => s + Number(p.amount || 0), 0);
    const pOh = overheads.filter(o => inPeriod(o.expense_date || o.created_at)).reduce((s, o) => s + Number(o.amount || 0), 0);
    const pWork = wLogs.filter(w => w.status === 'approved' && !isLegacySalHub(w) && inPeriod(w.created_at)).reduce((s, w) => s + Number(w.total || 0), 0);
    const pMat = stageItems.filter(i => i.estimate_type === 'fact' && i.item_kind === 'mat' && inPeriod(i.created_at)).reduce((s, i) => s + Number(i.qty || 0) * Number(i.cost_price || 0), 0);
    const pOffice = salPays.filter(p => {
      const emp = emps.find(e => Number(e.id) === Number(p.employee_id));
      return isFixedSalHub(emp) && inPeriod(p.pay_date || p.created_at);
    }).reduce((s, p) => s + Number(p.amount || 0), 0);
    const pProfit = pInc - pWork - pMat - pOh - pOffice;

    const targetPlan = goal.amount;
    const pct = targetPlan > 0 ? Math.max(0, Math.round((pProfit / targetPlan) * 100)) : 0;
    const barPct = Math.min(100, pct);
    const barColor = pProfit >= targetPlan ? '#10b981' : '#f59e0b';
    const profitRounded = Math.round(pProfit);
    const fmtShort = iso => { const p = String(iso || '').split('-'); return p.length === 3 ? `${p[2]}.${p[1]}.${p[0].slice(2)}` : iso; };
    const goalPeriodLabel = `${fmtShort(goal.from)} — ${fmtShort(goal.to)}`;

    const pendCount = wLogs.filter(w => w.status === 'pending').length;
    const doneObjIds = new Set(objs.filter(x => x.id !== 1 && (typeof getObjStatus === 'function' ? getObjStatus(x.id) === 'done' : x.status === 'done')).map(x => Number(x.id)));
    const stuckTools = tools.filter(t => doneObjIds.has(Number(t.object_id))).length;
    const stockTotal = cons.reduce((s, c) => s + (Number(c.qty) || 0) * (Number(c.price) || 0), 0);

    const alerts = [];
    if (pendCount > 0) alerts.push(`<div onclick="openModule('salary')" style="cursor:pointer;padding:4px 0;display:flex;align-items:center;gap:6px;">${svgBox(UI_SVG_PATHS['⏳'], 14)} <span>Работ/смен на проверке: <strong>${pendCount}</strong> ➔</span></div>`);
    if (stuckTools > 0) alerts.push(`<div onclick="openModule('tools')" style="cursor:pointer;padding:4px 0;display:flex;align-items:center;gap:6px;">${svgBox(UI_SVG_PATHS['🔧'], 14)} <span>Инструмент на закрытых объектах: <strong>${stuckTools} шт.</strong> ➔</span></div>`);
    const alertHtml = alerts.length ? `<div style="grid-column:1/-1;background:rgba(225,29,72,.18);border:1px solid rgba(251,113,133,.4);padding:8px 10px;border-radius:10px;font-size:12px;color:#ffe4e6;"><div style="font-weight:bold;color:#fda4af;margin-bottom:2px;display:flex;align-items:center;gap:6px;">${svgBox(UI_SVG_PATHS['⚠️'], 14)} <span>Требует внимания</span></div>${alerts.join('')}</div>` : '';

    statsEl.innerHTML = `${alertHtml}
      <div class="stat-box" onclick="openModule('projects')" style="cursor:pointer;padding:6px 8px;"><small style="font-size:10px;">Долг клиентов ➔</small><strong style="font-size:14px;color:${clientDebt > 0 ? '#fbbf24' : '#34d399'};">${Math.round(clientDebt).toLocaleString('ru-RU')} ₽</strong></div>
      ${(() => {
        const recDebt = feat.receipts ? (tLogs || []).filter(l => l.action === 'Подотчётный чек' && !/^\[ВОЗМЕЩЕНО\]/.test(String(l.comment || ''))).reduce((s, l) => s + (Number((String(l.comment || '').match(/SUM:([0-9.]+)/) || [])[1]) || 0), 0) : 0;
        const subRec = recDebt > 0 ? `<div style="font-size:10px;color:#fbbf24;margin-top:1px;">+ чеки: ${Math.round(recDebt).toLocaleString('ru-RU')} ₽</div>` : '';
        return `<div class="stat-box" onclick="openModule('salary')" style="cursor:pointer;padding:6px 8px;"><small style="font-size:10px;">Долг по ЗП ➔</small><strong style="font-size:14px;color:${staffDebt > 0 ? '#fb7185' : '#34d399'};">${Math.round(staffDebt).toLocaleString('ru-RU')} ₽</strong>${subRec}</div>`;
      })()}
      <div class="stat-box" onclick="openModule('projects')" style="cursor:pointer;padding:6px 8px;"><small style="font-size:10px;">В работе ➔</small><strong style="font-size:14px;">${activeObjsList.length} об.</strong></div>
      <div class="stat-box" onclick="openModule('tools')" style="cursor:pointer;padding:6px 8px;"><small style="font-size:10px;">Склад ➔</small><strong style="font-size:14px;">${Math.round(stockTotal).toLocaleString('ru-RU')} ₽</strong></div>
            <div style="grid-column:1/-1;background:rgba(255,255,255,.07);padding:10px;border-radius:12px;">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:6px;">
          <span style="font-size:12px;color:#cbd5e1;font-weight:700;display:inline-flex;align-items:center;gap:5px;white-space:nowrap;">${svgBox(UI_SVG_PATHS['🎯'], 14)} Цель (${goalPeriodLabel})</span>
          <button type="button" onclick="editHubPlanModal()" title="Изменить цель и период" style="margin:0;width:26px;height:26px;min-height:26px;padding:0;border-radius:7px;background:rgba(255,255,255,.14);border:1px solid rgba(255,255,255,.2);color:#fff;display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;">${svgBox(UI_SVG_PATHS['✏️'], 12)}</button>
        </div>
        <div style="display:flex;justify-content:space-between;align-items:baseline;margin-bottom:6px;gap:8px;">
          <div style="font-size:13.5px;color:#e2e8f0;white-space:nowrap;"><strong style="color:${profitRounded >= 0 ? '#34d399' : '#fb7185'};font-size:15px;">${profitRounded.toLocaleString('ru-RU')} ₽</strong> <span style="opacity:.75;">/ ${Math.round(targetPlan).toLocaleString('ru-RU')} ₽</span></div>
          <strong style="font-size:14px;color:${profitRounded >= targetPlan ? '#34d399' : '#fbbf24'};white-space:nowrap;">${pct}%</strong>
        </div>
        <div style="height:9px;background:rgba(255,255,255,.15);border-radius:999px;overflow:hidden;">
          <div style="height:100%;width:${barPct}%;background:${barColor};border-radius:999px;transition:width .3s;"></div>
        </div>
      </div>`;

  } else if (isForeman) {
    statsEl.classList.remove('hidden');
    const pend = wLogs.filter(w => w.status === 'pending').length;
    const activeObjs = objs.filter(x => x.id !== 1 && (typeof getObjStatus === 'function' ? getObjStatus(x.id) !== 'done' : x.status !== 'done')).length;
    statsEl.innerHTML = `<div class="stat-box" onclick="openModule('projects')" style="cursor:pointer;"><small>Активных объектов ➔</small><strong>${activeObjs}</strong></div><div class="stat-box" onclick="openModule('salary')" style="cursor:pointer;"><small>Работ на проверке ➔</small><strong style="color:#fbbf24;">${pend}</strong></div>`;
  } else statsEl.classList.add('hidden');
}

function openHelpModal(topic) {
  const isWorker = user && user.role === 'worker';
  const guides = {
    hub: {
      title: 'Быстрый старт в системе',
      items: isWorker
        ? [
            '<strong>Работы и зарплаты:</strong> нажимайте <b>+</b> в конце дня, чтобы отметить отработанную смену или выполненные объёмы.',
            '<strong>Чеки:</strong> если купили расходники или бензин за свои деньги — сфотографируйте чек во вкладке «Чеки» на возмещение.',
            '<strong>Инструмент:</strong> берите инструмент на объект и возвращайте на склад через карточку или QR-сканер.',
            '<strong>Объекты:</strong> здесь можно посмотреть схемы, проекты и чертежи по вашему объекту.'
          ]
        : [
            '<strong>1. Справочники:</strong> добавьте сотрудников (с окладом и ПИН-кодом) и заполните прайс-лист работ.',
            '<strong>2. Объекты и этапы:</strong> создайте объект, разбейте его на этапы и составьте КП или фактический отчёт.',
            '<strong>3. Приёмка работ:</strong> проверяйте ежедневные отчёты бригады в «Работах и зарплатах» — после подтверждения объёмы сами попадут в отчёт заказчику.',
            '<strong>4. Ссылка заказчику:</strong> отправьте клиенту ссылку из карточки объекта — он увидит ход работ, фотоотчёты и остаток к оплате.',
            '<strong>Настройки (⚙️):</strong> оставьте только нужные разделы — лишнее скроется.'
          ]
    },
    tools: {
      title: 'Склад и инструмент',
      items: [
        '<strong>Инструмент:</strong> нажмите на любой инструмент, чтобы взять его на объект, вернуть на склад или отправить в ремонт.',
        '<strong>QR-сканер:</strong> кнопка «Сканер» возле поиска позволяет быстро найти инструмент по наклейке или провести ревизию.',
        '<strong>Склад (расходники):</strong> учёт кабеля, крепежа и расходников. При списании в этап объекта они автоматически попадают в смету.',
        '<strong>Печать QR:</strong> в карточке инструмента или в режиме сканера можно распечатать наклейки с инвентарными номерами.'
      ]
    },
    projects: {
      title: 'Объекты, этапы и смета',
      items: [
        '<strong>КП и Отчёт:</strong> в каждом этапе есть вкладка «КП (предвар.)» для согласования сметы и «Отчёт (факт)» для реальных работ и оплат.',
        '<strong>Перенос из КП:</strong> внутри вкладки КП нажмите «Перенести в Отчёт», чтобы одним кликом скопировать согласованные позиции в факт.',
        '<strong>Фотоотчёт:</strong> прикрепляйте фото выполненных работ с подписями внутри этапа — заказчик увидит их по своей ссылке.',
        '<strong>Документы и схемы:</strong> общие чертежи и схемы щитов хранятся в карточке объекта отдельно от фото этапов.'
      ]
    },
    salary: {
      title: 'Работы, табель и зарплаты',
      items: isWorker
        ? [
            '<strong>Сдача смены:</strong> нажмите <b>+</b>, выберите объект, укажите смену или количество выполненных работ и отправьте на проверку.',
            '<strong>Корректировка:</strong> если прораб вернул отчёт с замечанием, исправьте его прямо в журнале и отправьте повторно.',
            '<strong>Выплаты и долг:</strong> здесь виден ваш текущий заработок, история выплат и остаток к получению.'
          ]
        : [
            '<strong>Табель и работы:</strong> сверху появляются новые отчёты бригады на подтверждении. После нажатия ✓ они начисляются в ЗП и попадают в отчёт этапа.',
            '<strong>Сделка за этап:</strong> чтобы начислить договорную сумму за этап, добавьте запись в табель с нужной суммой и комментарием.',
            '<strong>Выплаты и долг:</strong> нажмите на сотрудника в списке долгов, чтобы оформить выплату аванса или зарплаты.',
            '<strong>Чеки:</strong> согласование покупок сотрудников за свой счёт и учёт возмещений.'
          ]
    },
    overhead: {
      title: 'Накладные расходы',
      items: [
        '<strong>Общие затраты:</strong> фиксируйте здесь расходы, которые не относятся к конкретному объекту (бензин, связь, аренда склада, реклама).',
        '<strong>Учёт в прибыли:</strong> все накладные расходы автоматически вычитаются из чистой прибыли на главном экране и в Отчётах.'
      ]
    },
    reports: {
      title: 'Отчёты и аналитика',
      items: [
        '<strong>Фильтры:</strong> выберите период, конкретный объект, этап или сотрудника, чтобы увидеть точную сводку.',
        '<strong>Честная прибыль:</strong> программа вычитает из поступлений закупочную стоимость материалов, зарплату бригады, оклады АУП и накладные расходы.',
        '<strong>Выгрузка:</strong> нажмите «Скачать отчёт в Excel», чтобы сохранить ведомость для бухгалтерии или архива.'
      ]
    },
    references: {
      title: 'Справочники',
      items: [
        '<strong>Сотрудники:</strong> задайте ФИО, ПИН-код для входа, тип оплаты (в месяц или за смену) и выберите шаблон роли.',
        '<strong>Офис / АУП:</strong> сотрудники без входа в приложение — их оклад автоматически учитывается в расходах каждый месяц.',
        '<strong>Прайс-лист:</strong> укажите ставку ЗП работнику и цену для заказчика. Можно загрузить весь прайс из Excel по шаблону.'
      ]
    }
  };

  const g = guides[topic] || guides.hub;
  const listHtml = g.items.map(txt => `<li style="margin-bottom:8px;line-height:1.4;">${txt}</li>`).join('');
  openModal(`<h3>❓ ${g.title}</h3>
    <ul style="padding-left:18px;margin:8px 0 12px;font-size:13px;color:#334155;">${listHtml}</ul>
    <button type="button" onclick="closeModal()" class="btn-dark">Понятно</button>`);
}

function setDemoRole(role) {
  const db = getDemoDb(false);
  const found = db.employees.find(e => e.role === role) || db.employees[0];
  saveSession(found);
  refresh().then(() => openHub());
}

function goBackStep() {
  const modal = document.getElementById('modal');
  if (modal && !modal.classList.contains('hidden')) {
    closeModal();
    return true;
  }
  if (!activeMod) return false;
  if (activeMod === 'projects') {
    const stDetail = document.getElementById('p-view-stage-detail');
    const stList = document.getElementById('p-view-stages');
    if (stDetail && !stDetail.classList.contains('hidden') && typeof curObjId !== 'undefined' && curObjId) {
      openObj(curObjId);
      return true;
    }
    if (stList && !stList.classList.contains('hidden')) {
      backToObjList();
      return true;
    }
  }
  openHub();
  return true;
}

function makeHdr(title, sub) {
  const topic = activeMod || 'hub';
  requestAnimationFrame(() => {
    document.querySelectorAll('[id^="mod-"] > .card:first-child').forEach(el => {
      el.style.position = 'sticky';
      el.style.top = '0';
      el.style.zIndex = '20';
    });
  });
  return `<div class="row" style="justify-content:space-between;align-items:center;gap:8px;">
    <div style="min-width:0;flex:1;">
      <div style="font-size:17px;font-weight:700;color:#ffffff;line-height:1.25;">${title}</div>
      <div style="font-size:12px;color:#94a3b8;margin-top:2px;">${sub || user.name + ' · ' + (user.job_title || roleName(user.role))}</div>
    </div>
    <div class="row" style="gap:6px;flex-shrink:0;">
      <button type="button" onclick="openHelpModal('${topic}')" class="hdr-btn" style="padding:7px 10px;font-weight:700;" title="Справка по разделу">?</button>
      <button type="button" onclick="goBackStep()" class="hdr-btn" style="display:inline-flex;align-items:center;gap:5px;font-weight:600;">← Назад</button>
    </div>
  </div>`;
}

function openModule(mod) {
  activeMod = mod;
  try { history.pushState({ portalNav: mod }, ''); } catch (e) {}
  document.getElementById('hub-screen').classList.add('hidden');
  document.querySelectorAll('[id^="mod-"], nav').forEach(el => el.classList.add('hidden'));
  const targetModEl = document.getElementById('mod-' + mod);
  if (targetModEl) targetModEl.classList.remove('hidden');
   if (mod === 'tools') { document.getElementById('t-hdr').innerHTML = makeHdr('🧰 Склад'); document.getElementById('nav-tools').classList.remove('hidden'); if (typeof showToolTab === 'function') showToolTab('tools'); }
  else if (mod === 'projects') { document.getElementById('p-hdr').innerHTML = makeHdr('🏗️ Объекты'); if (typeof backToObjList === 'function') backToObjList(); }
      else if (mod === 'journal') {
    document.getElementById('mod-salary').classList.remove('hidden');
    document.getElementById('s-hdr').innerHTML = makeHdr(user.role === 'worker' ? '🛠️ Мои работы и ЗП' : '🛠️ Работы');
    if (typeof showSalTab === 'function') showSalTab('journal');
  }
  else if (mod === 'salary') {
    document.getElementById('s-hdr').innerHTML = makeHdr('💳 Финансы');
    if (typeof showSalTab === 'function') showSalTab(user.role === 'foreman' ? 'receipts' : 'pays');
  }
  else if (mod === 'overhead') { document.getElementById('oh-hdr').innerHTML = makeHdr('🧾 Накладные расходы'); if (typeof renderOverheads === 'function') renderOverheads(); }
  else if (mod === 'reports') { document.getElementById('r-hdr').innerHTML = makeHdr('📊 Отчёты'); if (typeof initReports === 'function') initReports(); }
  else if (mod === 'emps') { document.getElementById('emps-hdr').innerHTML = makeHdr('👷 Сотрудники'); renderRefs(); }
  else if (mod === 'price') { document.getElementById('price-hdr').innerHTML = makeHdr('📑 Прайс-лист'); renderRefPriceList(); }
}

if (typeof window !== 'undefined' && !window._portalGesturesInstalled) {
  window._portalGesturesInstalled = true;
  try { history.replaceState({ portalRoot: true }, ''); } catch (e) {}
  window.addEventListener('popstate', () => {
    if (goBackStep()) {
      try { history.pushState({ portalNav: activeMod || 'hub' }, ''); } catch (e) {}
    }
  });

  let sx = 0, sy = 0;
  document.addEventListener('touchstart', e => {
    if (!e.touches || e.touches.length !== 1) return;
    sx = e.touches[0].clientX;
    sy = e.touches[0].clientY;
  }, { passive: true });

  document.addEventListener('touchend', e => {
    if (!sx || !e.changedTouches || e.changedTouches.length !== 1) return;
    const dx = e.changedTouches[0].clientX - sx;
    const dy = e.changedTouches[0].clientY - sy;
    sx = 0; sy = 0;
    if (Math.abs(dx) < 85 || Math.abs(dx) < Math.abs(dy) * 1.8) return;
    if (e.target && e.target.closest('input, textarea, select, [style*="overflow-x"]')) return;

    // Свайп справа налево (dx < 0) — шаг назад (или следующая вкладка в нижнем меню)
    if (dx < 0) {
      if (activeMod === 'tools' && typeof curToolTab !== 'undefined') {
        const order = ['tools', 'cons', 'logs'];
        const idx = order.indexOf(curToolTab);
        if (idx >= 0 && idx < order.length - 1) return showToolTab(order[idx + 1]);
      }
      if (activeMod === 'salary' && typeof curSalTab !== 'undefined') {
        const hasRec = typeof getFeatures === 'function' && !!getFeatures().receipts;
        const order = hasRec ? ['journal', 'pays', 'receipts'] : ['journal', 'pays'];
        const idx = order.indexOf(curSalTab);
        if (idx >= 0 && idx < order.length - 1) return showSalTab(order[idx + 1]);
      }
      if (activeMod === 'references') {
        const isEmps = !document.getElementById('ref-sec-emps')?.classList.contains('hidden');
        if (isEmps) return showRefTab('price');
      }
      goBackStep();
    } else if (dx > 0) {
      if (activeMod === 'tools' && typeof curToolTab !== 'undefined') {
        const order = ['tools', 'cons', 'logs'];
        const idx = order.indexOf(curToolTab);
        if (idx > 0) return showToolTab(order[idx - 1]);
      }
      if (activeMod === 'salary' && typeof curSalTab !== 'undefined') {
        const hasRec = typeof getFeatures === 'function' && !!getFeatures().receipts;
        const order = hasRec ? ['journal', 'pays', 'receipts'] : ['journal', 'pays'];
        const idx = order.indexOf(curSalTab);
        if (idx > 0) return showSalTab(order[idx - 1]);
      }
      if (activeMod === 'references') {
        const isPrice = !document.getElementById('ref-sec-price')?.classList.contains('hidden');
        if (isPrice) return showRefTab('emps');
      }
      goBackStep();
    }
  }, { passive: true });
}

function renderActiveView() {
  if (!user || !activeMod) return;
  if (activeMod === 'tools' && typeof renderToolsMod === 'function') renderToolsMod();
  if (activeMod === 'projects' && typeof renderProjectsMod === 'function') renderProjectsMod();
  if ((activeMod === 'salary' || activeMod === 'journal') && typeof renderSalaryMod === 'function') renderSalaryMod();
  if (activeMod === 'overhead' && typeof renderOverheads === 'function') renderOverheads();
  if (activeMod === 'reports' && typeof renderReports === 'function') renderReports();
  if (activeMod === 'emps') renderRefs();
  if (activeMod === 'price') renderRefPriceList();
}

function openModal(html) {
  const body = document.getElementById('modal-body');
  body.innerHTML = html;

  const firstH = body.querySelector('h3, h4');
  if (firstH) {
    const existingHdrClose = firstH.parentElement !== body ? firstH.parentElement.querySelector('[onclick*="closeModal"]') : null;
    if (!existingHdrClose) {
      const hdrRow = document.createElement('div');
      hdrRow.className = 'row';
      hdrRow.style.cssText = 'justify-content:space-between;align-items:center;gap:8px;margin-bottom:10px;flex-shrink:0;';
      firstH.style.margin = '0';
      firstH.style.flex = '1';
      firstH.style.minWidth = '0';
      firstH.parentNode.insertBefore(hdrRow, firstH);
      hdrRow.appendChild(firstH);

      const xBtn = document.createElement('button');
      xBtn.type = 'button';
      xBtn.innerHTML = '✕';
      xBtn.title = 'Закрыть';
      xBtn.style.cssText = 'width:32px;height:32px;min-height:32px;padding:0;margin:0;border-radius:50%;background:#f1f5f9;color:#475569;font-size:15px;font-weight:700;display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;cursor:pointer;';
      xBtn.onclick = () => closeModal();
      hdrRow.appendChild(xBtn);
    }
  }

  const lastChild = body.lastElementChild;
  if (lastChild && lastChild.querySelector('button')) {
    lastChild.style.cssText += ';position:sticky;bottom:-14px;background:#ffffff;padding:10px 0 6px;margin-top:auto;border-top:1px solid #e2e8f0;z-index:10;flex-shrink:0;';
  }
  document.getElementById('modal').classList.remove('hidden');
  document.querySelectorAll('[id^="fab-"]').forEach(b => b.style.visibility = 'hidden');
}

function closeModal() {
  document.getElementById('modal').classList.add('hidden');
  document.getElementById('modal-body').innerHTML = '';
  document.querySelectorAll('[id^="fab-"]').forEach(b => b.style.visibility = '');
}
function showUiDialog({ title = '', message = '', inputVal = null, okText = 'OK', okClass = 'btn-green', cancelText = '' }) {
  return new Promise(resolve => {
    let ov = document.getElementById('ui-dialog-ov');
    if (ov) ov.remove();
    ov = document.createElement('div');
    ov.id = 'ui-dialog-ov';
    ov.style.cssText = 'position:fixed;inset:0;background:rgba(15,23,42,.55);backdrop-filter:blur(3px);z-index:9999;display:flex;align-items:center;justify-content:center;padding:16px;';
    const hasInp = inputVal !== null;
    ov.innerHTML = `<div class="card" style="width:100%;max-width:360px;margin:0;padding:18px 16px;border-radius:18px;box-shadow:0 16px 40px rgba(15,23,42,.25);">
      ${title ? `<h3 style="margin:0 0 8px;font-size:16px;color:#0f172a;">${title}</h3>` : ''}
      <div style="font-size:13.5px;color:#334155;line-height:1.45;white-space:pre-line;margin-bottom:${hasInp ? '10px' : '14px'};">${String(message || '')}</div>
      ${hasInp ? `<input id="ui-dlg-inp" value="${String(inputVal).replace(/"/g, '&quot;')}" style="margin:0 0 12px;font-size:14px;">` : ''}
      <div class="row" style="gap:8px;margin:0;">
        <button type="button" id="ui-dlg-ok" class="${okClass}" style="flex:1.2;margin:0;height:40px;">${okText}</button>
        ${cancelText ? `<button type="button" id="ui-dlg-cancel" class="btn-dark" style="flex:1;margin:0;height:40px;">${cancelText}</button>` : ''}
      </div>
    </div>`;
    document.body.appendChild(ov);
    const done = val => { ov.remove(); resolve(val); };
    ov.querySelector('#ui-dlg-ok').onclick = () => done(hasInp ? (ov.querySelector('#ui-dlg-inp')?.value ?? '') : true);
    if (cancelText) ov.querySelector('#ui-dlg-cancel').onclick = () => done(hasInp ? null : false);
    if (hasInp) setTimeout(() => ov.querySelector('#ui-dlg-inp')?.select(), 40);
  });
}

window.alert = msg => {
  showUiDialog({ title: 'ℹ️ Уведомление', message: msg, okText: 'Понятно', okClass: 'btn-green' });
};
window.uiConfirm = (msg, okText = 'Подтвердить', okClass = 'btn-green') =>
  showUiDialog({ title: 'Подтверждение', message: msg, okText, okClass, cancelText: 'Отмена' });
window.uiPrompt = (msg, defVal = '') =>
  showUiDialog({ title: 'Ввод данных', message: msg, inputVal: defVal, okText: 'Сохранить', okClass: 'btn-green', cancelText: 'Отмена' });

function showRefTab(t) {
  ['emps', 'price'].forEach(x => {
    document.getElementById('ref-sec-' + x)?.classList.toggle('hidden', x !== t);
    document.getElementById('nr-' + x)?.classList.toggle('active', x === t);
  });
  renderRefs();
}

function renderRefs() {
  document.getElementById('ref-emp-list').innerHTML = emps.map(e => {
    const isOff = e.role === 'office';
    const dayNum = isOff ? (String(e.pin || '').replace('AUTO-', '') || '1') : '';
    const subInfo = isOff
      ? `Без входа · Автоначисление: ${dayNum}-го числа · Оклад: ${Number(e.base_salary || 0).toLocaleString('ru-RU')} ₽/мес`
      : `ПИН: ${e.pin} · Оклад: ${Number(e.base_salary || 0).toLocaleString('ru-RU')} ${e.salary_type === 'day' ? '₽/день' : '₽/мес'}`;
    return `<div class="list-row"><div><strong>${e.name}</strong> <span class="badge stock">${roleName(e.role)}</span><br><small style="color:#64748b;">${subInfo}</small></div><div class="row" style="gap:4px;"><button type="button" onclick="editEmpModal(${e.id})" class="btn-sm btn-edit btn-icon" title="Редактировать">${EDIT_SVG}</button><button type="button" onclick="delEmp(${e.id})" class="btn-sm btn-red btn-icon" title="Удалить">${TRASH_SVG}</button></div></div>`;
  }).join('');
  renderRefPriceList();
}

const DEFAULT_WORK_CATS = ['Кабель и провод', 'Лотки и трубы', 'Щитовое оборудование', 'Розетки и выключатели', 'Освещение', 'Слаботочка и видеонаблюдение', 'Демонтаж и штробление', 'Пусконаладка и выезды', 'Общие работы'];

function getWorkCategories() {
  let saved = null;
  try {
    const raw = localStorage.getItem('portal_work_cats');
    if (raw) saved = JSON.parse(raw);
  } catch (e) {}
  const fromDb = wTypes.map(w => (w.category || '').trim()).filter(Boolean);
  const baseList = Array.isArray(saved) ? saved : DEFAULT_WORK_CATS;
  const all = Array.from(new Set([...baseList, ...fromDb]));
  return all.length ? all : ['Общие работы'];
}

function saveWorkCategories(list) {
  try { localStorage.setItem('portal_work_cats', JSON.stringify(Array.from(new Set(list)))); } catch (e) {}
}

function openPriceSettingsModal() {
  const cats = getWorkCategories();
  const rows = cats.map((c, idx) => `
    <div class="list-row" style="padding:5px 0;">
      <strong style="font-size:13px;">${c}</strong>
      <div class="row" style="gap:4px;">
        <button type="button" onclick="renameWorkCategory(${idx})" class="btn-sm btn-edit btn-icon" title="Переименовать">${EDIT_SVG}</button>
        ${cats.length > 1 ? `<button type="button" onclick="deleteWorkCategory(${idx})" class="btn-sm btn-red btn-icon" title="Удалить">${TRASH_SVG}</button>` : ''}
      </div>
    </div>`).join('');

  openModal(`<h3>⚙️ Настройки и импорт прайса</h3>
    <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;padding:8px;margin-bottom:10px;">
      <strong style="font-size:12px;color:#334155;display:block;margin-bottom:6px;">📊 Массовая загрузка из Excel:</strong>
      <div class="row" style="gap:6px;">
        <button type="button" onclick="downloadPriceTemplate()" class="btn-sm btn-amber" style="flex:1;margin:0;">📥 Шаблон Excel</button>
        <label class="btn-sm btn-green" style="flex:1;margin:0;cursor:pointer;display:flex;align-items:center;justify-content:center;gap:5px;">📤 Загрузить Excel<input type="file" accept=".xlsx,.xls" class="hidden" onchange="importPriceExcel(this);closeModal();"></label>
      </div>
    </div>
    <strong style="font-size:12px;color:#334155;display:block;margin-bottom:4px;">📁 Категории прайс-листа:</strong>
    <div class="row" style="margin-bottom:6px;">
      <input id="new-cat-name" placeholder="Новая категория" style="margin:0;">
      <button type="button" onclick="addWorkCategory()" class="btn-sm btn-green" style="width:auto;padding:10px 14px;margin:0;">+</button>
    </div>
    <div style="flex:1;min-height:180px;overflow-y:auto;margin-bottom:8px;">${rows}</div>
    <button type="button" onclick="closeModal()" class="btn-dark">Готово</button>`);
}

function addWorkCategory() {
  const name = document.getElementById('new-cat-name')?.value.trim();
  if (!name) return alert('Введите название категории');
  const cats = getWorkCategories();
  if (!cats.includes(name)) cats.push(name);
  saveWorkCategories(cats);
  openPriceSettingsModal();
  renderRefPriceList();
}

async function renameWorkCategory(idx) {
  const cats = getWorkCategories();
  const oldName = cats.at(idx);
  if (!oldName) return;
  const newName = await uiPrompt('Новое название категории:', oldName);
  const clean = (newName || '').trim();
  if (!clean || clean === oldName) return;
  cats[idx] = clean;
  saveWorkCategories(cats);
  const affected = wTypes.filter(w => (w.category || 'Общие работы') === oldName);
  for (const w of affected) {
    await api('work_types?id=eq.' + w.id, 'PATCH', { category: clean }).catch(() => {});
  }
  await refresh();
  openPriceSettingsModal();
}

async function deleteWorkCategory(idx) {
  const cats = getWorkCategories();
  const catName = cats.at(idx);
  if (!catName || cats.length <= 1) return;
  const fallbackCat = cats.find(c => c !== catName) || 'Без категории';
  if (!(await uiConfirm(`Удалить категорию «${catName}»? Позиции перенесутся в «${fallbackCat}».`, 'Удалить'))) return;
  saveWorkCategories(cats.filter((_, i) => i !== idx));
  const affected = wTypes.filter(w => (w.category || 'Общие работы') === catName);
  for (const w of affected) {
    await api('work_types?id=eq.' + w.id, 'PATCH', { category: fallbackCat }).catch(() => {});
  }
  await refresh();
  openPriceSettingsModal();
}

function sortWorkTypes(list) {
  return [...list].sort((a, b) => {
    const catA = (a.category || 'Общие работы').trim();
    const catB = (b.category || 'Общие работы').trim();
    const cmpCat = catA.localeCompare(catB, 'ru');
    if (cmpCat !== 0) return cmpCat;
    return (a.name || '').trim().localeCompare((b.name || '').trim(), 'ru');
  });
}

let openRefCats = new Set();

function toggleRefCat(cat) {
  if (openRefCats.has(cat)) openRefCats.delete(cat); else openRefCats.add(cat);
  renderRefPriceList();
}

function renderRefPriceList() {
  const q = (document.getElementById('ref-wt-search')?.value || '').trim().toLowerCase();
  const list = sortWorkTypes(wTypes).filter(w => {
    return !q || (w.name || '').toLowerCase().includes(q) || (w.unit || '').toLowerCase().includes(q);
  });


  const groups = {};
  list.forEach(w => {
    const c = w.category || 'Общие работы';
    if (!groups[c]) groups[c] = [];
    groups[c].push(w);
  });

  const rowsHtml = Object.keys(groups).sort((a, b) => a.localeCompare(b, 'ru')).map(c => {
    const items = groups[c];
    const isOpen = q.length > 0 || openRefCats.has(c);
    const safeCat = c.replace(/'/g, "\\'");
      const body = isOpen ? items.map(w => `
      <div style="padding:8px 4px;border-bottom:1px solid #f1f5f9;">
        <div style="font-size:13px;line-height:1.3;color:#0f172a;margin-bottom:5px;"><strong>${w.name}</strong> <small style="color:#64748b;">(${w.unit || 'шт'})</small></div>
        <div class="row" style="justify-content:space-between;align-items:center;gap:8px;">
          <div style="font-size:12px;color:#334155;">Клиент: <strong>${Number(w.client_rate || 0).toLocaleString('ru-RU')} ₽</strong> · <span style="color:#059669;">ЗП: <strong>${Number(w.rate || 0).toLocaleString('ru-RU')} ₽</strong></span></div>
          <div class="row" style="gap:4px;flex-shrink:0;">
            <button type="button" onclick="editWorkTypeModal(${w.id})" class="btn-sm btn-edit btn-icon" title="Редактировать">${EDIT_SVG}</button>
            <button type="button" onclick="delWorkType(${w.id})" class="btn-sm btn-red btn-icon" title="Удалить">${TRASH_SVG}</button>
          </div>
        </div>
      </div>`).join('') : '';

    return `<div style="margin-top:6px;border:1px solid #e2e8f0;border-radius:10px;overflow:hidden;background:#fff;">
      <div onclick="toggleRefCat('${safeCat}')" style="cursor:pointer;background:#f8fafc;padding:9px 10px;display:flex;justify-content:space-between;align-items:center;font-size:13px;font-weight:bold;color:#1e293b;">
        <span>${isOpen ? '📂' : '📁'} ${c}</span>
        <span style="font-size:11px;color:#64748b;">${items.length} поз. ${isOpen ? '▲' : '▼'}</span>
      </div>
      ${isOpen ? `<div style="padding:2px 6px;">${body}</div>` : ''}
    </div>`;
  }).join('') || '<div style="font-size:12px;color:#94a3b8;padding:8px 0;">Ничего не найдено</div>';

  document.getElementById('ref-wt-list').innerHTML = rowsHtml;
}

function onEmpRoleFormChange(prefix) {
  const role = document.getElementById(prefix + '-role')?.value;
  const isOff = role === 'office';
  const pinWrap = document.getElementById(prefix + '-pin-wrap');
  const pinInp = document.getElementById(prefix + '-pin');
  const stSel = document.getElementById(prefix + '-saltype') || document.getElementById(prefix + '-stype');
  if (pinWrap) pinWrap.classList.toggle('hidden', isOff);
  if (pinInp && !isOff) {
    pinInp.placeholder = 'ПИН-код';
    pinInp.type = 'text';
  }
  if (stSel && isOff) stSel.value = 'month';

  const p = PERM_PRESETS[role];
  if (p) {
    const tEl = document.getElementById(prefix + '-title');
    if (tEl && !tEl.dataset.custom) tEl.value = p.title;
    ['shifts', 'price', 'tools', 'docs', 'approve', 'finance'].forEach(k => {
      const cb = document.getElementById(`${prefix}-p-${k}`);
      if (cb) cb.checked = !!p[k];
    });
  }
}

const PERM_PRESETS = {
  worker: { title: 'Монтажник', baseRole: 'worker', shifts: true, price: true, tools: true, docs: true, approve: false, finance: false },
  helper: { title: 'Разнорабочий', baseRole: 'worker', shifts: true, price: false, tools: false, docs: false, approve: false, finance: false },
  supply: { title: 'Снабженец', baseRole: 'worker', shifts: false, price: false, tools: true, docs: true, approve: false, finance: false },
  solo: { title: 'Мастер-одиночка', baseRole: 'admin', shifts: false, price: true, tools: true, docs: true, approve: false, finance: true },
  foreman: { title: 'Прораб', baseRole: 'foreman', shifts: true, price: true, tools: true, docs: true, approve: true, finance: false },
  admin: { title: 'Руководитель', baseRole: 'admin', shifts: true, price: true, tools: true, docs: true, approve: true, finance: true },
  office: { title: 'Офис / АУП', baseRole: 'office', shifts: false, price: false, tools: false, docs: false, approve: false, finance: false }
};

function getEmpPerms(e) {
  if (!e) return PERM_PRESETS.worker;
  if (e.perms && typeof e.perms === 'object') return e.perms;
  return PERM_PRESETS[e.role] || PERM_PRESETS.worker;
}

function renderEmpPermForm(prefix, e = null) {
  const p = getEmpPerms(e);
  const titleVal = e ? (e.job_title || roleName(e.role)) : 'Монтажник';
  const roleVal = e ? e.role : 'worker';
  const isOff = roleVal === 'office';
  const pinVal = e && !isOff ? (e.pin || '') : '';
  const salType = e ? e.salary_type : 'month';
  const salVal = e ? Number(e.base_salary || 0) : '';
  const lockSvg = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="vertical-align:-2px;"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>';

  return `<label style="font-size:12px;color:#64748b;display:block;margin-bottom:3px;">ФИО сотрудника:</label>
    <input id="${prefix}-name" value="${e ? e.name : ''}" placeholder="Иванов Иван" style="height:42px;margin:0 0 8px;">
    <div class="row" style="align-items:flex-end;gap:8px;">
      <div style="flex:1;min-width:0;"><small style="color:#64748b;font-size:11px;display:block;margin-bottom:3px;">Базовый уровень:</small><select id="${prefix}-role" onchange="onEmpRoleFormChange('${prefix}')" style="height:42px;margin:0;"><option value="worker" ${roleVal === 'worker' ? 'selected' : ''}>Исполнитель</option><option value="foreman" ${roleVal === 'foreman' ? 'selected' : ''}>Начальник / Прораб</option><option value="admin" ${roleVal === 'admin' ? 'selected' : ''}>Руководитель</option><option value="office" ${roleVal === 'office' ? 'selected' : ''}>Офис (без входа)</option></select></div>
      <div style="flex:1;min-width:0;"><small style="color:#64748b;font-size:11px;display:block;margin-bottom:3px;">Должность (любая):</small><input id="${prefix}-title" value="${titleVal}" oninput="this.dataset.custom='1'" style="height:42px;margin:0;"></div>
    </div>
    <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;padding:9px 10px;margin:10px 0;font-size:12.5px;">
      <strong style="display:flex;align-items:center;gap:6px;margin-bottom:6px;color:#334155;">${lockSvg} Права доступа:</strong>
      <label style="display:flex;align-items:center;gap:8px;margin:5px 0;"><input type="checkbox" id="${prefix}-p-shifts" ${p.shifts ? 'checked' : ''} style="width:17px;height:17px;margin:0;"><span>📅 Сдача смен (календарь)</span></label>
      <label style="display:flex;align-items:center;gap:8px;margin:5px 0;"><input type="checkbox" id="${prefix}-p-price" ${p.price ? 'checked' : ''} style="width:17px;height:17px;margin:0;"><span>🛠️ Прайс-лист и сдельные работы</span></label>
      <label style="display:flex;align-items:center;gap:8px;margin:5px 0;"><input type="checkbox" id="${prefix}-p-tools" ${p.tools ? 'checked' : ''} style="width:17px;height:17px;margin:0;"><span>🧰 Склад инструмента и расходников</span></label>
      <label style="display:flex;align-items:center;gap:8px;margin:5px 0;"><input type="checkbox" id="${prefix}-p-docs" ${p.docs ? 'checked' : ''} style="width:17px;height:17px;margin:0;"><span>📁 Просмотр схем и документов объекта</span></label>
      <label style="display:flex;align-items:center;gap:8px;margin:5px 0;"><input type="checkbox" id="${prefix}-p-approve" ${p.approve ? 'checked' : ''} style="width:17px;height:17px;margin:0;"><span>✅ Принимает работы бригады на проверку</span></label>
      <label style="display:flex;align-items:center;gap:8px;margin:5px 0;"><input type="checkbox" id="${prefix}-p-finance" ${p.finance ? 'checked' : ''} style="width:17px;height:17px;margin:0;"><span>💰 Видит цены заказчика, прибыль и расходы</span></label>
    </div>
    <div class="row" style="align-items:flex-end;gap:8px;">
      <div id="${prefix}-pin-wrap" class="${isOff ? 'hidden' : ''}" style="flex:1;min-width:0;"><small id="${prefix}-pin-lbl" style="color:#64748b;font-size:11px;display:block;margin-bottom:3px;">ПИН-код:</small><input id="${prefix}-pin" value="${pinVal}" placeholder="ПИН" style="height:42px;margin:0;"></div>
      <div style="flex:1;min-width:0;"><small style="color:#64748b;font-size:11px;display:block;margin-bottom:3px;">Тип оклада:</small><select id="${prefix}-saltype" style="height:42px;margin:0;"><option value="month" ${salType !== 'day' ? 'selected' : ''}>В месяц</option><option value="day" ${salType === 'day' ? 'selected' : ''}>В день (смена)</option></select></div>
      <div style="flex:1;min-width:0;"><small style="color:#64748b;font-size:11px;display:block;margin-bottom:3px;">Оклад, ₽:</small><input id="${prefix}-sal" type="number" value="${salVal}" placeholder="0" style="height:42px;margin:0;"></div>
    </div>`;
}

function collectEmpForm(prefix) {
  const name = document.getElementById(prefix + '-name').value.trim();
  const job_title = document.getElementById(prefix + '-title').value.trim() || 'Сотрудник';
  const role = document.getElementById(prefix + '-role').value;
  const rawPin = document.getElementById(prefix + '-pin').value.trim();
  const pin = role === 'office' ? 'AUTO-1' : rawPin;
  const salary_type = role === 'office' ? 'month' : document.getElementById(prefix + '-saltype').value;
  const base_salary = Number(document.getElementById(prefix + '-sal').value) || 0;
  const perms = {
    shifts: !!document.getElementById(prefix + '-p-shifts')?.checked,
    price: !!document.getElementById(prefix + '-p-price')?.checked,
    tools: !!document.getElementById(prefix + '-p-tools')?.checked,
    docs: !!document.getElementById(prefix + '-p-docs')?.checked,
    approve: !!document.getElementById(prefix + '-p-approve')?.checked,
    finance: !!document.getElementById(prefix + '-p-finance')?.checked
  };
  return { name, job_title, role, pin, salary_type, base_salary, perms };
}

function openAddEmpModal() {
  openModal(`<h3>👷 Новый сотрудник</h3>${renderEmpPermForm('ref-emp')}<div class="row" style="margin-top:12px;"><button onclick="addEmp()" class="btn-green" style="height:42px;">Добавить</button><button onclick="closeModal()" class="btn-red" style="height:42px;">Отмена</button></div>`);
}

async function addEmp() {
  const data = collectEmpForm('ref-emp');
  if (!data.name || !data.pin) return alert('Укажите ФИО и ПИН-код');
  await api('employees', 'POST', data);
  closeModal();
  await refresh();
}

function editEmpModal(id) {
  const e = emps.find(x => x.id === id);
  if (!e) return;
  openModal(`<h3>✏️ Карточка сотрудника</h3>${renderEmpPermForm('ed-emp', e)}<div class="row" style="margin-top:12px;"><button onclick="saveEmp(${id})" class="btn-green" style="height:42px;">Сохранить</button><button onclick="closeModal()" class="btn-red" style="height:42px;">Отмена</button></div>`);
}

async function saveEmp(id) {
  const data = collectEmpForm('ed-emp');
  if (!data.name || !data.pin) return alert('Укажите ФИО и ПИН-код');
  await api('employees?id=eq.' + id, 'PATCH', data);
  closeModal();
  await refresh();
}


async function delEmp(id) { if (await uiConfirm('Удалить сотрудника?')) { await api('employees?id=eq.' + id, 'DELETE'); await refresh(); } }

function openAddWorkTypeModal() {
  const cats = getWorkCategories();
  openModal(`<h3>📑 Новая работа в прайсе</h3>
    <label style="font-size:12px;color:#64748b;">Категория работ:</label>
    <select id="ref-wt-cat">${cats.map(c => `<option value="${c}">${c}</option>`).join('')}</select>
    <label style="font-size:12px;color:#64748b;">Наименование работы:</label>
    <input id="ref-wt-name" placeholder="Например: Прокладка кабеля ВВГнг 3x2.5">
    <div class="row" style="gap:5px;align-items:flex-end;margin-top:4px;">
      <div style="width:96px;flex-shrink:0;">
        <label style="font-size:11px;color:#64748b;">Ед. изм.:</label>
        <div class="row" style="gap:3px;margin-top:2px;">
          <select id="ref-wt-unit" style="margin:0;padding:9px 4px;font-size:13px;">${renderUnitOptions('шт')}</select>
          <button type="button" onclick="addNewUnitPrompt('ref-wt-unit')" class="btn-sm btn-dark" style="margin:0;padding:9px 8px;width:auto;" title="Добавить единицу">+</button>
        </div>
      </div>
      <div style="flex:1;min-width:0;"><label style="font-size:11px;color:#64748b;">ЗП работнику, ₽:</label><input id="ref-wt-rate" type="number" step="any" placeholder="0" style="margin:2px 0 0;padding:9px 6px;font-size:13px;"></div>
      <div style="flex:1;min-width:0;"><label style="font-size:11px;color:#64748b;">Цена клиенту, ₽:</label><input id="ref-wt-client" type="number" step="any" placeholder="0" style="margin:2px 0 0;padding:9px 6px;font-size:13px;"></div>
    </div>
    <div class="row" style="margin-top:10px;"><button type="button" onclick="addWorkType()" class="btn-green">Добавить</button><button type="button" onclick="closeModal()" class="btn-red">Отмена</button></div>`);
}

async function addWorkType() {
  const category = document.getElementById('ref-wt-cat')?.value || 'Общие работы';
  const name = (document.getElementById('ref-wt-name')?.value || '').trim();
  const unit = document.getElementById('ref-wt-unit')?.value || 'шт';
  const rate = Number(document.getElementById('ref-wt-rate')?.value || 0);
  const client_rate = Number(document.getElementById('ref-wt-client')?.value || 0);
  if (!name) return alert('Укажите название работы');
  const payload = { category, name, unit, rate, client_rate };
  try {
    await api('work_types', 'POST', payload);
  } catch (e) {
    delete payload.category;
    await api('work_types', 'POST', payload);
  }
  closeModal();
  await refresh();
}

function editWorkTypeModal(id) {
  const w = wTypes.find(x => Number(x.id) === Number(id));
  if (!w) return;
  const cats = getWorkCategories();
  const curCat = w.category || 'Общие работы';
  openModal(`<h3>✏️ Редактировать позицию прайса</h3>
    <label style="font-size:12px;color:#64748b;">Категория работ:</label>
    <select id="ed-wt-cat">${cats.map(c => `<option value="${c}" ${c === curCat ? 'selected' : ''}>${c}</option>`).join('')}</select>
    <label style="font-size:12px;color:#64748b;">Наименование работы:</label>
    <input id="ed-wt-name" value="${String(w.name || '').replace(/"/g, '&quot;')}">
    <div class="row" style="gap:6px;align-items:flex-end;">
      <div style="flex:1;"><label style="font-size:11px;color:#64748b;">Ед. изм.:</label><select id="ed-wt-unit" style="margin:2px 0 0;">${renderUnitOptions(w.unit || 'шт')}</select></div>
      <button type="button" onclick="addNewUnitPrompt('ed-wt-unit')" class="btn-sm btn-dark" style="margin:0;padding:10px 12px;" title="Добавить новую единицу">+</button>
    </div>
    <div class="row" style="gap:6px;margin-top:6px;">
      <div style="flex:1;"><label style="font-size:11px;color:#64748b;">ЗП работнику, ₽:</label><input id="ed-wt-rate" type="number" step="any" value="${Number(w.rate || 0)}" style="margin:2px 0 0;"></div>
      <div style="flex:1;"><label style="font-size:11px;color:#64748b;">Цена клиенту, ₽:</label><input id="ed-wt-client" type="number" step="any" value="${Number(w.client_rate || 0)}" style="margin:2px 0 0;"></div>
    </div>
    <div class="row" style="margin-top:8px;"><button type="button" onclick="saveWorkType(${id})" class="btn-green">Сохранить</button><button type="button" onclick="closeModal()" class="btn-red">Отмена</button></div>`);
}

async function saveWorkType(id) {
  const name = (document.getElementById('ed-wt-name')?.value || '').trim();
  if (!name) return alert('Укажите название работы');
  const category = document.getElementById('ed-wt-cat')?.value || 'Общие работы';
  const unit = document.getElementById('ed-wt-unit')?.value || 'шт';
  const rate = Number(document.getElementById('ed-wt-rate')?.value || 0);
  const client_rate = Number(document.getElementById('ed-wt-client')?.value || 0);
  const payload = { category, name, unit, rate, client_rate };
  try {
    await api('work_types?id=eq.' + id, 'PATCH', payload);
  } catch (e) {
    delete payload.category;
    await api('work_types?id=eq.' + id, 'PATCH', payload);
  }
  closeModal();
  await refresh();
}

async function delWorkType(id) { if (await uiConfirm('Удалить позицию из прайса?')) { await api('work_types?id=eq.' + id, 'DELETE'); await refresh(); } }

function downloadPriceTemplate() {
  if (typeof XLSX === 'undefined') return alert('Excel библиотека не загружена');
  const ws = XLSX.utils.aoa_to_sheet([['Категория', 'Наименование', 'Ед. изм.', 'ЗП работнику', 'Цена клиенту'], ['Щитовое оборудование', 'Монтаж щита', 'шт', 2500, 4500]]);
  const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, 'Прайс'); XLSX.writeFile(wb, 'Шаблон_прайс_листа.xlsx');
}

async function importPriceExcel(inp) {
  const file = inp.files?.[0];
  if (!file || typeof XLSX === 'undefined') return;
  try {
    const buf = await file.arrayBuffer();
    const wb = XLSX.read(buf, { type: 'array' });
    const rows = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1 });
    if (!rows.length) return alert('Файл пустой');

    let colCat = -1, colName = -1, colUnit = -1, colRate = -1, colClient = -1, startRow = 0;
    for (let r = 0; r < Math.min(rows.length, 6); r++) {
      const cells = (rows[r] || []).map(c => String(c || '').trim().toLowerCase());
      const nameIdx = cells.findIndex(c => c.includes('наимен') || c.includes('назван') || c.includes('работа') || c === 'позиция');
      if (nameIdx !== -1) {
        startRow = r + 1;
        colName = nameIdx;
        colCat = cells.findIndex(c => c.includes('катег') || c.includes('раздел') || c.includes('группа'));
        colUnit = cells.findIndex(c => c.includes('ед') || c === 'изм');
        colRate = cells.findIndex(c => c.includes('зп') || c.includes('мастер') || c.includes('себест') || c.includes('исполн'));
        colClient = cells.findIndex(c => c.includes('клиент') || c.includes('заказч') || c.includes('цена') || c.includes('стоим') || c.includes('расцен'));
        if (colRate === -1 && colClient !== -1) colRate = colClient;
        break;
      }
    }

    if (colName === -1) {
      const sample = (rows[0] || []).map(c => String(c || '').trim());
      if (sample.length >= 4) { colCat = 0; colName = 1; colUnit = 2; colRate = 3; colClient = sample.length >= 5 ? 4 : 3; }
      else { colName = 0; colUnit = 1; colRate = 2; colClient = sample.length >= 4 ? 3 : 2; }
    }

    const toAdd = [];
    let lastCat = 'Общие работы';
    for (let i = startRow; i < rows.length; i++) {
      const r = rows[i];
      if (!r || !r.length) continue;
      const rawCat = colCat >= 0 ? String(r[colCat] || '').trim() : '';
      const name = String(r[colName] || '').trim();
      const unit = colUnit >= 0 ? String(r[colUnit] || 'шт').trim() || 'шт' : 'шт';
      const parseNum = v => Number(String(v || '0').replace(/\s+/g, '').replace(',', '.').replace(/[^\d.]/g, '')) || 0;
      const rate = colRate >= 0 ? parseNum(r[colRate]) : 0;
      const clientRate = colClient >= 0 ? parseNum(r[colClient]) : rate;

      if (!name && rawCat && !rate && !clientRate) { lastCat = rawCat; continue; }
      if (!name || name.toLowerCase().includes('итого')) continue;
      if (rawCat) lastCat = rawCat;
      toAdd.push({ category: lastCat, name, unit, rate, client_rate: clientRate });
    }

    if (!toAdd.length) return alert('Не удалось распознать позиции в файле Excel');
    await api('work_types', 'POST', toAdd);
    closeModal();
    await refresh();
    alert(`✅ Успешно загружено позиций из Excel: ${toAdd.length}`);
  } catch (e) {
    alert('Ошибка чтения Excel: ' + e.message);
  }
}

async function initLoginScreen() {
  const urlParams = new URLSearchParams(location.search);
if (urlParams.get('demo') === '1' || isDemoMode()) {
  return startDemoMode();
}
  const clientObjParam = new URLSearchParams(location.search).get('client_obj');
  if (clientObjParam && typeof openClientPortal === 'function') {
    document.getElementById('login-screen')?.classList.add('hidden');
    return openClientPortal(Number(clientObjParam));
  }

  const sel = document.getElementById('login-emp-sel');
  const err = document.getElementById('login-err');
  try {
    emps = await api('employees?order=name.asc') || [];
    renderLoginUsers();
    const savedId = localStorage.getItem('portal_user_id');
    if (savedId) {
      const found = emps.find(e => Number(e.id) === Number(savedId));
            if (found) {
        saveSession(found);
        await refresh();
        openHub();
        document.getElementById('login-screen').classList.add('hidden');
        const matId = urlParams.get('mat');
        const toolId = urlParams.get('tool');
        if (matId && typeof openConsCard === 'function') {
          openModule('tools'); showToolTab('cons');
          setTimeout(() => openConsCard(Number(matId)), 150);
        } else if (toolId && typeof openToolCard === 'function') {
          openModule('tools'); showToolTab('tools');
          setTimeout(() => openToolCard(Number(toolId)), 150);
        }
      }
    }
  } catch (e) {
    clearSession();
    document.getElementById('login-screen').classList.remove('hidden');
    if (sel && !emps.length) sel.innerHTML = '<option value="">Ошибка подключения</option>';
    if (err) err.textContent = 'Ошибка: ' + e.message;
  }
}

if (document.readyState === 'loading') {
  window.addEventListener('DOMContentLoaded', initLoginScreen);
} else {
  initLoginScreen();
}
document.addEventListener('focusin', e => {
  const el = e.target;
  if (!el || el.tagName !== 'INPUT') return;
  if (el.type === 'number' && (el.value === '0' || el.value === '0.00')) {
    el.select();
  } else if ((el.type === 'text' || el.type === 'search') && (el.id.includes('search') || el.placeholder?.toLowerCase().includes('поиск'))) {
    el.select();
  }
});
function attachSearchClearBtns() {
  document.querySelectorAll('input[placeholder*="Поиск"], input[id*="search"]').forEach(inp => {
    if (inp.dataset.hasClear) return;
    inp.dataset.hasClear = '1';
    const wrap = document.createElement('div');
    wrap.style.cssText = 'position:relative;width:100%;flex:1;min-width:0;display:flex;align-items:center;';
    if (inp.style.margin) wrap.style.margin = inp.style.margin;
    else if (inp.style.marginBottom) wrap.style.marginBottom = inp.style.marginBottom;
    else wrap.style.marginBottom = '8px';
    inp.style.margin = '0';
    inp.style.width = '100%';
    inp.style.paddingRight = '30px';
    inp.parentNode.insertBefore(wrap, inp);
    wrap.appendChild(inp);

    const btn = document.createElement('span');
    btn.textContent = '✕';
    btn.style.cssText = 'position:absolute;right:8px;width:20px;height:20px;border-radius:50%;background:#cbd5e1;color:#fff;font-size:11px;font-weight:bold;display:none;align-items:center;justify-content:center;cursor:pointer;user-select:none;';
    const sync = () => { btn.style.display = inp.value ? 'flex' : 'none'; };
    btn.onclick = () => { inp.value = ''; sync(); inp.dispatchEvent(new Event('input', { bubbles: true })); inp.focus(); };
    inp.addEventListener('input', sync);
    wrap.appendChild(btn);
    sync();
  });
}

function openCustomSelectSheet(sel, anchorBtn) {
  let overlay = document.getElementById('custom-picker-overlay');
  if (overlay) overlay.remove();

  overlay = document.createElement('div');
  overlay.id = 'custom-picker-overlay';
  overlay.style.cssText = 'position:fixed;inset:0;background:rgba(15,23,42,.18);z-index:2500;';
  overlay.onclick = e => { if (e.target === overlay) overlay.remove(); };
  document.body.appendChild(overlay);

  const opts = Array.from(sel.options);
  const box = document.createElement('div');
  box.style.cssText = 'position:fixed;background:#ffffff;border:1px solid #cbd5e1;border-radius:12px;box-shadow:0 10px 28px rgba(15,23,42,.22);overflow-y:auto;max-height:72vh;padding:4px;z-index:2501;';
  box.innerHTML = opts.map(o => {
    const isCur = o.value === sel.value;
    return `<div data-val="${String(o.value).replace(/"/g, '&quot;')}" style="padding:10px 12px;display:flex;justify-content:space-between;align-items:center;gap:8px;cursor:pointer;border-radius:8px;background:${isCur ? '#eff6ff' : 'transparent'};color:${isCur ? '#1d4ed8' : '#0f172a'};font-weight:${isCur ? '700' : '500'};font-size:13px;">
      <span style="flex:1;min-width:0;">${o.text}</span>
      ${isCur ? '<span style="color:#059669;font-weight:bold;">✓</span>' : ''}
    </div>`;
  }).join('') || '<div style="text-align:center;color:#94a3b8;padding:12px;font-size:12px;">Список пуст</div>';
  overlay.appendChild(box);

  box.querySelectorAll('[data-val]').forEach(row => {
    row.onclick = () => {
      sel.value = row.dataset.val;
      overlay.remove();
      sel.dispatchEvent(new Event('change', { bubbles: true }));
    };
  });

  const rect = (anchorBtn || sel.nextElementSibling || sel).getBoundingClientRect();
  const w = Math.max(rect.width, 200);
  const left = Math.min(window.innerWidth - w - 8, Math.max(8, rect.left));
  box.style.width = w + 'px';
  box.style.left = left + 'px';

  const spaceBelow = window.innerHeight - rect.bottom - 12;
  const spaceAbove = rect.top - 12;
  const boxH = box.offsetHeight || 220;

  if (spaceBelow >= boxH || spaceBelow >= spaceAbove) {
    box.style.maxHeight = Math.max(160, spaceBelow) + 'px';
    box.style.top = (rect.bottom + 4) + 'px';
  } else {
    box.style.maxHeight = Math.max(160, spaceAbove) + 'px';
    const actualH = Math.min(boxH, Math.max(160, spaceAbove));
    box.style.top = Math.max(8, rect.top - actualH - 4) + 'px';
  }
}

function attachCustomSelects() {
  document.querySelectorAll('select').forEach(sel => {
    if (sel.dataset.customSel) return;
    sel.dataset.customSel = '1';
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'custom-sel-btn';
        btn.className = 'cp-sel-btn';
    btn.style.cssText = 'width:100%;height:42px;min-height:42px;margin:0 0 8px;padding:0 12px;background:#ffffff;border:1px solid #cbd5e1;border-radius:10px;color:#0f172a;font-size:14px;font-weight:500;display:flex;align-items:center;justify-content:space-between;gap:8px;text-align:left;cursor:pointer;box-sizing:border-box;';

    if (sel.style.margin) btn.style.margin = sel.style.margin;
    else btn.style.margin = '0 0 8px 0';
    if (sel.style.flex) btn.style.flex = sel.style.flex;
    if (sel.style.width && sel.style.width !== 'auto') btn.style.width = sel.style.width;
    if (sel.style.padding) btn.style.padding = sel.style.padding;
    if (sel.style.fontSize) btn.style.fontSize = sel.style.fontSize;

    const syncLabel = () => {
      const hidden = sel.classList.contains('hidden');
      btn.style.display = hidden ? 'none' : 'flex';
      const curOpt = sel.options[sel.selectedIndex];
      const txt = curOpt ? curOpt.text : '— Выбрать —';
      btn.innerHTML = `<span style="flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${txt}</span><span style="color:#64748b;font-size:11px;flex-shrink:0;">▾</span>`;
    };

    sel.style.display = 'none';
    sel.parentNode.insertBefore(btn, sel.nextSibling);
    btn.onclick = () => openCustomSelectSheet(sel, btn);
    sel.addEventListener('change', syncLabel);
    const optObs = new MutationObserver(syncLabel);
    optObs.observe(sel, { childList: true, attributes: true, attributeFilter: ['class'] });
    syncLabel();
  });
}

async function importConsExcel(inp) {
  const file = inp.files?.[0];
  if (!file || typeof XLSX === 'undefined') return;
  try {
    const buf = await file.arrayBuffer();
    const wb = XLSX.read(buf, { type: 'array' });
    const rows = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1 });
    let colName = 0, colUnit = 1, colQty = 2, colPrice = 3, startRow = 0;
    for (let r = 0; r < Math.min(rows.length, 6); r++) {
      const cells = (rows[r] || []).map(c => String(c || '').trim().toLowerCase());
      const ni = cells.findIndex(c => c.includes('наимен') || c.includes('назван') || c.includes('матер') || c.includes('товар'));
      if (ni !== -1) {
        startRow = r + 1; colName = ni;
        const ui = cells.findIndex(c => c.includes('ед') || c === 'изм');
        const qi = cells.findIndex(c => c.includes('кол') || c.includes('остат'));
        const pi = cells.findIndex(c => c.includes('цен') || c.includes('стоим') || c.includes('закуп'));
        if (ui !== -1) colUnit = ui;
        if (qi !== -1) colQty = qi;
        if (pi !== -1) colPrice = pi;
        break;
      }
    }
    const parseNum = v => Number(String(v || '0').replace(/\s+/g, '').replace(',', '.').replace(/[^\d.]/g, '')) || 0;
    const toAdd = [];
    for (let i = startRow; i < rows.length; i++) {
      const r = rows[i];
      if (!r || !r.length) continue;
      const name = String(r[colName] || '').trim();
      if (!name || name.toLowerCase().includes('итого')) continue;
      toAdd.push({ name, unit: String(r[colUnit] || 'шт').trim() || 'шт', qty: parseNum(r[colQty]), price: parseNum(r[colPrice]) });
    }
    if (!toAdd.length) return alert('Не удалось распознать материалы в файле');
    await api('consumables', 'POST', toAdd);
    closeModal();
    await refresh();
    alert(`✅ Загружено позиций на склад: ${toAdd.length}`);
  } catch (e) { alert('Ошибка чтения Excel: ' + e.message); }
}

async function importEmpsExcel(inp) {
  const file = inp.files?.[0];
  if (!file || typeof XLSX === 'undefined') return;
  try {
    const buf = await file.arrayBuffer();
    const wb = XLSX.read(buf, { type: 'array' });
    const rows = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1 });
    let colName = 0, colJob = 1, colSal = 2, startRow = 0;
    for (let r = 0; r < Math.min(rows.length, 6); r++) {
      const cells = (rows[r] || []).map(c => String(c || '').trim().toLowerCase());
      const ni = cells.findIndex(c => c.includes('фио') || c.includes('имя') || c.includes('сотрудн'));
      if (ni !== -1) {
        startRow = r + 1; colName = ni;
        const ji = cells.findIndex(c => c.includes('должн') || c.includes('роль'));
        const si = cells.findIndex(c => c.includes('ставк') || c.includes('оклад') || c.includes('зп'));
        if (ji !== -1) colJob = ji;
        if (si !== -1) colSal = si;
        break;
      }
    }
    const parseNum = v => Number(String(v || '0').replace(/\s+/g, '').replace(',', '.').replace(/[^\d.]/g, '')) || 0;
    const toAdd = [];
    for (let i = startRow; i < rows.length; i++) {
      const r = rows[i];
      if (!r || !r.length) continue;
      const name = String(r[colName] || '').trim();
      if (!name) continue;
      const job = String(r[colJob] || 'Монтажник').trim() || 'Монтажник';
      const sal = parseNum(r[colSal]);
      const isForeman = job.toLowerCase().includes('прораб');
      toAdd.push({ name, role: isForeman ? 'foreman' : 'worker', job_title: job, pin: '1111', salary_type: sal > 15000 ? 'month' : 'day', base_salary: sal });
    }
    if (!toAdd.length) return alert('Не удалось распознать сотрудников в файле');
    await api('employees', 'POST', toAdd);
    closeModal();
    await refresh();
    alert(`✅ Загружено сотрудников: ${toAdd.length}`);
  } catch (e) { alert('Ошибка чтения Excel: ' + e.message); }
}

function openCustomDateSheet(inp) {
  let overlay = document.getElementById('custom-picker-overlay');
  if (!overlay) {
    overlay = document.createElement('div');
    overlay.id = 'custom-picker-overlay';
    overlay.style.cssText = 'position:fixed;inset:0;background:rgba(15,23,42,.55);z-index:2500;display:flex;align-items:center;justify-content:center;padding:12px;';
    overlay.onclick = e => { if (e.target === overlay) overlay.remove(); };
    document.body.appendChild(overlay);
  }
  const initIso = /^\d{4}-\d{2}-\d{2}$/.test(inp.value) ? inp.value : new Date().toISOString().slice(0, 10);
  let [calY, calM] = initIso.split('-').map(Number);
  calM -= 1;
  const months = ['Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь', 'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь'];

  const pick = iso => {
    inp.value = iso;
    overlay.remove();
    inp.dispatchEvent(new Event('change', { bubbles: true }));
    inp.dispatchEvent(new Event('input', { bubbles: true }));
  };

  const renderCal = () => {
    const firstDay = (new Date(calY, calM, 1).getDay() + 6) % 7;
    const daysInMonth = new Date(calY, calM + 1, 0).getDate();
    let grid = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'].map(d => `<div style="text-align:center;font-size:11px;color:#64748b;font-weight:bold;">${d}</div>`).join('');
    for (let i = 0; i < firstDay; i++) grid += '<div></div>';
    for (let d = 1; d <= daysInMonth; d++) {
      const iso = `${calY}-${String(calM + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      const isSel = iso === inp.value;
      grid += `<button type="button" data-iso="${iso}" style="margin:0;padding:7px 0;font-size:12px;border-radius:8px;background:${isSel ? '#059669' : '#fff'};color:${isSel ? '#fff' : '#1e293b'};border:1px solid ${isSel ? '#059669' : '#cbd5e1'};">${d}</button>`;
    }
    const todayIso = new Date().toISOString().slice(0, 10);
    const yestIso = new Date(Date.now() - 86400000).toISOString().slice(0, 10);

    overlay.innerHTML = `<div class="card" style="width:100%;max-width:340px;margin:0;padding:12px;border-radius:16px;box-shadow:0 12px 32px rgba(15,23,42,.25);">
      <div class="row" style="justify-content:space-between;margin-bottom:8px;">
        <strong style="font-size:14px;">📅 Выберите дату</strong>
        <button type="button" id="cd-close" class="btn-sm btn-icon" style="margin:0;">✕</button>
      </div>
      <div class="row" style="gap:6px;margin-bottom:8px;">
        <button type="button" id="cd-today" class="btn-sm" style="flex:1;margin:0;background:#dcfce7;color:#166534;">Сегодня</button>
        <button type="button" id="cd-yest" class="btn-sm" style="flex:1;margin:0;background:#f1f5f9;color:#334155;">Вчера</button>
      </div>
      <div class="row" style="justify-content:space-between;margin-bottom:6px;">
        <button type="button" id="cd-prev" class="btn-sm btn-dark" style="padding:4px 10px;margin:0;">◀</button>
        <strong style="font-size:13px;">${months[calM]} ${calY}</strong>
        <button type="button" id="cd-next" class="btn-sm btn-dark" style="padding:4px 10px;margin:0;">▶</button>
      </div>
      <div style="display:grid;grid-template-columns:repeat(7,1fr);gap:4px;">${grid}</div>
    </div>`;

    overlay.querySelector('#cd-close').onclick = () => overlay.remove();
    overlay.querySelector('#cd-today').onclick = () => pick(todayIso);
    overlay.querySelector('#cd-yest').onclick = () => pick(yestIso);
    overlay.querySelector('#cd-prev').onclick = () => { calM--; if (calM < 0) { calM = 11; calY--; } renderCal(); };
    overlay.querySelector('#cd-next').onclick = () => { calM++; if (calM > 11) { calM = 0; calY++; } renderCal(); };
    overlay.querySelectorAll('[data-iso]').forEach(b => { b.onclick = () => pick(b.dataset.iso); });
  };
  renderCal();
}

function attachCustomDatePickers() {
  document.querySelectorAll('input[type="date"]').forEach(inp => {
    if (inp.dataset.customDate || inp.classList.contains('hidden')) return;
    inp.dataset.customDate = '1';
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.style.cssText = 'width:100%;display:flex;justify-content:space-between;align-items:center;gap:6px;background:#f8fafc;color:#0f172a;border:1px solid #cbd5e1;border-radius:10px;padding:9px 10px;font-size:13px;font-weight:600;cursor:pointer;min-width:0;';
    if (inp.style.margin) btn.style.margin = inp.style.margin;
    else btn.style.margin = '0 0 8px 0';
    if (inp.style.flex) btn.style.flex = inp.style.flex;

    const syncDate = () => {
      const lbl = inp.value ? fmtDate(inp.value) : 'Выбрать дату';
      btn.innerHTML = `<span style="display:inline-flex;align-items:center;gap:6px;">${svgBox(UI_SVG_PATHS['📅'], 15)}<span>${lbl}</span></span><span style="color:#64748b;font-size:11px;">▾</span>`;
    };
    inp.style.display = 'none';
    inp.parentNode.insertBefore(btn, inp.nextSibling);
    btn.onclick = () => openCustomDateSheet(inp);
    inp.addEventListener('change', syncDate);
    syncDate();
  });
}

(function installUniversalVectorIconsAndGuards() {
  if (typeof UI_SVG_PATHS !== 'undefined') {
    const KEYS = Object.keys(UI_SVG_PATHS).sort((a, b) => b.length - a.length);
    const escRe = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const RX = new RegExp('(' + KEYS.map(escRe).join('|') + ')', 'g');
    const mkSvg = (path, sz = 15) => `<svg width="${sz}" height="${sz}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:inline-block;vertical-align:-2px;margin-right:4px;flex-shrink:0;">${path}</svg>`;

    window._sweepEmojis = function (root) {
      if (!root) return;
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
        acceptNode(node) {
          const p = node.parentElement;
          if (!p || ['SCRIPT', 'STYLE', 'TEXTAREA', 'INPUT', 'OPTION', 'SELECT'].includes(p.tagName)) return NodeFilter.FILTER_REJECT;
          RX.lastIndex = 0;
          return RX.test(node.nodeValue) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT;
        }
      });
      const nodes = [];
      let n;
      while ((n = walker.nextNode())) nodes.push(n);
      nodes.forEach(txtNode => {
        const parent = txtNode.parentElement;
        if (!parent) return;
        const sz = ['H1', 'H2'].includes(parent.tagName) ? 19 : (parent.tagName === 'H3' ? 17 : 15);
        RX.lastIndex = 0;
        const html = txtNode.nodeValue.replace(RX, m => UI_SVG_PATHS[m] ? mkSvg(UI_SVG_PATHS[m], sz) : m);
        if (html !== txtNode.nodeValue) {
          const span = document.createElement('span');
          span.innerHTML = html;
          txtNode.replaceWith(...span.childNodes);
        }
      });
    };
  }

  let scheduled = false;
  const runSweep = () => {
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(() => {
      scheduled = false;
      if (window._sweepEmojis) window._sweepEmojis(document.body);
      attachSearchClearBtns();
      attachCustomSelects();
      attachCustomDatePickers();
    });
  };

  document.addEventListener('click', e => {
    const btn = e.target.closest('#modal-body button.btn-green, #modal-body button.btn-blue, #modal-body button.btn-amber');
    if (!btn || btn.type === 'button' && !String(btn.getAttribute('onclick') || '').match(/save|add|create|confirm|submit|update|transfer|copy|run/i)) return;
    if (btn.dataset.busy === '1') { e.preventDefault(); e.stopImmediatePropagation(); return; }
    btn.dataset.busy = '1';
    setTimeout(() => { if (btn) delete btn.dataset.busy; }, 2200);
  }, true);

  const modalEl = document.getElementById('modal');
  if (modalEl) {
    modalEl.onclick = e => {
      if (e.target !== modalEl) return;
      const hasInputs = Array.from(modalEl.querySelectorAll('#modal-body input:not([type="hidden"]):not([type="file"]):not([type="checkbox"]):not([type="date"]), #modal-body textarea'))
        .some(inp => inp.value && inp.value.trim() !== '' && inp.value.trim() !== '0' && inp.value.trim() !== '1');
      if (hasInputs && !confirm('Закрыть окно? Введённые данные не сохранятся.')) return;
      closeModal();
    };
  }

  const obs = new MutationObserver(runSweep);
  const init = () => { runSweep(); obs.observe(document.body, { childList: true, subtree: true }); };
  if (document.readyState === 'loading') window.addEventListener('DOMContentLoaded', init);
  else init();
})();



const STORAGE_KEY = 'budget-flow-v1';
const form = document.getElementById('transactionForm');
const monthForm = document.getElementById('monthForm');
const transactionsBody = document.getElementById('transactionsBody');
const summaryCards = document.getElementById('summaryCards');
const categoryBreakdown = document.getElementById('categoryBreakdown');
const monthPicker = document.getElementById('monthPicker');
const monthTitle = document.getElementById('monthTitle');
const goalAmount = document.getElementById('goalAmount');
const goalProgress = document.getElementById('goalProgress');
const goalText = document.getElementById('goalText');
const searchInput = document.getElementById('searchInput');
const seedBtn = document.getElementById('seedBtn');
const exportBtn = document.getElementById('exportBtn');
const importInput = document.getElementById('importInput');
const emptyState = document.getElementById('emptyState');

const todayMonth = new Date().toISOString().slice(0,7);
const esc = (s='') => String(s).replace(/[&<>"']/g, m => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));

function load(){
  return JSON.parse(localStorage.getItem(STORAGE_KEY) || JSON.stringify({settings:{[todayMonth]:{budget:'',goal:''}},transactions:[]}));
}
function save(data){ localStorage.setItem(STORAGE_KEY, JSON.stringify(data)); }
function money(n){ return `${Number(n||0).toLocaleString('fr-CA',{maximumFractionDigits:2})} CAD`; }
function monthLabel(v){ const [y,m]=v.split('-'); return new Date(Number(y), Number(m)-1, 1).toLocaleDateString('fr-CA',{month:'long',year:'numeric'}); }

function buildMonthOptions(data){
  const set = new Set([todayMonth, ...Object.keys(data.settings||{}), ...data.transactions.map(t=>t.month)]);
  const months = [...set].filter(Boolean).sort().reverse();
  monthPicker.innerHTML = months.map(m => `<option value="${m}">${monthLabel(m)}</option>`).join('');
  if(!monthPicker.value) monthPicker.value = months[0] || todayMonth;
}

function getCurrentMonthData(data){
  const month = monthPicker.value || todayMonth;
  const settings = data.settings?.[month] || { budget:'', goal:'' };
  const search = searchInput.value.trim().toLowerCase();
  const tx = data.transactions.filter(t => t.month === month && (!search || `${t.description} ${t.category} ${t.note}`.toLowerCase().includes(search)));
  return {month, settings, tx};
}

function render(){
  const data = load();
  buildMonthOptions(data);
  const {month, settings, tx} = getCurrentMonthData(data);
  const income = tx.filter(t=>t.type==='income').reduce((a,b)=>a+Number(b.amount),0);
  const expense = tx.filter(t=>t.type==='expense').reduce((a,b)=>a+Number(b.amount),0);
  const balance = income - expense;
  const budget = Number(settings.budget || 0);
  const goal = Number(settings.goal || 0);
  const savingsProgress = goal ? Math.max(0, Math.min(100, Math.round((Math.max(balance,0)/goal)*100))) : 0;

  monthTitle.textContent = monthLabel(month);
  summaryCards.innerHTML = `
    <div class="summary-card income"><div class="label">Revenus</div><div class="value">${money(income)}</div></div>
    <div class="summary-card expense"><div class="label">Dépenses</div><div class="value">${money(expense)}</div></div>
    <div class="summary-card balance"><div class="label">Solde</div><div class="value">${money(balance)}</div></div>
    <div class="summary-card budget"><div class="label">Budget dépenses</div><div class="value">${budget?money(budget):'—'}</div></div>`;

  goalAmount.textContent = goal ? money(goal) : '—';
  goalProgress.style.width = `${savingsProgress}%`;
  goalText.textContent = goal ? `Progression: ${savingsProgress}% • Épargne nette actuelle: ${money(Math.max(balance,0))}` : `Ajoute un objectif d'épargne pour ce mois.`;

  const byCategory = {};
  tx.filter(t=>t.type==='expense').forEach(t=> byCategory[t.category] = (byCategory[t.category]||0) + Number(t.amount));
  const max = Math.max(1, ...Object.values(byCategory));
  categoryBreakdown.innerHTML = Object.entries(byCategory).sort((a,b)=>b[1]-a[1]).map(([cat,val]) =>
    `<div class="category-item"><div>${esc(cat)}</div><div class="bar-track"><div class="bar" style="width:${(val/max)*100}%"></div></div><div>${money(val)}</div></div>`
  ).join('') || '<div class="empty">Aucune dépense pour ce mois.</div>';

  const sorted = [...tx].sort((a,b)=> (b.date||'').localeCompare(a.date||''));
  transactionsBody.innerHTML = sorted.map(t => `
    <tr>
      <td><strong>${esc(t.description)}</strong><div class="mini-label">${esc(t.note||'')}</div></td>
      <td><span class="pill pill-${t.type}">${t.type === 'income' ? 'Revenu' : 'Dépense'}</span></td>
      <td>${esc(t.category)}</td>
      <td>${esc(t.date)}</td>
      <td class="amount-${t.type}">${t.type === 'income' ? '+' : '-'} ${money(t.amount)}</td>
      <td><button class="danger delete-btn" data-id="${t.id}">Supprimer</button></td>
    </tr>`).join('');
  emptyState.classList.toggle('hidden', sorted.length !== 0);

  monthForm.month.value = month;
  monthForm.budget.value = settings.budget || '';
  monthForm.goal.value = settings.goal || '';
  monthForm.monthNote.value = settings.note || '';
  form.month.value = month;
}

form.addEventListener('submit', e => {
  e.preventDefault();
  const data = load();
  const tx = Object.fromEntries(new FormData(form).entries());
  tx.id = crypto.randomUUID();
  data.transactions.unshift(tx);
  save(data);
  form.reset();
  form.month.value = monthPicker.value || todayMonth;
  render();
});

monthForm.addEventListener('submit', e => {
  e.preventDefault();
  const data = load();
  const v = Object.fromEntries(new FormData(monthForm).entries());
  data.settings[v.month] = { budget:v.budget, goal:v.goal, note:v.monthNote };
  save(data);
  render();
});

transactionsBody.addEventListener('click', e => {
  if(!e.target.classList.contains('delete-btn')) return;
  const data = load();
  data.transactions = data.transactions.filter(t => t.id !== e.target.dataset.id);
  save(data);
  render();
});

monthPicker.addEventListener('change', render);
searchInput.addEventListener('input', render);
seedBtn.addEventListener('click', () => {
  const data = load();
  if(data.transactions.length) return;
  data.settings = {
    [todayMonth]: { budget: 2800, goal: 700, note: 'Mois de contrôle des dépenses' }
  };
  data.transactions = [
    { id: crypto.randomUUID(), description:'Salaire', amount:4200, type:'income', category:'Salaire', date:`${todayMonth}-01`, month:todayMonth, note:'Paie principale' },
    { id: crypto.randomUUID(), description:'Loyer', amount:950, type:'expense', category:'Loyer', date:`${todayMonth}-02`, month:todayMonth, note:'' },
    { id: crypto.randomUUID(), description:'Hydro', amount:78, type:'expense', category:'Factures', date:`${todayMonth}-03`, month:todayMonth, note:'' },
    { id: crypto.randomUUID(), description:'Épicerie', amount:260, type:'expense', category:'Alimentation', date:`${todayMonth}-05`, month:todayMonth, note:'' },
    { id: crypto.randomUUID(), description:'STM / transport', amount:97, type:'expense', category:'Transport', date:`${todayMonth}-06`, month:todayMonth, note:'' },
    { id: crypto.randomUUID(), description:'Mise épargne', amount:400, type:'expense', category:'Épargne', date:`${todayMonth}-08`, month:todayMonth, note:'virement vers compte épargne' }
  ];
  save(data); render();
});

exportBtn.addEventListener('click', () => {
  const blob = new Blob([JSON.stringify(load(), null, 2)], { type:'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = 'budgetflow-export.json'; a.click();
  URL.revokeObjectURL(url);
});

importInput.addEventListener('change', async e => {
  const file = e.target.files[0]; if(!file) return;
  try {
    const data = JSON.parse(await file.text());
    if(!data || !Array.isArray(data.transactions)) throw new Error('invalid');
    save(data); render();
  } catch { alert('Import JSON invalide'); }
  e.target.value = '';
});

render();

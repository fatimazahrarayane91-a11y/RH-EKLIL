// ═══ Attendance Page ══════════════════════════════════════════════════════════
import React, { useState, useEffect, useCallback } from 'react';
import { Plus, Download, Printer } from 'lucide-react';
import { Modal, Table, PageHeader, SearchBar, Input, Select, Field, Badge, Avatar, StatCard, EmptyState, Spinner, Tabs } from '../components/UI.jsx';
import api from '../utils/api.js';
import { generateAttendancePDF } from '../utils/pdf.js';
import { exportAttendanceExcel } from '../utils/excel.js';

const MONTHS = ['Janvier','Février','Mars','Avril','Mai','Juin','Juillet','Août','Septembre','Octobre','Novembre','Décembre'];
const STATUTS_ATT = ['Présent','Absent','Retard','Congé','Mission'];
const STATUT_COLORS = { Présent:'success', Absent:'danger', Retard:'warning', Congé:'info', Mission:'purple' };

export function Attendance() {
  const [records, setRecords]   = useState([]);
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading]   = useState(true);
  const [modal, setModal]       = useState(null);
  const [view, setView]         = useState('daily');
  const [selDate, setSelDate]   = useState(new Date().toISOString().slice(0,10));
  const [selMonth, setSelMonth] = useState(new Date().getMonth());
  const [selYear, setSelYear]   = useState(new Date().getFullYear());
  const [selSite, setSelSite]   = useState('Tous');
  const [search, setSearch]     = useState('');
  const [company, setCompany]   = useState({});

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const q = new URLSearchParams({ date: selDate, mois: selMonth+1, annee: selYear });
      const [att, emps, settings] = await Promise.all([
        api.attendance.list(q.toString()).catch(()=>[]),
        api.employees.list().catch(()=>[]),
        api.settings.get().catch(()=>{}),
      ]);
      setRecords(Array.isArray(att) ? att : []);
      setEmployees((Array.isArray(emps) ? emps : []).filter(e=>!e.archived));
      setCompany(settings||{});
    } finally { setLoading(false); }
  }, [selDate, selMonth, selYear]);

  useEffect(() => { load(); }, [load]);

  const addRecord = async (form) => {
    await api.attendance.create(form).catch(() => {});
    setModal(null); load();
  };

  const filtered = records.filter(r => {
    const q = search.toLowerCase();
    return (!q || (r.nom||'').toLowerCase().includes(q)) && (selSite==='Tous' || r.site===selSite);
  });

  const filteredEmps = employees.filter(e => selSite==='Tous' || e.site===selSite);
  const sites = ['Tous', ...new Set(employees.map(e=>e.site).filter(Boolean))];

  const monthSummary = employees.map(emp => {
    const empRecs = records.filter(r => r.employeeId===emp.id || r.employee_id===emp.id);
    return {
      ...emp,
      presents: empRecs.filter(r=>r.statut==='Présent').length,
      absents: empRecs.filter(r=>r.statut==='Absent').length,
      retards: empRecs.filter(r=>r.statut==='Retard').length,
      conges: empRecs.filter(r=>r.statut==='Congé').length,
    };
  });

  return (
    <div className="space-y-5">
      <PageHeader title="Présences & Absences" icon="📋"
        actions={<>
          <button onClick={()=>exportAttendanceExcel(filtered)} className="btn-secondary"><Download size={16}/> Excel</button>
          <button onClick={()=>generateAttendancePDF(filteredEmps, selDate, company, selSite)} className="btn-secondary"><Printer size={16}/> Feuille PDF</button>
          <button onClick={()=>setModal({type:'form'})} className="btn-primary"><Plus size={16}/> Ajouter</button>
        </>}
      />

      <Tabs tabs={[{key:'daily',label:'Journalier',icon:'📅'},{key:'monthly',label:'Mensuel',icon:'📊'},{key:'sheet',label:'Feuille',icon:'🖨️'}]} active={view} onChange={setView} />

      {/* Filters */}
      <div className="card p-4 flex flex-wrap gap-3">
        {view==='daily' && <input type="date" value={selDate} onChange={e=>setSelDate(e.target.value)} className="input w-40" />}
        {view!=='daily' && <>
          <select value={selMonth} onChange={e=>setSelMonth(Number(e.target.value))} className="input w-36">{MONTHS.map((m,i)=><option key={i} value={i}>{m}</option>)}</select>
          <input type="number" value={selYear} onChange={e=>setSelYear(Number(e.target.value))} className="input w-24" />
        </>}
        <select value={selSite} onChange={e=>setSelSite(e.target.value)} className="input w-40">
          {sites.map(s=><option key={s}>{s}</option>)}
        </select>
        <SearchBar value={search} onChange={setSearch} placeholder="Nom employé…" />
      </div>

      {/* Sheet View */}
      {view==='sheet' && (
        <div className="card p-6">
          <h3 className="font-bold text-lg mb-1">Feuille de Présence Journalière</h3>
          <p className="text-sm text-gray-500 mb-4">Logo uniquement, sans coordonnées entreprise · Filtrée par site</p>
          <div className="grid grid-cols-2 gap-4 mb-4">
            <div><label className="label">Site</label>
              <select value={selSite} onChange={e=>setSelSite(e.target.value)} className="input">{sites.map(s=><option key={s}>{s}</option>)}</select>
            </div>
            <div><label className="label">Date</label><input type="date" value={selDate} onChange={e=>setSelDate(e.target.value)} className="input"/></div>
          </div>
          <p className="text-sm text-gray-500 mb-4">Employés: {filteredEmps.length}</p>
          <button onClick={()=>generateAttendancePDF(filteredEmps, selDate, company, selSite)} className="btn-primary"><Printer size={16}/> Imprimer la feuille</button>
        </div>
      )}

      {/* Daily View */}
      {view==='daily' && (
        <Table
          cols={[
            { label:'Employé', render: r => <div className="flex items-center gap-2"><Avatar nom={r.nom} size={8}/><span className="font-medium text-sm">{r.nom||'—'}</span></div> },
            { label:'Statut', render: r => <Badge text={r.statut} variant={STATUT_COLORS[r.statut]||'default'} /> },
            { label:'Heures', render: r => <span className="text-sm">{r.heures||'—'}</span> },
            { label:'Motif', render: r => <span className="text-sm text-gray-500">{r.motif||'—'}</span> },
            { label:'', render: r => <button onClick={()=>api.attendance.delete(r.id).then(load)} className="text-red-400 hover:text-red-600 text-xs">🗑️</button>, align:'right' },
          ]}
          rows={filtered} loading={loading}
        />
      )}

      {/* Monthly View */}
      {view==='monthly' && (
        <Table
          cols={[
            { label:'Employé', render: e => <div className="flex items-center gap-2"><Avatar nom={e.nom} size={8}/><div><p className="font-semibold text-sm">{e.nom}</p><p className="text-xs text-gray-500">{e.departement}</p></div></div> },
            { label:'Présents', render: e => <Badge text={e.presents} variant="success" /> },
            { label:'Absents', render: e => <Badge text={e.absents} variant="danger" /> },
            { label:'Retards', render: e => <Badge text={e.retards} variant="warning" /> },
            { label:'Congés', render: e => <Badge text={e.conges} variant="info" /> },
          ]}
          rows={monthSummary} loading={loading}
        />
      )}

      {/* Add record modal */}
      {modal?.type==='form' && (
        <Modal open title="Enregistrer une présence" onClose={()=>setModal(null)} size="md"
          footer={<>
            <button onClick={()=>setModal(null)} className="btn-secondary">Annuler</button>
            <button onClick={()=>addRecord(modal.form||{})} className="btn-primary">Enregistrer</button>
          </>}>
          <div className="grid grid-cols-2 gap-4">
            <Select label="Employé" value={modal.form?.employeeId||''} onChange={v=>setModal(m=>({...m,form:{...m.form,employeeId:v,nom:employees.find(e=>e.id==v)?.nom}}))}
              options={employees.map(e=>({value:e.id,label:e.nom}))} placeholder="— Choisir —" className="col-span-2" />
            <Input label="Date" type="date" value={modal.form?.date||selDate} onChange={v=>setModal(m=>({...m,form:{...m.form,date:v}}))} />
            <Select label="Statut" value={modal.form?.statut||'Présent'} onChange={v=>setModal(m=>({...m,form:{...m.form,statut:v}}))}
              options={STATUTS_ATT} />
            <Input label="Heures" value={modal.form?.heures||''} onChange={v=>setModal(m=>({...m,form:{...m.form,heures:v}}))} placeholder="08:00" />
            <Input label="Motif (si absence)" value={modal.form?.motif||''} onChange={v=>setModal(m=>({...m,form:{...m.form,motif:v}}))} />
          </div>
        </Modal>
      )}
    </div>
  );
}

// ═══ Leaves Page ══════════════════════════════════════════════════════════════
const LEAVE_TYPES = ['Congé annuel payé','Congé maladie','Congé sans solde','Congé exceptionnel','Maternité / Paternité'];
const ANNUAL_QUOTA = 18;

export function Leaves() {
  const [leaves, setLeaves]       = useState([]);
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading]     = useState(true);
  const [modal, setModal]         = useState(null);
  const [search, setSearch]       = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    const [lv, emps] = await Promise.all([
      api.leaves.list().catch(()=>[]),
      api.employees.list().catch(()=>[]),
    ]);
    setLeaves(Array.isArray(lv)?lv:[]);
    setEmployees((Array.isArray(emps)?emps:[]).filter(e=>!e.archived));
    setLoading(false);
  }, []);

  useEffect(()=>{ load(); },[load]);

  const saveLeave = async (form) => {
    if (form.id) await api.leaves.update(form.id, form).catch(()=>{});
    else await api.leaves.create(form).catch(()=>{});
    setModal(null); load();
  };

  const approve = async (id) => { await api.leaves.approve(id).catch(()=>{}); load(); };
  const reject  = async (id) => { await api.leaves.reject(id).catch(()=>{}); load(); };
  const del     = async (id) => { await api.leaves.delete(id).catch(()=>{}); load(); };

  const getBalance = (empId) => {
    const consumed = leaves.filter(l=>l.employeeId===empId&&l.statut==='Approuvé'&&l.type==='Congé annuel payé').reduce((s,l)=>s+(l.jours||0),0);
    return { quota:ANNUAL_QUOTA, consumed, remaining:Math.max(0,ANNUAL_QUOTA-consumed) };
  };

  const countDays = (d1,d2) => {
    if (!d1||!d2) return 0;
    const s=new Date(d1),e=new Date(d2); let c=0,cur=new Date(s);
    while(cur<=e){if(cur.getDay()!==0)c++;cur.setDate(cur.getDate()+1);}
    return c;
  };

  const STATUS_C = { 'En attente':'warning', Approuvé:'success', Refusé:'danger' };
  const filtered = leaves.filter(l=>{
    const q=search.toLowerCase();
    return !q||(l.nom||'').toLowerCase().includes(q);
  });

  return (
    <div className="space-y-5">
      <PageHeader title="Gestion des Congés" icon="🏖️"
        actions={<button onClick={()=>setModal({type:'form',leave:null})} className="btn-primary"><Plus size={16}/> Nouveau congé</button>}
      />

      {/* Quotas per employee */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {employees.slice(0,8).map(emp => {
          const bal = getBalance(emp.id);
          const pct = Math.round((bal.consumed/bal.quota)*100);
          return (
            <div key={emp.id} className="card p-3">
              <div className="flex items-center gap-2 mb-2"><Avatar nom={emp.nom} size={7}/><p className="font-semibold text-sm truncate">{emp.nom}</p></div>
              <div className="flex justify-between text-xs text-gray-500 mb-1"><span>Congés annuels</span><span className={pct>=80?'text-red-500 font-bold':'font-semibold'}>{bal.consumed}/{bal.quota} j</span></div>
              <div className="h-1.5 rounded-full bg-gray-100 dark:bg-gray-800"><div className="h-full rounded-full transition-all" style={{width:`${Math.min(100,pct)}%`, background:pct>=80?'#ef4444':pct>=50?'#f59e0b':'#10b981'}}/></div>
            </div>
          );
        })}
      </div>

      <SearchBar value={search} onChange={setSearch} placeholder="Rechercher par employé…" />

      <Table
        cols={[
          { label:'Employé', render: l => <div className="flex items-center gap-2"><Avatar nom={l.nom} size={8}/><span className="font-medium text-sm">{l.nom||'—'}</span></div> },
          { label:'Type', render: l => <span className="text-sm">{l.type}</span> },
          { label:'Début', render: l => <span className="text-sm">{l.dateDebut}</span> },
          { label:'Fin', render: l => <span className="text-sm">{l.dateFin}</span> },
          { label:'Jours', render: l => <Badge text={`${l.jours||0} j`} variant="info" /> },
          { label:'Statut', render: l => <Badge text={l.statut||'En attente'} variant={STATUS_C[l.statut]||'default'} /> },
          { label:'Actions', align:'right', render: l => (
            <div className="flex justify-end gap-1">
              {l.statut==='En attente' && <>
                <button onClick={()=>approve(l.id)} className="p-1 rounded text-emerald-600 hover:bg-emerald-50 text-xs font-bold">✓ Approuver</button>
                <button onClick={()=>reject(l.id)} className="p-1 rounded text-red-500 hover:bg-red-50 text-xs">✕ Refuser</button>
              </>}
              <button onClick={()=>del(l.id)} className="p-1 rounded text-gray-400 hover:text-red-500 text-xs">🗑️</button>
            </div>
          )},
        ]}
        rows={filtered} loading={loading}
      />

      {/* Form */}
      {modal?.type==='form' && (
        <Modal open title="Demande de congé" onClose={()=>setModal(null)} size="md"
          footer={<><button onClick={()=>setModal(null)} className="btn-secondary">Annuler</button><button onClick={()=>saveLeave(modal.f||{})} className="btn-primary">Enregistrer</button></>}>
          {(() => {
            const f = modal.f||{type:LEAVE_TYPES[0],statut:'En attente'};
            const jours = countDays(f.dateDebut, f.dateFin);
            const empId = f.employeeId;
            const bal = empId ? getBalance(empId) : null;
            return (
              <div className="space-y-4">
                <Select label="Employé" value={f.employeeId||''} onChange={v=>setModal(m=>({...m,f:{...m.f,employeeId:v,nom:employees.find(e=>e.id==v)?.nom}}))}
                  options={employees.map(e=>({value:e.id,label:e.nom}))} placeholder="— Choisir —" required />
                <Select label="Type de congé" value={f.type||LEAVE_TYPES[0]} onChange={v=>setModal(m=>({...m,f:{...m.f,type:v}}))}
                  options={LEAVE_TYPES} />
                <div className="grid grid-cols-2 gap-3">
                  <Input label="Date début" type="date" value={f.dateDebut||''} onChange={v=>setModal(m=>({...m,f:{...m.f,dateDebut:v,jours:countDays(v,m.f?.dateFin)}}))} />
                  <Input label="Date fin" type="date" value={f.dateFin||''} onChange={v=>setModal(m=>({...m,f:{...m.f,dateFin:v,jours:countDays(m.f?.dateDebut,v)}}))} />
                </div>
                {jours > 0 && (
                  <div className={`p-3 rounded-lg text-sm font-medium ${bal&&jours>bal.remaining?'bg-red-50 dark:bg-red-950 text-red-700':'bg-blue-50 dark:bg-blue-950 text-blue-700'}`}>
                    📅 {jours} jour(s) ouvrable(s) {bal ? `· Solde restant: ${bal.remaining} j` : ''}
                    {bal && jours > bal.remaining && ' ⚠️ Dépassement du quota!'}
                  </div>
                )}
                <Input label="Motif" value={f.motif||''} onChange={v=>setModal(m=>({...m,f:{...m.f,motif:v}}))} />
                <Select label="Statut" value={f.statut||'En attente'} onChange={v=>setModal(m=>({...m,f:{...m.f,statut:v}}))}
                  options={['En attente','Approuvé','Refusé']} />
              </div>
            );
          })()}
        </Modal>
      )}
    </div>
  );
}

// ═══ Bank Transfer / Virement Page ═══════════════════════════════════════════
export function Virement() {
  const [employees, setEmployees] = useState([]);
  const [payrolls, setPayrolls]   = useState([]);
  const [rows, setRows]           = useState([]);
  const [month, setMonth]         = useState(new Date().getMonth()+1);
  const [year, setYear]           = useState(new Date().getFullYear());
  const [company, setCompany]     = useState({});
  const [loading, setLoading]     = useState(true);

  const { exportVirementExcel: exportXls } = require('../utils/excel.js');

  useEffect(() => {
    Promise.all([api.employees.list().catch(()=>[]), api.payroll.list(`mois=${month}&annee=${year}`).catch(()=>[]), api.settings.get().catch(()=>{})]).then(([emps,pays,s])=>{
      const activeEmps = (Array.isArray(emps)?emps:[]).filter(e=>!e.archived&&e.rib);
      const initRows = activeEmps.map(e=>{
        const pay = (Array.isArray(pays)?pays:[]).find(p=>p.employeeId===e.id||p.employee_id===e.id);
        return { id:e.id, nom:e.nom, nomBanque:e.nomBanque||'—', rib:e.rib, montant:pay?.net_a_payer||e.salaire||0, inclus:true };
      });
      setEmployees(Array.isArray(emps)?emps:[]);
      setPayrolls(Array.isArray(pays)?pays:[]);
      setRows(initRows);
      setCompany(s||{});
      setLoading(false);
    });
  },[month,year]);

  const included = rows.filter(r=>r.inclus);
  const total = included.reduce((s,r)=>s+Number(r.montant||0),0);

  return (
    <div className="space-y-5">
      <PageHeader title="Ordre de Virement Bancaire" icon="🏦"
        actions={<>
          <button onClick={()=>{ const {exportVirementExcel}=require('../utils/excel.js');exportVirementExcel(included,month,year);}} className="btn-secondary"><Download size={16}/> Excel</button>
          <button onClick={()=>generateVirementPDF(included,company,month,year)} className="btn-primary"><Printer size={16}/> PDF Ordre de virement</button>
        </>}
      />

      <div className="card p-4">
        <p className="text-xs text-gray-500 italic mb-3">Nous vous prions de bien vouloir effectuer le virement des montants ci-dessous au profit des salariés concernés.</p>
        <div className="flex flex-wrap gap-3 mb-4">
          <select value={month} onChange={e=>setMonth(Number(e.target.value))} className="input w-36">{MONTHS.map((m,i)=><option key={i} value={i+1}>{m}</option>)}</select>
          <input type="number" value={year} onChange={e=>setYear(Number(e.target.value))} className="input w-24" />
          {company.ribSociete && <div className="flex items-center gap-2 px-3 py-2 bg-blue-50 dark:bg-blue-950 rounded-lg text-sm text-blue-700 dark:text-blue-300">🏛️ Compte: <span className="font-mono">{company.ribSociete}</span></div>}
        </div>
        <div className="bg-blue-50 dark:bg-blue-950/30 rounded-lg p-3 flex gap-6 text-sm mb-4">
          <span className="text-blue-700 dark:text-blue-300">Virements: <b>{included.length}</b></span>
          <span className="text-blue-700 dark:text-blue-300">Total: <b>{total.toLocaleString('fr-MA')} DH</b></span>
          <span className="text-blue-700 dark:text-blue-300">Mois: <b>{MONTHS[month-1]} {year}</b></span>
        </div>
        {loading ? <Spinner /> : (
          <div className="overflow-x-auto rounded-xl border border-gray-200 dark:border-gray-800">
            <table className="w-full">
              <thead className="bg-primary-600 text-white text-sm">
                <tr><th className="px-4 py-3 text-left w-8">✓</th><th className="px-4 py-3 text-left">Nom & Prénom</th><th className="px-4 py-3 text-left">Banque</th><th className="px-4 py-3 text-left">RIB</th><th className="px-4 py-3 text-right">Montant (DH)</th></tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                {rows.map((r,i)=>(
                  <tr key={r.id} className={`bg-white dark:bg-gray-900 ${!r.inclus?'opacity-40':''}`}>
                    <td className="px-4 py-3"><input type="checkbox" checked={r.inclus} onChange={e=>setRows(prev=>prev.map(x=>x.id===r.id?{...x,inclus:e.target.checked}:x))} className="accent-primary-600"/></td>
                    <td className="px-4 py-3 font-semibold text-sm">{r.nom}</td>
                    <td className="px-4 py-3 text-sm text-gray-500">{r.nomBanque}</td>
                    <td className="px-4 py-3 font-mono text-xs">{r.rib}</td>
                    <td className="px-4 py-3 text-right"><input type="number" value={r.montant} onChange={e=>setRows(prev=>prev.map(x=>x.id===r.id?{...x,montant:e.target.value}:x))} className="w-28 text-right text-sm font-bold text-primary-600 border border-gray-200 dark:border-gray-700 rounded px-2 py-1 bg-transparent"/></td>
                  </tr>
                ))}
                <tr className="bg-primary-600 text-white font-bold">
                  <td colSpan={4} className="px-4 py-3">TOTAL — {included.length} virement(s)</td>
                  <td className="px-4 py-3 text-right">{total.toLocaleString('fr-MA')} DH</td>
                </tr>
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

// ═══ Reports Page ══════════════════════════════════════════════════════════════
export function Reports() {
  const [tab, setTab] = useState('employees');
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(false);
  const [year, setYear] = useState(new Date().getFullYear());

  const loadReport = useCallback(async (type) => {
    setLoading(true);
    const q = `annee=${year}`;
    try {
      const res = await api.reports[type]?.(q) || [];
      setData(Array.isArray(res) ? res : []);
    } finally { setLoading(false); }
  },[year]);

  useEffect(()=>{ loadReport(tab); },[tab,year,loadReport]);

  const TABS = [{key:'employees',label:'Employés',icon:'👥'},{key:'payroll',label:'Paie',icon:'💰'},{key:'attendance',label:'Présences',icon:'📋'},{key:'leaves',label:'Congés',icon:'🏖️'}];

  return (
    <div className="space-y-5">
      <PageHeader title="Rapports" icon="📊"
        actions={<button onClick={()=>{ const {exportToExcel}=require('../utils/excel.js'); exportToExcel([Object.keys(data[0]||{}), ...data.map(Object.values)], `rapport_${tab}`); }} className="btn-secondary"><Download size={16}/> Excel</button>}
      />
      <Tabs tabs={TABS} active={tab} onChange={t=>{setTab(t);}} />
      <div className="card p-4 flex gap-3">
        <input type="number" value={year} onChange={e=>setYear(Number(e.target.value))} className="input w-24" placeholder="Année"/>
      </div>
      {loading ? <Spinner/> : data.length === 0 ? <EmptyState icon="📊" title="Aucun rapport disponible" /> : (
        <div className="overflow-x-auto rounded-xl border border-gray-200 dark:border-gray-800">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700">
              <tr>{Object.keys(data[0]||{}).map(k=><th key={k} className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wide">{k}</th>)}</tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
              {data.map((row,i)=><tr key={i} className="hover:bg-gray-50 dark:hover:bg-gray-800/40">{Object.values(row).map((v,j)=><td key={j} className="px-4 py-3 text-gray-700 dark:text-gray-300">{String(v||'—')}</td>)}</tr>)}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

// ═══ Users Page ══════════════════════════════════════════════════════════════
const ALL_PERMS = [
  {key:'view',label:'Voir les employés'},{key:'add',label:'Ajouter employé'},{key:'edit',label:'Modifier employé'},
  {key:'delete',label:'Supprimer employé'},{key:'salary',label:'Salaires & RIB'},{key:'payslip',label:'Fiches de paie'},
  {key:'documents',label:'Documents'},{key:'reports',label:'Rapports'},{key:'import',label:'Import/Export'},
  {key:'users',label:'Utilisateurs'},{key:'settings',label:'Paramètres'},{key:'leaves',label:'Congés'},{key:'attendance',label:'Présences'},
];

const ROLES = ['admin','rh','comptable','lecteur'];

export function Users() {
  const [users, setUsers]     = useState([]);
  const [loading, setLoading] = useState(true);
  const [modal, setModal]     = useState(null);

  const load = async () => {
    setLoading(true);
    const u = await api.users.list().catch(()=>[]);
    setUsers(Array.isArray(u)?u:[]);
    setLoading(false);
  };
  useEffect(()=>{ load(); },[]);

  const save = async (form) => {
    if (form.id) await api.users.update(form.id, form).catch(()=>{});
    else await api.users.create(form).catch(()=>{});
    setModal(null); load();
  };

  const del = async (id) => { await api.users.delete(id).catch(()=>{}); load(); };

  return (
    <div className="space-y-5">
      <PageHeader title="Utilisateurs & Rôles" icon="🔒"
        actions={<button onClick={()=>setModal({type:'form',user:null})} className="btn-primary"><Plus size={16}/> Nouvel utilisateur</button>}
      />
      <Table
        cols={[
          {label:'Utilisateur', render:u=><div className="flex items-center gap-2"><Avatar nom={u.nom} size={8}/><div><p className="font-semibold text-sm">{u.nom}</p><p className="text-xs text-gray-500 font-mono">{u.username}</p></div></div>},
          {label:'Rôle', render:u=><Badge text={u.role} variant={{admin:'danger',rh:'info',comptable:'warning',lecteur:'default'}[u.role]||'default'} />},
          {label:'Permissions', render:u=><p className="text-xs text-gray-500">{(u.perms||[]).slice(0,3).join(', ')}{(u.perms||[]).length>3?` +${(u.perms||[]).length-3}`:''}</p>},
          {label:'', align:'right', render:u=><div className="flex justify-end gap-1"><button onClick={()=>setModal({type:'form',user:u})} className="text-amber-500 p-1">✏️</button><button onClick={()=>del(u.id)} className="text-red-500 p-1">🗑️</button></div>},
        ]}
        rows={users} loading={loading}
      />
      {modal?.type==='form' && (
        <Modal open title={modal.user?'Modifier utilisateur':'Nouvel utilisateur'} onClose={()=>setModal(null)} size="md"
          footer={<><button onClick={()=>setModal(null)} className="btn-secondary">Annuler</button><button onClick={()=>save(modal.f||{})} className="btn-primary">Enregistrer</button></>}>
          {(() => {
            const f = modal.f || { ...(modal.user||{}), perms: modal.user?.perms||['view'] };
            const upd = v => setModal(m=>({...m,f:{...(m.f||modal.user||{}), ...v}}));
            return (
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-3">
                  <Input label="Nom complet" value={f.nom||''} onChange={v=>upd({nom:v})} required />
                  <Input label="Nom d'utilisateur" value={f.username||''} onChange={v=>upd({username:v})} required />
                  <Input label="Mot de passe" type="password" value={f.password||''} onChange={v=>upd({password:v})} />
                  <Select label="Rôle" value={f.role||'lecteur'} onChange={v=>upd({role:v})} options={ROLES} />
                </div>
                <div>
                  <p className="label mb-2">Permissions</p>
                  <div className="grid grid-cols-2 gap-2">
                    {ALL_PERMS.map(p=>(
                      <label key={p.key} className={`flex items-center gap-2 p-2 rounded-lg cursor-pointer text-sm transition-colors ${(f.perms||[]).includes(p.key)?'bg-primary-50 dark:bg-primary-950 text-primary-700 dark:text-primary-300':'hover:bg-gray-50 dark:hover:bg-gray-800 text-gray-600 dark:text-gray-400'}`}>
                        <input type="checkbox" checked={(f.perms||[]).includes(p.key)} onChange={e=>{const ps=e.target.checked?[...(f.perms||[]),p.key]:(f.perms||[]).filter(x=>x!==p.key);upd({perms:ps});}} className="accent-primary-600"/>
                        {p.label}
                      </label>
                    ))}
                  </div>
                </div>
              </div>
            );
          })()}
        </Modal>
      )}
    </div>
  );
}

// ═══ Settings Page ══════════════════════════════════════════════════════════
import { useRef } from 'react';

export function Settings() {
  const [form, setForm]   = useState({});
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const logoRef = useRef();

  useEffect(() => {
    api.settings.get().then(s => setForm(s||{})).catch(()=>{});
  },[]);

  const handleLogo = e => {
    const f=e.target.files[0]; if(!f) return;
    const r=new FileReader(); r.onload=ev=>setForm(x=>({...x,logo:ev.target.result})); r.readAsDataURL(f);
  };

  const save = async () => {
    setSaving(true);
    await api.settings.update(form).catch(()=>{});
    setSaving(false); setSaved(true); setTimeout(()=>setSaved(false),3000);
  };

  const s = k => v => setForm(x=>({...x,[k]:v}));

  return (
    <div className="max-w-2xl space-y-6">
      <PageHeader title="Paramètres" icon="⚙️" subtitle="Configuration de l'organisation" />
      <div className="card p-6 space-y-6">
        {/* Logo */}
        <div>
          <p className="label mb-3">Logo de l'organisation</p>
          <div className="flex items-center gap-4">
            {form.logo
              ? <img src={form.logo} className="h-16 max-w-xs object-contain rounded-lg border border-gray-200 dark:border-gray-700" alt="Logo"/>
              : <div className="h-16 w-32 rounded-lg border-2 border-dashed border-gray-300 dark:border-gray-700 flex items-center justify-center text-gray-400 text-xs">Pas de logo</div>
            }
            <div className="flex flex-col gap-2">
              <button onClick={()=>logoRef.current.click()} className="btn-secondary text-xs">📷 Changer le logo</button>
              {form.logo && <button onClick={()=>setForm(x=>({...x,logo:null}))} className="btn-danger text-xs">🗑️ Supprimer</button>}
            </div>
            <input type="file" accept="image/*" ref={logoRef} onChange={handleLogo} className="hidden"/>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <Input label="Nom de l'organisation" value={form.nom||''} onChange={s('nom')} required className="col-span-2"/>
          <Input label="Adresse" value={form.adresse||''} onChange={s('adresse')} className="col-span-2"/>
          <Input label="Téléphone" type="tel" value={form.telephone||''} onChange={s('telephone')}/>
          <Input label="Email" type="email" value={form.email||''} onChange={s('email')}/>
          <Input label="ICE" value={form.ice||''} onChange={s('ice')}/>
          <Input label="IF (Identifiant Fiscal)" value={form.if_fiscal||''} onChange={s('if_fiscal')}/>
          <Input label="RC" value={form.rc||''} onChange={s('rc')}/>
          <Input label="N° CNSS Employeur" value={form.cnssEmployeur||''} onChange={s('cnssEmployeur')}/>
          <Input label="🏦 RIB de la société" value={form.ribSociete||''} onChange={s('ribSociete')} className="col-span-2"/>
          <Input label="🏛️ Banque de la société" value={form.nomBanqueSociete||''} onChange={s('nomBanqueSociete')} className="col-span-2"/>
        </div>
        <div className="flex justify-end">
          <button onClick={save} disabled={saving} className="btn-primary">
            {saving ? '⏳ Enregistrement…' : saved ? '✅ Enregistré!' : '💾 Enregistrer'}
          </button>
        </div>
      </div>

      {/* Backup */}
      <div className="card p-6">
        <p className="font-bold text-gray-900 dark:text-white mb-4">💾 Sauvegarde des données</p>
        <div className="grid grid-cols-2 gap-4">
          <div className="p-4 bg-emerald-50 dark:bg-emerald-950/30 rounded-xl border border-emerald-200 dark:border-emerald-900">
            <p className="font-semibold text-emerald-700 dark:text-emerald-400 text-sm mb-2">📥 Créer une sauvegarde</p>
            <p className="text-xs text-gray-500 mb-3">Exportez toutes les données en JSON</p>
            <button onClick={()=>api.backup.create().catch(()=>{})} className="btn-secondary text-xs">⬇️ Télécharger</button>
          </div>
          <div className="p-4 bg-amber-50 dark:bg-amber-950/30 rounded-xl border border-amber-200 dark:border-amber-900">
            <p className="font-semibold text-amber-700 dark:text-amber-400 text-sm mb-2">⬆️ Restaurer</p>
            <p className="text-xs text-gray-500 mb-3">⚠️ Remplace toutes les données</p>
            <button className="btn-secondary text-xs">📂 Choisir un fichier</button>
          </div>
        </div>
      </div>
    </div>
  );
}

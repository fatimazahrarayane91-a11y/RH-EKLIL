import React, { useState, useEffect, useCallback } from 'react';
import { Plus, Download, Printer, ChevronDown } from 'lucide-react';
import { Modal, Table, PageHeader, SearchBar, Input, Select, Textarea, Field, Badge, Avatar, Spinner, EmptyState, StatCard } from '../components/UI.jsx';
import api from '../utils/api.js';
import { generatePayslipPDF, generateSalaryReceiptPDF, generateVirementPDF, MONTHS_FR } from '../utils/pdf.js';
import { exportPayrollExcel, exportVirementExcel } from '../utils/excel.js';
import clsx from 'clsx';

const MONTHS = MONTHS_FR;
const STATUS_COLORS = { brouillon:'default', validé:'success', payé:'info' };

function PayrollForm({ employees, onSave, onClose, payroll }) {
  const [f, setF] = useState({
    employeeId:'', mois: new Date().getMonth()+1, annee: new Date().getFullYear(),
    salaire_base:'', primes:0, heures_sup:0, allocations:0, deductions:0, avances:0,
    observations:'', statut:'brouillon',
    ...(payroll||{})
  });
  const s = k => v => setF(x => ({...x,[k]:v}));
  const net = Math.max(0, Number(f.salaire_base||0) + Number(f.primes||0) + Number(f.heures_sup||0) + Number(f.allocations||0) - Number(f.deductions||0) - Number(f.avances||0));

  const selEmp = employees.find(e => e.id === Number(f.employeeId) || e.id === f.employeeId);

  useEffect(() => {
    if (selEmp && !payroll) setF(x => ({...x, salaire_base: selEmp.salaire||''}));
  }, [selEmp]);

  return (
    <Modal open title={payroll ? 'Modifier la fiche de paie' : 'Nouvelle fiche de paie'} onClose={onClose} size="lg"
      footer={<>
        <button onClick={onClose} className="btn-secondary">Annuler</button>
        <button onClick={() => onSave({...f, net_a_payer: net})} className="btn-primary">💾 Enregistrer</button>
      </>}>
      <div className="grid grid-cols-2 gap-4">
        <Select label="Employé" value={f.employeeId} onChange={s('employeeId')} required
          options={employees.map(e => ({value:e.id, label:e.nom}))} placeholder="— Choisir —" className="col-span-2" />
        <Select label="Mois" value={f.mois} onChange={v=>setF(x=>({...x,mois:Number(v)}))}
          options={MONTHS.map((m,i)=>({value:i+1,label:m}))} />
        <Input label="Année" type="number" value={f.annee} onChange={v=>setF(x=>({...x,annee:Number(v)}))} />
        <Input label="Salaire de base (DH)" type="number" value={f.salaire_base} onChange={s('salaire_base')} required />
        <Input label="Primes & Avantages (DH)" type="number" value={f.primes} onChange={s('primes')} />
        <Input label="Heures supplémentaires (DH)" type="number" value={f.heures_sup} onChange={s('heures_sup')} />
        <Input label="Allocations familiales (DH)" type="number" value={f.allocations} onChange={s('allocations')} />
        <Input label="Retenues / Absences (DH)" type="number" value={f.deductions} onChange={s('deductions')} />
        <Input label="Avances sur salaire (DH)" type="number" value={f.avances} onChange={s('avances')} />
        <Select label="Statut" value={f.statut} onChange={s('statut')} options={['brouillon','validé','payé']} />
        <Textarea label="Observations" value={f.observations} onChange={s('observations')} className="col-span-2" />
      </div>

      {/* Net summary */}
      <div className="mt-5 bg-gradient-to-r from-primary-600 to-primary-700 rounded-xl p-4 text-white flex items-center justify-between">
        <span className="font-semibold text-primary-100">NET À PAYER</span>
        <span className="text-2xl font-bold">{net.toLocaleString('fr-MA')} DH</span>
      </div>
    </Modal>
  );
}

export default function Payroll() {
  const [payrolls, setPayrolls]   = useState([]);
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading]     = useState(true);
  const [modal, setModal]         = useState(null);
  const [search, setSearch]       = useState('');
  const [moisFilter, setMoisFilter] = useState('');
  const [anneeFilter, setAnneeFilter] = useState(new Date().getFullYear());
  const [company, setCompany]     = useState({});

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const q = new URLSearchParams();
      if (moisFilter) q.set('mois', moisFilter);
      if (anneeFilter) q.set('annee', anneeFilter);
      const [pay, emps, settings] = await Promise.all([
        api.payroll.list(q.toString()).catch(()=>[]),
        api.employees.list().catch(()=>[]),
        api.settings.get().catch(()=>{}),
      ]);
      setPayrolls(Array.isArray(pay) ? pay : []);
      setEmployees(Array.isArray(emps) ? emps : []);
      setCompany(settings||{});
    } finally { setLoading(false); }
  }, [moisFilter, anneeFilter]);

  useEffect(() => { load(); }, [load]);

  const savePayroll = async (form) => {
    try {
      if (form.id) await api.payroll.update(form.id, form);
      else await api.payroll.create(form);
      setModal(null); load();
    } catch (err) { console.error(err); }
  };

  const deletePayroll = async (id) => {
    await api.payroll.delete(id).catch(()=>{});
    load();
  };

  const filtered = payrolls.filter(p => {
    const q = search.toLowerCase();
    return !q || (p.nom||p.employee_nom||'').toLowerCase().includes(q);
  });

  const totalNet = filtered.reduce((s,p) => s + Number(p.net_a_payer||0), 0);
  const totalBase = filtered.reduce((s,p) => s + Number(p.salaire_base||0), 0);

  // Virement data
  const virementRows = filtered.filter(p => p.statut !== 'brouillon').map(p => {
    const emp = employees.find(e => e.id === p.employeeId || e.id === p.employee_id);
    return { nom: p.nom||emp?.nom||'—', nomBanque: emp?.nomBanque||'—', rib: emp?.rib||'—', montant: p.net_a_payer };
  });

  const cols = [
    { label:'Employé', render: p => {
      const emp = employees.find(e=>e.id===p.employeeId||e.id===p.employee_id);
      return <div className="flex items-center gap-2"><Avatar nom={p.nom||emp?.nom} size={8}/><div><p className="font-semibold text-sm">{p.nom||emp?.nom||'—'}</p><p className="text-xs text-gray-500 font-mono">{emp?.matricule}</p></div></div>;
    }},
    { label:'Période', render: p => <span className="text-sm">{MONTHS[(p.mois||1)-1]} {p.annee}</span> },
    { label:'Base', render: p => <span className="font-mono text-sm">{Number(p.salaire_base||0).toLocaleString('fr-MA')} DH</span> },
    { label:'Primes', render: p => <span className="text-sm text-emerald-600">+{Number(p.primes||0).toLocaleString('fr-MA')}</span> },
    { label:'Retenues', render: p => <span className="text-sm text-red-500">-{Number(p.deductions||0).toLocaleString('fr-MA')}</span> },
    { label:'Net à payer', render: p => <span className="font-bold text-primary-600">{Number(p.net_a_payer||0).toLocaleString('fr-MA')} DH</span> },
    { label:'Statut', render: p => <Badge text={p.statut||'brouillon'} variant={STATUS_COLORS[p.statut]||'default'} /> },
    { label:'Actions', align:'right', render: p => (
      <div className="flex justify-end gap-1">
        <button onClick={e=>{e.stopPropagation();const emp=employees.find(x=>x.id===p.employeeId||x.id===p.employee_id);generatePayslipPDF(emp||{nom:p.nom},p,company);}} className="p-1.5 rounded hover:bg-gray-100 dark:hover:bg-gray-800 text-gray-500 hover:text-primary-600" title="PDF"><Printer size={14}/></button>
        <button onClick={e=>{e.stopPropagation();setModal({type:'form',payroll:p});}} className="p-1.5 rounded hover:bg-gray-100 dark:hover:bg-gray-800 text-gray-500 hover:text-amber-600" title="Modifier">✏️</button>
        <button onClick={e=>{e.stopPropagation();deletePayroll(p.id);}} className="p-1.5 rounded hover:bg-red-50 dark:hover:bg-red-950 text-gray-500 hover:text-red-600" title="Supprimer">🗑️</button>
      </div>
    )},
  ];

  return (
    <div className="space-y-5">
      <PageHeader title="Gestion de la Paie" subtitle="Fiches de paie & virements" icon="💰"
        actions={<>
          <button onClick={() => exportPayrollExcel(filtered)} className="btn-secondary"><Download size={16}/> Excel</button>
          <button onClick={() => generateVirementPDF(virementRows, company, Number(moisFilter)||new Date().getMonth()+1, anneeFilter)} className="btn-secondary">🏦 PDF Virement</button>
          <button onClick={() => setModal({type:'form',payroll:null})} className="btn-primary"><Plus size={16}/> Nouvelle fiche</button>
        </>}
      />

      {/* KPIs */}
      <div className="grid grid-cols-3 gap-4">
        <StatCard icon="💰" label="Total net à payer" value={totalNet.toLocaleString('fr-MA') + ' DH'} color="blue" />
        <StatCard icon="📋" label="Nb de fiches" value={filtered.length} color="green" />
        <StatCard icon="📊" label="Total brut" value={totalBase.toLocaleString('fr-MA') + ' DH'} color="purple" />
      </div>

      {/* Filters */}
      <div className="card p-4 flex flex-wrap gap-3">
        <SearchBar value={search} onChange={setSearch} placeholder="Nom employé…" />
        <select value={moisFilter} onChange={e=>setMoisFilter(e.target.value)} className="input w-36">
          <option value="">Tous les mois</option>
          {MONTHS.map((m,i)=><option key={i} value={i+1}>{m}</option>)}
        </select>
        <input type="number" value={anneeFilter} onChange={e=>setAnneeFilter(Number(e.target.value))} className="input w-24" placeholder="Année" />
      </div>

      {/* Salary Receipt Sheet */}
      <div className="card p-4 bg-gradient-to-r from-blue-50 to-indigo-50 dark:from-blue-950/30 dark:to-indigo-950/30 border-blue-200 dark:border-blue-900 flex items-center justify-between">
        <div>
          <p className="font-semibold text-blue-800 dark:text-blue-300">📋 Feuille de Réception des Salaires</p>
          <p className="text-xs text-blue-600 dark:text-blue-400">Générez la feuille annuelle avec signatures pour chaque employé</p>
        </div>
        <div className="flex gap-2">
          {employees.slice(0,1).map(emp => (
            <button key={emp.id} onClick={() => generateSalaryReceiptPDF(emp, filtered.filter(p=>p.employeeId===emp.id||p.employee_id===emp.id), company)}
              className="btn-secondary text-xs">📄 Exemple</button>
          ))}
        </div>
      </div>

      <Table cols={cols} rows={filtered} loading={loading} empty="Aucune fiche de paie" />

      {/* Form */}
      {modal?.type === 'form' && (
        <PayrollForm employees={employees} payroll={modal.payroll} onSave={savePayroll} onClose={() => setModal(null)} />
      )}
    </div>
  );
}

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Plus, Search, Filter, Download, Upload, Eye, Edit, Archive, Trash2, X, Camera, FileText } from 'lucide-react';
import { Modal, ConfirmDialog, Input, Select, Textarea, Field, Badge, Avatar, Table, PageHeader, SearchBar, Tabs, EmptyState, Spinner } from '../components/UI.jsx';
import { useAuth } from '../hooks/useAuth.jsx';
import api from '../utils/api.js';
import { exportEmployeesExcel } from '../utils/excel.js';
import { generateAttestationPDF } from '../utils/pdf.js';
import clsx from 'clsx';

const MONTHS = ['Janvier','Février','Mars','Avril','Mai','Juin','Juillet','Août','Septembre','Octobre','Novembre','Décembre'];

const DEPTS = ['Direction','Administration','Cuisine','Atelier Gâteaux','Vente','Stock','Sécurité','Autre'];
const CONTRATS = ['CDI','CDD','Intérim','Stage','Bénévole'];
const BANQUES = ['Attijariwafa Bank','CIH Bank','Banque Populaire','BMCE Bank','BMCI','Société Générale','Crédit du Maroc','CFG Bank','Al Barid Bank','Autre'];
const PRIME_TYPES = ['Prime de rendement','Prime d\'ancienneté','Prime de transport','Prime de panier','Prime exceptionnelle','Autre'];
const DOC_TYPES = ['Contrat de travail','Copie CIN','Attestation CNSS','Certificat médical','Diplôme','Autre'];

function generateMatricule(n) { return 'EMP-' + String(n).padStart(4,'0'); }

// ── Employee Form ─────────────────────────────────────────────────────────────
function EmpForm({ emp, onSave, onClose, lists, company }) {
  const [tab, setTab]     = useState('perso');
  const [f, setF]         = useState({ ...EMPTY_EMP, ...(emp || {}) });
  const [saving, setSaving] = useState(false);
  const [salRaise, setSalRaise] = useState({ newSal:'', motif:'' });
  const [primeForm, setPrimeForm] = useState({ type: PRIME_TYPES[0], montant:'', date:'', note:'' });
  const photoRef = useRef();

  const s = k => v => setF(x => ({...x, [k]: v}));

  const handlePhoto = e => {
    const file = e.target.files[0]; if (!file) return;
    const r = new FileReader();
    r.onload = ev => setF(x => ({...x, photo: ev.target.result}));
    r.readAsDataURL(file);
  };

  const addSalRaise = () => {
    if (!salRaise.newSal) return;
    const entry = { id: Date.now(), date: new Date().toISOString().slice(0,10), ancienSalaire: f.salaire, nouveauSalaire: salRaise.newSal, motif: salRaise.motif };
    setF(x => ({...x, salaire: salRaise.newSal, salaryHistory: [...(x.salaryHistory||[]), entry]}));
    setSalRaise({ newSal:'', motif:'' });
  };

  const addPrime = () => {
    if (!primeForm.montant || !primeForm.date) return;
    setF(x => ({...x, primes: [...(x.primes||[]), {id:Date.now(),...primeForm}]}));
    setPrimeForm({ type:PRIME_TYPES[0], montant:'', date:'', note:'' });
  };

  const handleSave = async () => {
    if (!f.nom) return;
    setSaving(true);
    try { await onSave(f); }
    finally { setSaving(false); }
  };

  const TABS = [
    { key:'perso', label:'Infos personnelles', icon:'👤' },
    { key:'pro',   label:'Infos professionnelles', icon:'💼' },
    { key:'sal',   label:'Salaire & Primes', icon:'💰' },
    { key:'hist',  label:'Historique', icon:'📋' },
  ];

  return (
    <Modal open title={f.id ? 'Modifier l\'employé' : 'Nouvel employé'} onClose={onClose} size="xl"
      footer={<>
        <button onClick={onClose} className="btn-secondary">Annuler</button>
        <button onClick={handleSave} disabled={saving} className="btn-primary">{saving ? '⏳ Enregistrement…' : '💾 Enregistrer'}</button>
      </>}>

      {/* Photo + Name Header */}
      <div className="flex items-center gap-4 mb-6 p-4 bg-gray-50 dark:bg-gray-800/50 rounded-xl">
        <div className="relative">
          <Avatar nom={f.nom} photo={f.photo} size={16} />
          <button onClick={() => photoRef.current.click()} className="absolute -bottom-1 -right-1 w-6 h-6 rounded-full bg-primary-600 flex items-center justify-center text-white hover:bg-primary-700 shadow-sm">
            <Camera size={12} />
          </button>
          <input type="file" accept="image/*" ref={photoRef} onChange={handlePhoto} className="hidden" />
        </div>
        <div>
          <p className="font-bold text-lg text-gray-900 dark:text-white">{f.nom || 'Nouveau employé'}</p>
          {f.matricule && <p className="text-xs text-primary-600 font-mono">{f.matricule}</p>}
          <p className="text-sm text-gray-500">{f.poste}{f.departement ? ` · ${f.departement}` : ''}</p>
        </div>
      </div>

      <Tabs tabs={TABS} active={tab} onChange={setTab} />

      {/* Perso */}
      {tab === 'perso' && (
        <div className="grid grid-cols-2 gap-4">
          <Input label="Nom complet" value={f.nom} onChange={s('nom')} required className="col-span-2" />
          <Input label="CIN" value={f.cin} onChange={s('cin')} />
          <Select label="Sexe" value={f.sexe} onChange={s('sexe')} options={[{value:'M',label:'Masculin'},{value:'F',label:'Féminin'}]} />
          <Input label="Date de naissance" type="date" value={f.dateNaissance} onChange={s('dateNaissance')} />
          <Input label="Téléphone" type="tel" value={f.telephone} onChange={s('telephone')} />
          <Input label="Email" type="email" value={f.email} onChange={s('email')} />
          <Textarea label="Adresse" value={f.adresse} onChange={s('adresse')} rows={2} className="col-span-2" />
          <Input label="Contact d'urgence (Nom)" value={f.urgenceNom} onChange={s('urgenceNom')} />
          <Input label="Contact d'urgence (Tél)" value={f.urgenceTel} onChange={s('urgenceTel')} />
        </div>
      )}

      {/* Pro */}
      {tab === 'pro' && (
        <div className="grid grid-cols-2 gap-4">
          <Input label="Date d'embauche" type="date" value={f.dateEmbauche} onChange={s('dateEmbauche')} required />
          <Select label="Département" value={f.departement} onChange={s('departement')} options={DEPTS} placeholder="— Département —" />
          <Input label="Poste" value={f.poste} onChange={s('poste')} />
          <Select label="Type de contrat" value={f.typeContrat} onChange={s('typeContrat')} options={CONTRATS} placeholder="— Contrat —" />
          <Input label="Date fin contrat" type="date" value={f.dateFinContrat} onChange={s('dateFinContrat')} />
          <Input label="Site d'affectation" value={f.site} onChange={s('site')} />
          <Input label="N° CNSS" value={f.numeroCNSS} onChange={s('numeroCNSS')} />
          <Input label="Date déclaration CNSS" type="date" value={f.dateDeclarationCNSS} onChange={s('dateDeclarationCNSS')} />
          <Select label="Banque" value={f.nomBanque} onChange={s('nomBanque')} options={BANQUES} placeholder="— Banque —" />
          <Input label="RIB" value={f.rib} onChange={s('rib')} />
          <Select label="Mode de paiement" value={f.modePaiement} onChange={s('modePaiement')} options={['Virement bancaire','Espèces','Chèque']} />
          <Textarea label="Notes" value={f.notes} onChange={s('notes')} rows={2} className="col-span-2" />
          {/* Archive */}
          {f.id && (
            <div className="col-span-2 border border-red-200 dark:border-red-900 rounded-xl p-4 bg-red-50 dark:bg-red-950/30 space-y-3">
              <p className="text-sm font-semibold text-red-700 dark:text-red-400 flex items-center gap-2"><Archive size={16}/> Archivage</p>
              <div className="grid grid-cols-2 gap-3">
                <Input label="Date de sortie" type="date" value={f.dateSortie} onChange={s('dateSortie')} />
                <Input label="Motif" value={f.motifSortie} onChange={s('motifSortie')} />
              </div>
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={!!f.archived} onChange={e => setF(x=>({...x,archived:e.target.checked}))} className="accent-red-500 w-4 h-4" />
                <span className="text-sm text-red-700 dark:text-red-400 font-medium">Archiver cet employé</span>
              </label>
            </div>
          )}
        </div>
      )}

      {/* Salary & Primes */}
      {tab === 'sal' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 gap-4">
            <Input label="Salaire de base (DH)" type="number" value={f.salaire} onChange={s('salaire')} />
            <Select label="Mode de paiement" value={f.modePaiement} onChange={s('modePaiement')} options={['Virement bancaire','Espèces','Chèque']} />
          </div>
          {/* Salary raise */}
          <div className="bg-blue-50 dark:bg-blue-950/30 rounded-xl p-4 border border-blue-200 dark:border-blue-900">
            <p className="text-sm font-semibold text-blue-700 dark:text-blue-400 mb-3">📈 Enregistrer une augmentation</p>
            <div className="grid grid-cols-3 gap-3 items-end">
              <Input label="Nouveau salaire (DH)" type="number" value={salRaise.newSal} onChange={v=>setSalRaise(r=>({...r,newSal:v}))} />
              <Input label="Motif" value={salRaise.motif} onChange={v=>setSalRaise(r=>({...r,motif:v}))} />
              <button onClick={addSalRaise} className="btn-primary">✅ Enregistrer</button>
            </div>
          </div>
          {/* Salary history */}
          {(f.salaryHistory||[]).length > 0 && (
            <div>
              <p className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-2">Historique des salaires</p>
              <div className="space-y-1">
                {(f.salaryHistory||[]).map(h => (
                  <div key={h.id} className="flex items-center gap-3 text-sm py-2 border-b border-gray-100 dark:border-gray-800">
                    <span className="text-gray-500 w-24 flex-shrink-0">{h.date}</span>
                    <span className="text-gray-500">{Number(h.ancienSalaire).toLocaleString('fr-MA')} →</span>
                    <span className="font-bold text-emerald-600">{Number(h.nouveauSalaire).toLocaleString('fr-MA')} DH</span>
                    <span className="text-gray-500">{h.motif}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
          {/* Prime */}
          <div className="bg-purple-50 dark:bg-purple-950/30 rounded-xl p-4 border border-purple-200 dark:border-purple-900">
            <p className="text-sm font-semibold text-purple-700 dark:text-purple-400 mb-3">🎁 Ajouter une prime</p>
            <div className="grid grid-cols-4 gap-3 items-end">
              <Select label="Type" value={primeForm.type} onChange={v=>setPrimeForm(p=>({...p,type:v}))} options={PRIME_TYPES} />
              <Input label="Montant (DH)" type="number" value={primeForm.montant} onChange={v=>setPrimeForm(p=>({...p,montant:v}))} />
              <Input label="Date" type="date" value={primeForm.date} onChange={v=>setPrimeForm(p=>({...p,date:v}))} />
              <button onClick={addPrime} className="btn-primary">+ Ajouter</button>
            </div>
            {(f.primes||[]).length > 0 && (
              <div className="mt-3 space-y-1">
                {(f.primes||[]).map(p => (
                  <div key={p.id} className="flex items-center gap-3 text-xs">
                    <span className="bg-purple-100 dark:bg-purple-900 text-purple-700 dark:text-purple-300 px-2 py-0.5 rounded font-medium">{p.type}</span>
                    <span className="font-bold text-purple-700">{Number(p.montant).toLocaleString('fr-MA')} DH</span>
                    <span className="text-gray-500">{p.date}</span>
                    <button onClick={() => setF(x=>({...x,primes:(x.primes||[]).filter(pr=>pr.id!==p.id)}))} className="text-red-400 hover:text-red-600 ml-auto"><X size={12}/></button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* History */}
      {tab === 'hist' && (
        <div className="space-y-4">
          {[
            { title:'⚠️ Avertissements (إنذارات)', list: f.warnings||[], color:'red' },
            { title:'🪪 Autorisations (تراخيص)', list: f.permits||[], color:'amber' },
            { title:'📜 Attestations délivrées', list: f.workCertificates||[], color:'blue' },
          ].map(s => (
            <div key={s.title}>
              <p className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-2">{s.title} ({s.list.length})</p>
              {s.list.length === 0 ? <p className="text-xs text-gray-400">Aucun enregistrement</p> : (
                <div className="space-y-1">
                  {s.list.map((item,i) => (
                    <div key={item.id||i} className="text-xs flex gap-3 py-1.5 border-b border-gray-100 dark:border-gray-800">
                      <span className="text-gray-400 w-20">{item.date}</span>
                      <span className="flex-1">{item.type||item.objet||'—'}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </Modal>
  );
}

const EMPTY_EMP = {
  id:null, matricule:'', nom:'', cin:'', sexe:'M', dateNaissance:'', telephone:'', email:'',
  adresse:'', urgenceNom:'', urgenceTel:'',
  departement:'', poste:'', typeContrat:'', dateEmbauche:'', dateFinContrat:'', site:'',
  numeroCNSS:'', dateDeclarationCNSS:'', nomBanque:'', rib:'', salaire:'', modePaiement:'Virement bancaire',
  notes:'', photo:null, archived:false, dateSortie:'', motifSortie:'',
  salaryHistory:[], primes:[], warnings:[], permits:[], workCertificates:[],
};

// ── Main Page ─────────────────────────────────────────────────────────────────
export default function Employees() {
  const { can }           = useAuth();
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading]     = useState(true);
  const [search, setSearch]       = useState('');
  const [deptFilter, setDeptFilter] = useState('');
  const [showArchived, setShowArchived] = useState(false);
  const [view, setView]           = useState('cards'); // cards | list
  const [modal, setModal]         = useState(null);  // null | {type, emp}
  const [confirm, setConfirm]     = useState(null);
  const [nextId, setNextId]       = useState(1);
  const [company, setCompany]     = useState({});

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [emps, settings, stored] = await Promise.all([
        api.employees.list(),
        api.settings.get().catch(() => ({})),
        api.get('/storage/hr_v2_employees').catch(() => null),
      ]);
      // Merge API + local storage employees
      let list = Array.isArray(emps) ? emps : [];
      if (stored?.value) {
        const parsed = JSON.parse(stored.value);
        const local = (parsed.list || []).filter(le => !list.find(ae => ae.matricule === le.matricule));
        list = [...list, ...local];
        setNextId(parsed.nextId || list.length + 1);
      }
      setEmployees(list);
      setCompany(settings || {});
    } catch {
      setEmployees([]);
    } finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  const saveEmployee = async (form) => {
    try {
      let saved;
      if (form.id) {
        saved = await api.employees.update(form.id, form);
      } else {
        const nid = nextId;
        form.matricule = generateMatricule(nid);
        saved = await api.employees.create(form).catch(async () => {
          // fallback to localStorage
          const stored = await api.get('/storage/hr_v2_employees').catch(()=>null);
          const parsed = stored?.value ? JSON.parse(stored.value) : {list:[], nextId:1};
          const newEmp = {...form, id: Date.now()};
          parsed.list = [...(parsed.list||[]), newEmp];
          parsed.nextId = nid + 1;
          await api.post('/storage/hr_v2_employees', { value: JSON.stringify(parsed) });
          return newEmp;
        });
        setNextId(nid + 1);
      }
      setModal(null);
      load();
    } catch (err) { console.error(err); }
  };

  const handleDelete = async (id) => {
    await api.employees.delete(id).catch(async () => {
      const stored = await api.get('/storage/hr_v2_employees').catch(()=>null);
      if (stored?.value) {
        const parsed = JSON.parse(stored.value);
        parsed.list = (parsed.list||[]).filter(e => e.id !== id);
        await api.post('/storage/hr_v2_employees', { value: JSON.stringify(parsed) });
      }
    });
    load();
  };

  const filtered = employees.filter(e => {
    if (showArchived ? !e.archived : e.archived) return false;
    const q = search.toLowerCase();
    return (!q || e.nom?.toLowerCase().includes(q) || e.cin?.toLowerCase().includes(q) || e.matricule?.toLowerCase().includes(q) || e.poste?.toLowerCase().includes(q))
      && (!deptFilter || e.departement === deptFilter);
  });

  const statusBadge = (e) => e.archived
    ? <Badge text="Archivé" variant="warning" />
    : <Badge text="Actif" variant="success" />;

  const cols = [
    { label: 'Employé', render: e => (
      <div className="flex items-center gap-3">
        <Avatar nom={e.nom} photo={e.photo} size={9} />
        <div>
          <p className="font-semibold text-gray-900 dark:text-white text-sm">{e.nom}</p>
          <p className="text-xs text-gray-500 font-mono">{e.matricule}</p>
        </div>
      </div>
    )},
    { label: 'Poste / Département', render: e => (
      <div><p className="text-sm font-medium">{e.poste||'—'}</p><p className="text-xs text-gray-500">{e.departement||'—'}</p></div>
    )},
    { label: 'CNSS', key: 'numeroCNSS', render: e => <span className="text-xs font-mono">{e.numeroCNSS||'—'}</span> },
    { label: 'Embauche', render: e => <span className="text-xs">{e.dateEmbauche||'—'}</span> },
    { label: 'Statut', render: e => statusBadge(e) },
    { label: 'Actions', align: 'right', render: e => (
      <div className="flex items-center justify-end gap-1">
        <button onClick={(ev)=>{ev.stopPropagation();setModal({type:'view',emp:e})}} className="p-1.5 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 text-gray-500 hover:text-primary-600 transition-colors" title="Voir"><Eye size={15}/></button>
        {can('edit') && <button onClick={(ev)=>{ev.stopPropagation();setModal({type:'form',emp:e})}} className="p-1.5 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 text-gray-500 hover:text-amber-600 transition-colors" title="Modifier"><Edit size={15}/></button>}
        {can('edit') && <button onClick={(ev)=>{ev.stopPropagation();setConfirm({id:e.id,nom:e.nom})}} className="p-1.5 rounded-lg hover:bg-red-50 dark:hover:bg-red-950 text-gray-500 hover:text-red-600 transition-colors" title="Supprimer"><Trash2 size={15}/></button>}
      </div>
    )},
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Gestion des Employés"
        subtitle={`${filtered.length} employé(s) ${showArchived ? 'archivé(s)' : 'actif(s)'}`}
        icon="👥"
        actions={<>
          <button onClick={() => exportEmployeesExcel(filtered)} className="btn-secondary"><Download size={16}/> Excel</button>
          {can('add') && <button onClick={() => setModal({type:'form',emp:null})} className="btn-primary"><Plus size={16}/> Nouvel employé</button>}
        </>}
      />

      {/* Filters */}
      <div className="card p-4 flex flex-wrap gap-3 items-center">
        <SearchBar value={search} onChange={setSearch} placeholder="Nom, CIN, matricule…" />
        <select value={deptFilter} onChange={e=>setDeptFilter(e.target.value)} className="input w-44">
          <option value="">Tous les depts</option>
          {DEPTS.map(d => <option key={d}>{d}</option>)}
        </select>
        <label className="flex items-center gap-2 text-sm cursor-pointer select-none">
          <input type="checkbox" checked={showArchived} onChange={e=>setShowArchived(e.target.checked)} className="accent-primary-600" />
          <span className="text-gray-600 dark:text-gray-400">Archivés</span>
        </label>
        <div className="ml-auto flex border border-gray-200 dark:border-gray-700 rounded-lg overflow-hidden">
          {[{k:'cards',l:'⊞'},{k:'list',l:'☰'}].map(v => (
            <button key={v.k} onClick={() => setView(v.k)} className={clsx('px-3 py-1.5 text-sm transition-colors', view===v.k ? 'bg-primary-600 text-white' : 'text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-800')}>{v.l}</button>
          ))}
        </div>
      </div>

      {/* Cards View */}
      {view === 'cards' && !loading && (
        filtered.length === 0
          ? <EmptyState icon="👥" title="Aucun employé trouvé" subtitle="Ajoutez un premier employé ou modifiez les filtres." action={can('add') && <button onClick={() => setModal({type:'form',emp:null})} className="btn-primary"><Plus size={16}/> Ajouter</button>} />
          : <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
              {filtered.map(emp => (
                <div key={emp.id} className="card overflow-hidden hover:shadow-md transition-all group cursor-pointer" onClick={() => setModal({type:'view',emp})}>
                  <div className={clsx('h-1.5', emp.archived ? 'bg-amber-400' : 'bg-gradient-to-r from-primary-500 to-primary-400')} />
                  <div className="p-4">
                    <div className="flex items-start justify-between mb-3">
                      <Avatar nom={emp.nom} photo={emp.photo} size={12} />
                      {statusBadge(emp)}
                    </div>
                    <p className="font-bold text-gray-900 dark:text-white text-sm truncate">{emp.nom}</p>
                    {emp.matricule && <p className="text-xs text-primary-600 font-mono mb-1">{emp.matricule}</p>}
                    <p className="text-xs text-gray-500 truncate">{emp.poste||'—'}</p>
                    <p className="text-xs text-gray-400">{emp.departement||'—'}</p>
                    <div className="mt-3 pt-3 border-t border-gray-100 dark:border-gray-800 flex items-center justify-between">
                      <span className="text-xs text-gray-400">📅 {emp.dateEmbauche||'—'}</span>
                      <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                        {can('edit') && <button onClick={e=>{e.stopPropagation();setModal({type:'form',emp})}} className="p-1 rounded hover:bg-gray-100 dark:hover:bg-gray-800 text-gray-400 hover:text-amber-600"><Edit size={13}/></button>}
                        {can('edit') && <button onClick={e=>{e.stopPropagation();setConfirm({id:emp.id,nom:emp.nom})}} className="p-1 rounded hover:bg-red-50 text-gray-400 hover:text-red-500"><Trash2 size={13}/></button>}
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
      )}

      {/* List View */}
      {view === 'list' && (
        <Table cols={cols} rows={filtered} loading={loading} empty="Aucun employé" onRowClick={e => setModal({type:'view',emp:e})} />
      )}

      {/* Form Modal */}
      {modal?.type === 'form' && (
        <EmpForm emp={modal.emp} onSave={saveEmployee} onClose={() => setModal(null)} company={company} />
      )}

      {/* View Modal */}
      {modal?.type === 'view' && modal.emp && (
        <Modal open title={modal.emp.nom} onClose={() => setModal(null)} size="lg"
          footer={<>
            {can('edit') && <button onClick={()=>setModal({type:'form',emp:modal.emp})} className="btn-secondary"><Edit size={15}/>Modifier</button>}
            <button onClick={()=>{generateAttestationPDF(modal.emp,company,'');}} className="btn-secondary"><FileText size={15}/>Attestation</button>
            <button onClick={()=>setModal(null)} className="btn-primary">Fermer</button>
          </>}>
          <div className="grid grid-cols-2 gap-x-8 gap-y-3 text-sm">
            {[
              ['Matricule', modal.emp.matricule], ['CIN', modal.emp.cin],
              ['Téléphone', modal.emp.telephone], ['Email', modal.emp.email],
              ['Département', modal.emp.departement], ['Poste', modal.emp.poste],
              ['Date d\'embauche', modal.emp.dateEmbauche], ['Type contrat', modal.emp.typeContrat],
              ['CNSS', modal.emp.numeroCNSS], ['Décl. CNSS', modal.emp.dateDeclarationCNSS],
              ['Banque', modal.emp.nomBanque], ['RIB', modal.emp.rib],
              ['Salaire', modal.emp.salaire ? Number(modal.emp.salaire).toLocaleString('fr-MA') + ' DH' : '—'],
              ['Mode paiement', modal.emp.modePaiement],
              ['Adresse', modal.emp.adresse],
              ['Statut', modal.emp.archived ? 'Archivé' : 'Actif'],
            ].map(([k,v]) => v ? (
              <div key={k} className="border-b border-gray-100 dark:border-gray-800 py-2">
                <span className="text-gray-500 text-xs font-semibold uppercase tracking-wide">{k}</span>
                <p className="font-medium text-gray-900 dark:text-white mt-0.5">{v}</p>
              </div>
            ) : null)}
          </div>
          {modal.emp.notes && <div className="mt-4 p-3 bg-amber-50 dark:bg-amber-950/30 rounded-lg text-sm text-amber-800 dark:text-amber-300">📝 {modal.emp.notes}</div>}
        </Modal>
      )}

      {/* Confirm Delete */}
      <ConfirmDialog
        open={!!confirm}
        onClose={() => setConfirm(null)}
        onConfirm={() => handleDelete(confirm.id)}
        title="Supprimer l'employé"
        message={`Êtes-vous sûr de vouloir supprimer ${confirm?.nom} ? Cette action est irréversible.`}
        danger
      />
    </div>
  );
}

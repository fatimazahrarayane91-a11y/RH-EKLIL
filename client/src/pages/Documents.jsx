import React, { useState, useEffect, useCallback } from 'react';
import { Plus, Printer, Download, X } from 'lucide-react';
import { Modal, PageHeader, Select, Input, Textarea, Avatar, Table, Badge, EmptyState } from '../components/UI.jsx';
import api from '../utils/api.js';
import { generateWarningPDF } from '../utils/pdf.js';

// ═══ Indar (Warning) ═════════════════════════════════════════════════════════
export function WarningModal({ emp, company, onClose, onSave }) {
  const [type, setType]     = useState('غياب');
  const [date, setDate]     = useState(new Date().toISOString().slice(0,10));
  const [nbDays, setNbDays] = useState(1);
  const [content, setContent] = useState('');
  const warnNum = (emp.warnings||[]).length + 1;
  const todayAr = new Date().toLocaleDateString('ar-MA',{year:'numeric',month:'long',day:'numeric'});

  const defaultContent = type === 'غياب'
    ? `تبين للإدارة أنك تغيبت عن العمل لمدة (${nbDays}) يوم/أيام دون الحصول على إذن مسبق، وهو ما يشكل إخلالاً بالتزاماتك المهنية وخرقاً لنظام المؤسسة الداخلي.`
    : `تبين للإدارة أنك تأخرت عن الحضور إلى العمل في التاريخ المذكور أعلاه، وهو ما يشكل إخلالاً بالتزاماتك المهنية وخرقاً لنظام المؤسسة الداخلي.`;

  const handlePrint = () => {
    if (onSave) onSave({ id:Date.now(), num:warnNum, type, date, description:content||defaultContent });
    generateWarningPDF(emp, company, type, date, content||defaultContent);
  };

  const exportWord = () => {
    const logoHtml = company.logo ? `<img src="${company.logo}" style="height:55px;object-fit:contain;"/>` : '';
    const html = `<!DOCTYPE html><html lang="ar" dir="rtl"><head><meta charset="UTF-8">
    <style>body{font-family:Arial,sans-serif;font-size:13pt;color:#1A1A1A;margin:2cm;direction:rtl}
    .title{text-align:center;font-size:16pt;font-weight:bold;color:#8B1A1A;margin:10pt 0 18pt;text-decoration:underline}
    .field{margin-bottom:8pt;line-height:2}.content-box{border:1pt solid #8B1A1A;border-radius:4pt;padding:12pt;margin:14pt 0;line-height:1.9;background:#FFF5F5}
    .sig{display:flex;justify-content:space-between;margin-top:40pt}
    .sig div{text-align:center;min-width:130pt}.sig .line{border-top:1pt solid #888;margin-top:40pt;padding-top:5pt;font-size:10pt;color:#555}
    </style></head><body>
    ${logoHtml ? `<div style="text-align:center;margin-bottom:8pt">${logoHtml}</div>` : ''}
    <div style="text-align:center;font-size:14pt;font-weight:bold;margin-bottom:2pt">${company.nom||''}</div>
    <div style="text-align:center;font-size:10pt;color:#555;margin-bottom:12pt">${company.adresse||''}</div>
    <hr style="border:none;border-top:2pt solid #8B1A1A;margin-bottom:14pt"/>
    <div class="title">إنذار بسبب ${type}</div>
    <div class="field">السيد/السيدة: <strong>${emp.nom}</strong></div>
    <div class="field">المنصب: <strong>${emp.poste||'—'}</strong></div>
    <div class="field">رقم الإنذار: <strong>${warnNum}</strong></div>
    <div class="field">التاريخ: <strong>${date}</strong></div>
    ${type==='غياب'?`<div class="field">عدد أيام الغياب: <strong>${nbDays} يوم</strong></div>`:''}
    <div class="content-box">${content||defaultContent}</div>
    <p>نأمل منك الالتزام بنظام المؤسسة الداخلي.</p>
    <p>حرر في: ${todayAr}</p>
    <div class="sig">
      <div><div class="line">توقيع الموظف (استلام)</div></div>
      <div><div class="line">ختم وتوقيع الإدارة</div></div>
    </div></body></html>`;
    const blob = new Blob(['\ufeff' + html], { type: 'application/msword' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href=url; a.download=`indar_${emp.nom?.replace(/\s+/g,'_')}.doc`;
    document.body.appendChild(a); a.click(); document.body.removeChild(a); URL.revokeObjectURL(url);
  };

  return (
    <Modal open title="مطبوع الإنذار" onClose={onClose} size="md"
      footer={<>
        <button onClick={onClose} className="btn-secondary">إغلاق</button>
        <button onClick={exportWord} className="btn-secondary">📄 Word</button>
        <button onClick={handlePrint} className="btn-danger">🖨️ طباعة</button>
      </>}>
      <div className="space-y-4">
        <div className="bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900 rounded-lg p-3 text-sm text-red-700 dark:text-red-400 text-right">
          ⚠️ عدد الإنذارات السابقة: {(emp.warnings||[]).length} · إنذار رقم: {warnNum}
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label">نوع المخالفة</label>
            <select value={type} onChange={e=>setType(e.target.value)} className="input" dir="rtl">
              <option>غياب</option><option>تأخير</option>
            </select>
          </div>
          <Input label="تاريخ المخالفة" type="date" value={date} onChange={setDate} />
          {type==='غياب' && <Input label="عدد أيام الغياب" type="number" value={nbDays} onChange={v=>setNbDays(Number(v))} />}
        </div>
        <div>
          <label className="label">مضمون الإنذار</label>
          <textarea value={content||defaultContent} onChange={e=>setContent(e.target.value)} rows={5} className="input resize-none" dir="rtl" />
        </div>
      </div>
    </Modal>
  );
}

// ═══ Permit Request (Tarkhis) ════════════════════════════════════════════════
export function PermitModal({ emp, company, onClose, onSave }) {
  const [type, setType]           = useState('غياب');
  const [date, setDate]           = useState(new Date().toISOString().slice(0,10));
  const [heureDebut, setHeureDebut] = useState('');
  const [heureFin, setHeureFin]   = useState('');
  const [motif, setMotif]         = useState('');
  const permitNum = (emp.permits||[]).length + 1;
  const todayAr = new Date().toLocaleDateString('ar-MA',{year:'numeric',month:'long',day:'numeric'});

  const handlePrint = () => {
    if (onSave) onSave({ id:Date.now(), num:permitNum, type, date, motif });
    const logoHtml = company.logo ? `<img src="${company.logo}" style="height:55px;object-fit:contain;"/>` : '';
    const win = window.open('','_blank');
    win.document.write(`<!DOCTYPE html><html lang="ar" dir="rtl"><head><meta charset="UTF-8">
    <style>body{font-family:Arial;font-size:13px;color:#1A1A1A;margin:18mm;direction:rtl}
    h1{font-size:16px;font-weight:800;text-align:center;color:#1B4F8A;margin:0 0 18px}
    .num{background:#EBF2FB;color:#1B4F8A;padding:4px 14px;border-radius:20px;display:inline-block;margin:0 auto 14px;font-weight:700}
    table{width:100%;border-collapse:collapse;margin-bottom:14px}td{padding:7px 10px;border-bottom:1px solid #eee}
    .sig{display:flex;justify-content:space-between;margin-top:44px}
    .sig div{text-align:center;width:160px}.sig .line{border-top:1px solid #999;margin-top:40px;padding-top:5px;font-size:11px;color:#666}
    @media print{body{margin:10mm}}
    </style></head><body>
    ${logoHtml?`<div style="text-align:center;margin-bottom:8px">${logoHtml}</div>`:''}
    <div style="text-align:center;font-size:15px;font-weight:bold;margin-bottom:2px">${company.nom||''}</div>
    <hr style="border:none;border-top:2px solid #1B4F8A;margin:10px 0"/>
    <h1>مطبوع طلب ترخيص</h1>
    <div style="text-align:center"><span class="num">رقم: ${permitNum}</span></div>
    <table>
      <tr><td style="color:#888;width:35%">الاسم الكامل</td><td style="font-weight:700">${emp.nom}</td></tr>
      <tr><td style="color:#888">المهمة</td><td>${emp.poste||'—'}</td></tr>
      <tr><td style="color:#888">نوع الطلب</td><td style="font-weight:700;color:#1B4F8A">${type}</td></tr>
      <tr><td style="color:#888">التاريخ</td><td>${date}</td></tr>
      ${heureDebut?`<tr><td style="color:#888">من الساعة</td><td>${heureDebut}</td></tr>`:''}
      ${heureFin?`<tr><td style="color:#888">إلى الساعة</td><td>${heureFin}</td></tr>`:''}
      ${motif?`<tr><td style="color:#888">السبب</td><td>${motif}</td></tr>`:''}
    </table>
    <p>حرر في: ${todayAr}</p>
    <div class="sig">
      <div><div class="line">توقيع المستخدم</div></div>
      <div><div class="line">ختم وتوقيع المشغل</div></div>
    </div>
    </body></html>`);
    win.document.close(); setTimeout(()=>win.print(),300);
  };

  return (
    <Modal open title="مطبوع طلب ترخيص" onClose={onClose} size="md"
      footer={<>
        <button onClick={onClose} className="btn-secondary">إغلاق</button>
        <button onClick={handlePrint} className="btn-primary">🖨️ طباعة</button>
      </>}>
      <div className="space-y-4">
        <div className="bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900 rounded-lg p-3 text-sm text-amber-700 dark:text-amber-400 text-right">
          📌 عدد الطلبات السابقة: {(emp.permits||[]).length} · رقم الطلب: {permitNum}
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label">نوع الطلب</label>
            <select value={type} onChange={e=>setType(e.target.value)} className="input" dir="rtl">
              <option>غياب</option><option>خروج</option><option>تأخير</option>
            </select>
          </div>
          <Input label="التاريخ" type="date" value={date} onChange={setDate} />
          <Input label="من الساعة" type="time" value={heureDebut} onChange={setHeureDebut} />
          <Input label="إلى الساعة" type="time" value={heureFin} onChange={setHeureFin} />
        </div>
        <div>
          <label className="label">السبب / الدافع</label>
          <textarea value={motif} onChange={e=>setMotif(e.target.value)} rows={3} className="input resize-none" dir="rtl" />
        </div>
      </div>
    </Modal>
  );
}

// ═══ Documents Page ══════════════════════════════════════════════════════════
const DOC_TYPES = [
  {key:'cin',label:'Copie CIN',icon:'🪪'},
  {key:'contrat',label:'Contrat de travail',icon:'📄'},
  {key:'cnss',label:'Attestation CNSS',icon:'🏥'},
  {key:'medical',label:'Certificat médical',icon:'⚕️'},
  {key:'diplome',label:'Diplôme',icon:'🎓'},
  {key:'autre',label:'Autre document',icon:'📁'},
];

export function Documents() {
  const [employees, setEmployees] = useState([]);
  const [selEmp, setSelEmp]       = useState(null);
  const [docs, setDocs]           = useState([]);
  const [search, setSearch]       = useState('');
  const [docType, setDocType]     = useState('cin');
  const [loading, setLoading]     = useState(false);
  const fileRef = React.useRef();

  useEffect(()=>{
    api.employees.list().then(e=>setEmployees((Array.isArray(e)?e:[]).filter(x=>!x.archived))).catch(()=>{});
  },[]);

  const loadDocs = async (emp) => {
    setSelEmp(emp); setLoading(true);
    const d = await api.documents.list(emp.id).catch(()=>[]);
    setDocs(Array.isArray(d)?d:[]);
    setLoading(false);
  };

  const uploadDoc = async (e) => {
    if (!selEmp) return;
    const file = e.target.files[0]; if (!file) return;
    const r = new FileReader();
    r.onload = async ev => {
      const newDoc = { id:Date.now(), type:docType, name:file.name, data:ev.target.result, addedAt:new Date().toISOString().slice(0,10) };
      // Save in employee docs array
      const empDocs = [...docs, newDoc];
      setDocs(empDocs);
      // Persist
      const updEmp = {...selEmp, documents:[...(selEmp.documents||[]), newDoc]};
      await api.employees.update(selEmp.id, updEmp).catch(()=>{});
    };
    r.readAsDataURL(file);
    e.target.value='';
  };

  const deleteDoc = async (docId) => {
    const newDocs = docs.filter(d=>d.id!==docId);
    setDocs(newDocs);
    const updEmp = {...selEmp, documents: (selEmp.documents||[]).filter(d=>d.id!==docId)};
    await api.employees.update(selEmp.id, updEmp).catch(()=>{});
  };

  const filtered = employees.filter(e=>{
    const q=search.toLowerCase();
    return !q || e.nom?.toLowerCase().includes(q) || e.matricule?.toLowerCase().includes(q);
  });

  return (
    <div className="space-y-5">
      <PageHeader title="Gestion des Documents" icon="📁" subtitle="Documents par employé" />
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Employee list */}
        <div className="card p-4 space-y-3">
          <p className="font-bold text-sm text-gray-700 dark:text-gray-300">👥 Sélectionner un employé</p>
          <input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Rechercher…" className="input text-sm" />
          <div className="space-y-1 max-h-96 overflow-y-auto">
            {filtered.map(e=>(
              <button key={e.id} onClick={()=>loadDocs(e)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm transition-colors ${selEmp?.id===e.id?'bg-primary-50 dark:bg-primary-950 text-primary-700':'hover:bg-gray-50 dark:hover:bg-gray-800 text-gray-700 dark:text-gray-300'}`}>
                <Avatar nom={e.nom} photo={e.photo} size={8}/>
                <div className="text-left min-w-0">
                  <p className="font-semibold truncate">{e.nom}</p>
                  <p className="text-xs text-gray-500 font-mono">{e.matricule}</p>
                </div>
              </button>
            ))}
          </div>
        </div>

        {/* Documents panel */}
        <div className="lg:col-span-2 card p-5">
          {!selEmp ? (
            <EmptyState icon="📁" title="Sélectionnez un employé" subtitle="Cliquez sur un employé pour voir ses documents" />
          ) : (
            <>
              <div className="flex items-center justify-between mb-5">
                <div className="flex items-center gap-3"><Avatar nom={selEmp.nom} photo={selEmp.photo} size={10}/><div><p className="font-bold">{selEmp.nom}</p><p className="text-xs text-gray-500">{selEmp.poste}</p></div></div>
                <div className="flex gap-2">
                  <select value={docType} onChange={e=>setDocType(e.target.value)} className="input text-sm w-44">
                    {DOC_TYPES.map(d=><option key={d.key} value={d.key}>{d.icon} {d.label}</option>)}
                  </select>
                  <button onClick={()=>fileRef.current.click()} className="btn-primary text-sm"><Plus size={14}/> Ajouter</button>
                  <input type="file" ref={fileRef} onChange={uploadDoc} className="hidden" accept="image/*,.pdf,.doc,.docx" />
                </div>
              </div>
              {loading ? <div className="text-center py-10 text-gray-400">Chargement…</div> : docs.length===0 ? (
                <EmptyState icon="📂" title="Aucun document" subtitle="Ajoutez des documents pour cet employé" />
              ) : (
                <div className="space-y-2">
                  {docs.map(d=>{
                    const dt = DOC_TYPES.find(x=>x.key===d.type)||DOC_TYPES[DOC_TYPES.length-1];
                    return (
                      <div key={d.id} className="flex items-center gap-3 p-3 rounded-xl bg-gray-50 dark:bg-gray-800/50 border border-gray-200 dark:border-gray-800 hover:shadow-sm transition-shadow">
                        <span className="text-xl flex-shrink-0">{dt.icon}</span>
                        <div className="flex-1 min-w-0"><p className="font-medium text-sm truncate">{d.name}</p><p className="text-xs text-gray-500">{dt.label} · {d.addedAt}</p></div>
                        <a href={d.data} download={d.name} className="p-1.5 rounded-lg hover:bg-gray-200 dark:hover:bg-gray-700 text-gray-500 hover:text-primary-600 transition-colors"><Download size={14}/></a>
                        <button onClick={()=>deleteDoc(d.id)} className="p-1.5 rounded-lg hover:bg-red-50 dark:hover:bg-red-950 text-gray-400 hover:text-red-500 transition-colors"><X size={14}/></button>
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

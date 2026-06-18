const express    = require('express');
const cors       = require('cors');
const path       = require('path');
const Database   = require('better-sqlite3');
const bcrypt     = require('bcryptjs');
const jwt        = require('jsonwebtoken');
const helmet     = require('helmet');
const compression = require('compression');
const { v4: uuid } = require('uuid');
const fs         = require('fs');

const app = express();
const JWT_SECRET = process.env.JWT_SECRET || 'hr-pro-secret-2024-change-in-production';
const PORT       = process.env.PORT || 3001;
const DATA_DIR   = path.join(__dirname, 'data');
const DB_PATH    = path.join(DATA_DIR, 'hr.db');
const UPLOADS_DIR = path.join(DATA_DIR, 'uploads');

// Ensure dirs
[DATA_DIR, UPLOADS_DIR].forEach(d => fs.mkdirSync(d, { recursive: true }));

// ── Middleware ─────────────────────────────────────────────────────────────────
app.use(helmet({ contentSecurityPolicy: false }));
app.use(compression());
app.use(cors({ origin: true, credentials: true }));
app.use(express.json({ limit: '20mb' }));
app.use('/uploads', express.static(UPLOADS_DIR));

// ── Database ───────────────────────────────────────────────────────────────────
const db = new Database(DB_PATH);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

db.exec(`
-- Key-Value store (backward compat with old system)
CREATE TABLE IF NOT EXISTS kv (
  k TEXT PRIMARY KEY,
  v TEXT NOT NULL
);

-- Settings
CREATE TABLE IF NOT EXISTS settings (
  id      INTEGER PRIMARY KEY CHECK (id = 1),
  nom     TEXT DEFAULT 'Organisation',
  adresse TEXT DEFAULT '',
  telephone TEXT DEFAULT '',
  email   TEXT DEFAULT '',
  ice     TEXT DEFAULT '',
  rc      TEXT DEFAULT '',
  if_fiscal TEXT DEFAULT '',
  cnssEmployeur TEXT DEFAULT '',
  ribSociete    TEXT DEFAULT '',
  nomBanqueSociete TEXT DEFAULT '',
  logo    TEXT DEFAULT NULL,
  updated_at TEXT DEFAULT CURRENT_TIMESTAMP
);
INSERT OR IGNORE INTO settings (id) VALUES (1);

-- Users
CREATE TABLE IF NOT EXISTS users (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  username   TEXT UNIQUE NOT NULL,
  password   TEXT NOT NULL,
  nom        TEXT NOT NULL,
  role       TEXT NOT NULL DEFAULT 'lecteur',
  perms      TEXT NOT NULL DEFAULT '[]',
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
);

-- Employees
CREATE TABLE IF NOT EXISTS employees (
  id               INTEGER PRIMARY KEY AUTOINCREMENT,
  matricule        TEXT UNIQUE,
  nom              TEXT NOT NULL,
  cin              TEXT,
  sexe             TEXT DEFAULT 'M',
  dateNaissance    TEXT,
  telephone        TEXT,
  email            TEXT,
  adresse          TEXT,
  urgenceNom       TEXT,
  urgenceTel       TEXT,
  departement      TEXT,
  poste            TEXT,
  typeContrat      TEXT,
  dateEmbauche     TEXT,
  dateFinContrat   TEXT,
  site             TEXT,
  numeroCNSS       TEXT,
  dateDeclarationCNSS TEXT,
  nomBanque        TEXT,
  rib              TEXT,
  salaire          REAL DEFAULT 0,
  modePaiement     TEXT DEFAULT 'Virement bancaire',
  notes            TEXT,
  photo            TEXT,
  archived         INTEGER DEFAULT 0,
  dateSortie       TEXT,
  motifSortie      TEXT,
  -- JSON fields for history
  salaryHistory    TEXT DEFAULT '[]',
  primes           TEXT DEFAULT '[]',
  warnings         TEXT DEFAULT '[]',
  permits          TEXT DEFAULT '[]',
  workCertificates TEXT DEFAULT '[]',
  documents        TEXT DEFAULT '[]',
  created_at       TEXT DEFAULT CURRENT_TIMESTAMP,
  updated_at       TEXT DEFAULT CURRENT_TIMESTAMP
);

-- Attendance
CREATE TABLE IF NOT EXISTS attendance (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  employeeId   INTEGER REFERENCES employees(id) ON DELETE CASCADE,
  date         TEXT NOT NULL,
  statut       TEXT NOT NULL DEFAULT 'Présent',
  heures       TEXT,
  motif        TEXT,
  retenue      REAL DEFAULT 0,
  created_at   TEXT DEFAULT CURRENT_TIMESTAMP
);

-- Leaves
CREATE TABLE IF NOT EXISTS leaves (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  employeeId   INTEGER REFERENCES employees(id) ON DELETE CASCADE,
  type         TEXT NOT NULL,
  dateDebut    TEXT NOT NULL,
  dateFin      TEXT NOT NULL,
  jours        INTEGER DEFAULT 0,
  motif        TEXT,
  statut       TEXT DEFAULT 'En attente',
  created_at   TEXT DEFAULT CURRENT_TIMESTAMP
);

-- Payroll
CREATE TABLE IF NOT EXISTS payroll (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  employeeId    INTEGER REFERENCES employees(id) ON DELETE CASCADE,
  mois          INTEGER NOT NULL,
  annee         INTEGER NOT NULL,
  salaire_base  REAL DEFAULT 0,
  primes        REAL DEFAULT 0,
  heures_sup    REAL DEFAULT 0,
  allocations   REAL DEFAULT 0,
  deductions    REAL DEFAULT 0,
  avances       REAL DEFAULT 0,
  net_a_payer   REAL DEFAULT 0,
  observations  TEXT,
  statut        TEXT DEFAULT 'brouillon',
  created_at    TEXT DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(employeeId, mois, annee)
);
`);

// ── Seed default data ─────────────────────────────────────────────────────────
function seedUsers() {
  const count = db.prepare('SELECT COUNT(*) as c FROM users').get().c;
  if (count > 0) return;
  const DEFAULT_USERS = [
    { username:'admin',     password:'admin123',   nom:'Administrateur', role:'admin',     perms: JSON.stringify(['view','add','edit','delete','salary','payslip','documents','reports','import','users','settings','leaves','attendance']) },
    { username:'rh',        password:'rh123',       nom:'Responsable RH', role:'rh',        perms: JSON.stringify(['view','add','edit','salary','payslip','documents','reports','import','leaves','attendance']) },
    { username:'comptable', password:'compta123',   nom:'Comptable',      role:'comptable', perms: JSON.stringify(['view','salary','payslip','reports']) },
    { username:'lecteur',   password:'lecteur123',  nom:'Lecteur',        role:'lecteur',   perms: JSON.stringify(['view','reports']) },
  ];
  const insert = db.prepare('INSERT INTO users (username,password,nom,role,perms) VALUES (?,?,?,?,?)');
  DEFAULT_USERS.forEach(u => insert.run(u.username, bcrypt.hashSync(u.password, 10), u.nom, u.role, u.perms));
  console.log('✅ Default users created');
}
seedUsers();

// ── Auth middleware ────────────────────────────────────────────────────────────
function auth(req, res, next) {
  const header = req.headers['authorization'];
  if (!header) return res.status(401).json({ error: 'Non authentifié' });
  try {
    req.user = jwt.verify(header.replace('Bearer ', ''), JWT_SECRET);
    next();
  } catch {
    res.status(401).json({ error: 'Token invalide' });
  }
}

function can(perm) {
  return (req, res, next) => {
    if (req.user?.role === 'admin') return next();
    const perms = JSON.parse(req.user?.perms || '[]');
    if (!perms.includes(perm)) return res.status(403).json({ error: 'Non autorisé' });
    next();
  };
}

function parseEmp(e) {
  if (!e) return null;
  return {
    ...e,
    archived: !!e.archived,
    salaryHistory: JSON.parse(e.salaryHistory || '[]'),
    primes: JSON.parse(e.primes || '[]'),
    warnings: JSON.parse(e.warnings || '[]'),
    permits: JSON.parse(e.permits || '[]'),
    workCertificates: JSON.parse(e.workCertificates || '[]'),
    documents: JSON.parse(e.documents || '[]'),
  };
}

function generateMatricule(n) { return 'EMP-' + String(n).padStart(4, '0'); }

// ── Auth Routes ────────────────────────────────────────────────────────────────
app.post('/api/auth/login', (req, res) => {
  const { username, password } = req.body;
  const user = db.prepare('SELECT * FROM users WHERE username = ?').get(username);
  if (!user || !bcrypt.compareSync(password, user.password))
    return res.status(401).json({ error: 'Identifiants incorrects' });
  const token = jwt.sign({ id:user.id, username:user.username, nom:user.nom, role:user.role, perms:user.perms }, JWT_SECRET, { expiresIn: '30d' });
  res.json({ token, user: { id:user.id, username:user.username, nom:user.nom, role:user.role, perms:JSON.parse(user.perms||'[]') } });
});

app.get('/api/auth/me', auth, (req, res) => {
  const user = db.prepare('SELECT id,username,nom,role,perms FROM users WHERE id = ?').get(req.user.id);
  if (!user) return res.status(404).json({ error: 'Utilisateur non trouvé' });
  res.json({ ...user, perms: JSON.parse(user.perms||'[]') });
});

// ── KV Store (backward compat) ────────────────────────────────────────────────
app.get('/api/storage/:key',    auth, (req,res)=>{const r=db.prepare('SELECT v FROM kv WHERE k=?').get(req.params.key);r?res.json({key:req.params.key,value:r.v}):res.status(404).json({error:'not_found'});});
app.post('/api/storage/:key',   auth, (req,res)=>{const{value}=req.body;if(typeof value!=='string')return res.status(400).json({error:'value must be string'});db.prepare('INSERT INTO kv(k,v)VALUES(?,?)ON CONFLICT(k)DO UPDATE SET v=excluded.v').run(req.params.key,value);res.json({key:req.params.key,value});});
app.delete('/api/storage/:key', auth, (req,res)=>{db.prepare('DELETE FROM kv WHERE k=?').run(req.params.key);res.json({key:req.params.key,deleted:true});});

// ── Settings ──────────────────────────────────────────────────────────────────
app.get('/api/settings', auth, (req, res) => {
  res.json(db.prepare('SELECT * FROM settings WHERE id=1').get() || {});
});
app.put('/api/settings', auth, can('settings'), (req, res) => {
  const { nom,adresse,telephone,email,ice,rc,if_fiscal,cnssEmployeur,ribSociete,nomBanqueSociete,logo } = req.body;
  db.prepare('UPDATE settings SET nom=?,adresse=?,telephone=?,email=?,ice=?,rc=?,if_fiscal=?,cnssEmployeur=?,ribSociete=?,nomBanqueSociete=?,logo=?,updated_at=CURRENT_TIMESTAMP WHERE id=1')
    .run(nom,adresse,telephone,email,ice,rc,if_fiscal,cnssEmployeur,ribSociete,nomBanqueSociete,logo);
  res.json({ success: true });
});

// ── Employees ─────────────────────────────────────────────────────────────────
app.get('/api/employees', auth, can('view'), (req, res) => {
  const { search='', dept='', archived='0' } = req.query;
  let q = 'SELECT * FROM employees WHERE 1=1';
  const params = [];
  if (search)     { q += ' AND (nom LIKE ? OR cin LIKE ? OR matricule LIKE ? OR poste LIKE ?)'; const s=`%${search}%`; params.push(s,s,s,s); }
  if (dept)       { q += ' AND departement=?'; params.push(dept); }
  q += ' ORDER BY nom ASC';
  const emps = db.prepare(q).all(...params).map(parseEmp);
  res.json(emps);
});

app.get('/api/employees/:id', auth, can('view'), (req, res) => {
  const emp = db.prepare('SELECT * FROM employees WHERE id=?').get(req.params.id);
  if (!emp) return res.status(404).json({ error: 'Employé non trouvé' });
  res.json(parseEmp(emp));
});

app.post('/api/employees', auth, can('add'), (req, res) => {
  const e = req.body;
  const count = db.prepare('SELECT COUNT(*)+1 AS n FROM employees').get().n;
  const matricule = e.matricule || generateMatricule(count);
  const r = db.prepare(`INSERT INTO employees (matricule,nom,cin,sexe,dateNaissance,telephone,email,adresse,urgenceNom,urgenceTel,departement,poste,typeContrat,dateEmbauche,dateFinContrat,site,numeroCNSS,dateDeclarationCNSS,nomBanque,rib,salaire,modePaiement,notes,photo,archived,dateSortie,motifSortie,salaryHistory,primes,warnings,permits,workCertificates,documents)
    VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`)
    .run(matricule,e.nom,e.cin,e.sexe||'M',e.dateNaissance,e.telephone,e.email,e.adresse,e.urgenceNom,e.urgenceTel,e.departement,e.poste,e.typeContrat,e.dateEmbauche,e.dateFinContrat,e.site,e.numeroCNSS,e.dateDeclarationCNSS,e.nomBanque,e.rib,e.salaire||0,e.modePaiement||'Virement bancaire',e.notes,e.photo,e.archived?1:0,e.dateSortie,e.motifSortie,JSON.stringify(e.salaryHistory||[]),JSON.stringify(e.primes||[]),JSON.stringify(e.warnings||[]),JSON.stringify(e.permits||[]),JSON.stringify(e.workCertificates||[]),JSON.stringify(e.documents||[]));
  res.json(parseEmp(db.prepare('SELECT * FROM employees WHERE id=?').get(r.lastInsertRowid)));
});

app.put('/api/employees/:id', auth, can('edit'), (req, res) => {
  const e = req.body;
  db.prepare(`UPDATE employees SET nom=?,cin=?,sexe=?,dateNaissance=?,telephone=?,email=?,adresse=?,urgenceNom=?,urgenceTel=?,departement=?,poste=?,typeContrat=?,dateEmbauche=?,dateFinContrat=?,site=?,numeroCNSS=?,dateDeclarationCNSS=?,nomBanque=?,rib=?,salaire=?,modePaiement=?,notes=?,photo=?,archived=?,dateSortie=?,motifSortie=?,salaryHistory=?,primes=?,warnings=?,permits=?,workCertificates=?,documents=?,updated_at=CURRENT_TIMESTAMP WHERE id=?`)
    .run(e.nom,e.cin,e.sexe,e.dateNaissance,e.telephone,e.email,e.adresse,e.urgenceNom,e.urgenceTel,e.departement,e.poste,e.typeContrat,e.dateEmbauche,e.dateFinContrat,e.site,e.numeroCNSS,e.dateDeclarationCNSS,e.nomBanque,e.rib,e.salaire||0,e.modePaiement,e.notes,e.photo,e.archived?1:0,e.dateSortie,e.motifSortie,JSON.stringify(e.salaryHistory||[]),JSON.stringify(e.primes||[]),JSON.stringify(e.warnings||[]),JSON.stringify(e.permits||[]),JSON.stringify(e.workCertificates||[]),JSON.stringify(e.documents||[]),req.params.id);
  res.json(parseEmp(db.prepare('SELECT * FROM employees WHERE id=?').get(req.params.id)));
});

app.patch('/api/employees/:id/archive', auth, can('edit'), (req, res) => {
  const { dateSortie, motifSortie } = req.body;
  db.prepare('UPDATE employees SET archived=1,dateSortie=?,motifSortie=?,updated_at=CURRENT_TIMESTAMP WHERE id=?').run(dateSortie,motifSortie,req.params.id);
  res.json({ success:true });
});

app.delete('/api/employees/:id', auth, can('delete'), (req, res) => {
  db.prepare('DELETE FROM employees WHERE id=?').run(req.params.id);
  res.json({ success: true });
});

// Employee history
app.get('/api/employees/:id/history', auth, can('view'), (req, res) => {
  const emp = db.prepare('SELECT * FROM employees WHERE id=?').get(req.params.id);
  if (!emp) return res.status(404).json({ error: 'Not found' });
  const attendance = db.prepare('SELECT * FROM attendance WHERE employeeId=? ORDER BY date DESC LIMIT 50').all(req.params.id);
  const leaves     = db.prepare('SELECT * FROM leaves WHERE employeeId=? ORDER BY dateDebut DESC LIMIT 20').all(req.params.id);
  const payrolls   = db.prepare('SELECT * FROM payroll WHERE employeeId=? ORDER BY annee DESC, mois DESC LIMIT 24').all(req.params.id);
  res.json({ ...parseEmp(emp), attendance, leaves, payrolls });
});

// ── Attendance ─────────────────────────────────────────────────────────────────
app.get('/api/attendance', auth, can('attendance'), (req, res) => {
  const { date, mois, annee, employeeId } = req.query;
  let q = `SELECT a.*, e.nom, e.departement, e.site FROM attendance a LEFT JOIN employees e ON a.employeeId=e.id WHERE 1=1`;
  const p = [];
  if (date)       { q += ' AND a.date=?'; p.push(date); }
  if (mois&&annee){ q += ` AND strftime('%m',a.date)=? AND strftime('%Y',a.date)=?`; p.push(String(mois).padStart(2,'0'), String(annee)); }
  if (employeeId) { q += ' AND a.employeeId=?'; p.push(employeeId); }
  q += ' ORDER BY a.date DESC, e.nom ASC';
  res.json(db.prepare(q).all(...p));
});
app.post('/api/attendance', auth, can('attendance'), (req,res)=>{
  const {employeeId,date,statut,heures,motif,retenue}=req.body;
  const r=db.prepare('INSERT INTO attendance(employeeId,date,statut,heures,motif,retenue)VALUES(?,?,?,?,?,?)').run(employeeId,date,statut,heures,motif,retenue||0);
  res.json({id:r.lastInsertRowid,...req.body});
});
app.put('/api/attendance/:id', auth, can('attendance'), (req,res)=>{
  const{statut,heures,motif,retenue}=req.body;
  db.prepare('UPDATE attendance SET statut=?,heures=?,motif=?,retenue=? WHERE id=?').run(statut,heures,motif,retenue||0,req.params.id);
  res.json({success:true});
});
app.delete('/api/attendance/:id', auth, can('attendance'), (req,res)=>{db.prepare('DELETE FROM attendance WHERE id=?').run(req.params.id);res.json({success:true});});

app.get('/api/attendance/monthly', auth, can('attendance'), (req,res)=>{
  const{mois,annee}=req.query;
  const q=`SELECT e.id,e.nom,e.departement,e.site,
    SUM(CASE WHEN a.statut='Présent' THEN 1 ELSE 0 END) presents,
    SUM(CASE WHEN a.statut='Absent' THEN 1 ELSE 0 END) absents,
    SUM(CASE WHEN a.statut='Retard' THEN 1 ELSE 0 END) retards,
    SUM(CASE WHEN a.statut='Congé' THEN 1 ELSE 0 END) conges
    FROM employees e LEFT JOIN attendance a ON e.id=a.employeeId
    AND strftime('%m',a.date)=? AND strftime('%Y',a.date)=?
    WHERE e.archived=0 GROUP BY e.id ORDER BY e.nom`;
  res.json(db.prepare(q).all(String(mois||new Date().getMonth()+1).padStart(2,'0'),String(annee||new Date().getFullYear())));
});

// ── Leaves ────────────────────────────────────────────────────────────────────
app.get('/api/leaves', auth, can('leaves'), (req,res)=>{
  const{employeeId}=req.query;
  let q=`SELECT l.*,e.nom,e.departement FROM leaves l LEFT JOIN employees e ON l.employeeId=e.id WHERE 1=1`;
  const p=[];
  if(employeeId){q+=' AND l.employeeId=?';p.push(employeeId);}
  q+=' ORDER BY l.dateDebut DESC';
  res.json(db.prepare(q).all(...p));
});
app.post('/api/leaves', auth, can('leaves'), (req,res)=>{
  const{employeeId,type,dateDebut,dateFin,jours,motif,statut}=req.body;
  const r=db.prepare('INSERT INTO leaves(employeeId,type,dateDebut,dateFin,jours,motif,statut)VALUES(?,?,?,?,?,?,?)').run(employeeId,type,dateDebut,dateFin,jours||0,motif,statut||'En attente');
  res.json({id:r.lastInsertRowid,...req.body});
});
app.put('/api/leaves/:id', auth, can('leaves'), (req,res)=>{
  const{type,dateDebut,dateFin,jours,motif,statut}=req.body;
  db.prepare('UPDATE leaves SET type=?,dateDebut=?,dateFin=?,jours=?,motif=?,statut=? WHERE id=?').run(type,dateDebut,dateFin,jours||0,motif,statut,req.params.id);
  res.json({success:true});
});
app.patch('/api/leaves/:id/approve', auth, can('leaves'), (req,res)=>{db.prepare("UPDATE leaves SET statut='Approuvé' WHERE id=?").run(req.params.id);res.json({success:true});});
app.patch('/api/leaves/:id/reject',  auth, can('leaves'), (req,res)=>{db.prepare("UPDATE leaves SET statut='Refusé' WHERE id=?").run(req.params.id);res.json({success:true});});
app.delete('/api/leaves/:id', auth, can('leaves'), (req,res)=>{db.prepare('DELETE FROM leaves WHERE id=?').run(req.params.id);res.json({success:true});});

// ── Payroll ───────────────────────────────────────────────────────────────────
app.get('/api/payroll', auth, can('payslip'), (req,res)=>{
  const{mois,annee,employeeId}=req.query;
  let q=`SELECT p.*,e.nom,e.matricule,e.departement,e.nomBanque,e.rib FROM payroll p LEFT JOIN employees e ON p.employeeId=e.id WHERE 1=1`;
  const params=[];
  if(mois){q+=' AND p.mois=?';params.push(mois);}
  if(annee){q+=' AND p.annee=?';params.push(annee);}
  if(employeeId){q+=' AND p.employeeId=?';params.push(employeeId);}
  q+=' ORDER BY p.annee DESC,p.mois DESC,e.nom ASC';
  res.json(db.prepare(q).all(...params));
});
app.get('/api/payroll/:id', auth, can('payslip'), (req,res)=>{
  const r=db.prepare('SELECT p.*,e.nom,e.matricule,e.departement,e.poste,e.numeroCNSS,e.photo,e.dateEmbauche FROM payroll p LEFT JOIN employees e ON p.employeeId=e.id WHERE p.id=?').get(req.params.id);
  r?res.json(r):res.status(404).json({error:'Not found'});
});
app.post('/api/payroll', auth, can('payslip'), (req,res)=>{
  const{employeeId,mois,annee,salaire_base,primes,heures_sup,allocations,deductions,avances,net_a_payer,observations,statut}=req.body;
  try{
    const r=db.prepare('INSERT INTO payroll(employeeId,mois,annee,salaire_base,primes,heures_sup,allocations,deductions,avances,net_a_payer,observations,statut)VALUES(?,?,?,?,?,?,?,?,?,?,?,?)').run(employeeId,mois,annee,salaire_base||0,primes||0,heures_sup||0,allocations||0,deductions||0,avances||0,net_a_payer||0,observations,statut||'brouillon');
    res.json({id:r.lastInsertRowid,...req.body});
  }catch(e){res.status(400).json({error:e.message});}
});
app.put('/api/payroll/:id', auth, can('payslip'), (req,res)=>{
  const{salaire_base,primes,heures_sup,allocations,deductions,avances,net_a_payer,observations,statut}=req.body;
  db.prepare('UPDATE payroll SET salaire_base=?,primes=?,heures_sup=?,allocations=?,deductions=?,avances=?,net_a_payer=?,observations=?,statut=? WHERE id=?').run(salaire_base||0,primes||0,heures_sup||0,allocations||0,deductions||0,avances||0,net_a_payer||0,observations,statut,req.params.id);
  res.json({success:true});
});
app.delete('/api/payroll/:id', auth, can('payslip'), (req,res)=>{db.prepare('DELETE FROM payroll WHERE id=?').run(req.params.id);res.json({success:true});});

// Auto-generate payroll for all active employees
app.post('/api/payroll/generate', auth, can('payslip'), (req,res)=>{
  const{mois,annee}=req.body;
  const emps=db.prepare("SELECT * FROM employees WHERE archived=0 AND salaire>0").all();
  const insert=db.prepare('INSERT OR IGNORE INTO payroll(employeeId,mois,annee,salaire_base,net_a_payer,statut)VALUES(?,?,?,?,?,?)');
  let created=0;
  emps.forEach(e=>{const r=insert.run(e.id,mois,annee,e.salaire,e.salaire,'brouillon');if(r.changes)created++;});
  res.json({created,total:emps.length});
});

// ── Users ─────────────────────────────────────────────────────────────────────
app.get('/api/users', auth, can('users'), (req,res)=>{res.json(db.prepare('SELECT id,username,nom,role,perms FROM users').all().map(u=>({...u,perms:JSON.parse(u.perms||'[]')})));});
app.post('/api/users', auth, can('users'), (req,res)=>{
  const{username,password,nom,role,perms}=req.body;
  const hash=bcrypt.hashSync(password,10);
  const r=db.prepare('INSERT INTO users(username,password,nom,role,perms)VALUES(?,?,?,?,?)').run(username,hash,nom,role,JSON.stringify(perms||[]));
  res.json({id:r.lastInsertRowid,username,nom,role,perms:perms||[]});
});
app.put('/api/users/:id', auth, can('users'), (req,res)=>{
  const{username,password,nom,role,perms}=req.body;
  if(password){db.prepare('UPDATE users SET username=?,password=?,nom=?,role=?,perms=? WHERE id=?').run(username,bcrypt.hashSync(password,10),nom,role,JSON.stringify(perms||[]),req.params.id);}
  else{db.prepare('UPDATE users SET username=?,nom=?,role=?,perms=? WHERE id=?').run(username,nom,role,JSON.stringify(perms||[]),req.params.id);}
  res.json({success:true});
});
app.delete('/api/users/:id', auth, can('users'), (req,res)=>{
  if(Number(req.params.id)===req.user.id)return res.status(400).json({error:'Cannot delete yourself'});
  db.prepare('DELETE FROM users WHERE id=?').run(req.params.id);res.json({success:true});
});

// ── Reports ───────────────────────────────────────────────────────────────────
app.get('/api/reports/employees', auth, can('reports'), (req,res)=>{
  const rows=db.prepare(`SELECT matricule,nom,departement,poste,typeContrat,dateEmbauche,numeroCNSS,modePaiement,CASE WHEN archived=1 THEN 'Archivé' ELSE 'Actif' END statut FROM employees ORDER BY nom`).all();
  res.json(rows);
});
app.get('/api/reports/payroll', auth, can('reports'), (req,res)=>{
  const{annee}=req.query;
  const rows=db.prepare(`SELECT e.nom,e.departement,p.mois,p.annee,p.salaire_base,p.primes,p.deductions,p.net_a_payer,p.statut FROM payroll p LEFT JOIN employees e ON p.employeeId=e.id WHERE p.annee=? ORDER BY e.nom,p.mois`).all(annee||new Date().getFullYear());
  res.json(rows);
});
app.get('/api/reports/attendance', auth, can('reports'), (req,res)=>{
  const{annee}=req.query;
  const rows=db.prepare(`SELECT e.nom,e.departement,a.date,a.statut,a.motif FROM attendance a LEFT JOIN employees e ON a.employeeId=e.id WHERE strftime('%Y',a.date)=? ORDER BY a.date DESC,e.nom`).all(String(annee||new Date().getFullYear()));
  res.json(rows);
});
app.get('/api/reports/leaves', auth, can('reports'), (req,res)=>{
  const rows=db.prepare(`SELECT e.nom,e.departement,l.type,l.dateDebut,l.dateFin,l.jours,l.statut FROM leaves l LEFT JOIN employees e ON l.employeeId=e.id ORDER BY l.dateDebut DESC`).all();
  res.json(rows);
});

// ── Dashboard ─────────────────────────────────────────────────────────────────
app.get('/api/dashboard', auth, (req,res)=>{
  const now=new Date(),y=now.getFullYear(),m=now.getMonth()+1;
  const total   = db.prepare('SELECT COUNT(*) c FROM employees').get().c;
  const actifs  = db.prepare("SELECT COUNT(*) c FROM employees WHERE archived=0").get().c;
  const archives= db.prepare("SELECT COUNT(*) c FROM employees WHERE archived=1").get().c;
  const cnss    = db.prepare("SELECT COUNT(*) c FROM employees WHERE archived=0 AND numeroCNSS IS NOT NULL AND numeroCNSS!=''").get().c;
  const masse   = db.prepare("SELECT SUM(salaire) s FROM employees WHERE archived=0").get().s||0;
  const congesEnCours = db.prepare("SELECT COUNT(*) c FROM leaves WHERE statut='Approuvé' AND date('now') BETWEEN dateDebut AND dateFin").get().c;
  const in30 = new Date(now); in30.setDate(in30.getDate()+30);
  const expirations = db.prepare("SELECT COUNT(*) c FROM employees WHERE dateFinContrat IS NOT NULL AND dateFinContrat<=? AND archived=0").get(in30.toISOString().slice(0,10)).c;
  const expiringList = db.prepare("SELECT id,nom,poste,departement,dateFinContrat FROM employees WHERE dateFinContrat IS NOT NULL AND dateFinContrat<=? AND archived=0 ORDER BY dateFinContrat ASC LIMIT 5").all(in30.toISOString().slice(0,10));
  const att = db.prepare(`SELECT SUM(CASE WHEN statut='Présent' THEN 1 ELSE 0 END) presents,SUM(CASE WHEN statut='Absent' THEN 1 ELSE 0 END) absents,SUM(CASE WHEN statut='Retard' THEN 1 ELSE 0 END) retards,SUM(CASE WHEN statut='Congé' THEN 1 ELSE 0 END) conges FROM attendance WHERE strftime('%m',date)=? AND strftime('%Y',date)=?`).get(String(m).padStart(2,'0'),String(y));
  const byDept = db.prepare("SELECT departement,COUNT(*) count FROM employees WHERE archived=0 GROUP BY departement ORDER BY count DESC").all();
  const monthlyPayroll = db.prepare("SELECT mois,SUM(net_a_payer) total FROM payroll WHERE annee=? GROUP BY mois ORDER BY mois").all(y);
  res.json({total,actifs,archives,cnss,masse,congesEnCours,expirations,expiringList,att,byDept,monthlyPayroll});
});

// ── Backup ────────────────────────────────────────────────────────────────────
app.post('/api/backup', auth, can('settings'), (req,res)=>{
  const data={
    exported:new Date().toISOString(),
    employees:db.prepare('SELECT * FROM employees').all().map(parseEmp),
    attendance:db.prepare('SELECT * FROM attendance').all(),
    leaves:db.prepare('SELECT * FROM leaves').all(),
    payroll:db.prepare('SELECT * FROM payroll').all(),
    settings:db.prepare('SELECT * FROM settings').get(),
  };
  res.setHeader('Content-Disposition','attachment; filename="hr-backup-'+new Date().toISOString().slice(0,10)+'.json"');
  res.json(data);
});

// ── Serve Frontend ────────────────────────────────────────────────────────────
const clientDist = path.join(__dirname, '..', 'client', 'dist');
if (fs.existsSync(clientDist)) {
  app.use(express.static(clientDist));
  app.get('*', (req, res) => {
    if (!req.path.startsWith('/api')) res.sendFile(path.join(clientDist, 'index.html'));
  });
}

app.listen(PORT, '0.0.0.0', () => {
  console.log(`\n🚀 HR Pro Server running on port ${PORT}`);
  console.log(`📊 Dashboard: http://localhost:${PORT}`);
  console.log(`🔑 Default credentials: admin / admin123\n`);
});

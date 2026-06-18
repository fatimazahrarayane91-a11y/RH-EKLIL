import React, { useState, useEffect } from 'react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';
import { StatCard, Badge, EmptyState } from '../components/UI.jsx';
import api from '../utils/api.js';

const MONTHS = ['Jan','Fév','Mar','Avr','Mai','Jun','Jul','Aoû','Sep','Oct','Nov','Déc'];
const COLORS = ['#2D6CC0','#10b981','#f59e0b','#ef4444','#8b5cf6','#06b6d4'];

export default function Dashboard() {
  const [stats, setStats]  = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      api.get('/dashboard').catch(() => null),
    ]).then(([dash]) => {
      setStats(dash);
      setLoading(false);
    });
  }, []);

  if (loading) return <div className="flex items-center justify-center h-64 text-gray-400">Chargement…</div>;

  const s = stats || {};

  const deptData = (s.byDept || []).map(d => ({ name: d.departement || 'N/A', count: d.count }));
  const monthlyData = (s.monthlyPayroll || []).map(m => ({ name: MONTHS[m.mois-1], total: Number(m.total||0) }));
  const attData = [
    { name: 'Présents', value: s.att?.presents || 0 },
    { name: 'Absents',  value: s.att?.absents  || 0 },
    { name: 'Retards',  value: s.att?.retards  || 0 },
    { name: 'Congés',   value: s.att?.conges   || 0 },
  ].filter(d => d.value > 0);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Tableau de bord</h1>
        <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">Vue d'ensemble du système RH</p>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard icon="👥" label="Total employés"       value={s.total || 0}    color="blue" />
        <StatCard icon="✅" label="Actifs"                value={s.actifs || 0}   color="green" />
        <StatCard icon="🗂️" label="Archivés"             value={s.archives || 0} color="amber" />
        <StatCard icon="💰" label="Masse salariale"       value={(s.masse||0).toLocaleString('fr-MA') + ' DH'} color="purple" />
        <StatCard icon="📋" label="Présences ce mois"     value={s.att?.presents || 0} color="cyan" />
        <StatCard icon="🏖️" label="Congés en cours"       value={s.congesEnCours || 0} color="blue" />
        <StatCard icon="⚠️" label="Contrats expirant"    value={s.expirations || 0} color="red" />
        <StatCard icon="🏥" label="Affiliés CNSS"         value={s.cnss || 0}      color="green" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Payroll chart */}
        <div className="card p-5 lg:col-span-2">
          <h3 className="font-bold text-gray-900 dark:text-white mb-4">📊 Masse salariale mensuelle (DH)</h3>
          {monthlyData.length > 0 ? (
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={monthlyData} barSize={28}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip formatter={(v) => [v.toLocaleString('fr-MA') + ' DH', 'Total']} />
                <Bar dataKey="total" fill="#2D6CC0" radius={[4,4,0,0]} />
              </BarChart>
            </ResponsiveContainer>
          ) : <EmptyState icon="📊" title="Aucune donnée de paie" />}
        </div>

        {/* Attendance pie */}
        <div className="card p-5">
          <h3 className="font-bold text-gray-900 dark:text-white mb-4">📋 Présences ce mois</h3>
          {attData.length > 0 ? (
            <>
              <ResponsiveContainer width="100%" height={180}>
                <PieChart>
                  <Pie data={attData} cx="50%" cy="50%" outerRadius={70} dataKey="value" label={({name,percent}) => `${name} ${(percent*100).toFixed(0)}%`} labelLine={false} fontSize={10}>
                    {attData.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
              <div className="space-y-1 mt-2">
                {attData.map((d,i) => (
                  <div key={d.name} className="flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2">
                      <div className="w-3 h-3 rounded-full" style={{background:COLORS[i%COLORS.length]}} />
                      <span className="text-gray-600 dark:text-gray-400">{d.name}</span>
                    </div>
                    <span className="font-semibold">{d.value}</span>
                  </div>
                ))}
              </div>
            </>
          ) : <EmptyState icon="📋" title="Aucune présence enregistrée" />}
        </div>
      </div>

      {/* Departments + Contract expirations */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="card p-5">
          <h3 className="font-bold text-gray-900 dark:text-white mb-4">🏛️ Employés par département</h3>
          {deptData.length > 0 ? (
            <div className="space-y-3">
              {deptData.map(d => {
                const pct = s.total ? Math.round((d.count/s.total)*100) : 0;
                return (
                  <div key={d.name}>
                    <div className="flex justify-between text-sm mb-1">
                      <span className="text-gray-700 dark:text-gray-300 font-medium">{d.name}</span>
                      <span className="text-gray-500 font-semibold">{d.count}</span>
                    </div>
                    <div className="h-2 rounded-full bg-gray-100 dark:bg-gray-800">
                      <div className="h-full rounded-full bg-gradient-to-r from-primary-500 to-primary-400" style={{width:`${pct}%`}} />
                    </div>
                  </div>
                );
              })}
            </div>
          ) : <EmptyState icon="🏛️" title="Aucun département enregistré" />}
        </div>

        <div className="card p-5">
          <h3 className="font-bold text-gray-900 dark:text-white mb-4">⚠️ Contrats expirant bientôt</h3>
          {(s.expiringList || []).length > 0 ? (
            <div className="space-y-2">
              {(s.expiringList || []).map(e => {
                const days = Math.ceil((new Date(e.dateFinContrat) - new Date()) / 86400000);
                return (
                  <div key={e.id} className="flex items-center gap-3 p-3 rounded-lg bg-red-50 dark:bg-red-950 border border-red-100 dark:border-red-900">
                    <span className="text-2xl">📅</span>
                    <div className="flex-1 min-w-0">
                      <p className="font-semibold text-sm text-gray-900 dark:text-white truncate">{e.nom}</p>
                      <p className="text-xs text-gray-500">{e.poste} · {e.departement}</p>
                    </div>
                    <Badge text={`${days}j`} variant={days <= 7 ? 'danger' : 'warning'} />
                  </div>
                );
              })}
            </div>
          ) : (
            <EmptyState icon="✅" title="Aucun contrat expirant" subtitle="Tous les contrats sont en ordre" />
          )}
        </div>
      </div>
    </div>
  );
}

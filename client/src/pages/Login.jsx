import React, { useState } from 'react';
import { useAuth } from '../hooks/useAuth.jsx';
import { Eye, EyeOff, LogIn } from 'lucide-react';

export default function Login() {
  const { login } = useAuth();
  const [form, setForm]     = useState({ username: '', password: '' });
  const [show, setShow]     = useState(false);
  const [error, setError]   = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(''); setLoading(true);
    try {
      await login(form.username, form.password);
    } catch (err) {
      setError(err.message || 'Identifiants incorrects.');
    } finally {
      setLoading(false);
    }
  };

  const DEMO = [
    { username: 'admin',       password: 'admin123',   role: 'Administrateur' },
    { username: 'rh',          password: 'rh123',      role: 'RH Manager' },
    { username: 'comptable',   password: 'compta123',  role: 'Comptable' },
    { username: 'lecteur',     password: 'lecteur123', role: 'Lecteur' },
  ];

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-gray-950 via-primary-950 to-gray-900 p-4">
      <div className="w-full max-w-md">
        {/* Card */}
        <div className="card p-8 shadow-2xl">
          {/* Logo */}
          <div className="text-center mb-8">
            <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-primary-500 to-primary-700 flex items-center justify-center text-3xl mx-auto mb-4 shadow-lg">🏢</div>
            <h1 className="text-2xl font-bold text-gray-900 dark:text-white">HR Pro</h1>
            <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">Système de Gestion des Ressources Humaines</p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="label">Nom d'utilisateur</label>
              <input
                type="text"
                value={form.username}
                onChange={e => setForm(f => ({...f, username: e.target.value}))}
                className="input"
                placeholder="admin"
                required
                autoFocus
              />
            </div>
            <div>
              <label className="label">Mot de passe</label>
              <div className="relative">
                <input
                  type={show ? 'text' : 'password'}
                  value={form.password}
                  onChange={e => setForm(f => ({...f, password: e.target.value}))}
                  className="input pr-10"
                  placeholder="••••••••"
                  required
                />
                <button type="button" onClick={() => setShow(s => !s)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
                  {show ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            {error && (
              <div className="bg-red-50 dark:bg-red-950 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-400 text-sm px-4 py-3 rounded-lg">
                {error}
              </div>
            )}

            <button type="submit" disabled={loading}
              className="btn-primary w-full justify-center py-2.5 text-base">
              {loading ? '⏳ Connexion…' : <><LogIn size={18} /> Se connecter</>}
            </button>
          </form>

          {/* Demo accounts */}
          <div className="mt-6">
            <p className="text-xs text-center text-gray-400 mb-3">— Comptes de démonstration —</p>
            <div className="grid grid-cols-2 gap-2">
              {DEMO.map(d => (
                <button key={d.username} onClick={() => setForm({ username: d.username, password: d.password })}
                  className="text-left px-3 py-2 rounded-lg border border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors">
                  <p className="text-xs font-semibold text-primary-600 dark:text-primary-400">{d.username}</p>
                  <p className="text-xs text-gray-500">{d.role}</p>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

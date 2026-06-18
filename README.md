# HR Pro — Système de Gestion des Ressources Humaines

## 🚀 Démarrage rapide

```bash
# Installer les dépendances
npm install
cd client && npm install && cd ..

# Développement
npm run dev

# Production
npm run build
npm start
```

## 🔑 Comptes par défaut
| Utilisateur | Mot de passe | Rôle |
|-------------|--------------|------|
| admin | admin123 | Administrateur |
| rh | rh123 | RH Manager |
| comptable | compta123 | Comptable |
| lecteur | lecteur123 | Lecteur |

## 📁 Structure
```
├── server/         # Express + SQLite backend
│   └── index.js    # API complète + Auth JWT
├── client/         # React + Vite + Tailwind frontend
│   ├── src/
│   │   ├── pages/  # Dashboard, Employees, Payroll...
│   │   ├── components/ # UI components, Sidebar
│   │   ├── hooks/  # Auth, Theme, Toast
│   │   └── utils/  # API, PDF, Excel
│   └── index.html
└── package.json
```

## 🛠️ Stack technique
- **Frontend**: React 18 + Vite + Tailwind CSS + Recharts
- **Backend**: Node.js + Express + better-sqlite3
- **Auth**: JWT + bcrypt
- **PDF**: jsPDF + autoTable
- **Excel**: SheetJS (xlsx)

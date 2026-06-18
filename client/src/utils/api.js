// Central API client
const BASE = '/api';

function getToken() {
  return localStorage.getItem('hr_token');
}

async function request(method, path, body, opts = {}) {
  const headers = { 'Content-Type': 'application/json' };
  const token = getToken();
  if (token) headers['Authorization'] = `Bearer ${token}`;
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: opts.multipart ? { Authorization: `Bearer ${token}` } : headers,
    body: opts.multipart ? body : (body ? JSON.stringify(body) : undefined),
  });
  if (res.status === 401) {
    localStorage.removeItem('hr_token');
    window.location.href = '/login';
    return;
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
  return data;
}

export const api = {
  get:    (path)        => request('GET',    path),
  post:   (path, body)  => request('POST',   path, body),
  put:    (path, body)  => request('PUT',    path, body),
  patch:  (path, body)  => request('PATCH',  path, body),
  delete: (path)        => request('DELETE', path),
  upload: (path, form)  => request('POST',   path, form, { multipart: true }),

  // Auth
  login:  (creds)       => request('POST', '/auth/login',  creds),
  me:     ()            => request('GET',  '/auth/me'),

  // Employees
  employees:      { 
    list:   (q='') => request('GET', `/employees?${q}`),
    get:    (id)   => request('GET', `/employees/${id}`),
    create: (b)    => request('POST', '/employees', b),
    update: (id,b) => request('PUT', `/employees/${id}`, b),
    archive:(id,b) => request('PATCH', `/employees/${id}/archive`, b),
    delete: (id)   => request('DELETE', `/employees/${id}`),
    history:(id)   => request('GET', `/employees/${id}/history`),
  },

  // Attendance
  attendance: {
    list:   (q='') => request('GET', `/attendance?${q}`),
    create: (b)    => request('POST', '/attendance', b),
    update: (id,b) => request('PUT', `/attendance/${id}`, b),
    delete: (id)   => request('DELETE', `/attendance/${id}`),
    monthly:(q='') => request('GET', `/attendance/monthly?${q}`),
  },

  // Leaves
  leaves: {
    list:   (q='') => request('GET', `/leaves?${q}`),
    create: (b)    => request('POST', '/leaves', b),
    update: (id,b) => request('PUT', `/leaves/${id}`, b),
    approve:(id)   => request('PATCH', `/leaves/${id}/approve`),
    reject: (id)   => request('PATCH', `/leaves/${id}/reject`),
    delete: (id)   => request('DELETE', `/leaves/${id}`),
  },

  // Payroll
  payroll: {
    list:   (q='') => request('GET', `/payroll?${q}`),
    get:    (id)   => request('GET', `/payroll/${id}`),
    create: (b)    => request('POST', '/payroll', b),
    update: (id,b) => request('PUT', `/payroll/${id}`, b),
    generate:(b)   => request('POST', '/payroll/generate', b),
    delete: (id)   => request('DELETE', `/payroll/${id}`),
  },

  // Primes / Salary changes
  primes:  {
    list:   (empId) => request('GET', `/employees/${empId}/primes`),
    create: (empId,b)=> request('POST', `/employees/${empId}/primes`, b),
    delete: (empId,id)=> request('DELETE', `/employees/${empId}/primes/${id}`),
  },
  salary:  {
    history: (empId) => request('GET', `/employees/${empId}/salary-history`),
    increase:(empId,b)=> request('POST', `/employees/${empId}/salary-increase`, b),
  },
  warnings: {
    create: (empId,b) => request('POST', `/employees/${empId}/warnings`, b),
    list:   (empId)   => request('GET',  `/employees/${empId}/warnings`),
  },
  permits: {
    create: (empId,b) => request('POST', `/employees/${empId}/permits`, b),
    list:   (empId)   => request('GET',  `/employees/${empId}/permits`),
  },

  // Documents
  documents: {
    list:   (empId) => request('GET', `/employees/${empId}/documents`),
    upload: (empId, form) => request('POST', `/employees/${empId}/documents`, form, { multipart: true }),
    delete: (empId, id)   => request('DELETE', `/employees/${empId}/documents/${id}`),
  },

  // Reports
  reports: {
    employees:  (q='') => request('GET', `/reports/employees?${q}`),
    payroll:    (q='') => request('GET', `/reports/payroll?${q}`),
    attendance: (q='') => request('GET', `/reports/attendance?${q}`),
    leaves:     (q='') => request('GET', `/reports/leaves?${q}`),
  },

  // Users
  users: {
    list:   ()      => request('GET',  '/users'),
    create: (b)     => request('POST', '/users', b),
    update: (id,b)  => request('PUT',  `/users/${id}`, b),
    delete: (id)    => request('DELETE',`/users/${id}`),
  },

  // Settings / Company
  settings: {
    get:    ()  => request('GET',  '/settings'),
    update: (b) => request('PUT',  '/settings', b),
  },

  // Backup
  backup: {
    create: () => request('POST', '/backup'),
    list:   () => request('GET',  '/backup'),
  },
};

export default api;

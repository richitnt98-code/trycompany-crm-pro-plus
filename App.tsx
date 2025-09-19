import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from "react";
import { BrowserRouter, Routes, Route, NavLink, Navigate, useNavigate } from "react-router-dom";
import { Users, Briefcase, Building2, Calendar, Settings, Plus, Search, Moon, Sun, Mail, PhoneCall, CheckCircle2, SortAsc, Trash2, MoveRight, Home, LogOut, Upload, Download } from "lucide-react";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
  PieChart,
  Pie,
  Cell,
  Legend,
} from "recharts";

/**
 * TryCompany CRM PRO ++ (single-file demo)
 * - React + React Router + Tailwind
 * - Recharts + lucide-react
 * - Context store + localStorage persistence
 * - Login con roles (Admin/Ventas)
 * - Leads CRUD + tabla con búsqueda/orden
 * - Kanban DnD para Oportunidades
 * - Importación CSV de leads
 * - Toasts de feedback
 * - Exportación PDF (jsPDF, vía import dinámico)
 */

// ---- BRAND ----
const BRAND = {
  name: "TryCompany",
  tagline: "CRM con IA para granjas, agricultura, hostelería y servicios",
  primary: "#0ea5e9",
  accent: "#22c55e",
  logo: "/logo-trycompany.png", // fallback
};

// ---- TYPES ----
type Stage = "Nuevo" | "Calificado" | "Propuesta" | "Negociación" | "En cierre" | "Ganado" | "Perdido";
type Lead = { id: string; name: string; email: string; company: string; stage: Stage; score: number; phone?: string };
type Company = { id: string; name: string; sector: "Granjas" | "Agricultura" | "Hostelería" | "Servicios"; city: string; employees?: number };
type Activity = { id: string; type: "call" | "mail" | "meet"; who: string; note: string; when: string };

// ---- MOCK DATA ----
const seedLeads: Lead[] = [
  { id: "L1", name: "Ana Martín", email: "ana@granjasisidro.es", company: "Granja San Isidro", stage: "Nuevo", score: 88, phone: "+34 611 234 111" },
  { id: "L2", name: "Pedro Campos", email: "p.campos@agrocampo.coop", company: "AgroCampo Coop.", stage: "Calificado", score: 76, phone: "+34 622 345 222" },
  { id: "L3", name: "Sofía Rivas", email: "sofia@miradorhotel.es", company: "Hotel Mirador", stage: "Propuesta", score: 92, phone: "+34 633 456 333" },
  { id: "L4", name: "Luis Ortega", email: "l.ortega@limpiezapro.es", company: "LimpiezaPro", stage: "Negociación", score: 69, phone: "+34 644 567 444" },
];

const seedCompanies: Company[] = [
  { id: "C1", name: "Granja San Isidro", sector: "Granjas", city: "Ávila", employees: 18 },
  { id: "C2", name: "AgroCampo Coop.", sector: "Agricultura", city: "Burgos", employees: 42 },
  { id: "C3", name: "Hotel Mirador", sector: "Hostelería", city: "Salamanca", employees: 27 },
  { id: "C4", name: "LimpiezaPro", sector: "Servicios", city: "Segovia", employees: 33 },
];

const seedActivity: Activity[] = [
  { id: "A1", type: "call", who: "Hotel Mirador", note: "Interesados en motor reservas + PMS.", when: "hace 1 h" },
  { id: "A2", type: "mail", who: "AgroCampo", note: "Propuesta enviada: dron + analítica IA para riego.", when: "ayer" },
  { id: "A3", type: "meet", who: "Granja San Isidro", note: "Demo sensores y partes móviles confirmada.", when: "ayer" },
];

const revenueSeries = [
  { month: "Ene", mrr: 9.2, arpu: 38 },
  { month: "Feb", mrr: 11.4, arpu: 42 },
  { month: "Mar", mrr: 13.6, arpu: 46 },
  { month: "Abr", mrr: 15.1, arpu: 48 },
  { month: "May", mrr: 17.3, arpu: 50 },
  { month: "Jun", mrr: 19.5, arpu: 52 },
  { month: "Jul", mrr: 21.3, arpu: 55 },
];

// ---- TOASTS ----
const ToastCtx = createContext<any>(null);
function useToast(){ return useContext(ToastCtx); }
function ToastProvider({ children }:{ children: React.ReactNode }){
  const [toasts, setToasts] = useState<{id:number, text:string, type:'info'|'success'|'error'}[]>([]);
  const add = (text:string, type:'info'|'success'|'error'='info') => {
    const id = Date.now(); setToasts(t => [...t, { id, text, type }]); setTimeout(()=> setToasts(t => t.filter(x=> x.id!==id)), 3500);
  };
  return (
    <ToastCtx.Provider value={{ add }}>
      {children}
      <div className="fixed bottom-4 right-4 z-50 space-y-2">
        {toasts.map(t => (
          <div key={t.id} className={`rounded-xl px-3 py-2 shadow border text-sm ${t.type==='success'?'bg-emerald-50 border-emerald-200 text-emerald-800': t.type==='error'?'bg-rose-50 border-rose-200 text-rose-800':'bg-white border-slate-200 text-slate-700'}`}>{t.text}</div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}

// ---- AUTH (login con roles) ----
const AuthCtx = createContext<any>(null);
function useAuth(){ return useContext(AuthCtx); }
function AuthProvider({ children }:{ children: React.ReactNode }){
  const [user, setUser] = useState<{name:string, role:'Admin'|'Ventas'}|null>(()=> JSON.parse(localStorage.getItem('user')||'null'));
  const login = (name:string, role:'Admin'|'Ventas') => { const u={name, role}; setUser(u); localStorage.setItem('user', JSON.stringify(u)); };
  const logout = () => { setUser(null); localStorage.removeItem('user'); };
  return <AuthCtx.Provider value={{ user, login, logout }}>{children}</AuthCtx.Provider>;
}

function RequireAuth({ children, role }:{ children: React.ReactNode; role?: 'Admin'|'Ventas' }){
  const { user } = useAuth();
  if(!user) return <Navigate to="/login" replace/>;
  if(role && user.role!==role) return <Navigate to="/" replace/>;
  return <>{children}</>;
}

// ---- STORE ----
const StoreCtx = createContext<any>(null);
const useStore = () => useContext(StoreCtx);

function StoreProvider({ children }: { children: React.ReactNode }) {
  const [leads, setLeads] = useState<Lead[]>(() => JSON.parse(localStorage.getItem("leads") || "null") || seedLeads);
  const [companies, setCompanies] = useState<Company[]>(() => JSON.parse(localStorage.getItem("companies") || "null") || seedCompanies);
  const [activity, setActivity] = useState<Activity[]>(() => JSON.parse(localStorage.getItem("activity") || "null") || seedActivity);
  const [theme, setTheme] = useState<string>(() => localStorage.getItem("theme") || "light");

  useEffect(() => { localStorage.setItem("leads", JSON.stringify(leads)); }, [leads]);
  useEffect(() => { localStorage.setItem("companies", JSON.stringify(companies)); }, [companies]);
  useEffect(() => { localStorage.setItem("activity", JSON.stringify(activity)); }, [activity]);
  useEffect(() => {
    localStorage.setItem("theme", theme);
    const root = document.documentElement;
    if (theme === "dark") root.classList.add("dark"); else root.classList.remove("dark");
  }, [theme]);

  const moveLead = (id: string, to: Stage) => setLeads(ls => ls.map(l => l.id === id ? { ...l, stage: to } : l));
  const addLead = (payload: Omit<Lead, "id">) => setLeads(ls => [{ id: "L" + (Date.now()%1e6), ...payload }, ...ls]);
  const updateLead = (id: string, patch: Partial<Lead>) => setLeads(ls => ls.map(l => l.id === id ? { ...l, ...patch } : l));
  const deleteLead = (id: string) => setLeads(ls => ls.filter(l => l.id !== id));

  const addActivity = (a: Omit<Activity, "id">) => setActivity(xs => [{ id: "A" + (Date.now()%1e6), ...a }, ...xs]);

  return (
    <StoreCtx.Provider value={{ leads, companies, activity, addLead, updateLead, deleteLead, moveLead, addActivity, theme, setTheme }}>
      {children}
    </StoreCtx.Provider>
  );
}

// ---- UI HELPERS ----
const Badge = ({ children, tone = "slate" as "slate" | "green" | "sky" | "violet" | "amber" | "emerald" }) => {
  const tones: any = {
    slate: "border-slate-200 bg-white text-slate-700",
    green: "border-emerald-200 bg-emerald-50 text-emerald-700",
    sky: "border-sky-200 bg-sky-50 text-sky-700",
    violet: "border-violet-200 bg-violet-50 text-violet-700",
    amber: "border-amber-200 bg-amber-50 text-amber-700",
    emerald: "border-emerald-200 bg-emerald-50 text-emerald-700",
  };
  return <span className={`inline-flex items-center rounded-full border px-2 py-0.5 text-xs ${tones[tone]}`}>{children}</span>;
};

const StageBadge = ({ stage }: { stage: Stage }) => {
  const map: Record<Stage, any> = {
    "Nuevo": "sky",
    "Calificado": "violet",
    "Propuesta": "amber",
    "Negociación": "emerald",
    "En cierre": "emerald",
    "Ganado": "green",
    "Perdido": "slate",
  } as any;
  return <Badge tone={map[stage]}>{stage}</Badge>;
};

// ---- TOP & SIDEBAR ----
function Topbar() {
  const { theme, setTheme } = useStore();
  const { user, logout } = useAuth();
  const toast = useToast();
  return (
    <div className="sticky top-0 z-30 backdrop-blur bg-white/70 dark:bg-slate-900/70 border-b">
      <div className="max-w-[1400px] mx-auto px-4 py-3 flex items-center gap-3">
        <div className="flex items-center gap-2">
          <div className="relative h-9 w-9 rounded-xl overflow-hidden flex items-center justify-center" style={{ background: BRAND.primary }}>
            <img src={(window as any).__CRM_BRAND?.logo || BRAND.logo} alt="logo" className="h-full w-full object-cover" onError={(e:any)=>{e.currentTarget.style.display='none'}}/>
            <span className="absolute text-white font-bold">TC</span>
          </div>
          <div className="leading-tight">
            <div className="font-semibold text-slate-800 dark:text-slate-100">{(window as any).__CRM_BRAND?.name || BRAND.name}</div>
            <div className="text-xs text-slate-500">{(window as any).__CRM_BRAND?.tagline || BRAND.tagline}</div>
          </div>
        </div>
        <div className="ml-auto flex items-center gap-2">
          <Badge tone="emerald">{user?.role}</Badge>
          <button className="border rounded-lg px-3 py-1.5 text-sm hover:bg-slate-50 dark:hover:bg-slate-800" onClick={()=>toast.add('¡Demo reservada!', 'success')}>Reservar demo</button>
          <button className="rounded-lg px-3 py-1.5 text-sm text-white" style={{ background: BRAND.primary }} onClick={async ()=>{ await exportPDF(); }}>Ficha PDF</button>
          <button aria-label="theme" className="border rounded-lg p-2 hover:bg-slate-50 dark:hover:bg-slate-800" onClick={()=> setTheme(theme === 'dark' ? 'light' : 'dark') }>
            {theme === 'dark' ? <Sun className="h-4 w-4"/> : <Moon className="h-4 w-4"/>}
          </button>
          <button className="border rounded-lg p-2 hover:bg-slate-50 dark:hover:bg-slate-800" onClick={()=>{logout(); location.href='/login';}} title="Salir"><LogOut className="h-4 w-4"/></button>
        </div>
      </div>
    </div>
  );
}

function Sidebar() {
  const nav = [
    { to: "/", label: "Panel", icon: Home },
    { to: "/leads", label: "Leads", icon: Users },
    { to: "/oportunidades", label: "Oportunidades", icon: Briefcase },
    { to: "/empresas", label: "Empresas", icon: Building2 },
    { to: "/calendario", label: "Calendario", icon: Calendar },
    { to: "/ajustes", label: "Ajustes", icon: Settings, role: 'Admin' as const },
  ];
  const { user } = useAuth();
  return (
    <aside className="border-r bg-white/60 dark:bg-slate-900/60 backdrop-blur p-3 w-[230px] hidden lg:block">
      <div className="text-xs font-semibold text-slate-500 mb-2">Navegación</div>
      <nav className="grid gap-1">
        {nav.filter(i => !i.role || i.role===user?.role).map(i => (
          <NavLink key={i.to} to={i.to} end className={({isActive}) => `w-full flex items-center gap-3 px-3 py-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 ${isActive ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900' : 'text-slate-700 dark:text-slate-200'}`}>
            <i.icon className="h-4 w-4"/>
            <span className="text-sm">{i.label}</span>
          </NavLink>
        ))}
      </nav>
    </aside>
  );
}

// ---- DASHBOARD ----
function Dashboard() {
  const { leads, activity } = useStore();
  const kpis = useMemo(() => ([
    { label: "Leads", value: leads.length, delta: "+12%" },
    { label: "Oportunidades", value: leads.filter(l => ["Calificado","Propuesta","Negociación","En cierre"].includes(l.stage)).length, delta: "+8%" },
    { label: "MRR", value: "€21.3k", delta: "+7%" },
    { label: "Satisfacción", value: "4.8/5", delta: "+0.4" },
  ]), [leads]);

  const pieData = [
    { name: "Ganadas", value: leads.filter(l => l.stage === "Ganado").length },
    { name: "En curso", value: leads.filter(l => ["Nuevo","Calificado","Propuesta","Negociación","En cierre"].includes(l.stage)).length },
    { name: "Perdidas", value: leads.filter(l => l.stage === "Perdido").length },
  ];

  return (
    <div className="space-y-6">
      <div className="rounded-2xl p-4 border bg-gradient-to-br from-white to-slate-50 dark:from-slate-900 dark:to-slate-950">
        <div className="flex flex-col md:flex-row items-start md:items-center gap-4">
          <div className="flex-1">
            <h1 className="text-xl md:text-2xl font-semibold text-slate-900 dark:text-slate-100">CRM moderno con IA integrada</h1>
            <p className="text-slate-600 dark:text-slate-300 mt-1 text-sm">Centraliza leads, oportunidades y agenda. Sectores: <b>granjas</b>, <b>agricultura</b>, <b>hostelería</b> y <b>servicios</b>. Automatiza emails, prioriza con IA y visualiza métricas en tiempo real.</p>
            <div className="mt-3 flex items-center gap-2">
              <Badge>PWA</Badge>
              <Badge>RBAC</Badge>
              <Badge>API Ready</Badge>
              <Badge>On‑prem / Cloud</Badge>
            </div>
          </div>
          <div className="flex items-center gap-2 text-slate-600 dark:text-slate-300">
            <CheckCircle2 className="h-5 w-5 text-emerald-500" />
            <span className="text-sm">Listo para demo</span>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {kpis.map((k,i) => (
          <div key={i} className="rounded-2xl border bg-white dark:bg-slate-900 p-4">
            <div className="text-sm text-slate-500 dark:text-slate-400">{k.label}</div>
            <div className="text-2xl font-semibold mt-1 text-slate-900 dark:text-slate-100">{k.value}</div>
            <div className="text-xs text-emerald-600 mt-1">{k.delta} este mes</div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="rounded-2xl border bg-white dark:bg-slate-900 p-4 lg:col-span-2">
          <div className="text-sm text-slate-600 dark:text-slate-300 mb-2">Evolución MRR (€k)</div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={revenueSeries} margin={{ top: 10, right: 20, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="mrr" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor={BRAND.primary} stopOpacity={0.6} />
                    <stop offset="95%" stopColor={BRAND.primary} stopOpacity={0.05} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="month" />
                <YAxis />
                <Tooltip />
                <Area type="monotone" dataKey="mrr" stroke={BRAND.primary} fill="url(#mrr)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
        <div className="rounded-2xl border bg-white dark:bg-slate-900 p-4">
          <div className="text-sm text-slate-600 dark:text-slate-300 mb-2">Estado del pipeline</div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie dataKey="value" data={pieData} outerRadius={80} label>
                  {pieData.map((_, i) => (
                    <Cell key={i} fill={[BRAND.primary, BRAND.accent, "#ef4444"][i]} />
                  ))}
                </Pie>
                <Tooltip />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <ActivityFeed />
    </div>
  );
}

function ActivityFeed(){
  const { activity } = useStore();
  return (
    <div className="rounded-2xl border bg-white dark:bg-slate-900 p-4">
      <div className="text-sm font-medium mb-2 text-slate-700 dark:text-slate-200">Actividad reciente</div>
      <div className="space-y-3">
        {activity.map(a => (
          <div key={a.id} className="flex items-start gap-3">
            {a.type === 'call' ? <PhoneCall className="h-4 w-4 mt-1"/> : a.type === 'mail' ? <Mail className="h-4 w-4 mt-1"/> : <Calendar className="h-4 w-4 mt-1"/>}
            <div>
              <div className="text-sm font-medium text-slate-800 dark:text-slate-100">{a.who}</div>
              <div className="text-xs text-slate-600 dark:text-slate-300">{a.note}</div>
              <div className="text-xs text-slate-400">{a.when}</div>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

// ---- LEADS (tabla + modal + CRUD + CSV) ----
function Leads(){
  const { leads, addLead, updateLead, deleteLead } = useStore();
  const toast = useToast();
  const [q, setQ] = useState("");
  const [sortBy, setSortBy] = useState<keyof Lead>("name");
  const [asc, setAsc] = useState(true);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState<Omit<Lead, "id">>({ name: "", email: "", company: "", stage: "Nuevo", score: 70 });
  const fileRef = useRef<HTMLInputElement>(null);

  const filtered = useMemo(() => leads.filter(l => `${l.name} ${l.company} ${l.email}`.toLowerCase().includes(q.toLowerCase())), [leads, q]);
  const sorted = useMemo(() => [...filtered].sort((a,b) => {
    const va:any = a[sortBy]; const vb:any = b[sortBy];
    if (va < vb) return asc ? -1 : 1; if (va > vb) return asc ? 1 : -1; return 0;
  }), [filtered, sortBy, asc]);

  const submit = () => {
    if(!form.name || !form.email || !form.company) return toast.add("Completa nombre, email y empresa", 'error');
    addLead(form); setOpen(false); setForm({ name: "", email: "", company: "", stage: "Nuevo", score: 70}); toast.add("Lead creado", 'success');
  };

  const importCSV = async (file: File) => {
    const text = await file.text();
    const lines = text.split(/\r?\n/).filter(Boolean);
    // Cabeceras esperadas: name,email,company,stage,score,phone
    const [header, ...rows] = lines;
    if(!/name\s*,\s*email\s*,\s*company/i.test(header)) { toast.add('CSV inválido. Usa cabeceras name,email,company,stage,score,phone', 'error'); return; }
    let count=0;
    rows.forEach(r => {
      const cols = r.split(",").map(c=>c.trim());
      const [name,email,company,stage,score,phone] = cols;
      if(name && email && company){
        addLead({ name, email, company, stage: (stage as Stage)||'Nuevo', score: Number(score)||70, phone });
        count++;
      }
    });
    toast.add(`Importados ${count} leads`, 'success');
  };

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border bg-white dark:bg-slate-900 p-4">
        <div className="flex flex-col md:flex-row md:items-center gap-2">
          <div className="text-sm font-medium text-slate-700 dark:text-slate-200">Leads</div>
          <div className="flex items-center gap-2 md:ml-auto">
            <div className="relative">
              <Search className="h-4 w-4 absolute left-2 top-2 text-slate-400" />
              <input value={q} onChange={(e)=>setQ(e.target.value)} placeholder="Buscar lead..." className="pl-7 w-48 border rounded-lg px-3 py-1.5 text-sm bg-white dark:bg-slate-900"/>
            </div>
            <button className="border rounded-lg px-3 py-1.5 text-sm flex items-center gap-1" onClick={()=> setAsc(!asc)}>
              <SortAsc className="h-4 w-4"/> Orden
            </button>
            <button className="border rounded-lg px-3 py-1.5 text-sm flex items-center gap-1" onClick={()=> fileRef.current?.click()}>
              <Upload className="h-4 w-4"/> Importar CSV
            </button>
            <input ref={fileRef} type="file" accept=".csv" className="hidden" onChange={(e)=>{ const f=e.target.files?.[0]; if(f) importCSV(f); }}/>
            <button className="px-3 py-1.5 rounded-lg text-white text-sm flex items-center gap-1" style={{background: BRAND.accent}} onClick={()=> setOpen(true)}>
              <Plus className="h-4 w-4"/> Nuevo
            </button>
          </div>
        </div>
        <div className="overflow-x-auto mt-3">
          <table className="min-w-full text-sm">
            <thead>
              <tr className="text-left text-slate-500">
                {(["name","company","stage","score","email","phone"] as (keyof Lead)[]).map(col => (
                  <th key={col} className="py-2 cursor-pointer select-none" onClick={()=>{setSortBy(col); setAsc(prev => col===sortBy? !prev : true);}}>
                    {col === 'name' ? 'Lead' : col==='company'?'Empresa': col==='stage'?'Estado': col==='score'?'Score': col==='email'?'Email':'Teléfono'}
                  </th>
                ))}
                <th>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {sorted.map(l => (
                <tr key={l.id} className="border-t">
                  <td className="py-3 font-medium text-slate-800 dark:text-slate-100">{l.name}</td>
                  <td>{l.company}</td>
                  <td><StageBadge stage={l.stage}/></td>
                  <td>{l.score}</td>
                  <td className="text-xs text-slate-500">{l.email}</td>
                  <td className="text-xs text-slate-500">{l.phone || "—"}</td>
                  <td className="space-x-2">
                    <button className="border rounded-lg px-2 py-1 text-xs" onClick={()=> {updateLead(l.id, { stage: nextStage(l.stage) }); useToast().add('Lead avanzado', 'success');}}><MoveRight className="inline h-3 w-3 mr-1"/> Avanzar</button>
                    <button className="border rounded-lg px-2 py-1 text-xs" onClick={()=> {deleteLead(l.id); useToast().add('Lead eliminado', 'success');}}><Trash2 className="inline h-3 w-3 mr-1"/> Borrar</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal nuevo lead */}
      {open && (
        <div className="fixed inset-0 z-40 bg-black/30 grid place-items-center p-4" onClick={()=> setOpen(false)}>
          <div className="w-full max-w-lg rounded-2xl border bg-white dark:bg-slate-900 p-4" onClick={(e)=>e.stopPropagation()}>
            <div className="text-sm font-medium mb-2">Nuevo lead</div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
              <input className="border rounded-lg px-3 py-1.5 text-sm" placeholder="Nombre" value={form.name} onChange={(e)=>setForm({...form, name: e.target.value})}/>
              <input className="border rounded-lg px-3 py-1.5 text-sm" placeholder="Email" value={form.email} onChange={(e)=>setForm({...form, email: e.target.value})}/>
              <input className="border rounded-lg px-3 py-1.5 text-sm" placeholder="Empresa" value={form.company} onChange={(e)=>setForm({...form, company: e.target.value})}/>
              <input className="border rounded-lg px-3 py-1.5 text-sm" placeholder="Teléfono (opcional)" value={form.phone||""} onChange={(e)=>setForm({...form, phone: e.target.value})}/>
              <select className="border rounded-lg px-3 py-1.5 text-sm" value={form.stage} onChange={(e)=>setForm({...form, stage: e.target.value as Stage})}>
                {(["Nuevo","Calificado","Propuesta","Negociación","En cierre","Ganado","Perdido"] as Stage[]).map(s => <option key={s}>{s}</option>)}
              </select>
              <input type="number" min={0} max={100} className="border rounded-lg px-3 py-1.5 text-sm" placeholder="Score" value={form.score} onChange={(e)=>setForm({...form, score: Number(e.target.value)})}/>
            </div>
            <div className="mt-3 flex justify-end gap-2">
              <button className="border rounded-lg px-3 py-1.5 text-sm" onClick={()=> setOpen(false)}>Cancelar</button>
              <button className="px-3 py-1.5 rounded-lg text-white text-sm" style={{background: BRAND.accent}} onClick={submit}>Guardar</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

const ordered: Stage[] = ["Nuevo","Calificado","Propuesta","Negociación","En cierre","Ganado","Perdido"];
function nextStage(s: Stage): Stage { const i = ordered.indexOf(s); return ordered[Math.min(i+1, ordered.length-1)]; }

// ---- OPORTUNIDADES (Kanban) ----
function Opportunities(){
  const { leads, moveLead } = useStore();
  const toast = useToast();
  const grouped = useMemo(() => {
    const g: Record<Stage, Lead[]> = { "Nuevo":[], "Calificado":[], "Propuesta":[], "Negociación":[], "En cierre":[], "Ganado":[], "Perdido":[] };
    leads.forEach(l => g[l.stage].push(l));
    return g;
  }, [leads]);

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-7 gap-4">
      {ordered.map(stage => (
        <div key={stage} className="rounded-2xl border bg-white dark:bg-slate-900 p-3"
             onDragOver={(e)=>e.preventDefault()}
             onDrop={(e)=> { const id = e.dataTransfer.getData('text/plain'); moveLead(id, stage); toast.add(`Movido a ${stage}`, 'success'); }}>
          <div className="flex items-center justify-between mb-2">
            <div className="text-sm font-medium">{stage}</div>
            <Badge>{grouped[stage].length}</Badge>
          </div>
          <div className="grid gap-2 min-h-[120px]">
            {grouped[stage].map(l => (
              <div key={l.id} draggable onDragStart={(e)=> e.dataTransfer.setData('text/plain', l.id)} className="p-3 rounded-xl border bg-white dark:bg-slate-800 hover:shadow-sm transition">
                <div className="text-sm font-medium">{l.company}</div>
                <div className="text-xs text-slate-500">{l.name} • {l.email}</div>
                <div className="text-xs text-slate-500 mt-1">Score {l.score}</div>
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

// ---- COMPANIES ----
function Companies(){
  const { companies } = useStore();
  const [q, setQ] = useState("");
  const list = useMemo(()=> companies.filter(c => `${c.name} ${c.sector} ${c.city}`.toLowerCase().includes(q.toLowerCase())), [companies, q]);
  return (
    <div className="rounded-2xl border bg-white dark:bg-slate-900 p-4">
      <div className="flex items-center gap-2 mb-3">
        <div className="text-sm font-medium">Empresas</div>
        <div className="ml-auto relative">
          <Search className="h-4 w-4 absolute left-2 top-2 text-slate-400" />
          <input value={q} onChange={(e)=>setQ(e.target.value)} placeholder="Buscar empresa..." className="pl-7 w-48 border rounded-lg px-3 py-1.5 text-sm bg-white dark:bg-slate-900"/>
        </div>
      </div>
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {list.map(c => (
          <div key={c.id} className="rounded-xl border p-3 bg-white dark:bg-slate-800">
            <div className="font-medium">{c.name}</div>
            <div className="text-xs text-slate-500">{c.city} • {c.sector}</div>
            <div className="text-xs text-slate-500 mt-1">{c.employees || 0} empleados</div>
          </div>
        ))}
      </div>
    </div>
  )
}

// ---- CALENDAR ----
function CalendarView(){
  const events = [
    { date: '2025-09-20', title: 'Demo Granja San Isidro', place: 'Stand B12' },
    { date: '2025-09-21', title: 'Reunión AgroCampo', place: 'Sala 2' },
    { date: '2025-09-22', title: 'Presentación Hotel Mirador', place: 'Auditorio' },
  ];
  return (
    <div className="rounded-2xl border bg-white dark:bg-slate-900 p-4">
      <div className="text-sm font-medium mb-2">Agenda</div>
      <table className="min-w-full text-sm">
        <thead>
          <tr className="text-left text-slate-500">
            <th className="py-2">Fecha</th>
            <th>Título</th>
            <th>Ubicación</th>
          </tr>
        </thead>
        <tbody>
          {events.map(e => (
            <tr key={e.date+e.title} className="border-t">
              <td className="py-2">{e.date}</td>
              <td>{e.title}</td>
              <td>{e.place}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// ---- SETTINGS + Export PDF ----
function SettingsView(){
  const { theme, setTheme } = useStore();
  const toast = useToast();
  const [name, setName] = useState((window as any).__CRM_BRAND?.name || BRAND.name);
  const [tag, setTag] = useState((window as any).__CRM_BRAND?.tagline || BRAND.tagline);
  const [primary, setPrimary] = useState(BRAND.primary);
  const [accent, setAccent] = useState(BRAND.accent);
  return (
    <div className="grid gap-4">
      <div className="rounded-2xl border bg-white dark:bg-slate-900 p-4">
        <div className="text-sm font-medium mb-2">Marca</div>
        <div className="grid md:grid-cols-2 gap-2">
          <input className="border rounded-lg px-3 py-1.5 text-sm" value={name} onChange={(e)=>setName(e.target.value)} />
          <input className="border rounded-lg px-3 py-1.5 text-sm" value={tag} onChange={(e)=>setTag(e.target.value)} />
          <input className="border rounded-lg px-3 py-1.5 text-sm" type="color" value={primary} onChange={(e)=>setPrimary(e.target.value)} />
          <input className="border rounded-lg px-3 py-1.5 text-sm" type="color" value={accent} onChange={(e)=>setAccent(e.target.value)} />
        </div>
        <div className="mt-3 flex gap-2">
          <button className="border rounded-lg px-3 py-1.5 text-sm" onClick={()=>{
            (window as any).__CRM_BRAND = { name, tagline: tag, primary, accent, logo: (window as any).__CRM_BRAND?.logo || BRAND.logo };
            location.reload();
          }}>Aplicar</button>
          <button className="border rounded-lg px-3 py-1.5 text-sm" onClick={()=> setTheme(theme === 'dark' ? 'light' : 'dark')}>{theme==='dark'? 'Tema claro' : 'Tema oscuro'}</button>
          <button className="rounded-lg px-3 py-1.5 text-white text-sm" style={{background: BRAND.primary}} onClick={async ()=>{
            const ok = await exportPDF(); if(!ok) toast.add('Instala jsPDF: npm i jspdf', 'info');
          }}><Download className="inline h-4 w-4 mr-1"/> Exportar ficha PDF</button>
        </div>
      </div>

      <div className="rounded-2xl border bg-white dark:bg-slate-900 p-4">
        <div className="text-sm font-medium mb-2">Roles y acceso</div>
        <p className="text-sm text-slate-600 dark:text-slate-300">La sección de Ajustes solo es visible para <b>Admin</b>. Ventas puede operar Leads y Oportunidades.</p>
      </div>
    </div>
  );
}

async function exportPDF(){
  try {
    const { jsPDF } = await import('jspdf');
    const doc = new jsPDF();
    doc.setFontSize(16); doc.text('TryCompany — CRM Demo', 14, 20);
    doc.setFontSize(11); doc.text('Sectores: granjas, agricultura, hostelería y servicios', 14, 28);
    doc.setDrawColor(14,165,233); doc.line(14, 30, 196, 30);
    doc.text('KPIs', 14, 40);
    doc.text('- Leads: 512', 14, 48);
    doc.text('- Oportunidades: 160', 14, 56);
    doc.text('- MRR: €21.3k', 14, 64);
    doc.text('- Satisfacción: 4.8/5', 14, 72);
    doc.text('Pipeline (muestra):', 14, 86);
    doc.text('• Nuevo → Calificado → Propuesta → Negociación → En cierre', 14, 94);
    doc.text('• Ganado / Perdido', 14, 102);
    doc.text('trycompany.example/demo', 14, 120);
    doc.save('TryCompany_CRM_Ficha.pdf');
    return true;
  } catch (e) {
    console.warn('jsPDF no instalado');
    return false;
  }
}

// ---- LOGIN ----
function Login(){
  const { login } = useAuth();
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [role, setRole] = useState<'Admin'|'Ventas'>('Ventas');
  return (
    <div className="min-h-screen grid place-items-center bg-slate-50 dark:bg-slate-950 p-4">
      <div className="w-full max-w-sm rounded-2xl border bg-white dark:bg-slate-900 p-6">
        <div className="flex items-center gap-2 mb-4">
          <div className="h-9 w-9 rounded-xl overflow-hidden flex items-center justify-center" style={{background: BRAND.primary}}>
            <img src={(window as any).__CRM_BRAND?.logo || BRAND.logo} className="h-full w-full object-cover"/>
          </div>
          <div>
            <div className="font-semibold">TryCompany CRM</div>
            <div className="text-xs text-slate-500">Acceso demo</div>
          </div>
        </div>
        <div className="grid gap-2 mb-3">
          <input className="border rounded-lg px-3 py-1.5 text-sm" placeholder="Tu nombre" value={name} onChange={e=>setName(e.target.value)} />
          <select className="border rounded-lg px-3 py-1.5 text-sm" value={role} onChange={e=>setRole(e.target.value as any)}>
            <option value="Ventas">Ventas</option>
            <option value="Admin">Admin</option>
          </select>
        </div>
        <button className="w-full rounded-lg px-3 py-2 text-white text-sm" style={{background: BRAND.primary}} onClick={()=>{ if(!name) return alert('Pon tu nombre'); login(name, role); navigate('/'); }}>Entrar</button>
        <div className="text-[11px] text-slate-500 mt-3">Consejo: entra como <b>Admin</b> para ver Ajustes.</div>
      </div>
    </div>
  );
}

// ---- LAYOUT ----
function Shell({ children }: { children: React.ReactNode }){
  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950">
      <Topbar />
      <div className="mx-auto max-w-[1400px] px-4 py-6 grid grid-cols-1 lg:grid-cols-[230px,1fr] gap-6">
        <Sidebar />
        <main className="space-y-6">{children}</main>
      </div>
      <footer className="text-xs text-slate-500 dark:text-slate-400 py-6 text-center">
        © {new Date().getFullYear()} TryCompany · CRM PRO ++ · React + Tailwind · PWA
      </footer>
    </div>
  );
}

// ---- APP ----
export default function App(){
  return (
    <BrowserRouter>
      <ToastProvider>
        <AuthProvider>
          <StoreProvider>
            <Routes>
              <Route path="/login" element={<Login/>} />
              <Route path="/" element={<RequireAuth><Shell><Dashboard/></Shell></RequireAuth>} />
              <Route path="/leads" element={<RequireAuth><Shell><Leads/></Shell></RequireAuth>} />
              <Route path="/oportunidades" element={<RequireAuth><Shell><Opportunities/></Shell></RequireAuth>} />
              <Route path="/empresas" element={<RequireAuth><Shell><Companies/></Shell></RequireAuth>} />
              <Route path="/calendario" element={<RequireAuth><Shell><CalendarView/></Shell></RequireAuth>} />
              <Route path="/ajustes" element={<RequireAuth role='Admin'><Shell><SettingsView/></Shell></RequireAuth>} />
            </Routes>
          </StoreProvider>
        </AuthProvider>
      </ToastProvider>
    </BrowserRouter>
  );
}
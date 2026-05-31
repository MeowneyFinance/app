"use client";

import { useState, useEffect, useRef, useCallback, useMemo, type ReactNode } from "react";
import type { Session } from "@supabase/supabase-js";
import { AreaChart, Area, PieChart, Pie, Cell, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";
import { createClient } from "@/lib/supabase/client";
import { type Tx, type Goal, type TxType, loadUserData, addTransaction, removeTransaction, addGoal, setGoalCurrent, addAchievement, saveXp } from "@/lib/meowney/db";
import {
  type LucideIcon,
  Home, Receipt, Target, Trophy, MessageCircle,
  Banknote, Laptop, TrendingUp, TrendingDown, Gift, Utensils, Car, Gamepad2, HeartPulse, GraduationCap, Repeat, Shirt, PawPrint, Package, Tag,
  Star, Flame, Tags, Gem, Medal, PiggyBank,
  BarChart3, PieChart as PieChartIcon, Clock, Zap, Plus, Send, Trash2, ChevronLeft, ChevronRight, Power, Check, CheckCircle2, XCircle, Info, PartyPopper, Sparkles, X,
  Plane, ShieldCheck, BookOpen, Palmtree, PencilLine,
} from "lucide-react";

// ─── THEME (refinado: escala de elevação + tons quentes) ───
const C = {
  bg:        "#050403",
  surface:   "#100E0B",
  surface2:  "#19150F",
  surface3:  "#221C15",
  card:      "#19150F",
  border:    "#2E2820",
  borderSoft:"#241F19",
  muted:     "#7C6E60",
  mutedLt:   "#B7AB9E",
  accent:    "#FBB13C",
  accent600: "#E89A2B",
  accentDim: "#C4892E",
  accentGlow:"rgba(251,177,60,.22)",
  text:      "#F7F2EA",
  textDim:   "#B7AB9E",
  green:     "#4ECBA0",
  red:       "#F0726B",
  purple:    "#A87DC2",
  blue:      "#5B9BD5",
};

const DISPLAY = "'Space Grotesk','Inter',system-ui,sans-serif";
const numStyle: React.CSSProperties = { fontVariantNumeric: "tabular-nums" };
const FONTS = "@import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800;900&family=Space+Grotesk:wght@500;600;700&display=swap');";

// ─── TYPES (Tx, Goal, TxType vêm de lib/meowney/db) ───
type Category = { id: string; name: string; icon: LucideIcon; color: string };
type ChatMsg = { role: "user" | "assistant"; text: string };
type ToastType = "success" | "error" | "info";
type Expression = "happy" | "wink" | "surprised";

// ─── CATEGORIES ───
const CATEGORIES: Record<TxType, Category[]> = {
  income: [
    { id: "salario",      name: "Salário",       icon: Banknote,   color: C.green  },
    { id: "freelance",    name: "Freelance",      icon: Laptop,     color: "#34d399"},
    { id: "investimentos",name: "Investimentos",  icon: TrendingUp, color: C.blue  },
    { id: "outros_r",     name: "Outros",         icon: Gift,       color: C.muted },
  ],
  expense: [
    { id: "alimentacao",  name: "Alimentação",    icon: Utensils,      color: C.accent },
    { id: "transporte",   name: "Transporte",     icon: Car,           color: C.purple },
    { id: "moradia",      name: "Moradia",        icon: Home,          color: C.blue   },
    { id: "lazer",        name: "Lazer",          icon: Gamepad2,      color: "#ec4899"},
    { id: "saude",        name: "Saúde",          icon: HeartPulse,    color: C.red    },
    { id: "educacao",     name: "Educação",       icon: GraduationCap, color: "#0ea5e9"},
    { id: "assinaturas",  name: "Assinaturas",    icon: Repeat,        color: "#a855f7"},
    { id: "vestuario",    name: "Vestuário",      icon: Shirt,         color: "#f43f5e"},
    { id: "pets",         name: "Pets",           icon: PawPrint,      color: "#22d3ee"},
    { id: "outros_d",     name: "Outros",         icon: Package,       color: C.muted  },
  ],
};
const ALL_CATS: Category[] = [...CATEGORIES.income, ...CATEGORIES.expense];
const findCat = (id: string): Category => ALL_CATS.find((c) => c.id === id) || { id, name: id, icon: Tag, color: C.muted };

const ACHIEVEMENTS: { id: string; name: string; desc: string; Icon: LucideIcon; xp: number }[] = [
  { id: "first_transaction", name: "Primeiro Passo",     desc: "Registre sua primeira transação", Icon: PawPrint,      xp: 50  },
  { id: "budget_master",     name: "Mestre do Orçamento", desc: "Registre 10 transações",          Icon: Trophy,        xp: 100 },
  { id: "saver",             name: "Poupador Felino",    desc: "Economize R$500 em um mês",       Icon: PiggyBank,     xp: 200 },
  { id: "goal_setter",       name: "Sonhador",           desc: "Crie sua primeira meta",          Icon: Star,          xp: 75  },
  { id: "goal_achieved",     name: "Conquistador",       desc: "Complete uma meta financeira",    Icon: Target,        xp: 300 },
  { id: "streak_7",          name: "7 Dias Seguidos",    desc: "Use o app por 7 dias seguidos",  Icon: Flame,         xp: 150 },
  { id: "chat_curious",      name: "Curioso",            desc: "Faça 5 perguntas ao Meowney",    Icon: MessageCircle, xp: 80  },
  { id: "categorizer",       name: "Organizador",        desc: "Use 5 categorias diferentes",    Icon: Tags,          xp: 120 },
  { id: "big_saver",         name: "Cofre de Ouro",      desc: "Economize R$2.000 total",        Icon: Gem,           xp: 500 },
  { id: "transaction_50",    name: "Veterano",           desc: "Registre 50 transações",         Icon: Medal,         xp: 250 },
];

const LEVELS = [
  { level: 1, name: "Gatinho Curioso",    minXp: 0,    maxXp: 100  },
  { level: 2, name: "Filhote Esperto",    minXp: 100,  maxXp: 300  },
  { level: 3, name: "Gato Prudente",      minXp: 300,  maxXp: 600  },
  { level: 4, name: "Gato Sábio",         minXp: 600,  maxXp: 1000 },
  { level: 5, name: "Mestre Felino",      minXp: 1000, maxXp: 1500 },
  { level: 6, name: "Guardião Dourado",   minXp: 1500, maxXp: 2200 },
  { level: 7, name: "Lenda Financeira",   minXp: 2200, maxXp: 3000 },
  { level: 8, name: "Imperador Meowney",  minXp: 3000, maxXp: Infinity },
];
const getLevel = (xp: number) => LEVELS.find((l) => xp >= l.minXp && xp < l.maxXp) || LEVELS[LEVELS.length - 1];

// Missões repensadas: foco em consciência e poupança (não em gastar)
const MISSIONS: { id: string; name: string; xp: number; Icon: LucideIcon }[] = [
  { id: "m1", name: "Registre seus gastos do dia", xp: 20, Icon: PencilLine },
  { id: "m2", name: "Adicione uma receita",         xp: 20, Icon: Banknote },
  { id: "m3", name: "Converse com o Meowney",       xp: 15, Icon: MessageCircle },
  { id: "m4", name: "Guarde dinheiro numa meta",    xp: 25, Icon: PiggyBank },
];

// Ícones disponíveis para metas (escolhidos pelo usuário)
const GOAL_ICONS: Record<string, LucideIcon> = {
  target: Target, shield: ShieldCheck, plane: Plane, home: Home, car: Car,
  laptop: Laptop, book: BookOpen, grad: GraduationCap, ring: Gem, beach: Palmtree,
};
const goalIcon = (key: string): LucideIcon => GOAL_ICONS[key] || Target;

const today = new Date();

// ─── DADOS DE DEMO (somente preview em dev: ?demo=1) ───
const DEMO_GOALS: Goal[] = [
  { id:"g1", name:"Fundo de Emergência", target:15000, current:8750, icon:"shield", color:C.green },
  { id:"g2", name:"Viagem ao Japão",     target:12000, current:3200, icon:"plane",  color:C.blue  },
  { id:"g3", name:"MacBook Pro",         target:8000,  current:6400, icon:"laptop", color:C.purple },
];
const demoTransactions = (): Tx[] => {
  const out: Tx[] = [];
  [0,1,2,3,4,5].forEach((mOff)=>{
    const m=new Date(today.getFullYear(), today.getMonth()-mOff, 1);
    out.push({ id:`d${mOff}a`, type:"income", category:"salario", amount:5500, description:"Salário mensal", date:new Date(m.getFullYear(),m.getMonth(),5).toISOString().slice(0,10) });
    ["alimentacao","transporte","moradia","lazer","saude","assinaturas"].forEach((cat,i)=>{
      out.push({ id:`d${mOff}e${i}`, type:"expense", category:cat, amount:[850,350,1500,300,200,120][i], description:findCat(cat).name, date:new Date(m.getFullYear(),m.getMonth(),3+i*3).toISOString().slice(0,10) });
    });
  });
  return out;
};

// ─── HELPERS ───
const fmt = (v: number) => new Intl.NumberFormat("pt-BR",{style:"currency",currency:"BRL"}).format(v);
const fmtDate = (d: string) => new Date(d+"T12:00:00").toLocaleDateString("pt-BR",{day:"2-digit",month:"short"});

const traduzErroAuth = (msg: string): string => {
  const m = msg.toLowerCase();
  if (m.includes("invalid login credentials")) return "E-mail ou senha incorretos.";
  if (m.includes("user already registered") || m.includes("already been registered")) return "Este e-mail já está cadastrado.";
  if (m.includes("email not confirmed")) return "Confirme seu e-mail antes de entrar.";
  if (m.includes("password should be at least")) return "Senha muito curta (mín. 6).";
  if (m.includes("unable to validate email")) return "E-mail inválido.";
  if (m.includes("for security purposes")) return "Aguarde alguns segundos antes de tentar de novo.";
  if (m.includes("email rate limit") || m.includes("rate limit")) return "Limite de e-mails atingido. Aguarde ~1h ou desative a confirmação de e-mail no Supabase.";
  if (m.includes("signups not allowed") || m.includes("signup is disabled")) return "Cadastro desativado no momento.";
  return msg;
};

// ─── CAT MASCOT (Olhão Chibi — expressivo, com expressões) ───
const CatMascot = ({ size=60, expression="happy" }: { size?: number; expression?: Expression }) => (
  <svg viewBox="0 0 200 180" width={size} height={size*0.9} aria-hidden="true">
    <path d="M34,34 L66,66 Q100,58 134,66 L166,34 L160,80 Q166,124 132,142 Q100,154 68,142 Q34,124 40,80 Z" fill={C.text}/>
    <path d="M44,42 L64,64 L50,64 Z" fill={C.accent}/>
    <path d="M156,42 L136,64 L150,64 Z" fill={C.accent}/>
    <g stroke={C.textDim} strokeWidth="2.5" strokeLinecap="round" opacity="0.45">
      <line x1="22" y1="100" x2="46" y2="103"/>
      <line x1="178" y1="100" x2="154" y2="103"/>
    </g>
    {expression==="wink" ? (
      <>
        <ellipse cx="76" cy="92" rx="17" ry="21" fill="#16120c"/>
        <circle cx="82" cy="84" r="5.5" fill="#fff"/>
        <path d="M108,93 Q124,82 140,93" fill="none" stroke="#16120c" strokeWidth="6" strokeLinecap="round"/>
      </>
    ) : expression==="surprised" ? (
      <>
        <circle cx="76" cy="90" r="19" fill="#16120c"/>
        <circle cx="124" cy="90" r="19" fill="#16120c"/>
        <circle cx="83" cy="83" r="5.5" fill="#fff"/>
        <circle cx="131" cy="83" r="5.5" fill="#fff"/>
      </>
    ) : (
      <>
        <ellipse cx="76" cy="92" rx="17" ry="21" fill="#16120c"/>
        <ellipse cx="124" cy="92" rx="17" ry="21" fill="#16120c"/>
        <circle cx="82" cy="85" r="5.5" fill="#fff"/>
        <circle cx="130" cy="85" r="5.5" fill="#fff"/>
        <circle cx="72" cy="99" r="2.4" fill="#fff" opacity="0.7"/>
        <circle cx="120" cy="99" r="2.4" fill="#fff" opacity="0.7"/>
      </>
    )}
    <path d="M95,116 L105,116 L100,122 Z" fill="#E07090"/>
    {expression==="surprised"
      ? <ellipse cx="100" cy="131" rx="5" ry="6" fill="#16120c"/>
      : <path d="M88,126 Q100,137 112,126" fill="none" stroke="#16120c" strokeWidth="3.5" strokeLinecap="round"/>}
  </svg>
);

// ─── BOTTOM SHEET MODAL ───
const Sheet = ({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) => {
  if (!open) return null;
  return (
    <div style={{ position:"fixed", inset:0, zIndex:500, display:"flex", flexDirection:"column", justifyContent:"flex-end" }} onClick={onClose}>
      <div style={{ position:"absolute", inset:0, background:"rgba(3,3,1,0.78)", backdropFilter:"blur(2px)" }}/>
      <div onClick={e=>e.stopPropagation()} style={{
        position:"relative", background:C.card, borderRadius:"24px 24px 0 0",
        border:`1px solid ${C.border}`, borderBottom:"none",
        maxHeight:"88vh", overflowY:"auto", padding:"0 0 32px", boxShadow:"0 -20px 60px -20px rgba(0,0,0,0.7)",
      }}>
        <div style={{ width:38, height:4, borderRadius:2, background:C.border, margin:"12px auto 0" }}/>
        <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", padding:"16px 20px 12px" }}>
          <span style={{ fontSize:17, fontWeight:700, color:C.text, fontFamily:DISPLAY }}>{title}</span>
          <button onClick={onClose} style={{ background:"none", border:"none", color:C.muted, cursor:"pointer", display:"flex", padding:4 }}><X size={20}/></button>
        </div>
        <div style={{ padding:"0 20px" }}>{children}</div>
      </div>
    </div>
  );
};

// ─── TOAST ───
const Toast = ({ message, type="success", onClose }: { message: string; type?: ToastType; onClose: () => void }) => {
  useEffect(()=>{ const t=setTimeout(onClose,3000); return ()=>clearTimeout(t); },[onClose]);
  const Icon = type==="success"?CheckCircle2 : type==="error"?XCircle : Info;
  return (
    <div style={{ position:"fixed", top:60, left:"50%", transform:"translateX(-50%)", zIndex:600,
      padding:"10px 18px", borderRadius:12, display:"flex", alignItems:"center", gap:7,
      background: type==="success"?C.green : type==="error"?C.red : C.accent,
      color:"#0c0a08", fontWeight:700, fontSize:13, whiteSpace:"nowrap",
      boxShadow:"0 8px 28px -6px rgba(0,0,0,0.6)" }}>
      <Icon size={16}/> {message}
    </div>
  );
};

// ─── EMPTY STATE ───
const EmptyState = ({ title, subtitle, expression="surprised" }: { title: string; subtitle?: string; expression?: Expression }) => (
  <div style={{ textAlign:"center", padding:"28px 12px" }}>
    <div style={{ opacity:0.95 }}><CatMascot size={66} expression={expression}/></div>
    <p style={{ margin:"12px 0 4px", fontSize:14, fontWeight:700, color:C.text }}>{title}</p>
    {subtitle && <p style={{ margin:0, fontSize:12.5, color:C.muted, lineHeight:1.5 }}>{subtitle}</p>}
  </div>
);

// Cabeçalho de seção com ícone
const SectionTitle = ({ icon: Icon, children }: { icon: LucideIcon; children: ReactNode }) => (
  <p style={{ margin:0, fontSize:14, fontWeight:700, display:"flex", alignItems:"center", gap:7 }}>
    <Icon size={16} color={C.accent}/> {children}
  </p>
);

// ─── STYLES ───
const inputStyle: React.CSSProperties = {
  width:"100%", padding:"13px 14px", borderRadius:12,
  border:`1.5px solid ${C.border}`, background:C.surface,
  color:C.text, fontSize:15, fontFamily:"inherit",
  outline:"none", boxSizing:"border-box", transition:"border-color .18s, box-shadow .18s",
};
const btnPrimary: React.CSSProperties = {
  background:`linear-gradient(180deg, ${C.accent}, ${C.accent600})`, color:"#1b1300", border:"none",
  borderRadius:14, padding:"13px 20px", fontWeight:700, fontSize:15, cursor:"pointer", fontFamily:"inherit", width:"100%",
  boxShadow:`0 8px 30px -8px ${C.accentGlow}`,
  display:"flex", alignItems:"center", justifyContent:"center", gap:8,
};
const btnSecondary: React.CSSProperties = {
  background:"transparent", color:C.textDim, border:`1.5px solid ${C.border}`, borderRadius:10,
  padding:"8px 14px", fontSize:13, cursor:"pointer", fontFamily:"inherit",
};

// ═══════════════════════════════════════════════
// MAIN APP
// ═══════════════════════════════════════════════
export default function Meowney() {
  const supabase = useMemo(() => createClient(), []);

  const [session, setSession] = useState<Session | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [authSubmitting, setAuthSubmitting] = useState(false);
  const [authMode, setAuthMode] = useState<"login" | "register">("login");
  const [authForm, setAuthForm] = useState({ name:"", email:"", password:"" });
  const [authError, setAuthError] = useState("");
  const [authNotice, setAuthNotice] = useState("");

  const [demoMode, setDemoMode] = useState<"" | "full" | "empty">("");

  const isLoggedIn = !!session || demoMode !== "";
  const currentUser = demoMode !== ""
    ? { name: "Miguel", email: "demo@meowney.app" }
    : session?.user
      ? { name: (session.user.user_metadata?.name as string) || "Usuário", email: session.user.email }
      : null;

  const [page, setPage] = useState("dashboard");
  const [transactions, setTransactions] = useState<Tx[]>([]);
  const [goals, setGoals] = useState<Goal[]>([]);
  const [xp, setXp] = useState(0);
  const [unlockedAch, setUnlockedAch] = useState<string[]>([]);
  const [missionsCompleted] = useState<string[]>([]);
  const [streak] = useState(0);
  const [dataLoading, setDataLoading] = useState(false);
  const loadedRef = useRef(false);
  const dbReady = !demoMode && !!session?.user;

  const [showAddTx, setShowAddTx] = useState(false);
  const [showAddGoal, setShowAddGoal] = useState(false);
  const [achPopup, setAchPopup] = useState<typeof ACHIEVEMENTS[number] | null>(null);
  const [toast, setToast] = useState<{ message: string; type: ToastType } | null>(null);

  const [txForm, setTxForm] = useState<{ type: TxType; category: string; amount: string; description: string; date: string }>({ type:"expense", category:"", amount:"", description:"", date:today.toISOString().slice(0,10) });
  const [goalForm, setGoalForm] = useState({ name:"", target:"", current:"0", icon:"target", color:C.green });
  const [filters, setFilters] = useState({ type:"all", category:"all", month:today.getMonth(), year:today.getFullYear() });

  const [chatMessages, setChatMessages] = useState<ChatMsg[]>([
    { role:"assistant", text:"Olá! 😸 Sou o Meowney, seu mentor financeiro felino! Pergunte qualquer coisa sobre suas finanças — estou aqui pra te ajudar!" }
  ]);
  const [chatInput, setChatInput] = useState("");
  const [chatLoading, setChatLoading] = useState(false);
  const chatEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => { setSession(data.session); setAuthLoading(false); });
    const { data: sub } = supabase.auth.onAuthStateChange((_event, s) => setSession(s));
    return () => sub.subscription.unsubscribe();
  }, [supabase]);

  useEffect(() => {
    if (process.env.NODE_ENV === "production") return;
    const d = new URLSearchParams(window.location.search).get("demo");
    if (d === "1" || d === "full") {
      setDemoMode("full");
      setTransactions(demoTransactions());
      setGoals(DEMO_GOALS);
      setXp(425);
      setUnlockedAch(["first_transaction", "goal_setter", "chat_curious"]);
    } else if (d === "empty") {
      setDemoMode("empty");
    }
  }, []);

  // Carrega os dados do usuário do Supabase ao logar (modo real)
  useEffect(() => {
    if (demoMode || !session?.user) return;
    const userId = session.user.id;
    let cancelled = false;
    setDataLoading(true);
    loadUserData(supabase, userId)
      .then((d) => {
        if (cancelled) return;
        setTransactions(d.transactions);
        setGoals(d.goals);
        setXp(d.xp);
        setUnlockedAch(d.achievements);
        loadedRef.current = true;
        setDataLoading(false);
      })
      .catch(() => { if (!cancelled) setDataLoading(false); });
    return () => { cancelled = true; };
  }, [session, demoMode, supabase]);

  // Persiste o XP no profile sempre que muda (após carregar)
  useEffect(() => {
    if (!loadedRef.current || !dbReady || !session?.user) return;
    saveXp(supabase, session.user.id, xp).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [xp]);

  const currentMonth = filters.month;
  const currentYear  = filters.year;

  const monthTransactions = useMemo(()=>
    transactions.filter(t=>{
      const d=new Date(t.date+"T12:00:00");
      return d.getMonth()===currentMonth && d.getFullYear()===currentYear;
    }),[transactions,currentMonth,currentYear]);

  const totalIncome  = useMemo(()=>monthTransactions.filter(t=>t.type==="income") .reduce((s,t)=>s+t.amount,0),[monthTransactions]);
  const totalExpense = useMemo(()=>monthTransactions.filter(t=>t.type==="expense").reduce((s,t)=>s+t.amount,0),[monthTransactions]);
  const balance = totalIncome - totalExpense;

  const expByCat = useMemo(()=>{
    const map: Record<string, number> = {};
    monthTransactions.filter(t=>t.type==="expense").forEach(t=>{ map[t.category]=(map[t.category]||0)+t.amount; });
    return Object.entries(map).map(([cat,val])=>({...findCat(cat),value:val})).sort((a,b)=>b.value-a.value);
  },[monthTransactions]);

  const monthlyTrend = useMemo(()=>{
    const data=[];
    for(let i=5;i>=0;i--){
      const m=new Date(today.getFullYear(),today.getMonth()-i,1);
      const mTx=transactions.filter(t=>{
        const d=new Date(t.date+"T12:00:00");
        return d.getMonth()===m.getMonth()&&d.getFullYear()===m.getFullYear();
      });
      const inc=mTx.filter(t=>t.type==="income") .reduce((s,t)=>s+t.amount,0);
      const exp=mTx.filter(t=>t.type==="expense").reduce((s,t)=>s+t.amount,0);
      data.push({ name:m.toLocaleDateString("pt-BR",{month:"short"}), receitas:inc, despesas:exp });
    }
    return data;
  },[transactions]);

  const filteredTx = useMemo(()=>{
    let list=[...monthTransactions];
    if(filters.type!=="all") list=list.filter(t=>t.type===filters.type);
    if(filters.category!=="all") list=list.filter(t=>t.category===filters.category);
    return list.sort((a,b)=>+new Date(b.date)-+new Date(a.date));
  },[monthTransactions,filters]);

  const level = getLevel(xp);
  const levelPct = Math.min(((xp-level.minXp)/(level.maxXp===Infinity?level.minXp+1000:level.maxXp-level.minXp))*100,100);

  const showToast = (msg: string, type: ToastType="success")=>setToast({message:msg,type});
  const addXp = (amt: number) => { setXp(p=>p+amt); showToast(`+${amt} XP ganho!`,"info"); };

  const unlockAchievement = (id: string) => {
    if(unlockedAch.includes(id)) return;
    const ach=ACHIEVEMENTS.find(a=>a.id===id); if(!ach) return;
    setUnlockedAch(p=>[...p,id]);
    setXp(p=>p+ach.xp);
    setAchPopup(ach);
    setTimeout(()=>setAchPopup(null),3500);
    if(dbReady && session?.user) addAchievement(supabase, session.user.id, id).catch(()=>{});
  };

  const handleAddTx = async () => {
    if(!txForm.category||!txForm.amount){ showToast("Preencha todos os campos!","error"); return; }
    const base = { type:txForm.type, category:txForm.category, amount:parseFloat(txForm.amount), description:txForm.description||findCat(txForm.category).name, date:txForm.date };
    try {
      const newTx: Tx = (dbReady && session?.user)
        ? await addTransaction(supabase, session.user.id, base)
        : { id:`tx_${Date.now()}`, ...base };
      setTransactions(p=>[...p,newTx]);
      setShowAddTx(false);
      setTxForm({type:"expense",category:"",amount:"",description:"",date:today.toISOString().slice(0,10)});
      showToast("Transação adicionada!");
      addXp(10);
      const tot=transactions.length+1;
      if(tot===1)  unlockAchievement("first_transaction");
      if(tot>=10)  unlockAchievement("budget_master");
      if(tot>=50)  unlockAchievement("transaction_50");
      const cats=new Set([...transactions,newTx].map(t=>t.category));
      if(cats.size>=5) unlockAchievement("categorizer");
    } catch { showToast("Erro ao salvar transação","error"); }
  };

  const handleAddGoal = async () => {
    if(!goalForm.name||!goalForm.target){ showToast("Preencha nome e valor!","error"); return; }
    const base = { name:goalForm.name, target:parseFloat(goalForm.target), current:parseFloat(goalForm.current)||0, icon:goalForm.icon, color:goalForm.color };
    try {
      const newGoal: Goal = (dbReady && session?.user)
        ? await addGoal(supabase, session.user.id, base)
        : { id:`g_${Date.now()}`, ...base };
      setGoals(p=>[...p,newGoal]);
      setShowAddGoal(false);
      setGoalForm({name:"",target:"",current:"0",icon:"target",color:C.green});
      showToast("Meta criada!");
      unlockAchievement("goal_setter");
      addXp(20);
    } catch { showToast("Erro ao criar meta","error"); }
  };

  const updateGoal = async (id: string, amt: number) => {
    const g = goals.find(x=>x.id===id);
    if(!g) return;
    const nc = Math.min(g.current+amt, g.target);
    try {
      if(dbReady) await setGoalCurrent(supabase, id, nc);
      setGoals(p=>p.map(x=>x.id===id?{...x,current:nc}:x));
      if(nc>=g.target) unlockAchievement("goal_achieved");
      addXp(15);
    } catch { showToast("Erro ao atualizar meta","error"); }
  };

  const deleteTx = async (id: string) => {
    try {
      if(dbReady) await removeTransaction(supabase, id);
      setTransactions(p=>p.filter(t=>t.id!==id));
      showToast("Removida","info");
    } catch { showToast("Erro ao remover","error"); }
  };

  const generateAIResponse = useCallback(async(msg: string)=>{
    setChatLoading(true);
    const ctx=`Dados do usuário — Receita: ${fmt(totalIncome)}, Despesa: ${fmt(totalExpense)}, Saldo: ${fmt(balance)}. Gastos: ${expByCat.map(c=>`${c.name}: ${fmt(c.value)}`).join(", ")}. Metas: ${goals.map(g=>`${g.name}: ${Math.round((g.current/g.target)*100)}%`).join(", ")}. Nível ${level.level}: ${level.name}, ${xp} XP.`;
    try{
      const res=await fetch("/api/chat",{ method:"POST", headers:{"Content-Type":"application/json"}, body:JSON.stringify({ message: msg, context: ctx }) });
      const data=await res.json();
      setChatMessages(p=>[...p,{role:"assistant",text:data.text||"Miau! Tive um probleminha 😿"}]);
    } catch {
      setChatMessages(p=>[...p,{role:"assistant",text:"Miau! 😿 Erro de conexão. Tenta novamente!"}]);
    } finally { setChatLoading(false); }
  },[totalIncome,totalExpense,balance,expByCat,goals,level,xp]);

  const handleChatSend = ()=>{
    if(!chatInput.trim()) return;
    const msg=chatInput.trim();
    setChatMessages(p=>[...p,{role:"user",text:msg}]);
    setChatInput("");
    generateAIResponse(msg);
  };

  useEffect(()=>{ chatEndRef.current?.scrollIntoView({behavior:"smooth"}); },[chatMessages,chatLoading]);

  const handleAuth = async ()=>{
    setAuthError(""); setAuthNotice("");
    if(authMode==="register"){
      if(!authForm.name||!authForm.email||!authForm.password){ setAuthError("Preencha todos os campos!"); return; }
      if(authForm.password.length<6){ setAuthError("Senha muito curta (min. 6)"); return; }
    } else {
      if(!authForm.email||!authForm.password){ setAuthError("Preencha e-mail e senha!"); return; }
    }
    setAuthSubmitting(true);
    try {
      if(authMode==="register"){
        const { data, error } = await supabase.auth.signUp({
          email: authForm.email.trim(), password: authForm.password,
          options: { data: { name: authForm.name.trim() } },
        });
        if(error){ setAuthError(traduzErroAuth(error.message)); return; }
        if(!data.session){
          setAuthNotice("Conta criada! Verifique seu e-mail para confirmar e depois faça login.");
          setAuthMode("login");
          setAuthForm(f=>({...f, password:""}));
          return;
        }
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email: authForm.email.trim(), password: authForm.password });
        if(error){ setAuthError(traduzErroAuth(error.message)); return; }
      }
    } catch {
      setAuthError("Erro de conexão. Tente novamente.");
    } finally { setAuthSubmitting(false); }
  };

  const handleLogout = async ()=>{
    await supabase.auth.signOut();
    setAuthForm({name:"",email:"",password:""});
    setPage("dashboard");
  };

  const monthNames=["Janeiro","Fevereiro","Março","Abril","Maio","Junho","Julho","Agosto","Setembro","Outubro","Novembro","Dezembro"];

  const S = {
    app:    { fontFamily:"'Inter',system-ui,sans-serif", background:C.bg, minHeight:"100vh", color:C.text, maxWidth:430, margin:"0 auto", position:"relative" as const, overflow:"hidden" as const },
    card:   { background:C.card, borderRadius:16, border:`1px solid ${C.borderSoft}`, padding:"16px", boxShadow:"0 8px 24px -16px rgba(0,0,0,0.7)" },
    navBar: { position:"fixed" as const, bottom:0, left:"50%", transform:"translateX(-50%)", width:"100%", maxWidth:430, background:"rgba(13,11,8,0.92)", backdropFilter:"blur(10px)", WebkitBackdropFilter:"blur(10px)", borderTop:`1px solid ${C.borderSoft}`, display:"flex", zIndex:200, paddingBottom:"env(safe-area-inset-bottom,8px)" },
    navItem:(active: boolean)=>({ flex:1, display:"flex", flexDirection:"column" as const, alignItems:"center", justifyContent:"center", padding:"10px 0 6px", cursor:"pointer", gap:4, color:active?C.accent:C.muted, fontSize:10, fontWeight:active?700:500, transition:"color 0.2s", position:"relative" as const }),
    topBar: { position:"fixed" as const, top:0, left:"50%", transform:"translateX(-50%)", width:"100%", maxWidth:430, zIndex:200, background:"rgba(5,4,3,0.85)", backdropFilter:"blur(8px)", WebkitBackdropFilter:"blur(8px)", borderBottom:`1px solid ${C.borderSoft}`, padding:"12px 20px 10px", display:"flex", alignItems:"center", justifyContent:"space-between" },
    page:   { paddingTop:60, paddingBottom:90, minHeight:"100vh" },
    label:  { fontSize:12, color:C.muted, fontWeight:600, display:"block", marginBottom:6 },
  };

  // ══ SPLASH ══
  if((authLoading || dataLoading) && !demoMode){
    return (
      <div style={{...S.app, display:"flex", alignItems:"center", justifyContent:"center", minHeight:"100vh"}}>
        <style>{FONTS}</style>
        <div style={{textAlign:"center"}}>
          <CatMascot size={76} expression="happy"/>
          <p style={{color:C.muted, fontSize:13, marginTop:12}}>Carregando...</p>
        </div>
      </div>
    );
  }

  // ══ LOGIN ══
  if(!isLoggedIn){
    return (
      <div style={{...S.app, display:"flex", alignItems:"center", justifyContent:"center", padding:24}}>
        <style>{`
          ${FONTS}
          @keyframes float{0%,100%{transform:translateY(0)}50%{transform:translateY(-10px)}}
          @keyframes fadeUp{from{opacity:0;transform:translateY(16px)}to{opacity:1;transform:translateY(0)}}
          input::placeholder{color:${C.muted}}
          input:focus{border-color:${C.accent}!important;box-shadow:0 0 0 3px rgba(251,177,60,.15)}
          button{transition:transform .12s ease, box-shadow .2s ease;-webkit-tap-highlight-color:transparent}
          button:active{transform:scale(.97)}
        `}</style>
        <div style={{width:"100%", maxWidth:360, animation:"fadeUp 0.5s ease"}}>
          <div style={{textAlign:"center", marginBottom:32}}>
            <div style={{animation:"float 3.5s ease-in-out infinite", display:"inline-block", marginBottom:8}}>
              <CatMascot size={92} expression="wink"/>
            </div>
            <h1 style={{margin:"6px 0 4px", fontSize:36, fontWeight:700, letterSpacing:-1, fontFamily:DISPLAY}}>
              <span style={{color:C.accent}}>Meow</span>ney
            </h1>
            <p style={{color:C.muted, fontSize:14, margin:0}}>Seu mentor financeiro felino</p>
          </div>

          <div style={{...S.card, padding:24}}>
            {authMode==="register" && (
              <div style={{marginBottom:14}}>
                <label style={S.label}>Nome</label>
                <input placeholder="Seu nome" value={authForm.name}
                  onChange={e=>setAuthForm({...authForm,name:e.target.value})} style={inputStyle}/>
              </div>
            )}
            <div style={{marginBottom:14}}>
              <label style={S.label}>E-mail</label>
              <input type="email" placeholder="seu@email.com" value={authForm.email}
                onChange={e=>setAuthForm({...authForm,email:e.target.value})} style={inputStyle}/>
            </div>
            <div style={{marginBottom:(authError||authNotice)?8:20}}>
              <label style={S.label}>Senha</label>
              <input type="password" placeholder="••••••" value={authForm.password}
                onChange={e=>setAuthForm({...authForm,password:e.target.value})}
                onKeyDown={e=>e.key==="Enter"&&handleAuth()} style={inputStyle}/>
            </div>
            {authError && <p style={{color:C.red, fontSize:13, margin:"0 0 14px", fontWeight:600}}>{authError}</p>}
            {authNotice && <p style={{color:C.green, fontSize:13, margin:"0 0 14px", fontWeight:600}}>{authNotice}</p>}
            <button onClick={handleAuth} disabled={authSubmitting} style={{...btnPrimary, opacity:authSubmitting?0.6:1, cursor:authSubmitting?"default":"pointer"}}>
              {authSubmitting ? "Aguarde..." : authMode==="login" ? <><PawPrint size={17}/> Entrar</> : <><Sparkles size={17}/> Criar Conta</>}
            </button>
          </div>

          <p style={{textAlign:"center", color:C.muted, fontSize:13, marginTop:20}}>
            {authMode==="login"?"Não tem conta? ":"Já tem conta? "}
            <span onClick={()=>{setAuthMode(authMode==="login"?"register":"login");setAuthError("");setAuthNotice("");}}
              style={{color:C.accent, fontWeight:700, cursor:"pointer"}}>
              {authMode==="login"?"Crie agora!":"Faça login"}
            </span>
          </p>
        </div>
      </div>
    );
  }

  // ══ MAIN APP ══
  const navItems: { id: string; Icon: LucideIcon; label: string }[] = [
    {id:"dashboard",    Icon:Home,          label:"Início"},
    {id:"transactions", Icon:Receipt,       label:"Extrato"},
    {id:"goals",        Icon:Target,        label:"Metas"},
    {id:"gamification", Icon:Trophy,        label:"XP"},
    {id:"chat",         Icon:MessageCircle, label:"Chat"},
  ];

  const hasTx = transactions.length>0;

  return (
    <div style={S.app}>
      <style>{`
        ${FONTS}
        * { box-sizing:border-box; -webkit-tap-highlight-color:transparent; }
        @keyframes float{0%,100%{transform:translateY(0)}50%{transform:translateY(-10px)}}
        @keyframes fadeUp{from{opacity:0;transform:translateY(12px)}to{opacity:1;transform:translateY(0)}}
        @keyframes achIn{0%{opacity:0;transform:translate(-50%,-20px) scale(0.8)}100%{opacity:1;transform:translate(-50%,0) scale(1)}}
        @keyframes catBounce{0%,100%{transform:rotate(-3deg)}50%{transform:rotate(3deg)}}
        @keyframes typing{0%{opacity:0.2}50%{opacity:1}100%{opacity:0.2}}
        input::placeholder{color:${C.muted}}
        input:focus,select:focus{border-color:${C.accent}!important;box-shadow:0 0 0 3px rgba(251,177,60,.15)}
        button{transition:transform .12s ease, box-shadow .2s ease}
        button:active{transform:scale(.97)}
        select{appearance:none; background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='10' height='6' viewBox='0 0 10 6'%3E%3Cpath d='M0 0l5 6 5-6z' fill='%237C6E60'/%3E%3C/svg%3E"); background-repeat:no-repeat; background-position:right 12px center;}
        ::-webkit-scrollbar{width:0}
      `}</style>

      {achPopup && (
        <div style={{ position:"fixed", top:70, left:"50%", transform:"translateX(-50%)", zIndex:700,
          background:C.card, border:`2px solid ${C.accent}`, borderRadius:16, padding:"16px 24px",
          textAlign:"center", animation:"achIn 0.4s ease", minWidth:240, boxShadow:"0 8px 40px rgba(251,177,60,0.2)" }}>
          <div style={{display:"flex",justifyContent:"center"}}><achPopup.Icon size={34} color={C.accent}/></div>
          <div style={{fontSize:11, color:C.accent, fontWeight:800, letterSpacing:1, marginTop:8}}>CONQUISTA DESBLOQUEADA!</div>
          <div style={{fontSize:15, fontWeight:700, color:C.text, marginTop:4, fontFamily:DISPLAY}}>{achPopup.name}</div>
          <div style={{...numStyle, fontSize:12, color:C.muted, marginTop:2}}>+{achPopup.xp} XP</div>
        </div>
      )}

      {toast && <Toast message={toast.message} type={toast.type} onClose={()=>setToast(null)}/>}

      {/* Top bar */}
      <div style={S.topBar}>
        <div style={{display:"flex", alignItems:"center", gap:9}}>
          <CatMascot size={30} expression="wink"/>
          <span style={{fontSize:18, fontWeight:700, letterSpacing:-0.5, fontFamily:DISPLAY}}>
            <span style={{color:C.accent}}>Meow</span>ney
          </span>
        </div>
        <div style={{display:"flex", alignItems:"center", gap:10}}>
          <div style={{...numStyle, background:C.surface2, border:`1px solid ${C.border}`, borderRadius:999, padding:"5px 11px", fontSize:12, color:C.accent, fontWeight:700}}>
            Nv.{level.level} · {xp}XP
          </div>
          <button onClick={handleLogout} style={{background:"none",border:"none",color:C.muted,cursor:"pointer",display:"flex",padding:2}}><Power size={18}/></button>
        </div>
      </div>

      {/* Page content */}
      <div style={S.page}>

        {/* ══ DASHBOARD ══ */}
        {page==="dashboard" && (
          <div style={{padding:"12px 16px", animation:"fadeUp 0.35s ease"}}>
            <div style={{marginBottom:20}}>
              <p style={{margin:"0 0 2px", fontSize:13, color:C.muted}}>Olá, {currentUser?.name?.split(" ")[0]}!</p>
              <div style={{display:"flex", alignItems:"center", justifyContent:"space-between"}}>
                <h2 style={{margin:0, fontSize:22, fontWeight:700, fontFamily:DISPLAY}}>{monthNames[currentMonth]}</h2>
                <div style={{display:"flex", gap:6}}>
                  <button onClick={()=>{const nm=currentMonth===0?11:currentMonth-1;const ny=currentMonth===0?currentYear-1:currentYear;setFilters({...filters,month:nm,year:ny});}} style={{...btnSecondary, padding:"6px 9px", display:"flex"}}><ChevronLeft size={16}/></button>
                  <button onClick={()=>{const nm=currentMonth===11?0:currentMonth+1;const ny=currentMonth===11?currentYear+1:currentYear;setFilters({...filters,month:nm,year:ny});}} style={{...btnSecondary, padding:"6px 9px", display:"flex"}}><ChevronRight size={16}/></button>
                </div>
              </div>
            </div>

            {/* Balance hero */}
            <div style={{...S.card, background:"linear-gradient(155deg, #241a06, #15100a)", border:`1px solid rgba(251,177,60,0.28)`, marginBottom:16, padding:"22px 20px 18px", textAlign:"center", borderRadius:22, position:"relative", overflow:"hidden"}}>
              <p style={{margin:"0 0 6px", fontSize:11, color:C.muted, fontWeight:700, letterSpacing:1.4}}>SALDO DO MÊS</p>
              <p style={{...numStyle, margin:"0 0 16px", fontSize:38, fontWeight:700, color:balance>=0?C.accent:C.red, letterSpacing:-1, fontFamily:DISPLAY}}>{fmt(balance)}</p>
              <div style={{display:"grid", gridTemplateColumns:"1fr 1fr", gap:10}}>
                <div style={{background:"rgba(255,255,255,0.03)", borderRadius:12, padding:"10px 12px", borderLeft:`3px solid ${C.green}`, textAlign:"left"}}>
                  <p style={{margin:"0 0 2px", fontSize:11, color:C.muted, display:"flex", alignItems:"center", gap:4}}><TrendingUp size={13}/> Receitas</p>
                  <p style={{...numStyle, margin:0, fontSize:16, fontWeight:600, color:C.green, fontFamily:DISPLAY}}>{fmt(totalIncome)}</p>
                </div>
                <div style={{background:"rgba(255,255,255,0.03)", borderRadius:12, padding:"10px 12px", borderLeft:`3px solid ${C.accent}`, textAlign:"left"}}>
                  <p style={{margin:"0 0 2px", fontSize:11, color:C.muted, display:"flex", alignItems:"center", gap:4}}><TrendingDown size={13}/> Despesas</p>
                  <p style={{...numStyle, margin:0, fontSize:16, fontWeight:600, color:C.accent, fontFamily:DISPLAY}}>{fmt(totalExpense)}</p>
                </div>
              </div>
            </div>

            <button onClick={()=>setShowAddTx(true)} style={{...btnPrimary, marginBottom:16, padding:"14px", fontSize:16}}>
              <Plus size={20}/> Nova Transação
            </button>

            {hasTx && (
              <div style={{...S.card, marginBottom:16}}>
                <SectionTitle icon={BarChart3}>Evolução 6 meses</SectionTitle>
                <div style={{marginTop:12}}>
                  <ResponsiveContainer width="100%" height={160}>
                    <AreaChart data={monthlyTrend} margin={{top:0,right:0,left:-28,bottom:0}}>
                      <defs>
                        <linearGradient id="gi" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={C.green} stopOpacity={0.3}/><stop offset="100%" stopColor={C.green} stopOpacity={0}/></linearGradient>
                        <linearGradient id="ge" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={C.accent} stopOpacity={0.3}/><stop offset="100%" stopColor={C.accent} stopOpacity={0}/></linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke={C.border}/>
                      <XAxis dataKey="name" tick={{fontSize:10,fill:C.muted}} axisLine={false} tickLine={false}/>
                      <YAxis tick={{fontSize:10,fill:C.muted}} axisLine={false} tickLine={false} tickFormatter={(v)=>`${(Number(v)/1000).toFixed(0)}k`}/>
                      <Tooltip formatter={(v)=>fmt(Number(v))} contentStyle={{background:C.card,border:`1px solid ${C.border}`,borderRadius:10,fontSize:12,color:C.text}}/>
                      <Area type="monotone" dataKey="receitas" stroke={C.green} fill="url(#gi)" strokeWidth={2} name="Receitas"/>
                      <Area type="monotone" dataKey="despesas" stroke={C.accent} fill="url(#ge)" strokeWidth={2} name="Despesas"/>
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
                <div style={{display:"flex",gap:16,marginTop:8,justifyContent:"center"}}>
                  <span style={{fontSize:11,color:C.muted,display:"flex",alignItems:"center",gap:4}}><span style={{width:10,height:3,background:C.green,display:"inline-block",borderRadius:2}}/>Receitas</span>
                  <span style={{fontSize:11,color:C.muted,display:"flex",alignItems:"center",gap:4}}><span style={{width:10,height:3,background:C.accent,display:"inline-block",borderRadius:2}}/>Despesas</span>
                </div>
              </div>
            )}

            {expByCat.length>0 && (
              <div style={{...S.card, marginBottom:16}}>
                <SectionTitle icon={PieChartIcon}>Gastos por categoria</SectionTitle>
                <div style={{display:"flex", alignItems:"center", gap:12, marginTop:8}}>
                  <ResponsiveContainer width={110} height={110}>
                    <PieChart>
                      <Pie data={expByCat} dataKey="value" cx="50%" cy="50%" innerRadius={30} outerRadius={50} paddingAngle={3}>
                        {expByCat.map((e,i)=><Cell key={i} fill={e.color}/>)}
                      </Pie>
                      <Tooltip formatter={(v)=>fmt(Number(v))} contentStyle={{background:C.card,border:`1px solid ${C.border}`,borderRadius:8,fontSize:11,color:C.text}}/>
                    </PieChart>
                  </ResponsiveContainer>
                  <div style={{flex:1,display:"flex",flexDirection:"column",gap:6}}>
                    {expByCat.slice(0,4).map((c,i)=>{
                      const Icon=c.icon;
                      return (
                        <div key={i} style={{display:"flex",alignItems:"center",justifyContent:"space-between",fontSize:12}}>
                          <span style={{display:"flex",alignItems:"center",gap:6}}>
                            <Icon size={14} color={c.color}/>
                            <span style={{color:C.textDim}}>{c.name}</span>
                          </span>
                          <span style={{...numStyle, fontWeight:600,color:C.text}}>{fmt(c.value)}</span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* Recent */}
            <div style={S.card}>
              <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:12}}>
                <SectionTitle icon={Clock}>Recentes</SectionTitle>
                {hasTx && <button onClick={()=>setPage("transactions")} style={{...btnSecondary,padding:"4px 10px",fontSize:12}}>Ver tudo →</button>}
              </div>
              {filteredTx.length===0 ? (
                <EmptyState title="Bora começar?" subtitle="Toque em “Nova Transação” pra registrar seu primeiro lançamento." expression="happy"/>
              ) : filteredTx.slice(0,5).map(tx=>{
                const cat=findCat(tx.category); const Icon=cat.icon;
                return (
                  <div key={tx.id} style={{display:"flex",alignItems:"center",gap:10,padding:"9px 0",borderBottom:`1px solid ${C.borderSoft}`}}>
                    <div style={{width:38,height:38,borderRadius:11,display:"flex",alignItems:"center",justifyContent:"center",background:C.surface3,flexShrink:0}}><Icon size={18} color={cat.color}/></div>
                    <div style={{flex:1,minWidth:0}}>
                      <p style={{margin:0,fontSize:13,fontWeight:600,whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis"}}>{tx.description}</p>
                      <p style={{margin:0,fontSize:11,color:C.muted}}>{fmtDate(tx.date)}</p>
                    </div>
                    <span style={{...numStyle, fontSize:14,fontWeight:700,color:tx.type==="income"?C.green:C.accent,flexShrink:0}}>{tx.type==="income"?"+":"-"}{fmt(tx.amount)}</span>
                  </div>
                );
              })}
            </div>

            {/* Missions */}
            <div style={{...S.card, marginTop:16}}>
              <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:12}}>
                <SectionTitle icon={Zap}>Missões</SectionTitle>
                <span style={{fontSize:12,color:C.accent,fontWeight:700,display:"flex",alignItems:"center",gap:4}}><Flame size={13}/> {streak} dias</span>
              </div>
              {MISSIONS.map(m=>{
                const done=missionsCompleted.includes(m.id); const Icon=m.Icon;
                return (
                  <div key={m.id} style={{display:"flex",alignItems:"center",gap:10,padding:"8px 0",borderBottom:`1px solid ${C.borderSoft}`,opacity:done?0.5:1}}>
                    <div style={{width:34,height:34,borderRadius:10,background:done?`${C.green}22`:C.surface3,display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}>{done?<Check size={16} color={C.green}/>:<Icon size={16} color={C.accent}/>}</div>
                    <div style={{flex:1}}>
                      <p style={{margin:0,fontSize:13,fontWeight:600}}>{m.name}</p>
                      <p style={{...numStyle, margin:0,fontSize:11,color:C.accent,fontWeight:600}}>+{m.xp} XP</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* ══ TRANSACTIONS ══ */}
        {page==="transactions" && (
          <div style={{padding:"12px 16px", animation:"fadeUp 0.35s ease"}}>
            <div style={{marginBottom:16,display:"flex",justifyContent:"space-between",alignItems:"center"}}>
              <h2 style={{margin:0,fontSize:20,fontWeight:700,fontFamily:DISPLAY}}>Extrato</h2>
              <button onClick={()=>setShowAddTx(true)} style={{...btnSecondary,padding:"8px 14px",fontSize:13,borderColor:C.accent,color:C.accent,display:"flex",alignItems:"center",gap:5}}><Plus size={14}/> Nova</button>
            </div>

            <div style={{...S.card,marginBottom:12,padding:"12px 14px",display:"flex",gap:10,flexWrap:"wrap"}}>
              <select value={filters.type} onChange={e=>setFilters({...filters,type:e.target.value})} style={{...inputStyle,width:"auto",flex:1,padding:"8px 32px 8px 10px",fontSize:13}}>
                <option value="all">Todos</option><option value="income">Receitas</option><option value="expense">Despesas</option>
              </select>
              <select value={filters.category} onChange={e=>setFilters({...filters,category:e.target.value})} style={{...inputStyle,width:"auto",flex:1,padding:"8px 32px 8px 10px",fontSize:13}}>
                <option value="all">Todas categorias</option>
                {ALL_CATS.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>

            <p style={{margin:"0 0 10px",fontSize:12,color:C.muted}}>{filteredTx.length} transações</p>

            <div style={S.card}>
              {filteredTx.length===0 ? (
                <EmptyState title="Nenhuma transação ainda" subtitle="Adicione receitas e despesas para o Meowney organizar suas finanças."/>
              ) : filteredTx.map((tx,i)=>{
                const cat=findCat(tx.category); const Icon=cat.icon;
                return (
                  <div key={tx.id} style={{display:"flex",alignItems:"center",gap:10,padding:"10px 0",borderBottom:i<filteredTx.length-1?`1px solid ${C.borderSoft}`:"none"}}>
                    <div style={{width:40,height:40,borderRadius:11,background:C.surface3,display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}><Icon size={18} color={cat.color}/></div>
                    <div style={{flex:1,minWidth:0}}>
                      <p style={{margin:0,fontSize:13,fontWeight:600,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{tx.description}</p>
                      <p style={{margin:0,fontSize:11,color:C.muted,display:"flex",gap:6,alignItems:"center"}}>
                        <span style={{background:`${cat.color}25`,color:cat.color,padding:"1px 6px",borderRadius:4,fontSize:10,fontWeight:700}}>{cat.name}</span>
                        {fmtDate(tx.date)}
                      </p>
                    </div>
                    <div style={{textAlign:"right",flexShrink:0}}>
                      <p style={{...numStyle, margin:0,fontSize:14,fontWeight:700,color:tx.type==="income"?C.green:C.accent}}>{tx.type==="income"?"+":"-"}{fmt(tx.amount)}</p>
                    </div>
                    <button onClick={()=>deleteTx(tx.id)} style={{background:"none",border:"none",color:C.muted,cursor:"pointer",display:"flex",padding:"0 0 0 4px",flexShrink:0}}><Trash2 size={16}/></button>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* ══ GOALS ══ */}
        {page==="goals" && (
          <div style={{padding:"12px 16px", animation:"fadeUp 0.35s ease"}}>
            <div style={{marginBottom:16,display:"flex",justifyContent:"space-between",alignItems:"center"}}>
              <h2 style={{margin:0,fontSize:20,fontWeight:700,fontFamily:DISPLAY}}>Metas</h2>
              <button onClick={()=>setShowAddGoal(true)} style={{...btnSecondary,padding:"8px 14px",fontSize:13,borderColor:C.accent,color:C.accent,display:"flex",alignItems:"center",gap:5}}><Plus size={14}/> Nova</button>
            </div>
            {goals.length===0 ? (
              <div style={S.card}>
                <EmptyState title="Crie sua primeira meta" subtitle="Defina um objetivo (viagem, reserva, gadget) e o Meowney te ajuda a chegar lá!" expression="happy"/>
                <button onClick={()=>setShowAddGoal(true)} style={{...btnPrimary, marginTop:8}}><Target size={17}/> Criar Meta</button>
              </div>
            ) : goals.map((g)=>{
              const pct=Math.min(Math.round((g.current/g.target)*100),100);
              const done=pct>=100; const GIcon=goalIcon(g.icon);
              return (
                <div key={g.id} style={{...S.card,marginBottom:12,borderLeft:done?`3px solid ${C.green}`:`3px solid ${g.color}`}}>
                  <div style={{display:"flex",alignItems:"center",gap:10,marginBottom:10}}>
                    <div style={{width:44,height:44,borderRadius:13,background:`${g.color}18`,display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}><GIcon size={22} color={g.color}/></div>
                    <div style={{flex:1}}>
                      <p style={{margin:0,fontSize:15,fontWeight:700}}>{g.name}</p>
                      <p style={{...numStyle, margin:0,fontSize:12,color:C.muted}}>{fmt(g.current)} de {fmt(g.target)}</p>
                    </div>
                    <span style={{...numStyle, fontSize:22,fontWeight:700,color:g.color,fontFamily:DISPLAY}}>{pct}%</span>
                  </div>
                  <div style={{height:9,background:C.surface,borderRadius:999,overflow:"hidden",marginBottom:10}}>
                    <div style={{height:"100%",width:`${pct}%`,background:done?`linear-gradient(90deg,#2f9e7a,${C.green})`:`linear-gradient(90deg,${g.color}99,${g.color})`,borderRadius:999,transition:"width 0.8s ease"}}/>
                  </div>
                  {!done ? (
                    <div style={{display:"flex",gap:6}}>
                      {[100,500,1000].map(amt=>(
                        <button key={amt} onClick={()=>updateGoal(g.id,amt)} style={{...btnSecondary,flex:1,padding:"6px 0",fontSize:12,textAlign:"center",borderColor:`${g.color}50`,color:g.color}}>+R${amt}</button>
                      ))}
                    </div>
                  ) : <p style={{margin:0,fontSize:12,color:C.green,fontWeight:700,display:"flex",alignItems:"center",gap:5}}><PartyPopper size={14}/> Meta concluída!</p>}
                </div>
              );
            })}
          </div>
        )}

        {/* ══ GAMIFICATION ══ */}
        {page==="gamification" && (
          <div style={{padding:"12px 16px", animation:"fadeUp 0.35s ease"}}>
            <div style={{...S.card,marginBottom:16,background:"linear-gradient(155deg,#1c1505,#15100a)",border:`1px solid ${C.accentDim}`,padding:"20px"}}>
              <div style={{display:"flex",alignItems:"center",gap:16}}>
                <div style={{animation:"float 3.5s ease-in-out infinite",flexShrink:0}}><CatMascot size={66} expression="happy"/></div>
                <div style={{flex:1}}>
                  <p style={{margin:"0 0 2px",fontSize:12,color:C.accent,fontWeight:800,letterSpacing:1}}>NÍVEL {level.level}</p>
                  <p style={{margin:"0 0 2px",fontSize:20,fontWeight:700,fontFamily:DISPLAY}}>{level.name}</p>
                  <p style={{...numStyle, margin:"0 0 10px",fontSize:12,color:C.muted}}>{xp} XP total</p>
                  <div style={{height:7,background:C.border,borderRadius:999,overflow:"hidden"}}>
                    <div style={{height:"100%",width:`${levelPct}%`,background:`linear-gradient(90deg,${C.accent600},${C.accent})`,borderRadius:999,transition:"width 0.5s"}}/>
                  </div>
                  <p style={{...numStyle, margin:"4px 0 0",fontSize:11,color:C.muted}}>{level.maxXp!==Infinity?`${level.maxXp-xp} XP p/ próximo`:"Nível máximo!"}</p>
                </div>
              </div>
            </div>

            <p style={{fontSize:14,fontWeight:700,marginBottom:12,display:"flex",alignItems:"center",gap:7}}><Trophy size={16} color={C.accent}/> Conquistas ({unlockedAch.length}/{ACHIEVEMENTS.length})</p>
            {ACHIEVEMENTS.map(ach=>{
              const ok=unlockedAch.includes(ach.id); const Icon=ach.Icon;
              return (
                <div key={ach.id} style={{...S.card,marginBottom:10,display:"flex",alignItems:"center",gap:12,opacity:ok?1:0.45,border:`1px solid ${ok?C.accentDim:C.borderSoft}`}}>
                  <div style={{width:42,height:42,borderRadius:12,background:ok?`${C.accent}1a`:C.surface3,display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}><Icon size={22} color={ok?C.accent:C.muted}/></div>
                  <div style={{flex:1}}>
                    <p style={{margin:0,fontSize:14,fontWeight:700}}>{ach.name}</p>
                    <p style={{margin:0,fontSize:12,color:C.muted}}>{ach.desc}</p>
                  </div>
                  <span style={{...numStyle, fontSize:12,color:ok?C.accent:C.muted,fontWeight:700,flexShrink:0,display:"flex",alignItems:"center",gap:3}}>+{ach.xp}XP{ok&&<Check size={13}/>}</span>
                </div>
              );
            })}
          </div>
        )}

        {/* ══ CHAT ══ */}
        {page==="chat" && (
          <div style={{display:"flex",flexDirection:"column",height:"calc(100vh - 118px)",paddingTop:0}}>
            <div style={{padding:"12px 16px 8px",borderBottom:`1px solid ${C.borderSoft}`,background:C.bg,display:"flex",alignItems:"center",gap:10,marginTop:0,paddingTop:60}}>
              <div style={{animation:"catBounce 2s ease-in-out infinite",flexShrink:0}}><CatMascot size={38} expression="wink"/></div>
              <div>
                <p style={{margin:0,fontSize:14,fontWeight:700,fontFamily:DISPLAY}}>Meowney IA</p>
                <p style={{margin:0,fontSize:11,color:C.green,fontWeight:600,display:"flex",alignItems:"center",gap:5}}><span style={{width:7,height:7,borderRadius:"50%",background:C.green,display:"inline-block"}}/>Online</p>
              </div>
            </div>

            <div style={{flex:1,overflowY:"auto",padding:"12px 16px",display:"flex",flexDirection:"column",gap:10}}>
              {chatMessages.map((msg,i)=>(
                <div key={i} style={{display:"flex",justifyContent:msg.role==="user"?"flex-end":"flex-start",gap:8,alignItems:"flex-end"}}>
                  {msg.role==="assistant" && <div style={{flexShrink:0,marginBottom:2}}><CatMascot size={26} expression="wink"/></div>}
                  <div style={{maxWidth:"80%",padding:"10px 14px",borderRadius:16,
                    background:msg.role==="user"?C.accent:C.card, color:msg.role==="user"?"#1b1300":C.text,
                    fontSize:13,lineHeight:1.55,fontWeight:msg.role==="user"?600:400,
                    borderBottomRightRadius:msg.role==="user"?4:16, borderBottomLeftRadius:msg.role==="assistant"?4:16, whiteSpace:"pre-wrap"}}>
                    {msg.text}
                  </div>
                </div>
              ))}
              {chatLoading && (
                <div style={{display:"flex",gap:8,alignItems:"flex-end"}}>
                  <CatMascot size={26} expression="wink"/>
                  <div style={{...S.card,padding:"10px 14px",display:"flex",gap:5,alignItems:"center"}}>
                    {[0,1,2].map(i=>(<div key={i} style={{width:7,height:7,borderRadius:"50%",background:C.accent,animation:`typing 1s ease-in-out ${i*0.2}s infinite`}}/>))}
                  </div>
                </div>
              )}
              <div ref={chatEndRef}/>
            </div>

            <div style={{padding:"8px 16px 4px",display:"flex",gap:6,flexWrap:"wrap",background:C.bg}}>
              {["Onde estou gastando mais?","Como economizar?","Resumo do mês"].map(q=>(
                <button key={q} onClick={()=>setChatInput(q)} style={{...btnSecondary,padding:"5px 10px",fontSize:11,borderRadius:20,whiteSpace:"nowrap"}}>{q}</button>
              ))}
            </div>

            <div style={{padding:"8px 16px 16px",display:"flex",gap:8,background:C.bg}}>
              <input value={chatInput} onChange={e=>setChatInput(e.target.value)} onKeyDown={e=>e.key==="Enter"&&handleChatSend()} placeholder="Pergunte ao Meowney..." style={{...inputStyle,borderRadius:20,flex:1}}/>
              <button onClick={handleChatSend} disabled={chatLoading} style={{...btnPrimary,width:44,height:44,borderRadius:"50%",padding:0,opacity:chatLoading?0.5:1}}><Send size={18}/></button>
            </div>
          </div>
        )}
      </div>

      {/* Bottom nav */}
      <nav style={S.navBar}>
        {navItems.map(item=>{
          const active=page===item.id; const Icon=item.Icon;
          return (
            <div key={item.id} onClick={()=>setPage(item.id)} style={S.navItem(active)}>
              {active && <span style={{position:"absolute",top:6,width:38,height:30,borderRadius:11,background:`${C.accent}1f`}}/>}
              <span style={{position:"relative",display:"flex"}}><Icon size={20} strokeWidth={active?2.4:2}/></span>
              <span style={{position:"relative"}}>{item.label}</span>
            </div>
          );
        })}
      </nav>

      {/* ══ BOTTOM SHEET: ADD TRANSACTION ══ */}
      <Sheet open={showAddTx} onClose={()=>setShowAddTx(false)} title="Nova Transação">
        <div style={{display:"flex",gap:8,marginBottom:16}}>
          {(["expense","income"] as TxType[]).map(t=>(
            <button key={t} onClick={()=>setTxForm({...txForm,type:t,category:""})}
              style={{flex:1,padding:11,borderRadius:11,border:"2px solid",
                borderColor:txForm.type===t?(t==="income"?C.green:C.accent):C.border,
                background:txForm.type===t?(t==="income"?`${C.green}18`:`${C.accent}18`):C.surface,
                color:txForm.type===t?(t==="income"?C.green:C.accent):C.muted,
                fontWeight:700,fontSize:13,cursor:"pointer",fontFamily:"inherit",display:"flex",alignItems:"center",justifyContent:"center",gap:6}}>
              {t==="income"?<><TrendingUp size={15}/> Receita</>:<><TrendingDown size={15}/> Despesa</>}
            </button>
          ))}
        </div>
        <label style={S.label}>Categoria</label>
        <div style={{display:"grid",gridTemplateColumns:"repeat(3,1fr)",gap:8,marginBottom:16}}>
          {CATEGORIES[txForm.type].map(c=>{
            const Icon=c.icon; const sel=txForm.category===c.id;
            return (
              <button key={c.id} onClick={()=>setTxForm({...txForm,category:c.id})}
                style={{padding:"12px 6px",borderRadius:11,border:"2px solid",
                  borderColor:sel?c.color:C.border, background:sel?`${c.color}18`:C.surface,
                  cursor:"pointer",textAlign:"center",fontFamily:"inherit",display:"flex",flexDirection:"column",alignItems:"center",gap:5}}>
                <Icon size={20} color={sel?c.color:C.textDim}/>
                <span style={{fontSize:10,fontWeight:700,color:sel?c.color:C.muted}}>{c.name}</span>
              </button>
            );
          })}
        </div>
        <label style={S.label}>Valor (R$)</label>
        <input type="number" inputMode="decimal" placeholder="0,00" value={txForm.amount}
          onChange={e=>setTxForm({...txForm,amount:e.target.value})}
          style={{...inputStyle,fontSize:24,fontWeight:800,textAlign:"center",marginBottom:12,fontFamily:DISPLAY,...numStyle}}/>
        <label style={S.label}>Descrição</label>
        <input placeholder="Ex: Almoço no restaurante" value={txForm.description}
          onChange={e=>setTxForm({...txForm,description:e.target.value})} style={{...inputStyle,marginBottom:12}}/>
        <label style={S.label}>Data</label>
        <input type="date" value={txForm.date} onChange={e=>setTxForm({...txForm,date:e.target.value})} style={{...inputStyle,marginBottom:20,colorScheme:"dark"}}/>
        <button onClick={handleAddTx} style={btnPrimary}>Salvar Transação</button>
      </Sheet>

      {/* ══ BOTTOM SHEET: ADD GOAL ══ */}
      <Sheet open={showAddGoal} onClose={()=>setShowAddGoal(false)} title="Nova Meta">
        <label style={S.label}>Nome da meta</label>
        <input placeholder="Ex: Viagem dos sonhos" value={goalForm.name} onChange={e=>setGoalForm({...goalForm,name:e.target.value})} style={{...inputStyle,marginBottom:12}}/>
        <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:10,marginBottom:12}}>
          <div>
            <label style={S.label}>Valor total (R$)</label>
            <input type="number" inputMode="decimal" placeholder="10000" value={goalForm.target} onChange={e=>setGoalForm({...goalForm,target:e.target.value})} style={inputStyle}/>
          </div>
          <div>
            <label style={S.label}>Já economizado</label>
            <input type="number" inputMode="decimal" placeholder="0" value={goalForm.current} onChange={e=>setGoalForm({...goalForm,current:e.target.value})} style={inputStyle}/>
          </div>
        </div>
        <label style={S.label}>Ícone</label>
        <div style={{display:"flex",gap:8,flexWrap:"wrap",marginBottom:12}}>
          {Object.entries(GOAL_ICONS).map(([key,Icon])=>{
            const sel=goalForm.icon===key;
            return (
              <button key={key} onClick={()=>setGoalForm({...goalForm,icon:key})}
                style={{width:42,height:42,borderRadius:11,border:"2px solid",
                  borderColor:sel?C.accent:C.border, background:sel?`${C.accent}18`:C.surface,
                  cursor:"pointer",display:"flex",alignItems:"center",justifyContent:"center"}}>
                <Icon size={18} color={sel?C.accent:C.textDim}/>
              </button>
            );
          })}
        </div>
        <label style={S.label}>Cor</label>
        <div style={{display:"flex",gap:8,marginBottom:20}}>
          {[C.green,C.blue,C.purple,C.accent,C.red,C.muted].map(color=>(
            <button key={color} onClick={()=>setGoalForm({...goalForm,color})} style={{width:32,height:32,borderRadius:9,border:`3px solid ${goalForm.color===color?C.text:"transparent"}`,background:color,cursor:"pointer"}}/>
          ))}
        </div>
        <button onClick={handleAddGoal} style={btnPrimary}><Target size={17}/> Criar Meta</button>
      </Sheet>
    </div>
  );
}

import React, { useState, useEffect } from 'react';
import { initializeApp } from 'firebase/app';
import { 
  getAuth, 
  signInAnonymously, 
  onAuthStateChanged,
  GoogleAuthProvider,
  signInWithPopup,
  signOut
} from 'firebase/auth';
import { 
  getFirestore, 
  collection, 
  addDoc, 
  updateDoc, 
  deleteDoc, 
  doc, 
  onSnapshot, 
  query, 
  orderBy, 
  Timestamp 
} from 'firebase/firestore';
import { 
  Plus, Calendar, Clock, CheckCircle2, Circle, 
  Trash2, Edit2, X, ChevronDown, ChevronUp, ListTodo,
  Flame, Coffee, ClipboardList, ArrowRight, FolderOpen,
  LogOut, UserCircle, Menu, LayoutGrid, CheckSquare
} from 'lucide-react';

// ------------------------------------------------------------------
// CONFIGURACIÓN DE FIREBASE
// ------------------------------------------------------------------
const firebaseConfig = {
  apiKey: "AIzaSyD70W5NjFGs9SK5CHMFGpEnSoqRABP9cfk",
  authDomain: "mi-agenda-personal-62822.firebaseapp.com",
  projectId: "mi-agenda-personal-62822",
  storageBucket: "mi-agenda-personal-62822.firebasestorage.app",
  messagingSenderId: "713193546644",
  appId: "1:713193546644:web:e363023bb09db8f047e581"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

export default function App() {
  const [user, setUser] = useState(null);
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [currentTask, setCurrentTask] = useState(null);
  
  // Navegación
  const [activeTab, setActiveTab] = useState('high'); 
  const [showCompletedInTabs, setShowCompletedInTabs] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  // --- TRUCO DE DISEÑO: Cargar Tailwind CSS automáticamente ---
  // Esto asegura que se vea bonito en StackBlitz/Netlify sin configurar nada extra
  useEffect(() => {
    if (!document.getElementById('tailwind-script')) {
      const script = document.createElement('script');
      script.id = 'tailwind-script';
      script.src = "https://cdn.tailwindcss.com";
      document.head.appendChild(script);
    }
  }, []);

  // Auth
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      if (!currentUser) {
        signInAnonymously(auth).catch(err => console.error("Error anónimo:", err));
      }
    });
    return () => unsubscribe();
  }, []);

  const loginWithGoogle = async () => {
    const provider = new GoogleAuthProvider();
    try { await signInWithPopup(auth, provider); } 
    catch (error) { alert("Error al iniciar sesión: " + error.message); }
  };

  const handleLogout = async () => {
    await signOut(auth);
    window.location.reload();
  };

  // Cargar Datos
  useEffect(() => {
    if (!user) { setLoading(false); return; }
    setLoading(true);
    const q = query(collection(db, 'users', user.uid, 'tasks'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const loaded = snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
      loaded.sort((a, b) => (a.dueDate?.seconds || 0) - (b.dueDate?.seconds || 0));
      setTasks(loaded);
      setLoading(false);
    }, (err) => {
      console.error(err);
      if (err.code === 'permission-denied') setErrorMsg("Error de permisos.");
      else setErrorMsg(err.message);
      setLoading(false);
    });
    return () => unsubscribe();
  }, [user]);

  // CRUD Actions
  const handleSave = async (data) => {
    if (!user) return;
    try {
      const col = collection(db, 'users', user.uid, 'tasks');
      if (currentTask) {
        await updateDoc(doc(col, currentTask.id), { ...data, updatedAt: Timestamp.now() });
      } else {
        await addDoc(col, { ...data, isCompleted: false, createdAt: Timestamp.now(), subtasks: data.subtasks || [] });
      }
      setIsModalOpen(false); setCurrentTask(null);
    } catch (e) { alert("Error: " + e.message); }
  };

  const handleDelete = async (id) => {
    if (window.confirm('¿Eliminar tarea permanentemente?')) await deleteDoc(doc(db, 'users', user.uid, 'tasks', id));
  };

  const toggleStatus = async (task) => {
    await updateDoc(doc(db, 'users', user.uid, 'tasks', task.id), { isCompleted: !task.isCompleted });
  };

  const movePriority = async (task, newPrio) => {
    await updateDoc(doc(db, 'users', user.uid, 'tasks', task.id), { priority: newPrio });
  };

  // Filtrado
  const filtered = tasks.filter(t => {
    if (activeTab === 'completed') return t.isCompleted;
    const match = (t.priority || 'medium') === activeTab;
    return showCompletedInTabs ? match : match && !t.isCompleted;
  });

  const getCount = (prio) => {
    if (prio === 'completed') return tasks.filter(t => t.isCompleted).length;
    return tasks.filter(t => (t.priority || 'medium') === prio && !t.isCompleted).length;
  };

  if (errorMsg) return <div className="flex h-screen items-center justify-center text-red-500">{errorMsg}</div>;

  // --- UI Layout ---
  return (
    <div className="flex h-screen bg-[#F3F4F6] font-sans text-slate-800 overflow-hidden">
      
      {/* Sidebar (Desktop) */}
      <aside className="hidden md:flex flex-col w-64 bg-white border-r border-slate-200 h-full">
        <div className="p-6 pb-2">
          <div className="flex items-center gap-2 mb-8">
            <div className="bg-indigo-600 p-2 rounded-lg">
              <CheckSquare size={20} className="text-white" />
            </div>
            <h1 className="font-bold text-xl tracking-tight text-slate-900">Agenda Pro</h1>
          </div>
          
          <button 
            onClick={() => { setCurrentTask(null); setIsModalOpen(true); }}
            className="w-full bg-indigo-600 hover:bg-indigo-700 text-white p-3 rounded-xl font-semibold shadow-lg shadow-indigo-100 transition-all flex items-center justify-center gap-2 mb-6"
          >
            <Plus size={20}/> Nueva Tarea
          </button>
        </div>

        <nav className="flex-1 px-4 space-y-1 overflow-y-auto">
          <SidebarItem 
            id="high" label="Urgente" icon={<Flame size={18}/>} 
            active={activeTab} onClick={setActiveTab} count={getCount('high')} color="text-red-500"
          />
          <SidebarItem 
            id="medium" label="Normal" icon={<ClipboardList size={18}/>} 
            active={activeTab} onClick={setActiveTab} count={getCount('medium')} color="text-blue-500"
          />
          <SidebarItem 
            id="low" label="Puede Esperar" icon={<Coffee size={18}/>} 
            active={activeTab} onClick={setActiveTab} count={getCount('low')} color="text-amber-500"
          />
          <div className="my-4 border-t border-slate-100"></div>
          <SidebarItem 
            id="completed" label="Historial" icon={<CheckCircle2 size={18}/>} 
            active={activeTab} onClick={setActiveTab} count={getCount('completed')} color="text-green-600"
          />
        </nav>

        <div className="p-4 border-t border-slate-100">
           {user && !user.isAnonymous ? (
              <div className="flex items-center gap-3 p-2 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer" onClick={handleLogout} title="Cerrar sesión">
                {user.photoURL ? <img src={user.photoURL} alt="" className="w-8 h-8 rounded-full"/> : <UserCircle size={32} className="text-slate-300"/>}
                <div className="flex-1 min-w-0">
                   <p className="text-sm font-medium text-slate-900 truncate">{user.displayName}</p>
                   <p className="text-xs text-slate-400">Clic para salir</p>
                </div>
                <LogOut size={16} className="text-slate-400"/>
              </div>
           ) : (
             <button onClick={loginWithGoogle} className="w-full flex items-center justify-center gap-2 border border-slate-200 p-2.5 rounded-lg text-sm font-medium hover:bg-slate-50 text-slate-600">
               <img src="https://www.gstatic.com/firebasejs/ui/2.0.0/images/auth/google.svg" className="w-4 h-4" alt="G" />
               Sincronizar cuenta
             </button>
           )}
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col h-full overflow-hidden relative">
        
        {/* Mobile Header */}
        <div className="md:hidden bg-white p-4 flex justify-between items-center border-b border-slate-200">
          <div className="flex items-center gap-2 font-bold text-lg">
             <CheckSquare className="text-indigo-600"/> Agenda
          </div>
          <button onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)} className="p-2 bg-slate-100 rounded-md">
            <Menu size={20}/>
          </button>
        </div>

        {/* Mobile Menu Overlay */}
        {isMobileMenuOpen && (
          <div className="md:hidden absolute top-[60px] left-0 right-0 bg-white border-b shadow-xl z-30 p-4 space-y-2">
            <button onClick={() => { setActiveTab('high'); setIsMobileMenuOpen(false); }} className="w-full text-left p-3 rounded-lg bg-red-50 text-red-700 font-medium">🔥 Urgente</button>
            <button onClick={() => { setActiveTab('medium'); setIsMobileMenuOpen(false); }} className="w-full text-left p-3 rounded-lg bg-blue-50 text-blue-700 font-medium">📝 Normal</button>
            <button onClick={() => { setActiveTab('low'); setIsMobileMenuOpen(false); }} className="w-full text-left p-3 rounded-lg bg-amber-50 text-amber-700 font-medium">☕ Espera</button>
            <button onClick={() => { setActiveTab('completed'); setIsMobileMenuOpen(false); }} className="w-full text-left p-3 rounded-lg bg-green-50 text-green-700 font-medium">✅ Historial</button>
            <div className="border-t pt-2 mt-2">
               <button onClick={() => { setCurrentTask(null); setIsModalOpen(true); setIsMobileMenuOpen(false); }} className="w-full bg-indigo-600 text-white p-3 rounded-lg font-bold">+ Nueva Tarea</button>
            </div>
          </div>
        )}

        {/* Content Area */}
        <div className="flex-1 overflow-y-auto p-4 md:p-10">
          <div className="max-w-5xl mx-auto">
            {/* Header de la Sección */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
              <div>
                <h2 className="text-2xl font-bold text-slate-800 flex items-center gap-2">
                  {activeTab === 'high' && '🔥 Prioridad Alta'}
                  {activeTab === 'medium' && '📝 Tareas Normales'}
                  {activeTab === 'low' && '☕ Puede Esperar'}
                  {activeTab === 'completed' && '✅ Historial Completado'}
                </h2>
                <p className="text-slate-500 mt-1 text-sm">
                  {filtered.length} tareas en esta sección
                </p>
              </div>
              
              {activeTab !== 'completed' && (
                <div className="flex items-center gap-2 bg-white px-3 py-1.5 rounded-full border border-slate-200 shadow-sm text-sm">
                   <CheckCircle2 size={16} className={showCompletedInTabs ? "text-indigo-500" : "text-slate-300"}/>
                   <label className="cursor-pointer select-none font-medium text-slate-600">
                     <input type="checkbox" className="hidden" checked={showCompletedInTabs} onChange={e=>setShowCompletedInTabs(e.target.checked)} />
                     Mostrar completadas
                   </label>
                </div>
              )}
            </div>

            {loading ? (
              <div className="text-center py-20 text-slate-400">Cargando tareas...</div>
            ) : filtered.length === 0 ? (
              <div className="text-center py-20 bg-white rounded-2xl border border-dashed border-slate-200">
                <div className="mx-auto w-16 h-16 bg-slate-50 rounded-full flex items-center justify-center mb-4 text-slate-300">
                  <LayoutGrid size={32} />
                </div>
                <h3 className="text-lg font-medium text-slate-500">Todo limpio por aquí</h3>
                <p className="text-sm text-slate-400">No tienes tareas en esta carpeta.</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
                {filtered.map(t => (
                  <CleanTaskCard 
                    key={t.id} task={t} 
                    onDelete={()=>handleDelete(t.id)} 
                    onEdit={()=>{setCurrentTask(t); setIsModalOpen(true);}}
                    onToggle={()=>toggleStatus(t)}
                    onMove={(p)=>movePriority(t,p)}
                    userId={user.uid} db={db}
                  />
                ))}
              </div>
            )}
          </div>
        </div>
      </main>

      {isModalOpen && <TaskFormModal isOpen={isModalOpen} onClose={()=>setIsModalOpen(false)} initialData={currentTask} onSave={handleSave} />}
    </div>
  );
}

// --- Componentes UI Rediseñados ---

function SidebarItem({ id, label, icon, active, onClick, count, color }) {
  const isActive = active === id;
  return (
    <button 
      onClick={() => onClick(id)}
      className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl transition-all duration-200 group ${isActive ? 'bg-indigo-50 text-indigo-700 font-semibold' : 'text-slate-500 hover:bg-slate-50 hover:text-slate-900'}`}
    >
      <div className="flex items-center gap-3">
        <span className={`${isActive ? color : 'text-slate-400 group-hover:text-slate-600'}`}>{icon}</span>
        <span>{label}</span>
      </div>
      {count > 0 && (
        <span className={`text-xs px-2 py-0.5 rounded-md font-medium ${isActive ? 'bg-white text-indigo-600 shadow-sm' : 'bg-slate-100 text-slate-500'}`}>
          {count}
        </span>
      )}
    </button>
  );
}

function CleanTaskCard({ task, onDelete, onEdit, onToggle, onMove, userId, db }) {
  const [expanded, setExpanded] = useState(false);
  const isOverdue = task.dueDate && !task.isCompleted && new Date(task.dueDate.seconds * 1000) < new Date();
  
  const toggleSub = async (idx) => {
    const subs = [...task.subtasks]; subs[idx].completed = !subs[idx].completed;
    await updateDoc(doc(db, 'users', userId, 'tasks', task.id), { subtasks: subs });
  };
  
  return (
    <div className={`group bg-white rounded-2xl p-5 shadow-[0_2px_15px_-3px_rgba(0,0,0,0.07),0_10px_20px_-2px_rgba(0,0,0,0.04)] hover:shadow-[0_8px_30px_rgb(0,0,0,0.12)] transition-all duration-300 border border-transparent hover:border-indigo-100 relative ${task.isCompleted ? 'opacity-60 grayscale-[0.5]' : ''}`}>
      
      {/* Indicador de Estado (Punto de color) */}
      <div className={`absolute top-5 right-5 w-2 h-2 rounded-full ${task.priority === 'high' ? 'bg-red-500' : task.priority === 'low' ? 'bg-amber-400' : 'bg-blue-500'}`}></div>

      <div className="flex items-start gap-4">
        <button onClick={onToggle} className={`mt-0.5 transition-colors ${task.isCompleted ? 'text-green-500' : 'text-slate-200 hover:text-indigo-500'}`}>
          {task.isCompleted ? <CheckCircle2 size={24} className="fill-green-100" /> : <Circle size={24} />}
        </button>
        
        <div className="flex-1 min-w-0">
          <h3 className={`font-semibold text-lg text-slate-800 leading-snug mb-1 ${task.isCompleted ? 'line-through text-slate-400' : ''}`}>
            {task.title}
          </h3>
          
          <div className="flex flex-wrap gap-2 text-xs text-slate-500 mb-3">
            {task.dueDate && (
              <span className={`flex items-center gap-1 ${isOverdue ? 'text-red-500 font-medium' : ''}`}>
                <Clock size={12} /> 
                {new Date(task.dueDate.seconds * 1000).toLocaleDateString('es-ES', {day:'numeric', month:'short'})}
              </span>
            )}
            {task.subtasks?.length > 0 && (
              <span className="flex items-center gap-1 bg-slate-100 px-1.5 py-0.5 rounded text-slate-500">
                <ListTodo size={12}/> {task.subtasks.filter(s=>s.completed).length}/{task.subtasks.length}
              </span>
            )}
          </div>

          {task.description && <p className="text-sm text-slate-500 line-clamp-2 leading-relaxed mb-3">{task.description}</p>}
        </div>
      </div>

      {/* Footer Acciones */}
      <div className="flex items-center justify-between mt-2 pt-3 border-t border-slate-50">
         <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
            <button onClick={onEdit} className="p-1.5 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg"><Edit2 size={16}/></button>
            <button onClick={onDelete} className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg"><Trash2 size={16}/></button>
         </div>
         
         <div className="flex items-center gap-2">
           {!task.isCompleted && (
             <div className="flex bg-slate-50 rounded-lg p-0.5">
               {task.priority !== 'high' && <button onClick={()=>onMove('high')} className="p-1 text-slate-400 hover:text-red-500 rounded hover:bg-white shadow-sm transition-all" title="Mover a Urgente"><Flame size={14}/></button>}
               {(task.priority||'medium') !== 'medium' && <button onClick={()=>onMove('medium')} className="p-1 text-slate-400 hover:text-blue-500 rounded hover:bg-white shadow-sm transition-all" title="Mover a Normal"><ClipboardList size={14}/></button>}
               {task.priority !== 'low' && <button onClick={()=>onMove('low')} className="p-1 text-slate-400 hover:text-amber-500 rounded hover:bg-white shadow-sm transition-all" title="Mover a Espera"><Coffee size={14}/></button>}
             </div>
           )}
           <button onClick={()=>setExpanded(!expanded)} className="p-1 text-slate-400 hover:text-slate-700 transition-transform">
             {expanded ? <ChevronUp size={18}/> : <ChevronDown size={18}/>}
           </button>
         </div>
      </div>

      {expanded && (
        <div className="mt-3 pt-3 border-t border-slate-100 bg-slate-50/50 -mx-5 -mb-5 p-5 rounded-b-2xl">
          {task.processNotes && (
             <div className="mb-4">
               <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Bitácora</span>
               <p className="text-sm text-slate-700 mt-1 whitespace-pre-wrap">{task.processNotes}</p>
             </div>
          )}
          {task.subtasks?.length > 0 && (
            <div>
              <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Checklist</span>
              <div className="mt-2 space-y-2">
                {task.subtasks.map((s,i) => (
                   <div key={i} onClick={()=>toggleSub(i)} className="flex items-center gap-3 cursor-pointer group/sub">
                     <div className={`w-4 h-4 rounded border flex items-center justify-center transition-all ${s.completed ? 'bg-indigo-500 border-indigo-500' : 'border-slate-300 bg-white group-hover/sub:border-indigo-400'}`}>
                        {s.completed && <CheckCircle2 size={12} className="text-white"/>}
                     </div>
                     <span className={`text-sm ${s.completed ? 'line-through text-slate-400' : 'text-slate-700'}`}>{s.text}</span>
                   </div>
                ))}
              </div>
            </div>
          )}
          {!task.processNotes && (!task.subtasks || task.subtasks.length === 0) && (
            <p className="text-xs text-slate-400 italic text-center">No hay detalles adicionales.</p>
          )}
        </div>
      )}
    </div>
  );
}

function TaskFormModal({ isOpen, onClose, initialData, onSave }) {
  const [data, setData] = useState({ title:'', description:'', processNotes:'', priority:'medium', startDate:'', dueDate:'', subtasks:[] });
  const [newSub, setNewSub] = useState('');

  useEffect(() => {
    if (initialData) {
      const fmt = (d) => d ? new Date(d.seconds*1000).toISOString().split('T')[0] : '';
      setData({ ...initialData, startDate: fmt(initialData.startDate), dueDate: fmt(initialData.dueDate), subtasks: initialData.subtasks||[] });
    }
  }, [initialData]);

  const save = (e) => {
    e.preventDefault();
    const d = (s) => s ? Timestamp.fromDate(new Date(s+'T12:00:00')) : null;
    onSave({ ...data, startDate: d(data.startDate), dueDate: d(data.dueDate) });
  };

  // Función para marcar checklist dentro del modal
  const toggleSubInModal = (idx) => {
    const updated = [...data.subtasks];
    updated[idx].completed = !updated[idx].completed;
    setData({...data, subtasks: updated});
  };

  return (
    <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl w-full max-w-2xl shadow-2xl max-h-[95vh] flex flex-col overflow-hidden">
        <div className="p-6 border-b border-slate-100 flex justify-between items-center bg-white">
          <h2 className="text-xl font-bold text-slate-800">{initialData ? 'Editar Tarea' : 'Nueva Tarea'}</h2>
          <button onClick={onClose} className="p-2 hover:bg-slate-100 rounded-full transition-colors text-slate-400 hover:text-slate-600"><X size={20}/></button>
        </div>
        
        <div className="p-6 overflow-y-auto custom-scrollbar">
          <form id="taskForm" onSubmit={save} className="space-y-6">
            <div className="space-y-5">
              
              {/* Bloque Superior: Título y Metadata */}
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1">Título</label>
                <input className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:bg-white outline-none transition-all text-lg font-medium" placeholder="Ej: Reporte Trimestral" value={data.title} onChange={e=>setData({...data, title:e.target.value})} required autoFocus/>
              </div>
              
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                   <label className="block text-xs font-bold text-slate-400 uppercase mb-1">Prioridad</label>
                   <div className="relative">
                     <select className="w-full px-4 py-2.5 bg-white border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500 outline-none appearance-none font-medium text-slate-700" value={data.priority} onChange={e=>setData({...data, priority:e.target.value})}>
                        <option value="high">🔥 Urgente</option>
                        <option value="medium">📝 Normal</option>
                        <option value="low">☕ Puede Esperar</option>
                     </select>
                     <ChevronDown className="absolute right-3 top-3 text-slate-400 pointer-events-none" size={16}/>
                   </div>
                </div>
                <div>
                   <label className="block text-xs font-bold text-slate-400 uppercase mb-1">Entrega</label>
                   <input type="date" className="w-full px-4 py-2.5 bg-white border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500 outline-none text-slate-700" value={data.dueDate} onChange={e=>setData({...data, dueDate:e.target.value})} />
                </div>
                <div>
                   <label className="block text-xs font-bold text-slate-400 uppercase mb-1">Inicio</label>
                   <input type="date" className="w-full px-4 py-2.5 bg-white border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500 outline-none text-slate-700" value={data.startDate} onChange={e=>setData({...data, startDate:e.target.value})} />
                </div>
              </div>

              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1">Descripción</label>
                <textarea 
                  className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:bg-white outline-none transition-all resize-none text-sm leading-relaxed" 
                  placeholder="Detalles generales..." 
                  rows="5" 
                  value={data.description} 
                  onChange={e=>setData({...data, description:e.target.value})} 
                />
              </div>

              {/* SECCIÓN UNIFICADA: BITÁCORA Y SUBTAREAS */}
              <div className="bg-indigo-50/40 p-5 rounded-2xl border border-indigo-100 space-y-4">
                <div className="flex items-center gap-2 text-indigo-700 font-bold text-sm mb-2">
                   <ClipboardList size={18}/> Bitácora y Seguimiento
                </div>

                {/* Notas de Proceso */}
                <div>
                  <label className="block text-xs font-bold text-indigo-400 uppercase mb-1 ml-1">Notas de Avance</label>
                  <textarea 
                    className="w-full px-4 py-3 bg-white border border-indigo-100 rounded-xl focus:ring-2 focus:ring-indigo-500 outline-none transition-all resize-none text-sm" 
                    placeholder="Registra aquí tus avances, bloqueos o ideas del proceso..." 
                    rows="8" 
                    value={data.processNotes} 
                    onChange={e=>setData({...data, processNotes:e.target.value})} 
                  />
                </div>

                {/* Subtareas */}
                <div>
                  <label className="block text-xs font-bold text-indigo-400 uppercase mb-2 ml-1">Checklist de Pasos</label>
                  
                  {/* Lista de Pasos */}
                  <div className="space-y-2 mb-3">
                     {data.subtasks.map((s,i)=>(
                       <div key={i} className="flex items-center gap-3 bg-white px-3 py-2 rounded-lg border border-indigo-50 group hover:border-indigo-200 transition-colors">
                         <button 
                           type="button" 
                           onClick={() => toggleSubInModal(i)}
                           className={`flex-shrink-0 w-5 h-5 rounded border flex items-center justify-center transition-colors ${s.completed ? 'bg-indigo-500 border-indigo-500' : 'border-slate-300 bg-white hover:border-indigo-400'}`}
                         >
                            {s.completed && <CheckCircle2 size={14} className="text-white"/>}
                         </button>
                         <span className={`flex-1 text-sm ${s.completed ? 'line-through text-slate-400' : 'text-slate-700'}`}>{s.text}</span>
                         <button type="button" onClick={()=>setData(p=>({...p, subtasks:p.subtasks.filter((_,x)=>x!==i)}))} className="text-slate-300 hover:text-red-500 opacity-0 group-hover:opacity-100 transition-opacity"><X size={16}/></button>
                       </div>
                     ))}
                  </div>

                  {/* Input Nuevo Paso */}
                  <div className="flex gap-2">
                    <input 
                      className="flex-1 px-4 py-2 bg-white border border-indigo-200 rounded-xl focus:ring-2 focus:ring-indigo-500 outline-none text-sm" 
                      placeholder="Agregar nuevo paso..." 
                      value={newSub} 
                      onChange={e=>setNewSub(e.target.value)} 
                      onKeyDown={e => e.key === 'Enter' && (e.preventDefault(), newSub.trim() && (setData(p=>({...p, subtasks:[...p.subtasks,{text:newSub,completed:false}]})), setNewSub('')))} 
                    />
                    <button 
                      type="button" 
                      onClick={()=>{if(newSub.trim()){setData(p=>({...p, subtasks:[...p.subtasks,{text:newSub,completed:false}]}));setNewSub('');}}} 
                      className="bg-indigo-600 text-white px-4 rounded-xl hover:bg-indigo-700 transition-colors"
                    >
                      <Plus size={20}/>
                    </button>
                  </div>
                </div>
              </div>

            </div>
          </form>
        </div>

        <div className="p-6 border-t border-slate-100 bg-slate-50 flex gap-4">
           <button onClick={onClose} className="flex-1 px-6 py-3 border border-slate-200 text-slate-600 rounded-xl font-bold hover:bg-white transition-all">Cancelar</button>
           <button type="submit" form="taskForm" className="flex-1 px-6 py-3 bg-indigo-600 text-white rounded-xl font-bold hover:bg-indigo-700 shadow-lg shadow-indigo-200 transition-all">Guardar Tarea</button>
        </div>
      </div>
    </div>
  );
}
// Planner Agrícola La Cabaña - PWA multiusuario (Firebase Auth + Firestore)
import { firebaseConfig, SUPERADMIN_EMAIL } from './firebase-config.js';
import { generarReporte, DESTINATARIOS_BASE, normalizarProgramacion, describirProgramacion, NOMBRES_DIA } from './lib/reporte.js';
import { AREAS, AREA_IDS } from './lib/areas.js';

const FB = 'https://www.gstatic.com/firebasejs/11.6.0';
const CONFIGURADO = !!firebaseConfig.apiKey && !firebaseConfig.apiKey.startsWith('PEGAR');

// ---------------------------------------------------------------- Constantes
const ESTADOS = {
  pendiente: { t: 'Pendiente', c: 'gris' },
  en_avance: { t: 'En avance', c: 'azul' },
  ejecutada: { t: 'Ejecutada', c: 'verde' },
  finalizada: { t: 'Finalizada', c: 'oscuro' }
};
const ROLES = { superadmin: 'Super administrador', gerente: 'Gerente', administrador: 'Administrador', pendiente: 'Sin acceso' };
const PRIORIDADES = { alta: 'Alta', media: 'Media', baja: 'Baja' };
const catalogosBase = area => ({ sectores: AREAS[area || 'agricola'].sectores, labores: AREAS[area || 'agricola'].labores });
// Paleta cualitativa de gráficos SAP Fiori Horizon
const COLORES_SECTOR = ['#DF1278', '#8B47D7', '#C87B00', '#75980B', '#049F9A', '#168EFF', '#CC00DC', '#0070F2'];

const IC = {
  inicio: '<svg viewBox="0 0 24 24"><path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z"/></svg>',
  tareas: '<svg viewBox="0 0 24 24"><path d="M10 6h10M10 12h10M10 18h10M3.5 6l1.5 1.5L7.5 5M3.5 12l1.5 1.5 2.5-2.5M3.5 18l1.5 1.5 2.5-2.5"/></svg>',
  revision: '<svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="17" rx="2"/><path d="M3 9h18M8 2v4M16 2v4M8.5 14.5l2.2 2.2 4.8-4.7"/></svg>',
  admin: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>',
  menu: '<svg viewBox="0 0 24 24"><path d="M4 6h16M4 12h16M4 18h16"/></svg>',
  mas: '<svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>',
  salir: '<svg viewBox="0 0 24 24"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/></svg>',
  volver: '<svg viewBox="0 0 24 24"><path d="M15 18l-6-6 6-6"/></svg>',
  agricola: '<svg viewBox="0 0 24 24"><path d="M12 21V11M12 11C12 7 9 4 5 4c0 4 3 7 7 7zM12 13c0-3.5 2.5-6 7-6 0 3.5-2.5 6-7 6z"/></svg>',
  forestal: '<svg viewBox="0 0 24 24"><path d="M12 2l5 7h-3l4 6h-4l3 5H7l3-5H6l4-6H7z"/><path d="M12 20v2"/></svg>',
  transportes: '<svg viewBox="0 0 24 24"><path d="M1 6h13v10H1zM14 9h4l3 3v4h-7z"/><circle cx="5.5" cy="18" r="2"/><circle cx="17.5" cy="18" r="2"/></svg>',
  cambiar: '<svg viewBox="0 0 24 24"><path d="M7 7h13l-3-3M17 17H4l3 3"/></svg>',
  cerrar: '<svg viewBox="0 0 24 24"><path d="M18 6L6 18M6 6l12 12"/></svg>'
};

// ---------------------------------------------------------------- Estado
const state = {
  B: null,
  authListo: false,
  user: null,
  perfil: null,
  datosClave: null,
  tareas: [],
  responsables: [],
  usuarios: [],
  invitaciones: [],
  catalogos: catalogosBase('agricola'),
  area: null,
  reporteCfg: null,
  comentarios: [],
  comentTareaId: null,
  comentUnsub: null,
  unsubs: [],
  perfilUnsub: null,
  filtros: { estado: 'activas', sector: '', responsable: '', q: '' },
  adminTab: null,
  loginTab: 'ingresar',
  loginMsg: null,
  nuevoResp: false,
  prefill: null,
  modal: null,
  ultimaRuta: '',
  enviando: false
};

// ---------------------------------------------------------------- Utilidades
const $ = (s, r = document) => r.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pad = n => String(n).padStart(2, '0');
const fechaStr = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const hoyStr = () => fechaStr(new Date());
const sumarDias = (str, n) => { const [y, m, d] = str.split('-').map(Number); return fechaStr(new Date(y, m - 1, d + n)); };
const fmtFecha = str => { if (!str) return '-'; const [y, m, d] = str.split('-'); return `${d}-${m}-${y}`; };
const toDate = v => !v ? null : typeof v.toDate === 'function' ? v.toDate() : v instanceof Date ? v : new Date(v);
const fmtFechaHora = v => (toDate(v) || new Date()).toLocaleString('es-CL', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
const esActiva = t => t.estado === 'pendiente' || t.estado === 'en_avance';
const esAtrasada = t => esActiva(t) && t.fechaLimite && t.fechaLimite < hoyStr();
const rol = () => state.perfil?.rol;
const esSuper = () => rol() === 'superadmin';
const esGerente = () => rol() === 'superadmin' || rol() === 'gerente';
const areasPermitidas = () => {
  if (esGerente()) return [...AREA_IDS];
  const a = (state.perfil?.areas || []).filter(x => AREAS[x]);
  return a.length ? a : ['agricola'];
};
const AREA = () => AREAS[state.area] || AREAS.agricola;
const claveArea = () => `planner-area-${state.user?.uid}`;
function guardarArea(a) { try { if (a) localStorage.setItem(claveArea(), a); else localStorage.removeItem(claveArea()); } catch (e) { /* sin almacenamiento */ } }
function areaGuardada() { try { return localStorage.getItem(claveArea()); } catch (e) { return null; } }
const yo = () => ({ uid: state.user.uid, nombre: state.perfil?.nombre || state.user.email });
const colorSector = s => { const i = state.catalogos.sectores.indexOf(s); return COLORES_SECTOR[(i < 0 ? 7 : i) % COLORES_SECTOR.length]; };
const rangoEstado = t => ({ pendiente: 0, en_avance: 0, ejecutada: 1, finalizada: 2 }[t.estado] ?? 0);
const ordenTareas = (a, b) => rangoEstado(a) - rangoEstado(b) || String(a.fechaLimite).localeCompare(String(b.fechaLimite));

function toast(msg, error = false) {
  const el = $('#toast');
  el.textContent = msg;
  el.className = 'ver' + (error ? ' error' : '');
  clearTimeout(toast.t);
  toast.t = setTimeout(() => { el.className = ''; }, 2600);
}

function fallo(err) {
  console.error(err);
  const m = err?.code === 'permission-denied' ? 'No tienes permiso para esta acción' : (err?.message || 'Ocurrió un error');
  toast(m, true);
}

function ruta() {
  const h = location.hash.replace(/^#\/?/, '');
  const [vista = 'inicio', id = ''] = h.split('/');
  return { vista, id: decodeURIComponent(id) };
}
const ir = h => { location.hash = h; };

// ---------------------------------------------------------------- Backend Firebase
async function backendFirebase() {
  const [{ initializeApp }, A, F] = await Promise.all([
    import(`${FB}/firebase-app.js`),
    import(`${FB}/firebase-auth.js`),
    import(`${FB}/firebase-firestore.js`)
  ]);
  const app = initializeApp(firebaseConfig);
  const auth = A.getAuth(app);
  let db;
  try {
    db = F.initializeFirestore(app, { localCache: F.persistentLocalCache({ tabManager: F.persistentMultipleTabManager() }) });
  } catch (e) {
    db = F.getFirestore(app);
  }
  const ref = path => F.doc(db, ...path.split('/'));
  const col = path => F.collection(db, ...path.split('/'));
  const datos = d => ({ id: d.id, ...d.data({ serverTimestamps: 'estimate' }) });

  return {
    demo: false,
    ahora: () => F.serverTimestamp(),
    onUser: cb => A.onAuthStateChanged(auth, cb),
    login: (e, p) => A.signInWithEmailAndPassword(auth, e, p),
    registrar: (e, p) => A.createUserWithEmailAndPassword(auth, e, p),
    salir: () => A.signOut(auth),
    recuperar: e => A.sendPasswordResetEmail(auth, e),
    token: () => auth.currentUser?.getIdToken(),
    async asegurarPerfil(user, nombre) {
      const r = ref(`usuarios/${user.uid}`);
      const s = await F.getDoc(r);
      if (s.exists()) return;
      const email = (user.email || '').toLowerCase();
      let nuevoRol = 'pendiente', activo = false, areas = [];
      if (email === SUPERADMIN_EMAIL.toLowerCase()) { nuevoRol = 'superadmin'; activo = true; }
      else {
        try {
          const inv = await F.getDoc(ref(`invitaciones/${email}`));
          if (inv.exists()) { nuevoRol = inv.data().rol; activo = true; nombre = nombre || inv.data().nombre; areas = inv.data().areas || ['agricola']; }
        } catch (e) { /* sin invitación */ }
      }
      await F.setDoc(r, { email, nombre: nombre || email.split('@')[0], rol: nuevoRol, activo, areas, creadoEn: F.serverTimestamp() });
      if (activo && nuevoRol !== 'superadmin') { try { await F.deleteDoc(ref(`invitaciones/${email}`)); } catch (e) { /* ok */ } }
    },
    watchDoc: (path, cb) => F.onSnapshot(ref(path), s => cb(s.exists() ? datos(s) : null), fallo),
    watchCol: (path, campo, cb, filtro) => filtro
      // Con filtro se ordena en el teléfono para no requerir índices compuestos
      ? F.onSnapshot(F.query(col(path), F.where(...filtro)), s => cb(s.docs.map(datos).sort((a, b) => String(a[campo] ?? '').localeCompare(String(b[campo] ?? ''), 'es'))), fallo)
      : F.onSnapshot(F.query(col(path), F.orderBy(campo)), s => cb(s.docs.map(datos)), fallo),
    leerCol: async path => (await F.getDocs(col(path))).docs.map(datos),
    nuevoId: path => F.doc(col(path)).id,
    set: (path, data, merge = false) => F.setDoc(ref(path), data, { merge }),
    update: (path, data) => F.updateDoc(ref(path), data),
    del: path => F.deleteDoc(ref(path)),
    async lote(ops) {
      const b = F.writeBatch(db);
      for (const o of ops) {
        if (o.op === 'set') b.set(ref(o.path), o.data, { merge: !!o.merge });
        else if (o.op === 'update') b.update(ref(o.path), o.data);
        else if (o.op === 'del') b.delete(ref(o.path));
      }
      return b.commit();
    }
  };
}

// ---------------------------------------------------------------- Backend DEMO (en memoria)
function backendDemo() {
  const store = new Map(); // path de colección -> Map(id -> data)
  const watchers = new Set();
  let seq = 1;
  const colDe = p => { if (!store.has(p)) store.set(p, new Map()); return store.get(p); };
  const partir = path => { const i = path.lastIndexOf('/'); return [path.slice(0, i), path.slice(i + 1)]; };
  const notificar = () => queueMicrotask(() => watchers.forEach(w => w()));
  const user = { uid: 'demo-uid', email: SUPERADMIN_EMAIL };
  const ahora = () => new Date();
  const B = {
    demo: true,
    ahora,
    onUser: cb => { setTimeout(() => cb(user), 50); return () => {}; },
    login: async () => {}, registrar: async () => {}, recuperar: async () => {},
    salir: async () => { toast('En modo demo no se cierra sesión'); },
    token: async () => null,
    asegurarPerfil: async () => {},
    watchDoc(path, cb) {
      const f = () => { const [c, id] = partir(path); const d = colDe(c).get(id); cb(d ? { id, ...structuredClone(d) } : null); };
      watchers.add(f); f(); return () => watchers.delete(f);
    },
    leerCol: async path => [...colDe(path).entries()].map(([id, d]) => ({ id, ...structuredClone(d) })),
    watchCol(path, campo, cb, filtro) {
      const f = () => cb([...colDe(path).entries()].map(([id, d]) => ({ id, ...structuredClone(d) }))
        .filter(x => !filtro || x[filtro[0]] === filtro[2])
        .sort((a, b) => String(a[campo] instanceof Date ? a[campo].getTime() : a[campo]).localeCompare(String(b[campo] instanceof Date ? b[campo].getTime() : b[campo]), undefined, { numeric: true })));
      watchers.add(f); f(); return () => watchers.delete(f);
    },
    nuevoId: () => 'd' + (seq++),
    async set(path, data, merge = false) { const [c, id] = partir(path); const m = colDe(c); m.set(id, merge ? { ...(m.get(id) || {}), ...data } : { ...data }); notificar(); },
    async update(path, data) { const [c, id] = partir(path); const m = colDe(c); m.set(id, { ...(m.get(id) || {}), ...data }); notificar(); },
    async del(path) { const [c, id] = partir(path); colDe(c).delete(id); notificar(); },
    async lote(ops) { for (const o of ops) { if (o.op === 'set') await B.set(o.path, o.data, o.merge); else if (o.op === 'update') await B.update(o.path, o.data); else await B.del(o.path); } }
  };

  // Datos de ejemplo
  const hoy = hoyStr();
  const d = n => sumarDias(hoy, n);
  const hace = h => new Date(Date.now() - h * 3600e3);
  colDe('usuarios').set('demo-uid', { email: SUPERADMIN_EMAIL, nombre: 'Rodrigo Briones', rol: 'superadmin', activo: true, ultimaConexion: new Date() });
  colDe('usuarios').set('u2', { email: 'gerente@ejemplo.cl', nombre: 'Gerente General', rol: 'gerente', activo: true, ultimaConexion: new Date(Date.now() - 26 * 3600e3) });
  colDe('usuarios').set('u3', { email: 'admin.campo@ejemplo.cl', nombre: 'Administrador de Campo', rol: 'administrador', activo: true, areas: ['agricola'], ultimaConexion: new Date(Date.now() - 40 * 60e3) });
  colDe('usuarios').set('u5', { email: 'jefe.forestal@ejemplo.cl', nombre: 'Jefe Forestal', rol: 'administrador', activo: true, areas: ['forestal', 'transportes'], ultimaConexion: new Date(Date.now() - 5 * 864e5) });
  colDe('usuarios').set('u4', { email: 'nuevo@ejemplo.cl', nombre: 'Usuario nuevo', rol: 'pendiente', activo: false });
  const resp = [['r1', 'Juan Pérez', 'Capataz cerezos'], ['r2', 'Pedro Soto', 'Encargado de riego'], ['r3', 'María González', 'Jefa de huerto'], ['r4', 'Luis Contreras', 'Tractorista']];
  resp.forEach(([id, nombre, cargo]) => colDe('responsables').set(id, { nombre, cargo, activo: true, area: 'agricola' }));
  const respOtros = [['r5', 'Carlos Muñoz', 'Jefe de faena', 'forestal'], ['r6', 'Jorge Riquelme', 'Brigadista', 'forestal'], ['r7', 'Hugo Sandoval', 'Mecánico', 'transportes'], ['r8', 'Patricio Lagos', 'Conductor', 'transportes']];
  respOtros.forEach(([id, nombre, cargo, area]) => colDe('responsables').set(id, { nombre, cargo, activo: true, area }));
  resp.push(...respOtros);
  const T = [
    ['t1', 'Poda de formación cuarteles 1 al 4', 'Cerezos 2024', 'Poda', 'Cuarteles 1-4', 'r3', 'alta', d(-12), d(-2), 'en_avance', 60],
    ['t2', 'Aplicación de fungicida post cosecha', 'Cerezos 2018', 'Aplicación fitosanitaria', 'Todo el huerto', 'r1', 'alta', d(-3), d(2), 'pendiente', 0],
    ['t3', 'Revisión y limpieza de filtros de riego', 'Cerezos 2018', 'Mantención de riego', 'Caseta riego norte', 'r2', 'media', d(-6), d(-1), 'ejecutada', 100],
    ['t4', 'Fertilización nitrogenada maíz', 'Maíz', 'Fertilización', 'Potrero 2', 'r4', 'alta', d(-1), d(4), 'en_avance', 35],
    ['t5', 'Control de malezas sobre hilera', 'Cerezos 2024', 'Control de malezas', 'Cuarteles 5-8', 'r1', 'media', d(1), d(9), 'pendiente', 0],
    ['t6', 'Monitoreo de trips y pulgón', 'Cerezos 2018', 'Monitoreo de plagas', '', 'r3', 'baja', d(-10), d(-6), 'finalizada', 100],
    ['t7', 'Riego por surco maíz', 'Maíz', 'Riego', 'Potrero 1 y 2', 'r2', 'media', d(0), d(6), 'pendiente', 0],
    ['t8', 'Mantención tractor New Holland', 'Maíz', 'Mantención de maquinaria', 'Taller', 'r4', 'baja', d(-4), d(-3), 'en_avance', 80],
    ['f1', 'Plantación pino radiata', 'Predio principal', 'Plantación', 'Rodal 12', 'r5', 'alta', d(-5), d(10), 'en_avance', 40, 'forestal'],
    ['f2', 'Limpieza de cortafuegos', 'Predio principal', 'Cortafuegos y prevención de incendios', 'Deslinde norte', 'r6', 'alta', d(-8), d(-1), 'en_avance', 70, 'forestal'],
    ['f3', 'Mantención camino interior', 'Predio principal', 'Construcción y mantención de caminos', 'Camino a rodal 8', 'r5', 'media', d(0), d(14), 'pendiente', 0, 'forestal'],
    ['v1', 'Mantención 10.000 km', 'Camiones', 'Mantención preventiva', 'Camión AB-CD-12', 'r7', 'alta', d(-2), d(1), 'en_avance', 50, 'transportes'],
    ['v2', 'Revisión técnica', 'Camiones', 'Revisión técnica', 'Camión GH-JK-34', 'r8', 'media', d(1), d(5), 'pendiente', 0, 'transportes'],
    ['v3', 'Cambio de neumáticos traseros', 'Vehículos livianos', 'Cambio de neumáticos', 'Camioneta LM-NP-56', 'r7', 'baja', d(-6), d(-2), 'ejecutada', 100, 'transportes']
  ];
  T.forEach(([id, titulo, sector, labor, cuartel, rid, prioridad, fechaInicio, fechaLimite, estado, avance, area = 'agricola']) => {
    const r = resp.find(x => x[0] === rid);
    const t = { area, titulo, sector, labor, cuartel, responsableId: rid, responsableNombre: r[1], prioridad, fechaInicio, fechaLimite, estado, avance, descripcion: '', creadoPor: { uid: 'demo-uid', nombre: 'Rodrigo Briones' }, creadoEn: hace(240), actualizadoEn: hace(5) };
    if (estado === 'ejecutada' || estado === 'finalizada') t.ejecutadaEn = hace(estado === 'ejecutada' ? 20 : 130);
    if (estado === 'finalizada') { t.finalizadaEn = hace(100); t.finalizadaPor = 'Gerente General'; }
    colDe('tareas').set(id, t);
    colDe(`tareas/${id}/comentarios`).set(id + 'c0', { tipo: 'estado', texto: 'Tarea creada', autorUid: 'demo-uid', autorNombre: 'Rodrigo Briones', fecha: hace(240) });
    if (avance > 0) {
      const c = { tipo: 'avance', texto: `Avance ${avance}%: trabajo en curso según lo planificado.`, avance, autorUid: 'u3', autorNombre: 'Administrador de Campo', fecha: hace(6) };
      colDe(`tareas/${id}/comentarios`).set(id + 'c1', c);
      t.ultimoComentario = { texto: c.texto, autorNombre: c.autorNombre, fecha: c.fecha };
    }
  });
  Object.assign(colDe('tareas').get('t4'), { medicion: 'cantidad', unidad: 'ha', cantidadTotal: 12, cantidadEjecutada: 4.2 });
  Object.assign(colDe('tareas').get('f1'), { medicion: 'cantidad', unidad: 'ha', cantidadTotal: 35, cantidadEjecutada: 14 });
  Object.assign(colDe('tareas').get('t5'), { medicion: 'cantidad', unidad: 'plantas', cantidadTotal: 3200, cantidadEjecutada: 0 });
  colDe('tareas').get('t1').descripcion = 'Dejar 3 a 4 ramas madre por planta. Retirar chupones y ramas mal ubicadas. Sellar cortes mayores a 2 cm.';
  return B;
}

// ---------------------------------------------------------------- Ciclo de datos
function pararDatos() {
  state.unsubs.forEach(u => { try { u(); } catch (e) { /* ok */ } });
  state.unsubs = [];
  if (state.comentUnsub) { state.comentUnsub(); state.comentUnsub = null; state.comentTareaId = null; }
}

function iniciarDatos() {
  pararDatos();
  const B = state.B;
  const area = state.area;
  state.datosClave = `${rol()}|${area}`;
  state.tareas = []; state.responsables = [];
  state.catalogos = catalogosBase(area);
  state.unsubs.push(B.watchCol('tareas', 'fechaLimite', l => { state.tareas = l; render(); }, ['area', '==', area]));
  state.unsubs.push(B.watchCol('responsables', 'nombre', l => { state.responsables = l; render(); }, ['area', '==', area]));
  state.unsubs.push(B.watchDoc(`config/${AREAS[area].catDoc}`, d => {
    const base = catalogosBase(area);
    state.catalogos = {
      sectores: d?.sectores?.length ? d.sectores : base.sectores,
      labores: d?.labores?.length ? d.labores : base.labores
    };
    render();
  }));
  if (esGerente()) state.unsubs.push(B.watchDoc('config/reporte', d => { state.reporteCfg = d; render(); }));
  if (esSuper()) {
    state.unsubs.push(B.watchCol('usuarios', 'email', l => { state.usuarios = l; render(); }));
    state.unsubs.push(B.watchCol('invitaciones', 'email', l => { state.invitaciones = l; render(); }));
    migrarAreas();
  }
}

// Las tareas y responsables creados antes de existir las áreas quedan en el área Agrícola
async function migrarAreas() {
  if (state.migrado || state.B.demo) return;
  state.migrado = true;
  try {
    for (const c of ['tareas', 'responsables']) {
      const sinArea = (await state.B.leerCol(c)).filter(x => !x.area);
      for (let i = 0; i < sinArea.length; i += 400) {
        await state.B.lote(sinArea.slice(i, i + 400).map(x => ({ op: 'update', path: `${c}/${x.id}`, data: { area: 'agricola' } })));
      }
    }
  } catch (e) { console.warn('Migración de áreas', e); }
}

// Registra la última conexión del usuario (como máximo cada 10 minutos)
function registrarConexion() {
  if (!state.user || !state.B || state.B.demo) return;
  const ahora = Date.now();
  if (state.ultimaMarca && ahora - state.ultimaMarca < 10 * 60e3) return;
  state.ultimaMarca = ahora;
  state.B.update(`usuarios/${state.user.uid}`, { ultimaConexion: state.B.ahora() }).catch(() => {});
}

function haceCuanto(v) {
  const d = toDate(v);
  if (!d) return 'Nunca';
  const min = (Date.now() - d.getTime()) / 60000;
  if (min < 5) return 'En línea ahora';
  if (min < 60) return `Hace ${Math.round(min)} min`;
  const hora = d.toLocaleTimeString('es-CL', { hour: '2-digit', minute: '2-digit' });
  const hoy = new Date();
  if (d.toDateString() === hoy.toDateString()) return `Hoy ${hora}`;
  const ayer = new Date(hoy); ayer.setDate(hoy.getDate() - 1);
  if (d.toDateString() === ayer.toDateString()) return `Ayer ${hora}`;
  return `${d.toLocaleDateString('es-CL', { day: '2-digit', month: '2-digit', year: 'numeric' })} ${hora}`;
}

function elegirArea(a) {
  if (!areasPermitidas().includes(a)) return;
  state.area = a;
  guardarArea(a);
  state.filtros = { estado: 'activas', sector: '', responsable: '', q: '' };
  iniciarDatos();
  if (ruta().vista !== 'inicio') ir('#/inicio'); else render();
}

// Decide el área al cargar el perfil (o si cambiaron sus áreas)
function resolverArea() {
  const permitidas = areasPermitidas();
  if (state.area && permitidas.includes(state.area)) return;
  const g = areaGuardada();
  state.area = g && permitidas.includes(g) ? g : (permitidas.length === 1 ? permitidas[0] : null);
}

function sincronizarComentarios(id) {
  if (state.comentTareaId === id) return;
  if (state.comentUnsub) state.comentUnsub();
  state.comentarios = [];
  state.comentTareaId = id;
  state.comentUnsub = id ? state.B.watchCol(`tareas/${id}/comentarios`, 'fecha', l => { state.comentarios = l; render(); }) : null;
}

// ---------------------------------------------------------------- Operaciones de tareas
function registrarCambio(t, cambios, log) {
  const B = state.B;
  const ops = [];
  const c = { ...cambios, actualizadoEn: B.ahora() };
  if (log) {
    const cid = B.nuevoId(`tareas/${t.id}/comentarios`);
    const entrada = { ...log, autorUid: yo().uid, autorNombre: yo().nombre, fecha: B.ahora() };
    ops.push({ op: 'set', path: `tareas/${t.id}/comentarios/${cid}`, data: entrada });
    c.ultimoComentario = { texto: entrada.texto, autorNombre: entrada.autorNombre, fecha: B.ahora() };
  }
  ops.push({ op: 'update', path: `tareas/${t.id}`, data: c });
  // No esperamos al servidor: con caché offline el cambio se ve al instante y se sincroniza al volver la señal
  B.lote(ops).catch(fallo);
}

function crearTarea(data) {
  const B = state.B;
  const id = B.nuevoId('tareas');
  const cid = B.nuevoId(`tareas/${id}/comentarios`);
  const log = { tipo: 'estado', texto: 'Tarea creada', autorUid: yo().uid, autorNombre: yo().nombre, fecha: B.ahora() };
  B.lote([
    { op: 'set', path: `tareas/${id}`, data: { ...data, area: state.area, estado: 'pendiente', avance: 0, creadoPor: yo(), creadoEn: B.ahora(), actualizadoEn: B.ahora(), ultimoComentario: { texto: log.texto, autorNombre: log.autorNombre, fecha: B.ahora() } } },
    { op: 'set', path: `tareas/${id}/comentarios/${cid}`, data: log }
  ]).catch(fallo);
  return id;
}

// ---------------------------------------------------------------- Componentes
const badgeEstado = t => {
  if (esAtrasada(t)) return `<span class="badge rojo">Atrasada</span>`;
  const e = ESTADOS[t.estado] || ESTADOS.pendiente;
  return `<span class="badge ${e.c}">${e.t}</span>`;
};
const barra = (v, txt = true) => {
  const p = Math.max(0, Math.min(100, Number(v) || 0));
  return `<div class="barra"><i style="width:${p}%"></i></div>${txt ? `<div class="barra-txt">${p}% avance</div>` : ''}`;
};

function tarjeta(t) {
  const atr = esAtrasada(t);
  const meta = [t.labor, t.cuartel].filter(Boolean).map(esc).join(' · ');
  return `<a class="tarjeta ${atr ? 'atrasada' : ''}" href="#/tarea/${encodeURIComponent(t.id)}" style="--c:${colorSector(t.sector)}">
    <div class="tarjeta-top"><span class="sector" style="--c:${colorSector(t.sector)}">${esc(t.sector)}</span>${badgeEstado(t)}</div>
    <div class="tarjeta-titulo">${t.prioridad === 'alta' ? '<span class="prio-alta">ALTA</span>' : ''}${esc(t.titulo)}</div>
    ${meta ? `<div class="tarjeta-meta"><span>${meta}</span></div>` : ''}
    <div class="tarjeta-meta"><span>👤 ${esc(t.responsableNombre || 'Sin responsable')}</span><span class="${atr ? 'rojo-txt' : ''}">📅 ${fmtFecha(t.fechaLimite)}</span></div>
    ${t.estado === 'finalizada' ? '' : `${barra(t.avance, false)}<div class="barra-txt">${textoAvance(t)}</div>`}
  </a>`;
}

const UNIDADES = ['ha', 'plantas', 'árboles', 'hileras', 'cuarteles', 'metros', 'kg', 'litros', 'sacos', 'bins', 'jornadas', 'horas'];
const porCantidad = t => t.medicion === 'cantidad' && Number(t.cantidadTotal) > 0;
const fmtNum = n => (Number(n) || 0).toLocaleString('es-CL', { maximumFractionDigits: 2 });
const pctDe = (hecho, total) => total > 0 ? Math.max(0, Math.min(100, Math.round(hecho / total * 100))) : 0;
const textoAvance = t => porCantidad(t)
  ? `${fmtNum(t.cantidadEjecutada)} / ${fmtNum(t.cantidadTotal)} ${esc(t.unidad || '')} · ${Number(t.avance) || 0}%`
  : `${Number(t.avance) || 0}% avance`;

const listaTarjetas = (lista, vacio = 'No hay tareas') => lista.length ? `<div class="lista">${lista.map(tarjeta).join('')}</div>` : `<div class="caja vacio">${vacio}</div>`;

// ---------------------------------------------------------------- Vistas
function vistaLogin() {
  const tab = state.loginTab;
  const msg = state.loginMsg ? `<div class="${state.loginMsg.ok ? 'ok' : 'error'}">${esc(state.loginMsg.t)}</div>` : '';
  let form = '';
  if (tab === 'ingresar') form = `
    <form data-form="login">
      <label class="campo"><span>Correo</span><input type="email" name="email" id="l-email" required autocomplete="email"></label>
      <label class="campo"><span>Contraseña</span><input type="password" name="pass" id="l-pass" required autocomplete="current-password"></label>
      <button class="btn bloque" type="submit">Ingresar</button>
      <div style="text-align:center;margin-top:8px"><button type="button" class="btn link" data-action="login-tab" data-tab="recuperar">¿Olvidaste tu contraseña?</button></div>
    </form>`;
  else if (tab === 'registro') form = `
    <form data-form="registro">
      <label class="campo"><span>Nombre y apellido</span><input type="text" name="nombre" id="r-nombre" required autocomplete="name"></label>
      <label class="campo"><span>Correo</span><input type="email" name="email" id="r-email" required autocomplete="email"></label>
      <label class="campo"><span>Contraseña (mínimo 6 caracteres)</span><input type="password" name="pass" id="r-pass" required minlength="6" autocomplete="new-password"></label>
      <button class="btn bloque" type="submit">Crear cuenta</button>
      <p class="ayuda">Si el Super administrador te invitó, entrarás directo con tu perfil. Si no, tu cuenta quedará esperando aprobación.</p>
    </form>`;
  else form = `
    <form data-form="recuperar">
      <label class="campo"><span>Correo</span><input type="email" name="email" id="p-email" required></label>
      <button class="btn bloque" type="submit">Enviar enlace de recuperación</button>
      <div style="text-align:center;margin-top:8px"><button type="button" class="btn link" data-action="login-tab" data-tab="ingresar">Volver</button></div>
    </form>`;
  return `<div class="login"><div class="caja">
    <div class="logo"><img src="icons/icon-192.png" alt=""><h1>Planner La Cabaña</h1><p>Agrícola · Forestal · Transportes</p></div>
    ${tab !== 'recuperar' ? `<div class="tabs"><button class="${tab === 'ingresar' ? 'activo' : ''}" data-action="login-tab" data-tab="ingresar">Ingresar</button><button class="${tab === 'registro' ? 'activo' : ''}" data-action="login-tab" data-tab="registro">Crear cuenta</button></div>` : ''}
    ${msg}${form}
  </div></div>`;
}

function vistaPendiente() {
  return `<div class="login"><div class="caja" style="text-align:center">
    <div class="logo"><img src="icons/icon-192.png" alt=""><h1>Cuenta en revisión</h1></div>
    <p>Hola <b>${esc(state.perfil?.nombre || '')}</b>. Tu cuenta (${esc(state.user.email)}) fue creada y está esperando que el Super administrador le asigne un perfil.</p>
    <p class="ayuda">Esta pantalla se actualiza sola cuando te den acceso.</p>
    <button class="btn sec" data-action="salir">Cerrar sesión</button>
  </div></div>`;
}

function vistaSelectorArea() {
  const permitidas = areasPermitidas();
  return `<div class="login selector-area"><div class="caja">
    <div class="logo"><img src="icons/icon-192.png" alt=""><h1>Hola, ${esc((state.perfil?.nombre || '').split(' ')[0])}</h1><p>¿En qué área vas a trabajar?</p></div>
    <div class="areas-lista">${permitidas.map(a => {
      const A = AREAS[a];
      return `<button class="area-card" data-action="elegir-area" data-area="${a}" style="--c:${A.color}">
        <span class="area-ic">${IC[a]}</span><span class="area-txt"><b>${A.nombre}</b><small>${A.sub}</small></span><span class="area-flecha">›</span>
      </button>`;
    }).join('')}</div>
    <div style="text-align:center;margin-top:12px"><button class="btn link" data-action="salir">Cerrar sesión</button></div>
  </div></div>`;
}

function vistaInicio() {
  const T = state.tareas;
  const hoy = hoyStr(), en7 = sumarDias(hoy, 7), hace7 = Date.now() - 7 * 864e5;
  const pend = T.filter(t => t.estado === 'pendiente').length;
  const av = T.filter(t => t.estado === 'en_avance').length;
  const atr = T.filter(esAtrasada).sort(ordenTareas);
  const ejec = T.filter(t => t.estado === 'ejecutada').length;
  const fin7 = T.filter(t => t.estado === 'finalizada' && (toDate(t.finalizadaEn)?.getTime() || 0) >= hace7).length;
  const proximas = T.filter(t => esActiva(t) && t.fechaLimite >= hoy && t.fechaLimite <= en7).sort(ordenTareas);

  const sectores = state.catalogos.sectores.map(s => {
    const ts = T.filter(t => t.sector === s);
    const act = ts.filter(esActiva);
    const prom = act.length ? Math.round(act.reduce((a, t) => a + (Number(t.avance) || 0), 0) / act.length) : 0;
    return `<div class="sector-fila">
      <span class="sector" style="--c:${colorSector(s)};justify-self:start;font-size:13px">${esc(s)}</span>
      <span class="nums">${act.length} activas · ${ts.filter(t => t.estado === 'ejecutada' || t.estado === 'finalizada').length} hechas · ${prom}% prom.</span>
      ${barra(prom, false)}
    </div>`;
  }).join('');

  return `
    <h1 class="titulo">Hola, ${esc((state.perfil?.nombre || '').split(' ')[0])} 👋</h1>
    <div class="kpis">
      <button class="kpi" data-action="filtrar" data-estado="pendiente"><div class="n">${pend}</div><div class="t">Pendientes</div></button>
      <button class="kpi azul" data-action="filtrar" data-estado="en_avance"><div class="n">${av}</div><div class="t">En avance</div></button>
      <button class="kpi rojo" data-action="filtrar" data-estado="atrasadas"><div class="n">${atr.length}</div><div class="t">Atrasadas</div></button>
      <button class="kpi ambar" data-action="filtrar" data-estado="ejecutada"><div class="n">${ejec}</div><div class="t">Por finalizar</div></button>
      <button class="kpi verde" data-action="filtrar" data-estado="finalizada"><div class="n">${fin7}</div><div class="t">Finalizadas 7 días</div></button>
    </div>
    <h2 class="seccion">Avance por ${AREA().etCorto}</h2>
    <div class="caja">${sectores}</div>
    <h2 class="seccion">Atrasadas <span class="cuenta">${atr.length}</span></h2>
    ${listaTarjetas(atr, 'Sin tareas atrasadas 🎉')}
    <h2 class="seccion">Vencen en los próximos 7 días <span class="cuenta">${proximas.length}</span></h2>
    ${listaTarjetas(proximas, 'Nada vence esta semana')}`;
}

function vistaTareas() {
  const f = state.filtros;
  const q = f.q.trim().toLowerCase();
  const lista = state.tareas.filter(t => {
    if (f.estado === 'activas' && t.estado === 'finalizada') return false;
    if (f.estado === 'atrasadas' && !esAtrasada(t)) return false;
    if (ESTADOS[f.estado] && t.estado !== f.estado) return false;
    if (f.sector && t.sector !== f.sector) return false;
    if (f.responsable && t.responsableId !== f.responsable) return false;
    if (q && !`${t.titulo} ${t.descripcion || ''} ${t.labor || ''} ${t.cuartel || ''} ${t.responsableNombre || ''}`.toLowerCase().includes(q)) return false;
    return true;
  }).sort(ordenTareas);
  const chips = [['activas', 'Activas'], ['atrasadas', 'Atrasadas'], ['pendiente', 'Pendientes'], ['en_avance', 'En avance'], ['ejecutada', 'Ejecutadas'], ['finalizada', 'Finalizadas'], ['todas', 'Todas']];
  return `
    <h1 class="titulo">Tareas</h1>
    <div class="chips">${chips.map(([k, t]) => `<button class="chip ${f.estado === k ? 'activo' : ''}" data-action="chip" data-estado="${k}">${t}</button>`).join('')}</div>
    <div class="filtros">
      <select id="f-sector" data-filtro="sector"><option value="">${esc(AREA().etSectorPl)}: todos</option>${state.catalogos.sectores.map(s => `<option ${f.sector === s ? 'selected' : ''}>${esc(s)}</option>`).join('')}</select>
      <select id="f-resp" data-filtro="responsable"><option value="">Todos los responsables</option>${state.responsables.map(r => `<option value="${esc(r.id)}" ${f.responsable === r.id ? 'selected' : ''}>${esc(r.nombre)}</option>`).join('')}</select>
      <input class="full" type="search" id="f-q" data-filtro="q" placeholder="Buscar tarea, labor, cuartel..." value="${esc(f.q)}">
    </div>
    <div class="ayuda" style="margin:0 2px 8px">${lista.length} tarea${lista.length === 1 ? '' : 's'}</div>
    ${listaTarjetas(lista, 'No hay tareas con estos filtros')}`;
}

function vistaDetalle(id) {
  const t = state.tareas.find(x => x.id === id);
  if (!t) return `<a class="volver" href="#/tareas">${IC.volver} Tareas</a><div class="caja vacio">Tarea no encontrada o cargando...</div>`;
  sincronizarComentarios(id);
  const finalizada = t.estado === 'finalizada';
  const puedeEditar = !finalizada || esGerente();
  const acciones = [];
  if (!finalizada && t.estado !== 'ejecutada') acciones.push(`<button class="btn" data-action="ejecutar">✔ Marcar ejecutada</button>`);
  if (t.estado === 'ejecutada' && esGerente()) acciones.push(`<button class="btn ambar" data-action="finalizar">🔒 Finalizar</button>`);
  if ((t.estado === 'ejecutada' || finalizada) && esGerente()) acciones.push(`<button class="btn sec" data-action="reabrir">Reabrir</button>`);
  if (puedeEditar) acciones.push(`<a class="btn sec" href="#/editar/${encodeURIComponent(t.id)}">Editar</a>`);
  acciones.push(`<button class="btn sec" data-action="duplicar">Duplicar</button>`);
  if (esGerente()) acciones.push(`<button class="btn sec" style="color:var(--rojo)" data-action="eliminar">Eliminar</button>`);

  const ejecInfo = t.ejecutadaEn ? `<div><small>Ejecutada</small><b>${fmtFechaHora(t.ejecutadaEn)}</b></div>` : '';
  const finInfo = finalizada ? `<div><small>Finalizada por</small><b>${esc(t.finalizadaPor || '')} ${t.finalizadaEn ? fmtFechaHora(t.finalizadaEn) : ''}</b></div>` : '';

  return `
    <a class="volver" href="#/tareas">${IC.volver} Tareas</a>
    <div class="caja detalle-cab" style="border-left:4px solid ${colorSector(t.sector)}">
      <div class="tarjeta-top"><span class="sector" style="--c:${colorSector(t.sector)}">${esc(t.sector)}</span>${badgeEstado(t)}</div>
      <h1>${t.prioridad === 'alta' ? '<span class="prio-alta">ALTA</span>' : ''}${esc(t.titulo)}</h1>
      <div class="info">
        <div><small>Responsable</small><b>${esc(t.responsableNombre || '-')}</b></div>
        <div><small>Labor</small><b>${esc(t.labor || '-')}</b></div>
        <div><small>Inicio</small><b>${fmtFecha(t.fechaInicio)}</b></div>
        <div><small>Fecha límite</small><b class="${esAtrasada(t) ? 'rojo-txt' : ''}">${fmtFecha(t.fechaLimite)}</b></div>
        <div><small>${esc(AREA().etUbic)}</small><b>${esc(t.cuartel || '-')}</b></div>
        <div><small>Prioridad</small><b>${PRIORIDADES[t.prioridad] || '-'}</b></div>
        <div><small>Medición del avance</small><b>${porCantidad(t) ? `${fmtNum(t.cantidadTotal)} ${esc(t.unidad || '')}` : 'Porcentaje'}</b></div>
        ${ejecInfo}${finInfo}
        <div><small>Creada por</small><b>${esc(t.creadoPor?.nombre || '-')}</b></div>
      </div>
      ${t.descripcion ? `<div class="descripcion">${esc(t.descripcion)}</div>` : ''}
    </div>

    ${!finalizada ? `
    <div class="caja">
      <h2 class="seccion" style="margin-top:0">Registrar avance</h2>
      ${porCantidad(t) ? `
      <div class="avance-cant">
        <div><small>Ejecutado</small><b>${fmtNum(t.cantidadEjecutada)} <span>de ${fmtNum(t.cantidadTotal)} ${esc(t.unidad || '')}</span></b></div>
        <div class="pct">${Number(t.avance) || 0}%</div>
      </div>
      ${barra(t.avance, false)}
      <div class="ayuda" style="margin-top:4px">Faltan ${fmtNum(Math.max(0, (Number(t.cantidadTotal) || 0) - (Number(t.cantidadEjecutada) || 0)))} ${esc(t.unidad || '')}</div>
      <label class="campo" style="margin-top:10px"><span>Cantidad realizada en este avance (${esc(t.unidad || '')})</span>
        <input type="number" id="avance-cant" inputmode="decimal" step="any" placeholder="Ej: 25"></label>
      <p class="ayuda" style="margin-top:-6px">Se suma a lo ya ejecutado. Para corregir un error ingresa un número negativo.</p>` : `
      <div class="avance-ctl">
        <input type="range" id="avance-rango" min="0" max="100" step="5" value="${Number(t.avance) || 0}" data-action-input="rango">
        <output id="avance-out">${Number(t.avance) || 0}%</output>
      </div>`}
      <label class="campo" style="margin-top:8px"><span>Nota del avance (opcional)</span><input type="text" id="avance-nota" placeholder="Ej: terminados cuarteles 1 y 2"></label>
      <button class="btn azul bloque" data-action="avance">Guardar avance</button>
    </div>` : ''}

    <div class="acciones">${acciones.join('')}</div>

    <h2 class="seccion">Observaciones y bitácora <span class="cuenta">${state.comentarios.length}</span></h2>
    <div class="caja">
      <label class="campo"><span>Nueva observación</span><textarea id="comentario-texto" placeholder="Escribe una observación o comentario..."></textarea></label>
      <button class="btn" data-action="comentar">Agregar observación</button>
    </div>
    <div class="caja">
      ${state.comentarios.length ? `<ul class="timeline">${[...state.comentarios].reverse().map(c => `
        <li class="${esc(c.tipo || 'comentario')}">
          <div class="quien"><b>${esc(c.autorNombre || '')}</b> · ${fmtFechaHora(c.fecha)}</div>
          <div class="txt">${esc(c.texto)}</div>
        </li>`).join('')}</ul>` : '<div class="vacio">Sin observaciones todavía</div>'}
    </div>`;
}

function vistaFormulario(id) {
  const editando = !!id;
  const t = editando ? state.tareas.find(x => x.id === id) : (state.prefill || {});
  if (editando && !t) return `<a class="volver" href="#/tareas">${IC.volver} Tareas</a><div class="caja vacio">Cargando...</div>`;
  if (editando && t.estado === 'finalizada' && !esGerente()) return `<div class="caja vacio">Las tareas finalizadas solo las edita el gerente.</div>`;
  const sel = (v, a) => v === a ? 'selected' : '';
  const medicion = state.formMedicion || t.medicion || 'porcentaje';
  const respActivos = state.responsables.filter(r => r.activo !== false || r.id === t.responsableId);
  return `
    <a class="volver" href="${editando ? `#/tarea/${encodeURIComponent(id)}` : '#/tareas'}">${IC.volver} ${editando ? 'Volver a la tarea' : 'Tareas'}</a>
    <h1 class="titulo">${editando ? 'Editar tarea' : 'Nueva tarea'}</h1>
    <form class="caja" data-form="tarea" data-id="${esc(id || '')}">
      <label class="campo"><span>Tarea *</span><input type="text" name="titulo" id="t-titulo" required maxlength="140" value="${esc(t.titulo || '')}" placeholder="${esc(AREA().phTitulo)}"></label>
      <div class="dos">
        <label class="campo"><span>${esc(AREA().etSector)} *</span><select name="sector" id="t-sector" required>
          <option value="">Elegir...</option>${state.catalogos.sectores.map(s => `<option ${sel(s, t.sector)}>${esc(s)}</option>`).join('')}</select></label>
        <label class="campo"><span>Labor</span><select name="labor" id="t-labor">
          <option value="">Elegir...</option>${state.catalogos.labores.map(s => `<option ${sel(s, t.labor)}>${esc(s)}</option>`).join('')}</select></label>
      </div>
      <label class="campo"><span>${esc(AREA().etUbic)}</span><input type="text" name="cuartel" id="t-cuartel" value="${esc(t.cuartel || '')}" placeholder="${esc(AREA().phUbic)}"></label>
      <label class="campo"><span>Responsable de la ejecución *</span><select name="responsableId" id="t-resp" required data-change="resp">
        <option value="">Elegir...</option>
        ${respActivos.map(r => `<option value="${esc(r.id)}" ${sel(r.id, t.responsableId)}>${esc(r.nombre)}${r.cargo ? ' · ' + esc(r.cargo) : ''}</option>`).join('')}
        <option value="__nuevo" ${state.nuevoResp ? 'selected' : ''}>+ Agregar nuevo responsable</option>
      </select></label>
      ${state.nuevoResp ? `<div class="dos">
        <label class="campo"><span>Nombre nuevo responsable *</span><input type="text" name="respNombre" id="t-resp-nombre" required></label>
        <label class="campo"><span>Cargo</span><input type="text" name="respCargo" id="t-resp-cargo" placeholder="Ej: Capataz"></label>
      </div>` : ''}
      <div class="dos">
        <label class="campo"><span>Fecha inicio</span><input type="date" name="fechaInicio" id="t-inicio" value="${esc(t.fechaInicio || (editando ? '' : hoyStr()))}"></label>
        <label class="campo"><span>Fecha límite *</span><input type="date" name="fechaLimite" id="t-limite" required value="${esc(t.fechaLimite || '')}"></label>
      </div>
      <div class="caja-sub">
        <label class="campo"><span>¿Cómo se mide el avance?</span><select name="medicion" id="t-medicion" data-change="medicion">
          <option value="porcentaje" ${medicion === 'porcentaje' ? 'selected' : ''}>Porcentaje (%)</option>
          <option value="cantidad" ${medicion === 'cantidad' ? 'selected' : ''}>Cantidad con unidad de medida</option>
        </select></label>
        ${medicion === 'cantidad' ? `<div class="dos">
          <label class="campo"><span>Cantidad total *</span><input type="number" name="cantidadTotal" id="t-cant" inputmode="decimal" step="any" min="0.01" required value="${esc(t.cantidadTotal ?? '')}" placeholder="Ej: 1200"></label>
          <label class="campo"><span>Unidad *</span><input type="text" name="unidad" id="t-unidad" list="lista-unidades" required maxlength="20" value="${esc(t.unidad || '')}" placeholder="Ej: plantas"></label>
        </div>
        <datalist id="lista-unidades">${UNIDADES.map(u => `<option value="${esc(u)}">`).join('')}</datalist>
        <p class="ayuda" style="margin-top:-6px">Cada avance se registra en ${esc(t.unidad || 'esa unidad')} y el % se calcula solo.</p>` : ''}
      </div>
      <label class="campo"><span>Prioridad</span><select name="prioridad" id="t-prio">
        ${Object.entries(PRIORIDADES).map(([k, v]) => `<option value="${k}" ${sel(k, t.prioridad || 'media')}>${v}</option>`).join('')}</select></label>
      <label class="campo"><span>Descripción / instrucciones</span><textarea name="descripcion" id="t-desc" rows="4" placeholder="Detalle de la labor, insumos, dosis, cuidados...">${esc(t.descripcion || '')}</textarea></label>
      <button class="btn bloque" type="submit">${editando ? 'Guardar cambios' : 'Crear tarea'}</button>
    </form>`;
}

function vistaRevision() {
  const T = state.tareas;
  const hace7 = Date.now() - 7 * 864e5;
  const activas = T.filter(esActiva).sort(ordenTareas);
  const atr = activas.filter(esAtrasada);
  const porFin = T.filter(t => t.estado === 'ejecutada').sort(ordenTareas);
  const ejec7 = T.filter(t => (t.estado === 'ejecutada' || t.estado === 'finalizada') && (toDate(t.ejecutadaEn)?.getTime() || 0) >= hace7);

  const grupos = {};
  activas.forEach(t => { (grupos[t.responsableNombre || 'Sin responsable'] ||= []).push(t); });
  const fila = (t, extra = '') => `
    <div class="fila">
      <a class="cuerpo" href="#/tarea/${encodeURIComponent(t.id)}"><b>${esc(t.titulo)}</b><small>${esc(t.sector)}${t.labor ? ' · ' + esc(t.labor) : ''}</small></a>
      <div class="lado"><div class="${esAtrasada(t) ? 'rojo-txt' : ''}">${fmtFecha(t.fechaLimite)}</div><div>${Number(t.avance) || 0}%</div></div>
      ${extra}
    </div>`;

  return `
    <h1 class="titulo">Revisión semanal</h1>
    <div class="kpis">
      <div class="kpi"><div class="n">${activas.length}</div><div class="t">Pendientes</div></div>
      <div class="kpi rojo"><div class="n">${atr.length}</div><div class="t">Atrasadas</div></div>
      <div class="kpi verde"><div class="n">${ejec7.length}</div><div class="t">Ejecutadas 7 días</div></div>
      <div class="kpi ambar"><div class="n">${porFin.length}</div><div class="t">Por finalizar</div></div>
    </div>
    ${esSuper() ? `<div class="acciones"><button class="btn sec" data-action="preview">📧 Ver correo de reporte</button></div>` : ''}

    <h2 class="seccion">Ejecutadas esperando cierre <span class="cuenta">${porFin.length}</span></h2>
    ${porFin.length ? porFin.map(t => fila(t, esGerente() ? `<button class="btn ambar peq" data-action="finalizar" data-id="${esc(t.id)}">Finalizar</button>` : '')).join('') : '<div class="caja vacio">Nada por cerrar</div>'}

    <h2 class="seccion">Pendientes por responsable <span class="cuenta">${activas.length}</span></h2>
    ${Object.keys(grupos).length ? Object.entries(grupos).sort((a, b) => b[1].length - a[1].length).map(([n, l]) => `
      <div class="grupo">
        <div class="grupo-cab"><span>👤 ${esc(n)}</span><span class="badge ${l.some(esAtrasada) ? 'rojo' : 'gris'}">${l.length} tarea${l.length === 1 ? '' : 's'}${l.some(esAtrasada) ? ` · ${l.filter(esAtrasada).length} atrasada${l.filter(esAtrasada).length === 1 ? '' : 's'}` : ''}</span></div>
        ${l.map(t => fila(t)).join('')}
      </div>`).join('') : '<div class="caja vacio">No hay tareas pendientes 🎉</div>'}`;
}

function vistaAdmin() {
  if (!esGerente()) return `<div class="caja vacio">Sin acceso</div>`;
  const tabs = esSuper() ? [['usuarios', 'Usuarios'], ['responsables', 'Responsables'], ['catalogos', `${AREA().etSectorPl} y labores`], ['reporte', 'Correo automático']]
    : [['responsables', 'Responsables'], ['catalogos', `${AREA().etSectorPl} y labores`]];
  if (!tabs.some(x => x[0] === state.adminTab)) state.adminTab = tabs[0][0];
  let cuerpo = '';
  const tab = state.adminTab;

  if (tab === 'usuarios') {
    cuerpo = `
      <div class="caja">
        <h2 class="seccion" style="margin-top:0">Invitar usuario</h2>
        <form data-form="invitar">
          <label class="campo"><span>Correo</span><input type="email" name="email" id="i-email" required></label>
          <div class="dos">
            <label class="campo"><span>Nombre</span><input type="text" name="nombre" id="i-nombre"></label>
            <label class="campo"><span>Perfil</span><select name="rol" id="i-rol" data-change="inv-rol"><option value="administrador">Administrador</option><option value="gerente">Gerente</option><option value="superadmin">Super administrador</option></select></label>
          </div>
          ${(document.getElementById('i-rol')?.value || 'administrador') === 'administrador' ? `<span class="lbl">Áreas habilitadas</span>
          <div class="dias" style="margin-bottom:12px">${AREA_IDS.map(a => `<label class="dia"><input type="checkbox" name="area" value="${a}" id="i-area-${a}" ${a === state.area ? 'checked' : ''}><span>${AREAS[a].nombre}</span></label>`).join('')}</div>`
          : '<p class="ayuda">Gerente y Super administrador tienen acceso a las tres áreas.</p>'}
          <button class="btn" type="submit">Invitar</button>
          <p class="ayuda">La persona crea su cuenta en la app con ese correo y entra directo con el perfil asignado.</p>
        </form>
        ${state.invitaciones.length ? `<h2 class="seccion">Invitaciones pendientes</h2>${state.invitaciones.map(i => `
          <div class="usuario-fila"><div><b>${esc(i.nombre || i.email)}</b><small>${esc(i.email)} · ${ROLES[i.rol]}${i.rol === 'administrador' ? ' · ' + (i.areas || ['agricola']).map(a => AREAS[a]?.nombre || a).join(', ') : ''}</small></div>
          <button class="btn sec peq" data-action="borrar-invitacion" data-id="${esc(i.id)}">Quitar</button></div>`).join('')}` : ''}
      </div>
      <div class="caja">
        <h2 class="seccion" style="margin-top:0">Usuarios registrados <span class="cuenta">${state.usuarios.length}</span></h2>
        <p class="ayuda" style="margin-top:-4px">Ordenados por última conexión.</p>
        ${[...state.usuarios].sort((a, b) => (toDate(b.ultimaConexion)?.getTime() || 0) - (toDate(a.ultimaConexion)?.getTime() || 0)).map(u => `
          <div class="usuario-fila">
            <div><b>${esc(u.nombre)}</b><small>${esc(u.email)}</small>
              <small class="conexion ${(Date.now() - (toDate(u.ultimaConexion)?.getTime() || 0)) < 5 * 60e3 ? 'online' : ''}"><i></i>Última conexión: ${haceCuanto(u.ultimaConexion)}</small>
              ${u.rol === 'pendiente' ? '<span class="badge ambar">Esperando aprobación</span>' : ''}</div>
            <div class="ctl">
              <select data-change="rol" data-id="${esc(u.id)}" ${u.id === state.user.uid ? 'disabled' : ''}>
                ${Object.entries(ROLES).map(([k, v]) => `<option value="${k}" ${u.rol === k ? 'selected' : ''}>${v}</option>`).join('')}
              </select>
              <label class="switch"><input type="checkbox" data-change="activo" data-id="${esc(u.id)}" ${u.activo ? 'checked' : ''} ${u.id === state.user.uid ? 'disabled' : ''}>Activo</label>
            </div>
            ${u.rol === 'administrador' ? `<div class="areas-user">${AREA_IDS.map(a => `<label class="switch"><input type="checkbox" data-change="user-area" data-id="${esc(u.id)}" data-area="${a}" ${(u.areas?.length ? u.areas : ['agricola']).includes(a) ? 'checked' : ''}>${AREAS[a].nombre}</label>`).join('')}</div>`
              : (u.rol === 'gerente' || u.rol === 'superadmin') ? '<div class="areas-user"><small>Todas las áreas</small></div>' : ''}
          </div>`).join('')}
      </div>`;
  }

  if (tab === 'responsables') {
    cuerpo = `
      <div class="caja">
        <h2 class="seccion" style="margin-top:0">Agregar responsable</h2>
        <form data-form="responsable">
          <div class="dos">
            <label class="campo"><span>Nombre *</span><input type="text" name="nombre" id="rs-nombre" required></label>
            <label class="campo"><span>Cargo</span><input type="text" name="cargo" id="rs-cargo" placeholder="Ej: Capataz"></label>
          </div>
          <button class="btn" type="submit">Agregar</button>
          <p class="ayuda">Responsables del área ${esc(AREA().nombre)}. No necesitan cuenta en la app: son las personas a cargo de ejecutar cada tarea.</p>
        </form>
      </div>
      <div class="caja">
        ${state.responsables.length ? state.responsables.map(r => {
          const n = state.tareas.filter(t => t.responsableId === r.id && esActiva(t)).length;
          return `<div class="usuario-fila"><div><b>${esc(r.nombre)}</b><small>${esc(r.cargo || '')} · ${n} tarea${n === 1 ? '' : 's'} activa${n === 1 ? '' : 's'}</small></div>
            <div class="ctl"><label class="switch"><input type="checkbox" data-change="resp-activo" data-id="${esc(r.id)}" ${r.activo !== false ? 'checked' : ''}>Activo</label></div></div>`;
        }).join('') : '<div class="vacio">Aún no hay responsables</div>'}
      </div>`;
  }

  if (tab === 'catalogos') {
    cuerpo = `
      <form class="caja" data-form="catalogos">
        <p class="ayuda" style="margin-top:0">Área ${esc(AREA().nombre)}. Cada área tiene sus propias listas.</p>
        <label class="campo"><span>${esc(AREA().etSectorPl)} (uno por línea)</span><textarea name="sectores" id="c-sectores" rows="5">${esc(state.catalogos.sectores.join('\n'))}</textarea></label>
        <label class="campo"><span>Labores (una por línea)</span><textarea name="labores" id="c-labores" rows="10">${esc(state.catalogos.labores.join('\n'))}</textarea></label>
        <button class="btn" type="submit">Guardar</button>
        <p class="ayuda">Si renombras un ${esc(AREA().etCorto)}, las tareas antiguas mantienen el nombre anterior.</p>
      </form>`;
  }

  if (tab === 'reporte' && esSuper()) {
    const cfg = state.reporteCfg || {};
    const dest = cfg.destinatarios?.length ? cfg.destinatarios : DESTINATARIOS_BASE;
    const prog = normalizarProgramacion(cfg);
    const semana = [1, 2, 3, 4, 5, 6, 0];
    cuerpo = `
      <form class="caja" data-form="reporte">
        <h2 class="seccion" style="margin-top:0">Programación del envío</h2>
        <span class="lbl">Días de envío</span>
        <div class="dias">${semana.map(d => `<label class="dia"><input type="checkbox" name="dia" value="${d}" id="rp-dia-${d}" ${prog.dias.includes(d) ? 'checked' : ''}><span>${NOMBRES_DIA[d].slice(0, 3)}</span></label>`).join('')}</div>
        <div class="acciones" style="margin:6px 0 12px">
          <button type="button" class="btn sec peq" data-action="dias-preset" data-dias="1,2,3,4,5,6">Lunes a sábado</button>
          <button type="button" class="btn sec peq" data-action="dias-preset" data-dias="1,2,3,4,5">Lunes a viernes</button>
          <button type="button" class="btn sec peq" data-action="dias-preset" data-dias="1">Solo lunes</button>
        </div>
        <label class="campo" style="max-width:200px"><span>Hora de envío (hora de Chile)</span><input type="time" name="hora" id="rp-hora" value="${esc(prog.hora)}" required></label>
        <div class="ok">Programado: <b>${esc(describirProgramacion(prog))}</b></div>
        <label class="switch" style="margin-bottom:14px"><input type="checkbox" name="activo" id="rp-activo" ${cfg.activo === false ? '' : 'checked'}>Envío automático activo</label>

        <h2 class="seccion">Destinatarios</h2>
        <label class="campo"><span>Un correo por línea</span><textarea name="destinatarios" id="rp-dest" rows="4">${esc(dest.join('\n'))}</textarea></label>
        <div><button class="btn" type="submit">Guardar configuración</button></div>
        <p class="ayuda">El correo incluye las tareas ejecutadas desde el envío anterior y todas las pendientes con su detalle. Llega dentro de los 10 a 20 minutos siguientes a la hora programada.</p>
        ${cfg.ultimoEnvio ? `<p class="ayuda">Último envío: ${fmtFechaHora(cfg.ultimoEnvio)} ${cfg.ultimoResultado ? '· ' + esc(cfg.ultimoResultado) : ''}</p>` : ''}
      </form>
      <div class="acciones">
        <button class="btn sec" data-action="preview">👁 Vista previa</button>
        <button class="btn azul" data-action="enviar-reporte" ${state.enviando ? 'disabled' : ''}>${state.enviando ? 'Enviando...' : '📧 Enviar ahora'}</button>
      </div>`;
  }

  return `
    <h1 class="titulo">Administración</h1>
    <div class="tabs">${tabs.map(([k, t]) => `<button class="${tab === k ? 'activo' : ''}" data-action="admin-tab" data-tab="${k}">${t}</button>`).join('')}</div>
    ${cuerpo}`;
}

function shell(contenido, vista) {
  const nav = [['inicio', 'Inicio', IC.inicio], ['tareas', 'Tareas', IC.tareas], ['revision', 'Revisión semanal', IC.revision]];
  if (esGerente()) nav.push(['admin', 'Administración', IC.admin]);
  const activa = { tarea: 'tareas', nueva: 'tareas', editar: 'tareas' }[vista] || vista;
  const modal = state.modal ? `
    <div class="modal-fondo" data-action="cerrar-modal">
      <div class="modal" data-stop>
        <div class="modal-cab"><b>${esc(state.modal.titulo)}</b><button class="btn sec peq" data-action="cerrar-modal">${IC.cerrar}</button></div>
        <iframe id="modal-frame" title="Vista previa"></iframe>
      </div>
    </div>` : '';
  const pend = state.tareas.filter(esActiva).length;
  const atr = state.tareas.filter(esAtrasada).length;
  const porFin = state.tareas.filter(t => t.estado === 'ejecutada').length;
  const contador = { tareas: pend ? `<span class="cnt">${pend}</span>` : '', revision: (atr || porFin) ? `<span class="cnt ${atr ? 'rojo' : ''}">${atr || porFin}</span>` : '' };
  const inicial = (state.perfil.nombre || '?').trim().charAt(0).toUpperCase();
  return `
    ${state.B.demo ? '<div class="demo-banner">Modo demo: datos de ejemplo que no se guardan. Configura Firebase para usar la app real.</div>' : ''}
    <header class="top">
      <button class="btn-icono menu-btn" data-action="menu" title="Menú" aria-label="Abrir menú">${IC.menu}</button>
      <div class="marca"><small>La Cabaña</small><strong>${esc(AREA().titulo)}</strong></div>
      <div class="usuario"><b>${esc(state.perfil.nombre)}</b>${ROLES[rol()]}</div>
    </header>
    <div class="lateral-fondo ${state.menuAbierto ? 'abierto' : ''}" data-action="cerrar-menu"></div>
    <aside class="lateral ${state.menuAbierto ? 'abierto' : ''}" aria-label="Menú principal">
      <div class="lateral-cab">
        <img src="icons/icon-192.png" alt="">
        <div><strong>${esc(AREA().titulo)}</strong><small>La Cabaña · ${esc(AREA().sub)}</small></div>
      </div>
      ${areasPermitidas().length > 1 ? `<button class="lateral-area" data-action="cambiar-area" style="--c:${AREA().color}"><span class="area-ic peq">${IC[state.area]}</span><span>Área ${esc(AREA().nombre)}</span><span class="cambiar">${IC.cambiar} Cambiar</span></button>` : ''}
      <a class="lateral-nueva" href="#/nueva" data-action="nueva">${IC.mas}<span>Nueva tarea</span></a>
      <nav>${nav.map(([k, t, i]) => `<a href="#/${k}" class="${activa === k ? 'activo' : ''}">${i}<span>${t}</span>${contador[k] || ''}</a>`).join('')}</nav>
      <div class="lateral-pie">
        <div class="lateral-user"><span class="avatar">${esc(inicial)}</span><div><b>${esc(state.perfil.nombre)}</b><small>${ROLES[rol()]}</small></div></div>
        <button class="lateral-salir" data-action="salir">${IC.salir}<span>Cerrar sesión</span></button>
      </div>
    </aside>
    <main>${contenido}</main>
    ${!['nueva', 'editar', 'tarea', 'admin'].includes(vista) ? `<a class="fab" href="#/nueva" data-action="nueva" title="Nueva tarea">${IC.mas}</a>` : ''}
    ${modal}`;
}

// ---------------------------------------------------------------- Render
function vistaActual() {
  if (!state.authListo) return '<div class="cargando"><div class="spinner"></div>Cargando...</div>';
  if (!state.user) return vistaLogin();
  if (!state.perfil) return state.perfilListo
    ? `<div class="login"><div class="caja" style="text-align:center"><h1 style="font-size:19px">No se pudo crear tu perfil</h1><p>Revisa tu conexión o avisa al Super administrador.</p><button class="btn sec" data-action="salir">Cerrar sesión</button></div></div>`
    : '<div class="cargando"><div class="spinner"></div>Preparando tu cuenta...</div>';
  if (!state.perfil.activo || state.perfil.rol === 'pendiente') return vistaPendiente();
  if (!state.area) return vistaSelectorArea();
  const { vista, id } = ruta();
  if (vista !== 'tarea') sincronizarComentarios(null);
  let c;
  switch (vista) {
    case 'tareas': c = vistaTareas(); break;
    case 'tarea': c = vistaDetalle(id); break;
    case 'nueva': c = vistaFormulario(null); break;
    case 'editar': c = vistaFormulario(id); break;
    case 'revision': c = vistaRevision(); break;
    case 'admin': c = vistaAdmin(); break;
    default: c = vistaInicio();
  }
  return shell(c, vista);
}

function render() {
  if (state.renderizando) { state.renderPendiente = true; return; }
  state.renderizando = true;
  try { renderInterno(); } finally { state.renderizando = false; }
  if (state.renderPendiente) { state.renderPendiente = false; render(); }
}

function renderInterno() {
  const root = $('#app');
  const r = location.hash + '|' + (state.user ? 1 : 0) + '|' + (state.adminTab || '') + '|' + state.loginTab;
  const misma = r === state.ultimaRuta;
  const guardados = {};
  let foco = null, selIni = null, selFin = null;
  if (misma) {
    root.querySelectorAll('input[id], textarea[id], select[id]').forEach(el => {
      guardados[el.id] = el.type === 'checkbox' ? { c: el.checked } : { v: el.value };
    });
    const a = document.activeElement;
    if (a && a.id && root.contains(a)) { foco = a.id; try { selIni = a.selectionStart; selFin = a.selectionEnd; } catch (e) { /* ok */ } }
  }
  const scroll = window.scrollY;
  root.innerHTML = vistaActual();
  state.ultimaRuta = r;
  if (misma) {
    for (const [id, s] of Object.entries(guardados)) {
      const el = document.getElementById(id);
      if (!el) continue;
      if ('c' in s) el.checked = s.c; else if (el.tagName !== 'SELECT' || [...el.options].some(o => o.value === s.v)) el.value = s.v;
    }
    const out = $('#avance-out'), rg = $('#avance-rango');
    if (out && rg) out.textContent = rg.value + '%';
    if (foco) { const el = document.getElementById(foco); if (el) { el.focus({ preventScroll: true }); try { if (selIni != null) el.setSelectionRange(selIni, selFin); } catch (e) { /* ok */ } } }
    window.scrollTo(0, scroll);
  }
  if (state.modal) { const f = $('#modal-frame'); if (f) f.srcdoc = state.modal.html; }
}

// ---------------------------------------------------------------- Eventos
document.addEventListener('click', async e => {
  const el = e.target.closest('[data-action]');
  if (!el) return;
  if (el.classList.contains('modal-fondo') && e.target.closest('[data-stop]')) return;
  const a = el.dataset.action;
  const { id: rutaId } = ruta();
  const t = state.tareas.find(x => x.id === (el.dataset.id || rutaId));

  switch (a) {
    case 'login-tab': state.loginTab = el.dataset.tab; state.loginMsg = null; render(); break;
    case 'salir': if (state.B.demo) return toast('En modo demo no se cierra sesión'); pararDatos(); await state.B.salir(); break;
    case 'filtrar': state.filtros = { estado: el.dataset.estado, sector: '', responsable: '', q: '' }; ir('#/tareas'); break;
    case 'chip': state.filtros.estado = el.dataset.estado; render(); break;
    case 'nueva': state.prefill = null; state.nuevoResp = false; break;
    case 'admin-tab': state.adminTab = el.dataset.tab; render(); break;
    case 'cerrar-modal': state.modal = null; render(); break;
    case 'dias-preset': {
      const set = el.dataset.dias.split(',');
      document.querySelectorAll('input[name=dia]').forEach(cb => { cb.checked = set.includes(cb.value); });
      break;
    }
    case 'menu': state.menuAbierto = true; render(); break;
    case 'elegir-area': elegirArea(el.dataset.area); break;
    case 'cambiar-area': state.menuAbierto = false; pararDatos(); state.datosClave = null; state.area = null; guardarArea(null); render(); break;
    case 'cerrar-menu': state.menuAbierto = false; render(); break;

    case 'avance': {
      if (!t) return;
      const nota = $('#avance-nota').value.trim();
      let v, cambios, texto, extra = {};
      if (porCantidad(t)) {
        const q = Number(String($('#avance-cant').value).replace(',', '.'));
        if (!q || isNaN(q)) return toast('Ingresa la cantidad realizada', true);
        const total = Number(t.cantidadTotal);
        const acum = Math.max(0, Math.round(((Number(t.cantidadEjecutada) || 0) + q) * 100) / 100);
        v = pctDe(acum, total);
        cambios = { cantidadEjecutada: acum, avance: v };
        texto = `${q > 0 ? '+' : ''}${fmtNum(q)} ${t.unidad || ''} (acumulado ${fmtNum(acum)} de ${fmtNum(total)}, ${v}%)`;
        extra = { cantidad: q, acumulado: acum, unidad: t.unidad || '' };
        $('#avance-cant').value = '';
      } else {
        v = Number($('#avance-rango').value);
        cambios = { avance: v };
        texto = v >= 100 ? 'Ejecutada (100%)' : `Avance ${v}%`;
      }
      cambios.estado = v >= 100 ? 'ejecutada' : (v > 0 ? 'en_avance' : 'pendiente');
      if (v >= 100) { cambios.ejecutadaEn = state.B.ahora(); cambios.ejecutadaPor = yo().nombre; }
      else if (t.estado === 'ejecutada') { cambios.ejecutadaEn = null; }
      registrarCambio(t, cambios, { tipo: 'avance', avance: v, ...extra, texto: texto + (nota ? `: ${nota}` : '') });
      $('#avance-nota').value = '';
      toast(v >= 100 ? 'Tarea marcada como ejecutada' : 'Avance guardado');
      break;
    }
    case 'ejecutar': {
      if (!t) return;
      const nota = $('#avance-nota')?.value.trim();
      const c = { avance: 100, estado: 'ejecutada', ejecutadaEn: state.B.ahora(), ejecutadaPor: yo().nombre };
      let txt = 'Marcada como ejecutada';
      if (porCantidad(t) && (Number(t.cantidadEjecutada) || 0) < Number(t.cantidadTotal)) {
        c.cantidadEjecutada = Number(t.cantidadTotal);
        txt += ` (completa ${fmtNum(t.cantidadTotal)} ${t.unidad || ''})`;
      }
      registrarCambio(t, c, { tipo: 'estado', texto: txt + (nota ? `: ${nota}` : '') });
      toast('Tarea marcada como ejecutada');
      break;
    }
    case 'finalizar': {
      if (!t || !esGerente()) return;
      registrarCambio(t, { estado: 'finalizada', finalizadaEn: state.B.ahora(), finalizadaPor: yo().nombre }, { tipo: 'estado', texto: 'Tarea finalizada' });
      toast('Tarea finalizada');
      break;
    }
    case 'reabrir': {
      if (!t || !esGerente()) return;
      const av = Math.min(Number(t.avance) || 0, 95);
      registrarCambio(t, { estado: av > 0 ? 'en_avance' : 'pendiente', avance: av, ejecutadaEn: null, finalizadaEn: null, finalizadaPor: null }, { tipo: 'estado', texto: 'Tarea reabierta' });
      toast('Tarea reabierta');
      break;
    }
    case 'comentar': {
      if (!t) return;
      const ta = $('#comentario-texto');
      const txt = ta.value.trim();
      if (!txt) return toast('Escribe la observación primero', true);
      registrarCambio(t, {}, { tipo: 'comentario', texto: txt });
      ta.value = '';
      toast('Observación agregada');
      break;
    }
    case 'duplicar': {
      if (!t) return;
      const { titulo, sector, labor, cuartel, responsableId, prioridad, descripcion, medicion, unidad, cantidadTotal } = t;
      state.prefill = { titulo: titulo + ' (copia)', sector, labor, cuartel, responsableId, prioridad, descripcion, medicion, unidad, cantidadTotal };
      state.nuevoResp = false;
      ir('#/nueva');
      break;
    }
    case 'eliminar': {
      if (!t || !esGerente()) return;
      if (!confirm(`¿Eliminar la tarea "${t.titulo}"? Esta acción no se puede deshacer.`)) return;
      const ops = state.comentarios.map(c => ({ op: 'del', path: `tareas/${t.id}/comentarios/${c.id}` }));
      ops.push({ op: 'del', path: `tareas/${t.id}` });
      sincronizarComentarios(null);
      state.B.lote(ops).catch(fallo);
      ir('#/tareas');
      toast('Tarea eliminada');
      break;
    }
    case 'borrar-invitacion': state.B.del(`invitaciones/${el.dataset.id}`).catch(fallo); break;
    case 'preview': {
      const cfgR = state.reporteCfg || {};
      const progR = normalizarProgramacion(cfgR);
      const ult = toDate(cfgR.ultimoEnvioAuto)?.getTime();
      let todas = state.tareas;
      try { todas = await state.B.leerCol('tareas'); } catch (e) { /* usa el área actual */ }
      const r = generarReporte(todas, {
        appUrl: location.origin + location.pathname.replace(/index\.html$/, '').replace(/\/$/, ''),
        desdeMs: ult && Date.now() - ult < 8 * 864e5 ? ult : Date.now() - (progR.dias.length >= 5 ? 1 : 7) * 864e5,
        titulo: progR.dias.length >= 5 ? 'Reporte diario de tareas' : 'Reporte de tareas',
        descripcionEnvio: describirProgramacion(progR)
      });
      state.modal = { titulo: r.asunto, html: r.html };
      render();
      break;
    }
    case 'enviar-reporte': {
      if (state.B.demo) return toast('El envío real funciona cuando Firebase y Vercel estén configurados', true);
      state.enviando = true; render();
      try {
        const tok = await state.B.token();
        const resp = await fetch('/api/reporte-semanal', { method: 'POST', headers: { Authorization: `Bearer ${tok}` } });
        const j = await resp.json().catch(() => ({}));
        if (!resp.ok) throw new Error(j.error || `Error ${resp.status}`);
        toast(`Correo enviado a ${j.destinatarios?.length || 0} destinatario(s)`);
      } catch (err) { fallo(err); }
      state.enviando = false; render();
      break;
    }
  }
});

document.addEventListener('change', e => {
  const el = e.target.closest('[data-change]');
  if (!el) return;
  const k = el.dataset.change;
  if (k === 'resp') { state.nuevoResp = el.value === '__nuevo'; render(); }
  if (k === 'medicion') { state.formMedicion = el.value; render(); }
  if (k === 'rol') state.B.update(`usuarios/${el.dataset.id}`, { rol: el.value, activo: el.value !== 'pendiente' }).then(() => toast('Perfil actualizado')).catch(fallo);
  if (k === 'activo') state.B.update(`usuarios/${el.dataset.id}`, { activo: el.checked }).catch(fallo);
  if (k === 'user-area') {
    const u = state.usuarios.find(x => x.id === el.dataset.id);
    const actuales = new Set((u?.areas?.length ? u.areas : ['agricola']).filter(x => AREAS[x]));
    if (el.checked) actuales.add(el.dataset.area); else actuales.delete(el.dataset.area);
    if (!actuales.size) { el.checked = true; return toast('El usuario debe tener al menos un área', true); }
    state.B.update(`usuarios/${el.dataset.id}`, { areas: AREA_IDS.filter(x => actuales.has(x)) }).then(() => toast('Áreas actualizadas')).catch(fallo);
  }
  if (k === 'inv-rol') render();
  if (k === 'resp-activo') state.B.update(`responsables/${el.dataset.id}`, { activo: el.checked }).catch(fallo);
});

document.addEventListener('input', e => {
  const f = e.target.dataset?.filtro;
  if (f) { state.filtros[f] = e.target.value; render(); return; }
  if (e.target.id === 'avance-rango') { const o = $('#avance-out'); if (o) o.textContent = e.target.value + '%'; }
});

document.addEventListener('submit', async e => {
  const form = e.target.closest('[data-form]');
  if (!form) return;
  e.preventDefault();
  const fd = Object.fromEntries(new FormData(form).entries());
  const tipo = form.dataset.form;
  const B = state.B;

  try {
    if (tipo === 'login') {
      await B.login(fd.email.trim(), fd.pass);
    } else if (tipo === 'registro') {
      state.nombreRegistro = fd.nombre.trim();
      await B.registrar(fd.email.trim(), fd.pass);
    } else if (tipo === 'recuperar') {
      await B.recuperar(fd.email.trim());
      state.loginTab = 'ingresar';
      state.loginMsg = { ok: true, t: 'Te enviamos un correo para restablecer la contraseña.' };
      render();
    } else if (tipo === 'tarea') {
      let responsableId = fd.responsableId, responsableNombre;
      if (responsableId === '__nuevo') {
        const nombre = (fd.respNombre || '').trim();
        if (!nombre) return toast('Escribe el nombre del responsable', true);
        responsableId = B.nuevoId('responsables');
        B.set(`responsables/${responsableId}`, { nombre, cargo: (fd.respCargo || '').trim(), activo: true, area: state.area }).catch(fallo);
        responsableNombre = nombre;
      } else {
        responsableNombre = state.responsables.find(r => r.id === responsableId)?.nombre || '';
      }
      if (fd.fechaInicio && fd.fechaLimite < fd.fechaInicio) return toast('La fecha límite es anterior al inicio', true);
      const data = {
        titulo: fd.titulo.trim(), sector: fd.sector, labor: fd.labor || '', cuartel: (fd.cuartel || '').trim(),
        responsableId, responsableNombre, fechaInicio: fd.fechaInicio || '', fechaLimite: fd.fechaLimite,
        prioridad: fd.prioridad || 'media', descripcion: (fd.descripcion || '').trim(),
        medicion: fd.medicion === 'cantidad' ? 'cantidad' : 'porcentaje'
      };
      if (data.medicion === 'cantidad') {
        data.cantidadTotal = Number(String(fd.cantidadTotal || '').replace(',', '.'));
        data.unidad = (fd.unidad || '').trim();
        if (!(data.cantidadTotal > 0)) return toast('La cantidad total debe ser mayor a cero', true);
        if (!data.unidad) return toast('Indica la unidad de medida', true);
      }
      const id = form.dataset.id;
      const tPrev = id ? state.tareas.find(x => x.id === id) : null;
      if (data.medicion === 'cantidad') {
        // Mantener lo ejecutado; si antes se medía en %, convertirlo a cantidad
        const ejec = tPrev ? (porCantidad(tPrev) ? Number(tPrev.cantidadEjecutada) || 0 : Math.round((Number(tPrev.avance) || 0) / 100 * data.cantidadTotal * 100) / 100) : 0;
        data.cantidadEjecutada = ejec;
        if (tPrev && tPrev.estado !== 'finalizada') {
          data.avance = pctDe(ejec, data.cantidadTotal);
          if (tPrev.estado !== 'ejecutada' && data.avance >= 100) data.avance = 99;
        }
      }
      state.formMedicion = null;
      state.nuevoResp = false;
      state.prefill = null;
      if (id) {
        const t = state.tareas.find(x => x.id === id);
        const cambiosTxt = [];
        if (t.responsableId !== data.responsableId) cambiosTxt.push(`responsable: ${data.responsableNombre}`);
        if (t.fechaLimite !== data.fechaLimite) cambiosTxt.push(`fecha límite: ${fmtFecha(data.fechaLimite)}`);
        if ((t.medicion || 'porcentaje') !== data.medicion || (data.medicion === 'cantidad' && (Number(t.cantidadTotal) !== data.cantidadTotal || t.unidad !== data.unidad)))
          cambiosTxt.push(data.medicion === 'cantidad' ? `medición: ${fmtNum(data.cantidadTotal)} ${data.unidad}` : 'medición: porcentaje');
        registrarCambio(t, data, { tipo: 'estado', texto: 'Tarea editada' + (cambiosTxt.length ? ` (${cambiosTxt.join(', ')})` : '') });
        toast('Cambios guardados');
        ir(`#/tarea/${encodeURIComponent(id)}`);
      } else {
        const nid = crearTarea(data);
        toast('Tarea creada');
        ir(`#/tarea/${encodeURIComponent(nid)}`);
      }
    } else if (tipo === 'invitar') {
      const email = fd.email.trim().toLowerCase();
      const areasInv = fd.rol === 'administrador' ? [...form.querySelectorAll('input[name=area]:checked')].map(x => x.value) : [...AREA_IDS];
      if (!areasInv.length) return toast('Elige al menos un área para el administrador', true);
      await B.set(`invitaciones/${email}`, { email, nombre: (fd.nombre || '').trim(), rol: fd.rol, areas: areasInv, creadoEn: B.ahora() });
      form.reset();
      toast('Invitación registrada. Avísale que cree su cuenta con ese correo.');
    } else if (tipo === 'responsable') {
      const id = B.nuevoId('responsables');
      B.set(`responsables/${id}`, { nombre: fd.nombre.trim(), cargo: (fd.cargo || '').trim(), activo: true, area: state.area }).catch(fallo);
      form.reset();
      toast('Responsable agregado');
    } else if (tipo === 'catalogos') {
      const lineas = s => [...new Set(String(s || '').split('\n').map(x => x.trim()).filter(Boolean))];
      const sectores = lineas(fd.sectores), labores = lineas(fd.labores);
      if (!sectores.length) return toast(`Debe haber al menos un ${AREA().etCorto}`, true);
      await B.set(`config/${AREA().catDoc}`, { sectores, labores });
      toast('Catálogos guardados');
    } else if (tipo === 'reporte') {
      const destinatarios = [...new Set(String(fd.destinatarios || '').split(/[\n,;]/).map(x => x.trim().toLowerCase()).filter(x => /\S+@\S+\.\S+/.test(x)))];
      if (!destinatarios.length) return toast('Agrega al menos un correo válido', true);
      const dias = [...form.querySelectorAll('input[name=dia]:checked')].map(x => Number(x.value));
      if (!dias.length) return toast('Elige al menos un día de envío', true);
      if (!/^\d{2}:\d{2}$/.test(fd.hora || '')) return toast('Indica la hora de envío', true);
      await B.set('config/reporte', { destinatarios, activo: !!fd.activo, dias, hora: fd.hora }, true);
      toast('Configuración del correo guardada');
    }
  } catch (err) {
    if (tipo === 'login' || tipo === 'registro' || tipo === 'recuperar') {
      state.loginMsg = { ok: false, t: errorAuth(err) };
      render();
    } else fallo(err);
  }
});

function errorAuth(err) {
  const m = {
    'auth/invalid-credential': 'Correo o contraseña incorrectos.',
    'auth/wrong-password': 'Correo o contraseña incorrectos.',
    'auth/user-not-found': 'No existe una cuenta con ese correo.',
    'auth/email-already-in-use': 'Ya existe una cuenta con ese correo. Usa "Ingresar".',
    'auth/weak-password': 'La contraseña debe tener al menos 6 caracteres.',
    'auth/invalid-email': 'El correo no es válido.',
    'auth/too-many-requests': 'Demasiados intentos. Espera unos minutos.',
    'auth/network-request-failed': 'Sin conexión a internet.'
  };
  return m[err?.code] || err?.message || 'No se pudo completar la acción.';
}

document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') registrarConexion(); });

document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && (state.menuAbierto || state.modal)) { state.menuAbierto = false; state.modal = null; render(); }
});

window.addEventListener('hashchange', () => {
  const { vista } = ruta();
  state.nuevoResp = false;
  state.formMedicion = null;
  if (vista !== 'nueva') state.prefill = null;
  state.modal = null;
  state.menuAbierto = false;
  render();
  window.scrollTo(0, 0);
});

// ---------------------------------------------------------------- Arranque
async function iniciar() {
  try {
    state.B = CONFIGURADO ? await backendFirebase() : backendDemo();
  } catch (err) {
    console.error(err);
    $('#app').innerHTML = `<div class="cargando">No se pudo cargar Firebase. Revisa tu conexión y recarga.<br><small>${esc(err.message)}</small></div>`;
    return;
  }
  state.B.onUser(async user => {
    if (state.perfilUnsub) { state.perfilUnsub(); state.perfilUnsub = null; }
    pararDatos();
    state.datosClave = null;
    state.area = null;
    state.migrado = false;
    state.user = user;
    state.perfil = null;
    state.perfilListo = false;
    state.tareas = []; state.responsables = []; state.usuarios = []; state.invitaciones = [];
    state.authListo = true;
    render();
    if (!user) return;
    try {
      await state.B.asegurarPerfil(user, state.nombreRegistro);
    } catch (err) { fallo(err); }
    state.ultimaMarca = 0;
    registrarConexion();
    state.perfilUnsub = state.B.watchDoc(`usuarios/${user.uid}`, p => {
      state.perfil = p;
      state.perfilListo = true;
      const activo = p && p.activo && p.rol !== 'pendiente';
      if (activo) {
        resolverArea();
        if (state.area && state.datosClave !== `${p.rol}|${state.area}`) iniciarDatos();
        if (!state.area) { pararDatos(); state.datosClave = null; }
      } else { pararDatos(); state.datosClave = null; }
      render();
    });
  });
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    // Al publicar una versión nueva, la app se recarga sola para no quedar con la versión antigua
    const habiaControlador = !!navigator.serviceWorker.controller;
    let recargando = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (!habiaControlador || recargando) return;
      recargando = true;
      location.reload();
    });
    navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(reg => {
      reg.update().catch(() => {});
      document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') reg.update().catch(() => {}); });
    }).catch(() => {});
  }
}

iniciar();

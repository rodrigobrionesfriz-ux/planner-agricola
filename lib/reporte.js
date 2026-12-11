// Generador del reporte semanal (se usa en el navegador para la vista previa
// y en la función de Vercel /api/reporte-semanal para el envío de los lunes).

export const DESTINATARIOS_BASE = [
  'rodrigoparant@forestallacabana.cl',
  'mmautz@forestallacabana.cl',
  'rbriones@forestallacabana.cl'
];

// Programación por defecto: lunes a sábado a las 17:30 (hora de Chile)
export const PROGRAMACION_BASE = { dias: [1, 2, 3, 4, 5, 6], hora: '17:30' };
export const NOMBRES_DIA = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];

export function normalizarProgramacion(cfg = {}) {
  const dias = Array.isArray(cfg.dias) && cfg.dias.length ? [...new Set(cfg.dias.map(Number))].filter(d => d >= 0 && d <= 6).sort() : PROGRAMACION_BASE.dias;
  const hora = /^\d{2}:\d{2}$/.test(cfg.hora || '') ? cfg.hora : PROGRAMACION_BASE.hora;
  return { dias, hora };
}

export function describirProgramacion(cfg = {}) {
  const { dias, hora } = normalizarProgramacion(cfg);
  const semana = [1, 2, 3, 4, 5, 6, 0];
  const orden = semana.filter(d => dias.includes(d));
  let txt;
  if (orden.length === 7) txt = 'todos los días';
  else {
    const idx = orden.map(d => semana.indexOf(d));
    const consecutivos = idx.every((v, i) => i === 0 || v === idx[i - 1] + 1);
    if (orden.length >= 3 && consecutivos) txt = `de ${NOMBRES_DIA[orden[0]]} a ${NOMBRES_DIA[orden[orden.length - 1]]}`;
    else if (orden.length === 1) txt = `cada ${NOMBRES_DIA[orden[0]]}`;
    else txt = 'los ' + orden.slice(0, -1).map(d => NOMBRES_DIA[d]).join(', ') + ' y ' + NOMBRES_DIA[orden[orden.length - 1]];
  }
  return `${txt} a las ${hora}`;
}

// Fecha, día de la semana y hora actual en Chile (maneja horario de verano/invierno)
export function ahoraChile(fecha = new Date()) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Santiago', year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23', weekday: 'short'
  }).formatToParts(fecha).map(x => [x.type, x.value]));
  const dow = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 }[p.weekday];
  return { fecha: `${p.year}-${p.month}-${p.day}`, dow, hhmm: `${p.hour}:${p.minute}`, minutos: Number(p.hour) * 60 + Number(p.minute) };
}

import { AREAS, AREA_IDS, areaDe } from './areas.js';

const ESTADO_TXT = { pendiente: 'Pendiente', en_avance: 'En avance', ejecutada: 'Ejecutada', finalizada: 'Finalizada' };

export function hoyChile(fecha = new Date()) {
  // Devuelve YYYY-MM-DD en hora de Chile
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Santiago', year: 'numeric', month: '2-digit', day: '2-digit' }).format(fecha);
}

function ms(v) {
  if (!v) return 0;
  if (typeof v.toMillis === 'function') return v.toMillis();
  if (typeof v.toDate === 'function') return v.toDate().getTime();
  if (v instanceof Date) return v.getTime();
  if (typeof v === 'object' && '_seconds' in v) return v._seconds * 1000;
  if (typeof v === 'object' && 'seconds' in v) return v.seconds * 1000;
  const t = new Date(v).getTime();
  return isNaN(t) ? 0 : t;
}

function fmt(str) {
  if (!str) return '-';
  const [y, m, d] = String(str).split('-');
  return `${d}-${m}-${y}`;
}

function fmtMs(n) {
  if (!n) return '';
  return new Date(n).toLocaleDateString('es-CL', { timeZone: 'America/Santiago', day: '2-digit', month: '2-digit' });
}

function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

const num = n => (Number(n) || 0).toLocaleString('es-CL', { maximumFractionDigits: 2 });

const porFecha = (a, b) => String(a.fechaLimite || '9999').localeCompare(String(b.fechaLimite || '9999'));

export function generarReporte(tareas, opciones = {}) {
  const hoy = opciones.hoy || hoyChile();
  const appUrl = opciones.appUrl || '';
  const ahora = Date.now();
  const hace7 = opciones.desdeMs || ahora - 7 * 864e5;
  const desdeTxt = new Date(hace7).toLocaleString('es-CL', { timeZone: 'America/Santiago', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
  const tituloReporte = opciones.titulo || 'Reporte de tareas agrícolas';
  const pieEnvio = opciones.descripcionEnvio ? `Se envía ${opciones.descripcionEnvio} (hora de Chile).` : '';

  const variasAreas = new Set(tareas.map(areaDe)).size > 1;
  const etSector = t => variasAreas ? `${AREAS[areaDe(t)].nombre} · ${t.sector || 'Sin sector'}` : (t.sector || 'Sin sector');
  const activas = tareas.filter(t => t.estado === 'pendiente' || t.estado === 'en_avance').sort(porFecha);
  const atrasadas = activas.filter(t => t.fechaLimite && t.fechaLimite < hoy);
  const porFinalizar = tareas.filter(t => t.estado === 'ejecutada').sort(porFecha);
  const ejecutadasSemana = tareas
    .filter(t => (t.estado === 'ejecutada' || t.estado === 'finalizada') && ms(t.ejecutadaEn) >= hace7)
    .sort((a, b) => ms(b.ejecutadaEn) - ms(a.ejecutadaEn));
  const finalizadasSemana = tareas.filter(t => t.estado === 'finalizada' && ms(t.finalizadaEn) >= hace7);

  const asunto = `Planner La Cabaña | ${fmt(hoy)}: ${activas.length} pendientes, ${atrasadas.length} atrasadas, ${ejecutadasSemana.length} ejecutadas`;

  const th = 'style="text-align:left;padding:8px 6px;background:#EFF1F2;color:#0070F2;font-size:12px;border-bottom:2px solid #D9D9D9"';
  const td = 'style="padding:8px 6px;border-bottom:1px solid #E5E9EC;font-size:13px;vertical-align:top"';

  const kpi = (n, t, color) => `
    <td style="padding:6px" width="25%">
      <div style="background:#fff;border:1px solid #E5E5E5;border-radius:10px;padding:12px 8px;text-align:center">
        <div style="font-size:26px;font-weight:700;color:${color}">${n}</div>
        <div style="font-size:12px;color:#556B82">${t}</div>
      </div>
    </td>`;

  const barra = (p) => {
    const v = Math.max(0, Math.min(100, Number(p) || 0));
    return `<div style="background:#E5E9EC;border-radius:4px;height:6px;width:70px;display:inline-block;vertical-align:middle"><div style="background:#0070F2;height:6px;border-radius:4px;width:${v}%"></div></div> <span style="font-size:12px">${v}%</span>`;
  };

  const ultimo = (t) => {
    const c = t.ultimoComentario;
    if (!c || !c.texto) return '<span style="color:#8396A8">Sin comentarios</span>';
    return `${esc(c.texto)}<br><span style="color:#8396A8;font-size:11px">${esc(c.autorNombre || '')} ${fmtMs(ms(c.fecha))}</span>`;
  };

  const titulo = (t) => {
    const link = appUrl ? `<a href="${appUrl}/#/tarea/${esc(t.id)}" style="color:#1D2D3E;font-weight:600;text-decoration:none">${esc(t.titulo)}</a>` : `<strong>${esc(t.titulo)}</strong>`;
    const meta = [t.labor, t.cuartel].filter(Boolean).map(esc).join(' · ');
    const prio = t.prioridad === 'alta' ? ' <span style="color:#AA0808;font-size:11px;font-weight:700">ALTA</span>' : '';
    return `${link}${prio}${meta ? `<br><span style="color:#556B82;font-size:12px">${meta}</span>` : ''}`;
  };

  const tablaActivas = (lista) => `
    <table width="100%" cellspacing="0" cellpadding="0" style="border-collapse:collapse;margin-bottom:8px">
      <tr><th ${th}>Tarea</th><th ${th}>Responsable</th><th ${th}>Fecha límite</th><th ${th}>Avance</th><th ${th}>Último comentario</th></tr>
      ${lista.map(t => {
        const atr = t.fechaLimite && t.fechaLimite < hoy;
        return `<tr>
          <td ${td}>${titulo(t)}</td>
          <td ${td}>${esc(t.responsableNombre || '-')}</td>
          <td ${td}><span style="color:${atr ? '#AA0808;font-weight:700' : '#333'}">${fmt(t.fechaLimite)}${atr ? '<br>ATRASADA' : ''}</span></td>
          <td ${td}>${barra(t.avance)}${t.medicion === 'cantidad' && Number(t.cantidadTotal) > 0 ? `<br><span style="font-size:11px;color:#556B82">${num(t.cantidadEjecutada)} / ${num(t.cantidadTotal)} ${esc(t.unidad || '')}</span>` : ''}</td>
          <td ${td}>${ultimo(t)}</td>
        </tr>`;
      }).join('')}
    </table>`;

  // Agrupar pendientes por sector
  const ordenArea = t => AREA_IDS.indexOf(areaDe(t));
  activas.sort((a, b) => ordenArea(a) - ordenArea(b) || porFecha(a, b));
  const sectores = [...new Set(activas.map(etSector))];
  const bloquesSector = sectores.map(s => {
    const lista = activas.filter(t => etSector(t) === s);
    return `<h3 style="font-size:15px;color:#0070F2;margin:18px 0 6px">${esc(s)} <span style="color:#556B82;font-weight:400">(${lista.length})</span></h3>${tablaActivas(lista)}`;
  }).join('');

  const tablaEjecutadas = ejecutadasSemana.length ? `
    <table width="100%" cellspacing="0" cellpadding="0" style="border-collapse:collapse">
      <tr><th ${th}>Tarea</th><th ${th}>${variasAreas ? 'Área · sector' : 'Sector'}</th><th ${th}>Responsable</th><th ${th}>Ejecutada</th><th ${th}>Estado</th></tr>
      ${ejecutadasSemana.map(t => `<tr>
        <td ${td}>${titulo(t)}</td>
        <td ${td}>${esc(etSector(t))}</td>
        <td ${td}>${esc(t.responsableNombre || '-')}</td>
        <td ${td}>${fmtMs(ms(t.ejecutadaEn))}</td>
        <td ${td}>${ESTADO_TXT[t.estado] || t.estado}</td>
      </tr>`).join('')}
    </table>` : `<p style="color:#556B82;font-size:13px">No se registraron tareas ejecutadas desde el ${desdeTxt}.</p>`;

  const tablaPorFinalizar = porFinalizar.length ? `
    <table width="100%" cellspacing="0" cellpadding="0" style="border-collapse:collapse">
      <tr><th ${th}>Tarea</th><th ${th}>${variasAreas ? 'Área · sector' : 'Sector'}</th><th ${th}>Responsable</th><th ${th}>Ejecutada</th></tr>
      ${porFinalizar.map(t => `<tr>
        <td ${td}>${titulo(t)}</td>
        <td ${td}>${esc(etSector(t))}</td>
        <td ${td}>${esc(t.responsableNombre || '-')}</td>
        <td ${td}>${fmtMs(ms(t.ejecutadaEn))}</td>
      </tr>`).join('')}
    </table>` : '<p style="color:#556B82;font-size:13px">No hay tareas esperando cierre.</p>';

  const resumenAreas = variasAreas ? `
    <table width="100%" cellspacing="0" cellpadding="0" style="border-collapse:collapse;margin:6px 0 4px">
      <tr><th ${th}>Área</th><th ${th}>Pendientes</th><th ${th}>Atrasadas</th><th ${th}>Ejecutadas en el período</th><th ${th}>Por finalizar</th></tr>
      ${AREA_IDS.map(a => {
        const de = l => l.filter(t => areaDe(t) === a).length;
        return `<tr><td ${td}><strong>${AREAS[a].nombre}</strong></td><td ${td}>${de(activas)}</td><td ${td}><span style="color:${de(atrasadas) ? '#AA0808;font-weight:700' : '#333'}">${de(atrasadas)}</span></td><td ${td}>${de(ejecutadasSemana)}</td><td ${td}>${de(porFinalizar)}</td></tr>`;
      }).join('')}
    </table>` : '';

  const html = `<!doctype html><html><body style="margin:0;background:#F5F6F7;font-family:Arial,Helvetica,sans-serif;color:#222">
  <table width="100%" cellspacing="0" cellpadding="0"><tr><td align="center" style="padding:16px 8px">
  <table width="100%" cellspacing="0" cellpadding="0" style="max-width:760px">
    <tr><td style="background:#0070F2;color:#fff;padding:18px 20px;border-radius:12px 12px 0 0">
      <div style="font-size:12px;opacity:.85">Sociedad Agrícola y Forestal La Cabaña</div>
      <div style="font-size:20px;font-weight:700">${esc(tituloReporte)}</div>
      <div style="font-size:13px;opacity:.9">${fmt(hoy)}</div>
    </td></tr>
    <tr><td style="background:#F5F6F7;padding:14px 14px 4px">
      <table width="100%" cellspacing="0" cellpadding="0"><tr>
        ${kpi(activas.length, 'Pendientes', '#0070F2')}
        ${kpi(atrasadas.length, 'Atrasadas', '#AA0808')}
        ${kpi(ejecutadasSemana.length, 'Ejecutadas en el período', '#256F3A')}
        ${kpi(porFinalizar.length, 'Por finalizar', '#E76500')}
      </tr></table>
    </td></tr>
    <tr><td style="background:#fff;padding:6px 18px 18px;border:1px solid #E5E5E5;border-top:0">
      ${resumenAreas ? `<h2 style="font-size:17px;color:#1D2D3E;margin:16px 0 6px">📊 Resumen por área</h2>${resumenAreas}` : ''}
      <h2 style="font-size:17px;color:#1D2D3E;margin:16px 0 6px">✅ Ejecutadas desde el ${desdeTxt}</h2>
      ${tablaEjecutadas}
      <h2 style="font-size:17px;color:#1D2D3E;margin:22px 0 6px">⏳ Tareas pendientes y en avance</h2>
      ${activas.length ? bloquesSector : '<p style="color:#556B82;font-size:13px">No hay tareas pendientes. 🎉</p>'}
      <h2 style="font-size:17px;color:#1D2D3E;margin:22px 0 6px">🔒 Ejecutadas esperando cierre del gerente</h2>
      ${tablaPorFinalizar}
      <p style="font-size:12px;color:#556B82;margin-top:20px">Finalizadas en el período: ${finalizadasSemana.length}.
      ${appUrl ? `Revisa el detalle en <a href="${appUrl}" style="color:#0070F2">${esc(appUrl.replace(/^https?:\/\//, ''))}</a>.` : ''}</p>
    </td></tr>
    <tr><td style="text-align:center;font-size:11px;color:#8396A8;padding:12px">Correo automático del Planner La Cabaña. ${pieEnvio}</td></tr>
  </table></td></tr></table></body></html>`;

  return {
    asunto,
    html,
    resumen: {
      pendientes: activas.length,
      atrasadas: atrasadas.length,
      ejecutadasSemana: ejecutadasSemana.length,
      porFinalizar: porFinalizar.length,
      finalizadasSemana: finalizadasSemana.length
    }
  };
}

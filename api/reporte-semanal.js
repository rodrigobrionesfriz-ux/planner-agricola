// Función de Vercel: envía el reporte de tareas por correo.
//
// Modos:
//  - Automático (GET o POST sin token, o con ?modo=auto): lo llaman GitHub Actions cada 10 minutos
//    y los cron de Vercel como respaldo. Solo envía si hoy es un día programado, ya pasó la hora
//    programada (máximo 3 horas de atraso) y todavía no se envió hoy. Es seguro llamarlo muchas veces.
//  - Manual (POST con token de un Super administrador o Gerente): envía en ese momento.
//
// La programación (días y hora) se edita en la app: Administración > Correo (solo Super administrador)
// y se guarda en Firestore en config/reporte.
//
// Variables de entorno en Vercel:
//   FIREBASE_SERVICE_ACCOUNT  JSON completo de la cuenta de servicio de Firebase
//   APP_URL                   (opcional) https://tu-app.vercel.app para los enlaces del correo
//   Envío por Gmail:  GMAIL_USER y GMAIL_APP_PASSWORD (contraseña de aplicación de Google)
//   o por Resend:     RESEND_API_KEY y REPORT_FROM
//   REPORT_TO        (opcional) destinatarios separados por coma si no se configuran en la app

import admin from 'firebase-admin';
import nodemailer from 'nodemailer';
import { generarReporte, DESTINATARIOS_BASE, normalizarProgramacion, describirProgramacion, ahoraChile } from '../lib/reporte.js';

const VENTANA_MIN = 180; // minutos de tolerancia después de la hora programada

function initAdmin() {
  if (!admin.apps.length) {
    const raw = process.env.FIREBASE_SERVICE_ACCOUNT;
    if (!raw) throw new Error('Falta la variable FIREBASE_SERVICE_ACCOUNT en Vercel');
    const sa = JSON.parse(raw);
    if (sa.private_key) sa.private_key = sa.private_key.replace(/\\n/g, '\n');
    admin.initializeApp({ credential: admin.credential.cert(sa) });
  }
  return admin;
}

async function usuarioManual(req, db) {
  const token = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  if (!token || token === process.env.CRON_SECRET) return null;
  try {
    const dec = await admin.auth().verifyIdToken(token);
    const p = await db.doc(`usuarios/${dec.uid}`).get();
    const d = p.data();
    if (p.exists && d.activo && ['superadmin', 'gerente'].includes(d.rol)) return { nombre: d.nombre };
  } catch (e) { /* token inválido */ }
  return false;
}

async function enviarCorreo({ para, asunto, html }) {
  if (process.env.RESEND_API_KEY) {
    const r = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: process.env.REPORT_FROM || 'Planner Agrícola <onboarding@resend.dev>', to: para, subject: asunto, html })
    });
    if (!r.ok) throw new Error(`Resend: ${r.status} ${await r.text()}`);
    return 'resend';
  }
  if (process.env.GMAIL_USER && process.env.GMAIL_APP_PASSWORD) {
    const t = nodemailer.createTransport({ service: 'gmail', auth: { user: process.env.GMAIL_USER, pass: process.env.GMAIL_APP_PASSWORD.replace(/\s/g, '') } });
    await t.sendMail({ from: `"Planner Agrícola La Cabaña" <${process.env.GMAIL_USER}>`, to: para.join(', '), subject: asunto, html });
    return 'gmail';
  }
  throw new Error('No hay servicio de correo configurado (GMAIL_USER + GMAIL_APP_PASSWORD o RESEND_API_KEY)');
}

function msDe(v) {
  if (!v) return 0;
  if (typeof v.toMillis === 'function') return v.toMillis();
  return new Date(v).getTime() || 0;
}

export default async function handler(req, res) {
  let db;
  try {
    initAdmin();
    db = admin.firestore();
  } catch (e) {
    return res.status(500).json({ error: e.message });
  }

  const manual = req.method === 'POST' && req.query?.modo !== 'auto' ? await usuarioManual(req, db) : null;
  if (manual === false) return res.status(401).json({ error: 'No autorizado' });
  const automatico = !manual;

  const cfgRef = db.doc('config/reporte');
  const ahora = ahoraChile();
  let slotTomado = false;

  try {
    const cfgSnap = await cfgRef.get();
    const cfg = cfgSnap.exists ? cfgSnap.data() : {};

    // Migración única: tareas y responsables creados antes de las áreas pasan al área Agrícola
    if (!cfg.migracionAreas) {
      for (const c of ['tareas', 'responsables']) {
        const sn = await db.collection(c).get();
        const sinArea = sn.docs.filter(d => !d.data().area);
        for (let i = 0; i < sinArea.length; i += 400) {
          const b = db.batch();
          sinArea.slice(i, i + 400).forEach(d => b.update(d.ref, { area: 'agricola' }));
          await b.commit();
        }
      }
      await cfgRef.set({ migracionAreas: true }, { merge: true });
    }
    const prog = normalizarProgramacion(cfg);

    if (automatico) {
      if (cfg.activo === false) return res.status(200).json({ ok: true, omitido: 'Envío automático desactivado' });
      const [h, m] = prog.hora.split(':').map(Number);
      const minProg = h * 60 + m;
      if (!prog.dias.includes(ahora.dow)) return res.status(200).json({ ok: true, omitido: 'Hoy no hay envío programado', ahora });
      if (ahora.minutos < minProg) return res.status(200).json({ ok: true, omitido: `Aún no son las ${prog.hora}`, ahora });
      if (ahora.minutos > minProg + VENTANA_MIN) return res.status(200).json({ ok: true, omitido: 'Fuera de la ventana de envío', ahora });

      // Reservar el envío de hoy de forma atómica, para no enviar dos veces
      slotTomado = await db.runTransaction(async tx => {
        const s = await tx.get(cfgRef);
        if (s.exists && s.data().ultimoSlot === ahora.fecha) return false;
        tx.set(cfgRef, { ultimoSlot: ahora.fecha }, { merge: true });
        return true;
      });
      if (!slotTomado) return res.status(200).json({ ok: true, omitido: 'Ya se envió hoy', ahora });
    }

    const destinatarios = cfg.destinatarios?.length ? cfg.destinatarios
      : process.env.REPORT_TO ? process.env.REPORT_TO.split(',').map(s => s.trim()).filter(Boolean)
      : DESTINATARIOS_BASE;

    // Período: desde el último envío automático (máximo 8 días atrás)
    const ultimoAuto = msDe(cfg.ultimoEnvioAuto);
    const desdeMs = ultimoAuto && Date.now() - ultimoAuto < 8 * 864e5 ? ultimoAuto : Date.now() - (prog.dias.length >= 5 ? 1 : 7) * 864e5;

    const snap = await db.collection('tareas').get();
    const tareas = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    const appUrl = (process.env.APP_URL || (req.headers.host ? `https://${req.headers.host}` : '')).replace(/\/$/, '');
    const { asunto, html, resumen } = generarReporte(tareas, {
      appUrl,
      desdeMs,
      titulo: prog.dias.length >= 5 ? 'Reporte diario de tareas' : 'Reporte de tareas',
      descripcionEnvio: describirProgramacion(prog)
    });

    const via = await enviarCorreo({ para: destinatarios, asunto, html });
    const detalle = `${automatico ? 'Automático' : 'Manual (' + manual.nombre + ')'} vía ${via}, ${destinatarios.length} destinatarios`;
    const datos = { ultimoEnvio: admin.firestore.FieldValue.serverTimestamp(), ultimoResultado: detalle };
    if (automatico) datos.ultimoEnvioAuto = admin.firestore.FieldValue.serverTimestamp();
    await cfgRef.set(datos, { merge: true });
    return res.status(200).json({ ok: true, asunto, destinatarios, resumen, via });
  } catch (e) {
    console.error(e);
    try {
      const datos = { ultimoEnvio: admin.firestore.FieldValue.serverTimestamp(), ultimoResultado: 'ERROR: ' + e.message };
      if (slotTomado) datos.ultimoSlot = null; // liberar para que el próximo intento reintente
      await cfgRef.set(datos, { merge: true });
    } catch (x) { /* ok */ }
    return res.status(500).json({ error: e.message });
  }
}

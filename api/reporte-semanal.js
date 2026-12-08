// Función de Vercel: envía el reporte semanal de tareas.
// - Automático: Vercel Cron la llama los lunes (ver vercel.json) con Authorization: Bearer CRON_SECRET
// - Manual: desde la app (Admin > Correo semanal > Enviar ahora) con el token de un Gerente o Super admin
//
// Variables de entorno en Vercel:
//   FIREBASE_SERVICE_ACCOUNT  JSON completo de la cuenta de servicio de Firebase
//   CRON_SECRET               texto secreto cualquiera (Vercel lo usa para autenticar el cron)
//   APP_URL                   (opcional) https://tu-app.vercel.app para los enlaces del correo
//   Envío por Gmail:  GMAIL_USER y GMAIL_APP_PASSWORD (contraseña de aplicación de Google)
//   o por Resend:     RESEND_API_KEY y REPORT_FROM (ej: "Planner <planner@forestallacabana.cl>")
//   REPORT_TO        (opcional) destinatarios separados por coma si no se configuran en la app

import admin from 'firebase-admin';
import nodemailer from 'nodemailer';
import { generarReporte, DESTINATARIOS_BASE } from '../lib/reporte.js';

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

async function autorizar(req, db) {
  const token = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  if (!token) return null;
  if (process.env.CRON_SECRET && token === process.env.CRON_SECRET) return { tipo: 'cron' };
  try {
    const dec = await admin.auth().verifyIdToken(token);
    const p = await db.doc(`usuarios/${dec.uid}`).get();
    const d = p.data();
    if (p.exists && d.activo && ['superadmin', 'gerente'].includes(d.rol)) return { tipo: 'manual', nombre: d.nombre };
  } catch (e) { /* token inválido */ }
  return null;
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

export default async function handler(req, res) {
  let db;
  try {
    initAdmin();
    db = admin.firestore();
  } catch (e) {
    return res.status(500).json({ error: e.message });
  }

  const quien = await autorizar(req, db);
  if (!quien) return res.status(401).json({ error: 'No autorizado' });

  const cfgRef = db.doc('config/reporte');
  try {
    const cfgSnap = await cfgRef.get();
    const cfg = cfgSnap.exists ? cfgSnap.data() : {};
    if (quien.tipo === 'cron' && cfg.activo === false) return res.status(200).json({ ok: true, omitido: 'Envío automático desactivado' });

    const destinatarios = cfg.destinatarios?.length ? cfg.destinatarios
      : process.env.REPORT_TO ? process.env.REPORT_TO.split(',').map(s => s.trim()).filter(Boolean)
      : DESTINATARIOS_BASE;

    const snap = await db.collection('tareas').get();
    const tareas = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    const appUrl = (process.env.APP_URL || (req.headers.host ? `https://${req.headers.host}` : '')).replace(/\/$/, '');
    const { asunto, html, resumen } = generarReporte(tareas, { appUrl });

    const via = await enviarCorreo({ para: destinatarios, asunto, html });
    const detalle = `${quien.tipo === 'cron' ? 'Automático' : 'Manual (' + quien.nombre + ')'} vía ${via}, ${destinatarios.length} destinatarios`;
    await cfgRef.set({ ultimoEnvio: admin.firestore.FieldValue.serverTimestamp(), ultimoResultado: detalle }, { merge: true });
    return res.status(200).json({ ok: true, asunto, destinatarios, resumen, via });
  } catch (e) {
    console.error(e);
    try { await cfgRef.set({ ultimoEnvio: admin.firestore.FieldValue.serverTimestamp(), ultimoResultado: 'ERROR: ' + e.message }, { merge: true }); } catch (x) { /* ok */ }
    return res.status(500).json({ error: e.message });
  }
}

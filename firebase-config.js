// Configuración de Firebase.
// 1) En https://console.firebase.google.com abre tu proyecto > Configuración del proyecto > Tus apps > App web.
// 2) Copia los valores de "firebaseConfig" aquí abajo.
// Mientras apiKey diga "PEGAR_AQUI", la app funciona en MODO DEMO con datos de ejemplo (no se guarda nada).

export const firebaseConfig = {
  apiKey: "AIzaSyB_PrjVfXQRyMyK3r9bJwWr2hF498KjPwM",
  authDomain: "planner-agricola.firebaseapp.com",
  projectId: "planner-agricola",
  storageBucket: "planner-agricola.firebasestorage.app",
  messagingSenderId: "6254674803",
  appId: "1:6254674803:web:06de2f198129cf3bc5fb06"
};

// Este correo entra automáticamente como Super administrador la primera vez que crea su cuenta.
// Debe coincidir con el correo escrito en firestore.rules.
export const SUPERADMIN_EMAIL = "rodrigo.briones.friz@gmail.com";

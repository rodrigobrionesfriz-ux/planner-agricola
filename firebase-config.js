// Configuración de Firebase.
// 1) En https://console.firebase.google.com abre tu proyecto > Configuración del proyecto > Tus apps > App web.
// 2) Copia los valores de "firebaseConfig" aquí abajo.
// Mientras apiKey diga "PEGAR_AQUI", la app funciona en MODO DEMO con datos de ejemplo (no se guarda nada).

export const firebaseConfig = {
  apiKey: "PEGAR_AQUI",
  authDomain: "",
  projectId: "",
  storageBucket: "",
  messagingSenderId: "",
  appId: ""
};

// Este correo entra automáticamente como Super administrador la primera vez que crea su cuenta.
// Debe coincidir con el correo escrito en firestore.rules.
export const SUPERADMIN_EMAIL = "rodrigo.briones.friz@gmail.com";

import axios from "axios";
import { getIdToken, signOut } from "firebase/auth";
import { auth } from "./firebase";

// ==========================================
// 1. CONFIGURACIÓN BASE
// ==========================================
const api = axios.create({
  // Lee la variable de entorno de Vite o usa Render como fallback
  baseURL: import.meta.env?.VITE_API_URL || "https://backend-vorkuta.onrender.com/api/v1",
  headers: {
    "Content-Type": "application/json",
    "Accept": "application/json", // Fuerza a Laravel a responder siempre en formato JSON
  },
});

// ==========================================
// 2. INTERCEPTOR DE REQUEST
// ==========================================
api.interceptors.request.use(
  (config) => {
    config.headers["Accept"] = "application/json";

    // No adjuntar token en rutas de login/registro
    const isPublicAuthRoute = config.url?.includes("/login") || config.url?.includes("/register");

    if (!isPublicAuthRoute) {
      const token = localStorage.getItem("token");
      if (token) {
        config.headers.Authorization = `Bearer ${token}`;
      }
    }

    return config;
  },
  (error) => Promise.reject(error)
);

// ==========================================
// 3. INTERCEPTOR DE RESPONSE
// ==========================================
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const status = error.response?.status;
    const url = error.config?.url || "";

    // Excepciones donde un 401 NO debe disparar el logout:
    const isAuthRequest = url.includes("/login") || url.includes("/register") || url.includes("/logout") || url.includes("/auth/me");
    const isHexDbRequest = url.includes("/hexdb"); // Si HexDB falla con 401, no expulsamos al usuario

    const token = localStorage.getItem("token");

    // Solo cerramos sesión si el usuario tenía token y la ruta rechazada era privada
    if (status === 401 && !isAuthRequest && !isHexDbRequest && token) {
      console.warn("Token de sesión expirado o inválido. Cerrando sesión...");
      await logout();
    }

    return Promise.reject(error);
  }
);

// ==========================================
// 4. LOGIN CON FIREBASE
// ==========================================
export const loginWithFirebase = async () => {
  const user = auth.currentUser;
  if (!user) throw new Error("Usuario no logueado en Firebase.");

  const firebaseToken = await getIdToken(user, true);

  const res = await api.post(
    "/login",
    { firebase_token: firebaseToken },
    {
      headers: { Authorization: `Bearer ${firebaseToken}` },
    }
  );

  const accessToken = res.data.access_token || res.data.token;

  if (accessToken) {
    localStorage.setItem("token", accessToken);
    api.defaults.headers.common["Authorization"] = `Bearer ${accessToken}`;
  }

  return res.data;
};

// ==========================================
// 5. REGISTRO CON FIREBASE
// ==========================================
export const registerWithFirebase = async (name) => {
  const user = auth.currentUser;
  if (!user) throw new Error("Usuario no creado en Firebase.");

  const firebaseToken = await getIdToken(user, true);

  const res = await api.post(
    "/register",
    {
      firebase_uid: user.uid,
      email: user.email,
      name: name || user.displayName || user.email.split("@")[0],
    },
    {
      headers: { Authorization: `Bearer ${firebaseToken}` },
    }
  );

  const accessToken = res.data.access_token || res.data.token;

  if (accessToken) {
    localStorage.setItem("token", accessToken);
    api.defaults.headers.common["Authorization"] = `Bearer ${accessToken}`;
  }

  return res.data;
};

// ==========================================
// 6. LOGOUT
// ==========================================
export const logout = async () => {
  try {
    // Si tu backend tiene endpoint de logout, puedes llamarlo sin temor a bucle
    const token = localStorage.getItem("token");
    if (token) {
      try {
        await api.post("/auth/logout");
      } catch (e) {
        // Ignoramos error en el backend durante logout
      }
    }

    await signOut(auth);
    localStorage.removeItem("token");
    delete api.defaults.headers.common["Authorization"];
    console.log("Usuario desconectado correctamente.");
  } catch (error) {
    console.error("Error cerrando sesión:", error);
  }
};

export default api;
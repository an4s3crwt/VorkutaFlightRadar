import React, { useState } from 'react';
import { signInWithEmailAndPassword, sendPasswordResetEmail } from 'firebase/auth';
import { auth } from '../firebase';
import { useNavigate, Link } from 'react-router-dom';
import { useDispatch } from 'react-redux';
import { login } from '../redux/authSlice';
import api from './../api';

export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [error, setError] = useState(null);
  const [infoMsg, setInfoMsg] = useState(null);
  const [loading, setLoading] = useState(false);
  const [resetting, setResetting] = useState(false);

  const navigate = useNavigate();
  const dispatch = useDispatch();

  const handleLogin = async (e) => {
    e.preventDefault();
    setError(null);
    setInfoMsg(null);
    setLoading(true);

    try {
      const userCredential = await signInWithEmailAndPassword(auth, email.trim(), password);
      const firebaseToken = await userCredential.user.getIdToken(true);

      const res = await api.post(
        '/login',
        { firebase_token: firebaseToken },
        {
          headers: {
            Authorization: `Bearer ${firebaseToken}`,
          },
        }
      );

      const backendData = res.data;
      const sanctumToken = backendData.access_token || backendData.token;

      if (!sanctumToken) {
        throw new Error('El servidor no devolvió un token de sesión.');
      }

      localStorage.setItem('token', sanctumToken);
      api.defaults.headers.common['Authorization'] = `Bearer ${sanctumToken}`;

      dispatch(
        login({
          user: backendData.user,
          token: sanctumToken,
        })
      );

      navigate('/');
    } catch (err) {
      const code = err.code || '';
      if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found') {
        setError('Correo o contraseña incorrectos.');
      } else if (code === 'auth/too-many-requests') {
        setError('Demasiados intentos fallidos. Espera unos minutos.');
      } else {
        setError('Error de conexión con el servidor.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handlePasswordReset = async () => {
    setError(null);
    setInfoMsg(null);

    if (!email.trim()) {
      setError('Escribe tu correo arriba para enviarte el enlace de recuperación.');
      return;
    }

    setResetting(true);
    try {
      await sendPasswordResetEmail(auth, email.trim());
      setInfoMsg('Enlace de recuperación enviado a tu correo.');
    } catch (err) {
      if (err.code === 'auth/too-many-requests') {
        setError('Espera unos minutos antes de volver a intentarlo.');
      } else {
        setError('No se pudo enviar el correo. Verifica la dirección.');
      }
    } finally {
      setResetting(false);
    }
  };

  return (
    <div className="min-h-full flex items-center justify-center px-4 py-12 font-[Inter]">
      {/* Tarjeta Central Monocroma */}
      <div className="w-full max-w-sm bg-white dark:bg-black border border-neutral-200 dark:border-neutral-800 rounded-3xl shadow-[0_20px_60px_-15px_rgba(0,0,0,0.08)] dark:shadow-none p-8 sm:p-10 transition-all duration-300">
        
        {/* Cabecera */}
        <div className="text-center mb-9">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-neutral-200 dark:border-neutral-800 mb-4">
            <span className="w-1.5 h-1.5 rounded-full bg-black dark:bg-white animate-pulse" />
            <span className="text-[10px] font-mono uppercase tracking-[0.2em] text-neutral-500 dark:text-neutral-400">
              ADS-B Radar
            </span>
          </div>

          <h1 className="text-4xl font-semibold tracking-tight text-black dark:text-white mb-2">
            Vorkuta
          </h1>
          <p className="text-xs text-neutral-500 dark:text-neutral-400 tracking-wide">
            Sign in to your control panel
          </p>
        </div>

        {/* Alertas */}
        {error && (
          <div className="mb-5 px-3.5 py-2.5 rounded-xl border border-red-200 dark:border-red-900/60 bg-red-50/70 dark:bg-red-950/40 text-red-600 dark:text-red-400 text-xs font-medium text-center">
            {error}
          </div>
        )}

        {infoMsg && (
          <div className="mb-5 px-3.5 py-2.5 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 text-black dark:text-white text-xs font-medium text-center">
            {infoMsg}
          </div>
        )}

        {/* Formulario */}
        <form onSubmit={handleLogin} className="space-y-6">
          {/* Email */}
          <div>
            <label
              htmlFor="login-email"
              className="block text-[11px] font-medium uppercase tracking-widest text-neutral-500 dark:text-neutral-400 mb-2"
            >
              Email Address
            </label>
            <input
              id="login-email"
              type="email"
              autoComplete="email"
              placeholder="name@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              className="w-full px-4 py-3 text-sm bg-transparent text-black dark:text-white placeholder-neutral-400 dark:placeholder-neutral-600 border border-neutral-200 dark:border-neutral-800 rounded-xl focus:outline-none focus:border-black dark:focus:border-white transition-colors"
            />
          </div>

          {/* Password */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label
                htmlFor="login-password"
                className="block text-[11px] font-medium uppercase tracking-widest text-neutral-500 dark:text-neutral-400"
              >
                Password
              </label>
              <button
                type="button"
                onClick={handlePasswordReset}
                disabled={resetting}
                className="text-[11px] text-neutral-500 hover:text-black dark:hover:text-white transition-colors disabled:opacity-40"
              >
                {resetting ? 'Sending...' : 'Forgot?'}
              </button>
            </div>

            <div className="relative">
              <input
                id="login-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                className="w-full pl-4 pr-11 py-3 text-sm bg-transparent text-black dark:text-white placeholder-neutral-400 dark:placeholder-neutral-600 border border-neutral-200 dark:border-neutral-800 rounded-xl focus:outline-none focus:border-black dark:focus:border-white transition-colors"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-black dark:hover:text-white p-1 transition-colors"
              >
                <i className={`fa ${showPassword ? 'fa-eye-slash' : 'fa-eye'} text-sm`} />
              </button>
            </div>
          </div>

          {/* Submit */}
          <button
            type="submit"
            disabled={loading}
            className="w-full py-3.5 bg-black dark:bg-white text-white dark:text-black text-sm font-medium rounded-xl transition-all duration-200 hover:opacity-85 active:scale-[0.99] disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center gap-2"
          >
            {loading ? (
              <>
                <span className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
                <span>Signing in...</span>
              </>
            ) : (
              'Sign In'
            )}
          </button>
        </form>

        {/* Enlace al Registro */}
        <div className="mt-7 pt-6 border-t border-neutral-100 dark:border-neutral-900 text-center">
          <p className="text-xs text-neutral-500 dark:text-neutral-400">
            Don’t have an account?{' '}
            <Link
              to="/register"
              className="text-black dark:text-white font-semibold hover:underline"
            >
              Create one
            </Link>
          </p>
        </div>

        {/* Footer */}
        <div className="mt-8 text-center text-[10px] font-mono text-neutral-400 dark:text-neutral-600 tracking-widest uppercase">
          © 2026 Vorkuta • Precision. Design. Flight.
        </div>
      </div>
    </div>
  );
}
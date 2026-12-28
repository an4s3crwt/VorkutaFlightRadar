import React, { useState } from 'react';
import { createUserWithEmailAndPassword, updateProfile } from 'firebase/auth';
import { auth } from '../firebase';
import { useNavigate, Link } from 'react-router-dom';
import { useDispatch } from 'react-redux';
import { login } from '../redux/authSlice';
import { registerWithFirebase } from '../api';

const getPasswordStrength = (pwd) => {
  if (!pwd) return 0;
  let score = 0;
  if (pwd.length >= 8) score++;
  if (/[A-Z]/.test(pwd)) score++;
  if (/[0-9]/.test(pwd)) score++;
  if (/[^A-Za-z0-9]/.test(pwd)) score++;
  return score;
};

const STRENGTH_LABELS = ['', 'Weak', 'Fair', 'Good', 'Strong'];

export default function Register() {
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    password: '',
    password_confirmation: '',
  });
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);

  const navigate = useNavigate();
  const dispatch = useDispatch();

  const strength = getPasswordStrength(formData.password);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    setErrors((prev) => ({ ...prev, [name]: '', password: '', general: '' }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrors({});

    if (formData.password.length < 8) {
      setErrors({ password: 'Password must be at least 8 characters.' });
      return;
    }

    if (formData.password !== formData.password_confirmation) {
      setErrors({ password: 'Passwords do not match.' });
      return;
    }

    setLoading(true);

    try {
      // 1. Crear usuario en Firebase
      const userCredential = await createUserWithEmailAndPassword(
        auth,
        formData.email.trim(),
        formData.password
      );
      await updateProfile(userCredential.user, {
        displayName: formData.name.trim(),
      });

      // 2. Sincronizar con Laravel y obtener Token de Sanctum
      const backendData = await registerWithFirebase(formData.name.trim());
      const sanctumToken = backendData.access_token || backendData.token;

      // 3. Guardar en Redux
      dispatch(
        login({
          user: backendData.user,
          token: sanctumToken,
        })
      );

      // 4. Redirigir a la vista principal
      navigate('/');
    } catch (err) {
      console.error('Error en registro:', err);
      let message = 'Registration error. Please try again.';
      if (err.code === 'auth/email-already-in-use') {
        message = 'This email is already registered.';
      } else if (err.code === 'auth/invalid-email') {
        message = 'Invalid email address.';
      } else if (err.code === 'auth/weak-password') {
        message = 'Password is too weak. Use at least 8 characters.';
      } else if (err.response?.data?.error) {
        message = `Server error: ${err.response.data.error}`;
      }
      setErrors({ general: message });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-full flex items-center justify-center px-4 py-10 font-[Inter]">
      <div className="w-full max-w-3xl bg-white dark:bg-black border border-neutral-200 dark:border-neutral-800 rounded-3xl shadow-[0_20px_60px_-15px_rgba(0,0,0,0.08)] dark:shadow-none p-8 sm:p-12 transition-all duration-300 flex flex-col md:flex-row gap-10 md:gap-12 items-center">
        
        {/* Lado izquierdo — Branding monocromo */}
        <div className="flex-1 text-center md:text-left">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-neutral-200 dark:border-neutral-800 mb-5">
            <span className="w-1.5 h-1.5 rounded-full bg-black dark:bg-white animate-pulse" />
            <span className="text-[10px] font-mono uppercase tracking-[0.2em] text-neutral-500 dark:text-neutral-400">
              Operator Access
            </span>
          </div>

          <h1 className="text-5xl font-semibold tracking-tight text-black dark:text-white mb-3">
            Vorkuta
          </h1>
          <p className="text-sm text-neutral-500 dark:text-neutral-400 tracking-wide max-w-xs mx-auto md:mx-0 leading-relaxed">
            Create your operator account to track live ADS-B telemetry and airspace anomalies.
          </p>

          <div className="hidden md:block mt-10 pt-6 border-t border-neutral-100 dark:border-neutral-900">
            <p className="text-[10px] font-mono text-neutral-400 dark:text-neutral-600 tracking-widest uppercase">
              © 2026 Vorkuta • Precision. Design. Flight.
            </p>
          </div>
        </div>

        {/* Lado derecho — Formulario */}
        <div className="flex-1 w-full flex flex-col">
          {errors.general && (
            <div className="mb-5 px-3.5 py-2.5 rounded-xl border border-red-200 dark:border-red-900/60 bg-red-50/70 dark:bg-red-950/40 text-red-600 dark:text-red-400 text-xs font-medium text-center">
              {errors.general}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label
                htmlFor="reg-name"
                className="block text-[11px] font-medium uppercase tracking-widest text-neutral-500 dark:text-neutral-400 mb-2"
              >
                Full Name
              </label>
              <input
                id="reg-name"
                type="text"
                name="name"
                autoComplete="name"
                placeholder="Alex Mercer"
                value={formData.name}
                onChange={handleChange}
                required
                className="w-full px-4 py-3 text-sm bg-transparent text-black dark:text-white placeholder-neutral-400 dark:placeholder-neutral-600 border border-neutral-200 dark:border-neutral-800 rounded-xl focus:outline-none focus:border-black dark:focus:border-white transition-colors"
              />
            </div>

            <div>
              <label
                htmlFor="reg-email"
                className="block text-[11px] font-medium uppercase tracking-widest text-neutral-500 dark:text-neutral-400 mb-2"
              >
                Email Address
              </label>
              <input
                id="reg-email"
                type="email"
                name="email"
                autoComplete="email"
                placeholder="name@example.com"
                value={formData.email}
                onChange={handleChange}
                required
                className="w-full px-4 py-3 text-sm bg-transparent text-black dark:text-white placeholder-neutral-400 dark:placeholder-neutral-600 border border-neutral-200 dark:border-neutral-800 rounded-xl focus:outline-none focus:border-black dark:focus:border-white transition-colors"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-2">
                <label
                  htmlFor="reg-password"
                  className="block text-[11px] font-medium uppercase tracking-widest text-neutral-500 dark:text-neutral-400"
                >
                  Password
                </label>
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="text-[11px] text-neutral-500 hover:text-black dark:hover:text-white transition-colors"
                >
                  {showPassword ? 'Hide' : 'Show'}
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  id="reg-password"
                  type={showPassword ? 'text' : 'password'}
                  name="password"
                  autoComplete="new-password"
                  placeholder="Min. 8 chars"
                  value={formData.password}
                  onChange={handleChange}
                  required
                  minLength={8}
                  className="w-full px-4 py-3 text-sm bg-transparent text-black dark:text-white placeholder-neutral-400 dark:placeholder-neutral-600 border border-neutral-200 dark:border-neutral-800 rounded-xl focus:outline-none focus:border-black dark:focus:border-white transition-colors"
                />

                <input
                  id="reg-password-confirm"
                  type={showPassword ? 'text' : 'password'}
                  name="password_confirmation"
                  autoComplete="new-password"
                  placeholder="Confirm"
                  value={formData.password_confirmation}
                  onChange={handleChange}
                  required
                  className="w-full px-4 py-3 text-sm bg-transparent text-black dark:text-white placeholder-neutral-400 dark:placeholder-neutral-600 border border-neutral-200 dark:border-neutral-800 rounded-xl focus:outline-none focus:border-black dark:focus:border-white transition-colors"
                />
              </div>

              {/* Barra minimalista de fuerza de contraseña */}
              {formData.password && (
                <div className="mt-2.5 flex items-center gap-2">
                  <div className="flex-1 grid grid-cols-4 gap-1.5">
                    {[1, 2, 3, 4].map((level) => (
                      <div
                        key={level}
                        className={`h-1 rounded-full transition-colors duration-300 ${
                          strength >= level
                            ? 'bg-black dark:bg-white'
                            : 'bg-neutral-200 dark:bg-neutral-800'
                        }`}
                      />
                    ))}
                  </div>
                  <span className="text-[10px] font-mono uppercase tracking-wider text-neutral-500 dark:text-neutral-400 w-12 text-right">
                    {STRENGTH_LABELS[strength]}
                  </span>
                </div>
              )}

              {errors.password && (
                <p className="text-xs text-red-500 dark:text-red-400 mt-2 font-medium">
                  {errors.password}
                </p>
              )}
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3.5 bg-black dark:bg-white text-white dark:text-black text-sm font-medium rounded-xl transition-all duration-200 hover:opacity-85 active:scale-[0.99] disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center gap-2"
            >
              {loading ? (
                <>
                  <span className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
                  <span>Creating account...</span>
                </>
              ) : (
                'Create Account'
              )}
            </button>
          </form>

          <div className="mt-6 pt-5 border-t border-neutral-100 dark:border-neutral-900 text-center">
            <p className="text-xs text-neutral-500 dark:text-neutral-400">
              Already have an account?{' '}
              <Link
                to="/login"
                className="text-black dark:text-white font-semibold hover:underline"
              >
                Sign in
              </Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
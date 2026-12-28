import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { sendEmailVerification, updateProfile } from 'firebase/auth';
import { auth } from './../firebase';
import api from './../api';
import { useAuth } from '../context/AuthContext';

const PRESET_AVATARS = [
    'https://api.dicebear.com/9.x/avataaars/svg?seed=Pilot1&backgroundColor=e5e5e5',
    'https://api.dicebear.com/9.x/avataaars/svg?seed=Radar2&backgroundColor=d4d4d4',
    'https://api.dicebear.com/9.x/avataaars/svg?seed=SkyWalker&backgroundColor=f5f5f5',
    'https://api.dicebear.com/9.x/avataaars/svg?seed=Maverick&backgroundColor=e5e5e5',
    'https://api.dicebear.com/9.x/bottts/svg?seed=Vorkuta&backgroundColor=d4d4d4',
    'https://api.dicebear.com/9.x/bottts/svg?seed=AutoPilot&backgroundColor=f5f5f5',
    'https://api.dicebear.com/9.x/thumbs/svg?seed=Captain&backgroundColor=e5e5e5',
    'https://api.dicebear.com/9.x/thumbs/svg?seed=CoPilot&backgroundColor=d4d4d4',
    'https://api.dicebear.com/9.x/lorelei/svg?seed=Tower&backgroundColor=f5f5f5',
    'https://api.dicebear.com/9.x/lorelei/svg?seed=Control&backgroundColor=e5e5e5',
    'https://api.dicebear.com/9.x/adventurer/svg?seed=Aviator&backgroundColor=d4d4d4',
    'https://api.dicebear.com/9.x/identicon/svg?seed=ATC99&backgroundColor=f5f5f5',
];

export default function Profile() {
    const { user: authUser, logout } = useAuth();
    const [user, setUser] = useState(authUser || null);
    const [loading, setLoading] = useState(!authUser);
    const [imgError, setImgError] = useState(false);
    const [copiedField, setCopiedField] = useState(null);

    // Estado para editar avatar
    const [editingAvatar, setEditingAvatar] = useState(false);
    const [customUrl, setCustomUrl] = useState('');
    const [savingPhoto, setSavingPhoto] = useState(false);
    const [photoMsg, setPhotoMsg] = useState(null);

    // Estado para editar nombre
    const [editingName, setEditingName] = useState(false);
    const [newName, setNewName] = useState('');
    const [savingName, setSavingName] = useState(false);
    const [nameMsg, setNameMsg] = useState(null);

    // Estado para verificación de email
    const [sendingVerify, setSendingVerify] = useState(false);
    const [verifyMsg, setVerifyMsg] = useState(null);

    useEffect(() => {
        let isMounted = true;
        const fetchProfile = async () => {
            try {
                const response = await api.get('/auth/me');
                const userData = response.data?.user || response.data;
                if (isMounted && userData) {
                    setUser(userData);
                    setCustomUrl(userData.photo_url || '');
                    setNewName(userData.name || '');
                }
            } catch (err) {
                console.warn('Usando datos de sesión local:', err.response?.status || err.message);
            } finally {
                if (isMounted) setLoading(false);
            }
        };
        fetchProfile();
        return () => { isMounted = false; };
    }, []);

    const syncLocalUser = (updatedUser) => {
        try {
            if (localStorage.getItem('user')) {
                localStorage.setItem('user', JSON.stringify(updatedUser));
            }
        } catch {}
    };

    const handleSavePhoto = async (newUrl) => {
        setSavingPhoto(true);
        setPhotoMsg(null);
        try {
            const res = await api.put('/auth/profile', { photo_url: newUrl || null });
            const updatedUser = res.data?.user || res.data;

            // Sincronizar también con Firebase para que no lo pise al volver a entrar
            if (auth.currentUser) {
                await updateProfile(auth.currentUser, { photoURL: newUrl || '' });
            }

            setUser(updatedUser);
            syncLocalUser(updatedUser);
            setCustomUrl(updatedUser.photo_url || newUrl || '');
            setImgError(false);
            setEditingAvatar(false);
            setPhotoMsg('Avatar actualizado');
            setTimeout(() => setPhotoMsg(null), 2500);
        } catch {
            setPhotoMsg('Error: introduce una URL válida (https://...)');
        } finally {
            setSavingPhoto(false);
        }
    };

    const handleSaveName = async (e) => {
        e.preventDefault();
        const trimmed = newName.trim();
        if (!trimmed || trimmed === user?.name) {
            setEditingName(false);
            return;
        }

        setSavingName(true);
        setNameMsg(null);
        try {
            const res = await api.put('/auth/profile', { name: trimmed });
            const updatedUser = res.data?.user || res.data;

            // Sincronizar también con Firebase para que no lo pise al volver a entrar
            if (auth.currentUser) {
                await updateProfile(auth.currentUser, { displayName: trimmed });
            }

            setUser(updatedUser);
            syncLocalUser(updatedUser);
            setNewName(updatedUser.name || trimmed);
            setEditingName(false);
            setNameMsg('Nombre actualizado');
            setTimeout(() => setNameMsg(null), 2500);
        } catch {
            setNameMsg('No se pudo actualizar el nombre');
        } finally {
            setSavingName(false);
        }
    };

    const handleSendVerification = async () => {
        const fbUser = auth.currentUser;
        if (!fbUser) {
            setVerifyMsg('No se detectó sesión activa de Firebase.');
            return;
        }

        setSendingVerify(true);
        setVerifyMsg(null);
        try {
            await sendEmailVerification(fbUser);
            setVerifyMsg('Correo de verificación enviado. Revisa tu bandeja de entrada o spam.');
        } catch (err) {
            if (err.code === 'auth/too-many-requests') {
                setVerifyMsg('Espera unos minutos antes de volver a solicitarlo.');
            } else {
                setVerifyMsg('No se pudo enviar el correo de verificación.');
            }
        } finally {
            setSendingVerify(false);
        }
    };

    const formatDate = (dateString) => {
        if (!dateString) return 'N/A';
        return new Date(dateString).toLocaleDateString('es-ES', {
            year: 'numeric',
            month: 'short',
            day: 'numeric',
        });
    };

    const getInitials = (name) =>
        name
            ? name.split(' ').map((n) => n[0]).join('').substring(0, 2).toUpperCase()
            : 'OP';

    const copyToClipboard = (text, field) => {
        if (!text) return;
        navigator.clipboard.writeText(String(text));
        setCopiedField(field);
        setTimeout(() => setCopiedField(null), 2000);
    };

    const handleLogout = async () => {
        try {
            await api.post('/auth/logout');
        } catch {}
        finally {
            if (typeof logout === 'function') logout();
            else {
                localStorage.removeItem('token');
                localStorage.removeItem('user');
                window.location.href = '/login';
            }
        }
    };

    if (loading) {
        return (
            <div className="flex flex-col justify-center items-center min-h-[70vh] gap-3">
                <div className="animate-spin rounded-full h-9 w-9 border-2 border-black dark:border-white border-t-transparent"></div>
                <p className="text-xs font-mono text-neutral-500 uppercase tracking-widest">Verifying credentials...</p>
            </div>
        );
    }

    if (!user) {
        return (
            <div className="max-w-md mx-auto mt-20 p-6 bg-white dark:bg-black border border-neutral-200 dark:border-neutral-800 rounded-2xl text-center">
                <p className="text-neutral-800 dark:text-neutral-200 font-semibold text-sm">
                    No se pudo cargar tu perfil. Vuelve a iniciar sesión.
                </p>
                <Link to="/login" className="inline-block mt-4 px-5 py-2 bg-black dark:bg-white text-white dark:text-black text-xs font-bold rounded-xl">
                    Ir al Login
                </Link>
            </div>
        );
    }

    const avatarSrc = user.photo_url || user.avatar_url || auth.currentUser?.photoURL;
    const isAdmin = user.role?.toLowerCase() === 'admin';
    const isVerified = Boolean(
        user.email_verified_at ||
        user.firebase_data?.email_verified ||
        auth.currentUser?.emailVerified
    );
    const lastLogin =
        user.last_activity ||
        user.firebase_data?.metadata?.last_login_at?.date ||
        user.updated_at;

    return (
        <div className="max-w-3xl mx-auto px-4 py-8">
            <div className="bg-white dark:bg-black rounded-3xl shadow-xl dark:shadow-none overflow-hidden border border-neutral-200 dark:border-neutral-800">
                
                {/* CABECERA MONOCROMA */}
                <div className="h-44 bg-neutral-950 relative overflow-hidden p-6 flex justify-between items-start border-b border-neutral-800">
                    <div
                        className="absolute inset-0 opacity-20"
                        style={{
                            backgroundImage: 'radial-gradient(circle at 2px 2px, rgba(255,255,255,0.35) 1px, transparent 0)',
                            backgroundSize: '24px 24px',
                        }}
                    />

                    <div className="relative z-10 flex items-center gap-2 bg-white/10 backdrop-blur-md px-3 py-1.5 rounded-full border border-white/15">
                        <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse"></span>
                        <span className="text-[10px] font-mono font-bold text-neutral-200 tracking-widest uppercase">
                            VORKUTA RADAR PASS
                        </span>
                    </div>

                    <button
                        onClick={handleLogout}
                        className="relative z-10 flex items-center gap-2 bg-white/10 hover:bg-white/20 text-white px-4 py-1.5 rounded-full text-xs font-mono font-bold transition backdrop-blur-md border border-white/15"
                    >
                        <i className="fa fa-sign-out"></i>
                        Sign Out
                    </button>
                </div>

                {/* CONTENIDO PRINCIPAL */}
                <div className="px-6 sm:px-10 pb-10 flex flex-col items-center relative -mt-20">
                    
                    {/* AVATAR + BOTÓN EDITAR */}
                    <div className="relative group">
                        <div className="h-36 w-36 rounded-full p-1 bg-neutral-200 dark:bg-neutral-800 shadow-xl">
                            <div className="h-full w-full rounded-full border-4 border-white dark:border-black bg-neutral-100 dark:bg-neutral-900 flex items-center justify-center overflow-hidden">
                                {avatarSrc && !imgError ? (
                                    <img
                                        src={avatarSrc}
                                        alt={user.name}
                                        className="h-full w-full object-cover"
                                        onError={() => setImgError(true)}
                                    />
                                ) : (
                                    <span className="text-4xl font-black text-black dark:text-white tracking-tight">
                                        {getInitials(user.name)}
                                    </span>
                                )}
                            </div>
                        </div>

                        <button
                            onClick={() => setEditingAvatar((prev) => !prev)}
                            title="Cambiar foto de perfil"
                            className="absolute bottom-1 right-1 w-10 h-10 rounded-full bg-black dark:bg-white text-white dark:text-black border-4 border-white dark:border-black shadow-lg flex items-center justify-center transition transform hover:scale-105"
                        >
                            <i className="fa fa-camera text-xs"></i>
                        </button>
                    </div>

                    {photoMsg && (
                        <p className="mt-3 text-xs font-mono font-semibold text-neutral-600 dark:text-neutral-300">
                            {photoMsg}
                        </p>
                    )}

                    {/* SELECTOR DE AVATAR DESPLEGABLE (12 AVATARES) */}
                    {editingAvatar && (
                        <div className="mt-5 w-full max-w-md p-4 rounded-2xl bg-neutral-50 dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800">
                            <p className="text-xs font-bold text-neutral-700 dark:text-neutral-300 mb-3">
                                Elige un avatar o pega una URL de imagen:
                            </p>

                            <div className="grid grid-cols-6 gap-2.5 mb-4">
                                {PRESET_AVATARS.map((url, idx) => (
                                    <button
                                        key={idx}
                                        type="button"
                                        disabled={savingPhoto}
                                        onClick={() => handleSavePhoto(url)}
                                        className={`w-11 h-11 sm:w-12 sm:h-12 rounded-full overflow-hidden border-2 transition transform hover:scale-110 bg-white ${
                                            avatarSrc === url
                                                ? 'border-black dark:border-white ring-2 ring-neutral-400/50'
                                                : 'border-transparent hover:border-neutral-400'
                                        }`}
                                    >
                                        <img src={url} alt={`Avatar ${idx + 1}`} className="w-full h-full object-cover" />
                                    </button>
                                ))}
                            </div>

                            <div className="flex gap-2">
                                <input
                                    type="url"
                                    value={customUrl}
                                    onChange={(e) => setCustomUrl(e.target.value)}
                                    placeholder="https://ejemplo.com/mi-foto.jpg"
                                    className="flex-1 px-3 py-2 text-xs rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-black text-black dark:text-white outline-none focus:border-black dark:focus:border-white transition-colors"
                                />
                                <button
                                    type="button"
                                    disabled={savingPhoto}
                                    onClick={() => handleSavePhoto(customUrl)}
                                    className="px-4 py-2 bg-black dark:bg-white hover:opacity-85 disabled:opacity-50 text-white dark:text-black text-xs font-bold rounded-xl transition"
                                >
                                    {savingPhoto ? '...' : 'Guardar'}
                                </button>
                            </div>
                        </div>
                    )}

                    {/* IDENTIDAD + EDICIÓN DE NOMBRE */}
                    <div className="text-center mt-4 w-full max-w-md">
                        {editingName ? (
                            <form onSubmit={handleSaveName} className="flex items-center justify-center gap-2 mb-1">
                                <input
                                    type="text"
                                    value={newName}
                                    onChange={(e) => setNewName(e.target.value)}
                                    maxLength={50}
                                    autoFocus
                                    className="px-3 py-1.5 text-base font-bold text-center rounded-xl border border-black dark:border-white bg-white dark:bg-neutral-950 text-black dark:text-white outline-none"
                                />
                                <button
                                    type="submit"
                                    disabled={savingName}
                                    className="px-3 py-1.5 bg-black dark:bg-white text-white dark:text-black text-xs font-bold rounded-xl hover:opacity-85 transition"
                                >
                                    {savingName ? '...' : 'OK'}
                                </button>
                                <button
                                    type="button"
                                    onClick={() => {
                                        setEditingName(false);
                                        setNewName(user.name || '');
                                    }}
                                    className="px-2.5 py-1.5 bg-neutral-200 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300 text-xs font-bold rounded-xl hover:opacity-80 transition"
                                >
                                    ✕
                                </button>
                            </form>
                        ) : (
                            <div className="flex items-center justify-center gap-2">
                                <h1 className="text-2xl sm:text-3xl font-black text-black dark:text-white tracking-tight">
                                    {user.name || 'Radar Operator'}
                                </h1>
                                <button
                                    onClick={() => {
                                        setNewName(user.name || '');
                                        setEditingName(true);
                                    }}
                                    title="Editar nombre"
                                    className="text-neutral-400 hover:text-black dark:hover:text-white transition p-1"
                                >
                                    <i className="fa fa-pencil text-sm"></i>
                                </button>
                                {isVerified && (
                                    <i className="fa fa-check-circle text-black dark:text-white text-lg" title="Email verificado"></i>
                                )}
                            </div>
                        )}

                        {nameMsg && (
                            <p className="text-xs font-mono font-semibold text-neutral-600 dark:text-neutral-300 mt-1">{nameMsg}</p>
                        )}

                        <p className="text-neutral-500 dark:text-neutral-400 text-sm font-medium mt-1">{user.email}</p>

                        {/* BADGES + BOTÓN VERIFICAR EMAIL */}
                        <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
                            <span
                                className={`px-3.5 py-1 rounded-full text-[11px] font-mono font-extrabold uppercase tracking-wider border ${
                                    isAdmin
                                        ? 'bg-black text-white border-black dark:bg-white dark:text-black dark:border-white'
                                        : 'bg-neutral-100 text-neutral-800 border-neutral-200 dark:bg-neutral-900 dark:text-neutral-200 dark:border-neutral-800'
                                }`}
                            >
                                <i className={`fa ${isAdmin ? 'fa-shield' : 'fa-user'} mr-1.5`}></i>
                                {user.role || 'user'}
                            </span>

                            {isVerified ? (
                                <span className="px-3 py-1 rounded-full text-[11px] font-mono font-bold border bg-neutral-100 text-black border-neutral-300 dark:bg-neutral-900 dark:text-white dark:border-neutral-700">
                                    ✓ VERIFIED
                                </span>
                            ) : (
                                <button
                                    onClick={handleSendVerification}
                                    disabled={sendingVerify}
                                    className="px-3.5 py-1 rounded-full text-[11px] font-mono font-bold border bg-white hover:bg-neutral-100 text-black border-neutral-300 dark:bg-neutral-950 dark:hover:bg-neutral-900 dark:text-white dark:border-neutral-700 transition flex items-center gap-1.5 disabled:opacity-50"
                                >
                                    <i className={`fa ${sendingVerify ? 'fa-spinner fa-spin' : 'fa-envelope-o'}`}></i>
                                    {sendingVerify ? 'Enviando...' : 'Verificar email'}
                                </button>
                            )}
                        </div>

                        {verifyMsg && (
                            <p className="mt-2.5 text-xs font-mono text-neutral-700 dark:text-neutral-300 bg-neutral-100 dark:bg-neutral-900 px-3 py-1.5 rounded-xl border border-neutral-200 dark:border-neutral-800">
                                {verifyMsg}
                            </p>
                        )}
                    </div>

                    {/* ACCESOS RÁPIDOS */}
                    <div className="grid grid-cols-3 gap-3 w-full mt-7">
                        <Link to="/map" className="flex flex-col items-center justify-center p-3.5 rounded-2xl bg-neutral-50 dark:bg-neutral-950 hover:bg-neutral-100 dark:hover:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 transition group">
                            <i className="fa fa-globe text-black dark:text-white text-lg mb-1 group-hover:scale-110 transition-transform"></i>
                            <span className="text-xs font-mono font-bold text-neutral-800 dark:text-neutral-200">Live Map</span>
                        </Link>
                        <Link to="/scanner/100" className="flex flex-col items-center justify-center p-3.5 rounded-2xl bg-neutral-50 dark:bg-neutral-950 hover:bg-neutral-100 dark:hover:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 transition group">
                            <i className="fa fa-crosshairs text-black dark:text-white text-lg mb-1 group-hover:scale-110 transition-transform"></i>
                            <span className="text-xs font-mono font-bold text-neutral-800 dark:text-neutral-200">Scanner</span>
                        </Link>
                        <Link to="/data/airlines" className="flex flex-col items-center justify-center p-3.5 rounded-2xl bg-neutral-50 dark:bg-neutral-950 hover:bg-neutral-100 dark:hover:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 transition group">
                            <i className="fa fa-bar-chart text-black dark:text-white text-lg mb-1 group-hover:scale-110 transition-transform"></i>
                            <span className="text-xs font-mono font-bold text-neutral-800 dark:text-neutral-200">Data Hub</span>
                        </Link>
                    </div>

                    <div className="w-full h-px bg-neutral-200 dark:bg-neutral-800 my-7"></div>

                    {/* DATOS DE NEON */}
                    <div className="w-full grid grid-cols-1 sm:grid-cols-3 gap-3 text-center">
                        <div
                            onClick={() => copyToClipboard(user.id, 'id')}
                            className="p-4 rounded-2xl bg-neutral-50 dark:bg-neutral-950 hover:bg-neutral-100 dark:hover:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 transition cursor-pointer"
                        >
                            <div className="text-[10px] text-neutral-400 uppercase font-mono font-bold tracking-wider mb-1">
                                {copiedField === 'id' ? <span className="text-black dark:text-white">Copied!</span> : 'Operator ID'}
                            </div>
                            <div className="font-mono text-lg font-extrabold text-black dark:text-white">
                                #{user.id || '---'}
                            </div>
                        </div>

                        <div className="p-4 rounded-2xl bg-neutral-50 dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800">
                            <div className="text-[10px] text-neutral-400 uppercase font-mono font-bold tracking-wider mb-1">Joined</div>
                            <div className="text-base font-bold text-black dark:text-white">
                                {formatDate(user.created_at)}
                            </div>
                        </div>

                        <div className="p-4 rounded-2xl bg-neutral-50 dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800">
                            <div className="text-[10px] text-neutral-400 uppercase font-mono font-bold tracking-wider mb-1">Last Login</div>
                            <div className="text-base font-bold text-black dark:text-white">
                                {formatDate(lastLogin)}
                            </div>
                        </div>
                    </div>

                    {/* FIREBASE UID */}
                    {user.firebase_uid && (
                        <div className="mt-6 w-full">
                            <div
                                onClick={() => copyToClipboard(user.firebase_uid, 'uid')}
                                className="flex items-center justify-between gap-3 bg-neutral-50 dark:bg-neutral-950 hover:border-black dark:hover:border-white border border-neutral-200 dark:border-neutral-800 rounded-xl px-4 py-2.5 cursor-pointer transition"
                            >
                                <div className="text-left overflow-hidden">
                                    <p className="text-[10px] font-mono font-bold uppercase tracking-widest text-neutral-400">
                                        Secure Firebase UID
                                    </p>
                                    <p className="font-mono text-xs text-neutral-700 dark:text-neutral-300 truncate">
                                        {user.firebase_uid}
                                    </p>
                                </div>
                                <span className="shrink-0 text-xs font-mono font-bold text-black dark:text-white">
                                    {copiedField === 'uid' ? '✓ Copied' : 'Copy'}
                                </span>
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
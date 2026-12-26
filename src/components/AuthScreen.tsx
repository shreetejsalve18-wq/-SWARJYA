import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  LogIn,
  Mail,
  Shield,
  Sparkles,
  User,
  UserPlus,
} from 'lucide-react';
import { soundEngine } from '../audio/SoundEngine';
import {
  AuthActionError,
  claimPermanentAccount,
  getPermanentAccountStatus,
  loginServerAccount,
  loginWithGooglePopup,
  loginWithIdentifierAndPassword,
  PermanentAccountStatus,
  registerServerAccount,
  resetPasswordForIdentifier,
  ServerAuthSession,
} from '../services/playerAccountService';
import { Language } from '../types/game';

type AuthMode = 'login' | 'register' | 'forgot';

interface AuthScreenProps {
  language: Language;
  onChangeLanguage: (lang: Language) => void;
  onAuthComplete?: () => void;
  onServerAuthSuccess?: (session: ServerAuthSession) => void;
}

const COPY: Record<
  Language,
  {
    title: string;
    subtitle: string;
    loginTab: string;
    registerTab: string;
    forgotTitle: string;
    usernameLabel: string;
    identifierLabel: string;
    emailLabel: string;
    passwordLabel: string;
    confirmLabel: string;
    loginBtn: string;
    registerBtn: string;
    resetBtn: string;
    googleBtn: string;
    forgotLink: string;
    createLink: string;
    backToLogin: string;
    isolatedNote: string;
  }
> = {
  en: {
    title: 'CHHATRAPATI SHIVAJI MAHARAJ',
    subtitle: "SWARAJYA – THE WARRIOR'S LEGACY",
    loginTab: 'Player Login',
    registerTab: 'Create Account',
    forgotTitle: 'Reset Password',
    usernameLabel: 'Player Username',
    identifierLabel: 'Email Address or Username',
    emailLabel: 'Email Address',
    passwordLabel: 'Password',
    confirmLabel: 'Confirm Password',
    loginBtn: 'Enter Swarajya',
    registerBtn: 'Create Player Account',
    resetBtn: 'Send Password Reset Email',
    googleBtn: 'Continue with Google',
    forgotLink: 'Forgot password?',
    createLink: 'Create new account',
    backToLogin: 'Back to Login',
    isolatedNote: 'Every warrior has a private profile, separate level progression, and cloud save.',
  },
  mr: {
    title: 'छत्रपती शिवाजी महाराज',
    subtitle: 'स्वराज्य – वीरांचा वारसा',
    loginTab: 'खेळाडू लॉगिन',
    registerTab: 'नवीन खाते तयार करा',
    forgotTitle: 'पासवर्ड बदला',
    usernameLabel: 'खेळाडू युजरनेम',
    identifierLabel: 'ईमेल किंवा युजरनेम',
    emailLabel: 'ईमेल पत्ता',
    passwordLabel: 'पासवर्ड',
    confirmLabel: 'पासवर्डची खात्री करा',
    loginBtn: 'स्वराज्यात प्रवेश करा',
    registerBtn: 'खाते तयार करा',
    resetBtn: 'पासवर्ड रीसेट लिंक पाठवा',
    googleBtn: 'Google सह पुढे जा',
    forgotLink: 'पासवर्ड विसरलात?',
    createLink: 'नवीन खाते उघडा',
    backToLogin: 'लॉगिनकडे परत जा',
    isolatedNote: 'प्रत्येक खेळाडूची स्वतंत्र पातळी, मोहिमा आणि क्लाउड सेव्ह सुरक्षित राहते.',
  },
  hi: {
    title: 'छत्रपति शिवाजी महाराज',
    subtitle: 'स्वराज्य – योद्धा की विरासत',
    loginTab: 'खिलाड़ी लॉगिन',
    registerTab: 'नया खाता बनाएँ',
    forgotTitle: 'पासवर्ड रीसेट करें',
    usernameLabel: 'खिलाड़ी यूज़रनेम',
    identifierLabel: 'ईमेल या यूज़रनेम',
    emailLabel: 'ईमेल पता',
    passwordLabel: 'पासवर्ड',
    confirmLabel: 'पासवर्ड की पुष्टि करें',
    loginBtn: 'स्वराज्य में प्रवेश करें',
    registerBtn: 'खाता बनाएँ',
    resetBtn: 'रीसेट ईमेल भेजें',
    googleBtn: 'Google के साथ जारी रखें',
    forgotLink: 'पासवर्ड भूल गए?',
    createLink: 'नया खाता बनाएँ',
    backToLogin: 'लॉगिन पर लौटें',
    isolatedNote: 'प्रत्येक खिलाड़ी का अपना अलग स्तर, अभियान प्रगति और क्लाउड सेव होता है।',
  },
};

export const AuthScreen: React.FC<AuthScreenProps> = ({
  language,
  onChangeLanguage,
  onAuthComplete,
  onServerAuthSuccess,
}) => {
  const c = COPY[language] || COPY.en;
  const [mode, setMode] = useState<AuthMode>('login');
  const [identifier, setIdentifier] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [consoleHintNeeded, setConsoleHintNeeded] = useState(false);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  const [permStatus, setPermStatus] = useState<PermanentAccountStatus | null>(null);
  const [claimPassword, setClaimPassword] = useState('');
  const [claimConfirm, setClaimConfirm] = useState('');
  const [showClaimPanel, setShowClaimPanel] = useState(false);

  useEffect(() => {
    let active = true;
    void getPermanentAccountStatus()
      .then((status) => {
        if (!active) return;
        setPermStatus(status);
        setShowClaimPanel(!status.claimed && !status.envConfigured);
        if (status.claimed || status.envConfigured) {
          setIdentifier((prev) => prev || status.username);
        }
      })
      .catch(() => {
        // ignore status fetch failures
      });
    return () => {
      active = false;
    };
  }, []);

  const switchMode = (next: AuthMode) => {
    soundEngine.unlock();
    soundEngine.playClick();
    setMode(next);
    setErrorMsg(null);
    setInfoMsg(null);
    setConsoleHintNeeded(false);
  };

  const handleClaimPermanent = async (e: React.FormEvent) => {
    e.preventDefault();
    soundEngine.unlock();
    setBusy(true);
    setErrorMsg(null);
    setInfoMsg(null);
    try {
      const session = await claimPermanentAccount(claimPassword, claimConfirm);
      setPermStatus({ username: session.profile.username, claimed: true, envConfigured: false });
      setShowClaimPanel(false);
      onServerAuthSuccess?.(session);
      onAuthComplete?.();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not activate permanent warrior login.');
    } finally {
      setBusy(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    soundEngine.unlock();
    setBusy(true);
    setErrorMsg(null);
    setInfoMsg(null);
    setConsoleHintNeeded(false);
    try {
      try {
        const session = await loginServerAccount(identifier, password);
        onServerAuthSuccess?.(session);
        onAuthComplete?.();
        return;
      } catch (serverErr) {
        if (
          serverErr instanceof AuthActionError &&
          serverErr.code === 'auth/permanent-unclaimed'
        ) {
          setShowClaimPanel(true);
          throw serverErr;
        }
        // Only try Firebase Email/Password fallback for email-based logins if not found in server store
        if (!identifier.trim().includes('@')) {
          throw serverErr;
        }
        try {
          await loginWithIdentifierAndPassword(identifier, password);
          onAuthComplete?.();
          return;
        } catch {
          throw serverErr;
        }
      }
    } catch (err) {
      if (err instanceof AuthActionError) {
        setErrorMsg(err.message);
        setConsoleHintNeeded(err.requiresConsoleEmailProvider);
      } else {
        setErrorMsg(err instanceof Error ? err.message : 'Login failed.');
      }
    } finally {
      setBusy(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    soundEngine.unlock();
    setBusy(true);
    setErrorMsg(null);
    setInfoMsg(null);
    setConsoleHintNeeded(false);
    try {
      const session = await registerServerAccount({
        username,
        email,
        password,
        confirmPassword,
      });
      onServerAuthSuccess?.(session);
      onAuthComplete?.();
    } catch (err) {
      if (err instanceof AuthActionError) {
        setErrorMsg(err.message);
        setConsoleHintNeeded(err.requiresConsoleEmailProvider);
      } else {
        setErrorMsg(err instanceof Error ? err.message : 'Registration failed.');
      }
    } finally {
      setBusy(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    soundEngine.unlock();
    setBusy(true);
    setErrorMsg(null);
    setInfoMsg(null);
    try {
      const sentEmail = await resetPasswordForIdentifier(identifier || email);
      setInfoMsg(`Password reset instructions sent to ${sentEmail}.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not send reset email.');
    } finally {
      setBusy(false);
    }
  };

  const handleGoogleSignIn = async () => {
    soundEngine.unlock();
    soundEngine.playClick();
    setBusy(true);
    setErrorMsg(null);
    setInfoMsg(null);
    setConsoleHintNeeded(false);
    try {
      await loginWithGooglePopup();
      onAuthComplete?.();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Google Sign-In failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-30 flex flex-col justify-between bg-gradient-to-br from-[#070B15]/92 via-[#0A1120]/78 to-[#131D33]/85 p-4 md:p-8 overflow-y-auto">
      {/* Top Language Bar */}
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-2 text-xs text-[#D4A853]">
          <Shield className="w-4 h-4 text-[#D96B27]" />
          <span className="font-medium tracking-wide">Individual Warrior Accounts</span>
        </div>

        <div className="flex items-center gap-1 bg-[#11192B]/90 border border-[#D4A853]/25 rounded-lg p-1">
          {(['en', 'mr', 'hi'] as Language[]).map((l) => (
            <button
              key={l}
              type="button"
              onClick={() => onChangeLanguage(l)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                language === l
                  ? 'bg-[#D96B27] text-white'
                  : 'text-[#F5EFE6]/75 hover:text-white'
              }`}
            >
              {l === 'en' ? 'English' : l === 'mr' ? 'मराठी' : 'हिन्दी'}
            </button>
          ))}
        </div>
      </div>

      {/* Centered Royal Maratha Auth Card */}
      <div className="my-auto mx-auto w-full max-w-md py-4">
        <div className="text-center mb-5">
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#F5EFE6] tracking-wide">
            {c.title}
          </h1>
          <p className="font-display text-xs sm:text-sm text-[#D4A853] tracking-widest mt-1">
            {c.subtitle}
          </p>
        </div>

        <div className="bg-[#0C1323]/95 border border-[#D4A853]/35 rounded-2xl p-5 sm:p-6 shadow-2xl space-y-4">
          {mode !== 'forgot' ? (
            <div className="grid grid-cols-2 gap-1.5 bg-[#121C32] p-1 rounded-xl border border-[#D4A853]/15">
              <button
                type="button"
                onClick={() => switchMode('login')}
                className={`py-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                  mode === 'login'
                    ? 'bg-[#D96B27] text-white'
                    : 'text-[#F5EFE6]/75 hover:text-white'
                }`}
              >
                <LogIn className="w-3.5 h-3.5" />
                {c.loginTab}
              </button>
              <button
                type="button"
                onClick={() => switchMode('register')}
                className={`py-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                  mode === 'register'
                    ? 'bg-[#D96B27] text-white'
                    : 'text-[#F5EFE6]/75 hover:text-white'
                }`}
              >
                <UserPlus className="w-3.5 h-3.5" />
                {c.registerTab}
              </button>
            </div>
          ) : (
            <div className="flex items-center justify-between pb-2 border-b border-[#D4A853]/20">
              <h2 className="font-display text-base font-bold text-[#F5EFE6] flex items-center gap-2">
                <KeyRound className="w-4 h-4 text-[#D4A853]" />
                {c.forgotTitle}
              </h2>
              <button
                type="button"
                onClick={() => switchMode('login')}
                className="text-xs text-[#D4A853] hover:text-white underline cursor-pointer"
              >
                {c.backToLogin}
              </button>
            </div>
          )}

          {errorMsg && (
            <div className="rounded-xl bg-red-950/60 border border-red-400/45 p-3 text-xs text-red-100 space-y-1.5">
              <div className="flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
              {consoleHintNeeded && (
                <p className="text-[11px] text-amber-200/90 pl-6">
                  You can enable Email/Password inside Firebase Console → Authentication → Sign-in method, or sign in immediately with Google below.
                </p>
              )}
            </div>
          )}

          {infoMsg && (
            <div className="rounded-xl bg-emerald-950/60 border border-emerald-400/45 p-3 text-xs text-emerald-100 flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              <span>{infoMsg}</span>
            </div>
          )}

          {/* FIRST-RUN PERMANENT ACCOUNT ACTIVATION (shreetej) */}
          {mode === 'login' && showClaimPanel && permStatus && !permStatus.claimed && (
            <form
              onSubmit={handleClaimPermanent}
              className="rounded-xl bg-[#16233D] border border-[#D4A853]/50 p-3.5 space-y-2.5"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-[#F6D37A]">
                  <Sparkles className="w-4 h-4 text-[#D96B27]" />
                  <span>Activate Permanent Login ({permStatus.username})</span>
                </div>
                <span className="text-[10px] uppercase tracking-wider text-[#D4A853]/80">
                  One-time setup
                </span>
              </div>
              <p className="text-[11px] text-[#F5EFE6]/75">
                Set your permanent password for username{' '}
                <span className="font-semibold text-white">{permStatus.username}</span>. Once activated, log in anytime using that username and password.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={6}
                  value={claimPassword}
                  onChange={(e) => setClaimPassword(e.target.value)}
                  placeholder="Set permanent password"
                  autoComplete="new-password"
                  className="w-full px-3 py-2 rounded-lg bg-[#0D1526] border border-[#D4A853]/30 text-xs text-white placeholder-[#F5EFE6]/40 focus:outline-none focus:border-[#D96B27]"
                />
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={6}
                  value={claimConfirm}
                  onChange={(e) => setClaimConfirm(e.target.value)}
                  placeholder="Confirm password"
                  autoComplete="new-password"
                  className="w-full px-3 py-2 rounded-lg bg-[#0D1526] border border-[#D4A853]/30 text-xs text-white placeholder-[#F5EFE6]/40 focus:outline-none focus:border-[#D96B27]"
                />
              </div>
              <button
                type="submit"
                disabled={busy}
                className="w-full py-2 rounded-lg bg-[#D4A853] hover:bg-[#E2B864] text-[#0B111E] text-xs font-bold cursor-pointer transition-colors"
              >
                {busy ? 'Activating...' : `Activate "${permStatus.username}" & Enter Swarajya`}
              </button>
            </form>
          )}

          {/* LOGIN FORM */}
          {mode === 'login' && (
            <form onSubmit={handleLogin} className="space-y-3.5">
              <div>
                <label className="block text-xs font-medium text-[#D4A853] mb-1">
                  {c.identifierLabel}
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-[#D4A853]/70 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    required
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder="warrior@example.com or username"
                    autoComplete="username"
                    className="w-full pl-9 pr-3 py-2.5 rounded-lg bg-[#131E34] border border-[#D4A853]/25 text-sm text-white placeholder-[#F5EFE6]/35 focus:outline-none focus:border-[#D96B27]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#D4A853] mb-1">
                  {c.passwordLabel}
                </label>
                <div className="relative">
                  <KeyRound className="w-4 h-4 text-[#D4A853]/70 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    autoComplete="current-password"
                    className="w-full pl-9 pr-10 py-2.5 rounded-lg bg-[#131E34] border border-[#D4A853]/25 text-sm text-white placeholder-[#F5EFE6]/35 focus:outline-none focus:border-[#D96B27]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#F5EFE6]/60 hover:text-white cursor-pointer"
                    aria-label="Toggle password visibility"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between text-xs pt-0.5">
                <button
                  type="button"
                  onClick={() => switchMode('forgot')}
                  className="text-[#D4A853] hover:text-white underline underline-offset-2 cursor-pointer"
                >
                  {c.forgotLink}
                </button>
                <button
                  type="button"
                  onClick={() => switchMode('register')}
                  className="text-[#F5EFE6]/80 hover:text-[#D96B27] underline underline-offset-2 cursor-pointer"
                >
                  {c.createLink}
                </button>
              </div>

              <button
                type="submit"
                disabled={busy}
                className="w-full py-2.5 rounded-lg bg-[#D96B27] hover:bg-[#E57933] disabled:opacity-60 text-white text-sm font-semibold cursor-pointer transition-colors"
              >
                {busy ? 'Signing in...' : c.loginBtn}
              </button>
            </form>
          )}

          {/* REGISTRATION FORM */}
          {mode === 'register' && (
            <form onSubmit={handleRegister} className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-[#D4A853] mb-1">
                  {c.usernameLabel}
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-[#D4A853]/70 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    required
                    minLength={3}
                    maxLength={24}
                    pattern="[A-Za-z0-9_]+"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="e.g. Mavala_Shreetej"
                    autoComplete="username"
                    className="w-full pl-9 pr-3 py-2 rounded-lg bg-[#131E34] border border-[#D4A853]/25 text-sm text-white placeholder-[#F5EFE6]/35 focus:outline-none focus:border-[#D96B27]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#D4A853] mb-1">
                  {c.emailLabel}
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-[#D4A853]/70 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="warrior@example.com"
                    autoComplete="email"
                    className="w-full pl-9 pr-3 py-2 rounded-lg bg-[#131E34] border border-[#D4A853]/25 text-sm text-white placeholder-[#F5EFE6]/35 focus:outline-none focus:border-[#D96B27]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#D4A853] mb-1">
                  {c.passwordLabel}
                </label>
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="At least 6 characters"
                  autoComplete="new-password"
                  className="w-full px-3 py-2 rounded-lg bg-[#131E34] border border-[#D4A853]/25 text-sm text-white placeholder-[#F5EFE6]/35 focus:outline-none focus:border-[#D96B27]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#D4A853] mb-1">
                  {c.confirmLabel}
                </label>
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={6}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter password"
                  autoComplete="new-password"
                  className="w-full px-3 py-2 rounded-lg bg-[#131E34] border border-[#D4A853]/25 text-sm text-white placeholder-[#F5EFE6]/35 focus:outline-none focus:border-[#D96B27]"
                />
              </div>

              <button
                type="submit"
                disabled={busy}
                className="w-full py-2.5 rounded-lg bg-[#D96B27] hover:bg-[#E57933] disabled:opacity-60 text-white text-sm font-semibold cursor-pointer transition-colors"
              >
                {busy ? 'Creating Account...' : c.registerBtn}
              </button>
            </form>
          )}

          {/* FORGOT PASSWORD FORM */}
          {mode === 'forgot' && (
            <form onSubmit={handleResetPassword} className="space-y-3.5">
              <div>
                <label className="block text-xs font-medium text-[#D4A853] mb-1">
                  {c.identifierLabel}
                </label>
                <input
                  type="text"
                  required
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder="Enter your registered email"
                  className="w-full px-3 py-2.5 rounded-lg bg-[#131E34] border border-[#D4A853]/25 text-sm text-white placeholder-[#F5EFE6]/35 focus:outline-none focus:border-[#D96B27]"
                />
              </div>
              <button
                type="submit"
                disabled={busy}
                className="w-full py-2.5 rounded-lg bg-[#D96B27] hover:bg-[#E57933] disabled:opacity-60 text-white text-sm font-semibold cursor-pointer"
              >
                {busy ? 'Sending...' : c.resetBtn}
              </button>
            </form>
          )}

          {/* Divider + Instant Google Sign-In */}
          <div className="relative py-1">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-[#D4A853]/20" />
            </div>
            <div className="relative flex justify-center text-[11px] uppercase tracking-wider">
              <span className="bg-[#0C1323] px-2.5 text-[#F5EFE6]/55">or</span>
            </div>
          </div>

          <button
            type="button"
            disabled={busy}
            onClick={handleGoogleSignIn}
            className="w-full py-2.5 px-4 rounded-lg bg-[#16223B] hover:bg-[#1E2E50] border border-[#D4A853]/35 text-[#F5EFE6] text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer transition-colors"
          >
            <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="#EA4335"
                d="M12 10.2v3.9h5.4c-.2 1.3-1.5 3.7-5.4 3.7-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.8 3.2 14.6 2.2 12 2.2 6.6 2.2 2.2 6.6 2.2 12s4.4 9.8 9.8 9.8c5.7 0 9.4-4 9.4-9.6 0-.6-.1-1.1-.2-1.6H12z"
              />
            </svg>
            {c.googleBtn}
          </button>

          <p className="text-[11px] text-center text-[#F5EFE6]/60 pt-1">{c.isolatedNote}</p>
        </div>
      </div>

      {/* Footer Attribution */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#F5EFE6]/65">
        <span>Raigad Fort Live 3D Backdrop · Sahyadri Mountain Range</span>
        <span className="font-semibold text-[#D4A853]">Powered by Shreetej Salve</span>
      </div>
    </div>
  );
};

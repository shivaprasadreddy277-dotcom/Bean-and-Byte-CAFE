import { useState } from 'react';
import { X } from 'lucide-react';
import { api } from '../api.js';

export function AuthModal({
  isOpen,
  initialMode = 'login',
  contextMessage,
  onClose,
  onSuccess,
}) {
  const [mode, setMode] = useState(initialMode);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  if (!isOpen) return null;

  const fillDemo = (role) => {
    setMode('login');
    setError('');
    if (role === 'customer') {
      setEmail('maya@beanandbyte.local');
      setPassword('Password123!');
    } else {
      setEmail('admin@beanandbyte.local');
      setPassword('Password123!');
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    const handleResponse = (err, response) => {
      setLoading(false);
      if (err) {
        setError(err instanceof Error ? err.message : 'Unable to complete authentication.');
        return;
      }
      onSuccess(response.data.token, response.data.user);
      setName('');
      setEmail('');
      setPassword('');
      onClose();
    };

    if (mode === 'login') {
      api.login(email, password, handleResponse);
    } else {
      api.register(name, email, password, handleResponse);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1C1917]/45 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="animate-fade-up w-full max-w-md rounded-xl border border-[#E5E2DC] bg-[#FFFFFF] p-6 shadow-xl sm:p-8">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id="auth-modal-title" className="font-display text-2xl font-medium text-[#1C1917]">
              {mode === 'login' ? 'Sign in to Bean & Byte' : 'Create your account'}
            </h2>
            <p className="mt-1 text-sm text-[#57534E]">
              {contextMessage ??
                (mode === 'login'
                  ? 'Track live orders or manage the cafe counter.'
                  : 'Order ahead and follow your drink from grind to pour.')}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close sign in dialog"
            className="rounded-lg p-1.5 text-[#57534E] transition-colors hover:bg-[#F2F0EC] hover:text-[#1C1917]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Segmented mode switch */}
        <div className="mt-6 grid grid-cols-2 gap-1 rounded-lg bg-[#F2F0EC] p-1">
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setError('');
            }}
            className={`rounded-md py-2 text-sm font-medium transition-colors ${
              mode === 'login'
                ? 'bg-[#FFFFFF] text-[#1C1917] shadow-sm'
                : 'text-[#57534E] hover:text-[#1C1917]'
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('register');
              setError('');
            }}
            className={`rounded-md py-2 text-sm font-medium transition-colors ${
              mode === 'register'
                ? 'bg-[#FFFFFF] text-[#1C1917] shadow-sm'
                : 'text-[#57534E] hover:text-[#1C1917]'
            }`}
          >
            Create Account
          </button>
        </div>

        {/* Demo Quick-Fill */}
        <div className="mt-5 border-y border-[#E5E2DC] py-3">
          <p className="text-xs font-medium text-[#57534E]">Demo quick-fill</p>
          <div className="mt-2 grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => fillDemo('customer')}
              className="rounded-lg border border-[#E5E2DC] bg-[#FAF9F7] px-3 py-2 text-left text-xs transition-colors hover:border-[#6B4226] hover:bg-[#F2F0EC]"
            >
              <span className="block font-semibold text-[#1C1917]">Customer</span>
              <span className="block truncate font-mono text-[11px] text-[#57534E]">
                maya@beanandbyte.local
              </span>
            </button>
            <button
              type="button"
              onClick={() => fillDemo('manager')}
              className="rounded-lg border border-[#E5E2DC] bg-[#FAF9F7] px-3 py-2 text-left text-xs transition-colors hover:border-[#6B4226] hover:bg-[#F2F0EC]"
            >
              <span className="block font-semibold text-[#1C1917]">Manager</span>
              <span className="block truncate font-mono text-[11px] text-[#57534E]">
                admin@beanandbyte.local
              </span>
            </button>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          {mode === 'register' && (
            <div>
              <label htmlFor="auth-name" className="block text-sm font-medium text-[#1C1917]">
                Full name
              </label>
              <input
                id="auth-name"
                type="text"
                required
                minLength={2}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Jordan Avery"
                className="mt-1.5 w-full rounded-lg border border-[#E5E2DC] bg-[#FFFFFF] px-3.5 py-2.5 text-sm text-[#1C1917] placeholder:text-[#78716C] focus:border-[#6B4226] focus:outline-none focus:ring-2 focus:ring-[#6B4226]/20"
              />
            </div>
          )}

          <div>
            <label htmlFor="auth-email" className="block text-sm font-medium text-[#1C1917]">
              Email address
            </label>
            <input
              id="auth-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="mt-1.5 w-full rounded-lg border border-[#E5E2DC] bg-[#FFFFFF] px-3.5 py-2.5 text-sm text-[#1C1917] placeholder:text-[#78716C] focus:border-[#6B4226] focus:outline-none focus:ring-2 focus:ring-[#6B4226]/20"
            />
          </div>

          <div>
            <label htmlFor="auth-password" className="block text-sm font-medium text-[#1C1917]">
              Password
            </label>
            <input
              id="auth-password"
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="At least 6 characters"
              className="mt-1.5 w-full rounded-lg border border-[#E5E2DC] bg-[#FFFFFF] px-3.5 py-2.5 text-sm text-[#1C1917] placeholder:text-[#78716C] focus:border-[#6B4226] focus:outline-none focus:ring-2 focus:ring-[#6B4226]/20"
            />
          </div>

          {error && (
            <p
              role="alert"
              className="rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-3 py-2 text-sm text-[#991B1B]"
            >
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-lg bg-[#6B4226] px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#52321C] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loading
              ? mode === 'login'
                ? 'Signing in...'
                : 'Creating account...'
              : mode === 'login'
                ? 'Sign In'
                : 'Create Account'}
          </button>
        </form>
      </div>
    </div>
  );
}

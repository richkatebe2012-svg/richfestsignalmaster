import React, { useState, useMemo } from 'react';
import { useAppContext } from '@/contexts/AppContext';
import { LOGO_IMAGE, isOwnerAccount } from '@/data/constants';
import { ArrowLeft, Eye, EyeOff, Mail, Lock, User, Phone, Loader2, Shield } from 'lucide-react';

export const LoginScreen: React.FC = () => {
  const { login, setScreen, error, setError } = useAppContext();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);

  const isOwner = useMemo(() => isOwnerAccount(email), [email]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email) { setError('Please enter your email'); return; }
    // Owner does NOT need password
    if (!isOwner && !password) { setError('Please enter your password'); return; }
    setLoading(true);
    await login(email, password);
    setLoading(false);
  };

  return (
    <div className="min-h-screen bg-[#0a0e17] flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <button onClick={() => { setScreen('welcome'); setError(''); }} className="flex items-center gap-2 text-gray-400 hover:text-white mb-8 transition-colors">
          <ArrowLeft className="w-4 h-4" /> Back
        </button>
        <div className="bg-[#111827] border border-white/5 rounded-2xl p-8">
          <div className="flex items-center gap-3 mb-8">
            <img src={LOGO_IMAGE} alt="" className="w-10 h-10 rounded-xl" />
            <div>
              <h1 className="text-xl font-bold text-white">Welcome Back</h1>
              <p className="text-xs text-gray-500">Sign in to your account</p>
            </div>
          </div>

          {/* Owner preview badge */}
          {isOwner && (
            <div className="mb-4 p-3 bg-amber-500/10 border border-amber-500/20 rounded-xl flex items-center gap-2">
              <Shield className="w-4 h-4 text-amber-400" />
              <div>
                <p className="text-xs font-bold text-amber-400">Owner Preview Mode</p>
                <p className="text-[10px] text-amber-400/70">No password required — instant access</p>
              </div>
            </div>
          )}

          {error && <div className="mb-4 p-3 bg-red-500/10 border border-red-500/20 rounded-xl text-red-400 text-sm">{error}</div>}
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="text-xs text-gray-400 mb-1.5 block">Email</label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
                <input type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="your@email.com" className="w-full pl-10 pr-4 py-3 bg-[#0a0e17] border border-white/10 rounded-xl text-white text-sm placeholder:text-gray-600 focus:outline-none focus:border-amber-500/50 transition-colors" />
              </div>
            </div>

            {/* Password field — hidden for owner */}
            {!isOwner && (
              <div>
                <label className="text-xs text-gray-400 mb-1.5 block">Password</label>
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
                  <input type={showPass ? 'text' : 'password'} value={password} onChange={e => setPassword(e.target.value)} placeholder="Enter password" className="w-full pl-10 pr-10 py-3 bg-[#0a0e17] border border-white/10 rounded-xl text-white text-sm placeholder:text-gray-600 focus:outline-none focus:border-amber-500/50 transition-colors" />
                  <button type="button" onClick={() => setShowPass(!showPass)} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-300">
                    {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
            )}

            <button type="submit" disabled={loading} className="w-full py-3 bg-gradient-to-r from-amber-500 to-yellow-400 text-black font-bold rounded-xl hover:shadow-lg hover:shadow-amber-500/25 transition-all disabled:opacity-50 flex items-center justify-center gap-2">
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
              {loading ? 'Signing In...' : isOwner ? 'Enter Preview Mode' : 'Sign In'}
            </button>
          </form>
          <p className="text-center text-sm text-gray-500 mt-6">
            Don't have an account?{' '}
            <button onClick={() => { setScreen('register'); setError(''); }} className="text-amber-400 hover:text-amber-300 font-medium">Register</button>
          </p>
        </div>
      </div>
    </div>
  );
};

export const RegisterScreen: React.FC = () => {
  const { register, setScreen, error, setError, login } = useAppContext();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);

  const isOwner = useMemo(() => isOwnerAccount(email), [email]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (isOwner) {
      // Owner can register with just email — no restrictions
      if (!email) { setError('Please enter your email'); return; }
      setLoading(true);
      // Try login first (in case already registered)
      const loginResult = await login(email, password || '');
      if (!loginResult) {
        // If login fails, register
        await register(name || 'Richard Katebe', email, phone || '', password || '');
      }
      setLoading(false);
      return;
    }

    // Normal user — all fields required
    if (!name || !email || !phone || !password) { setError('Please fill in all fields'); return; }
    if (password.length < 6) { setError('Password must be at least 6 characters'); return; }
    setLoading(true);
    await register(name, email, phone, password);
    setLoading(false);
  };

  return (
    <div className="min-h-screen bg-[#0a0e17] flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <button onClick={() => { setScreen('welcome'); setError(''); }} className="flex items-center gap-2 text-gray-400 hover:text-white mb-8 transition-colors">
          <ArrowLeft className="w-4 h-4" /> Back
        </button>
        <div className="bg-[#111827] border border-white/5 rounded-2xl p-8">
          <div className="flex items-center gap-3 mb-8">
            <img src={LOGO_IMAGE} alt="" className="w-10 h-10 rounded-xl" />
            <div>
              <h1 className="text-xl font-bold text-white">Create Account</h1>
              <p className="text-xs text-gray-500">Start your 3-day free trial</p>
            </div>
          </div>

          {/* Owner preview badge */}
          {isOwner && (
            <div className="mb-4 p-3 bg-amber-500/10 border border-amber-500/20 rounded-xl flex items-center gap-2">
              <Shield className="w-4 h-4 text-amber-400" />
              <div>
                <p className="text-xs font-bold text-amber-400">Owner Account Detected</p>
                <p className="text-[10px] text-amber-400/70">No password or phone required — full unrestricted access</p>
              </div>
            </div>
          )}

          {error && <div className="mb-4 p-3 bg-red-500/10 border border-red-500/20 rounded-xl text-red-400 text-sm">{error}</div>}
          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Name — optional for owner */}
            {!isOwner && (
              <div>
                <label className="text-xs text-gray-400 mb-1.5 block">Full Name</label>
                <div className="relative">
                  <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
                  <input type="text" value={name} onChange={e => setName(e.target.value)} placeholder="John Doe" className="w-full pl-10 pr-4 py-3 bg-[#0a0e17] border border-white/10 rounded-xl text-white text-sm placeholder:text-gray-600 focus:outline-none focus:border-amber-500/50 transition-colors" />
                </div>
              </div>
            )}

            <div>
              <label className="text-xs text-gray-400 mb-1.5 block">Email</label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
                <input type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="your@email.com" className="w-full pl-10 pr-4 py-3 bg-[#0a0e17] border border-white/10 rounded-xl text-white text-sm placeholder:text-gray-600 focus:outline-none focus:border-amber-500/50 transition-colors" />
              </div>
            </div>

            {/* Phone — hidden for owner */}
            {!isOwner && (
              <div>
                <label className="text-xs text-gray-400 mb-1.5 block">Phone Number</label>
                <div className="relative">
                  <Phone className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
                  <input type="tel" value={phone} onChange={e => setPhone(e.target.value)} placeholder="+260 97 XXXXXXX" className="w-full pl-10 pr-4 py-3 bg-[#0a0e17] border border-white/10 rounded-xl text-white text-sm placeholder:text-gray-600 focus:outline-none focus:border-amber-500/50 transition-colors" />
                </div>
              </div>
            )}

            {/* Password — hidden for owner */}
            {!isOwner && (
              <div>
                <label className="text-xs text-gray-400 mb-1.5 block">Password</label>
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
                  <input type={showPass ? 'text' : 'password'} value={password} onChange={e => setPassword(e.target.value)} placeholder="Min 6 characters" className="w-full pl-10 pr-10 py-3 bg-[#0a0e17] border border-white/10 rounded-xl text-white text-sm placeholder:text-gray-600 focus:outline-none focus:border-amber-500/50 transition-colors" />
                  <button type="button" onClick={() => setShowPass(!showPass)} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-300">
                    {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
            )}

            <button type="submit" disabled={loading} className="w-full py-3 bg-gradient-to-r from-amber-500 to-yellow-400 text-black font-bold rounded-xl hover:shadow-lg hover:shadow-amber-500/25 transition-all disabled:opacity-50 flex items-center justify-center gap-2">
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
              {loading ? 'Setting Up...' : isOwner ? 'Enter as Owner' : 'Create Account'}
            </button>
          </form>
          <p className="text-center text-sm text-gray-500 mt-6">
            Already have an account?{' '}
            <button onClick={() => { setScreen('login'); setError(''); }} className="text-amber-400 hover:text-amber-300 font-medium">Sign In</button>
          </p>
        </div>
      </div>
    </div>
  );
};

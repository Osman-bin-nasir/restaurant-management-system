import React, { useState } from 'react';
import {
  Eye,
  EyeOff,
  Lock,
  Mail,
  ChefHat,
  ArrowRight,
  CheckCircle2,
  ShieldCheck,
  Zap,
  BarChart3,
  X,
  KeyRound,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import axios from '../../api/axios.js';
import { useAuth } from '../../contexts/AuthContext.jsx';

const DEMO_ACCOUNTS = [
  { role: 'Admin', email: 'admin@restaurant.com', color: 'bg-orange-50 text-orange-700 border-orange-200 hover:bg-orange-100' },
  { role: 'Manager', email: 'manager@restaurant.com', color: 'bg-indigo-50 text-indigo-700 border-indigo-200 hover:bg-indigo-100' },
  { role: 'Cashier', email: 'cashier@restaurant.com', color: 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100' },
  { role: 'Waiter', email: 'waiter@restaurant.com', color: 'bg-sky-50 text-sky-700 border-sky-200 hover:bg-sky-100' },
  { role: 'Chef', email: 'chef@restaurant.com', color: 'bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100' },
];

const Login = () => {
  const { login } = useAuth();
  const [formData, setFormData] = useState({
    email: '',
    password: '',
  });
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Inline password reset modal state
  const [showResetModal, setShowResetModal] = useState(false);
  const [resetStep, setResetStep] = useState(1);
  const [resetEmail, setResetEmail] = useState('');
  const [resetOtp, setResetOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [resetLoading, setResetLoading] = useState(false);

  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value,
    });
    setError('');
  };

  const fillDemoAccount = (account) => {
    setFormData({ email: account.email, password: '123456' });
    setError('');
    toast.success(`Filled ${account.role} demo credentials`);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      await login(formData.email, formData.password);
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to sign in. Please check your credentials.');
      console.error('Login error:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleSendResetOtp = async (e) => {
    e.preventDefault();
    if (!resetEmail.trim()) {
      toast.error('Please enter your account email');
      return;
    }
    try {
      setResetLoading(true);
      await axios.post('/auth/send-reset-otp', { email: resetEmail.trim() });
      toast.success('Reset OTP sent to your email');
      setResetStep(2);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to send reset OTP');
    } finally {
      setResetLoading(false);
    }
  };

  const handleVerifyResetOtp = async (e) => {
    e.preventDefault();
    if (!resetOtp.trim() || newPassword.length < 6) {
      toast.error('Enter the OTP and a password of at least 6 characters');
      return;
    }
    try {
      setResetLoading(true);
      await axios.post('/auth/verify-reset-otp', {
        email: resetEmail.trim(),
        otp: resetOtp.trim(),
        newPassword,
      });
      toast.success('Password reset successfully. Sign in with your new password.');
      setFormData({ email: resetEmail.trim(), password: '' });
      setShowResetModal(false);
      setResetStep(1);
      setResetOtp('');
      setNewPassword('');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Invalid OTP or reset failed');
    } finally {
      setResetLoading(false);
    }
  };

  const closeResetModal = () => {
    setShowResetModal(false);
    setResetStep(1);
    setResetOtp('');
    setNewPassword('');
  };

  return (
    <div className="min-h-dvh w-full bg-gradient-to-br from-orange-50/70 via-slate-50 to-amber-50/60">
      <div className="mx-auto flex min-h-dvh w-full max-w-6xl items-center px-4 py-6 sm:px-6 lg:px-8">
        <div className="grid w-full min-w-0 grid-cols-1 items-stretch gap-6 xl:grid-cols-12 xl:gap-8">
          {/* Brand showcase panel */}
          <div className="hidden xl:flex xl:col-span-6 min-w-0 flex-col justify-between rounded-3xl bg-slate-900 text-white p-10 shadow-2xl relative overflow-hidden">
            <div
              className="pointer-events-none absolute -top-24 -right-24 h-72 w-72 rounded-full bg-orange-500/20 blur-3xl"
              aria-hidden="true"
            />
            <div
              className="pointer-events-none absolute -bottom-24 -left-24 h-72 w-72 rounded-full bg-amber-500/15 blur-3xl"
              aria-hidden="true"
            />

            <div className="relative z-10">
              <div className="flex items-center gap-3 mb-10">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-orange-500 to-amber-500 shadow-lg shadow-orange-500/30">
                  <ChefHat className="text-white" size={26} />
                </div>
                <div>
                  <h1 className="text-2xl font-extrabold tracking-tight">
                    <span className="text-orange-400">Restro</span>Manager
                  </h1>
                  <p className="text-xs text-slate-400">Hospitality Operations Suite</p>
                </div>
              </div>

              <h2 className="text-4xl font-extrabold tracking-tight leading-tight mb-4">
                Run every table, kitchen ticket & bill in real time.
              </h2>
              <p className="text-base leading-relaxed text-slate-300 mb-8">
                One synchronized workspace built for restaurant Admins, Managers, Cashiers,
                Waiters, and Chefs — keeping floor service, kitchen prep, and analytics effortlessly aligned.
              </p>

              <div className="space-y-4">
                <div className="flex items-start gap-3.5 rounded-2xl bg-white/5 border border-white/10 p-4">
                  <div className="rounded-xl bg-orange-500/20 p-2.5 text-orange-400 shrink-0">
                    <ShieldCheck size={20} />
                  </div>
                  <div>
                    <h3 className="font-semibold text-white text-sm">Role-Based Workspaces</h3>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Tailored views and permissions for Admin, Manager, Cashier, Waiter, and Chef.
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3.5 rounded-2xl bg-white/5 border border-white/10 p-4">
                  <div className="rounded-xl bg-emerald-500/20 p-2.5 text-emerald-400 shrink-0">
                    <Zap size={20} />
                  </div>
                  <div>
                    <h3 className="font-semibold text-white text-sm">Live Kitchen & Floor Sync</h3>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Instant order tickets, table occupancy updates, and item readiness via Socket.IO.
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3.5 rounded-2xl bg-white/5 border border-white/10 p-4">
                  <div className="rounded-xl bg-amber-500/20 p-2.5 text-amber-400 shrink-0">
                    <BarChart3 size={20} />
                  </div>
                  <div>
                    <h3 className="font-semibold text-white text-sm">POS Billing & Revenue Insights</h3>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Split bills, parcel checkout, expense tracking, and live profit trend analytics.
                    </p>
                  </div>
                </div>
              </div>
            </div>

            <div className="relative z-10 mt-8 pt-6 border-t border-white/10 flex items-center justify-between text-xs text-slate-400">
              <span className="inline-flex items-center gap-1.5 text-emerald-400 font-medium">
                <CheckCircle2 size={14} /> All systems operational
              </span>
              <span>Multi-branch ready</span>
            </div>
          </div>

          {/* Login form panel */}
          <div className="xl:col-span-6 flex min-w-0 w-full flex-col justify-center rounded-3xl bg-white border border-slate-200/80 p-6 shadow-xl shadow-slate-900/5 sm:p-9 lg:p-10 animate-slide-up">
            <div className="mb-6 flex items-center gap-3 xl:hidden">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-orange-500 to-amber-500 shadow-md shadow-orange-500/25">
                <ChefHat className="text-white" size={22} />
              </div>
              <div>
                <h1 className="text-xl font-extrabold text-slate-900">
                  <span className="text-orange-600">Restro</span>Manager
                </h1>
                <p className="text-xs text-slate-500">Hospitality Operations Suite</p>
              </div>
            </div>

            <div className="mb-6">
              <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
                Welcome back
              </h2>
              <p className="mt-1.5 text-sm text-slate-500">
                Sign in to access your role-specific restaurant dashboard
              </p>
            </div>

            {error && (
              <div
                role="alert"
                className="mb-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700"
              >
                {error}
              </div>
            )}

            <form className="space-y-4 sm:space-y-5" onSubmit={handleSubmit}>
              <div>
                <label className="mb-1.5 block text-sm font-semibold text-slate-700">
                  Email address
                </label>
                <div className="relative">
                  <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
                  <input
                    type="email"
                    name="email"
                    required
                    value={formData.email}
                    onChange={handleChange}
                    placeholder="name@restaurant.com"
                    autoComplete="email"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50/50 py-3 pl-11 pr-4 text-slate-900 transition-all focus:bg-white focus:border-orange-500 focus:outline-none focus:ring-2 focus:ring-orange-500/20"
                  />
                </div>
              </div>

              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <label className="text-sm font-semibold text-slate-700">
                    Password
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setResetEmail(formData.email);
                      setShowResetModal(true);
                    }}
                    className="text-xs font-semibold text-orange-600 transition-colors hover:text-orange-700 cursor-pointer"
                  >
                    Forgot password?
                  </button>
                </div>
                <div className="relative">
                  <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    name="password"
                    required
                    value={formData.password}
                    onChange={handleChange}
                    placeholder="Enter your password"
                    autoComplete="current-password"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50/50 py-3 pl-11 pr-11 text-slate-900 transition-all focus:bg-white focus:border-orange-500 focus:outline-none focus:ring-2 focus:ring-orange-500/20"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 transition-colors hover:text-slate-600 cursor-pointer"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-orange-500 to-orange-600 py-3.5 font-semibold text-white shadow-lg shadow-orange-500/25 transition-all hover:from-orange-600 hover:to-orange-700 focus:outline-none focus:ring-2 focus:ring-orange-500 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
              >
                {loading ? (
                  <>
                    <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
                    Signing in...
                  </>
                ) : (
                  <>
                    Sign in
                    <ArrowRight size={18} />
                  </>
                )}
              </button>
            </form>

            {/* Quick-fill demo credentials */}
            <div className="mt-6 rounded-2xl border border-slate-200/80 bg-slate-50/80 p-4">
              <div className="flex items-center justify-between mb-2.5">
                <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  One-Click Demo Access
                </p>
                <span className="text-[11px] font-mono text-slate-500">pass: 123456</span>
              </div>
              <div className="flex flex-wrap gap-2">
                {DEMO_ACCOUNTS.map((account) => (
                  <button
                    key={account.role}
                    type="button"
                    onClick={() => fillDemoAccount(account)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition cursor-pointer ${account.color}`}
                  >
                    {account.role}
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-6 text-center space-y-1.5">
              <p className="text-sm text-slate-600">
                New staff member?{' '}
                <Link
                  to="/auth/register"
                  className="font-semibold text-orange-600 transition-colors hover:text-orange-700"
                >
                  Create an account
                </Link>
              </p>
              <p className="text-xs text-slate-500">
                Need branch permissions?{' '}
                <a
                  href="mailto:osmanbinnasir18@gmail.com"
                  className="font-medium text-slate-700 underline decoration-slate-300 hover:text-orange-600 transition-colors"
                >
                  Contact Administrator
                </a>
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Password Reset OTP Modal */}
      {showResetModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4 animate-fade-in"
          role="dialog"
          aria-modal="true"
          aria-labelledby="reset-password-title"
        >
          <div className="w-full max-w-md rounded-2xl bg-white shadow-2xl border border-slate-200 overflow-hidden animate-scale-in">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-orange-50/60">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-orange-100 text-orange-600">
                  <KeyRound size={18} />
                </div>
                <h3 id="reset-password-title" className="text-lg font-bold text-slate-900">
                  Reset Password
                </h3>
              </div>
              <button
                type="button"
                onClick={closeResetModal}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-white transition cursor-pointer"
                aria-label="Close password reset modal"
              >
                <X size={18} />
              </button>
            </div>

            {resetStep === 1 ? (
              <form onSubmit={handleSendResetOtp} className="p-6 space-y-4">
                <p className="text-sm text-slate-600">
                  Enter your registered email address and we&apos;ll send you a 6-digit verification code.
                </p>
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-1.5">Email</label>
                  <input
                    type="email"
                    required
                    value={resetEmail}
                    onChange={(e) => setResetEmail(e.target.value)}
                    placeholder="name@restaurant.com"
                    className="w-full rounded-xl border border-slate-200 px-4 py-2.5 focus:border-orange-500 focus:ring-2 focus:ring-orange-500/20 outline-none"
                  />
                </div>
                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={closeResetModal}
                    className="px-4 py-2.5 rounded-xl border border-slate-200 text-slate-700 font-semibold hover:bg-slate-50 transition cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={resetLoading}
                    className="px-5 py-2.5 rounded-xl bg-orange-600 text-white font-semibold hover:bg-orange-700 transition disabled:opacity-50 cursor-pointer"
                  >
                    {resetLoading ? 'Sending…' : 'Send OTP'}
                  </button>
                </div>
              </form>
            ) : (
              <form onSubmit={handleVerifyResetOtp} className="p-6 space-y-4">
                <p className="text-sm text-slate-600">
                  Enter the 6-digit code sent to <span className="font-semibold text-slate-900">{resetEmail}</span> and choose a new password.
                </p>
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-1.5">Verification Code (OTP)</label>
                  <input
                    type="text"
                    required
                    value={resetOtp}
                    onChange={(e) => setResetOtp(e.target.value)}
                    placeholder="6-digit OTP"
                    className="w-full rounded-xl border border-slate-200 px-4 py-2.5 font-mono tracking-widest focus:border-orange-500 focus:ring-2 focus:ring-orange-500/20 outline-none"
                  />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-1.5">New Password</label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Minimum 6 characters"
                    className="w-full rounded-xl border border-slate-200 px-4 py-2.5 focus:border-orange-500 focus:ring-2 focus:ring-orange-500/20 outline-none"
                  />
                </div>
                <div className="flex justify-between items-center pt-2">
                  <button
                    type="button"
                    onClick={() => setResetStep(1)}
                    className="text-xs font-semibold text-slate-500 hover:text-slate-800 cursor-pointer"
                  >
                    ← Back
                  </button>
                  <button
                    type="submit"
                    disabled={resetLoading}
                    className="px-5 py-2.5 rounded-xl bg-orange-600 text-white font-semibold hover:bg-orange-700 transition disabled:opacity-50 cursor-pointer"
                  >
                    {resetLoading ? 'Updating…' : 'Update Password'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default Login;

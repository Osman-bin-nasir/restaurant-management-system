import React, { useState, useRef } from 'react';
import {
  Eye,
  EyeOff,
  Lock,
  Mail,
  ChefHat,
  Check,
  X,
  KeyRound,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import axios from '../../api/axios.js';
import { useAuth } from '../../contexts/AuthContext.jsx';
import { useDialogFocus } from '../../utils/useDialogFocus.js';

const DEMO_ACCOUNTS = [
  { role: 'Admin', email: 'admin@restaurant.com' },
  { role: 'Manager', email: 'manager@restaurant.com' },
  { role: 'Cashier', email: 'cashier@restaurant.com' },
  { role: 'Waiter', email: 'waiter@restaurant.com' },
  { role: 'Chef', email: 'chef@restaurant.com' },
];

const FEATURES = [
  {
    title: 'Role-Based Access',
    description: 'Admins, managers, cashiers, chefs, and waiters each get tailored tools and permissions.',
  },
  {
    title: 'Collaborative Workflow',
    description: 'Seamless coordination between dining floor, kitchen display, and billing counter.',
  },
  {
    title: 'Real-Time Monitoring',
    description: 'Live order status, table occupancy, and revenue updates synced across devices.',
  },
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
  const resetRequestIdRef = useRef(0);

  const closeResetModal = () => {
    resetRequestIdRef.current += 1;
    setShowResetModal(false);
    setResetStep(1);
    setResetOtp('');
    setNewPassword('');
    setResetLoading(false);
  };

  const resetDialogRef = useDialogFocus({ open: showResetModal, onClose: closeResetModal });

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
    toast.success(`Filled ${account.role} credentials`);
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
    const requestId = ++resetRequestIdRef.current;
    try {
      setResetLoading(true);
      await axios.post('/auth/send-reset-otp', { email: resetEmail.trim() });
      if (resetRequestIdRef.current !== requestId) return;
      toast.success('Reset OTP sent to your email');
      setResetStep(2);
    } catch (err) {
      if (resetRequestIdRef.current !== requestId) return;
      toast.error(err.response?.data?.message || 'Failed to send reset OTP');
    } finally {
      if (resetRequestIdRef.current === requestId) {
        setResetLoading(false);
      }
    }
  };

  const handleVerifyResetOtp = async (e) => {
    e.preventDefault();
    if (!resetOtp.trim() || newPassword.length < 6) {
      toast.error('Enter the OTP and a password of at least 6 characters');
      return;
    }
    const requestId = ++resetRequestIdRef.current;
    try {
      setResetLoading(true);
      await axios.post('/auth/verify-reset-otp', {
        email: resetEmail.trim(),
        otp: resetOtp.trim(),
        newPassword,
      });
      if (resetRequestIdRef.current !== requestId) return;
      toast.success('Password reset successfully. Sign in with your new password.');
      setFormData({ email: resetEmail.trim(), password: '' });
      closeResetModal();
    } catch (err) {
      if (resetRequestIdRef.current !== requestId) return;
      toast.error(err.response?.data?.message || 'Invalid OTP or reset failed');
    } finally {
      if (resetRequestIdRef.current === requestId) {
        setResetLoading(false);
      }
    }
  };

  return (
    <div className="min-h-dvh w-full bg-gray-50">
      <div className="mx-auto flex min-h-dvh w-full max-w-6xl items-center px-4 py-6 sm:px-6 lg:px-8">
        <div className="grid w-full min-w-0 grid-cols-1 items-stretch gap-6 xl:grid-cols-2 xl:gap-8">
          {/* Left info card — clean light surface matching app palette */}
          <div className="hidden min-w-0 flex-col justify-center rounded-3xl bg-white border border-gray-200 p-8 shadow-sm xl:flex xl:p-12">
            <div className="mb-8 flex items-center gap-3">
              <div className="rounded-2xl bg-orange-500 p-3 shadow-sm">
                <ChefHat className="text-white" size={30} />
              </div>
              <h1 className="text-3xl font-bold text-gray-900">
                <span className="text-orange-500">Restro</span>Manager
              </h1>
            </div>

            <div className="space-y-6">
              <div>
                <h2 className="mb-3 text-4xl font-bold tracking-tight text-gray-900 leading-tight">
                  Manage Every Role Seamlessly
                </h2>
                <p className="text-base leading-relaxed text-gray-600">
                  A unified platform for all restaurant staff — from Admins and Managers to Cashiers,
                  Chefs, and Waiters. Access role-specific dashboards to simplify daily operations
                  and deliver better dining experiences.
                </p>
              </div>

              <div className="space-y-4 pt-2">
                {FEATURES.map((feature) => (
                  <div key={feature.title} className="flex items-start gap-3">
                    <div className="mt-0.5 rounded-lg bg-orange-50 p-2 text-orange-600 shrink-0">
                      <Check size={16} strokeWidth={2.5} />
                    </div>
                    <div>
                      <h3 className="font-semibold text-gray-900 text-sm">{feature.title}</h3>
                      <p className="text-sm text-gray-600 mt-0.5">{feature.description}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Right sign-in card */}
          <div className="flex min-w-0 w-full flex-col justify-center rounded-3xl bg-white border border-gray-200 p-6 shadow-sm sm:p-8 lg:p-10">
            <div className="mb-6 flex items-center gap-3 xl:hidden">
              <div className="rounded-2xl bg-orange-500 p-2.5">
                <ChefHat className="text-white" size={24} />
              </div>
              <h1 className="text-xl font-bold text-gray-900 sm:text-2xl">
                <span className="text-orange-500">Restro</span>Manager
              </h1>
            </div>

            <div className="mb-6 sm:mb-7">
              <h2 className="mb-1.5 text-2xl font-bold text-gray-900 sm:text-3xl">Welcome Back</h2>
              <p className="text-sm text-gray-600 sm:text-base">
                Sign in to access your role-specific dashboard
              </p>
            </div>

            {error && (
              <div
                role="alert"
                className="mb-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
              >
                {error}
              </div>
            )}

            <form className="space-y-5" onSubmit={handleSubmit}>
              <div>
                <label className="mb-1.5 block text-sm font-semibold text-gray-700">
                  Email
                </label>
                <div className="relative">
                  <Mail className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
                  <input
                    type="email"
                    name="email"
                    required
                    value={formData.email}
                    onChange={handleChange}
                    placeholder="Enter your email"
                    autoComplete="email"
                    className="w-full rounded-xl border border-gray-300 py-3 pl-11 pr-4 text-gray-900 transition-colors focus:border-orange-500 focus:outline-none focus:ring-2 focus:ring-orange-500/20"
                  />
                </div>
              </div>

              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <label className="text-sm font-semibold text-gray-700">
                    Password
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setResetEmail(formData.email);
                      setShowResetModal(true);
                    }}
                    className="text-sm font-medium text-orange-600 transition-colors hover:text-orange-700 cursor-pointer"
                  >
                    Forgot password?
                  </button>
                </div>
                <div className="relative">
                  <Lock className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    name="password"
                    required
                    value={formData.password}
                    onChange={handleChange}
                    placeholder="Enter your password"
                    autoComplete="current-password"
                    className="w-full rounded-xl border border-gray-300 py-3 pl-11 pr-11 text-gray-900 transition-colors focus:border-orange-500 focus:outline-none focus:ring-2 focus:ring-orange-500/20"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400 transition-colors hover:text-gray-600 cursor-pointer"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full rounded-xl bg-orange-500 py-3.5 font-semibold text-white shadow-sm transition-colors hover:bg-orange-600 focus:outline-none focus:ring-2 focus:ring-orange-500 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
              >
                {loading ? (
                  <span className="flex items-center justify-center gap-2">
                    <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
                    Signing in...
                  </span>
                ) : (
                  'Sign in →'
                )}
              </button>
            </form>

            <div className="mt-6 text-center">
              <p className="text-sm text-gray-600">
                Need an account?{' '}
                <Link
                  to="/auth/register"
                  className="font-semibold text-orange-600 transition-colors hover:text-orange-700"
                >
                  Sign up
                </Link>
              </p>
              <p className="mt-1.5 text-sm text-gray-600">
                Need access?{' '}
                <a
                  href="mailto:osmanbinnasir18@gmail.com"
                  className="font-semibold text-orange-600 transition-colors hover:text-orange-700"
                >
                  Contact Administrator
                </a>
              </p>
            </div>

            {/* Clean neutral Demo Credentials quick-fill */}
            <div className="mt-6 rounded-xl border border-gray-200 bg-gray-50 p-4">
              <div className="flex items-center justify-between mb-2.5">
                <p className="text-xs font-semibold text-gray-700">Demo Credentials (click to fill)</p>
                <span className="text-xs text-gray-500">Password: <span className="font-mono font-medium text-gray-700">123456</span></span>
              </div>
              <div className="flex flex-wrap gap-2">
                {DEMO_ACCOUNTS.map((account) => (
                  <button
                    key={account.role}
                    type="button"
                    onClick={() => fillDemoAccount(account)}
                    className="px-3 py-1.5 rounded-lg text-xs font-medium bg-white border border-gray-200 text-gray-700 hover:border-orange-400 hover:text-orange-600 transition cursor-pointer"
                  >
                    {account.role}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Password Reset OTP Modal */}
      {showResetModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4 animate-fade-in"
          role="dialog"
          aria-modal="true"
          aria-labelledby="reset-password-title"
        >
          <div
            ref={resetDialogRef}
            tabIndex={-1}
            className="w-full max-w-md max-h-[90dvh] flex flex-col rounded-2xl bg-white shadow-xl border border-gray-200 overflow-hidden animate-scale-in outline-none"
          >
            <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100 shrink-0">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-orange-50 text-orange-600">
                  <KeyRound size={18} />
                </div>
                <h3 id="reset-password-title" className="text-lg font-bold text-gray-900">
                  Reset Password
                </h3>
              </div>
              <button
                type="button"
                onClick={closeResetModal}
                className="p-1.5 rounded-lg text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition cursor-pointer"
                aria-label="Close password reset modal"
              >
                <X size={18} />
              </button>
            </div>

            {resetStep === 1 ? (
              <form onSubmit={handleSendResetOtp} className="p-6 space-y-4 overflow-y-auto">
                <p className="text-sm text-gray-600">
                  Enter your registered email address and we&apos;ll send you a 6-digit verification code.
                </p>
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-1.5">Email</label>
                  <input
                    type="email"
                    required
                    value={resetEmail}
                    onChange={(e) => setResetEmail(e.target.value)}
                    placeholder="name@restaurant.com"
                    className="w-full rounded-xl border border-gray-300 px-4 py-2.5 focus:border-orange-500 focus:ring-2 focus:ring-orange-500/20 outline-none"
                  />
                </div>
                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={closeResetModal}
                    className="px-4 py-2.5 rounded-xl border border-gray-200 text-gray-700 font-medium hover:bg-gray-50 transition cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={resetLoading}
                    className="px-5 py-2.5 rounded-xl bg-orange-500 text-white font-semibold hover:bg-orange-600 transition disabled:opacity-50 cursor-pointer"
                  >
                    {resetLoading ? 'Sending…' : 'Send OTP'}
                  </button>
                </div>
              </form>
            ) : (
              <form onSubmit={handleVerifyResetOtp} className="p-6 space-y-4 overflow-y-auto">
                <p className="text-sm text-gray-600">
                  Enter the 6-digit code sent to <span className="font-semibold text-gray-900">{resetEmail}</span> and choose a new password.
                </p>
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-1.5">Verification Code (OTP)</label>
                  <input
                    type="text"
                    required
                    value={resetOtp}
                    onChange={(e) => setResetOtp(e.target.value)}
                    placeholder="6-digit OTP"
                    className="w-full rounded-xl border border-gray-300 px-4 py-2.5 font-mono tracking-widest focus:border-orange-500 focus:ring-2 focus:ring-orange-500/20 outline-none"
                  />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-1.5">New Password</label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Minimum 6 characters"
                    className="w-full rounded-xl border border-gray-300 px-4 py-2.5 focus:border-orange-500 focus:ring-2 focus:ring-orange-500/20 outline-none"
                  />
                </div>
                <div className="flex justify-between items-center pt-2">
                  <button
                    type="button"
                    onClick={() => setResetStep(1)}
                    className="text-xs font-semibold text-gray-500 hover:text-gray-800 cursor-pointer"
                  >
                    ← Back
                  </button>
                  <button
                    type="submit"
                    disabled={resetLoading}
                    className="px-5 py-2.5 rounded-xl bg-orange-500 text-white font-semibold hover:bg-orange-600 transition disabled:opacity-50 cursor-pointer"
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

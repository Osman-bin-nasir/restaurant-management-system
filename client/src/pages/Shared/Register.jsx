import React, { useState } from 'react';
import { Eye, EyeOff, Lock, Mail, ChefHat, User, Check } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext.jsx';

const Register = () => {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    password: '',
  });
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value,
    });
    setError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (formData.password.length < 6) {
      setError('Password must be at least 6 characters long.');
      return;
    }

    setLoading(true);
    setError('');

    try {
      await register(formData.name, formData.email, formData.password);
      navigate('/');
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to create account');
      console.error('Register error:', err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-dvh w-full bg-gray-50">
      <div className="mx-auto flex min-h-dvh w-full max-w-6xl items-center px-4 py-6 sm:px-6 lg:px-8">
        <div className="grid w-full min-w-0 grid-cols-1 items-stretch gap-6 xl:grid-cols-2 xl:gap-8">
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
                  Create Your Staff Account
                </h2>
                <p className="text-base leading-relaxed text-gray-600">
                  Join the restaurant team and get role-specific tools for orders, tables, kitchen,
                  and billing.
                </p>
              </div>

              <ul className="space-y-3 text-sm text-gray-600 pt-2">
                <li className="flex items-center gap-2.5">
                  <span className="rounded-lg bg-orange-50 p-1.5 text-orange-600">
                    <Check size={14} strokeWidth={2.5} />
                  </span>
                  New accounts start with standard floor-staff access
                </li>
                <li className="flex items-center gap-2.5">
                  <span className="rounded-lg bg-orange-50 p-1.5 text-orange-600">
                    <Check size={14} strokeWidth={2.5} />
                  </span>
                  Admins can assign Cashier, Chef, or Manager roles anytime
                </li>
                <li className="flex items-center gap-2.5">
                  <span className="rounded-lg bg-orange-50 p-1.5 text-orange-600">
                    <Check size={14} strokeWidth={2.5} />
                  </span>
                  Real-time order and table sync across every shift device
                </li>
              </ul>
            </div>
          </div>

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
              <h2 className="mb-1.5 text-2xl font-bold text-gray-900 sm:text-3xl">Create Account</h2>
              <p className="text-sm text-gray-600 sm:text-base">
                Sign up to access your role-specific dashboard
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
                  Full name
                </label>
                <div className="relative">
                  <User className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
                  <input
                    type="text"
                    name="name"
                    required
                    value={formData.name}
                    onChange={handleChange}
                    placeholder="Enter your name"
                    autoComplete="name"
                    className="w-full rounded-xl border border-gray-300 py-3 pl-11 pr-4 text-gray-900 transition-colors focus:border-orange-500 focus:outline-none focus:ring-2 focus:ring-orange-500/20"
                  />
                </div>
              </div>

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
                <label className="mb-1.5 block text-sm font-semibold text-gray-700">
                  Password
                </label>
                <div className="relative">
                  <Lock className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    name="password"
                    required
                    minLength={6}
                    value={formData.password}
                    onChange={handleChange}
                    placeholder="Create a password (min. 6 characters)"
                    autoComplete="new-password"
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
                    Creating account...
                  </span>
                ) : (
                  'Sign up →'
                )}
              </button>
            </form>

            <div className="mt-6 text-center">
              <p className="text-sm text-gray-600">
                Already have an account?{' '}
                <Link
                  to="/auth/login"
                  className="font-semibold text-orange-600 transition-colors hover:text-orange-700"
                >
                  Sign in
                </Link>
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Register;

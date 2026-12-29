import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Camera, Mail, Lock } from 'lucide-react';

const Login = () => {
  const [formData, setFormData] = useState({
    email: '',
    password: ''
  });
  const [loading, setLoading] = useState(false);
  const { login } = useAuth();
  const navigate = useNavigate();

  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    
    const success = await login(formData.email, formData.password);
    
    if (success) {
      navigate('/');
    }
    
    setLoading(false);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#19A7F6] via-[#278BF5] to-[#1B64E6] flex items-center justify-center py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-md w-full bg-white rounded-3xl shadow-2xl p-8 space-y-7">
        <div className="text-center">
          <div className="flex items-center justify-center space-x-2.5">
            <svg className="w-10 h-10" viewBox="0 0 40 32" fill="none">
              <defs>
                <linearGradient id="cloudyLoginGrad" x1="0" y1="0" x2="40" y2="32" gradientUnits="userSpaceOnUse">
                  <stop offset="0%" stopColor="#16B9DC" />
                  <stop offset="55%" stopColor="#62A8FF" />
                  <stop offset="100%" stopColor="#A78BFA" />
                </linearGradient>
              </defs>
              <path
                d="M31.5 13.2C30.8 7.5 25.9 3 20 3C15.1 3 10.9 6.1 9.2 10.5C4.5 11.1 1 15.1 1 19.9C1 25.1 5.3 29.4 10.5 29.4H30.5C35.2 29.4 39 25.6 39 20.9C39 16.7 35.7 13.4 31.5 13.2Z"
                fill="url(#cloudyLoginGrad)"
              />
            </svg>
            <span className="text-2xl font-extrabold text-slate-800">myCloud Store</span>
          </div>
          <h2 className="mt-5 text-2xl font-bold text-slate-800">
            Welcome Back
          </h2>
          <p className="mt-1.5 text-sm text-slate-500">
            Sign in to your cloud storage account
          </p>
        </div>
        
        <form className="mt-8 space-y-6" onSubmit={handleSubmit}>
          <div className="space-y-4">
            <div>
              <label htmlFor="email" className="block text-sm font-medium text-gray-700 mb-1">
                Email Address
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                  <Mail className="h-5 w-5 text-gray-400" />
                </div>
                <input
                  id="email"
                  name="email"
                  type="email"
                  required
                  value={formData.email}
                  onChange={handleChange}
                  className="input-field pl-10"
                  placeholder="you@example.com"
                />
              </div>
            </div>
            
            <div>
              <label htmlFor="password" className="block text-sm font-medium text-gray-700 mb-1">
                Password
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                  <Lock className="h-5 w-5 text-gray-400" />
                </div>
                <input
                  id="password"
                  name="password"
                  type="password"
                  required
                  value={formData.password}
                  onChange={handleChange}
                  className="input-field pl-10"
                  placeholder="••••••••"
                />
              </div>
            </div>
          </div>

          <div>
            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 px-4 rounded-xl text-sm font-semibold text-white bg-[#3545D5] hover:bg-[#2A38B8] shadow-md shadow-indigo-500/25 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {loading ? 'Signing in...' : 'Sign In'}
            </button>
          </div>

          <div className="text-center">
            <p className="text-sm text-slate-500">
              Don't have an account?{' '}
              <Link to="/register" className="font-semibold text-[#16B9DC] hover:text-[#12A3C2]">
                Sign up
              </Link>
            </p>
          </div>
        </form>
      </div>
    </div>
  );
};

export default Login;

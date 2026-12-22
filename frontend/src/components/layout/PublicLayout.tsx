import React, { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { Menu, X } from 'lucide-react';
import { useAuth } from '@/src/app/providers/AuthProvider';
import { ROLE_HOME_ROUTES } from '@/src/lib/constants';
import { Button } from '@/src/components/ui/Button';

const NAV_LINKS = [
  { to: '/find-doctors', label: 'Find Doctors' },
  { to: '/find-clinics', label: 'Find Clinics' },
  { to: '/for-clinics', label: 'For Clinics' },
  { to: '/pricing', label: 'Pricing' },
  { to: '/contact', label: 'Contact' },
];

export function PublicLayout({ children }: { children: React.ReactNode }) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const { isAuthenticated, user } = useAuth();
  const navigate = useNavigate();

  return (
    <div className="min-h-screen flex flex-col bg-[#F7F9F7] text-[#17231F]">
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-sm border-b border-[#E5EBE7]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          <Link
            to="/"
            className="text-xl font-bold tracking-tight text-[#123B32] font-display whitespace-nowrap shrink-0"
          >
            MediSlot
          </Link>

          <nav
            aria-label="Primary navigation"
            className="hidden lg:flex items-center gap-7 text-sm font-medium text-[#66736D]"
          >
            {NAV_LINKS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  `whitespace-nowrap shrink-0 transition-colors hover:text-[#123B32] ${
                    isActive ? 'text-[#123B32] font-semibold' : ''
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>

          <div className="hidden lg:flex items-center gap-4 shrink-0">
            {isAuthenticated && user ? (
              <Button
                variant="primary"
                size="sm"
                onClick={() => navigate(ROLE_HOME_ROUTES[user.role])}
              >
                Open Dashboard
              </Button>
            ) : (
              <>
                <Link
                  to="/login"
                  className="text-sm font-medium text-[#17231F] hover:text-[#123B32] whitespace-nowrap shrink-0"
                >
                  Login
                </Link>
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => navigate('/register')}
                >
                  Get Started
                </Button>
              </>
            )}
          </div>

          <button
            type="button"
            onClick={() => setMobileOpen((o) => !o)}
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="lg:hidden p-2 rounded-lg text-[#17231F] hover:bg-[#F7F9F7]"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>

        {mobileOpen && (
          <div className="lg:hidden border-t border-[#E5EBE7] bg-white px-4 py-4 space-y-2">
            <Link
              to="/"
              onClick={() => setMobileOpen(false)}
              className="block py-2 px-3 rounded-lg text-sm font-medium text-[#17231F] hover:bg-[#F7F9F7]"
            >
              Home
            </Link>
            <Link
              to="/how-it-works"
              onClick={() => setMobileOpen(false)}
              className="block py-2 px-3 rounded-lg text-sm font-medium text-[#17231F] hover:bg-[#F7F9F7]"
            >
              How It Works
            </Link>
            {NAV_LINKS.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                onClick={() => setMobileOpen(false)}
                className="block py-2 px-3 rounded-lg text-sm font-medium text-[#17231F] hover:bg-[#F7F9F7]"
              >
                {item.label}
              </Link>
            ))}
            <div className="pt-3 border-t border-[#E5EBE7] flex items-center gap-3">
              {isAuthenticated && user ? (
                <Button
                  className="w-full"
                  onClick={() => {
                    setMobileOpen(false);
                    navigate(ROLE_HOME_ROUTES[user.role]);
                  }}
                >
                  Open Dashboard
                </Button>
              ) : (
                <>
                  <Button
                    variant="secondary"
                    className="flex-1"
                    onClick={() => {
                      setMobileOpen(false);
                      navigate('/login');
                    }}
                  >
                    Login
                  </Button>
                  <Button
                    variant="primary"
                    className="flex-1"
                    onClick={() => {
                      setMobileOpen(false);
                      navigate('/register');
                    }}
                  >
                    Get Started
                  </Button>
                </>
              )}
            </div>
          </div>
        )}
      </header>

      <main className="flex-1">{children}</main>

      <footer className="bg-white border-t border-[#E5EBE7] mt-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 grid grid-cols-1 md:grid-cols-4 gap-8">
          <div className="md:col-span-1">
            <Link
              to="/"
              className="text-lg font-bold text-[#123B32] font-display"
            >
              MediSlot
            </Link>
            <p className="text-sm text-[#66736D] mt-3 leading-relaxed">
              Multi-tenant clinic operations, OPD queue orchestration, and patient appointment software built for Indian healthcare practices.
            </p>
          </div>
          <div>
            <h3 className="text-xs font-semibold text-[#17231F] mb-3">For Patients</h3>
            <ul className="space-y-2 text-sm text-[#66736D]">
              <li><Link to="/find-doctors" className="hover:text-[#123B32]">Find Doctors</Link></li>
              <li><Link to="/find-clinics" className="hover:text-[#123B32]">Find Clinics</Link></li>
              <li><Link to="/how-it-works" className="hover:text-[#123B32]">How It Works</Link></li>
              <li><Link to="/login" className="hover:text-[#123B32]">Patient Portal</Link></li>
            </ul>
          </div>
          <div>
            <h3 className="text-xs font-semibold text-[#17231F] mb-3">For Clinics</h3>
            <ul className="space-y-2 text-sm text-[#66736D]">
              <li><Link to="/for-clinics" className="hover:text-[#123B32]">Clinic Management</Link></li>
              <li><Link to="/pricing" className="hover:text-[#123B32]">Subscription Plans</Link></li>
              <li><Link to="/register" className="hover:text-[#123B32]">Register Your Clinic</Link></li>
              <li><Link to="/contact" className="hover:text-[#123B32]">Schedule Demo</Link></li>
            </ul>
          </div>
          <div>
            <h3 className="text-xs font-semibold text-[#17231F] mb-3">Operations & Support</h3>
            <ul className="space-y-2 text-sm text-[#66736D]">
              <li>support@medislot.in</li>
              <li>+91 80 4900 1200</li>
              <li>Bengaluru, Karnataka, India</li>
              <li>Timezone: Asia/Kolkata (IST)</li>
            </ul>
          </div>
        </div>
        <div className="border-t border-[#E5EBE7] py-5 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-[#66736D]">
          <span>© {new Date().getFullYear()} MediSlot Healthcare Systems. All rights reserved.</span>
          <span>Demo profiles and sample clinic data are clearly labeled for evaluation.</span>
        </div>
      </footer>
    </div>
  );
}

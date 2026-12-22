import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowRight,
  CalendarCheck,
  ChevronDown,
  MapPin,
  Search,
  ShieldCheck,
  Stethoscope,
  Users,
} from 'lucide-react';
import { clinicsApi } from '@/src/api/clinics.api';
import { doctorsApi } from '@/src/api/doctors.api';
import { subscriptionsApi } from '@/src/api/subscriptions.api';
import { CLINIC_IMAGES, POPULAR_SPECIALIZATIONS } from '@/src/lib/constants';
import { formatINR } from '@/src/utils/format';
import { PublicLayout } from '@/src/components/layout/PublicLayout';
import { Button } from '@/src/components/ui/Button';
import { ImageWithFallback } from '@/src/components/ui/ImageWithFallback';

const FAQS = [
  {
    q: 'Can one doctor practice at multiple clinic branches on MediSlot?',
    a: 'Yes. Doctors can hold separate clinic affiliations with clinic-specific consultation fees, slot durations, and weekly OPD schedules without mixing patient records across clinics.',
  },
  {
    q: 'How does MediSlot prevent double-booking of time slots?',
    a: 'Every appointment request is checked against existing bookings, clinic holidays, and doctor schedule exceptions before confirmation. Walk-in tokens and online bookings share the same live slot ledger.',
  },
  {
    q: 'Are patient medical records shared across unrelated clinics?',
    a: 'No. Each clinic operates as an isolated tenant. Clinic staff and owners only see records created within their authorized clinic.',
  },
  {
    q: 'Can receptionists register walk-in patients and print GST invoices?',
    a: 'Yes. The Receptionist Portal includes one-screen walk-in queue registration, live token calling, and itemized invoice generation with UPI, card, or cash settlement tracking.',
  },
];

export function HomePage() {
  const navigate = useNavigate();
  const [searchQuery, setSearchQuery] = useState('');
  const [searchCity, setSearchCity] = useState('');
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  const doctorsQuery = useQuery({
    queryKey: ['public-doctors-home'],
    queryFn: () => doctorsApi.listPublic(),
  });

  const clinicsQuery = useQuery({
    queryKey: ['public-clinics-home'],
    queryFn: () => clinicsApi.listPublic(),
  });

  const plansQuery = useQuery({
    queryKey: ['public-plans-home'],
    queryFn: () => subscriptionsApi.listPlans(),
  });

  const handleHeroSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (searchQuery.trim()) params.set('q', searchQuery.trim());
    if (searchCity.trim()) params.set('city', searchCity.trim());
    navigate(`/find-doctors?${params.toString()}`);
  };

  return (
    <PublicLayout>
      {/* Hero Section */}
      <section className="bg-white border-b border-[#E5EBE7]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
            <div className="lg:col-span-7 flex flex-col justify-center">
              <p className="text-xs font-medium text-[#1D5B4A] tracking-wide mb-3">
                Built for Indian clinics, doctors, and patients · Asia/Kolkata (IST)
              </p>
              <h1
                className="text-3xl sm:text-4xl lg:text-5xl font-bold text-[#17231F] tracking-tight leading-[1.12]"
                style={{ textWrap: 'balance' }}
              >
                Precision clinic operations and effortless OPD booking.
              </h1>
              <p className="text-base text-[#66736D] mt-5 max-w-2xl leading-relaxed">
                MediSlot unifies patient appointment booking, live reception queues, digital prescriptions, and multi-branch clinic billing in one tenant-isolated workspace.
              </p>

              {/* Search Bar */}
              <form
                onSubmit={handleHeroSearch}
                className="mt-7 p-2 bg-[#F7F9F7] border border-[#E5EBE7] rounded-xl flex flex-col sm:flex-row gap-2"
              >
                <div className="relative flex-1">
                  <Search className="h-4 w-4 text-[#66736D] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search doctor, specialization, or clinic"
                    aria-label="Search doctor, specialization, or clinic"
                    className="w-full min-h-[42px] pl-9 pr-3 text-sm bg-white border border-[#E5EBE7] rounded-lg focus:outline-none focus:border-[#123B32]"
                  />
                </div>
                <div className="relative sm:w-44">
                  <MapPin className="h-4 w-4 text-[#66736D] absolute left-3 top-1/2 -translate-y-1/2" />
                  <select
                    value={searchCity}
                    onChange={(e) => setSearchCity(e.target.value)}
                    aria-label="Select city"
                    className="w-full min-h-[42px] pl-9 pr-3 text-sm bg-white border border-[#E5EBE7] rounded-lg focus:outline-none focus:border-[#123B32]"
                  >
                    <option value="">All Cities</option>
                    <option value="Bengaluru">Bengaluru</option>
                    <option value="Mumbai">Mumbai</option>
                    <option value="Chennai">Chennai</option>
                  </select>
                </div>
                <Button type="submit" size="lg">
                  Find Doctors
                </Button>
              </form>

              <div className="mt-6 flex flex-wrap items-center gap-6 text-xs text-[#66736D]">
                <span>Role-based workspaces for 5 clinic & patient personas</span>
                <span aria-hidden="true">·</span>
                <span>Demo clinic data labeled clearly</span>
              </div>
            </div>

            <div className="lg:col-span-5 flex">
              <div className="w-full rounded-xl overflow-hidden border border-[#E5EBE7] bg-[#F7F9F7] min-h-[280px] lg:min-h-[380px]">
                <ImageWithFallback
                  src={CLINIC_IMAGES.heroInterior}
                  alt="Modern Indian multi-specialty clinic reception lounge"
                  className="w-full h-full object-cover"
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Popular Specializations */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <h2 className="text-2xl font-semibold text-[#17231F]">Popular Specializations</h2>
            <p className="text-sm text-[#66736D] mt-1">
              Browse verified clinic consultants across primary and specialty care.
            </p>
          </div>
          <Link
            to="/find-doctors"
            className="text-sm font-medium text-[#123B32] hover:underline inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            View all doctors
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          {POPULAR_SPECIALIZATIONS.map((spec) => (
            <button
              key={spec}
              type="button"
              onClick={() => navigate(`/find-doctors?specialization=${encodeURIComponent(spec)}`)}
              className="text-left bg-white border border-[#E5EBE7] rounded-xl p-5 hover:border-[#45A88D] transition-colors cursor-pointer"
            >
              <Stethoscope className="h-5 w-5 text-[#1D5B4A] mb-3" aria-hidden="true" />
              <p className="text-sm font-semibold text-[#17231F]">{spec}</p>
              <p className="text-xs text-[#66736D] mt-1">View specialists</p>
            </button>
          ))}
        </div>
      </section>

      {/* Featured Doctors (Demo Data) */}
      <section className="bg-white border-y border-[#E5EBE7] py-14">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
            <div>
              <h2 className="text-2xl font-semibold text-[#17231F]">Featured Doctors</h2>
              <p className="text-sm text-[#66736D] mt-1">
                Sample practitioner profiles showing multi-clinic fee structures and live availability.
              </p>
            </div>
            <span className="text-xs text-[#66736D]">Clearly labeled demo profiles</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {(doctorsQuery.data ?? []).slice(0, 3).map((doc) => {
              const primaryAff = doc.affiliations[0];
              return (
                <div
                  key={doc.id}
                  className="bg-[#F7F9F7] border border-[#E5EBE7] rounded-xl p-5 flex flex-col justify-between gap-5"
                >
                  <div>
                    <div className="flex items-start gap-4">
                      <ImageWithFallback
                        src={doc.avatarUrl}
                        alt={doc.fullName}
                        fallbackType="doctor"
                        className="w-16 h-16 rounded-lg object-cover border border-[#E5EBE7] shrink-0"
                      />
                      <div className="min-w-0">
                        <h3 className="text-base font-semibold text-[#17231F] truncate">
                          {doc.fullName}
                        </h3>
                        <p className="text-xs font-medium text-[#1D5B4A] mt-0.5">
                          {doc.specialization}
                        </p>
                        <p className="text-xs text-[#66736D] mt-1">
                          {doc.qualification} · {doc.experienceYears} yrs exp
                        </p>
                      </div>
                    </div>

                    <div className="mt-4 pt-4 border-t border-[#E5EBE7] space-y-1.5 text-xs text-[#66736D]">
                      <p className="text-[#17231F] font-medium truncate">
                        {primaryAff?.clinicName} ({primaryAff?.city})
                      </p>
                      <div className="flex items-center justify-between">
                        <span className="tabular-nums">
                          Consultation: <strong className="text-[#17231F]">{formatINR(primaryAff?.consultationFee ?? 0)}</strong>
                        </span>
                        {doc.reviewCount > 0 && doc.averageRating !== null && (
                          <span className="tabular-nums text-[#123B32] font-medium">
                            {doc.averageRating.toFixed(1)} ({doc.reviewCount} reviews)
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2.5">
                    <Button
                      variant="secondary"
                      size="sm"
                      className="flex-1"
                      onClick={() => navigate(`/doctors/${doc.id}`)}
                    >
                      View Profile
                    </Button>
                    <Button
                      variant="primary"
                      size="sm"
                      className="flex-1"
                      onClick={() => navigate(`/doctors/${doc.id}`)}
                    >
                      Book Slot
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Featured Clinics */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <h2 className="text-2xl font-semibold text-[#17231F]">Featured Clinics</h2>
            <p className="text-sm text-[#66736D] mt-1">
              Active partner clinics configured on the MediSlot multi-tenant platform (Demo data).
            </p>
          </div>
          <Link
            to="/find-clinics"
            className="text-sm font-medium text-[#123B32] hover:underline inline-flex items-center gap-1.5"
          >
            Explore all clinics
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {(clinicsQuery.data ?? []).slice(0, 3).map((clinic) => (
            <div
              key={clinic.id}
              className="bg-white border border-[#E5EBE7] rounded-xl overflow-hidden flex flex-col justify-between"
            >
              <div>
                <div className="aspect-[4/3] bg-[#F7F9F7] overflow-hidden border-b border-[#E5EBE7]">
                  <ImageWithFallback
                    src={clinic.imageUrl}
                    alt={clinic.name}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="p-5">
                  <div className="text-xs text-[#66736D]">
                    {clinic.city}, {clinic.state} · Demo Clinic
                  </div>
                  <h3 className="text-base font-semibold text-[#17231F] mt-1">{clinic.name}</h3>
                  <p className="text-xs text-[#66736D] mt-1.5">{clinic.address}</p>
                  <p className="text-xs text-[#1D5B4A] mt-3">
                    {clinic.specializations.join(' · ')}
                  </p>
                </div>
              </div>
              <div className="px-5 pb-5">
                <Button
                  variant="secondary"
                  size="sm"
                  className="w-full"
                  onClick={() => navigate(`/clinics/${clinic.id}`)}
                >
                  View Clinic & Doctors
                </Button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* How It Works + Benefits */}
      <section className="bg-white border-y border-[#E5EBE7] py-14">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-14">
          <div>
            <h2 className="text-2xl font-semibold text-[#17231F]">How MediSlot Works</h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-8 mt-8">
              <div className="border-t border-[#E5EBE7] pt-5">
                <span className="text-xs font-mono font-semibold text-[#1D5B4A]">01. Discover</span>
                <h3 className="text-base font-semibold text-[#17231F] mt-2">
                  Find verified doctors by clinic and city
                </h3>
                <p className="text-sm text-[#66736D] mt-2 leading-relaxed">
                  Compare clinic-specific consultation fees, view real slot availability, and choose between in-clinic or specialty practices.
                </p>
              </div>
              <div className="border-t border-[#E5EBE7] pt-5">
                <span className="text-xs font-mono font-semibold text-[#1D5B4A]">02. Check In & Consult</span>
                <h3 className="text-base font-semibold text-[#17231F] mt-2">
                  Seamless front-desk queue & clinical notes
                </h3>
                <p className="text-sm text-[#66736D] mt-2 leading-relaxed">
                  Receptionists manage check-ins and walk-ins on a live token board while doctors document vitals, diagnoses, and prescriptions.
                </p>
              </div>
              <div className="border-t border-[#E5EBE7] pt-5">
                <span className="text-xs font-mono font-semibold text-[#1D5B4A]">03. Follow Up</span>
                <h3 className="text-base font-semibold text-[#17231F] mt-2">
                  Digital prescriptions & itemized GST invoices
                </h3>
                <p className="text-sm text-[#66736D] mt-2 leading-relaxed">
                  Patients access printable prescriptions, visit records, and payment receipts directly from their secure portal.
                </p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 pt-6 border-t border-[#E5EBE7]">
            <div className="bg-[#F7F9F7] border border-[#E5EBE7] rounded-xl p-6">
              <div className="flex items-center gap-2.5 text-[#123B32] mb-3">
                <Users className="h-5 w-5" aria-hidden="true" />
                <h3 className="text-lg font-semibold">Benefits for Patients</h3>
              </div>
              <ul className="space-y-2.5 text-sm text-[#66736D]">
                <li>· Real-time slot booking without double-booking surprises</li>
                <li>· Clear consultation fee visibility before booking</li>
                <li>· Centralized prescriptions, visit summaries, and invoices</li>
                <li>· Mobile-friendly appointment tracking and cancellation</li>
              </ul>
            </div>

            <div className="bg-[#123B32] text-white rounded-xl p-6">
              <div className="flex items-center gap-2.5 text-[#45A88D] mb-3">
                <ShieldCheck className="h-5 w-5" aria-hidden="true" />
                <h3 className="text-lg font-semibold">Benefits for Clinics & Staff</h3>
              </div>
              <ul className="space-y-2.5 text-sm text-white/80">
                <li>· Strict tenant isolation across multi-branch clinic networks</li>
                <li>· Dedicated workspaces for Owners, Doctors, and Receptionists</li>
                <li>· Walk-in queue tokens synchronized with online bookings</li>
                <li>· Role-restricted access with read-only operational audit logs</li>
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* Pricing Preview */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <h2 className="text-2xl font-semibold text-[#17231F]">Transparent Clinic Plans</h2>
            <p className="text-sm text-[#66736D] mt-1">
              Scale from a solo consultation chamber to a multi-city clinic group.
            </p>
          </div>
          <Link to="/pricing" className="text-sm font-medium text-[#123B32] hover:underline">
            Compare all plan limits
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {(plansQuery.data ?? []).map((plan) => (
            <div
              key={plan.id}
              className="bg-white border border-[#E5EBE7] rounded-xl p-6 flex flex-col justify-between"
            >
              <div>
                <h3 className="text-base font-semibold text-[#17231F]">{plan.name}</h3>
                <p className="text-xs text-[#66736D] mt-1">{plan.tagline}</p>
                <div className="mt-4 pb-4 border-b border-[#E5EBE7]">
                  <span className="text-2xl font-bold text-[#123B32] tabular-nums">
                    {formatINR(plan.monthlyPriceInr)}
                  </span>
                  <span className="text-xs text-[#66736D]"> / month</span>
                </div>
                <ul className="mt-4 space-y-2 text-xs text-[#66736D]">
                  {plan.features.map((f) => (
                    <li key={f} className="flex items-start gap-2">
                      <CalendarCheck className="h-3.5 w-3.5 text-[#45A88D] shrink-0 mt-0.5" />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <Button
                variant="secondary"
                className="mt-6 w-full"
                onClick={() => navigate('/register')}
              >
                Start Clinic Trial
              </Button>
            </div>
          ))}
        </div>
      </section>

      {/* FAQs */}
      <section className="bg-white border-t border-[#E5EBE7] py-14">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8">
          <h2 className="text-2xl font-semibold text-[#17231F] mb-6">
            Frequently Asked Questions
          </h2>
          <div className="divide-y divide-[#E5EBE7] border-y border-[#E5EBE7]">
            {FAQS.map((item, idx) => (
              <div key={item.q}>
                <button
                  type="button"
                  onClick={() => setOpenFaq(openFaq === idx ? null : idx)}
                  aria-expanded={openFaq === idx}
                  className="w-full py-4 flex items-center justify-between gap-4 text-left cursor-pointer"
                >
                  <span className="text-sm font-semibold text-[#17231F]">{item.q}</span>
                  <ChevronDown
                    className={`h-4 w-4 text-[#66736D] shrink-0 transition-transform ${
                      openFaq === idx ? 'rotate-180' : ''
                    }`}
                  />
                </button>
                {openFaq === idx && (
                  <p className="pb-4 text-sm text-[#66736D] leading-relaxed">{item.a}</p>
                )}
              </div>
            ))}
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}

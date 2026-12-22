import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Check, CheckCircle2 } from 'lucide-react';
import { subscriptionsApi } from '@/src/api/subscriptions.api';
import { formatINR } from '@/src/utils/format';
import { PublicLayout } from '@/src/components/layout/PublicLayout';
import { Button } from '@/src/components/ui/Button';

export function HowItWorksPage() {
  const navigate = useNavigate();
  return (
    <PublicLayout>
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-10">
        <div className="border-b border-[#E5EBE7] pb-6">
          <h1 className="text-3xl font-semibold text-[#17231F]">How MediSlot Works</h1>
          <p className="text-sm text-[#66736D] mt-2 max-w-2xl">
            Designed around real Indian outpatient workflows—from online patient slot selection to reception token calling, clinical charting, and billing.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {[
            {
              step: '01. Multi-Clinic Discovery & Slot Verification',
              desc: 'Patients filter doctors by city, specialization, and fee. Slots automatically respect clinic holidays, doctor weekly schedules, and date exceptions.',
            },
            {
              step: '02. Guided Front-Desk & Walk-In Queue',
              desc: 'Receptionists check in booked patients or add walk-ins directly into a live doctor-wise queue with automatic token numbering.',
            },
            {
              step: '03. Clinical Consultation Workspace',
              desc: 'Doctors review medical history, record vitals, add diagnoses and clinical notes, and issue structured prescriptions with medicine schedules.',
            },
            {
              step: '04. GST-Ready Invoicing & Tenant Isolation',
              desc: 'Every clinic maintains isolated patient records, staff permissions, and itemized invoices with transparent payment settlement history.',
            },
          ].map((item) => (
            <div key={item.step} className="bg-white border border-[#E5EBE7] rounded-xl p-6">
              <h2 className="text-base font-semibold text-[#123B32]">{item.step}</h2>
              <p className="text-sm text-[#66736D] mt-2 leading-relaxed">{item.desc}</p>
            </div>
          ))}
        </div>

        <div className="bg-[#123B32] text-white rounded-xl p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-semibold">Ready to evaluate all 5 portals?</h2>
            <p className="text-sm text-white/80 mt-1">
              Sign in with any demo role profile to explore Super Admin, Owner, Doctor, Receptionist, and Patient workflows.
            </p>
          </div>
          <Button variant="accent" onClick={() => navigate('/login')}>
            Open Demo Login
          </Button>
        </div>
      </div>
    </PublicLayout>
  );
}

export function ForClinicsPage() {
  const navigate = useNavigate();
  return (
    <PublicLayout>
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-10">
        <div className="bg-white border border-[#E5EBE7] rounded-xl p-8 sm:p-10 flex flex-col lg:flex-row lg:items-center justify-between gap-8">
          <div className="max-w-2xl">
            <p className="text-xs font-medium text-[#1D5B4A]">For Independent Practices & Polyclinics</p>
            <h1 className="text-3xl font-semibold text-[#17231F] mt-2">
              Run one clinic or ten branches from a single owner workspace.
            </h1>
            <p className="text-sm text-[#66736D] mt-3 leading-relaxed">
              Manage doctor affiliations, front-desk receptionists, live waiting queues, medical records, prescriptions, and clinic billing with clean tenant isolation.
            </p>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <Button onClick={() => navigate('/register')}>Register Clinic</Button>
            <Button variant="secondary" onClick={() => navigate('/pricing')}>
              View Pricing
            </Button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {[
            {
              title: 'Clinic Owner Portal',
              points: [
                'Multi-branch clinic switcher',
                'Doctor & receptionist invitations',
                'Working hours & holiday controls',
                'Revenue & cancellation analytics',
              ],
            },
            {
              title: 'Doctor Consultation Desk',
              points: [
                'Daily schedule & patient queue',
                'Vitals, diagnosis & clinical notes',
                'Structured digital prescriptions',
                'Blocked dates & extra hours',
              ],
            },
            {
              title: 'Receptionist Operations',
              points: [
                '9-step conflict-free booking flow',
                'Instant walk-in token assignment',
                'Call, start, skip, complete queue',
                'Itemized invoices & GST billing',
              ],
            },
          ].map((col) => (
            <div key={col.title} className="bg-white border border-[#E5EBE7] rounded-xl p-6">
              <h2 className="text-base font-semibold text-[#17231F]">{col.title}</h2>
              <ul className="mt-4 space-y-2.5 text-sm text-[#66736D]">
                {col.points.map((pt) => (
                  <li key={pt} className="flex items-start gap-2">
                    <Check className="h-4 w-4 text-[#45A88D] shrink-0 mt-0.5" />
                    <span>{pt}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
    </PublicLayout>
  );
}

export function PricingPage() {
  const navigate = useNavigate();
  const [billing, setBilling] = useState<'MONTHLY' | 'ANNUAL'>('MONTHLY');
  const plansQuery = useQuery({
    queryKey: ['public-plans'],
    queryFn: () => subscriptionsApi.listPlans(),
  });

  return (
    <PublicLayout>
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#E5EBE7] pb-6">
          <div>
            <h1 className="text-3xl font-semibold text-[#17231F]">Subscription Plans</h1>
            <p className="text-sm text-[#66736D] mt-1">
              Clear INR pricing with defined doctor, staff, and clinic limits.
            </p>
          </div>

          <div className="flex items-center gap-1 p-1 bg-white border border-[#E5EBE7] rounded-lg self-start">
            <button
              type="button"
              onClick={() => setBilling('MONTHLY')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
                billing === 'MONTHLY' ? 'bg-[#123B32] text-white' : 'text-[#66736D]'
              }`}
            >
              Monthly Billing
            </button>
            <button
              type="button"
              onClick={() => setBilling('ANNUAL')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
                billing === 'ANNUAL' ? 'bg-[#123B32] text-white' : 'text-[#66736D]'
              }`}
            >
              Annual (2 months free)
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {(plansQuery.data ?? []).map((plan) => (
            <div
              key={plan.id}
              className="bg-white border border-[#E5EBE7] rounded-xl p-6 flex flex-col justify-between"
            >
              <div>
                <h2 className="text-lg font-semibold text-[#17231F]">{plan.name}</h2>
                <p className="text-xs text-[#66736D] mt-1">{plan.tagline}</p>
                <div className="mt-5 pb-5 border-b border-[#E5EBE7]">
                  <span className="text-3xl font-bold text-[#123B32] tabular-nums">
                    {formatINR(
                      billing === 'MONTHLY' ? plan.monthlyPriceInr : plan.annualPriceInr
                    )}
                  </span>
                  <span className="text-xs text-[#66736D]">
                    {' '}
                    / {billing === 'MONTHLY' ? 'month' : 'year'}
                  </span>
                </div>
                <div className="mt-4 space-y-2 text-xs text-[#17231F] pb-4 border-b border-[#E5EBE7] tabular-nums">
                  <p>Up to {plan.maxDoctors} Doctors</p>
                  <p>Up to {plan.maxStaff} Receptionists / Staff</p>
                  <p>Up to {plan.maxClinics} Clinic Branches</p>
                </div>
                <ul className="mt-4 space-y-2 text-xs text-[#66736D]">
                  {plan.features.map((f) => (
                    <li key={f} className="flex items-start gap-2">
                      <Check className="h-3.5 w-3.5 text-[#45A88D] shrink-0 mt-0.5" />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <Button className="mt-6 w-full" onClick={() => navigate('/register')}>
                Choose {plan.name}
              </Button>
            </div>
          ))}
        </div>
      </div>
    </PublicLayout>
  );
}

const contactSchema = z.object({
  fullName: z.string().min(2, 'Enter your full name'),
  email: z.string().email('Enter a valid email address'),
  phone: z.string().min(10, 'Enter a valid 10-digit phone number'),
  clinicName: z.string().min(2, 'Enter clinic or organization name'),
  message: z.string().min(10, 'Please include at least 10 characters'),
});

type ContactFormValues = z.infer<typeof contactSchema>;

export function ContactPage() {
  const [submitted, setSubmitted] = useState(false);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ContactFormValues>({
    resolver: zodResolver(contactSchema),
  });

  const onSubmit = async () => {
    await new Promise((r) => setTimeout(r, 200));
    setSubmitted(true);
  };

  return (
    <PublicLayout>
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-8">
          <div className="md:col-span-5 space-y-4">
            <h1 className="text-2xl font-semibold text-[#17231F]">Contact MediSlot</h1>
            <p className="text-sm text-[#66736D] leading-relaxed">
              Questions about onboarding a multi-doctor polyclinic or integrating with your practice workflow? Reach our onboarding team.
            </p>
            <div className="pt-4 border-t border-[#E5EBE7] space-y-2 text-sm text-[#66736D]">
              <p>Email: support@medislot.in</p>
              <p>Phone: +91 80 4900 1200</p>
              <p>Hours: Mon–Sat, 9:00 AM – 7:00 PM IST</p>
            </div>
          </div>

          <div className="md:col-span-7 bg-white border border-[#E5EBE7] rounded-xl p-6">
            {submitted ? (
              <div className="py-8 text-center space-y-3">
                <CheckCircle2 className="h-10 w-10 text-[#1D5B4A] mx-auto" />
                <h2 className="text-lg font-semibold text-[#17231F]">Inquiry recorded (Demo)</h2>
                <p className="text-sm text-[#66736D]">
                  Thank you for contacting MediSlot. No external email was sent because backend messaging is not connected yet.
                </p>
                <Button variant="secondary" onClick={() => setSubmitted(false)}>
                  Send Another Inquiry
                </Button>
              </div>
            ) : (
              <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
                <div>
                  <label htmlFor="c-name" className="block text-xs font-medium text-[#17231F] mb-1">
                    Full Name
                  </label>
                  <input
                    id="c-name"
                    {...register('fullName')}
                    className="w-full min-h-[40px] px-3 text-sm border border-[#E5EBE7] rounded-lg"
                  />
                  {errors.fullName && (
                    <p className="text-xs text-[#DC4545] mt-1">{errors.fullName.message}</p>
                  )}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="c-email" className="block text-xs font-medium text-[#17231F] mb-1">
                      Work Email
                    </label>
                    <input
                      id="c-email"
                      type="email"
                      {...register('email')}
                      className="w-full min-h-[40px] px-3 text-sm border border-[#E5EBE7] rounded-lg"
                    />
                    {errors.email && (
                      <p className="text-xs text-[#DC4545] mt-1">{errors.email.message}</p>
                    )}
                  </div>
                  <div>
                    <label htmlFor="c-phone" className="block text-xs font-medium text-[#17231F] mb-1">
                      Phone Number
                    </label>
                    <input
                      id="c-phone"
                      type="tel"
                      {...register('phone')}
                      className="w-full min-h-[40px] px-3 text-sm border border-[#E5EBE7] rounded-lg"
                    />
                    {errors.phone && (
                      <p className="text-xs text-[#DC4545] mt-1">{errors.phone.message}</p>
                    )}
                  </div>
                </div>
                <div>
                  <label htmlFor="c-clinic" className="block text-xs font-medium text-[#17231F] mb-1">
                    Clinic / Practice Name
                  </label>
                  <input
                    id="c-clinic"
                    {...register('clinicName')}
                    className="w-full min-h-[40px] px-3 text-sm border border-[#E5EBE7] rounded-lg"
                  />
                  {errors.clinicName && (
                    <p className="text-xs text-[#DC4545] mt-1">{errors.clinicName.message}</p>
                  )}
                </div>
                <div>
                  <label htmlFor="c-msg" className="block text-xs font-medium text-[#17231F] mb-1">
                    Message
                  </label>
                  <textarea
                    id="c-msg"
                    rows={4}
                    {...register('message')}
                    className="w-full p-3 text-sm border border-[#E5EBE7] rounded-lg"
                  />
                  {errors.message && (
                    <p className="text-xs text-[#DC4545] mt-1">{errors.message.message}</p>
                  )}
                </div>
                <Button type="submit" isLoading={isSubmitting} className="w-full">
                  Submit Inquiry
                </Button>
              </form>
            )}
          </div>
        </div>
      </div>
    </PublicLayout>
  );
}

"use client";

import React, { useState, useEffect } from "react";
import { 
  Building2, Sparkles, BookOpen, Clock, Users, ArrowRight, CheckCircle2,
  Phone, Calendar, Video, FileText, Award, ShieldCheck, PlayCircle
} from "lucide-react";
import DemoBookingModal from "@/components/DemoBookingModal";
import { getBatches, getDigitalSKUs, getSubdomain } from "@/lib/api";

export default function HomePage() {
  const [batches, setBatches] = useState<any[]>([]);
  const [skus, setSKUs] = useState<any[]>([]);
  const [bookingOpen, setBookingOpen] = useState(false);
  const [subdomain, setSubdomainState] = useState("apex");

  useEffect(() => {
    const currentSub = getSubdomain();
    setSubdomainState(currentSub);

    getBatches()
      .then(setBatches)
      .catch((e) => console.log("Batches fallback", e));

    getDigitalSKUs()
      .then(setSKUs)
      .catch((e) => console.log("SKUs fallback", e));
  }, []);

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col">
      {/* Hero Section */}
      <section className="relative overflow-hidden py-16 lg:py-24 border-b border-slate-800/80 bg-gradient-to-b from-slate-900 via-slate-950 to-slate-950">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-emerald-900/20 via-transparent to-transparent pointer-events-none" />

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10 text-center">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs font-medium mb-6 animate-pulse">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Admissions Open for Academic Year 2026-27</span>
          </div>

          <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold text-white tracking-tight max-w-4xl mx-auto leading-tight">
            Premier Coaching for <br />
            <span className="bg-clip-text text-transparent bg-gradient-to-r from-emerald-400 via-teal-300 to-sky-400">
              IIT-JEE, NEET & Olympiads
            </span>
          </h1>

          <p className="mt-5 text-base sm:text-lg text-slate-300 max-w-2xl mx-auto font-normal leading-relaxed">
            Personalized mentorship with live anti-bunking attendance tracking, predictive performance analytics, and zero-delay WhatsApp scorecard delivery.
          </p>

          <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-4">
            <button
              onClick={() => setBookingOpen(true)}
              className="w-full sm:w-auto px-7 py-3.5 bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-sm rounded-xl shadow-lg shadow-emerald-900/40 flex items-center justify-center gap-2 transition-all hover:scale-[1.02]"
            >
              <Calendar className="w-4 h-4" />
              <span>Book Free 1-on-1 Demo Class</span>
              <ArrowRight className="w-4 h-4 ml-1" />
            </button>
            <a
              href="#batches"
              className="w-full sm:w-auto px-6 py-3.5 bg-slate-800/80 hover:bg-slate-700 text-slate-200 font-medium text-sm rounded-xl border border-slate-700 transition-colors"
            >
              Explore Batches & Timetables
            </a>
          </div>

          {/* Key Institute Stats */}
          <div className="mt-14 grid grid-cols-2 md:grid-cols-4 gap-4 max-w-4xl mx-auto text-left">
            {[
              { label: "Top Percentile", val: "99.8%", sub: "JEE Advanced 2025" },
              { label: "Selections", val: "140+", sub: "IITs & AIIMS" },
              { label: "Batch Size", val: "1:20", sub: "Individual Attention" },
              { label: "WhatsApp Alerts", val: "100%", sub: "Real-time Attendance" },
            ].map((stat, idx) => (
              <div key={idx} className="bg-slate-900/80 border border-slate-800 rounded-xl p-4">
                <p className="text-2xl sm:text-3xl font-extrabold text-emerald-400 font-mono">{stat.val}</p>
                <p className="text-sm font-semibold text-white mt-1">{stat.label}</p>
                <p className="text-xs text-slate-400">{stat.sub}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Batches Section (Screen 1 Feature) */}
      <section id="batches" className="py-16 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 w-full">
        <div className="flex flex-col md:flex-row md:items-end justify-between mb-10">
          <div>
            <span className="text-xs font-semibold text-emerald-400 uppercase tracking-wider">Classroom Programs</span>
            <h2 className="text-2xl sm:text-3xl font-bold text-white mt-1">Available Batches & Schedules</h2>
            <p className="text-sm text-slate-400 mt-1">Limited seats per batch for targeted doubts clearing</p>
          </div>
          <button
            onClick={() => setBookingOpen(true)}
            className="mt-4 md:mt-0 text-xs font-semibold text-emerald-400 hover:text-emerald-300 flex items-center gap-1"
          >
            Request custom batch timing &rarr;
          </button>
        </div>

        <div className="grid md:grid-cols-2 gap-6">
          {batches.map((batch) => (
            <div
              key={batch.id}
              className="bg-slate-900 border border-slate-800 rounded-2xl p-6 hover:border-emerald-500/40 transition-all flex flex-col justify-between"
            >
              <div>
                <div className="flex items-start justify-between">
                  <h3 className="text-lg font-bold text-white">{batch.name}</h3>
                  <span className="text-sm font-bold text-emerald-400 font-mono bg-emerald-500/10 px-2.5 py-1 rounded-lg border border-emerald-500/20">
                    ₹{batch.monthly_fee?.toLocaleString()}/mo
                  </span>
                </div>

                <div className="mt-4 space-y-2 text-xs text-slate-300">
                  <div className="flex items-center gap-2">
                    <Clock className="w-4 h-4 text-emerald-400" />
                    <span>{batch.schedule_cron || "Mon-Fri 08:00 AM - 10:00 AM"}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Users className="w-4 h-4 text-teal-400" />
                    <span>Faculty: {batch.teacher_name || "Senior Subject Specialist"}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Award className="w-4 h-4 text-amber-400" />
                    <span>Includes Weekly DPPs, Bi-weekly Mock Tests & WhatsApp Alerts</span>
                  </div>
                </div>
              </div>

              <div className="mt-6 pt-4 border-t border-slate-800 flex items-center justify-between">
                <span className="text-xs text-slate-400">
                  {batch.enrolled_students_count || 18} Students Enrolled
                </span>
                <button
                  onClick={() => setBookingOpen(true)}
                  className="px-4 py-2 bg-emerald-600/90 hover:bg-emerald-500 text-white text-xs font-semibold rounded-lg transition-colors"
                >
                  Book Free Demo
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Digital Storefront Showcase */}
      <section className="py-16 bg-slate-900/60 border-t border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="mb-10 text-center">
            <span className="text-xs font-semibold text-emerald-400 uppercase tracking-wider">Digital POS Storefront</span>
            <h2 className="text-2xl sm:text-3xl font-bold text-white mt-1">Recorded Masterclasses & Test Series</h2>
            <p className="text-sm text-slate-400 mt-1 max-w-xl mx-auto">
              Self-paced digital resources with instant UPI checkout and automatic unlocking in the Student Portal.
            </p>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {skus.map((sku) => (
              <div
                key={sku.id}
                className="bg-slate-900 border border-slate-800 rounded-2xl p-5 flex flex-col justify-between hover:border-slate-700 transition-all"
              >
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-[11px] font-semibold font-mono uppercase px-2 py-0.5 rounded bg-slate-800 text-slate-300">
                      {sku.type?.replace("_", " ")}
                    </span>
                    <span className="text-sm font-bold text-emerald-400">
                      ₹{sku.price?.toLocaleString()}
                    </span>
                  </div>
                  <h4 className="text-sm font-bold text-white leading-snug">{sku.title}</h4>
                  <p className="text-xs text-slate-400 mt-2">
                    Immediate access upon confirmation • Official ReportLab PDF receipt generated on WhatsApp.
                  </p>
                </div>

                <div className="mt-5 pt-3 border-t border-slate-800 flex items-center justify-between">
                  <span className="text-xs text-slate-400">{sku.sales_count || 12} purchases</span>
                  <a
                    href="/parent"
                    className="text-xs font-semibold text-emerald-400 hover:text-emerald-300 flex items-center gap-1"
                  >
                    View in Portal &rarr;
                  </a>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Interactive 4-Role Simulator Banner */}
      <section className="py-16 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 w-full">
        <div className="bg-gradient-to-r from-emerald-950 via-slate-900 to-indigo-950 border border-emerald-500/30 rounded-3xl p-8 lg:p-12 text-center relative overflow-hidden">
          <h3 className="text-2xl sm:text-3xl font-bold text-white">
            Explore All 4 Isolated Portals
          </h3>
          <p className="text-slate-300 text-sm max-w-2xl mx-auto mt-2">
            Click any portal below to experience how Coach POS separates permissions with strict multi-tenant isolation.
          </p>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mt-8 max-w-3xl mx-auto">
            <a
              href="/owner"
              className="p-4 bg-slate-900/80 hover:bg-slate-800 border border-emerald-500/30 rounded-xl text-left transition-all"
            >
              <div className="text-emerald-400 font-bold text-sm">👑 Owner POS</div>
              <p className="text-[11px] text-slate-400 mt-1">Live Net Profit, Rent & Payroll, Bulk Reminders</p>
            </a>
            <a
              href="/teacher"
              className="p-4 bg-slate-900/80 hover:bg-slate-800 border border-teal-500/30 rounded-xl text-left transition-all"
            >
              <div className="text-teal-400 font-bold text-sm">👨‍🏫 Teacher</div>
              <p className="text-[11px] text-slate-400 mt-1">1-Tap Attendance &gt; Meta WhatsApp absent alert</p>
            </a>
            <a
              href="/parent"
              className="p-4 bg-slate-900/80 hover:bg-slate-800 border border-indigo-500/30 rounded-xl text-left transition-all"
            >
              <div className="text-indigo-400 font-bold text-sm">👨‍👩‍👧 Parent</div>
              <p className="text-[11px] text-slate-400 mt-1">Attendance calendar, 1-click UPI &amp; PDF receipts</p>
            </a>
            <a
              href="/student"
              className="p-4 bg-slate-900/80 hover:bg-slate-800 border border-sky-500/30 rounded-xl text-left transition-all"
            >
              <div className="text-sky-400 font-bold text-sm">🎓 Student</div>
              <p className="text-[11px] text-slate-400 mt-1">Timetable, notes, unlocked courses &amp; risk score</p>
            </a>
          </div>
        </div>
      </section>

      {/* Demo Booking Modal */}
      {bookingOpen && (
        <DemoBookingModal
          batches={batches}
          subdomain={subdomain}
          onClose={() => setBookingOpen(false)}
        />
      )}
    </div>
  );
}

"use client";

import React, { useState } from "react";
import { X, Calendar, CheckCircle2, Phone, User, BookOpen, Loader2, MessageSquare } from "lucide-react";
import { bookDemoLead } from "@/lib/api";

interface BatchOption {
  id: string;
  name: string;
  monthly_fee: number;
}

interface Props {
  batches: BatchOption[];
  onClose: () => void;
  subdomain?: string;
}

export default function DemoBookingModal({ batches, onClose, subdomain = "apex" }: Props) {
  const [studentName, setStudentName] = useState("");
  const [parentPhone, setParentPhone] = useState("");
  const [batchId, setBatchId] = useState(batches[0]?.id || "");
  const [demoDate, setDemoDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 2);
    return d.toISOString().split("T")[0];
  });
  const [loading, setLoading] = useState(false);
  const [successData, setSuccessData] = useState<any | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!studentName || !parentPhone) {
      alert("Please fill student name and parent mobile number");
      return;
    }

    try {
      setLoading(true);
      const res = await bookDemoLead({
        student_name: studentName,
        parent_phone: parentPhone,
        interested_batch_id: batchId,
        demo_date: demoDate,
        subdomain,
      });
      setSuccessData(res);
    } catch (err: any) {
      alert(`Booking failed: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
      <div 
        className="bg-slate-900 border border-slate-700/80 rounded-2xl w-full max-w-md overflow-hidden shadow-2xl text-slate-100"
        role="dialog"
        aria-modal="true"
        aria-label="Book Free Demo Class"
      >
        {/* Header */}
        <div className="bg-gradient-to-r from-emerald-950 via-teal-900 to-slate-900 p-5 border-b border-emerald-500/20 flex items-center justify-between">
          <div>
            <h3 className="font-bold text-white text-lg">Book 1-on-1 Free Demo</h3>
            <p className="text-xs text-emerald-300">Experience expert faculty & instant WhatsApp confirmations</p>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-lg hover:bg-white/10 text-slate-400 hover:text-white transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {successData ? (
          <div className="p-6 text-center space-y-4">
            <div className="w-16 h-16 rounded-full bg-emerald-500/20 border-2 border-emerald-500 text-emerald-400 flex items-center justify-center mx-auto animate-bounce">
              <CheckCircle2 className="w-10 h-10" />
            </div>
            <div>
              <h4 className="text-xl font-bold text-white">Demo Seat Reserved!</h4>
              <p className="text-sm text-emerald-300 mt-1">Confirmed for {successData.student_name}</p>
              <p className="text-xs text-slate-400 mt-2">
                Date: <strong className="text-slate-200">{successData.demo_date}</strong> • Batch: <strong className="text-slate-200">{successData.batch_name}</strong>
              </p>
            </div>

            {/* WhatsApp notification highlight card */}
            <div className="bg-emerald-950/60 border border-emerald-500/30 rounded-xl p-3.5 text-left text-xs text-emerald-200 flex items-start gap-2.5">
              <MessageSquare className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold text-emerald-300">WhatsApp Alert Dispatched</p>
                <p className="text-[11px] text-emerald-200/80 mt-0.5">
                  An instant Meta utility confirmation with venue location and faculty profile has been delivered to +91 {parentPhone}.
                </p>
              </div>
            </div>

            <button
              onClick={onClose}
              className="w-full py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-xl font-medium text-sm transition-colors mt-2"
            >
              Done & Close
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="p-6 space-y-4">
            <div>
              <label className="text-xs font-medium text-slate-300 block mb-1.5">Student Full Name</label>
              <div className="relative">
                <User className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                <input
                  type="text"
                  required
                  placeholder="e.g. Aryan Sharma"
                  value={studentName}
                  onChange={(e) => setStudentName(e.target.value)}
                  className="w-full bg-slate-800/80 border border-slate-700 rounded-xl pl-9 pr-3 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500"
                />
              </div>
            </div>

            <div>
              <label className="text-xs font-medium text-slate-300 block mb-1.5">Parent WhatsApp Mobile</label>
              <div className="relative">
                <Phone className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                <input
                  type="tel"
                  required
                  placeholder="10-digit mobile number"
                  value={parentPhone}
                  onChange={(e) => setParentPhone(e.target.value)}
                  className="w-full bg-slate-800/80 border border-slate-700 rounded-xl pl-9 pr-3 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500"
                />
              </div>
            </div>

            <div>
              <label className="text-xs font-medium text-slate-300 block mb-1.5">Target Academic Batch</label>
              <div className="relative">
                <BookOpen className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                <select
                  value={batchId}
                  onChange={(e) => setBatchId(e.target.value)}
                  className="w-full bg-slate-800/80 border border-slate-700 rounded-xl pl-9 pr-3 py-2.5 text-sm text-white focus:outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500"
                >
                  {batches.map((b) => (
                    <option key={b.id} value={b.id} className="bg-slate-900">
                      {b.name} (₹{b.monthly_fee}/mo)
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="text-xs font-medium text-slate-300 block mb-1.5">Preferred Demo Date</label>
              <div className="relative">
                <Calendar className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                <input
                  type="date"
                  value={demoDate}
                  onChange={(e) => setDemoDate(e.target.value)}
                  className="w-full bg-slate-800/80 border border-slate-700 rounded-xl pl-9 pr-3 py-2.5 text-sm text-white focus:outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full mt-3 py-3 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white rounded-xl font-semibold text-sm transition-all flex items-center justify-center gap-2 shadow-lg shadow-emerald-900/40"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Reserving Demo Seat...</span>
                </>
              ) : (
                <span>Confirm Free Demo (Instant WhatsApp Alert)</span>
              )}
            </button>
            <p className="text-[11px] text-slate-500 text-center">
              Zero registration fees. 100% money-back guarantee on full enrollment.
            </p>
          </form>
        )}
      </div>
    </div>
  );
}

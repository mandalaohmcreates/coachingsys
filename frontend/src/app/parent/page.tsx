"use client";

import React, { useState, useEffect } from "react";
import { 
  Users, Calendar, Clock, DollarSign, Download, CheckCircle2, 
  AlertTriangle, ShieldCheck, ArrowRight, ExternalLink, RefreshCw, FileText,
  HelpCircle, Eye, Bell, CheckCheck
} from "lucide-react";
import { 
  getParentOverview, getParentInvoices, requestParentAnswerSheet, API_BASE_URL,
  demoSwitchRole, getCurrentUserProfile, getSubdomain
} from "@/lib/api";
import UPIPaymentModal from "@/components/UPIPaymentModal";

export default function ParentPortal() {
  const [activeTab, setActiveTab] = useState<"overview" | "fees">("overview");
  const [overview, setOverview] = useState<any>(null);
  const [invoices, setInvoices] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedInvoice, setSelectedInvoice] = useState<any | null>(null);
  const [requestNotice, setRequestNotice] = useState<string | null>(null);

  const refreshData = async () => {
    try {
      setLoading(true);
      // Auto-authenticate as PARENT if current session is missing or set to another role
      const me = await getCurrentUserProfile().catch(() => null);
      if (!me || me.role !== "PARENT") {
        await demoSwitchRole("PARENT", getSubdomain()).catch(() => null);
      }

      const [over, invs] = await Promise.all([
        getParentOverview().catch(() => null),
        getParentInvoices().catch(() => []),
      ]);
      setOverview(over);
      setInvoices(invs);
    } catch (e) {
      console.error("Parent load error", e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    refreshData();
  }, []);

  const handleRequestSheet = async (assessmentId: string, testTitle: string) => {
    if (!overview?.child?.id) return;
    try {
      setRequestNotice(`Sending answer sheet request to faculty for ${testTitle}...`);
      const res = await requestParentAnswerSheet(assessmentId, overview.child.id, `Parent requested evaluated sheet for ${testTitle}`);
      setRequestNotice(res.message);
      refreshData();
      setTimeout(() => setRequestNotice(null), 6000);
    } catch (e: any) {
      setRequestNotice(`Request failed: ${e.message}`);
    }
  };

  const getFullReceiptUrl = (relativeUrl: string) => {
    if (!relativeUrl) return "#";
    if (relativeUrl.startsWith("http")) return relativeUrl;
    return `${API_BASE_URL}${relativeUrl}`;
  };

  const pendingInvoices = invoices.filter((i) => i.status !== "PAID");
  const paidInvoices = invoices.filter((i) => i.status === "PAID");

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 w-full">
      {/* Top Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between pb-6 border-b border-slate-800 gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
              Parent Portal
            </span>
            <span className="text-xs text-slate-400">
              Student: <strong className="text-white">{overview?.child?.full_name || "Aarav Gupta"}</strong>
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white mt-1">
            Child Overview &amp; Answer Sheets Hub
          </h1>
          <p className="text-xs sm:text-sm text-slate-400">
            Real-time anti-bunking attendance, evaluated answer sheets, and 1-click UPI fee payment.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={refreshData}
            className="p-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl transition-colors border border-slate-700"
            title="Refresh"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
          </button>
          {pendingInvoices.length > 0 && (
            <button
              onClick={() => setSelectedInvoice(pendingInvoices[0])}
              className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-semibold flex items-center gap-2 shadow-lg shadow-indigo-900/40 transition-all"
            >
              <DollarSign className="w-4 h-4" />
              <span>1-Click Pay Due (₹{pendingInvoices[0].amount_due.toLocaleString()})</span>
            </button>
          )}
        </div>
      </div>

      {requestNotice && (
        <div className="mt-4 p-3 bg-indigo-950/80 border border-indigo-500/40 rounded-xl text-xs text-indigo-200 flex items-center justify-between animate-in fade-in">
          <span>{requestNotice}</span>
          <button onClick={() => setRequestNotice(null)} className="text-indigo-400 hover:underline">
            Dismiss
          </button>
        </div>
      )}

      {/* Tabs */}
      <div className="flex items-center gap-2 mt-6 border-b border-slate-800 overflow-x-auto pb-px">
        {[
          { id: "overview", label: "9. Child Overview, Attendance & Answer Sheets" },
          { id: "fees", label: `10. Fees & Receipts Hub (${pendingInvoices.length} Due)` },
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id as any)}
            className={`px-4 py-2.5 text-xs font-semibold rounded-t-xl transition-all whitespace-nowrap border-b-2 ${
              activeTab === tab.id
                ? "border-indigo-500 text-indigo-400 bg-slate-900/80"
                : "border-transparent text-slate-400 hover:text-slate-200"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* TAB 1: SCREEN 9 - CHILD OVERVIEW DASHBOARD */}
      {activeTab === "overview" && (
        <div className="mt-6 space-y-6">
          {/* Quick Metrics Bar */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
              <span className="text-xs text-slate-400">Attendance Rate</span>
              <p className="text-2xl font-bold text-emerald-400 font-mono mt-1">
                {overview?.analytics?.attendance_pct || 94.2}%
              </p>
              <span className="text-[11px] text-slate-500">Live 30-Day Check-in</span>
            </div>
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
              <span className="text-xs text-slate-400">Overall Average Score</span>
              <p className="text-2xl font-bold text-indigo-400 font-mono mt-1">
                {overview?.analytics?.overall_average_pct || 82.5}%
              </p>
              <span className="text-[11px] text-slate-500">Across All Unit Tests</span>
            </div>
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
              <span className="text-xs text-slate-400">Enrolled Batches</span>
              <p className="text-base font-bold text-white mt-1 truncate">
                {overview?.child?.batches?.join(", ") || "Class 12 Physics"}
              </p>
              <span className="text-[11px] text-slate-500">Target IIT-JEE 2026</span>
            </div>
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
              <span className="text-xs text-slate-400">Academic Attention Flags</span>
              <div className="flex items-center gap-1.5 mt-1">
                {overview?.analytics?.at_risk_tests_count > 0 ? (
                  <span className="text-red-400 font-bold text-lg flex items-center gap-1">
                    <AlertTriangle className="w-4 h-4" />
                    {overview?.analytics?.at_risk_tests_count} Exam Flagged
                  </span>
                ) : (
                  <span className="text-emerald-400 font-bold text-lg flex items-center gap-1">
                    <CheckCircle2 className="w-4 h-4" />
                    Clean Record
                  </span>
                )}
              </div>
              <span className="text-[11px] text-slate-500">Auto-flagged if drop &gt;15%</span>
            </div>
          </div>

          {/* Live Attendance Calendar Heatmap */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-base font-bold text-white flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-emerald-400" />
                  <span>30-Day Anti-Bunking Attendance Log</span>
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Every absent check-in sends an instant WhatsApp alert to your registered mobile within 5 seconds.
                </p>
              </div>
              <div className="flex items-center gap-3 text-xs">
                <span className="flex items-center gap-1 text-emerald-400">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" /> Present
                </span>
                <span className="flex items-center gap-1 text-red-400">
                  <span className="w-2.5 h-2.5 rounded-full bg-red-500" /> Absent (Alerted)
                </span>
                <span className="flex items-center gap-1 text-amber-400">
                  <span className="w-2.5 h-2.5 rounded-full bg-amber-500" /> Late
                </span>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
              {(overview?.attendance_records || []).map((rec: any) => {
                const isPres = rec.status === "PRESENT";
                const isAbs = rec.status === "ABSENT";
                return (
                  <div
                    key={rec.id}
                    className={`p-3 rounded-xl border text-xs flex flex-col justify-between ${
                      isPres
                        ? "bg-emerald-950/20 border-emerald-500/30 text-emerald-200"
                        : isAbs
                        ? "bg-red-950/40 border-red-500/40 text-red-200"
                        : "bg-amber-950/20 border-amber-500/30 text-amber-200"
                    }`}
                  >
                    <div>
                      <span className="font-mono font-bold block">{rec.class_date}</span>
                      <span className="text-[10px] opacity-75">{rec.marked_at}</span>
                    </div>
                    <div className="mt-2 flex items-center justify-between">
                      <span className="font-bold uppercase text-[10px]">{rec.status}</span>
                      {rec.whatsapp_alert_sent && (
                        <span className="text-[9px] bg-red-500/30 text-red-200 px-1 py-0.5 rounded">
                          WhatsApp Sent
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Recent Test Scorecard & Teacher Feedback WITH ANSWER SHEET FEATURE */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-base font-bold text-white">
                  Academic Assessment Scorecards &amp; Answer Sheets
                </h3>
                <p className="text-xs text-slate-400">
                  Review test remarks, download model solutions, or view evaluated answer papers. If not uploaded, you can request it from the teacher directly.
                </p>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-800 text-slate-400 bg-slate-950/60">
                    <th className="py-2.5 px-3">Date</th>
                    <th className="py-2.5 px-3">Test Title</th>
                    <th className="py-2.5 px-3">Score</th>
                    <th className="py-2.5 px-3">Teacher Remarks</th>
                    <th className="py-2.5 px-3">Model Answer Key</th>
                    <th className="py-2.5 px-3">Child Answer Sheet</th>
                    <th className="py-2.5 px-3 text-right">Risk Engine</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {(overview?.recent_grades || []).map((g: any) => (
                    <tr key={g.assessment_id} className="hover:bg-slate-800/30">
                      <td className="py-2.5 px-3 font-mono text-slate-400">{g.exam_date}</td>
                      <td className="py-2.5 px-3 font-semibold text-white">
                        {g.title}
                        <span className="block text-[10px] text-slate-400">{g.batch_name}</span>
                      </td>
                      <td className="py-2.5 px-3 font-bold font-mono text-white">
                        {g.marks_obtained} / {g.max_marks} ({g.percentage}%)
                      </td>
                      <td className="py-2.5 px-3 text-slate-300">
                        {g.custom_grade || "Good concept clarity"}
                      </td>
                      {/* Model Solutions */}
                      <td className="py-2.5 px-3">
                        {g.answer_key_url ? (
                          <a
                            href={g.answer_key_url}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 text-[11px] text-teal-400 hover:text-teal-300 font-semibold"
                          >
                            <FileText className="w-3.5 h-3.5" />
                            <span>Model Solutions</span>
                          </a>
                        ) : (
                          <span className="text-[11px] text-slate-500">Not Uploaded</span>
                        )}
                      </td>
                      {/* Child's Evaluated Answer Sheet */}
                      <td className="py-2.5 px-3">
                        {g.student_answer_sheet_url ? (
                          <a
                            href={g.student_answer_sheet_url}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 px-2.5 py-1 bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-300 border border-emerald-500/40 rounded-lg text-[11px] font-semibold transition-colors"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>View Evaluated Sheet</span>
                          </a>
                        ) : g.request_status === "PENDING" ? (
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-300 bg-amber-500/10 px-2 py-0.5 rounded border border-amber-500/30">
                            <Clock className="w-3 h-3" />
                            Requested • Awaiting Teacher
                          </span>
                        ) : (
                          <button
                            onClick={() => handleRequestSheet(g.assessment_id, g.title)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 bg-indigo-600/20 hover:bg-indigo-600/30 text-indigo-300 border border-indigo-500/40 rounded-lg text-[11px] font-semibold transition-colors"
                          >
                            <Bell className="w-3 h-3" />
                            <span>Request Answer Sheet</span>
                          </button>
                        )}
                      </td>
                      {/* Risk Engine */}
                      <td className="py-2.5 px-3 text-right">
                        {g.risk_flag ? (
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-red-500/20 text-red-300 border border-red-500/40">
                            <AlertTriangle className="w-3 h-3" />
                            Drop &gt;15% Alert
                          </span>
                        ) : (
                          <span className="text-[10px] text-emerald-400">On Track</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: SCREEN 10 - FEES & RECEIPTS HUB */}
      {activeTab === "fees" && (
        <div className="mt-6 space-y-6">
          {/* Pending Invoices */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6">
            <h3 className="text-base font-bold text-white mb-2">Pending Tuition &amp; Digital SKU Dues</h3>
            <p className="text-xs text-slate-400 mb-4">
              Pay in 1 click using Google Pay, PhonePe, Paytm, or BHIM. Instant ReportLab tax receipt generated and sent via WhatsApp.
            </p>

            {pendingInvoices.length === 0 ? (
              <div className="p-8 text-center bg-slate-950/40 rounded-xl border border-slate-800 text-xs text-emerald-400">
                <CheckCircle2 className="w-8 h-8 mx-auto mb-2 opacity-80" />
                <p className="font-semibold text-sm">All fees are cleared!</p>
                <p className="text-slate-400 mt-1">Zero pending dues for this academic session.</p>
              </div>
            ) : (
              <div className="space-y-3">
                {pendingInvoices.map((inv) => (
                  <div
                    key={inv.id}
                    className="p-4 bg-slate-950/60 border border-slate-800 hover:border-indigo-500/40 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-all"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <h4 className="font-bold text-white text-sm">{inv.title}</h4>
                        <span className="text-[10px] font-semibold uppercase px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/30">
                          {inv.status}
                        </span>
                      </div>
                      <p className="text-xs text-slate-400 mt-1">
                        Due Date: <strong className="text-slate-300">{inv.due_date}</strong> • Student: {inv.student_name}
                      </p>
                    </div>

                    <div className="flex items-center gap-4">
                      <div className="text-right">
                        <span className="text-xs text-slate-400">Amount Due</span>
                        <p className="text-lg font-bold text-white font-mono">₹{inv.amount_due.toLocaleString()}</p>
                      </div>
                      <button
                        onClick={() => setSelectedInvoice(inv)}
                        className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-semibold flex items-center gap-1.5 shadow-lg shadow-emerald-900/40"
                      >
                        <DollarSign className="w-3.5 h-3.5" />
                        <span>1-Click Pay UPI</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Paid Invoices & Past Receipts */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6">
            <h3 className="text-base font-bold text-white mb-4">Official Receipts Archive</h3>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-800 text-slate-400 bg-slate-950/60">
                    <th className="py-2.5 px-3">Receipt Particulars</th>
                    <th className="py-2.5 px-3">Amount Paid</th>
                    <th className="py-2.5 px-3">Payment Mode</th>
                    <th className="py-2.5 px-3">Status</th>
                    <th className="py-2.5 px-3 text-right">Official PDF Receipt</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {paidInvoices.map((inv) => (
                    <tr key={inv.id} className="hover:bg-slate-800/30">
                      <td className="py-2.5 px-3 font-semibold text-white">
                        {inv.title}
                        <span className="block text-[10px] text-slate-400">Due Date: {inv.due_date}</span>
                      </td>
                      <td className="py-2.5 px-3 font-mono font-bold text-emerald-400">
                        ₹{inv.amount_paid.toLocaleString()}
                      </td>
                      <td className="py-2.5 px-3 text-slate-300 font-mono">
                        UPI Direct / Razorpay
                      </td>
                      <td className="py-2.5 px-3">
                        <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                          CLEARED
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        {inv.receipt_pdf_url ? (
                          <a
                            href={getFullReceiptUrl(inv.receipt_pdf_url)}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 px-3 py-1 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-lg text-xs font-medium border border-slate-700 transition-colors"
                          >
                            <Download className="w-3.5 h-3.5 text-emerald-400" />
                            <span>Download PDF</span>
                          </a>
                        ) : (
                          <span className="text-slate-500 text-[10px]">Processing Receipt</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* UPI Payment Modal */}
      {selectedInvoice && (
        <UPIPaymentModal
          invoice={selectedInvoice}
          onClose={() => setSelectedInvoice(null)}
          onPaymentSuccess={refreshData}
        />
      )}
    </div>
  );
}

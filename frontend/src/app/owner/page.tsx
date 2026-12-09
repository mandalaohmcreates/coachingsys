"use client";

import React, { useState, useEffect } from "react";
import { 
  DollarSign, TrendingUp, TrendingDown, Users, BookOpen, AlertCircle,
  Plus, CheckCircle2, Send, ShieldAlert, Sparkles, Building, Video,
  FileSpreadsheet, ArrowUpRight, ArrowDownRight, RefreshCw, UserCheck,
  Camera, Eye, Activity, ShieldCheck, Check, X, AlertTriangle, MonitorPlay,
  Grid, Radio, Shield, AlertOctagon, Clock, UserX
} from "lucide-react";
import { 
  getPOSSummary, getDigitalSKUs, createDigitalSKU, getTeachers, 
  updateTeacherSalary, toggleSoloEducator, getBatches, createBatch,
  getExpenses, addExpense, sendBulkReminders, getLeadsPipeline, 
  convertLeadToStudent, demoSwitchRole, getCurrentUserProfile, getSubdomain,
  getAICameras, getAISessions, getAISessionSeats, getAIEvents, reviewAIEvent
} from "@/lib/api";

export default function OwnerPortal() {
  const [activeTab, setActiveTab] = useState<"pos" | "storefront" | "staff" | "leads" | "cctv">("pos");
  const [summary, setSummary] = useState<any>(null);
  const [skus, setSKUs] = useState<any[]>([]);
  const [teachers, setTeachers] = useState<any[]>([]);
  const [batches, setBatches] = useState<any[]>([]);
  const [expenses, setExpenses] = useState<any[]>([]);
  const [leads, setLeads] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [bulkReminderStatus, setBulkReminderStatus] = useState<string | null>(null);

  // AI CCTV Proctoring State
  const [aiCameras, setAiCameras] = useState<any[]>([]);
  const [aiSessions, setAiSessions] = useState<any[]>([]);
  const [selectedSessionId, setSelectedSessionId] = useState<string>("");
  const [aiSeats, setAiSeats] = useState<any[]>([]);
  const [aiEvents, setAiEvents] = useState<any[]>([]);
  const [selectedSeat, setSelectedSeat] = useState<any>(null);
  const [cctvLoading, setCctvLoading] = useState(false);
  const [selectedCameraFilter, setSelectedCameraFilter] = useState<string>("ALL");
  const [reviewingEventId, setReviewingEventId] = useState<string | null>(null);
  const [cctvAlertNotice, setCctvAlertNotice] = useState<string | null>(null);

  // New SKU modal
  const [skuModalOpen, setSkuModalOpen] = useState(false);
  const [newSkuTitle, setNewSkuTitle] = useState("");
  const [newSkuType, setNewSkuType] = useState("RECORDED_COURSE");
  const [newSkuPrice, setNewSkuPrice] = useState(1999);

  // New Batch modal
  const [batchModalOpen, setBatchModalOpen] = useState(false);
  const [newBatchName, setNewBatchName] = useState("");
  const [newBatchFee, setNewBatchFee] = useState(4000);
  const [newBatchCron, setNewBatchCron] = useState("Mon-Fri 08:00 AM - 10:00 AM");

  // New Expense modal
  const [expenseModalOpen, setExpenseModalOpen] = useState(false);
  const [newExpCat, setNewExpCat] = useState("RENT");
  const [newExpAmount, setNewExpAmount] = useState(15000);
  const [newExpNotes, setNewExpNotes] = useState("");

  const loadCCTVData = async () => {
    try {
      setCctvLoading(true);
      const [cams, sesss, evts] = await Promise.all([
        getAICameras().catch(() => []),
        getAISessions().catch(() => []),
        getAIEvents().catch(() => []),
      ]);
      setAiCameras(cams);
      setAiSessions(sesss);
      setAiEvents(evts);
      if (sesss.length > 0) {
        const targetId = selectedSessionId || sesss[0].id;
        setSelectedSessionId(targetId);
        const seatData = await getAISessionSeats(targetId).catch(() => null);
        if (seatData?.seats) setAiSeats(seatData.seats);
      }
    } catch (err) {
      console.error("CCTV load error", err);
    } finally {
      setCctvLoading(false);
    }
  };

  const handleSelectSession = async (sessId: string) => {
    setSelectedSessionId(sessId);
    try {
      const seatData = await getAISessionSeats(sessId).catch(() => null);
      if (seatData?.seats) setAiSeats(seatData.seats);
    } catch (err) {
      console.error("Seat load error", err);
    }
  };

  const handleReviewAction = async (eventId: string, status: "VERIFIED_INCIDENT" | "DISMISSED") => {
    try {
      setReviewingEventId(eventId);
      await reviewAIEvent(eventId, { review_status: status });
      setAiEvents((prev) =>
        prev.map((e) => (e.id === eventId ? { ...e, review_status: status } : e))
      );
      setCctvAlertNotice(`Incident successfully marked as ${status === "VERIFIED_INCIDENT" ? "Verified Malpractice" : "Dismissed (False Alarm)"}`);
      setTimeout(() => setCctvAlertNotice(null), 4000);
    } catch (err: any) {
      alert(`Review error: ${err.message}`);
    } finally {
      setReviewingEventId(null);
    }
  };

  const refreshAll = async () => {
    try {
      setLoading(true);
      // Auto-authenticate as OWNER if current session is missing or set to another role
      const me = await getCurrentUserProfile().catch(() => null);
      if (!me || me.role !== "OWNER") {
        await demoSwitchRole("OWNER", getSubdomain()).catch(() => null);
      }

      const [posData, skusData, teachersData, batchesData, expData, leadsData] = await Promise.all([
        getPOSSummary().catch((err) => {
          console.error("Owner POS summary error:", err);
          return null;
        }),
        getDigitalSKUs().catch(() => []),
        getTeachers().catch(() => []),
        getBatches().catch(() => []),
        getExpenses().catch(() => []),
        getLeadsPipeline().catch(() => []),
      ]);

      if (posData) setSummary(posData);
      setSKUs(skusData);
      setTeachers(teachersData);
      setBatches(batchesData);
      setExpenses(expData);
      setLeads(leadsData);
    } catch (e) {
      console.error("Owner load error", e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    refreshAll();
  }, []);

  useEffect(() => {
    if (activeTab === "cctv") {
      loadCCTVData();
    }
  }, [activeTab]);

  const handleBulkReminders = async () => {
    try {
      setBulkReminderStatus("Queuing bulk WhatsApp fee reminders via Meta API...");
      const res = await sendBulkReminders();
      setBulkReminderStatus(res.message);
      setTimeout(() => setBulkReminderStatus(null), 6000);
    } catch (e: any) {
      setBulkReminderStatus(`Failed: ${e.message}`);
    }
  };

  const handleToggleSolo = async (currentVal: boolean) => {
    try {
      await toggleSoloEducator(!currentVal);
      refreshAll();
    } catch (e: any) {
      alert(e.message);
    }
  };

  const handleCreateSKU = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await createDigitalSKU({
        title: newSkuTitle,
        type: newSkuType,
        price: newSkuPrice,
      });
      setSkuModalOpen(false);
      setNewSkuTitle("");
      refreshAll();
    } catch (e: any) {
      alert(e.message);
    }
  };

  const handleCreateBatch = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await createBatch({
        name: newBatchName,
        monthly_fee: newBatchFee,
        schedule_cron: newBatchCron,
      });
      setBatchModalOpen(false);
      setNewBatchName("");
      refreshAll();
    } catch (e: any) {
      alert(e.message);
    }
  };

  const handleAddExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await addExpense({
        category: newExpCat,
        amount: newExpAmount,
        notes: newExpNotes,
      });
      setExpenseModalOpen(false);
      setNewExpNotes("");
      refreshAll();
    } catch (e: any) {
      alert(e.message);
    }
  };

  const handleConvertLead = async (leadId: string) => {
    try {
      const res = await convertLeadToStudent(leadId);
      alert(res.message);
      refreshAll();
    } catch (e: any) {
      alert(e.message);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 w-full">
      {/* Top Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between pb-6 border-b border-slate-800 gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
              Coaching Owner Portal
            </span>
            {summary?.owner_is_teacher && (
              <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/30">
                Solo-Educator Active
              </span>
            )}
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white mt-1">
            POS Financial Command Center
          </h1>
          <p className="text-xs sm:text-sm text-slate-400">
            Real-time P&L, Digital SKU sales, payroll ledger, and automated fee recovery.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={refreshAll}
            className="p-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl transition-colors border border-slate-700"
            title="Refresh Data"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
          </button>
          <button
            onClick={handleBulkReminders}
            className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-semibold flex items-center gap-2 shadow-lg shadow-emerald-900/30 transition-all"
          >
            <Send className="w-3.5 h-3.5" />
            <span>1-Click Bulk Reminders</span>
          </button>
        </div>
      </div>

      {bulkReminderStatus && (
        <div className="mt-4 p-3 bg-emerald-950/80 border border-emerald-500/40 rounded-xl text-xs text-emerald-200 flex items-center justify-between animate-in fade-in">
          <span>{bulkReminderStatus}</span>
          <button onClick={() => setBulkReminderStatus(null)} className="text-emerald-400 hover:underline">
            Dismiss
          </button>
        </div>
      )}

      {!loading && !summary && (
        <div className="mt-4 p-4 bg-amber-500/10 border border-amber-500/30 rounded-xl text-amber-300 text-xs flex items-center justify-between">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-amber-400 shrink-0" />
            <span>Unable to load Owner POS data. Please ensure the Owner role is active.</span>
          </div>
          <button 
            onClick={async () => { 
              await demoSwitchRole("OWNER", getSubdomain()); 
              refreshAll(); 
            }} 
            className="px-3 py-1 bg-amber-600 hover:bg-amber-500 text-white rounded font-medium transition-colors"
          >
            Authenticate as Owner & Retry
          </button>
        </div>
      )}

      {/* Tabs Navigation (12 Screens: Screen 2, 3, 4, 5, 6) */}
      <div className="flex items-center gap-2 mt-6 border-b border-slate-800 overflow-x-auto pb-px">
        {[
          { id: "pos", label: "2. POS Financials & P&L" },
          { id: "storefront", label: "3. Digital Storefront Manager" },
          { id: "staff", label: "4. Staff & Batch Manager" },
          { id: "leads", label: "5. Lead & Admission Pipeline" },
          { id: "cctv", label: "6. 📹 AI CCTV Proctoring & Incidents" },
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id as any)}
            className={`px-4 py-2.5 text-xs font-semibold rounded-t-xl transition-all whitespace-nowrap border-b-2 ${
              activeTab === tab.id
                ? "border-emerald-500 text-emerald-400 bg-slate-900/80"
                : "border-transparent text-slate-400 hover:text-slate-200"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* TAB 1: SCREEN 2 - POS FINANCIAL COMMAND CENTER */}
      {activeTab === "pos" && (
        <div className="mt-6 space-y-6">
          {/* True-Profit POS Card (Core Differentiation Formula) */}
          <div className="bg-gradient-to-br from-slate-900 via-slate-900 to-emerald-950/60 border border-emerald-500/30 rounded-2xl p-6 shadow-xl relative overflow-hidden">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
              <div>
                <span className="text-[11px] font-mono tracking-wider uppercase text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded border border-emerald-500/20">
                  Formula: Net Profit = (Fees + SKU Sales) - (Rent + Teacher Payroll)
                </span>
                <h2 className="text-3xl sm:text-4xl font-extrabold text-white mt-2 font-mono">
                  {summary ? (
                    summary.net_profit >= 0 ? (
                      <span className="text-emerald-400">₹{summary.net_profit.toLocaleString()}</span>
                    ) : (
                      <span className="text-red-400">-₹{Math.abs(summary.net_profit).toLocaleString()}</span>
                    )
                  ) : (
                    "Loading..."
                  )}
                </h2>
                <p className="text-xs text-slate-300 mt-1">
                  Net Institute Operating Cashflow this month
                </p>
                {summary?.solo_educator_note && (
                  <p className="text-xs text-amber-300 font-medium mt-1">
                    ⚡ {summary.solo_educator_note}
                  </p>
                )}
              </div>

              {/* Progress & Collection Rate */}
              <div className="lg:w-80 bg-slate-950/70 p-4 rounded-xl border border-slate-800">
                <div className="flex justify-between text-xs mb-1.5">
                  <span className="text-slate-400">Tuition Collection Rate</span>
                  <span className="font-bold text-emerald-400">{summary?.breakdown?.collection_rate_pct || 0}%</span>
                </div>
                <div className="w-full h-2.5 bg-slate-800 rounded-full overflow-hidden">
                  <div 
                    className="h-full bg-emerald-500 rounded-full transition-all"
                    style={{ width: `${Math.min(100, summary?.breakdown?.collection_rate_pct || 0)}%` }}
                  />
                </div>
                <div className="flex justify-between text-[11px] text-slate-400 mt-2">
                  <span>Collected: ₹{summary?.breakdown?.collected_tuition_fees?.toLocaleString()}</span>
                  <span>Pending: ₹{summary?.breakdown?.pending_fees?.toLocaleString()}</span>
                </div>
              </div>
            </div>

            {/* 4 Inflow / Outflow KPI Mini-Cards */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3.5 mt-6 pt-6 border-t border-slate-800/80">
              <div className="bg-slate-950/50 p-3.5 rounded-xl border border-slate-800">
                <span className="text-xs text-slate-400">Collected Tuition Fees</span>
                <p className="text-lg font-bold text-emerald-400 mt-1">
                  ₹{summary?.breakdown?.collected_tuition_fees?.toLocaleString() || "0"}
                </p>
              </div>
              <div className="bg-slate-950/50 p-3.5 rounded-xl border border-slate-800">
                <span className="text-xs text-slate-400">Digital SKU Sales</span>
                <p className="text-lg font-bold text-teal-400 mt-1">
                  ₹{summary?.breakdown?.digital_sku_sales?.toLocaleString() || "0"}
                </p>
              </div>
              <div className="bg-slate-950/50 p-3.5 rounded-xl border border-slate-800">
                <span className="text-xs text-slate-400">Institute Rent</span>
                <p className="text-lg font-bold text-red-400 mt-1">
                  ₹{summary?.breakdown?.institute_rent?.toLocaleString() || "0"}
                </p>
              </div>
              <div className="bg-slate-950/50 p-3.5 rounded-xl border border-slate-800">
                <span className="text-xs text-slate-400">Disbursed Teacher Payroll</span>
                <p className="text-lg font-bold text-amber-400 mt-1">
                  ₹{summary?.breakdown?.teacher_payouts_disbursed?.toLocaleString() || "0"}
                </p>
              </div>
            </div>
          </div>

          {/* Expenses & Ledger Section */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-base font-bold text-white">Expense & Disbursements Ledger</h3>
                <p className="text-xs text-slate-400">Rent, Faculty Payroll, Utilities</p>
              </div>
              <button
                onClick={() => setExpenseModalOpen(true)}
                className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-lg text-xs font-semibold flex items-center gap-1.5 border border-slate-700"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Log Expense</span>
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-800 text-slate-400">
                    <th className="py-2.5 px-3">Date</th>
                    <th className="py-2.5 px-3">Category</th>
                    <th className="py-2.5 px-3">Recipient / Details</th>
                    <th className="py-2.5 px-3 text-right">Amount (INR)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {expenses.map((exp) => (
                    <tr key={exp.id} className="hover:bg-slate-800/40">
                      <td className="py-2.5 px-3 font-mono text-slate-300">{exp.expense_date}</td>
                      <td className="py-2.5 px-3">
                        <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-slate-800 text-slate-300">
                          {exp.category}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-slate-300">
                        {exp.recipient_teacher_name || exp.notes || "Institute Operating Cost"}
                      </td>
                      <td className="py-2.5 px-3 text-right font-bold font-mono text-red-400">
                        -₹{exp.amount.toLocaleString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: SCREEN 3 - DIGITAL STOREFRONT MANAGER */}
      {activeTab === "storefront" && (
        <div className="mt-6 space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-lg font-bold text-white">Digital Storefront SKUs</h3>
              <p className="text-xs text-slate-400">Recorded Courses, Test Series & Study PDFs</p>
            </div>
            <button
              onClick={() => setSkuModalOpen(true)}
              className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-semibold flex items-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Create New SKU</span>
            </button>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {skus.map((sku) => (
              <div key={sku.id} className="bg-slate-900 border border-slate-800 rounded-2xl p-5 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-[10px] font-mono font-semibold px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                      {sku.type}
                    </span>
                    <span className="text-base font-bold text-white font-mono">
                      ₹{sku.price.toLocaleString()}
                    </span>
                  </div>
                  <h4 className="font-bold text-white text-sm">{sku.title}</h4>
                  <p className="text-xs text-slate-400 mt-2 font-mono truncate">
                    S3 Key: {sku.s3_resource_key}
                  </p>
                </div>

                <div className="mt-5 pt-3 border-t border-slate-800 flex items-center justify-between text-xs">
                  <span className="text-slate-400">Sales: {sku.sales_count} units</span>
                  <span className="text-emerald-400 font-bold font-mono">
                    Total: ₹{sku.total_earned?.toLocaleString() || "0"}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 3: SCREEN 4 - STAFF & BATCH MANAGER */}
      {activeTab === "staff" && (
        <div className="mt-6 space-y-6">
          {/* Solo Educator Mode Switcher */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h4 className="text-base font-bold text-white">Solo-Educator Mode</h4>
              <p className="text-xs text-slate-400">
                Toggle if you are the teacher yourself. When enabled, teacher payout defaults to ₹0 and consolidates full profits to you.
              </p>
            </div>
            <button
              onClick={() => handleToggleSolo(summary?.owner_is_teacher || false)}
              className={`px-4 py-2 rounded-xl text-xs font-semibold transition-all ${
                summary?.owner_is_teacher
                  ? "bg-amber-600 hover:bg-amber-500 text-white"
                  : "bg-slate-800 hover:bg-slate-700 text-slate-300"
              }`}
            >
              {summary?.owner_is_teacher ? "Disable Solo Educator" : "Enable Solo Educator Mode"}
            </button>
          </div>

          {/* Teacher Roster */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6">
            <h4 className="text-base font-bold text-white mb-4">Faculty & Monthly Payroll</h4>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-800 text-slate-400">
                    <th className="py-2.5 px-3">Teacher Name</th>
                    <th className="py-2.5 px-3">Phone</th>
                    <th className="py-2.5 px-3">Assigned Batches</th>
                    <th className="py-2.5 px-3 text-right">Monthly Salary (INR)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {teachers.map((t) => (
                    <tr key={t.id} className="hover:bg-slate-800/40">
                      <td className="py-2.5 px-3 font-semibold text-white">{t.full_name}</td>
                      <td className="py-2.5 px-3 text-slate-300 font-mono">+91 {t.phone}</td>
                      <td className="py-2.5 px-3 text-slate-400">{t.batches_count} Batches</td>
                      <td className="py-2.5 px-3 text-right font-mono font-bold text-slate-200">
                        ₹{t.monthly_salary.toLocaleString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Batches & Capacities */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h4 className="text-base font-bold text-white">Active Academic Batches</h4>
                <p className="text-xs text-slate-400">Batch schedules, pricing & capacities</p>
              </div>
              <button
                onClick={() => setBatchModalOpen(true)}
                className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-xs font-semibold flex items-center gap-1.5"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Batch</span>
              </button>
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              {batches.map((b) => (
                <div key={b.id} className="p-4 bg-slate-950/60 border border-slate-800 rounded-xl">
                  <div className="flex items-start justify-between">
                    <div>
                      <h5 className="font-bold text-white text-sm">{b.name}</h5>
                      <p className="text-xs text-slate-400 mt-1">{b.schedule_cron}</p>
                      <p className="text-xs text-slate-400 mt-0.5">Teacher: {b.teacher_name}</p>
                    </div>
                    <span className="text-xs font-bold text-emerald-400 font-mono bg-emerald-500/10 px-2 py-0.5 rounded">
                      ₹{b.monthly_fee}/mo
                    </span>
                  </div>
                  <div className="mt-3 pt-2 border-t border-slate-800 text-[11px] text-slate-400">
                    Enrolled: {b.enrolled_students_count} students
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: SCREEN 5 - LEAD & ADMISSION PIPELINE */}
      {activeTab === "leads" && (
        <div className="mt-6 space-y-6">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-base font-bold text-white">Demo Leads & Admission Funnel</h3>
                <p className="text-xs text-slate-400">
                  1-Click Convert creates student user, links parent, enrolls in batch and creates fee invoice.
                </p>
              </div>
              <span className="text-xs text-emerald-400 bg-emerald-500/10 px-2.5 py-1 rounded-lg border border-emerald-500/20 font-medium">
                {leads.filter(l => !l.converted_to_student).length} Active Enquiries
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-800 text-slate-400">
                    <th className="py-2.5 px-3">Student Name</th>
                    <th className="py-2.5 px-3">Parent WhatsApp</th>
                    <th className="py-2.5 px-3">Target Batch</th>
                    <th className="py-2.5 px-3">Demo Date</th>
                    <th className="py-2.5 px-3">Status</th>
                    <th className="py-2.5 px-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {leads.map((lead) => (
                    <tr key={lead.id} className="hover:bg-slate-800/40">
                      <td className="py-2.5 px-3 font-semibold text-white">{lead.student_name}</td>
                      <td className="py-2.5 px-3 text-slate-300 font-mono">+91 {lead.parent_phone}</td>
                      <td className="py-2.5 px-3 text-slate-300">{lead.batch_name}</td>
                      <td className="py-2.5 px-3 text-slate-400 font-mono">{lead.demo_date}</td>
                      <td className="py-2.5 px-3">
                        {lead.converted_to_student ? (
                          <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                            Enrolled
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-amber-500/20 text-amber-300 border border-amber-500/30">
                            Demo Scheduled
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        {!lead.converted_to_student && (
                          <button
                            onClick={() => handleConvertLead(lead.id)}
                            className="px-3 py-1 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-[11px] font-semibold transition-colors"
                          >
                            1-Click Convert
                          </button>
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

      {/* TAB 5: SCREEN 6 - AI CCTV PROCTORING & INCIDENT COMMAND CENTER */}
      {activeTab === "cctv" && (
        <div className="mt-6 space-y-6 animate-in fade-in">
          {/* Top Control Bar & Live Status */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-lg flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-3">
              <div className="p-2.5 bg-rose-500/10 border border-rose-500/20 rounded-xl text-rose-400">
                <Camera className="w-5 h-5" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-base font-bold text-white">AI CCTV Proctoring Command Center</h3>
                  <span className="flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">
                    <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                    Live 2.0 FPS Stream
                  </span>
                </div>
                <p className="text-xs text-slate-400 mt-0.5">
                  Multi-camera RTSP ingestion • MediaPipe 3D Head Pose • Temporal Cheating Verification
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              {/* Examination Hall Selector */}
              <div className="flex items-center gap-2 bg-slate-800 border border-slate-700 rounded-xl px-3 py-1.5">
                <Building className="w-4 h-4 text-slate-400" />
                <select
                  value={selectedSessionId}
                  onChange={(e) => handleSelectSession(e.target.value)}
                  className="bg-transparent text-xs text-white font-medium focus:outline-none cursor-pointer"
                >
                  {aiSessions.map((s) => (
                    <option key={s.id} value={s.id} className="bg-slate-800 text-white">
                      {s.title} ({s.hall_name})
                    </option>
                  ))}
                  {aiSessions.length === 0 && (
                    <option value="" className="bg-slate-800 text-slate-400">
                      No Active Exam Session
                    </option>
                  )}
                </select>
              </div>

              {/* Camera Filter */}
              <div className="flex items-center gap-1 bg-slate-800 border border-slate-700 rounded-xl p-1 text-xs">
                {["ALL", "Zone A1", "Zone A2", "Zone A3"].map((filter) => (
                  <button
                    key={filter}
                    onClick={() => setSelectedCameraFilter(filter)}
                    className={`px-2.5 py-1 rounded-lg font-medium transition-colors ${
                      selectedCameraFilter === filter
                        ? "bg-rose-600 text-white"
                        : "text-slate-400 hover:text-white"
                    }`}
                  >
                    {filter}
                  </button>
                ))}
              </div>

              <button
                onClick={loadCCTVData}
                disabled={cctvLoading}
                className="p-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl border border-slate-700 transition-colors"
                title="Refresh Stream Feeds"
              >
                <RefreshCw className={`w-4 h-4 ${cctvLoading ? "animate-spin text-rose-400" : ""}`} />
              </button>
            </div>
          </div>

          {cctvAlertNotice && (
            <div className="p-3 bg-emerald-950/80 border border-emerald-500/40 rounded-xl text-xs text-emerald-200 flex items-center justify-between animate-in fade-in">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>{cctvAlertNotice}</span>
              </div>
              <button onClick={() => setCctvAlertNotice(null)} className="text-emerald-400 hover:underline">
                Dismiss
              </button>
            </div>
          )}

          {/* SECTION 1: LIVE RTSP CAMERA GRID */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400 flex items-center gap-2">
                <Radio className="w-4 h-4 text-rose-400" />
                Live Examination Hall CCTV Feeds ({aiCameras.length} Active Streams)
              </h4>
              <span className="text-[11px] font-mono text-slate-500">
                Protocols: RTSP / H.264 • Auto-Reconnect: Active • Buffer Latency: 142ms
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {aiCameras
                .filter((cam) =>
                  selectedCameraFilter === "ALL"
                    ? true
                    : cam.hall_zone.includes(selectedCameraFilter)
                )
                .map((cam, idx) => (
                  <div
                    key={cam.id}
                    className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden shadow-xl flex flex-col group hover:border-slate-700 transition-all"
                  >
                    {/* Camera Header */}
                    <div className="px-4 py-2.5 bg-slate-950/80 border-b border-slate-800/80 flex items-center justify-between text-xs">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-white">{cam.name}</span>
                        <span className="px-2 py-0.5 rounded text-[10px] font-medium bg-slate-800 text-slate-300 border border-slate-700">
                          {cam.hall_zone}
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping" />
                          ONLINE (2.0 FPS)
                        </span>
                      </div>
                    </div>

                    {/* Camera HUD Simulation Canvas */}
                    <div className="relative aspect-video bg-black flex items-center justify-center overflow-hidden">
                      {/* Grid background & vignette */}
                      <div className="absolute inset-0 opacity-20 bg-[radial-gradient(#38bdf8_1px,transparent_1px)] [background-size:16px_16px]" />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-black/60" />

                      {/* Top Overlay */}
                      <div className="absolute top-2 left-3 right-3 flex items-center justify-between text-[10px] font-mono text-slate-300 z-10">
                        <div className="flex items-center gap-2">
                          <span className="flex items-center gap-1 text-rose-400 font-bold bg-rose-950/70 px-1.5 py-0.5 rounded border border-rose-800/50">
                            <span className="w-1.5 h-1.5 rounded-full bg-rose-500 animate-pulse" />
                            LIVE
                          </span>
                          <span>CAM_{String(idx + 1).padStart(2, "0")}</span>
                          <span className="text-slate-400">1080p @ 30Hz IN</span>
                        </div>
                        <div className="flex items-center gap-2 text-slate-400">
                          <span>AI: YOLO11 + FaceMesh</span>
                          <span className="text-emerald-400 font-semibold">&lt;145ms</span>
                        </div>
                      </div>

                      {/* Center Graphical Simulation Desks */}
                      <div className="relative w-4/5 h-3/5 border border-dashed border-slate-700/60 rounded-xl flex items-center justify-around p-2">
                        {/* Desk 1 Representation */}
                        <div className="relative flex flex-col items-center">
                          <div className="w-12 h-12 rounded-full border-2 border-emerald-500/60 bg-emerald-950/40 flex items-center justify-center text-[10px] font-mono text-emerald-300">
                            Seat {idx * 4 + 1}
                          </div>
                          <span className="text-[9px] text-emerald-400 mt-1 font-mono">Attentive</span>
                        </div>

                        {/* Desk 2 Representation with Cheating Indicator if active */}
                        <div className="relative flex flex-col items-center">
                          {idx === 0 ? (
                            <div className="relative">
                              <div className="w-12 h-12 rounded-full border-2 border-rose-500 bg-rose-950/60 flex items-center justify-center text-[10px] font-mono text-rose-300 animate-pulse">
                                Seat 3
                              </div>
                              <span className="absolute -top-3 -right-6 px-1.5 py-0.5 bg-rose-600 text-white text-[8px] font-bold rounded shadow-lg">
                                PHONE 94%
                              </span>
                            </div>
                          ) : (
                            <div className="w-12 h-12 rounded-full border-2 border-emerald-500/60 bg-emerald-950/40 flex items-center justify-center text-[10px] font-mono text-emerald-300">
                              Seat {idx * 4 + 2}
                            </div>
                          )}
                          <span className={`text-[9px] mt-1 font-mono ${idx === 0 ? "text-rose-400 font-bold" : "text-emerald-400"}`}>
                            {idx === 0 ? "Malpractice Alert" : "Normal"}
                          </span>
                        </div>

                        {/* Desk 3 Representation */}
                        <div className="relative flex flex-col items-center">
                          <div className="w-12 h-12 rounded-full border-2 border-emerald-500/60 bg-emerald-950/40 flex items-center justify-center text-[10px] font-mono text-emerald-300">
                            Seat {idx * 4 + 3}
                          </div>
                          <span className="text-[9px] text-emerald-400 mt-1 font-mono">Attentive</span>
                        </div>
                      </div>

                      {/* Bottom Overlay */}
                      <div className="absolute bottom-2 left-3 right-3 flex items-center justify-between text-[10px] font-mono text-slate-400 z-10">
                        <span className="truncate max-w-[220px] text-slate-400">{cam.stream_url}</span>
                        <div className="flex items-center gap-1.5 text-emerald-400">
                          <ShieldCheck className="w-3.5 h-3.5" />
                          <span>ByteTrack ID Lock: 3 Tracks</span>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
            </div>
          </div>

          {/* SECTION 2: STUDENT SEAT MAPPING & REAL-TIME INCIDENT FEED */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Student Seat Matrix (5 cols) */}
            <div className="lg:col-span-5 bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-lg flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-3">
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400 flex items-center gap-2">
                    <Grid className="w-4 h-4 text-indigo-400" />
                    Examination Hall Seating Map (12 Desks)
                  </h4>
                  <span className="text-[11px] text-slate-400 font-mono">
                    Hall A Layout
                  </span>
                </div>
                <p className="text-xs text-slate-400 mb-4">
                  Real-time desk telemetry color-coded by behavioral anomaly engine. Click any desk to inspect candidate telemetry.
                </p>

                {/* Desk Matrix 4x3 */}
                <div className="grid grid-cols-4 gap-2.5">
                  {aiSeats.map((seat) => {
                    const isSuspicious = seat.status === "SUSPICIOUS";
                    const isAbsent = seat.status === "ABSENT";
                    const isSelected = selectedSeat?.seat_code === seat.seat_code;

                    return (
                      <button
                        key={seat.seat_code}
                        onClick={() => setSelectedSeat(seat)}
                        className={`p-3 rounded-xl border text-center transition-all flex flex-col items-center justify-center ${
                          isSelected
                            ? "ring-2 ring-white border-white scale-105"
                            : ""
                        } ${
                          isSuspicious
                            ? "bg-rose-950/60 border-rose-500/80 text-rose-300 hover:bg-rose-900/60"
                            : isAbsent
                            ? "bg-slate-800/80 border-slate-700 text-slate-400 hover:bg-slate-700/80"
                            : "bg-emerald-950/30 border-emerald-500/40 text-emerald-300 hover:bg-emerald-900/40"
                        }`}
                      >
                        <span className="text-[11px] font-mono font-bold">{seat.seat_code}</span>
                        <span className="text-[9px] truncate max-w-full text-slate-300 mt-0.5">
                          {seat.student_name}
                        </span>
                        <div className="mt-1">
                          {isSuspicious ? (
                            <span className="inline-block px-1.5 py-0.5 rounded text-[8px] font-bold bg-rose-500 text-white">
                              ALERT ({seat.incidents_count})
                            </span>
                          ) : isAbsent ? (
                            <span className="inline-block px-1.5 py-0.5 rounded text-[8px] bg-slate-700 text-slate-300">
                              ABSENT
                            </span>
                          ) : (
                            <span className="inline-block px-1.5 py-0.5 rounded text-[8px] bg-emerald-500/20 text-emerald-400">
                              NORMAL
                            </span>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Selected Desk Telemetry Detail */}
              {selectedSeat ? (
                <div className="mt-4 p-3.5 bg-slate-950 border border-slate-800 rounded-xl text-xs space-y-2">
                  <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                    <span className="font-bold text-white flex items-center gap-1.5">
                      <Eye className="w-3.5 h-3.5 text-indigo-400" />
                      {selectedSeat.seat_code} — {selectedSeat.student_name}
                    </span>
                    <span className={`px-2 py-0.5 rounded text-[10px] font-semibold ${
                      selectedSeat.status === "SUSPICIOUS"
                        ? "bg-rose-500/20 text-rose-300 border border-rose-500/30"
                        : "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30"
                    }`}>
                      {selectedSeat.status}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-[11px] text-slate-400 font-mono">
                    <div>Grid Position: Row {selectedSeat.row}, Col {selectedSeat.col}</div>
                    <div>Recorded Incidents: {selectedSeat.incidents_count}</div>
                  </div>
                  {selectedSeat.latest_incident && (
                    <div className="text-[11px] text-rose-300 font-mono bg-rose-950/40 p-2 rounded border border-rose-900/40">
                      Recent Alert: {selectedSeat.latest_incident}
                    </div>
                  )}
                </div>
              ) : (
                <div className="mt-4 p-3 bg-slate-950/50 border border-slate-800/60 rounded-xl text-[11px] text-slate-500 text-center font-mono">
                  Select any candidate desk above to view real-time posture and incident metrics.
                </div>
              )}
            </div>

            {/* Incident Review Queue (7 cols) */}
            <div className="lg:col-span-7 bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-lg flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-3">
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400 flex items-center gap-2">
                    <AlertOctagon className="w-4 h-4 text-rose-400" />
                    Detected Incidents & Invigilator Review Queue ({aiEvents.length})
                  </h4>
                  <span className="text-[11px] text-slate-400 font-mono">
                    Temporal Sliding Window: 40 Frames
                  </span>
                </div>
                <p className="text-xs text-slate-400 mb-4">
                  Multi-signal verified cheating triggers. Invigilator must approve or dismiss each event.
                </p>

                <div className="space-y-3 max-h-[460px] overflow-y-auto pr-1">
                  {aiEvents.map((evt) => {
                    const isPending = evt.review_status === "PENDING_REVIEW";
                    const isVerified = evt.review_status === "VERIFIED_INCIDENT";
                    const isDismissed = evt.review_status === "DISMISSED";

                    return (
                      <div
                        key={evt.id}
                        className={`p-3.5 rounded-xl border transition-all space-y-2 ${
                          isVerified
                            ? "bg-rose-950/20 border-rose-500/40"
                            : isDismissed
                            ? "bg-slate-950/30 border-slate-800 opacity-70"
                            : "bg-slate-950 border-slate-700/80 shadow-md"
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                              evt.event_type.includes("MOBILE")
                                ? "bg-rose-500/20 text-rose-300 border border-rose-500/40"
                                : evt.event_type.includes("PAPER")
                                ? "bg-purple-500/20 text-purple-300 border border-purple-500/40"
                                : evt.event_type.includes("HEAD")
                                ? "bg-amber-500/20 text-amber-300 border border-amber-500/40"
                                : "bg-sky-500/20 text-sky-300 border border-sky-500/40"
                            }`}>
                              {evt.event_type.replace(/_/g, " ")}
                            </span>
                            <span className="text-xs font-mono font-bold text-white">
                              {evt.seat_id}
                            </span>
                            <span className="px-1.5 py-0.2 rounded text-[10px] font-mono bg-slate-800 text-emerald-400 border border-slate-700">
                              {(evt.confidence * 100).toFixed(1)}% Conf
                            </span>
                          </div>

                          {/* Review State Badge */}
                          <div>
                            {isVerified && (
                              <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-rose-500/20 text-rose-400 border border-rose-500/40 flex items-center gap-1">
                                <Check className="w-3 h-3" />
                                Verified Malpractice
                              </span>
                            )}
                            {isDismissed && (
                              <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-slate-800 text-slate-400 border border-slate-700">
                                Dismissed
                              </span>
                            )}
                            {isPending && (
                              <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-amber-500/20 text-amber-300 border border-amber-500/30 animate-pulse">
                                Pending Review
                              </span>
                            )}
                          </div>
                        </div>

                        {/* Description & AI Reasoning */}
                        <p className="text-xs text-slate-300 font-sans leading-relaxed">
                          {evt.notes}
                        </p>

                        <div className="flex items-center justify-between pt-1 border-t border-slate-800/60 text-[10px] text-slate-400 font-mono">
                          <div className="flex items-center gap-3">
                            <span>Duration: {evt.duration_sec}s</span>
                            <span>Model: {evt.model_version}</span>
                          </div>

                          {/* Action Buttons for Invigilator Review */}
                          {isPending && (
                            <div className="flex items-center gap-2">
                              <button
                                onClick={() => handleReviewAction(evt.id, "VERIFIED_INCIDENT")}
                                disabled={reviewingEventId === evt.id}
                                className="px-2.5 py-1 bg-rose-600 hover:bg-rose-500 text-white rounded text-[10px] font-bold transition-colors flex items-center gap-1"
                              >
                                <Check className="w-3 h-3" />
                                Approve (Verify)
                              </button>
                              <button
                                onClick={() => handleReviewAction(evt.id, "DISMISSED")}
                                disabled={reviewingEventId === evt.id}
                                className="px-2.5 py-1 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded text-[10px] font-semibold transition-colors flex items-center gap-1"
                              >
                                <X className="w-3 h-3" />
                                Dismiss
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}

                  {aiEvents.length === 0 && (
                    <div className="p-8 text-center text-xs text-slate-500 font-mono border border-dashed border-slate-800 rounded-xl">
                      No malpractice incidents detected in active session. All candidates operating normally.
                    </div>
                  )}
                </div>
              </div>

              {/* MLOps Pipeline Telemetry Footer */}
              <div className="mt-4 p-3 bg-slate-950/80 border border-slate-800/80 rounded-xl flex flex-wrap items-center justify-between gap-3 text-[11px] font-mono text-slate-400">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-emerald-400" />
                  <span>Production Safety Guard: Single-frame false alarms suppressed by 40-frame temporal engine.</span>
                </div>
                <div className="flex items-center gap-3 text-slate-500">
                  <span>Tenant Isolation: Active</span>
                  <span>CPU Throughput: 6.7 FPS</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {skuModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 w-full max-w-md text-slate-100">
            <h4 className="text-lg font-bold mb-4">Add Digital Storefront SKU</h4>
            <form onSubmit={handleCreateSKU} className="space-y-4">
              <div>
                <label className="text-xs text-slate-400 block mb-1">SKU Title</label>
                <input
                  type="text"
                  required
                  value={newSkuTitle}
                  onChange={(e) => setNewSkuTitle(e.target.value)}
                  placeholder="e.g. Physics 50 High-Yield Derivations"
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white"
                />
              </div>
              <div>
                <label className="text-xs text-slate-400 block mb-1">Type</label>
                <select
                  value={newSkuType}
                  onChange={(e) => setNewSkuType(e.target.value)}
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white"
                >
                  <option value="RECORDED_COURSE">Recorded Course</option>
                  <option value="TEST_SERIES">Test Series</option>
                  <option value="STUDY_PDF">Study PDF / Notes</option>
                </select>
              </div>
              <div>
                <label className="text-xs text-slate-400 block mb-1">Price (INR)</label>
                <input
                  type="number"
                  required
                  value={newSkuPrice}
                  onChange={(e) => setNewSkuPrice(Number(e.target.value))}
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white"
                />
              </div>
              <div className="flex gap-2 pt-2">
                <button
                  type="submit"
                  className="flex-1 py-2 bg-emerald-600 hover:bg-emerald-500 rounded-xl text-xs font-semibold"
                >
                  Save & Publish SKU
                </button>
                <button
                  type="button"
                  onClick={() => setSkuModalOpen(false)}
                  className="px-4 py-2 bg-slate-800 hover:bg-slate-700 rounded-xl text-xs"
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: Create Batch */}
      {batchModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 w-full max-w-md text-slate-100">
            <h4 className="text-lg font-bold mb-4">Create Academic Batch</h4>
            <form onSubmit={handleCreateBatch} className="space-y-4">
              <div>
                <label className="text-xs text-slate-400 block mb-1">Batch Name</label>
                <input
                  type="text"
                  required
                  value={newBatchName}
                  onChange={(e) => setNewBatchName(e.target.value)}
                  placeholder="e.g. Class 12 Math - Evening"
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white"
                />
              </div>
              <div>
                <label className="text-xs text-slate-400 block mb-1">Monthly Tuition Fee (INR)</label>
                <input
                  type="number"
                  required
                  value={newBatchFee}
                  onChange={(e) => setNewBatchFee(Number(e.target.value))}
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white"
                />
              </div>
              <div>
                <label className="text-xs text-slate-400 block mb-1">Timetable / Schedule</label>
                <input
                  type="text"
                  value={newBatchCron}
                  onChange={(e) => setNewBatchCron(e.target.value)}
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white"
                />
              </div>
              <div className="flex gap-2 pt-2">
                <button
                  type="submit"
                  className="flex-1 py-2 bg-emerald-600 hover:bg-emerald-500 rounded-xl text-xs font-semibold"
                >
                  Create Batch
                </button>
                <button
                  type="button"
                  onClick={() => setBatchModalOpen(false)}
                  className="px-4 py-2 bg-slate-800 hover:bg-slate-700 rounded-xl text-xs"
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: Log Expense */}
      {expenseModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 w-full max-w-md text-slate-100">
            <h4 className="text-lg font-bold mb-4">Record Institute Expense</h4>
            <form onSubmit={handleAddExpense} className="space-y-4">
              <div>
                <label className="text-xs text-slate-400 block mb-1">Category</label>
                <select
                  value={newExpCat}
                  onChange={(e) => setNewExpCat(e.target.value)}
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white"
                >
                  <option value="RENT">Rent</option>
                  <option value="TEACHER_PAYOUT">Teacher Payout</option>
                  <option value="UTILITIES">Utilities / Internet</option>
                </select>
              </div>
              <div>
                <label className="text-xs text-slate-400 block mb-1">Amount (INR)</label>
                <input
                  type="number"
                  required
                  value={newExpAmount}
                  onChange={(e) => setNewExpAmount(Number(e.target.value))}
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white"
                />
              </div>
              <div>
                <label className="text-xs text-slate-400 block mb-1">Notes / Voucher Details</label>
                <input
                  type="text"
                  value={newExpNotes}
                  onChange={(e) => setNewExpNotes(e.target.value)}
                  placeholder="e.g. Campus electricity bill for November"
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white"
                />
              </div>
              <div className="flex gap-2 pt-2">
                <button
                  type="submit"
                  className="flex-1 py-2 bg-emerald-600 hover:bg-emerald-500 rounded-xl text-xs font-semibold"
                >
                  Record Expense
                </button>
                <button
                  type="button"
                  onClick={() => setExpenseModalOpen(false)}
                  className="px-4 py-2 bg-slate-800 hover:bg-slate-700 rounded-xl text-xs"
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

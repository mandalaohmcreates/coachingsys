"use client";

import React, { useState, useEffect } from "react";
import { 
  CheckCircle2, XCircle, Clock, AlertTriangle, BookOpen, Upload, 
  Send, Sparkles, Plus, Check, RefreshCw, Calendar, FileText, User,
  HelpCircle, ExternalLink, Inbox, CheckCheck, Eye
} from "lucide-react";
import { 
  getBatches, getAttendanceRoster, markAttendance, 
  getAssessments, createAssessment, getAssessmentGradebook, 
  submitGrades, uploadStudyMaterial, getBatchMaterials,
  getTeacherProfile, getTeacherAnswerSheetRequests, fulfillAnswerSheetRequest,
  updateAssessmentAnswerKey, demoSwitchRole, getCurrentUserProfile, getSubdomain
} from "@/lib/api";
import GoogleDriveGuideModal from "@/components/GoogleDriveGuideModal";

export default function TeacherPortal() {
  const [activeTab, setActiveTab] = useState<"profile" | "attendance" | "gradebook" | "requests" | "materials">("attendance");
  const [profile, setProfile] = useState<any>(null);
  const [batches, setBatches] = useState<any[]>([]);
  const [selectedBatchId, setSelectedBatchId] = useState<string>("");
  const [loading, setLoading] = useState(false);

  // Drive Guide Modal
  const [driveGuideOpen, setDriveGuideOpen] = useState(false);
  const [targetUploadType, setTargetUploadType] = useState<string>("");

  // Attendance state
  const [roster, setRoster] = useState<any[]>([]);
  const [attendanceDate, setAttendanceDate] = useState(() => new Date().toISOString().split("T")[0]);
  const [saveStatus, setSaveStatus] = useState<string | null>(null);

  // Gradebook state
  const [assessments, setAssessments] = useState<any[]>([]);
  const [selectedAssessmentId, setSelectedAssessmentId] = useState<string>("");
  const [gradeRows, setGradeRows] = useState<any[]>([]);
  const [currentAnswerKey, setCurrentAnswerKey] = useState<string>("");
  const [gradeSubmitStatus, setGradeSubmitStatus] = useState<string | null>(null);

  // Answer sheet requests state
  const [requests, setRequests] = useState<any[]>([]);
  const [fulfillModal, setFulfillModal] = useState<any | null>(null);
  const [fulfillUrl, setFulfillUrl] = useState<string>("");

  // New assessment modal
  const [newTestModal, setNewTestModal] = useState(false);
  const [newTestTitle, setNewTestTitle] = useState("");
  const [newTestMaxMarks, setNewTestMaxMarks] = useState(100);
  const [newTestKeyUrl, setNewTestKeyUrl] = useState("");

  // Materials state
  const [materials, setMaterials] = useState<any[]>([]);
  const [materialTitle, setMaterialTitle] = useState("");
  const [materialDesc, setMaterialDesc] = useState("");
  const [materialUrl, setMaterialUrl] = useState("");

  // Load teacher profile & batches
  const reloadData = async () => {
    try {
      setLoading(true);
      // Auto-authenticate as TEACHER if current session is missing or set to another role
      const me = await getCurrentUserProfile().catch(() => null);
      if (!me || me.role !== "TEACHER") {
        await demoSwitchRole("TEACHER", getSubdomain()).catch(() => null);
      }

      const [profData, bList, reqs] = await Promise.all([
        getTeacherProfile().catch(() => null),
        getBatches().catch(() => []),
        getTeacherAnswerSheetRequests().catch(() => []),
      ]);

      if (profData) setProfile(profData);
      setBatches(bList);
      setRequests(reqs);

      if (bList.length > 0 && !selectedBatchId) {
        setSelectedBatchId(bList[0].id);
      }
    } catch (e) {
      console.log("Teacher load error", e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    reloadData();
  }, []);

  // Load roster & assessments when batch or date changes
  useEffect(() => {
    if (!selectedBatchId) return;
    getAttendanceRoster(selectedBatchId, attendanceDate)
      .then((data) => {
        const initialRoster = (data.roster || []).map((s: any) => ({
          ...s,
          selectedStatus: s.current_status || "PRESENT",
        }));
        setRoster(initialRoster);
      })
      .catch((e) => console.log("Roster error", e));

    getAssessments(selectedBatchId).then((tests) => {
      setAssessments(tests);
      if (tests.length > 0) {
        setSelectedAssessmentId(tests[0].id);
        setCurrentAnswerKey(tests[0].answer_key_url || "");
      }
    });

    getBatchMaterials(selectedBatchId).then(setMaterials).catch(() => {});
  }, [selectedBatchId, attendanceDate]);

  // Load gradebook when assessment changes
  useEffect(() => {
    if (!selectedAssessmentId) return;
    getAssessmentGradebook(selectedAssessmentId)
      .then((data) => {
        setGradeRows(data.students || []);
        setCurrentAnswerKey(data.answer_key_url || "");
      })
      .catch((e) => console.log("Gradebook error", e));
  }, [selectedAssessmentId]);

  // Fast 1-Tap Attendance Actions
  const handleMarkAllPresent = () => {
    setRoster(roster.map((s) => ({ ...s, selectedStatus: "PRESENT" })));
  };

  const handleToggleStatus = (studentId: string, status: "PRESENT" | "ABSENT" | "LATE") => {
    setRoster(
      roster.map((s) => (s.student_id === studentId ? { ...s, selectedStatus: status } : s))
    );
  };

  const handleSaveAttendance = async () => {
    try {
      setSaveStatus("Saving attendance & queuing anti-bunking WhatsApp alerts...");
      const records = roster.map((s) => ({
        student_id: s.student_id,
        status: s.selectedStatus,
      }));
      const res = await markAttendance(selectedBatchId, records, attendanceDate);
      setSaveStatus(res.message);
      setTimeout(() => setSaveStatus(null), 5000);
    } catch (e: any) {
      setSaveStatus(`Failed: ${e.message}`);
    }
  };

  // Gradebook Actions
  const handleScoreChange = (studentId: string, marks: number) => {
    setGradeRows(
      gradeRows.map((r) => (r.student_id === studentId ? { ...r, marks_obtained: marks } : r))
    );
  };

  const handleRemarkChange = (studentId: string, remark: string) => {
    setGradeRows(
      gradeRows.map((r) => (r.student_id === studentId ? { ...r, custom_grade: remark } : r))
    );
  };

  const handleStudentSheetChange = (studentId: string, url: string) => {
    setGradeRows(
      gradeRows.map((r) => (r.student_id === studentId ? { ...r, student_answer_sheet_url: url } : r))
    );
  };

  const handleSaveGrades = async () => {
    try {
      setGradeSubmitStatus("Calculating moving averages & evaluating academic risk...");
      const payload = gradeRows.map((r) => ({
        student_id: r.student_id,
        marks_obtained: Number(r.marks_obtained || 0),
        custom_grade: r.custom_grade,
        student_answer_sheet_url: r.student_answer_sheet_url || null,
      }));
      const res = await submitGrades(selectedAssessmentId, payload);
      setGradeSubmitStatus(res.message);
      const updated = await getAssessmentGradebook(selectedAssessmentId);
      setGradeRows(updated.students || []);
      setTimeout(() => setGradeSubmitStatus(null), 6000);
    } catch (e: any) {
      setGradeSubmitStatus(`Failed: ${e.message}`);
    }
  };

  const handleSaveAnswerKey = async () => {
    if (!selectedAssessmentId || !currentAnswerKey) return;
    try {
      await updateAssessmentAnswerKey(selectedAssessmentId, currentAnswerKey);
      alert("Model solutions / Answer key link updated successfully!");
    } catch (e: any) {
      alert(e.message);
    }
  };

  const handleFulfillRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fulfillModal || !fulfillUrl) return;
    try {
      const res = await fulfillAnswerSheetRequest(fulfillModal.request_id, fulfillUrl);
      alert(res.message);
      setFulfillModal(null);
      setFulfillUrl("");
      reloadData();
    } catch (e: any) {
      alert(`Fulfillment failed: ${e.message}`);
    }
  };

  const handleCreateTest = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const created = await createAssessment({
        batch_id: selectedBatchId,
        title: newTestTitle,
        max_marks: newTestMaxMarks,
        answer_key_url: newTestKeyUrl || undefined,
      });
      setNewTestModal(false);
      setNewTestTitle("");
      setNewTestKeyUrl("");
      const tests = await getAssessments(selectedBatchId);
      setAssessments(tests);
      setSelectedAssessmentId(created.id);
    } catch (e: any) {
      alert(e.message);
    }
  };

  const handleUploadMaterial = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await uploadStudyMaterial({
        batch_id: selectedBatchId,
        title: materialTitle,
        description: materialDesc,
        file_url: materialUrl || "https://drive.google.com/file/d/sample_notes/view?usp=sharing",
        file_type: "Google Drive PDF",
      });
      setMaterialTitle("");
      setMaterialDesc("");
      setMaterialUrl("");
      const mList = await getBatchMaterials(selectedBatchId);
      setMaterials(mList);
      alert("Study material published to students!");
    } catch (e: any) {
      alert(e.message);
    }
  };

  const presentCount = roster.filter((s) => s.selectedStatus === "PRESENT").length;
  const absentCount = roster.filter((s) => s.selectedStatus === "ABSENT").length;
  const lateCount = roster.filter((s) => s.selectedStatus === "LATE").length;
  const pendingRequestsCount = requests.filter((r) => r.status === "PENDING").length;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 w-full">
      {/* Top Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between pb-6 border-b border-slate-800 gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-teal-500/20 text-teal-300 border border-teal-500/30">
              Teacher Academic Portal
            </span>
            <span className="text-xs text-slate-400">
              Faculty: <strong className="text-white">{profile?.teacher?.full_name || "Prof. Vikram Verma"}</strong>
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white mt-1">
            Teacher Profile, Rosters &amp; Answer Sheets
          </h1>
        </div>

        {/* Action Controls */}
        <div className="flex items-center gap-2.5 flex-wrap">
          <button
            onClick={() => setDriveGuideOpen(true)}
            className="px-3 py-1.5 bg-indigo-600/20 hover:bg-indigo-600/30 text-indigo-300 border border-indigo-500/40 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors"
          >
            <HelpCircle className="w-3.5 h-3.5" />
            <span>📘 Google Drive 3-Step Guide</span>
          </button>
          
          <div className="flex items-center gap-1.5">
            <label className="text-xs text-slate-400 whitespace-nowrap">Batch:</label>
            <select
              value={selectedBatchId}
              onChange={(e) => setSelectedBatchId(e.target.value)}
              className="bg-slate-800 border border-slate-700 rounded-xl px-3 py-1.5 text-xs font-semibold text-white focus:outline-none focus:border-teal-500"
            >
              {batches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex items-center gap-2 mt-6 border-b border-slate-800 overflow-x-auto pb-px">
        {[
          { id: "profile", label: "👨‍🏫 Teacher Profile & Batches" },
          { id: "attendance", label: "6. 1-Tap Attendance (Anti-Bunking)" },
          { id: "gradebook", label: "7. Gradebook & Answer Sheets" },
          { id: "requests", label: `🔔 Parent Requests (${pendingRequestsCount} Pending)` },
          { id: "materials", label: "8. Notes Uploader (Drive Integration)" },
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id as any)}
            className={`px-4 py-2.5 text-xs font-semibold rounded-t-xl transition-all whitespace-nowrap border-b-2 flex items-center gap-1.5 ${
              activeTab === tab.id
                ? "border-teal-500 text-teal-400 bg-slate-900/80"
                : "border-transparent text-slate-400 hover:text-slate-200"
            }`}
          >
            <span>{tab.label}</span>
            {tab.id === "requests" && pendingRequestsCount > 0 && (
              <span className="bg-red-500 text-white text-[10px] font-bold px-1.5 py-0.2 rounded-full">
                {pendingRequestsCount}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* TAB 0: TEACHER PROFILE & BATCHES */}
      {activeTab === "profile" && (
        <div className="mt-6 space-y-6">
          {/* Profile Card */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-slate-800">
              <div className="flex items-center gap-4">
                <div className="w-16 h-16 rounded-2xl bg-gradient-to-tr from-teal-600 to-emerald-400 flex items-center justify-center text-white text-2xl font-bold shadow-lg shadow-teal-900/30">
                  {profile?.teacher?.full_name?.charAt(0) || "T"}
                </div>
                <div>
                  <h3 className="text-xl font-bold text-white">{profile?.teacher?.full_name}</h3>
                  <p className="text-xs text-teal-300 font-medium">{profile?.teacher?.designation}</p>
                  <p className="text-xs text-slate-400 mt-0.5">{profile?.teacher?.qualification}</p>
                </div>
              </div>

              <div className="flex items-center gap-3 text-xs">
                <div className="bg-slate-950/60 p-3 rounded-xl border border-slate-800">
                  <span className="text-slate-400 block">Mobile Phone</span>
                  <span className="font-mono text-white font-semibold">+91 {profile?.teacher?.phone}</span>
                </div>
                <div className="bg-slate-950/60 p-3 rounded-xl border border-slate-800">
                  <span className="text-slate-400 block">Official Email</span>
                  <span className="font-mono text-white font-semibold">{profile?.teacher?.email}</span>
                </div>
              </div>
            </div>

            {/* Assigned Batches Showcase */}
            <div className="mt-6">
              <h4 className="text-sm font-bold text-white mb-3">Assigned Academic Batches</h4>
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {(profile?.batches || []).map((b: any) => (
                  <div key={b.id} className="p-4 bg-slate-950/70 border border-slate-800 hover:border-teal-500/40 rounded-xl transition-all">
                    <span className="text-[10px] font-mono font-semibold bg-teal-500/10 text-teal-400 border border-teal-500/20 px-2 py-0.5 rounded">
                      Enrolled: {b.enrolled_students_count} Students
                    </span>
                    <h5 className="font-bold text-white text-sm mt-2">{b.name}</h5>
                    <p className="text-xs text-slate-400 mt-1 flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 text-teal-400" />
                      <span>{b.schedule}</span>
                    </p>
                    <div className="mt-3 pt-2 border-t border-slate-800 text-xs flex justify-between items-center">
                      <span className="text-slate-400">Monthly Tuition</span>
                      <span className="font-mono font-bold text-emerald-400">₹{b.monthly_fee}/mo</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 1: SCREEN 6 - 1-TAP ATTENDANCE & ANTI-BUNKING LOOP */}
      {activeTab === "attendance" && (
        <div className="mt-6 space-y-6">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <input
                type="date"
                value={attendanceDate}
                onChange={(e) => setAttendanceDate(e.target.value)}
                className="bg-slate-800 border border-slate-700 rounded-xl px-3 py-1.5 text-xs text-white"
              />
              <button
                onClick={handleMarkAllPresent}
                className="px-3 py-1.5 bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-400 border border-emerald-500/40 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors"
              >
                <Check className="w-3.5 h-3.5" />
                <span>1-Tap: Mark All Present</span>
              </button>
            </div>

            <div className="flex items-center gap-2 text-xs font-mono">
              <span className="px-2.5 py-1 rounded-lg bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                Present: {presentCount}
              </span>
              <span className="px-2.5 py-1 rounded-lg bg-red-500/10 text-red-400 border border-red-500/20">
                Absent: {absentCount}
              </span>
              <span className="px-2.5 py-1 rounded-lg bg-amber-500/10 text-amber-300 border border-amber-500/20">
                Late: {lateCount}
              </span>
            </div>
          </div>

          {absentCount > 0 && (
            <div className="p-3.5 bg-red-950/40 border border-red-500/40 rounded-xl text-xs text-red-200 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-red-400 shrink-0" />
                <span>
                  Anti-Bunking Trigger: Saving will dispatch instant Meta WhatsApp absent alert to <strong>{absentCount}</strong> parent(s) within 5 seconds.
                </span>
              </div>
            </div>
          )}

          {saveStatus && (
            <div className="p-3 bg-teal-950/80 border border-teal-500/40 rounded-xl text-xs text-teal-200 animate-in fade-in">
              {saveStatus}
            </div>
          )}

          <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800 text-slate-400 bg-slate-950/60">
                  <th className="py-3 px-4">Student Name</th>
                  <th className="py-3 px-4">Parent WhatsApp</th>
                  <th className="py-3 px-4 text-center">Mark Status</th>
                  <th className="py-3 px-4 text-right">Meta Alert State</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {roster.map((s) => (
                  <tr key={s.student_id} className="hover:bg-slate-800/30">
                    <td className="py-3 px-4 font-semibold text-white">{s.full_name}</td>
                    <td className="py-3 px-4 font-mono text-slate-300">+91 {s.parent_phone}</td>
                    <td className="py-3 px-4">
                      <div className="flex items-center justify-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleToggleStatus(s.student_id, "PRESENT")}
                          className={`px-3 py-1 rounded-lg text-[11px] font-semibold transition-all ${
                            s.selectedStatus === "PRESENT"
                              ? "bg-emerald-600 text-white"
                              : "bg-slate-800 text-slate-400 hover:text-white"
                          }`}
                        >
                          Present
                        </button>
                        <button
                          type="button"
                          onClick={() => handleToggleStatus(s.student_id, "ABSENT")}
                          className={`px-3 py-1 rounded-lg text-[11px] font-semibold transition-all ${
                            s.selectedStatus === "ABSENT"
                              ? "bg-red-600 text-white"
                              : "bg-slate-800 text-slate-400 hover:text-white"
                          }`}
                        >
                          Absent 🚨
                        </button>
                        <button
                          type="button"
                          onClick={() => handleToggleStatus(s.student_id, "LATE")}
                          className={`px-3 py-1 rounded-lg text-[11px] font-semibold transition-all ${
                            s.selectedStatus === "LATE"
                              ? "bg-amber-600 text-white"
                              : "bg-slate-800 text-slate-400 hover:text-white"
                          }`}
                        >
                          Late
                        </button>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-right">
                      {s.whatsapp_alert_sent ? (
                        <span className="text-[10px] bg-emerald-500/20 text-emerald-300 px-2 py-0.5 rounded border border-emerald-500/30">
                          Alert Sent
                        </span>
                      ) : s.selectedStatus === "ABSENT" ? (
                        <span className="text-[10px] text-red-400 font-semibold animate-pulse">
                          Ready to Fire
                        </span>
                      ) : (
                        <span className="text-[10px] text-slate-500">Normal</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div className="p-4 bg-slate-950/60 border-t border-slate-800 flex items-center justify-between">
              <span className="text-xs text-slate-400">Total Roster: {roster.length} students</span>
              <button
                onClick={handleSaveAttendance}
                className="px-5 py-2.5 bg-teal-600 hover:bg-teal-500 text-white rounded-xl text-xs font-semibold shadow-lg shadow-teal-900/30 transition-all flex items-center gap-2"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Save Attendance &amp; Execute WhatsApp Alerts</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: SCREEN 7 - GRADEBOOK & ANSWER SHEETS */}
      {activeTab === "gradebook" && (
        <div className="mt-6 space-y-6">
          {/* Assessment selector & Answer Key updater */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <label className="text-xs text-slate-400">Select Test:</label>
                <select
                  value={selectedAssessmentId}
                  onChange={(e) => setSelectedAssessmentId(e.target.value)}
                  className="bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-xs font-semibold text-white focus:outline-none"
                >
                  {assessments.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.title} ({a.exam_date}) - Max: {a.max_marks}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => setDriveGuideOpen(true)}
                  className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-teal-300 border border-slate-700 rounded-xl text-xs font-medium flex items-center gap-1"
                >
                  <HelpCircle className="w-3.5 h-3.5" />
                  <span>Drive Guide</span>
                </button>
                <button
                  onClick={() => setNewTestModal(true)}
                  className="px-3.5 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 rounded-xl text-xs font-semibold flex items-center gap-1.5"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Create Assessment</span>
                </button>
              </div>
            </div>

            {/* Answer Key (Model Solutions) input */}
            <div className="pt-3 border-t border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
              <div className="flex-1">
                <label className="text-slate-400 block mb-1">
                  Test Model Solutions / Answer Key (Google Drive PDF Link)
                </label>
                <input
                  type="url"
                  value={currentAnswerKey}
                  onChange={(e) => setCurrentAnswerKey(e.target.value)}
                  placeholder="https://drive.google.com/file/d/.../view?usp=sharing"
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-1.5 text-xs text-white font-mono"
                />
              </div>
              <button
                onClick={handleSaveAnswerKey}
                className="px-4 py-2 bg-teal-600 hover:bg-teal-500 text-white rounded-xl text-xs font-semibold self-end"
              >
                Save Answer Key
              </button>
            </div>
          </div>

          {gradeSubmitStatus && (
            <div className="p-3 bg-teal-950/80 border border-teal-500/40 rounded-xl text-xs text-teal-200 animate-in fade-in">
              {gradeSubmitStatus}
            </div>
          )}

          {/* Gradebook Table with Student Answer Sheet Links */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden">
            <div className="p-4 border-b border-slate-800 flex items-center justify-between">
              <div>
                <h4 className="text-sm font-bold text-white">Score Entry, Risk Flagging &amp; Evaluated Papers</h4>
                <p className="text-xs text-slate-400">
                  Paste student answer sheet Drive links so parents can review step-marking.
                </p>
              </div>
              <button
                onClick={handleSaveGrades}
                className="px-4 py-2 bg-teal-600 hover:bg-teal-500 text-white rounded-xl text-xs font-semibold shadow-lg shadow-teal-900/30 transition-all"
              >
                Save Scores &amp; Evaluate Risks
              </button>
            </div>

            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800 text-slate-400 bg-slate-950/60">
                  <th className="py-3 px-3">Student Name</th>
                  <th className="py-3 px-3">Marks</th>
                  <th className="py-3 px-3">Teacher Remarks</th>
                  <th className="py-3 px-3">Evaluated Answer Sheet (Google Drive Link)</th>
                  <th className="py-3 px-3 text-right">Risk Engine</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {gradeRows.map((r) => (
                  <tr key={r.student_id} className="hover:bg-slate-800/30">
                    <td className="py-3 px-3 font-semibold text-white whitespace-nowrap">
                      {r.student_name}
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap">
                      <input
                        type="number"
                        value={r.marks_obtained ?? ""}
                        onChange={(e) => handleScoreChange(r.student_id, Number(e.target.value))}
                        className="w-20 bg-slate-800 border border-slate-700 rounded-lg px-2 py-1 text-xs text-white font-mono"
                        placeholder="Marks"
                      />
                    </td>
                    <td className="py-3 px-3">
                      <input
                        type="text"
                        value={r.custom_grade || ""}
                        onChange={(e) => handleRemarkChange(r.student_id, e.target.value)}
                        placeholder="e.g. A+ Needs Focus"
                        className="w-full bg-slate-800 border border-slate-700 rounded-lg px-2 py-1 text-xs text-white"
                      />
                    </td>
                    <td className="py-3 px-3">
                      <input
                        type="url"
                        value={r.student_answer_sheet_url || ""}
                        onChange={(e) => handleStudentSheetChange(r.student_id, e.target.value)}
                        placeholder="Paste Drive PDF link..."
                        className="w-full bg-slate-800 border border-slate-700 rounded-lg px-2 py-1 text-xs text-white font-mono"
                      />
                    </td>
                    <td className="py-3 px-3 text-right whitespace-nowrap">
                      {r.risk_flag ? (
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-red-500/20 text-red-400 border border-red-500/40 animate-pulse">
                          <AlertTriangle className="w-3 h-3" />
                          &gt;15% Drop
                        </span>
                      ) : (
                        <span className="text-[10px] text-emerald-400 font-medium">On Track</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: PARENT ANSWER SHEET REQUESTS QUEUE */}
      {activeTab === "requests" && (
        <div className="mt-6 space-y-6">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-base font-bold text-white flex items-center gap-2">
                  <Inbox className="w-4 h-4 text-teal-400" />
                  <span>Parent Answer Sheet Requests</span>
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  When parents request evaluated test copies, upload the Google Drive link to fulfill the request.
                </p>
              </div>
              <button
                onClick={() => setDriveGuideOpen(true)}
                className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-teal-300 border border-slate-700 rounded-xl text-xs font-medium flex items-center gap-1"
              >
                <HelpCircle className="w-3.5 h-3.5" />
                <span>3-Step Drive Guide</span>
              </button>
            </div>

            {requests.length === 0 ? (
              <p className="text-xs text-slate-500 py-8 text-center">No pending answer sheet requests from parents.</p>
            ) : (
              <div className="space-y-3">
                {requests.map((req) => (
                  <div
                    key={req.request_id}
                    className="p-4 bg-slate-950/60 border border-slate-800 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-bold text-white">{req.student_name}</span>
                        <span className="text-xs text-slate-400">({req.batch_name})</span>
                        <span
                          className={`text-[10px] font-semibold px-2 py-0.5 rounded ${
                            req.status === "PENDING"
                              ? "bg-amber-500/20 text-amber-300 border border-amber-500/30"
                              : "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30"
                          }`}
                        >
                          {req.status}
                        </span>
                      </div>
                      <p className="text-xs text-slate-300 mt-1">
                        Exam: <strong>{req.assessment_title}</strong> • Score: {req.student_marks} / {req.max_marks}
                      </p>
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        Requested by: {req.parent_name} (+91 {req.parent_phone}) on {req.requested_at}
                      </p>
                      {req.notes && (
                        <p className="text-[11px] text-amber-200/80 bg-amber-950/30 p-1.5 rounded mt-1.5 font-sans">
                          Parent Note: &quot;{req.notes}&quot;
                        </p>
                      )}
                    </div>

                    <div className="flex items-center gap-2">
                      {req.current_sheet_url ? (
                        <a
                          href={req.current_sheet_url}
                          target="_blank"
                          rel="noreferrer"
                          className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-teal-300 rounded-lg text-xs font-medium border border-slate-700 flex items-center gap-1"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>View Current Sheet</span>
                        </a>
                      ) : null}

                      {req.status === "PENDING" ? (
                        <button
                          onClick={() => {
                            setFulfillModal(req);
                            setFulfillUrl("");
                          }}
                          className="px-4 py-2 bg-teal-600 hover:bg-teal-500 text-white rounded-xl text-xs font-semibold flex items-center gap-1.5 shadow-sm"
                        >
                          <Upload className="w-3.5 h-3.5" />
                          <span>Upload Drive Answer Sheet</span>
                        </button>
                      ) : (
                        <span className="text-emerald-400 text-xs font-medium flex items-center gap-1">
                          <CheckCheck className="w-4 h-4" /> Fulfilled
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 4: SCREEN 8 - NOTES & MATERIAL UPLOADER WITH DRIVE GUIDE */}
      {activeTab === "materials" && (
        <div className="mt-6 grid lg:grid-cols-3 gap-6">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 lg:col-span-1">
            <div className="flex items-center justify-between mb-2">
              <h4 className="text-base font-bold text-white">Distribute Notes / Homework</h4>
              <button
                type="button"
                onClick={() => setDriveGuideOpen(true)}
                className="text-[11px] text-teal-400 hover:underline flex items-center gap-0.5"
              >
                <HelpCircle className="w-3 h-3" /> Drive Guide
              </button>
            </div>
            <p className="text-xs text-slate-400 mb-4">
              Upload PDF to Google Drive, set to &quot;Anyone with link can view&quot;, and paste the link below.
            </p>
            <form onSubmit={handleUploadMaterial} className="space-y-4 text-xs">
              <div>
                <label className="text-slate-400 block mb-1">Title</label>
                <input
                  type="text"
                  required
                  value={materialTitle}
                  onChange={(e) => setMaterialTitle(e.target.value)}
                  placeholder="e.g. Electromagnetism Class Notes"
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-white"
                />
              </div>
              <div>
                <label className="text-slate-400 block mb-1">Description / Instructions</label>
                <textarea
                  rows={3}
                  value={materialDesc}
                  onChange={(e) => setMaterialDesc(e.target.value)}
                  placeholder="e.g. Read derivations on pages 4-12 before tomorrow"
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-white"
                />
              </div>
              <div>
                <label className="text-slate-400 block mb-1">Google Drive PDF / Document Link</label>
                <input
                  type="url"
                  required
                  value={materialUrl}
                  onChange={(e) => setMaterialUrl(e.target.value)}
                  placeholder="https://drive.google.com/file/d/.../view?usp=sharing"
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-white font-mono"
                />
              </div>
              <button
                type="submit"
                className="w-full py-2.5 bg-teal-600 hover:bg-teal-500 text-white rounded-xl font-semibold flex items-center justify-center gap-1.5 shadow-lg shadow-teal-900/30"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>Publish to Batch</span>
              </button>
            </form>
          </div>

          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 lg:col-span-2">
            <h4 className="text-base font-bold text-white mb-4">Published Batch Documents</h4>
            <div className="space-y-3">
              {materials.length === 0 ? (
                <p className="text-xs text-slate-500 py-8 text-center">No materials uploaded yet for this batch.</p>
              ) : (
                materials.map((m) => (
                  <div key={m.id} className="p-4 bg-slate-950/60 border border-slate-800 rounded-xl flex items-start justify-between">
                    <div className="flex items-start gap-3">
                      <div className="p-2 rounded-lg bg-teal-500/10 text-teal-400 border border-teal-500/20 shrink-0">
                        <FileText className="w-5 h-5" />
                      </div>
                      <div>
                        <h5 className="font-bold text-white text-xs">{m.title}</h5>
                        <p className="text-xs text-slate-400 mt-0.5">{m.description}</p>
                        <span className="text-[10px] text-slate-500 mt-1 block">Uploaded {m.uploaded_at}</span>
                      </div>
                    </div>
                    <a
                      href={m.file_url}
                      target="_blank"
                      rel="noreferrer"
                      className="text-xs text-teal-400 hover:text-teal-300 font-semibold"
                    >
                      Download &rarr;
                    </a>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* MODAL: Fulfill Answer Sheet Request */}
      {fulfillModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 w-full max-w-md text-slate-100">
            <div className="flex items-center justify-between mb-4">
              <h4 className="text-base font-bold">Fulfill Answer Sheet Request</h4>
              <button onClick={() => setFulfillModal(null)} className="text-slate-400 hover:text-white">
                <XCircle className="w-5 h-5" />
              </button>
            </div>
            <p className="text-xs text-slate-400 mb-4">
              Uploading evaluated answer sheet for <strong className="text-white">{fulfillModal.student_name}</strong> in <strong className="text-white">{fulfillModal.assessment_title}</strong>.
            </p>
            <form onSubmit={handleFulfillRequest} className="space-y-4">
              <div>
                <label className="text-xs text-slate-300 block mb-1">Google Drive Share Link (PDF)</label>
                <input
                  type="url"
                  required
                  value={fulfillUrl}
                  onChange={(e) => setFulfillUrl(e.target.value)}
                  placeholder="https://drive.google.com/file/d/.../view?usp=sharing"
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white font-mono"
                />
              </div>

              <div className="bg-slate-950 p-3 rounded-xl border border-slate-800 text-[11px] text-slate-400">
                💡 Need help? Click <button type="button" onClick={() => setDriveGuideOpen(true)} className="text-teal-400 underline">Drive Guide</button> to see how to enable public view permissions.
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="submit"
                  className="flex-1 py-2 bg-teal-600 hover:bg-teal-500 rounded-xl text-xs font-semibold"
                >
                  Upload &amp; Notify Parent
                </button>
                <button
                  type="button"
                  onClick={() => setFulfillModal(null)}
                  className="px-4 py-2 bg-slate-800 hover:bg-slate-700 rounded-xl text-xs"
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: Create Assessment */}
      {newTestModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 w-full max-w-md text-slate-100">
            <h4 className="text-lg font-bold mb-4">Create New Assessment</h4>
            <form onSubmit={handleCreateTest} className="space-y-4">
              <div>
                <label className="text-xs text-slate-400 block mb-1">Test Title</label>
                <input
                  type="text"
                  required
                  value={newTestTitle}
                  onChange={(e) => setNewTestTitle(e.target.value)}
                  placeholder="e.g. Unit Test 4 - Magnetism"
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white"
                />
              </div>
              <div>
                <label className="text-xs text-slate-400 block mb-1">Maximum Marks</label>
                <input
                  type="number"
                  required
                  value={newTestMaxMarks}
                  onChange={(e) => setNewTestMaxMarks(Number(e.target.value))}
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white font-mono"
                />
              </div>
              <div>
                <label className="text-xs text-slate-400 block mb-1">Answer Key / Solutions Link (Optional Google Drive PDF)</label>
                <input
                  type="url"
                  value={newTestKeyUrl}
                  onChange={(e) => setNewTestKeyUrl(e.target.value)}
                  placeholder="https://drive.google.com/file/d/..."
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white font-mono"
                />
              </div>
              <div className="flex gap-2 pt-2">
                <button
                  type="submit"
                  className="flex-1 py-2 bg-teal-600 hover:bg-teal-500 rounded-xl text-xs font-semibold"
                >
                  Create Assessment
                </button>
                <button
                  type="button"
                  onClick={() => setNewTestModal(false)}
                  className="px-4 py-2 bg-slate-800 hover:bg-slate-700 rounded-xl text-xs"
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Google Drive Guide Modal */}
      <GoogleDriveGuideModal
        isOpen={driveGuideOpen}
        onClose={() => setDriveGuideOpen(false)}
        onUseLink={(link) => {
          if (activeTab === "materials") {
            setMaterialUrl(link);
          } else if (activeTab === "gradebook") {
            setCurrentAnswerKey(link);
          } else if (fulfillModal) {
            setFulfillUrl(link);
          }
        }}
      />
    </div>
  );
}

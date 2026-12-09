"use client";

import React, { useState, useEffect } from "react";
import { 
  GraduationCap, Clock, FileText, Video, PlayCircle, Download,
  TrendingUp, Award, CheckCircle2, AlertTriangle, BookOpen, ExternalLink, 
  RefreshCw, Brain, Target, Sparkles, ArrowRight, RotateCcw, Lightbulb,
  Check, X
} from "lucide-react";
import { 
  getStudentClassroom, getStudentAnalytics, getAdaptiveQuizQuestions, 
  submitAdaptiveQuiz, getQuizHistory, demoSwitchRole, getCurrentUserProfile, getSubdomain
} from "@/lib/api";

export default function StudentPortal() {
  const [activeTab, setActiveTab] = useState<"classroom" | "analytics" | "quiz">("classroom");
  const [classroom, setClassroom] = useState<any>(null);
  const [analytics, setAnalytics] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  // Adaptive Quiz State
  const [quizSubject, setQuizSubject] = useState<string>("Physics");
  const [quizQuestions, setQuizQuestions] = useState<any[]>([]);
  const [currentQIndex, setCurrentQIndex] = useState(0);
  const [selectedAnswers, setSelectedAnswers] = useState<Record<string, number>>({});
  const [quizState, setQuizState] = useState<"idle" | "in_progress" | "result">("idle");
  const [quizResult, setQuizResult] = useState<any | null>(null);
  const [quizHistory, setQuizHistory] = useState<any[]>([]);
  const [submittingQuiz, setSubmittingQuiz] = useState(false);

  const refreshData = async () => {
    try {
      setLoading(true);
      // Auto-authenticate as STUDENT if current session is missing or set to another role
      const me = await getCurrentUserProfile().catch(() => null);
      if (!me || me.role !== "STUDENT") {
        await demoSwitchRole("STUDENT", getSubdomain()).catch(() => null);
      }

      const [classData, analData, histData] = await Promise.all([
        getStudentClassroom().catch(() => null),
        getStudentAnalytics().catch(() => null),
        getQuizHistory().catch(() => []),
      ]);
      setClassroom(classData);
      setAnalytics(analData);
      setQuizHistory(histData);
    } catch (e) {
      console.error("Student load error", e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    refreshData();
  }, []);

  // Start Adaptive Quiz
  const handleStartQuiz = async (subjectToLoad: string = quizSubject) => {
    try {
      setLoading(true);
      const questions = await getAdaptiveQuizQuestions(subjectToLoad);
      if (questions.length === 0) {
        alert(`No questions available for ${subjectToLoad} yet.`);
        return;
      }
      setQuizQuestions(questions);
      setCurrentQIndex(0);
      setSelectedAnswers({});
      setQuizState("in_progress");
      setQuizResult(null);
    } catch (e: any) {
      alert(`Could not start quiz: ${e.message}`);
    } finally {
      setLoading(false);
    }
  };

  const handleSelectOption = (qId: string, optIndex: number) => {
    setSelectedAnswers({
      ...selectedAnswers,
      [qId]: optIndex,
    });
  };

  const handleSubmitQuiz = async () => {
    try {
      setSubmittingQuiz(true);
      const answersPayload = quizQuestions.map((q) => ({
        question_id: q.id,
        selected_option_index: selectedAnswers[q.id] ?? -1,
      }));

      const res = await submitAdaptiveQuiz(quizSubject, answersPayload);
      setQuizResult(res);
      setQuizState("result");
      const hist = await getQuizHistory();
      setQuizHistory(hist);
    } catch (e: any) {
      alert(`Submission error: ${e.message}`);
    } finally {
      setSubmittingQuiz(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 w-full">
      {/* Top Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between pb-6 border-b border-slate-800 gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-sky-500/20 text-sky-300 border border-sky-500/30">
              Student Portal
            </span>
            <span className="text-xs text-slate-400">
              Welcome back, <strong className="text-white">{classroom?.student?.name || "Aarav Gupta"}</strong>
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white mt-1">
            My Classroom, Notes &amp; Adaptive AI Quiz
          </h1>
          <p className="text-xs sm:text-sm text-slate-400">
            Timetable, lecture videos, notes, and multi-level diagnostic weakness decomposition.
          </p>
        </div>

        <button
          onClick={refreshData}
          className="p-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl transition-colors border border-slate-700 self-start md:self-auto"
          title="Refresh"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
        </button>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-2 mt-6 border-b border-slate-800 overflow-x-auto pb-px">
        {[
          { id: "classroom", label: "11. My Classroom (Timetable, Notes & Unlocked Courses)" },
          { id: "analytics", label: "12. Performance Tracker & Trajectory" },
          { id: "quiz", label: "🧠 13. Adaptive AI Diagnostic Quiz" },
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id as any)}
            className={`px-4 py-2.5 text-xs font-semibold rounded-t-xl transition-all whitespace-nowrap border-b-2 flex items-center gap-1.5 ${
              activeTab === tab.id
                ? "border-sky-500 text-sky-400 bg-slate-900/80"
                : "border-transparent text-slate-400 hover:text-slate-200"
            }`}
          >
            <span>{tab.label}</span>
          </button>
        ))}
      </div>

      {/* TAB 1: SCREEN 11 - MY CLASSROOM */}
      {activeTab === "classroom" && (
        <div className="mt-6 space-y-6">
          {/* Timetable Section */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6">
            <h3 className="text-base font-bold text-white flex items-center gap-2 mb-3">
              <Clock className="w-4 h-4 text-sky-400" />
              <span>Today&apos;s Class Timetable</span>
            </h3>
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {(classroom?.timetable || []).map((t: any) => (
                <div key={t.batch_id} className="p-4 bg-slate-950/60 border border-slate-800 rounded-xl">
                  <span className="text-[10px] font-mono font-semibold bg-sky-500/10 text-sky-400 border border-sky-500/20 px-2 py-0.5 rounded">
                    Active Batch
                  </span>
                  <h4 className="font-bold text-white text-sm mt-2">{t.batch_name}</h4>
                  <p className="text-xs text-slate-400 mt-1 flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-emerald-400" />
                    <span>{t.schedule}</span>
                  </p>
                  <p className="text-xs text-slate-400 mt-0.5">Faculty: {t.teacher_name}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Purchased Digital Courses & SKUs (Unlocked via Razorpay Webhook) */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <Video className="w-4 h-4 text-emerald-400" />
                <span>Purchased Video Lectures &amp; Test Series (Unlocked)</span>
              </h3>
              <span className="text-xs text-emerald-400 bg-emerald-500/10 px-2.5 py-0.5 rounded-full border border-emerald-500/20">
                {(classroom?.purchased_courses || []).length} Courses Active
              </span>
            </div>

            {(classroom?.purchased_courses || []).length === 0 ? (
              <div className="p-6 text-center bg-slate-950/40 rounded-xl border border-slate-800 text-xs text-slate-400">
                No recorded courses purchased yet. Check available courses in the storefront.
              </div>
            ) : (
              <div className="grid sm:grid-cols-2 gap-4">
                {(classroom?.purchased_courses || []).map((c: any) => (
                  <div key={c.id} className="p-4 bg-slate-950/70 border border-emerald-500/30 rounded-xl flex items-start justify-between">
                    <div>
                      <span className="text-[10px] font-mono font-bold bg-emerald-500/20 text-emerald-300 px-2 py-0.5 rounded uppercase">
                        {c.type}
                      </span>
                      <h4 className="font-bold text-white text-sm mt-2">{c.title}</h4>
                      <p className="text-xs text-slate-400 mt-1 font-mono text-[11px] truncate">
                        Key: {c.resource_key}
                      </p>
                    </div>
                    <a
                      href={c.access_url}
                      target="_blank"
                      rel="noreferrer"
                      className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-xs font-semibold flex items-center gap-1 shadow-sm shrink-0"
                    >
                      <PlayCircle className="w-3.5 h-3.5" />
                      <span>Stream / Launch</span>
                    </a>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Downloadable Study Materials (Google Drive / Cloud Links) */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6">
            <h3 className="text-base font-bold text-white flex items-center gap-2 mb-3">
              <FileText className="w-4 h-4 text-teal-400" />
              <span>Batch Notes &amp; Daily Practice Problems (DPP)</span>
            </h3>

            <div className="space-y-3">
              {(classroom?.study_materials || []).map((m: any) => (
                <div key={m.id} className="p-3.5 bg-slate-950/60 border border-slate-800 rounded-xl flex items-center justify-between">
                  <div>
                    <h5 className="font-bold text-white text-xs">{m.title}</h5>
                    <p className="text-xs text-slate-400 mt-0.5">{m.description}</p>
                    <span className="text-[10px] text-slate-500 mt-0.5 block">Shared on {m.uploaded_at} • {m.file_type}</span>
                  </div>
                  <a
                    href={m.file_url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 px-3 py-1 bg-slate-800 hover:bg-slate-700 text-teal-300 rounded-lg text-xs font-medium border border-slate-700"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Open in Drive / PDF</span>
                  </a>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: SCREEN 12 - PERFORMANCE TRACKER */}
      {activeTab === "analytics" && (
        <div className="mt-6 space-y-6">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
              <span className="text-xs text-slate-400">Moving Average Score</span>
              <p className="text-2xl font-bold text-sky-400 font-mono mt-1">
                {analytics?.overall_average_pct || 88.5}%
              </p>
              <span className="text-[11px] text-slate-500">Across {analytics?.total_assessments || 3} tests</span>
            </div>
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
              <span className="text-xs text-slate-400">Attendance Percentage</span>
              <p className="text-2xl font-bold text-emerald-400 font-mono mt-1">
                {analytics?.attendance_pct || 95.0}%
              </p>
              <span className="text-[11px] text-slate-500">
                {analytics?.present_classes || 19} / {analytics?.total_classes || 20} classes
              </span>
            </div>
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
              <span className="text-xs text-slate-400">At-Risk Tests (&gt;15% Drop)</span>
              <p className="text-2xl font-bold text-red-400 font-mono mt-1">
                {analytics?.at_risk_tests_count || 0}
              </p>
              <span className="text-[11px] text-slate-500">Auto-flagged drop alerts</span>
            </div>
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
              <span className="text-xs text-slate-400">Academic Standing</span>
              <p className="text-xl font-bold text-white mt-1">Top Tier</p>
              <span className="text-[11px] text-emerald-400">Consistent &amp; On Track</span>
            </div>
          </div>

          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6">
            <h3 className="text-base font-bold text-white mb-4">
              Complete Assessment Trajectory &amp; Score History
            </h3>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-800 text-slate-400 bg-slate-950/60">
                    <th className="py-2.5 px-3">Exam Date</th>
                    <th className="py-2.5 px-3">Test Title</th>
                    <th className="py-2.5 px-3">Batch</th>
                    <th className="py-2.5 px-3">Marks</th>
                    <th className="py-2.5 px-3">Percentage</th>
                    <th className="py-2.5 px-3">Teacher Remarks</th>
                    <th className="py-2.5 px-3 text-right">Moving Avg Evaluation</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {(analytics?.exam_history || []).map((exam: any) => (
                    <tr key={exam.assessment_id} className="hover:bg-slate-800/30">
                      <td className="py-2.5 px-3 font-mono text-slate-400">{exam.exam_date}</td>
                      <td className="py-2.5 px-3 font-semibold text-white">{exam.assessment_title}</td>
                      <td className="py-2.5 px-3 text-slate-300">{exam.batch_name}</td>
                      <td className="py-2.5 px-3 font-mono font-bold text-white">
                        {exam.marks_obtained} / {exam.max_marks}
                      </td>
                      <td className="py-2.5 px-3 font-mono text-sky-400 font-bold">
                        {exam.percentage}%
                      </td>
                      <td className="py-2.5 px-3 text-slate-300">
                        {exam.custom_grade || "Good effort"}
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        {exam.risk_flag ? (
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-red-500/20 text-red-300 border border-red-500/40">
                            <AlertTriangle className="w-3 h-3" />
                            Drop &gt;15% Alert
                          </span>
                        ) : (
                          <span className="text-[10px] text-emerald-400 font-semibold">
                            Normal Trajectory
                          </span>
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

      {/* TAB 3: ADAPTIVE AI DIAGNOSTIC QUIZ (NEW REQUIREMENT) */}
      {activeTab === "quiz" && (
        <div className="mt-6 space-y-6">
          {/* Top Intro Card */}
          <div className="bg-gradient-to-r from-sky-950/60 via-slate-900 to-indigo-950/70 border border-sky-500/30 rounded-2xl p-6">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <span className="text-[11px] font-mono font-semibold uppercase px-2.5 py-0.5 rounded-full bg-sky-500/20 text-sky-300 border border-sky-500/30 inline-flex items-center gap-1">
                  <Brain className="w-3.5 h-3.5" />
                  Multi-Level Conceptual Diagnosis Engine
                </span>
                <h3 className="text-xl sm:text-2xl font-bold text-white mt-2">
                  Adaptive Weakness Drill-Down
                </h3>
                <p className="text-xs text-slate-300 mt-1 max-w-2xl leading-relaxed">
                  If you struggle with a subject, our AI engine automatically deconstructs your answers across 4 hierarchical tiers: 
                  <strong className="text-sky-300"> Subject &rarr; Weakest Chapter &rarr; Weakest Topic &rarr; Exact Conceptual Misconception</strong>, and prescribes a 3-step targeted fix.
                </p>
              </div>

              {/* Subject Selector & Launch */}
              <div className="flex items-center gap-2">
                <select
                  value={quizSubject}
                  onChange={(e) => {
                    setQuizSubject(e.target.value);
                    setQuizState("idle");
                  }}
                  className="bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-xs font-semibold text-white focus:outline-none"
                >
                  <option value="Physics">Physics</option>
                  <option value="Chemistry">Chemistry</option>
                  <option value="Mathematics">Mathematics</option>
                </select>

                <button
                  onClick={() => handleStartQuiz(quizSubject)}
                  className="px-5 py-2.5 bg-sky-600 hover:bg-sky-500 text-white rounded-xl text-xs font-semibold flex items-center gap-1.5 shadow-lg shadow-sky-900/30 transition-all shrink-0"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Start Adaptive Diagnostic</span>
                </button>
              </div>
            </div>
          </div>

          {/* QUIZ STATE: IN PROGRESS */}
          {quizState === "in_progress" && quizQuestions.length > 0 && (
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-6 animate-in fade-in">
              {/* Question Navigation & Breadcrumbs */}
              <div className="flex items-center justify-between pb-4 border-b border-slate-800">
                <div className="flex items-center gap-2 text-xs">
                  <span className="font-mono font-bold text-sky-400">
                    Question {currentQIndex + 1} of {quizQuestions.length}
                  </span>
                  <span className="text-slate-500">•</span>
                  <span className="text-slate-300">{quizQuestions[currentQIndex]?.chapter}</span>
                  <span className="text-slate-500">&gt;</span>
                  <span className="text-slate-400">{quizQuestions[currentQIndex]?.topic}</span>
                </div>
                <span className="text-[10px] font-mono font-bold uppercase px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/30">
                  {quizQuestions[currentQIndex]?.difficulty}
                </span>
              </div>

              {/* Question Text */}
              <div>
                <p className="text-sm sm:text-base font-semibold text-white leading-relaxed">
                  {quizQuestions[currentQIndex]?.question_text}
                </p>
                <p className="text-[11px] text-slate-500 mt-1">
                  Concept: {quizQuestions[currentQIndex]?.subtopic_concept}
                </p>
              </div>

              {/* 4 Options Selection */}
              <div className="space-y-2.5">
                {(quizQuestions[currentQIndex]?.options || []).map((optText: string, oIdx: number) => {
                  const isSelected = selectedAnswers[quizQuestions[currentQIndex]?.id] === oIdx;
                  return (
                    <button
                      key={oIdx}
                      type="button"
                      onClick={() => handleSelectOption(quizQuestions[currentQIndex]?.id, oIdx)}
                      className={`w-full p-3.5 rounded-xl border text-left text-xs font-medium transition-all flex items-center justify-between ${
                        isSelected
                          ? "bg-sky-500/20 border-sky-500 text-sky-200 shadow-md"
                          : "bg-slate-950/60 border-slate-800 text-slate-300 hover:border-slate-700"
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <span className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold ${
                          isSelected ? "bg-sky-500 text-slate-950" : "bg-slate-800 text-slate-400"
                        }`}>
                          {String.fromCharCode(65 + oIdx)}
                        </span>
                        <span>{optText}</span>
                      </div>
                      <div className={`w-3.5 h-3.5 rounded-full border ${isSelected ? "border-sky-500 bg-sky-500" : "border-slate-700"}`} />
                    </button>
                  );
                })}
              </div>

              {/* Step Buttons */}
              <div className="flex items-center justify-between pt-4 border-t border-slate-800">
                <button
                  type="button"
                  disabled={currentQIndex === 0}
                  onClick={() => setCurrentQIndex(currentQIndex - 1)}
                  className="px-4 py-2 bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-slate-300 rounded-xl text-xs"
                >
                  &larr; Previous Question
                </button>

                {currentQIndex < quizQuestions.length - 1 ? (
                  <button
                    type="button"
                    onClick={() => setCurrentQIndex(currentQIndex + 1)}
                    className="px-5 py-2 bg-slate-800 hover:bg-slate-700 text-white rounded-xl text-xs font-semibold"
                  >
                    Next Question &rarr;
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={submittingQuiz}
                    onClick={handleSubmitQuiz}
                    className="px-6 py-2.5 bg-sky-600 hover:bg-sky-500 text-white rounded-xl text-xs font-bold shadow-lg shadow-sky-900/40 flex items-center gap-1.5"
                  >
                    <span>{submittingQuiz ? "Analyzing Weakness Tree..." : "Submit & Run Diagnostic"}</span>
                    <Sparkles className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          )}

          {/* QUIZ STATE: RESULT WITH 4-LEVEL HIERARCHICAL WEAKNESS DECOMPOSITION */}
          {quizState === "result" && quizResult && (
            <div className="space-y-6 animate-in zoom-in-95 duration-200">
              {/* Scorecard Banner */}
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <span className="text-xs font-mono font-semibold uppercase text-sky-400">Diagnostic Assessment Completed</span>
                  <h3 className="text-2xl font-extrabold text-white mt-1">
                    Score: {quizResult.score_obtained} / {quizResult.total_questions} ({quizResult.percentage}%)
                  </h3>
                  <p className="text-xs text-slate-400 mt-1">
                    Subject: <strong className="text-white">{quizResult.analysis?.subject}</strong> • Mastery Status:{" "}
                    <span className={`font-bold ${
                      quizResult.analysis?.subject_status === "STRUGGLING"
                        ? "text-red-400"
                        : quizResult.analysis?.subject_status === "MODERATE"
                        ? "text-amber-400"
                        : "text-emerald-400"
                    }`}>
                      {quizResult.analysis?.subject_status}
                    </span>
                  </p>
                </div>

                <button
                  onClick={() => handleStartQuiz(quizSubject)}
                  className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-sky-300 rounded-xl text-xs font-semibold flex items-center gap-1.5 border border-slate-700"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Retest Subject</span>
                </button>
              </div>

              {/* 4-LEVEL HIERARCHICAL DRILL-DOWN CARD (USER REQUIREMENT) */}
              <div className="bg-slate-900 border border-sky-500/40 rounded-2xl p-6 shadow-xl relative overflow-hidden">
                <div className="flex items-center gap-2 mb-4">
                  <Target className="w-5 h-5 text-sky-400" />
                  <h4 className="text-base font-bold text-white">
                    Hierarchical Conceptual Root-Cause Tree
                  </h4>
                </div>

                <div className="grid md:grid-cols-4 gap-4">
                  {/* LEVEL 1 */}
                  <div className="p-4 bg-slate-950/70 border border-slate-800 rounded-xl">
                    <span className="text-[10px] font-mono uppercase text-slate-400 font-bold block">
                      Level 1: Subject
                    </span>
                    <h5 className="font-bold text-white text-base mt-1">{quizResult.analysis?.subject}</h5>
                    <p className="text-xs text-slate-400 mt-1 font-mono">Accuracy: {quizResult.percentage}%</p>
                    <span className={`inline-block mt-2 text-[10px] font-semibold px-2 py-0.5 rounded ${
                      quizResult.percentage < 50 ? "bg-red-500/20 text-red-300" : "bg-emerald-500/20 text-emerald-300"
                    }`}>
                      {quizResult.analysis?.subject_status}
                    </span>
                  </div>

                  {/* LEVEL 2 */}
                  <div className="p-4 bg-slate-950/70 border border-red-500/30 rounded-xl">
                    <span className="text-[10px] font-mono uppercase text-red-400 font-bold block">
                      Level 2: Most Weak Chapter
                    </span>
                    <h5 className="font-bold text-white text-base mt-1">
                      {quizResult.analysis?.weakest_chapter}
                    </h5>
                    <p className="text-xs text-red-400 mt-1 font-mono">
                      Accuracy: {quizResult.analysis?.weakest_chapter_accuracy}%
                    </p>
                    <span className="inline-block mt-2 text-[10px] font-semibold px-2 py-0.5 rounded bg-red-500/20 text-red-300">
                      Major Barrier
                    </span>
                  </div>

                  {/* LEVEL 3 */}
                  <div className="p-4 bg-slate-950/70 border border-amber-500/30 rounded-xl">
                    <span className="text-[10px] font-mono uppercase text-amber-400 font-bold block">
                      Level 3: Most Weak Topic
                    </span>
                    <h5 className="font-bold text-white text-sm mt-1 leading-snug">
                      {quizResult.analysis?.weakest_topic}
                    </h5>
                    <p className="text-xs text-amber-400 mt-1 font-mono">
                      Accuracy: {quizResult.analysis?.weakest_topic_accuracy}%
                    </p>
                    <span className="inline-block mt-2 text-[10px] font-semibold px-2 py-0.5 rounded bg-amber-500/20 text-amber-300">
                      Topic Bottleneck
                    </span>
                  </div>

                  {/* LEVEL 4 */}
                  <div className="p-4 bg-slate-950/70 border border-sky-500/30 rounded-xl">
                    <span className="text-[10px] font-mono uppercase text-sky-400 font-bold block">
                      Level 4: Root Misconception
                    </span>
                    <h5 className="font-bold text-sky-300 text-xs mt-1 leading-snug">
                      {quizResult.analysis?.primary_misconception}
                    </h5>
                    <span className="inline-block mt-2 text-[10px] font-semibold px-2 py-0.5 rounded bg-sky-500/20 text-sky-200">
                      Pinpointed Gap
                    </span>
                  </div>
                </div>

                {/* Conceptual Diagnosis Statement */}
                <div className="mt-4 p-4 bg-red-950/30 border border-red-500/30 rounded-xl text-xs text-red-200 flex items-start gap-3">
                  <AlertTriangle className="w-5 h-5 text-red-400 shrink-0 mt-0.5" />
                  <div>
                    <span className="font-bold text-red-300 block">Detailed Diagnostic Explanation</span>
                    <p className="mt-0.5 leading-relaxed text-red-200/90 font-sans">
                      {quizResult.analysis?.root_cause_diagnosis}
                    </p>
                  </div>
                </div>

                {/* Prescriptive Remediation Action Plan */}
                <div className="mt-5 pt-4 border-t border-slate-800">
                  <h5 className="text-xs font-bold text-white uppercase tracking-wider mb-3 flex items-center gap-1.5">
                    <Lightbulb className="w-4 h-4 text-amber-400" />
                    <span>Personalized 3-Step Remedial Action Plan</span>
                  </h5>
                  <div className="grid sm:grid-cols-3 gap-3 text-xs">
                    <div className="p-3 bg-slate-950/80 border border-slate-800 rounded-xl">
                      <span className="text-[10px] text-teal-400 font-bold block">Step 1 • Conceptual Video</span>
                      <p className="text-slate-200 mt-1 font-medium">{quizResult.analysis?.remedial_plan?.step_1_video}</p>
                    </div>
                    <div className="p-3 bg-slate-950/80 border border-slate-800 rounded-xl">
                      <span className="text-[10px] text-sky-400 font-bold block">Step 2 • Formula Revision</span>
                      <p className="text-slate-200 mt-1 font-medium">{quizResult.analysis?.remedial_plan?.step_2_formula_sheet}</p>
                    </div>
                    <div className="p-3 bg-slate-950/80 border border-slate-800 rounded-xl">
                      <span className="text-[10px] text-amber-400 font-bold block">Step 3 • Targeted Drill</span>
                      <p className="text-slate-200 mt-1 font-medium">{quizResult.analysis?.remedial_plan?.step_3_booster_drill}</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Past Diagnostic Attempts History */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6">
            <h4 className="text-base font-bold text-white mb-3">Diagnostic Attempt History &amp; Trends</h4>
            {quizHistory.length === 0 ? (
              <p className="text-xs text-slate-500 py-6 text-center">No diagnostic quizzes taken yet.</p>
            ) : (
              <div className="space-y-3">
                {quizHistory.map((h) => (
                  <div key={h.id} className="p-3.5 bg-slate-950/60 border border-slate-800 rounded-xl flex items-center justify-between">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-white">{h.subject}</span>
                        <span className="text-xs font-mono font-bold text-sky-400">{h.percentage}%</span>
                      </div>
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        Weakest: <strong className="text-slate-300">{h.analysis?.weakest_chapter}</strong> &gt; {h.analysis?.weakest_topic}
                      </p>
                      <span className="text-[10px] text-slate-500">{h.attempted_at}</span>
                    </div>
                    <button
                      onClick={() => {
                        setQuizResult({
                          score_obtained: h.score,
                          total_questions: h.total,
                          percentage: h.percentage,
                          analysis: h.analysis,
                        });
                        setQuizState("result");
                      }}
                      className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-lg text-xs"
                    >
                      View Breakdown
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

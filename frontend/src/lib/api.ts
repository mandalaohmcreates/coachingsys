export const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

let currentToken: string | null = null;
let currentSubdomain: string = "apex";

export function setToken(token: string) {
  currentToken = token;
  if (typeof window !== "undefined") {
    localStorage.setItem("coaching_pos_token", token);
  }
}

export function getToken(): string | null {
  if (currentToken) return currentToken;
  if (typeof window !== "undefined") {
    currentToken = localStorage.getItem("coaching_pos_token");
  }
  return currentToken;
}

export function setSubdomain(subdomain: string) {
  currentSubdomain = subdomain;
  if (typeof window !== "undefined") {
    localStorage.setItem("coaching_pos_subdomain", subdomain);
  }
}

export function getSubdomain(): string {
  if (typeof window !== "undefined") {
    const saved = localStorage.getItem("coaching_pos_subdomain");
    if (saved) return saved;
  }
  return currentSubdomain;
}

async function request<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
  const token = getToken();
  const subdomain = getSubdomain();

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    "X-Tenant-Subdomain": subdomain,
    ...(options.headers as Record<string, string> || {}),
  };

  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }

  const res = await fetch(`${API_BASE_URL}${endpoint}`, {
    ...options,
    headers,
  });

  if (!res.ok) {
    let errorDetail = "API Error";
    try {
      const errJson = await res.json();
      errorDetail = errJson.detail || errJson.message || JSON.stringify(errJson);
    } catch {
      errorDetail = await res.text();
    }
    throw new Error(errorDetail || `Request failed with status ${res.status}`);
  }

  return res.json();
}

// Auth API
export async function demoSwitchRole(role: "OWNER" | "TEACHER" | "PARENT" | "STUDENT", subdomain: string = "apex") {
  const data = await request<any>("/api/v1/auth/demo-switch", {
    method: "POST",
    body: JSON.stringify({ role, subdomain }),
  });
  setToken(data.access_token);
  setSubdomain(subdomain);
  return data;
}

export async function getTenants() {
  return request<any[]>("/api/v1/auth/tenants");
}

export async function getCurrentUserProfile() {
  return request<any>("/api/v1/auth/me");
}

// Owner POS API
export async function getPOSSummary() {
  return request<any>("/api/v1/owner/pos/summary");
}

export async function getDigitalSKUs() {
  return request<any[]>("/api/v1/owner/skus");
}

export async function createDigitalSKU(data: { title: string; type: string; price: number; s3_resource_key?: string }) {
  return request<any>("/api/v1/owner/skus", {
    method: "POST",
    body: JSON.stringify(data),
  });
}

export async function getTeachers() {
  return request<any[]>("/api/v1/owner/teachers");
}

export async function addTeacher(data: { full_name: string; phone: string; email?: string; monthly_salary: number }) {
  return request<any>("/api/v1/owner/teachers", {
    method: "POST",
    body: JSON.stringify(data),
  });
}

export async function updateTeacherSalary(teacherId: string, monthly_salary: number) {
  return request<any>(`/api/v1/owner/teachers/${teacherId}/salary`, {
    method: "PATCH",
    body: JSON.stringify({ monthly_salary }),
  });
}

export async function toggleSoloEducator(owner_is_teacher: boolean) {
  return request<any>("/api/v1/owner/settings/solo-educator", {
    method: "PATCH",
    body: JSON.stringify({ owner_is_teacher }),
  });
}

export async function getBatches() {
  return request<any[]>("/api/v1/owner/batches");
}

export async function createBatch(data: { name: string; teacher_id?: string; schedule_cron?: string; monthly_fee: number }) {
  return request<any>("/api/v1/owner/batches", {
    method: "POST",
    body: JSON.stringify(data),
  });
}

export async function getExpenses() {
  return request<any[]>("/api/v1/owner/expenses");
}

export async function addExpense(data: { category: string; amount: number; recipient_teacher_id?: string; notes?: string }) {
  return request<any>("/api/v1/owner/expenses", {
    method: "POST",
    body: JSON.stringify(data),
  });
}

export async function sendBulkReminders() {
  return request<any>("/api/v1/owner/reminders/bulk", {
    method: "POST",
  });
}

// Attendance API
export async function getAttendanceRoster(batchId: string, classDate?: string) {
  const query = classDate ? `?class_date=${classDate}` : "";
  return request<any>(`/api/v1/attendance/batch/${batchId}${query}`);
}

export async function markAttendance(batchId: string, records: { student_id: string; status: "PRESENT" | "ABSENT" | "LATE" }[], classDate?: string) {
  return request<any>("/api/v1/attendance/mark", {
    method: "POST",
    body: JSON.stringify({
      batch_id: batchId,
      class_date: classDate,
      records,
    }),
  });
}

export async function getAttendanceStats(batchId: string) {
  return request<any>(`/api/v1/attendance/stats/${batchId}`);
}

// Academics API
export async function getAssessments(batchId?: string) {
  const query = batchId ? `?batch_id=${batchId}` : "";
  return request<any[]>(`/api/v1/academics/assessments${query}`);
}

export async function createAssessment(data: { batch_id: string; title: string; max_marks: number; exam_date?: string; answer_key_url?: string }) {
  return request<any>("/api/v1/academics/assessments", {
    method: "POST",
    body: JSON.stringify(data),
  });
}

export async function updateAssessmentAnswerKey(assessmentId: string, answer_key_url: string) {
  return request<any>(`/api/v1/academics/assessments/${assessmentId}/answer-key`, {
    method: "PATCH",
    body: JSON.stringify({ answer_key_url }),
  });
}

export async function getAssessmentGradebook(assessmentId: string) {
  return request<any>(`/api/v1/academics/assessments/${assessmentId}/gradebook`);
}

export async function submitGrades(
  assessmentId: string, 
  grades: { student_id: string; marks_obtained: number; custom_grade?: string; student_answer_sheet_url?: string }[]
) {
  return request<any>(`/api/v1/academics/assessments/${assessmentId}/grades`, {
    method: "POST",
    body: JSON.stringify({ grades }),
  });
}

// Public Leads API
export async function bookDemoLead(data: { student_name: string; parent_phone: string; interested_batch_id?: string; demo_date?: string; subdomain?: string }) {
  return request<any>("/api/v1/leads/demo", {
    method: "POST",
    body: JSON.stringify(data),
  });
}

export async function getLeadsPipeline() {
  return request<any[]>("/api/v1/leads/owner/list");
}

export async function convertLeadToStudent(leadId: string) {
  return request<any>(`/api/v1/leads/owner/${leadId}/convert`, {
    method: "POST",
  });
}

// Portals API
export async function getTeacherProfile() {
  return request<any>("/api/v1/portals/teacher/profile");
}

export async function getTeacherAnswerSheetRequests() {
  return request<any[]>("/api/v1/portals/teacher/answer-sheet-requests");
}

export async function fulfillAnswerSheetRequest(requestId: string, student_answer_sheet_url: string) {
  return request<any>("/api/v1/portals/teacher/fulfill-answer-sheet", {
    method: "POST",
    body: JSON.stringify({
      request_id: requestId,
      student_answer_sheet_url,
    }),
  });
}

export async function getParentOverview() {
  return request<any>("/api/v1/portals/parent/overview");
}

export async function requestParentAnswerSheet(assessmentId: string, studentId: string, notes?: string) {
  return request<any>("/api/v1/portals/parent/request-answer-sheet", {
    method: "POST",
    body: JSON.stringify({
      assessment_id: assessmentId,
      student_id: studentId,
      notes,
    }),
  });
}

export async function getParentInvoices() {
  return request<any[]>("/api/v1/portals/parent/invoices");
}

export async function simulateUPIPay(invoiceId: string, paymentMethod: string = "UPI_GPAY") {
  return request<any>("/api/v1/portals/parent/pay-upi-simulate", {
    method: "POST",
    body: JSON.stringify({
      invoice_id: invoiceId,
      payment_method: paymentMethod,
    }),
  });
}

export async function getStudentClassroom() {
  return request<any>("/api/v1/portals/student/classroom");
}

export async function getStudentAnalytics() {
  return request<any>("/api/v1/portals/student/analytics");
}

// Adaptive Diagnostic Quiz API
export async function getAdaptiveQuizQuestions(subject: string = "Physics") {
  return request<any[]>(`/api/v1/portals/student/quiz/questions?subject=${encodeURIComponent(subject)}`);
}

export async function submitAdaptiveQuiz(subject: string, answers: { question_id: string; selected_option_index: number }[]) {
  return request<any>("/api/v1/portals/student/quiz/submit", {
    method: "POST",
    body: JSON.stringify({ subject, answers }),
  });
}

export async function getQuizHistory() {
  return request<any[]>("/api/v1/portals/student/quiz/history");
}

export async function getLiveWhatsAppLogs() {
  return request<any[]>("/api/v1/portals/whatsapp/logs");
}

export async function uploadStudyMaterial(data: { batch_id: string; title: string; description?: string; file_url: string; file_type?: string }) {
  return request<any>("/api/v1/portals/teacher/materials", {
    method: "POST",
    body: JSON.stringify(data),
  });
}

export async function getBatchMaterials(batchId: string) {
  return request<any[]>(`/api/v1/portals/teacher/materials/${batchId}`);
}

// AI Exam Proctoring & CCTV Monitoring API
export async function getAICameras() {
  return request<any[]>("/api/ai/cameras");
}

export async function getAICameraHealth(cameraId: string) {
  return request<any>(`/api/ai/cameras/${cameraId}/health`);
}

export async function getAISessions() {
  return request<any[]>("/api/ai/sessions");
}

export async function getAISessionSeats(sessionId: string) {
  return request<any>(`/api/ai/sessions/${sessionId}/seats`);
}

export async function getAIEvents(params?: { category?: string; review_status?: string; exam_id?: string }) {
  const query = new URLSearchParams();
  if (params?.category) query.append("category", params.category);
  if (params?.review_status) query.append("review_status", params.review_status);
  if (params?.exam_id) query.append("exam_id", params.exam_id);
  const qs = query.toString() ? `?${query.toString()}` : "";
  return request<any[]>(`/api/ai/events${qs}`);
}

export async function reviewAIEvent(eventId: string, data: { review_status: string; notes?: string }) {
  return request<any>(`/api/ai/events/${eventId}/review`, {
    method: "PATCH",
    body: JSON.stringify(data),
  });
}

export async function getAIModels() {
  return request<any>("/api/ai/models");
}

export async function getAITrainingStatus() {
  return request<any>("/api/ai/training/status");
}

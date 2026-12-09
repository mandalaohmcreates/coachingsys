"use client";

import React, { useState } from "react";
import { X, CheckCircle2, QrCode, ArrowRight, ShieldCheck, Download, ExternalLink, Loader2 } from "lucide-react";
import { simulateUPIPay, API_BASE_URL } from "@/lib/api";

interface InvoiceData {
  id: string;
  title: string;
  student_name: string;
  amount_due: number;
  due_date: string;
  upi_payment_url?: string;
}

interface Props {
  invoice: InvoiceData | null;
  onClose: () => void;
  onPaymentSuccess?: () => void;
}

export default function UPIPaymentModal({ invoice, onClose, onPaymentSuccess }: Props) {
  const [selectedApp, setSelectedApp] = useState<string>("UPI_GPAY");
  const [loading, setLoading] = useState<boolean>(false);
  const [paidResult, setPaidResult] = useState<{ receipt_url: string; message: string } | null>(null);

  if (!invoice) return null;

  const handlePay = async () => {
    try {
      setLoading(true);
      const res = await simulateUPIPay(invoice.id, selectedApp);
      setPaidResult({
        receipt_url: res.receipt_pdf_url,
        message: res.message,
      });
      if (onPaymentSuccess) {
        onPaymentSuccess();
      }
    } catch (err: any) {
      alert(`Payment failed: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  const getFullReceiptUrl = (relativeUrl: string) => {
    if (relativeUrl.startsWith("http")) return relativeUrl;
    return `${API_BASE_URL}${relativeUrl}`;
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
      <div 
        className="bg-slate-900 border border-slate-700/80 rounded-2xl w-full max-w-md overflow-hidden shadow-2xl text-slate-100"
        role="dialog"
        aria-modal="true"
        aria-label="Razorpay 1-Click UPI Payment"
      >
        {/* Header */}
        <div className="bg-gradient-to-r from-emerald-950 via-teal-950 to-slate-900 p-5 border-b border-emerald-500/20 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center text-emerald-400">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-semibold text-white text-base">Razorpay UPI Checkout</h3>
              <p className="text-xs text-emerald-300/80">Zero-Chasing Fee Recovery Loop</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-lg hover:bg-white/10 text-slate-400 hover:text-white transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {paidResult ? (
          <div className="p-6 text-center space-y-4">
            <div className="w-16 h-16 rounded-full bg-emerald-500/20 border-2 border-emerald-500 text-emerald-400 flex items-center justify-center mx-auto animate-bounce">
              <CheckCircle2 className="w-10 h-10" />
            </div>
            <div>
              <h4 className="text-xl font-bold text-white">Payment Confirmed!</h4>
              <p className="text-sm text-emerald-300 mt-1">₹{invoice.amount_due.toLocaleString()} received via {selectedApp.replace("UPI_", "")}</p>
              <p className="text-xs text-slate-400 mt-2">
                Webhook signature verified. Course / SKU unlocked and official PDF receipt sent to WhatsApp.
              </p>
            </div>

            <div className="pt-3 border-t border-slate-800 space-y-2.5">
              <a
                href={getFullReceiptUrl(paidResult.receipt_url)}
                target="_blank"
                rel="noreferrer"
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl font-medium text-sm transition-all shadow-lg shadow-emerald-900/30"
              >
                <Download className="w-4 h-4" />
                Download Official PDF Receipt
              </a>
              <button
                onClick={onClose}
                className="w-full py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-sm transition-colors"
              >
                Close & Return
              </button>
            </div>
          </div>
        ) : (
          <div className="p-6 space-y-5">
            {/* Invoice summary card */}
            <div className="bg-slate-800/80 rounded-xl p-4 border border-slate-700 flex items-center justify-between">
              <div>
                <p className="text-xs text-slate-400">Student: {invoice.student_name}</p>
                <h4 className="font-semibold text-white text-sm">{invoice.title}</h4>
                <p className="text-xs text-slate-400 mt-0.5">Due Date: {invoice.due_date}</p>
              </div>
              <div className="text-right">
                <span className="text-xs text-slate-400">Total Due</span>
                <p className="text-xl font-bold text-emerald-400">₹{invoice.amount_due.toLocaleString()}</p>
              </div>
            </div>

            {/* UPI Apps selection */}
            <div>
              <label className="text-xs font-semibold text-slate-300 uppercase tracking-wider block mb-2.5">
                Select UPI Payment Mode
              </label>
              <div className="grid grid-cols-2 gap-2.5">
                {[
                  { id: "UPI_GPAY", name: "Google Pay", color: "hover:border-blue-500" },
                  { id: "UPI_PHONEPE", name: "PhonePe", color: "hover:border-purple-500" },
                  { id: "UPI_PAYTM", name: "Paytm UPI", color: "hover:border-cyan-500" },
                  { id: "UPI_BHIM", name: "BHIM / Any UPI", color: "hover:border-emerald-500" },
                ].map((app) => (
                  <button
                    key={app.id}
                    type="button"
                    onClick={() => setSelectedApp(app.id)}
                    className={`flex items-center justify-between p-3 rounded-xl border text-left transition-all ${
                      selectedApp === app.id
                        ? "bg-emerald-500/10 border-emerald-500 text-emerald-300"
                        : "bg-slate-800/50 border-slate-700 text-slate-300 " + app.color
                    }`}
                  >
                    <span className="text-xs font-medium">{app.name}</span>
                    <div
                      className={`w-3.5 h-3.5 rounded-full border flex items-center justify-center ${
                        selectedApp === app.id
                          ? "border-emerald-500 bg-emerald-500"
                          : "border-slate-600"
                      }`}
                    >
                      {selectedApp === app.id && <div className="w-1.5 h-1.5 rounded-full bg-slate-950" />}
                    </div>
                  </button>
                ))}
              </div>
            </div>

            {/* UPI Deep link preview */}
            <div className="p-3 bg-slate-950/70 border border-slate-800 rounded-xl text-left">
              <div className="flex items-center justify-between text-[11px] text-slate-400 mb-1">
                <span className="font-mono">NPCI UPI Intent VPA</span>
                <span className="text-emerald-400 font-semibold">Instant Webhook</span>
              </div>
              <p className="text-xs font-mono text-slate-300 truncate">
                {invoice.upi_payment_url || `upi://pay?pa=apex.fees@razorpay&am=${invoice.amount_due}&cu=INR`}
              </p>
            </div>

            {/* Action buttons */}
            <div className="space-y-2 pt-2">
              <button
                onClick={handlePay}
                disabled={loading}
                className="w-full py-3 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white rounded-xl font-semibold text-sm transition-all flex items-center justify-center gap-2 shadow-lg shadow-emerald-900/40"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Verifying Razorpay Webhook...</span>
                  </>
                ) : (
                  <>
                    <span>1-Click Pay ₹{invoice.amount_due.toLocaleString()}</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
              <p className="text-[11px] text-slate-400 text-center">
                Simulates Razorpay <code className="text-emerald-400">payment_link.paid</code> webhook event.
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

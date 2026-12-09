"use client";

import React, { useEffect, useState } from "react";
import { MessageSquare, X, CheckCheck, Bell, RefreshCw, Send, DollarSign } from "lucide-react";
import { getLiveWhatsAppLogs } from "@/lib/api";

export interface WhatsAppMessage {
  id: string;
  template: string;
  to_phone: string;
  message: string;
  meta_payload: any;
  status: string;
  cost_inr: number;
  timestamp: string;
}

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onNewMessageCount?: (count: number) => void;
}

export default function WhatsAppDrawer({ isOpen, onClose, onNewMessageCount }: Props) {
  const [logs, setLogs] = useState<WhatsAppMessage[]>([]);
  const [loading, setLoading] = useState(false);

  const fetchLogs = async () => {
    try {
      setLoading(true);
      const data = await getLiveWhatsAppLogs();
      setLogs(data);
      if (onNewMessageCount) {
        onNewMessageCount(data.length);
      }
    } catch (e) {
      console.error("Failed to load WhatsApp logs", e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLogs();
    const interval = setInterval(fetchLogs, 4000);
    return () => clearInterval(interval);
  }, []);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 overflow-hidden bg-black/50 backdrop-blur-xs flex justify-end transition-all">
      <div 
        className="w-full max-w-md bg-slate-900 border-l border-emerald-500/30 text-slate-100 flex flex-col h-full shadow-2xl animate-in slide-in-from-right duration-200"
        role="dialog"
        aria-modal="true"
        aria-label="Meta WhatsApp Cloud API Live Feed"
      >
        {/* Header */}
        <div className="p-4 bg-emerald-950/80 border-b border-emerald-500/30 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-full bg-emerald-500/20 border border-emerald-400/50 flex items-center justify-center text-emerald-400">
              <MessageSquare className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-semibold text-white flex items-center gap-1.5 text-base">
                Meta WhatsApp Cloud API
                <span className="text-[10px] bg-emerald-500/20 text-emerald-300 font-mono px-1.5 py-0.5 rounded border border-emerald-500/30">
                  LIVE
                </span>
              </h2>
              <p className="text-xs text-emerald-300/80">Utility Templates (~₹0.115 / delivered msg)</p>
            </div>
          </div>
          <div className="flex items-center gap-1">
            <button
              onClick={fetchLogs}
              title="Refresh messages"
              className="p-1.5 rounded-lg hover:bg-white/10 text-slate-300 hover:text-white transition-colors"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
            </button>
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg hover:bg-white/10 text-slate-300 hover:text-white transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Info Banner */}
        <div className="bg-emerald-900/30 px-4 py-2 border-b border-emerald-500/20 flex items-center justify-between text-xs text-emerald-200">
          <span>Active Loop: Anti-Bunking & Fee Alerts</span>
          <span className="font-mono bg-emerald-500/20 px-2 py-0.5 rounded">{logs.length} Delivered</span>
        </div>

        {/* Message Feed */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3.5">
          {logs.length === 0 ? (
            <div className="h-64 flex flex-col items-center justify-center text-slate-400 text-center p-6">
              <Send className="w-8 h-8 mb-2 opacity-40 text-emerald-400" />
              <p className="text-sm font-medium">No alerts dispatched yet</p>
              <p className="text-xs text-slate-500 mt-1">
                Mark a student Absent in Teacher Portal or click Pay UPI in Parent Portal to see instant WhatsApp messages.
              </p>
            </div>
          ) : (
            logs.map((log) => {
              const isAbsent = log.template.includes("absent");
              const isFee = log.template.includes("fee") || log.template.includes("reminder");
              const isReceipt = log.template.includes("receipt");
              const isDemo = log.template.includes("demo");

              return (
                <div
                  key={log.id}
                  className="bg-slate-800/90 border border-slate-700/80 rounded-xl p-3.5 shadow-md relative hover:border-emerald-500/40 transition-colors"
                >
                  <div className="flex items-center justify-between mb-2">
                    <span
                      className={`text-[11px] font-semibold px-2 py-0.5 rounded-full border ${
                        isAbsent
                          ? "bg-red-500/20 text-red-300 border-red-500/30"
                          : isFee
                          ? "bg-amber-500/20 text-amber-300 border-amber-500/30"
                          : isReceipt
                          ? "bg-emerald-500/20 text-emerald-300 border-emerald-500/30"
                          : "bg-blue-500/20 text-blue-300 border-blue-500/30"
                      }`}
                    >
                      {isAbsent
                        ? "🚨 Anti-Bunking Alert"
                        : isFee
                        ? "💳 1-Click Fee Link"
                        : isReceipt
                        ? "✅ Official PDF Receipt"
                        : "🎉 Demo Confirmation"}
                    </span>
                    <span className="text-[11px] text-slate-400 font-mono">{log.timestamp}</span>
                  </div>

                  <p className="text-xs text-slate-200 whitespace-pre-wrap leading-relaxed bg-slate-900/60 p-2.5 rounded-lg border border-slate-700/40 font-sans">
                    {log.message}
                  </p>

                  <div className="mt-2.5 flex items-center justify-between text-[11px] text-slate-400 pt-1 border-t border-slate-700/50">
                    <span className="font-mono flex items-center gap-1 text-slate-300">
                      To: <span className="text-emerald-400 font-medium">+91 {log.to_phone}</span>
                    </span>
                    <div className="flex items-center gap-2">
                      <span className="text-slate-400">Meta Utility ~₹0.115</span>
                      <span className="flex items-center gap-0.5 text-emerald-400 font-medium">
                        <CheckCheck className="w-3.5 h-3.5" />
                        {log.status}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Footer */}
        <div className="p-3 bg-slate-950 border-t border-slate-800 text-[11px] text-slate-400 flex items-center justify-between">
          <span>Meta Cloud API Version 19.0</span>
          <span className="text-emerald-400">High-Concurrency Queue Ready</span>
        </div>
      </div>
    </div>
  );
}

"use client";

import React, { useState } from "react";
import { X, Check, Copy, ExternalLink, HelpCircle, ArrowRight, ShieldCheck, FileText } from "lucide-react";

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onUseLink?: (link: string) => void;
}

export default function GoogleDriveGuideModal({ isOpen, onClose, onUseLink }: Props) {
  const [testLink, setTestLink] = useState("");
  const [isValid, setIsValid] = useState<boolean | null>(null);

  if (!isOpen) return null;

  const handleValidate = (val: string) => {
    setTestLink(val);
    if (!val) {
      setIsValid(null);
      return;
    }
    const isDrive = val.includes("drive.google.com") || val.includes("docs.google.com") || val.startsWith("https://");
    setIsValid(isDrive);
  };

  const handleApply = () => {
    if (onUseLink && testLink) {
      onUseLink(testLink);
      onClose();
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-xs p-4">
      <div 
        className="bg-slate-900 border border-slate-700 rounded-2xl w-full max-w-lg overflow-hidden shadow-2xl text-slate-100 animate-in fade-in zoom-in-95 duration-150"
        role="dialog"
        aria-modal="true"
        aria-label="Google Drive Upload & Sharing Guide"
      >
        {/* Header */}
        <div className="bg-gradient-to-r from-teal-950 via-slate-900 to-indigo-950 p-5 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-xl bg-teal-500/20 border border-teal-500/40 flex items-center justify-center text-teal-400">
              <FileText className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-white text-base">Google Drive 3-Step Upload Guide</h3>
              <p className="text-xs text-teal-300/90">How to share PDFs with Students &amp; Parents</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-white/10 text-slate-400 hover:text-white transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* 3 Step Walkthrough */}
        <div className="p-6 space-y-4">
          <div className="space-y-3">
            {/* Step 1 */}
            <div className="flex items-start gap-3 bg-slate-950/60 p-3.5 rounded-xl border border-slate-800">
              <div className="w-6 h-6 rounded-full bg-teal-600 text-white flex items-center justify-center text-xs font-bold shrink-0 mt-0.5">
                1
              </div>
              <div className="text-xs">
                <p className="font-bold text-white">Upload PDF to Google Drive</p>
                <p className="text-slate-400 mt-0.5 leading-relaxed">
                  Open <a href="https://drive.google.com" target="_blank" rel="noreferrer" className="text-teal-400 hover:underline inline-flex items-center gap-0.5">drive.google.com <ExternalLink className="w-3 h-3" /></a>, click <strong className="text-slate-200">+ New</strong> &rarr; <strong className="text-slate-200">File upload</strong>, and select your evaluated answer sheets or lecture notes.
                </p>
              </div>
            </div>

            {/* Step 2 */}
            <div className="flex items-start gap-3 bg-slate-950/60 p-3.5 rounded-xl border border-slate-800">
              <div className="w-6 h-6 rounded-full bg-teal-600 text-white flex items-center justify-center text-xs font-bold shrink-0 mt-0.5">
                2
              </div>
              <div className="text-xs">
                <p className="font-bold text-white">Set Sharing to &quot;Anyone with the link&quot;</p>
                <p className="text-slate-400 mt-0.5 leading-relaxed">
                  Right-click the file &rarr; select <strong className="text-slate-200">Share</strong> &rarr; under <em>General access</em>, switch from <span className="text-amber-400 font-semibold">Restricted</span> to <span className="text-emerald-400 font-semibold">&quot;Anyone with the link can view&quot;</span>.
                </p>
              </div>
            </div>

            {/* Step 3 */}
            <div className="flex items-start gap-3 bg-slate-950/60 p-3.5 rounded-xl border border-slate-800">
              <div className="w-6 h-6 rounded-full bg-teal-600 text-white flex items-center justify-center text-xs font-bold shrink-0 mt-0.5">
                3
              </div>
              <div className="text-xs">
                <p className="font-bold text-white">Copy Link &amp; Paste Here</p>
                <p className="text-slate-400 mt-0.5 leading-relaxed">
                  Click <strong className="text-slate-200">Copy link</strong>. Paste it below or directly into the answer sheet / notes field. Our system will generate secure 1-click viewers for parents and students.
                </p>
              </div>
            </div>
          </div>

          {/* Test Link Field */}
          <div className="pt-2 border-t border-slate-800">
            <label className="text-xs font-semibold text-slate-300 block mb-1.5">
              Paste Your Copied Google Drive Link to Test &amp; Apply:
            </label>
            <div className="relative">
              <input
                type="url"
                value={testLink}
                onChange={(e) => handleValidate(e.target.value)}
                placeholder="https://drive.google.com/file/d/1A2B3C.../view?usp=sharing"
                className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-teal-500 font-mono"
              />
            </div>

            {isValid === true && (
              <p className="text-[11px] text-emerald-400 mt-1 flex items-center gap-1 font-medium">
                <Check className="w-3.5 h-3.5" /> Valid cloud storage link format detected!
              </p>
            )}
            {isValid === false && (
              <p className="text-[11px] text-amber-400 mt-1">
                Please make sure link begins with https://drive.google.com/
              </p>
            )}
          </div>

          {/* Buttons */}
          <div className="flex items-center gap-2 pt-2">
            {onUseLink && testLink ? (
              <button
                onClick={handleApply}
                className="flex-1 py-2.5 bg-teal-600 hover:bg-teal-500 text-white rounded-xl text-xs font-semibold transition-colors flex items-center justify-center gap-1.5"
              >
                <span>Apply Link to Form</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            ) : (
              <a
                href="https://drive.google.com"
                target="_blank"
                rel="noreferrer"
                className="flex-1 py-2.5 bg-slate-800 hover:bg-slate-700 text-teal-300 rounded-xl text-xs font-semibold text-center border border-slate-700 flex items-center justify-center gap-1.5 transition-colors"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>Open Google Drive in New Tab</span>
              </a>
            )}
            <button
              onClick={onClose}
              className="px-4 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

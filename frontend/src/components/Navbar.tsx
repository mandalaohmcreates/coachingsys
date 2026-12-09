"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { 
  Building2, UserCheck, Shield, GraduationCap, Users, User,
  MessageSquare, ChevronDown, Check, Sparkles, Layers
} from "lucide-react";
import { demoSwitchRole, setSubdomain, getSubdomain } from "@/lib/api";
import WhatsAppDrawer from "./WhatsAppDrawer";

export default function Navbar() {
  const pathname = usePathname();
  const [currentRole, setCurrentRole] = useState<string>("PUBLIC");
  const [tenantSubdomain, setTenant] = useState<string>("apex");
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [waCount, setWaCount] = useState(0);

  useEffect(() => {
    setTenant(getSubdomain());
  }, []);

  const handleRoleSwitch = async (role: "OWNER" | "TEACHER" | "PARENT" | "STUDENT", targetPath: string) => {
    try {
      await demoSwitchRole(role, tenantSubdomain);
      setCurrentRole(role);
      window.location.href = targetPath;
    } catch (e: any) {
      console.error("Demo switch error", e);
      window.location.href = targetPath;
    }
  };

  const handleTenantChange = (newTenant: string) => {
    setSubdomain(newTenant);
    setTenant(newTenant);
    window.location.reload();
  };

  return (
    <>
      <header className="sticky top-0 z-40 bg-slate-900/95 backdrop-blur-md border-b border-slate-800 text-slate-100">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            {/* Left: Institute Brand */}
            <div className="flex items-center gap-3">
              <Link href="/" className="flex items-center gap-2.5 group">
                <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-emerald-600 to-teal-400 flex items-center justify-center text-white shadow-lg shadow-emerald-900/30 group-hover:scale-105 transition-transform">
                  <Building2 className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-white text-base tracking-tight">
                      {tenantSubdomain === "apex" ? "Apex IIT-JEE & Medical" : "Zenith Commerce & CA"}
                    </span>
                    <span className="text-[10px] font-mono bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 px-1.5 py-0.5 rounded">
                      {tenantSubdomain}.coachingpos.com
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-400">Multi-tenant B2B SaaS • 4 Isolated Portals</p>
                </div>
              </Link>
            </div>

            {/* Center: 4 Portals Navigation */}
            <nav className="hidden md:flex items-center gap-1 bg-slate-950/60 p-1 rounded-xl border border-slate-800/80">
              <Link
                href="/"
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                  pathname === "/"
                    ? "bg-slate-800 text-white shadow-xs border border-slate-700"
                    : "text-slate-400 hover:text-slate-200 hover:bg-slate-800/40"
                }`}
              >
                <span>🌐 Public Demo</span>
              </Link>
              <button
                onClick={() => handleRoleSwitch("OWNER", "/owner")}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                  pathname.startsWith("/owner")
                    ? "bg-emerald-600 text-white shadow-xs"
                    : "text-slate-400 hover:text-slate-200 hover:bg-slate-800/40"
                }`}
              >
                <Shield className="w-3.5 h-3.5" />
                <span>Owner POS</span>
              </button>
              <button
                onClick={() => handleRoleSwitch("TEACHER", "/teacher")}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                  pathname.startsWith("/teacher")
                    ? "bg-teal-600 text-white shadow-xs"
                    : "text-slate-400 hover:text-slate-200 hover:bg-slate-800/40"
                }`}
              >
                <UserCheck className="w-3.5 h-3.5" />
                <span>Teacher</span>
              </button>
              <button
                onClick={() => handleRoleSwitch("PARENT", "/parent")}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                  pathname.startsWith("/parent")
                    ? "bg-indigo-600 text-white shadow-xs"
                    : "text-slate-400 hover:text-slate-200 hover:bg-slate-800/40"
                }`}
              >
                <Users className="w-3.5 h-3.5" />
                <span>Parent</span>
              </button>
              <button
                onClick={() => handleRoleSwitch("STUDENT", "/student")}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                  pathname.startsWith("/student")
                    ? "bg-sky-600 text-white shadow-xs"
                    : "text-slate-400 hover:text-slate-200 hover:bg-slate-800/40"
                }`}
              >
                <GraduationCap className="w-3.5 h-3.5" />
                <span>Student</span>
              </button>
            </nav>

            {/* Right: Tenant switch & WhatsApp Drawer */}
            <div className="flex items-center gap-2.5">
              {/* Tenant selector */}
              <div className="relative hidden lg:block">
                <select
                  value={tenantSubdomain}
                  onChange={(e) => handleTenantChange(e.target.value)}
                  className="bg-slate-800 text-slate-200 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs font-medium focus:outline-none focus:border-emerald-500 cursor-pointer"
                  title="Switch Coaching Institute Tenant"
                >
                  <option value="apex">Apex IIT-JEE (Multi-Teacher)</option>
                  <option value="zenith">Zenith CA (Solo-Educator)</option>
                </select>
              </div>

              {/* WhatsApp Live Feed Button */}
              <button
                onClick={() => setDrawerOpen(true)}
                className="relative flex items-center gap-1.5 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 px-3 py-1.5 rounded-xl text-xs font-medium transition-all shadow-xs"
                title="View real-time WhatsApp Cloud API utility alerts"
              >
                <span className="relative flex h-2 w-2">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
                </span>
                <MessageSquare className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">WhatsApp Loop</span>
                {waCount > 0 && (
                  <span className="bg-emerald-500 text-slate-950 font-bold text-[10px] px-1.5 py-0.2 rounded-full">
                    {waCount}
                  </span>
                )}
              </button>
            </div>
          </div>
        </div>

        {/* Mobile secondary bar */}
        <div className="md:hidden flex items-center justify-between px-4 py-2 bg-slate-950/80 border-t border-slate-800/60 overflow-x-auto text-xs">
          <Link href="/" className={`px-2.5 py-1 rounded ${pathname === "/" ? "bg-slate-800 text-white" : "text-slate-400"}`}>Public</Link>
          <button onClick={() => handleRoleSwitch("OWNER", "/owner")} className={`px-2.5 py-1 rounded ${pathname.startsWith("/owner") ? "bg-emerald-600 text-white" : "text-slate-400"}`}>Owner</button>
          <button onClick={() => handleRoleSwitch("TEACHER", "/teacher")} className={`px-2.5 py-1 rounded ${pathname.startsWith("/teacher") ? "bg-teal-600 text-white" : "text-slate-400"}`}>Teacher</button>
          <button onClick={() => handleRoleSwitch("PARENT", "/parent")} className={`px-2.5 py-1 rounded ${pathname.startsWith("/parent") ? "bg-indigo-600 text-white" : "text-slate-400"}`}>Parent</button>
          <button onClick={() => handleRoleSwitch("STUDENT", "/student")} className={`px-2.5 py-1 rounded ${pathname.startsWith("/student") ? "bg-sky-600 text-white" : "text-slate-400"}`}>Student</button>
        </div>
      </header>

      {/* Slide-out Meta WhatsApp Cloud API Live Log Feed */}
      <WhatsAppDrawer
        isOpen={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        onNewMessageCount={(cnt) => setWaCount(cnt)}
      />
    </>
  );
}

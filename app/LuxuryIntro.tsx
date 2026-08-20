"use client";

import { useEffect, useState } from "react";

export default function LuxuryIntro() {
  const [visible, setVisible] = useState(false);
  const [leaving, setLeaving] = useState(false);

  useEffect(() => {
    try {
      if (sessionStorage.getItem("seraan_intro_seen") === "1") return;
      sessionStorage.setItem("seraan_intro_seen", "1");
    } catch { /* session storage can be unavailable */ }
    setVisible(true);
    const leave = window.setTimeout(() => setLeaving(true), 1450);
    const hide = window.setTimeout(() => setVisible(false), 2200);
    return () => { window.clearTimeout(leave); window.clearTimeout(hide); };
  }, []);

  if (!visible) return null;
  return (
    <div className={`luxury-intro ${leaving ? "leaving" : ""}`} aria-hidden="true">
      <div className="luxury-intro-glow" />
      <div className="luxury-intro-copy"><span>S</span><span>E</span><span>R</span><span>A</span><span>A</span><span>N</span><small>COLLECTION</small></div>
      <div className="luxury-intro-line"><i /></div>
    </div>
  );
}

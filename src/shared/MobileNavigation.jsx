import React, { useEffect } from "react";
import { X } from "lucide-react";
import "../styles/mobile-navigation.css";

export function useMobileNavDismiss(open, setOpen, breakpoint) {
  useEffect(() => {
    if (!open) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (event) => {
      if (event.key === "Escape") setOpen(false);
    };
    const onResize = () => {
      if (window.innerWidth > breakpoint) setOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("resize", onResize);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("resize", onResize);
    };
  }, [open, setOpen, breakpoint]);
}

export function MobileNavBackdrop({ open, onClose }) {
  return open ? <button type="button" className="mobile-nav-backdrop" aria-label="Close navigation" onClick={onClose} /> : null;
}

export function MobileNavClose({ onClose }) {
  return <button type="button" className="mobile-nav-close" aria-label="Close navigation" onClick={onClose}><X size={20} /></button>;
}

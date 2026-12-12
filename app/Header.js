"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { PWAInstallButton } from "@/components/ui/PWAComponents";

const NAV_ITEMS = [
  { href: "/", label: "Dashboard" },
  { href: "/lab", label: "Lab" },
];

export default function Header() {
  const [isOpen, setIsOpen] = useState(false);
  const pathname = usePathname();

  const toggleMenu = () => setIsOpen((prev) => !prev);
  const closeMenu = () => setIsOpen(false);

  useEffect(() => {
    document.body.style.overflow = isOpen ? "hidden" : "";
    const handleKeyDown = (e) => {
      if (e.key === "Escape") setIsOpen(false);
    };
    if (isOpen) {
      window.addEventListener("keydown", handleKeyDown);
    }
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen]);

  return (
    <>
      <button
        type="button"
        onClick={toggleMenu}
        className="fixed top-3 left-3 z-[60] w-8 h-8 p-1.5 flex flex-col justify-center items-center gap-1 rounded-md transition-colors duration-200 hover:bg-white/5 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
        aria-label="Toggle menu"
        aria-expanded={isOpen}
        aria-controls="main-nav-drawer"
      >
        <span
          className={`block w-full h-[1.5px] bg-gray-200 transition-all duration-300 ease-in-out ${
            isOpen ? "transform rotate-45 translate-y-[5.5px]" : ""
          }`}
        />
        <span
          className={`block w-full h-[1.5px] bg-gray-200 transition-all duration-300 ease-in-out ${
            isOpen ? "opacity-0" : ""
          }`}
        />
        <span
          className={`block w-full h-[1.5px] bg-gray-200 transition-all duration-300 ease-in-out ${
            isOpen ? "transform -rotate-45 -translate-y-[5.5px]" : ""
          }`}
        />
      </button>

      <div
        aria-hidden="true"
        onClick={closeMenu}
        className={`fixed inset-0 z-40 bg-black/60 backdrop-blur-sm transition-opacity duration-300 ease-in-out ${
          isOpen ? "opacity-100 visible" : "opacity-0 invisible pointer-events-none"
        }`}
      />

      <aside
        id="main-nav-drawer"
        aria-label="Main navigation"
        aria-hidden={!isOpen}
        className={`fixed top-0 left-0 z-50 h-full w-[75%] max-w-sm p-8 flex flex-col items-center bg-zinc-950/95 backdrop-blur-lg border-r border-white/10 shadow-2xl transition-transform duration-300 ease-in-out ${
          isOpen ? "translate-x-0" : "-translate-x-full pointer-events-none"
        }`}
      >
        <div className="w-full h-full flex flex-col items-center justify-center text-center gap-10">
          <nav className="flex flex-col items-center gap-8 text-3xl sm:text-4xl font-bold text-white">
            {NAV_ITEMS.map((item) => {
              const isActive =
                item.href === "/"
                  ? pathname === "/" || pathname === "/dashboard"
                  : pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={closeMenu}
                  tabIndex={isOpen ? 0 : -1}
                  className={`transition-colors whitespace-nowrap ${
                    isActive ? "text-emerald-400" : "text-white hover:text-emerald-300"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>
          <PWAInstallButton variant="drawer" onActionDone={closeMenu} />
        </div>
      </aside>
    </>
  );
}

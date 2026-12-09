"use client";

import dynamic from "next/dynamic";

/** Lee su historial de sessionStorage: se dibuja solo en el navegador. */
export default dynamic(() => import("./Chat"), { ssr: false, loading: () => <div className="h-[460px] rounded-2xl border border-zinc-200 bg-white" /> });

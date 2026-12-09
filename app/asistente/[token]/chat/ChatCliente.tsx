"use client";

import dynamic from "next/dynamic";

/** El chat lee su historial de sessionStorage: se dibuja solo en el navegador. */
const Chat = dynamic(() => import("./Chat"), { ssr: false, loading: () => <div className="h-[420px] rounded-xl border border-white/10" /> });

export default Chat;

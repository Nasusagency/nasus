import { display } from "../../_ui/Piezas";

export default function NoSirve() {
  return <main className="grid min-h-dvh place-content-center px-6 text-center text-[#f6f3ec]"><h1 className={`${display} text-3xl font-bold`}>Este enlace ya no sirve</h1><p className="mx-auto mt-3 max-w-md text-lg leading-relaxed text-zinc-300">Se dejó de compartir o ya se borró. Pídele uno nuevo a quien te lo mandó.</p></main>;
}

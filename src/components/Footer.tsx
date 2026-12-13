import { AppRoute } from './Navbar';

interface FooterProps {
  onNavigate: (route: AppRoute) => void;
}

export function Footer({ onNavigate }: FooterProps) {
  return (
    <footer className="border-t border-stone-200 bg-[#F7F4EE] mt-20">
      <div className="max-w-6xl mx-auto px-5 sm:px-8 py-12">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-8 pb-10 border-b border-stone-200/90">
          <div className="md:col-span-6 space-y-3">
            <p className="font-serif text-xl font-semibold text-stone-900">
              FIRST PRINCIPLES
            </p>
            <p className="text-sm text-stone-600 max-w-md leading-relaxed">
              Understand before you believe. An editorial knowledge platform built to examine meaningful human questions through evidence, cross-disciplinary reasoning, and primary sources.
            </p>
          </div>

          <div className="md:col-span-3 space-y-2.5">
            <p className="text-xs font-medium uppercase tracking-widest text-stone-500">
              Platform
            </p>
            <ul className="space-y-2 text-sm text-stone-700">
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('home')}
                  className="hover:text-stone-900 hover:underline underline-offset-4 cursor-pointer"
                >
                  Search Archive
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('explore')}
                  className="hover:text-stone-900 hover:underline underline-offset-4 cursor-pointer"
                >
                  Explore Questions
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('saved')}
                  className="hover:text-stone-900 hover:underline underline-offset-4 cursor-pointer"
                >
                  Saved Library
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('about')}
                  className="hover:text-stone-900 hover:underline underline-offset-4 cursor-pointer"
                >
                  Mission &amp; Standards
                </button>
              </li>
            </ul>
          </div>

          <div className="md:col-span-3 space-y-2.5">
            <p className="text-xs font-medium uppercase tracking-widest text-stone-500">
              Editorial Notice
            </p>
            <p className="text-xs text-stone-600 leading-relaxed">
              This initial edition presents curated sample investigations and primary source citations. Live AI synthesis and automated document verification pipelines are architected for upcoming integration.
            </p>
          </div>
        </div>

        <div className="pt-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-stone-500">
          <p>FIRST PRINCIPLES · Curated Knowledge &amp; Reasoning Archive</p>
          <p>Evidence before popularity · Clarity before certainty</p>
        </div>
      </div>
    </footer>
  );
}

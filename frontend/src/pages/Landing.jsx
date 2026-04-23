import { Link } from 'react-router-dom';

function MapIllustration() {
  return (
    <svg viewBox="0 0 480 360" fill="none" xmlns="http://www.w3.org/2000/svg" className="w-full h-full">
      {/* Map base */}
      <rect width="480" height="360" fill="#dbeafe" />

      {/* City blocks - row 1 */}
      <rect x="0"   y="0"   width="88"  height="68"  fill="#bfdbfe" rx="2" />
      <rect x="98"  y="0"   width="118" height="68"  fill="#bfdbfe" rx="2" />
      <rect x="226" y="0"   width="94"  height="68"  fill="#c7d2fe" rx="2" />
      <rect x="330" y="0"   width="150" height="68"  fill="#bfdbfe" rx="2" />

      {/* City blocks - row 2 */}
      <rect x="0"   y="80"  width="88"  height="90"  fill="#c7d2fe" rx="2" />
      <rect x="98"  y="80"  width="118" height="90"  fill="#bfdbfe" rx="2" />
      <rect x="226" y="80"  width="94"  height="90"  fill="#bfdbfe" rx="2" />
      <rect x="330" y="80"  width="150" height="90"  fill="#c7d2fe" rx="2" />

      {/* Park patch */}
      <rect x="98"  y="183" width="118" height="74"  fill="#bbf7d0" rx="2" />

      {/* City blocks - row 3 */}
      <rect x="0"   y="183" width="88"  height="74"  fill="#bfdbfe" rx="2" />
      <rect x="226" y="183" width="94"  height="74"  fill="#bfdbfe" rx="2" />
      <rect x="330" y="183" width="150" height="74"  fill="#bfdbfe" rx="2" />

      {/* City blocks - row 4 */}
      <rect x="0"   y="270" width="88"  height="90"  fill="#bfdbfe" rx="2" />
      <rect x="98"  y="270" width="118" height="90"  fill="#c7d2fe" rx="2" />
      <rect x="226" y="270" width="94"  height="90"  fill="#bfdbfe" rx="2" />
      <rect x="330" y="270" width="150" height="90"  fill="#bfdbfe" rx="2" />

      {/* Roads - horizontal */}
      <rect x="0" y="68"  width="480" height="12" fill="white" />
      <rect x="0" y="170" width="480" height="13" fill="white" />
      <rect x="0" y="257" width="480" height="13" fill="white" />

      {/* Roads - vertical */}
      <rect x="88"  y="0" width="10" height="360" fill="white" />
      <rect x="216" y="0" width="10" height="360" fill="white" />
      <rect x="320" y="0" width="10" height="360" fill="white" />

      {/* Road center lines */}
      <line x1="0" y1="74"  x2="480" y2="74"  stroke="#bfdbfe" strokeWidth="1" strokeDasharray="16 10" />
      <line x1="0" y1="176" x2="480" y2="176" stroke="#bfdbfe" strokeWidth="1" strokeDasharray="16 10" />
      <line x1="93"  y1="0" x2="93"  y2="360" stroke="#bfdbfe" strokeWidth="1" strokeDasharray="16 10" />
      <line x1="221" y1="0" x2="221" y2="360" stroke="#bfdbfe" strokeWidth="1" strokeDasharray="16 10" />
      <line x1="325" y1="0" x2="325" y2="360" stroke="#bfdbfe" strokeWidth="1" strokeDasharray="16 10" />

      {/* Route glow */}
      <path
        d="M 44 306 C 44 240 93 200 93 176 C 93 152 140 74 221 74 C 302 74 325 60 375 28"
        stroke="#93c5fd" strokeWidth="14" strokeLinecap="round" strokeLinejoin="round"
      />
      {/* Route line */}
      <path
        d="M 44 306 C 44 240 93 200 93 176 C 93 152 140 74 221 74 C 302 74 325 60 375 28"
        stroke="#2563eb" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round"
      />

      {/* Pickup pin */}
      <circle cx="44" cy="306" r="14" fill="white" />
      <circle cx="44" cy="306" r="9"  fill="#10b981" />
      <circle cx="44" cy="306" r="4"  fill="white" />

      {/* Destination pin */}
      <path d="M 375 48 C 375 48 360 34 360 24 C 360 15 367 8 375 8 C 383 8 390 15 390 24 C 390 34 375 48 375 48Z" fill="#1d4ed8" />
      <circle cx="375" cy="24" r="5" fill="white" />

      {/* Route info card */}
      <rect x="148" y="108" width="126" height="48" rx="8" fill="white" style={{filter: 'drop-shadow(0 2px 6px rgba(0,0,0,0.12))'}} />
      <circle cx="168" cy="132" r="8" fill="#dbeafe" />
      <circle cx="168" cy="132" r="4" fill="#2563eb" />
      <text x="182" y="127" fill="#0f172a" fontSize="9" fontFamily="system-ui" fontWeight="700">Campus → Home</text>
      <text x="182" y="141" fill="#64748b" fontSize="8" fontFamily="system-ui">12 min · 4.2 miles</text>

      {/* Pickup label */}
      <rect x="18" y="320" width="52" height="16" rx="8" fill="#10b981" />
      <text x="44" y="332" textAnchor="middle" fill="white" fontSize="8" fontFamily="system-ui" fontWeight="600">PICKUP</text>

      {/* Drop label */}
      <rect x="352" y="50" width="46" height="16" rx="8" fill="#1d4ed8" />
      <text x="375" y="62" textAnchor="middle" fill="white" fontSize="8" fontFamily="system-ui" fontWeight="600">DROP</text>
    </svg>
  );
}

const features = [
  {
    title: 'Split costs',
    desc: 'Share fuel and tolls with classmates heading the same direction.',
    icon: (
      <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
      </svg>
    ),
  },
  {
    title: 'Verified students',
    desc: 'Only people from your university. Ride with a familiar community.',
    icon: (
      <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
      </svg>
    ),
  },
  {
    title: 'Smart matching',
    desc: 'Matched by pickup distance and driver route — no wasted detours.',
    icon: (
      <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M9 20l-5.447-2.724A1 1 0 013 16.382V5.618a1 1 0 011.447-.894L9 7m0 13l6-3m-6 3V7m6 10l4.553 2.276A1 1 0 0021 18.382V7.618a1 1 0 00-.553-.894L15 4m0 13V4m0 0L9 7" />
      </svg>
    ),
  },
];

export default function Landing() {
  return (
    <div className="min-h-screen bg-sky-50 flex flex-col">
      {/* Nav */}
      <header className="sticky top-0 z-20 bg-white/80 backdrop-blur border-b border-sky-100">
        <div className="max-w-6xl mx-auto px-6 h-14 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-blue-600 flex items-center justify-center">
              <svg className="w-4 h-4 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M13 10V3L4 14h7v7l9-11h-7z" />
              </svg>
            </div>
            <span className="font-bold text-slate-900 tracking-tight">Cruze</span>
          </Link>
          <nav className="flex items-center gap-1">
            <Link to="/browse" className="text-sm text-slate-500 hover:text-slate-900 px-3 py-1.5 rounded-lg hover:bg-sky-50 transition-colors font-medium">
              Browse rides
            </Link>
            <Link to="/login" className="text-sm text-slate-600 hover:text-slate-900 px-3 py-1.5 rounded-lg hover:bg-sky-50 transition-colors font-medium">
              Sign in
            </Link>
            <Link to="/signup" className="text-sm px-4 py-1.5 bg-blue-600 text-white font-semibold rounded-lg hover:bg-blue-700 transition-colors ml-1">
              Get started
            </Link>
          </nav>
        </div>
      </header>

      <main className="flex-1 max-w-6xl mx-auto px-6 w-full">
        {/* Hero */}
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-10 items-center py-14">
          {/* Left */}
          <div>
            <span className="inline-block text-xs font-semibold tracking-widest text-blue-600 uppercase mb-4">
              Campus carpooling
            </span>
            <h1 className="text-4xl sm:text-5xl font-extrabold text-slate-900 leading-[1.1] tracking-tight mb-5">
              Your campus.<br />
              <span className="text-blue-600">Your commute.</span>
            </h1>
            <p className="text-slate-500 text-lg leading-relaxed mb-8 max-w-md">
              Connect with verified students for affordable, reliable daily rides. Smart route matching built for campus life.
            </p>
            <div className="flex flex-wrap gap-3">
              <Link to="/signup" className="px-6 py-3 bg-blue-600 text-white font-semibold rounded-xl hover:bg-blue-700 transition-colors text-sm shadow-sm shadow-blue-200">
                Create free account
              </Link>
              <Link to="/login" className="px-6 py-3 bg-white text-slate-700 font-semibold rounded-xl border border-slate-200 hover:bg-sky-50 transition-colors text-sm">
                Sign in
              </Link>
            </div>
          </div>

          {/* Right — Map */}
          <div className="relative rounded-2xl overflow-hidden shadow-xl shadow-blue-100 border border-sky-100 aspect-[4/3] bg-blue-50">
            <MapIllustration />
          </div>
        </section>

        {/* Features */}
        <section className="grid grid-cols-1 sm:grid-cols-3 gap-4 pb-12">
          {features.map((f) => (
            <div key={f.title} className="bg-white rounded-xl border border-sky-100 p-5">
              <div className="w-9 h-9 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center mb-3">
                {f.icon}
              </div>
              <p className="text-sm font-semibold text-slate-900 mb-1">{f.title}</p>
              <p className="text-xs text-slate-500 leading-relaxed">{f.desc}</p>
            </div>
          ))}
        </section>

        {/* CTA strip */}
        <div className="mb-12 bg-blue-600 rounded-2xl px-6 py-5 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div>
            <p className="text-white font-semibold text-sm">Ready to save on your commute?</p>
            <p className="text-blue-200 text-xs mt-0.5">Free to join. No subscriptions.</p>
          </div>
          <Link to="/signup" className="whitespace-nowrap text-sm px-5 py-2.5 bg-white text-blue-600 font-semibold rounded-xl hover:bg-blue-50 transition-colors">
            Join Cruze
          </Link>
        </div>
      </main>

      <footer className="border-t border-sky-100 bg-white py-4 px-6 text-center text-xs text-slate-400">
        © {new Date().getFullYear()} Cruze — Built for campus life.
      </footer>
    </div>
  );
}

interface TomJerrySceneProps {
  focusField: 'none' | 'username' | 'password';
  showPassword: boolean;
}

/**
 * Playful animated Tom & Jerry inspired cartoon cat-and-mouse scene for Page 1.
 * Reacts dynamically when the user focuses username vs password or toggles visibility.
 */
export function TomJerryScene({ focusField, showPassword }: TomJerrySceneProps) {
  const isHidingEyes = focusField === 'password' && !showPassword;
  const isPeeking = focusField === 'password' && showPassword;
  const isAlert = focusField === 'username';

  return (
    <div className="relative w-full select-none overflow-hidden rounded-2xl border border-amber-500/20 bg-gradient-to-b from-[#161b2e] via-[#111524] to-[#0b0e18] p-4 shadow-inner">
      {/* Theatrical cartoon spotlight */}
      <div className="animate-tj-spotlight pointer-events-none absolute -top-12 left-1/2 h-44 w-44 -translate-x-1/2 rounded-full bg-amber-400/15 blur-2xl" />

      {/* Floating Cheese Wedge */}
      <div className="animate-tj-cheese pointer-events-none absolute right-5 top-4">
        <svg width="46" height="38" viewBox="0 0 46 38" fill="none" aria-hidden="true">
          <path d="M4 22L34 4L42 18L10 34L4 22Z" fill="#FBBF24" />
          <path d="M4 22L10 34H42V18L10 34" fill="#F59E0B" />
          <circle cx="19" cy="24" r="3" fill="#B45309" opacity="0.65" />
          <circle cx="29" cy="18" r="2.2" fill="#B45309" opacity="0.65" />
          <circle cx="34" cy="26" r="2.6" fill="#B45309" opacity="0.65" />
        </svg>
      </div>

      {/* Main Cat & Mouse Stage */}
      <div className="relative flex items-end justify-between gap-2 pt-2">
        {/* Tom-inspired Blue-Grey Cat */}
        <div className="relative flex items-end">
          <svg
            width="156"
            height="128"
            viewBox="0 0 156 128"
            fill="none"
            className="drop-shadow-[0_10px_18px_rgba(0,0,0,0.6)]"
            aria-label="Animated cartoon cat"
          >
            {/* Wagging tail */}
            <path
              d="M22 96C6 88 8 62 20 56"
              stroke="#64748B"
              strokeWidth="9"
              strokeLinecap="round"
              className="animate-tj-tail"
            />
            <path
              d="M20 56C22 55 24 56 25 58"
              stroke="#F8FAFC"
              strokeWidth="6"
              strokeLinecap="round"
              className="animate-tj-tail"
            />

            {/* Cat Body */}
            <ellipse cx="64" cy="108" rx="34" ry="20" fill="#475569" />
            <ellipse cx="64" cy="111" rx="19" ry="13" fill="#E2E8F0" />

            {/* Left & Right Ears */}
            <g className="animate-tj-ear">
              <path d="M36 42L28 12L54 28Z" fill="#475569" />
              <path d="M38 36L33 18L49 29Z" fill="#FDA4AF" />
            </g>
            <g className="animate-tj-ear">
              <path d="M92 42L100 12L74 28Z" fill="#475569" />
              <path d="M90 36L95 18L79 29Z" fill="#FDA4AF" />
            </g>

            {/* Cat Head */}
            <ellipse cx="64" cy="56" rx="35" ry="30" fill="#64748B" />
            {/* Cheek tufts */}
            <path d="M28 58L20 53L27 66L20 69L30 72" fill="#64748B" />
            <path d="M100 58L108 53L101 66L108 69L98 72" fill="#64748B" />

            {/* White Muzzle */}
            <ellipse cx="64" cy="67" rx="22" ry="15" fill="#F1F5F9" />

            {/* Eyes */}
            {isHidingEyes ? (
              <>
                {/* Paws covering eyes */}
                <ellipse cx="50" cy="50" rx="12" ry="10" fill="#94A3B8" stroke="#334155" strokeWidth="2" />
                <ellipse cx="78" cy="50" rx="12" ry="10" fill="#94A3B8" stroke="#334155" strokeWidth="2" />
                <ellipse cx="50" cy="51" rx="7" ry="6" fill="#F8FAFC" />
                <ellipse cx="78" cy="51" rx="7" ry="6" fill="#F8FAFC" />
              </>
            ) : (
              <>
                <ellipse cx="51" cy="49" rx="8.5" ry="10.5" fill="#FEF08A" stroke="#1E293B" strokeWidth="1.8" />
                <ellipse cx="77" cy="49" rx="8.5" ry="10.5" fill="#FEF08A" stroke="#1E293B" strokeWidth="1.8" />
                <ellipse
                  cx={isAlert ? '53' : isPeeking ? '50' : '51'}
                  cy={isAlert ? '50' : '49'}
                  rx="3.8"
                  ry="6"
                  fill="#0F172A"
                />
                <ellipse
                  cx={isAlert ? '79' : isPeeking ? '76' : '77'}
                  cy={isAlert ? '50' : '49'}
                  rx="3.8"
                  ry="6"
                  fill="#0F172A"
                />
                <circle cx="52.5" cy="46.5" r="1.6" fill="#FFFFFF" />
                <circle cx="78.5" cy="46.5" r="1.6" fill="#FFFFFF" />
                {isPeeking && (
                  <path
                    d="M66 52C72 44 85 45 88 53"
                    stroke="#94A3B8"
                    strokeWidth="7"
                    strokeLinecap="round"
                  />
                )}
              </>
            )}

            {/* Nose & Mischievous Grin */}
            <path d="M59 61H69L64 67Z" fill="#FB7185" />
            <path
              d="M52 72C57 77 71 77 76 72"
              stroke="#1E293B"
              strokeWidth="2.4"
              strokeLinecap="round"
            />

            {/* Whiskers */}
            <g className="animate-tj-whisker" stroke="#CBD5E1" strokeWidth="1.6" strokeLinecap="round">
              <line x1="22" y1="62" x2="43" y2="65" />
              <line x1="20" y1="69" x2="43" y2="69" />
              <line x1="85" y1="65" x2="106" y2="62" />
              <line x1="85" y1="69" x2="108" y2="69" />
            </g>
          </svg>
        </div>

        {/* Status speech bubble */}
        <div className="mb-4 flex-1 text-center">
          <div className="inline-block rounded-xl border border-amber-400/30 bg-slate-900/90 px-3 py-1.5 text-xs font-medium text-amber-200 shadow-md">
            {isHidingEyes
              ? 'No peeking at your secret!'
              : isPeeking
                ? 'Ooh, checking the password?'
                : isAlert
                  ? 'Who goes there? Enter ID!'
                  : 'Guard Duty: Step 1 Check'}
          </div>
        </div>

        {/* Jerry-inspired Agile Brown Mouse */}
        <div className="animate-tj-mouse relative flex items-end pr-2">
          <svg
            width="86"
            height="76"
            viewBox="0 0 86 76"
            fill="none"
            className="drop-shadow-[0_8px_14px_rgba(0,0,0,0.55)]"
            aria-label="Animated cartoon mouse"
          >
            {/* Curly mouse tail */}
            <path
              d="M68 62C80 58 83 42 74 36"
              stroke="#FDA4AF"
              strokeWidth="3.5"
              strokeLinecap="round"
            />
            {/* Mouse Body */}
            <ellipse cx="46" cy="56" rx="20" ry="15" fill="#B45309" />
            <ellipse cx="42" cy="59" rx="11" ry="9" fill="#FDE68A" />

            {/* Big Round Mouse Ears */}
            <circle cx="28" cy="24" r="12" fill="#B45309" />
            <circle cx="28" cy="24" r="7.5" fill="#FDBA74" />
            <circle cx="56" cy="22" r="12" fill="#B45309" />
            <circle cx="56" cy="22" r="7.5" fill="#FDBA74" />

            {/* Mouse Head */}
            <ellipse cx="41" cy="37" rx="17" ry="14" fill="#D97706" />
            <ellipse cx="36" cy="42" rx="11" ry="8" fill="#FEF3C7" />

            {/* Eyes */}
            <ellipse cx="34" cy="34" rx="3.4" ry="4.4" fill="#FFFFFF" />
            <ellipse cx="45" cy="34" rx="3.4" ry="4.4" fill="#FFFFFF" />
            <circle cx="33.5" cy="34.5" r="2" fill="#0F172A" />
            <circle cx="44.5" cy="34.5" r="2" fill="#0F172A" />

            {/* Pink Mouse Nose */}
            <circle cx="27" cy="41" r="3.2" fill="#FB7185" />
            <path d="M29 46C33 48 38 48 41 45" stroke="#78350F" strokeWidth="1.8" strokeLinecap="round" />
          </svg>
        </div>
      </div>

      {/* Scurrying paw/cheese motion track */}
      <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-800/80">
        <div className="animate-tj-scurry h-full w-16 rounded-full bg-gradient-to-r from-amber-400 via-orange-400 to-amber-300" />
      </div>
    </div>
  );
}

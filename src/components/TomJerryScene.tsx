import React from 'react';

interface TomBoardWrapperProps {
  focusField: 'none' | 'username' | 'password';
  showPassword: boolean;
  usernameLength: number;
  hasError: boolean;
  isHoveringForm: boolean;
  children: React.ReactNode;
}

/**
 * Full-page roaming Tom & Jerry backdrop: mouse holes, floating cheese wedges,
 * and Jerry scurrying freely across the entire screen width.
 */
export function FullPageCartoonBackdrop({
  focusField,
  showPassword,
}: {
  focusField: 'none' | 'username' | 'password';
  showPassword: boolean;
}) {
  return (
    <div className="pointer-events-none fixed inset-0 overflow-hidden select-none">
      {/* Warm theatre spotlight beams */}
      <div className="animate-tj-spotlight absolute -top-28 left-1/2 h-[540px] w-[540px] -translate-x-1/2 rounded-full bg-amber-400/10 blur-3xl" />
      <div className="absolute -left-28 top-1/4 h-96 w-96 rounded-full bg-orange-500/10 blur-3xl" />
      <div className="absolute -right-28 bottom-1/4 h-96 w-96 rounded-full bg-indigo-500/10 blur-3xl" />

      {/* Subtle comic dot matrix */}
      <div
        className="absolute inset-0 opacity-[0.045]"
        style={{
          backgroundImage: 'radial-gradient(circle at 1px 1px, #fde68a 1px, transparent 0)',
          backgroundSize: '30px 30px',
        }}
      />

      {/* Floating Cheese Wedges scattered around the full page */}
      <div className="animate-tj-cheese absolute left-[8%] top-[18%] opacity-80">
        <svg width="58" height="48" viewBox="0 0 46 38" fill="none" aria-hidden="true">
          <path d="M4 22L34 4L42 18L10 34L4 22Z" fill="#FBBF24" />
          <path d="M4 22L10 34H42V18L10 34" fill="#F59E0B" />
          <circle cx="19" cy="24" r="3" fill="#92400E" opacity="0.65" />
          <circle cx="29" cy="18" r="2.2" fill="#92400E" opacity="0.65" />
          <circle cx="34" cy="26" r="2.6" fill="#92400E" opacity="0.65" />
        </svg>
      </div>

      <div
        className="animate-tj-cheese absolute right-[10%] top-[24%] opacity-75"
        style={{ animationDelay: '1.4s' }}
      >
        <svg width="50" height="42" viewBox="0 0 46 38" fill="none" aria-hidden="true">
          <path d="M4 22L34 4L42 18L10 34L4 22Z" fill="#FCD34D" />
          <path d="M4 22L10 34H42V18L10 34" fill="#D97706" />
          <circle cx="20" cy="23" r="3" fill="#78350F" opacity="0.65" />
          <circle cx="31" cy="25" r="2.4" fill="#78350F" opacity="0.65" />
        </svg>
      </div>

      <div
        className="animate-tj-cheese hidden md:block absolute left-[15%] bottom-[22%] opacity-60"
        style={{ animationDelay: '2.3s' }}
      >
        <svg width="42" height="34" viewBox="0 0 46 38" fill="none" aria-hidden="true">
          <path d="M4 22L34 4L42 18L10 34L4 22Z" fill="#FBBF24" />
          <path d="M4 22L10 34H42V18L10 34" fill="#B45309" />
          <circle cx="22" cy="24" r="2.8" fill="#78350F" opacity="0.7" />
        </svg>
      </div>

      {/* Cartoon Baseboard Floor across full page bottom */}
      <div className="absolute inset-x-0 bottom-0 h-20 border-t-2 border-amber-900/40 bg-gradient-to-b from-[#17120e]/95 to-[#090706]">
        {/* Left Mouse Hole */}
        <div className="absolute bottom-2 left-4 sm:left-10">
          <svg width="64" height="58" viewBox="0 0 64 58" fill="none" aria-hidden="true">
            <path
              d="M8 58V28C8 14 19 4 32 4C45 4 56 14 56 28V58H8Z"
              fill="#451A03"
              stroke="#92400E"
              strokeWidth="3"
            />
            <path d="M14 58V30C14 19 22 11 32 11C42 11 50 19 50 30V58H14Z" fill="#090706" />
            <ellipse cx="32" cy="54" rx="14" ry="4" fill="#FBBF24" opacity="0.18" />
          </svg>
        </div>

        {/* Right Mouse Hole */}
        <div className="absolute bottom-2 right-4 sm:right-10">
          <svg width="64" height="58" viewBox="0 0 64 58" fill="none" aria-hidden="true">
            <path
              d="M8 58V28C8 14 19 4 32 4C45 4 56 14 56 28V58H8Z"
              fill="#451A03"
              stroke="#92400E"
              strokeWidth="3"
            />
            <path d="M14 58V30C14 19 22 11 32 11C42 11 50 19 50 30V58H14Z" fill="#090706" />
            <ellipse cx="32" cy="54" rx="14" ry="4" fill="#FBBF24" opacity="0.18" />
          </svg>
        </div>

        {/* Roaming Jerry scurrying across the full floor */}
        <div className="animate-tj-jerry-roam absolute bottom-3 w-20">
          {/* Speech tag above roaming Jerry */}
          <div className="mb-0.5 flex justify-center">
            <span className="rounded-full border border-amber-400/35 bg-slate-950/90 px-2 py-0.5 text-[9px] font-bold tracking-wide text-amber-200 whitespace-nowrap shadow">
              {focusField === 'password' && !showPassword
                ? 'Shhh! Top Secret!'
                : focusField === 'password' && showPassword
                  ? 'Hey! No peeking!'
                  : focusField === 'username'
                    ? 'Type your ID!'
                    : 'Catch me if you can!'}
            </span>
          </div>
          <svg
            width="82"
            height="64"
            viewBox="0 0 86 76"
            fill="none"
            className="drop-shadow-[0_6px_12px_rgba(0,0,0,0.75)]"
            aria-label="Roaming cartoon mouse"
          >
            <path
              d="M68 62C80 58 83 42 74 36"
              stroke="#FDA4AF"
              strokeWidth="3.5"
              strokeLinecap="round"
            />
            <ellipse cx="46" cy="56" rx="20" ry="14" fill="#B45309" />
            <ellipse cx="42" cy="59" rx="11" ry="8" fill="#FDE68A" />
            <circle cx="28" cy="24" r="12" fill="#B45309" />
            <circle cx="28" cy="24" r="7.5" fill="#FDBA74" />
            <circle cx="56" cy="22" r="12" fill="#B45309" />
            <circle cx="56" cy="22" r="7.5" fill="#FDBA74" />
            <ellipse cx="41" cy="37" rx="17" ry="14" fill="#D97706" />
            <ellipse cx="36" cy="42" rx="11" ry="8" fill="#FEF3C7" />
            <ellipse cx="34" cy="34" rx="3.4" ry="4.4" fill="#FFFFFF" />
            <ellipse cx="45" cy="34" rx="3.4" ry="4.4" fill="#FFFFFF" />
            <circle cx="33.5" cy="34.5" r="2" fill="#0F172A" />
            <circle cx="44.5" cy="34.5" r="2" fill="#0F172A" />
            <circle cx="27" cy="41" r="3.2" fill="#FB7185" />
            <path
              d="M29 46C33 48 38 48 41 45"
              stroke="#78350F"
              strokeWidth="1.8"
              strokeLinecap="round"
            />
            {/* Tiny golden key carried when password is focused */}
            {focusField === 'password' && (
              <g transform="translate(8, 44)">
                <circle cx="6" cy="6" r="5" stroke="#FBBF24" strokeWidth="2.5" fill="none" />
                <path d="M11 6H22M18 6V10M21 6V10" stroke="#FBBF24" strokeWidth="2.5" strokeLinecap="round" />
              </g>
            )}
          </svg>
        </div>
      </div>
    </div>
  );
}

/**
 * Tom the Cat actively roaming/patrolling while physically holding the Username Board
 * with his cartoon paws, plus creative blindfold & single-eye peek animations on Password.
 */
export function TomBoardWrapper({
  focusField,
  showPassword,
  usernameLength,
  hasError,
  isHoveringForm,
  children,
}: TomBoardWrapperProps) {
  const isBlindfolded = focusField === 'password' && !showPassword;
  const isSneakyPeek = focusField === 'password' && showPassword;
  const isTrackingUsername = focusField === 'username';
  const shouldPatrol = focusField === 'none' && !isHoveringForm;

  // Pupils follow username character progress left -> right smoothly
  const pupilShiftX = isTrackingUsername ? Math.min(usernameLength, 14) * 0.28 - 1.8 : 0;
  const pupilShiftY = isTrackingUsername ? 2.4 : isSneakyPeek ? 2.8 : 0;

  return (
    <div
      className={`relative transition-transform duration-500 ${
        shouldPatrol ? 'animate-tj-tom-patrol' : 'translate-x-0'
      } ${hasError ? 'animate-tj-shake' : ''}`}
    >
      {/* Tom's Upper Body, Tail, Ears, and Expressive Face peeking above the Username Board */}
      <div className="pointer-events-none relative mx-auto -mb-5 flex w-full max-w-[340px] items-end justify-center select-none">
        {/* Tom Speech Bubble */}
        <div className="absolute -top-2 right-0 sm:-right-6 z-20">
          <div className="rounded-2xl border border-amber-400/35 bg-slate-950/95 px-3 py-1.5 text-[11px] font-bold text-amber-200 shadow-lg">
            {hasError
              ? 'Yowch! Wrong key!'
              : isBlindfolded
                ? 'Not looking! ♪ ♫'
                : isSneakyPeek
                  ? 'Just one tiny peek...'
                  : isTrackingUsername
                    ? 'Holding your board!'
                    : 'Who goes there?'}
          </div>
        </div>

        {/* Floating Zzz / music notes when blindfolded */}
        {isBlindfolded && (
          <div className="pointer-events-none absolute left-10 top-1 z-20 flex gap-2 font-display text-sm font-extrabold text-amber-300">
            <span className="animate-tj-zzz">Zzz</span>
            <span className="animate-tj-zzz" style={{ animationDelay: '0.8s' }}>
              ♪
            </span>
          </div>
        )}

        {/* Dizzy stars on login error */}
        {hasError && (
          <div className="pointer-events-none absolute left-12 top-0 z-20 flex gap-3 text-base text-amber-300 animate-pulse">
            <span>✦</span>
            <span>★</span>
          </div>
        )}

        <svg
          width="230"
          height="138"
          viewBox="0 0 230 138"
          fill="none"
          className="drop-shadow-[0_12px_20px_rgba(0,0,0,0.65)]"
          aria-label="Tom holding the username board"
        >
          {/* Wagging tail curling behind */}
          <path
            d="M42 124C14 114 16 74 34 64"
            stroke="#475569"
            strokeWidth="12"
            strokeLinecap="round"
            className="animate-tj-tail"
          />
          <path
            d="M34 64C37 62 40 63 42 66"
            stroke="#F8FAFC"
            strokeWidth="8"
            strokeLinecap="round"
            className="animate-tj-tail"
          />

          {/* Shoulders resting behind board */}
          <ellipse cx="115" cy="126" rx="58" ry="22" fill="#475569" />
          <ellipse cx="115" cy="128" rx="30" ry="15" fill="#E2E8F0" />

          {/* Cat Ears */}
          <g className="animate-tj-ear">
            <path d="M74 52L62 14L100 34Z" fill="#475569" />
            <path d="M78 44L69 22L93 36Z" fill="#FDA4AF" />
          </g>
          <g className="animate-tj-ear">
            <path d="M156 52L168 14L130 34Z" fill="#475569" />
            <path d="M152 44L161 22L137 36Z" fill="#FDA4AF" />
          </g>

          {/* Cat Head */}
          <ellipse cx="115" cy="68" rx="46" ry="38" fill="#64748B" />
          {/* Cheek fur tufts */}
          <path d="M68 70L56 64L66 80L56 84L70 88" fill="#64748B" />
          <path d="M162 70L174 64L164 80L174 84L160 88" fill="#64748B" />

          {/* White Muzzle */}
          <ellipse cx="115" cy="83" rx="28" ry="19" fill="#F1F5F9" />

          {/* Normal Eyes OR Creative Password Blindfold / Single-Eye Peek */}
          {isBlindfolded ? (
            <g className="animate-tj-blindfold">
              {/* Blindfold strap */}
              <path d="M70 57H160" stroke="#991B1B" strokeWidth="6" strokeLinecap="round" />
              {/* Striped Cartoon Sleep Mask */}
              <rect
                x="76"
                y="45"
                width="78"
                height="26"
                rx="13"
                fill="#DC2626"
                stroke="#FDE047"
                strokeWidth="2.4"
              />
              <path d="M90 46V70M140 46V70" stroke="#FDE047" strokeWidth="2" opacity="0.7" />
              <text
                x="115"
                y="62"
                textAnchor="middle"
                fill="#FEF08A"
                fontSize="9"
                fontWeight="800"
                letterSpacing="0.8"
              >
                NO PEEK!
              </text>
            </g>
          ) : isSneakyPeek ? (
            <g>
              {/* Left side still covered by sleep mask */}
              <path d="M70 57H156" stroke="#991B1B" strokeWidth="5" strokeLinecap="round" />
              <rect
                x="76"
                y="46"
                width="46"
                height="24"
                rx="12"
                fill="#DC2626"
                stroke="#FDE047"
                strokeWidth="2.2"
              />
              {/* Right eye wide open peeking underneath lifted corner */}
              <ellipse
                cx="133"
                cy="60"
                rx="11"
                ry="13"
                fill="#FEF08A"
                stroke="#1E293B"
                strokeWidth="2"
              />
              <ellipse
                cx={133 + pupilShiftX}
                cy={60 + pupilShiftY}
                rx="4.6"
                ry="7"
                fill="#0F172A"
              />
              <circle cx={135 + pupilShiftX} cy={57 + pupilShiftY} r="1.8" fill="#FFFFFF" />
              {/* Lifted corner flap of blindfold */}
              <path
                d="M118 48C130 34 148 34 156 46L146 50C138 42 128 43 120 52Z"
                fill="#EF4444"
                stroke="#FDE047"
                strokeWidth="1.8"
              />
            </g>
          ) : (
            <g>
              <ellipse
                cx="98"
                cy="58"
                rx="10.5"
                ry="13"
                fill="#FEF08A"
                stroke="#1E293B"
                strokeWidth="2"
              />
              <ellipse
                cx="132"
                cy="58"
                rx="10.5"
                ry="13"
                fill="#FEF08A"
                stroke="#1E293B"
                strokeWidth="2"
              />
              <ellipse
                cx={98 + pupilShiftX}
                cy={58 + pupilShiftY}
                rx="4.5"
                ry="7"
                fill="#0F172A"
              />
              <ellipse
                cx={132 + pupilShiftX}
                cy={58 + pupilShiftY}
                rx="4.5"
                ry="7"
                fill="#0F172A"
              />
              <circle cx={100 + pupilShiftX} cy={55 + pupilShiftY} r="1.8" fill="#FFFFFF" />
              <circle cx={134 + pupilShiftX} cy={55 + pupilShiftY} r="1.8" fill="#FFFFFF" />
            </g>
          )}

          {/* Nose & Expression */}
          <path d="M108 76H122L115 83Z" fill="#FB7185" />
          {isBlindfolded ? (
            /* Whistling mouth */
            <circle cx="115" cy="91" r="4" fill="#1E293B" />
          ) : (
            <path
              d="M100 89C106 96 124 96 130 89"
              stroke="#1E293B"
              strokeWidth="2.6"
              strokeLinecap="round"
            />
          )}

          {/* Whiskers */}
          <g className="animate-tj-whisker" stroke="#CBD5E1" strokeWidth="1.8" strokeLinecap="round">
            <line x1="60" y1="76" x2="88" y2="80" />
            <line x1="58" y1="85" x2="88" y2="85" />
            <line x1="142" y1="80" x2="170" y2="76" />
            <line x1="142" y1="85" x2="172" y2="85" />
          </g>
        </svg>

        {/* Mini Jerry peeking on the right edge when typing username */}
        {isTrackingUsername && (
          <div className="animate-tj-mouse absolute -right-2 bottom-4 z-20">
            <svg width="46" height="42" viewBox="0 0 86 76" fill="none" aria-hidden="true">
              <circle cx="28" cy="24" r="12" fill="#B45309" />
              <circle cx="28" cy="24" r="7.5" fill="#FDBA74" />
              <circle cx="56" cy="22" r="12" fill="#B45309" />
              <circle cx="56" cy="22" r="7.5" fill="#FDBA74" />
              <ellipse cx="41" cy="37" rx="17" ry="14" fill="#D97706" />
              <ellipse cx="36" cy="42" rx="11" ry="8" fill="#FEF3C7" />
              <ellipse cx="34" cy="34" rx="3.4" ry="4.4" fill="#FFFFFF" />
              <ellipse cx="45" cy="34" rx="3.4" ry="4.4" fill="#FFFFFF" />
              <circle cx="33.5" cy="34.5" r="2" fill="#0F172A" />
              <circle cx="44.5" cy="34.5" r="2" fill="#0F172A" />
              <circle cx="27" cy="41" r="3.2" fill="#FB7185" />
            </svg>
          </div>
        )}
      </div>

      {/* Username Wooden Marquee Board held physically by Tom's left & right paws */}
      <div className="relative z-10">
        {/* Left Paw gripping the Username Board */}
        <div className="pointer-events-none absolute -left-4 top-6 z-20">
          <svg width="36" height="36" viewBox="0 0 36 36" fill="none" aria-hidden="true">
            <ellipse cx="18" cy="18" rx="14" ry="11" fill="#F8FAFC" stroke="#334155" strokeWidth="2.2" />
            <path d="M14 10V26M22 10V26" stroke="#CBD5E1" strokeWidth="1.6" strokeLinecap="round" />
          </svg>
        </div>

        {/* Right Paw gripping the Username Board */}
        <div className="pointer-events-none absolute -right-4 top-6 z-20">
          <svg width="36" height="36" viewBox="0 0 36 36" fill="none" aria-hidden="true">
            <ellipse cx="18" cy="18" rx="14" ry="11" fill="#F8FAFC" stroke="#334155" strokeWidth="2.2" />
            <path d="M14 10V26M22 10V26" stroke="#CBD5E1" strokeWidth="1.6" strokeLinecap="round" />
          </svg>
        </div>

        {children}
      </div>
    </div>
  );
}

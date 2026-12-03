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
 * Full-page dark theatrical backdrop with floating cheese wedges, spotlights,
 * cozy corner mouse-holes, and Jerry roaming cleanly on a floating cheese platform
 * in the open side space (never colliding with the bottom edge or form).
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

      {/* Left-side floating Cheese Wedge */}
      <div className="animate-tj-cheese absolute left-[7%] top-[20%] hidden sm:block opacity-85">
        <svg width="60" height="50" viewBox="0 0 46 38" fill="none" aria-hidden="true">
          <path d="M4 22L34 4L42 18L10 34L4 22Z" fill="#FBBF24" />
          <path d="M4 22L10 34H42V18L10 34" fill="#F59E0B" />
          <circle cx="19" cy="24" r="3" fill="#92400E" opacity="0.65" />
          <circle cx="29" cy="18" r="2.2" fill="#92400E" opacity="0.65" />
          <circle cx="34" cy="26" r="2.6" fill="#92400E" opacity="0.65" />
        </svg>
      </div>

      {/* Right-side floating Cheese Wedge */}
      <div
        className="animate-tj-cheese absolute right-[8%] top-[22%] hidden sm:block opacity-80"
        style={{ animationDelay: '1.5s' }}
      >
        <svg width="54" height="44" viewBox="0 0 46 38" fill="none" aria-hidden="true">
          <path d="M4 22L34 4L42 18L10 34L4 22Z" fill="#FCD34D" />
          <path d="M4 22L10 34H42V18L10 34" fill="#D97706" />
          <circle cx="20" cy="23" r="3" fill="#78350F" opacity="0.65" />
          <circle cx="31" cy="25" r="2.4" fill="#78350F" opacity="0.65" />
        </svg>
      </div>

      {/* Jerry gliding on a Floating Cheese Wedge in open right stage space (desktop/tablet) */}
      <div className="animate-tj-jerry-roam hidden lg:flex flex-col items-center absolute right-[10%] bottom-[18%]">
        <div className="mb-1 rounded-full border border-amber-400/35 bg-slate-950/90 px-2.5 py-0.5 text-[10px] font-bold tracking-wide text-amber-200 shadow-lg">
          {focusField === 'password' && !showPassword
            ? 'Vault Locked! Shhh!'
            : focusField === 'password' && showPassword
              ? 'Hey! No peeking!'
              : focusField === 'username'
                ? 'Type your ID!'
                : 'Catch me if you can!'}
        </div>
        <svg
          width="112"
          height="94"
          viewBox="0 0 112 94"
          fill="none"
          className="drop-shadow-[0_14px_22px_rgba(0,0,0,0.75)]"
          aria-label="Jerry gliding on a floating cheese wedge"
        >
          {/* Floating Golden Cheese Hover-Board */}
          <path d="M10 74L72 52L102 68L32 88L10 74Z" fill="#FBBF24" />
          <path d="M10 74L32 88H102V68L32 88" fill="#D97706" />
          <circle cx="48" cy="76" r="3.5" fill="#78350F" opacity="0.6" />
          <circle cx="72" cy="72" r="3" fill="#78350F" opacity="0.6" />

          {/* Jerry standing atop the cheese */}
          <g transform="translate(18, 4)">
            <path
              d="M62 56C74 52 76 38 68 32"
              stroke="#FDA4AF"
              strokeWidth="3.5"
              strokeLinecap="round"
            />
            <ellipse cx="42" cy="52" rx="17" ry="13" fill="#B45309" />
            <ellipse cx="38" cy="55" rx="9" ry="7" fill="#FDE68A" />
            <circle cx="26" cy="22" r="11" fill="#B45309" />
            <circle cx="26" cy="22" r="6.8" fill="#FDBA74" />
            <circle cx="52" cy="20" r="11" fill="#B45309" />
            <circle cx="52" cy="20" r="6.8" fill="#FDBA74" />
            <ellipse cx="38" cy="34" rx="15" ry="12.5" fill="#D97706" />
            <ellipse cx="33" cy="39" rx="10" ry="7" fill="#FEF3C7" />
            <ellipse cx="31" cy="31" rx="3.2" ry="4" fill="#FFFFFF" />
            <ellipse cx="42" cy="31" rx="3.2" ry="4" fill="#FFFFFF" />
            <circle cx="30.5" cy="31.5" r="1.9" fill="#0F172A" />
            <circle cx="41.5" cy="31.5" r="1.9" fill="#0F172A" />
            <circle cx="25" cy="38" r="3" fill="#FB7185" />
            <path
              d="M27 42C31 44 35 44 38 41"
              stroke="#78350F"
              strokeWidth="1.6"
              strokeLinecap="round"
            />
            {focusField === 'password' && (
              <g transform="translate(2, 39)">
                <circle cx="6" cy="6" r="5" stroke="#FBBF24" strokeWidth="2.4" fill="none" />
                <path
                  d="M11 6H22M18 6V10M21 6V10"
                  stroke="#FBBF24"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                />
              </g>
            )}
          </g>
        </svg>
      </div>

      {/* Subtle corner Mouse-Hole Vignette on bottom-left (static atmospheric detail) */}
      <div className="absolute bottom-0 left-6 hidden sm:block opacity-75">
        <svg width="64" height="52" viewBox="0 0 64 52" fill="none" aria-hidden="true">
          <path
            d="M8 52V26C8 13 19 4 32 4C45 4 56 13 56 26V52H8Z"
            fill="#451A03"
            stroke="#92400E"
            strokeWidth="2.5"
          />
          <path d="M14 52V28C14 18 22 10 32 10C42 10 50 18 50 28V52H14Z" fill="#070910" />
          <ellipse cx="32" cy="49" rx="14" ry="3" fill="#FBBF24" opacity="0.2" />
        </svg>
      </div>
    </div>
  );
}

/**
 * Tom the Cat cleanly holding the top wooden frame of the Username Board with
 * connected cartoon arms & paws, plus reactive blindfold & single-eye peek on Password.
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

  const pupilShiftX = isTrackingUsername ? Math.min(usernameLength, 14) * 0.28 - 1.8 : 0;
  const pupilShiftY = isTrackingUsername ? 2.4 : isSneakyPeek ? 2.8 : 0;

  return (
    <div
      className={`relative transition-transform duration-500 ${
        shouldPatrol ? 'animate-tj-tom-patrol' : 'translate-x-0'
      } ${hasError ? 'animate-tj-shake' : ''}`}
    >
      {/* Tom's Head, Shoulders, and Connected Arms gripping the top edge of the Username Board */}
      <div className="pointer-events-none relative mx-auto -mb-3 flex w-full max-w-[380px] items-end justify-center select-none">
        {/* Speech Bubble */}
        <div className="absolute -top-1 right-0 sm:-right-2 z-20">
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
          <div className="pointer-events-none absolute left-14 top-0 z-20 flex gap-3 text-base text-amber-300 animate-pulse">
            <span>✦</span>
            <span>★</span>
          </div>
        )}

        <svg
          width="280"
          height="136"
          viewBox="0 0 280 136"
          fill="none"
          className="drop-shadow-[0_12px_20px_rgba(0,0,0,0.65)]"
          aria-label="Tom holding the username board"
        >
          {/* Tail curling smoothly behind shoulder */}
          <path
            d="M72 114C42 104 42 66 60 58"
            stroke="#475569"
            strokeWidth="11"
            strokeLinecap="round"
            className="animate-tj-tail"
          />
          <path
            d="M60 58C63 56 66 57 68 60"
            stroke="#F8FAFC"
            strokeWidth="7"
            strokeLinecap="round"
            className="animate-tj-tail"
          />

          {/* Shoulders / Upper Chest */}
          <ellipse cx="140" cy="116" rx="54" ry="22" fill="#475569" />
          <ellipse cx="140" cy="118" rx="28" ry="15" fill="#E2E8F0" />

          {/* Connected Left & Right Arms reaching down to hold the board top rim */}
          <path
            d="M92 110C72 112 62 120 60 128"
            stroke="#475569"
            strokeWidth="16"
            strokeLinecap="round"
          />
          <path
            d="M188 110C208 112 218 120 220 128"
            stroke="#475569"
            strokeWidth="16"
            strokeLinecap="round"
          />

          {/* Cat Ears */}
          <g className="animate-tj-ear">
            <path d="M99 52L87 14L125 34Z" fill="#475569" />
            <path d="M103 44L94 22L118 36Z" fill="#FDA4AF" />
          </g>
          <g className="animate-tj-ear">
            <path d="M181 52L193 14L155 34Z" fill="#475569" />
            <path d="M177 44L186 22L162 36Z" fill="#FDA4AF" />
          </g>

          {/* Cat Head */}
          <ellipse cx="140" cy="68" rx="46" ry="38" fill="#64748B" />
          <path d="M93 70L81 64L91 80L81 84L95 88" fill="#64748B" />
          <path d="M187 70L199 64L189 80L199 84L185 88" fill="#64748B" />

          {/* White Muzzle */}
          <ellipse cx="140" cy="83" rx="28" ry="19" fill="#F1F5F9" />

          {/* Eyes / Creative Sleep-Mask Blindfold / Single-Eye Peek */}
          {isBlindfolded ? (
            <g className="animate-tj-blindfold">
              <path d="M95 57H185" stroke="#991B1B" strokeWidth="6" strokeLinecap="round" />
              <rect
                x="101"
                y="45"
                width="78"
                height="26"
                rx="13"
                fill="#DC2626"
                stroke="#FDE047"
                strokeWidth="2.4"
              />
              <path d="M115 46V70M165 46V70" stroke="#FDE047" strokeWidth="2" opacity="0.7" />
              <text
                x="140"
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
              <path d="M95 57H181" stroke="#991B1B" strokeWidth="5" strokeLinecap="round" />
              <rect
                x="101"
                y="46"
                width="46"
                height="24"
                rx="12"
                fill="#DC2626"
                stroke="#FDE047"
                strokeWidth="2.2"
              />
              <ellipse
                cx="158"
                cy="60"
                rx="11"
                ry="13"
                fill="#FEF08A"
                stroke="#1E293B"
                strokeWidth="2"
              />
              <ellipse
                cx={158 + pupilShiftX}
                cy={60 + pupilShiftY}
                rx="4.6"
                ry="7"
                fill="#0F172A"
              />
              <circle cx={160 + pupilShiftX} cy={57 + pupilShiftY} r="1.8" fill="#FFFFFF" />
              <path
                d="M143 48C155 34 173 34 181 46L171 50C163 42 153 43 145 52Z"
                fill="#EF4444"
                stroke="#FDE047"
                strokeWidth="1.8"
              />
            </g>
          ) : (
            <g>
              <ellipse
                cx="123"
                cy="58"
                rx="10.5"
                ry="13"
                fill="#FEF08A"
                stroke="#1E293B"
                strokeWidth="2"
              />
              <ellipse
                cx="157"
                cy="58"
                rx="10.5"
                ry="13"
                fill="#FEF08A"
                stroke="#1E293B"
                strokeWidth="2"
              />
              <ellipse
                cx={123 + pupilShiftX}
                cy={58 + pupilShiftY}
                rx="4.5"
                ry="7"
                fill="#0F172A"
              />
              <ellipse
                cx={157 + pupilShiftX}
                cy={58 + pupilShiftY}
                rx="4.5"
                ry="7"
                fill="#0F172A"
              />
              <circle cx={125 + pupilShiftX} cy={55 + pupilShiftY} r="1.8" fill="#FFFFFF" />
              <circle cx={159 + pupilShiftX} cy={55 + pupilShiftY} r="1.8" fill="#FFFFFF" />
            </g>
          )}

          {/* Nose & Mouth */}
          <path d="M133 76H147L140 83Z" fill="#FB7185" />
          {isBlindfolded ? (
            <circle cx="140" cy="91" r="4" fill="#1E293B" />
          ) : (
            <path
              d="M125 89C131 96 149 96 155 89"
              stroke="#1E293B"
              strokeWidth="2.6"
              strokeLinecap="round"
            />
          )}

          {/* Whiskers */}
          <g className="animate-tj-whisker" stroke="#CBD5E1" strokeWidth="1.8" strokeLinecap="round">
            <line x1="85" y1="76" x2="113" y2="80" />
            <line x1="83" y1="85" x2="113" y2="85" />
            <line x1="167" y1="80" x2="195" y2="76" />
            <line x1="167" y1="85" x2="197" y2="85" />
          </g>

          {/* Gloved White Paws gripping the top rail of the Username Board */}
          <g>
            <ellipse cx="60" cy="127" rx="16" ry="10" fill="#F8FAFC" stroke="#1E293B" strokeWidth="2.2" />
            <path d="M54 120V134M60 119V135M66 120V134" stroke="#CBD5E1" strokeWidth="1.6" strokeLinecap="round" />
            <ellipse cx="220" cy="127" rx="16" ry="10" fill="#F8FAFC" stroke="#1E293B" strokeWidth="2.2" />
            <path d="M214 120V134M220 119V135M226 120V134" stroke="#CBD5E1" strokeWidth="1.6" strokeLinecap="round" />
          </g>
        </svg>

        {/* Mini Jerry peeking on the right corner of the board when typing username */}
        {isTrackingUsername && (
          <div className="animate-tj-mouse absolute right-2 bottom-2 z-20">
            <svg width="44" height="40" viewBox="0 0 86 76" fill="none" aria-hidden="true">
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

      {/* Username Board */}
      <div className="relative z-10">{children}</div>
    </div>
  );
}

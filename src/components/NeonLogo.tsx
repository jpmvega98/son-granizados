import React from 'react';

interface NeonLogoProps {
  className?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
}

export default function NeonLogo({ className = '', size = 'md' }: NeonLogoProps) {
  // Determine scale classes based on size
  const sizeClasses = {
    xs: 'w-32 h-20',
    sm: 'w-48 h-32',
    md: 'w-72 h-48',
    lg: 'w-96 h-64',
    xl: 'w-[450px] h-[300px]'
  };

  return (
    <div className={`relative select-none flex flex-col items-center justify-center ${sizeClasses[size]} ${className}`} id="neon_logo_container">
      {/* Neon Glow Definitions & Styles injected directly for clean runtime execution */}
      <style>{`
        @keyframes neon-pulse-pink {
          0%, 100% {
            filter: drop-shadow(0 0 2px #ff2a8d) drop-shadow(0 0 8px #ff2a8d) drop-shadow(0 0 15px #ff2a8d);
            opacity: 0.98;
          }
          50% {
            filter: drop-shadow(0 0 3px #ff2a8d) drop-shadow(0 0 12px #ff2a8d) drop-shadow(0 0 22px #ff2a8d);
            opacity: 1;
          }
        }
        
        @keyframes neon-pulse-blue {
          0%, 100% {
            filter: drop-shadow(0 0 2px #00d2ff) drop-shadow(0 0 8px #00d2ff) drop-shadow(0 0 15px #00d2ff);
            opacity: 0.95;
          }
          50% {
            filter: drop-shadow(0 0 4px #00d2ff) drop-shadow(0 0 14px #00d2ff) drop-shadow(0 0 25px #00d2ff);
            opacity: 1;
          }
        }

        @keyframes neon-pulse-white {
          0%, 100% {
            filter: drop-shadow(0 0 1px #fff) drop-shadow(0 0 4px #00d2ff);
          }
          50% {
            filter: drop-shadow(0 0 2px #fff) drop-shadow(0 0 7px #00d2ff);
          }
        }

        @keyframes neon-flicker {
          0%, 18%, 22%, 25%, 53%, 57%, 100% {
            opacity: 1;
          }
          20%, 24%, 55% {
            opacity: 0.7;
            filter: saturate(0.8);
          }
        }

        .neon-pink-glow {
          animation: neon-pulse-pink 3s ease-in-out infinite alternate;
        }

        .neon-blue-glow {
          animation: neon-pulse-blue 2.5s ease-in-out infinite alternate;
        }

        .neon-white-glow {
          animation: neon-pulse-white 2s ease-in-out infinite alternate;
        }

        .neon-sign {
          animation: neon-flicker 10s linear infinite;
        }
      `}</style>

      {/* Vector Neon Sign SVG */}
      <svg
        viewBox="0 0 500 340"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="w-full h-full neon-sign"
      >
        {/* ======================================= */}
        {/* 1. OUTER NEON FRAME (BLUE) */}
        {/* ======================================= */}
        <path
          d="M 120 155 C 80 155, 60 180, 60 210 C 60 250, 100 285, 250 285 C 400 285, 440 250, 440 210 C 440 180, 420 155, 380 155 M 380 155 C 370 155, 340 100, 250 100 C 160 100, 130 155, 120 155"
          stroke="#00d2ff"
          strokeWidth="4.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="neon-blue-glow"
        />
        {/* Secondary thinner white core path for realistic neon tube thickness */}
        <path
          d="M 120 155 C 80 155, 60 180, 60 210 C 60 250, 100 285, 250 285 C 400 285, 440 250, 440 210 C 440 180, 420 155, 380 155 M 380 155 C 370 155, 340 100, 250 100 C 160 100, 130 155, 120 155"
          stroke="#ffffff"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          opacity="0.9"
        />

        {/* ======================================= */}
        {/* 2. LEFT GRANIZADO CUP (PINK) */}
        {/* ======================================= */}
        <g className="neon-pink-glow">
          {/* Cup Rim */}
          <path d="M 100 135 L 155 135" stroke="#ff2a8d" strokeWidth="3.5" strokeLinecap="round" />
          {/* Cup Body */}
          <path d="M 105 135 L 115 175 C 116 179, 120 181, 124 181 L 131 181 C 135 181, 139 179, 140 175 L 150 135" stroke="#ff2a8d" strokeWidth="3" strokeLinejoin="round" />
          {/* Slushy Slanted Ice Dome */}
          <path d="M 102 135 C 102 110, 115 95, 127 95 C 140 95, 153 110, 153 135" stroke="#ff2a8d" strokeWidth="3" />
          <path d="M 110 135 C 110 120, 120 105, 127 105 C 135 105, 145 120, 145 135" stroke="#ff2a8d" strokeWidth="1.5" opacity="0.7" />
          {/* Straw */}
          <path d="M 127 115 L 127 85 C 127 82, 131 80, 134 80 L 138 80" stroke="#ff2a8d" strokeWidth="3" strokeLinecap="round" />
        </g>
        {/* Thinner white core for left cup */}
        <g opacity="0.8">
          <path d="M 100 135 L 155 135" stroke="#ffffff" strokeWidth="1" />
          <path d="M 105 135 L 115 175 C 116 179, 120 181, 124 181 L 131 181 C 135 181, 139 179, 140 175 L 150 135" stroke="#ffffff" strokeWidth="0.8" />
          <path d="M 127 115 L 127 85 C 127 82, 131 80, 134 80 L 138 80" stroke="#ffffff" strokeWidth="1" />
        </g>

        {/* ======================================= */}
        {/* 3. RIGHT GRANIZADO CUP (BLUE) */}
        {/* ======================================= */}
        <g className="neon-blue-glow">
          {/* Cup Rim */}
          <path d="M 345 135 L 400 135" stroke="#00d2ff" strokeWidth="3.5" strokeLinecap="round" />
          {/* Cup Body */}
          <path d="M 350 135 L 360 175 C 361 179, 365 181, 369 181 L 376 181 C 380 181, 384 179, 385 175 L 395 135" stroke="#00d2ff" strokeWidth="3" strokeLinejoin="round" />
          {/* Slushy Slanted Ice Dome */}
          <path d="M 347 135 C 347 110, 360 95, 372 95 C 385 95, 398 110, 398 135" stroke="#00d2ff" strokeWidth="3" />
          <path d="M 355 135 C 355 120, 365 105, 372 105 C 380 105, 390 120, 390 135" stroke="#00d2ff" strokeWidth="1.5" opacity="0.7" />
          {/* Straw */}
          <path d="M 372 115 L 372 85 C 372 82, 376 80, 379 80 L 383 80" stroke="#00d2ff" strokeWidth="3" strokeLinecap="round" />
        </g>
        {/* Thinner white core for right cup */}
        <g opacity="0.8">
          <path d="M 345 135 L 400 135" stroke="#ffffff" strokeWidth="1" />
          <path d="M 350 135 L 360 175 C 361 179, 365 181, 369 181 L 376 181 C 380 181, 384 179, 385 175 L 395 135" stroke="#ffffff" strokeWidth="0.8" />
          <path d="M 372 115 L 372 85 C 372 82, 376 80, 379 80 L 383 80" stroke="#ffffff" strokeWidth="1" />
        </g>

        {/* ======================================= */}
        {/* 4. "= son =" TEXT (PINK NEON) */}
        {/* ======================================= */}
        <g className="neon-pink-glow">
          {/* Left rays/accents */}
          <path d="M 170 132 L 182 136" stroke="#ff2a8d" strokeWidth="3" strokeLinecap="round" />
          <path d="M 172 145 L 184 145" stroke="#ff2a8d" strokeWidth="3" strokeLinecap="round" />
          <path d="M 174 158 L 183 151" stroke="#ff2a8d" strokeWidth="3" strokeLinecap="round" />

          {/* Cursive 'son' (Styled using optimized SVG paths for letters) */}
          {/* 's' */}
          <path
            d="M 205 142 C 200 142, 196 144, 196 148 C 196 151, 199 152, 203 154 C 208 156, 210 157, 210 161 C 210 166, 204 168, 199 168 C 194 168, 192 165, 192 163"
            stroke="#ff2a8d"
            strokeWidth="4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {/* 'o' */}
          <path
            d="M 233 155 C 233 147, 226 142, 219 142 C 212 142, 207 147, 207 155 C 207 163, 212 168, 219 168 C 226 168, 233 163, 233 155 Z"
            stroke="#ff2a8d"
            strokeWidth="4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {/* 'n' */}
          <path
            d="M 239 168 L 239 143 C 239 143, 243 142, 248 142 C 253 142, 256 145, 256 150 L 256 168"
            stroke="#ff2a8d"
            strokeWidth="4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* Right rays/accents */}
          <path d="M 330 132 L 318 136" stroke="#ff2a8d" strokeWidth="3" strokeLinecap="round" />
          <path d="M 328 145 L 316 145" stroke="#ff2a8d" strokeWidth="3" strokeLinecap="round" />
          <path d="M 326 158 L 317 151" stroke="#ff2a8d" strokeWidth="3" strokeLinecap="round" />
        </g>
        {/* White inner core for "= son =" */}
        <g opacity="0.8">
          <path d="M 170 132 L 182 136" stroke="#ffffff" strokeWidth="0.8" />
          <path d="M 172 145 L 184 145" stroke="#ffffff" strokeWidth="0.8" />
          <path d="M 174 158 L 183 151" stroke="#ffffff" strokeWidth="0.8" />

          <path d="M 205 142 C 200 142, 196 144, 196 148 C 196 151, 199 152, 203 154 C 208 156, 210 157, 210 161 C 210 166, 204 168, 199 168" stroke="#ffffff" strokeWidth="1" strokeLinecap="round" />
          <path d="M 233 155 C 233 147, 226 142, 219 142 C 212 142, 207 147, 207 155 C 207 163, 212 168, 219 168 C 226 168, 233 163, 233 155 Z" stroke="#ffffff" strokeWidth="1" />
          <path d="M 239 168 L 239 143 C 239 143, 243 142, 248 142 C 253 142, 256 145, 256 150 L 256 168" stroke="#ffffff" strokeWidth="1" />

          <path d="M 330 132 L 318 136" stroke="#ffffff" strokeWidth="0.8" />
          <path d="M 328 145 L 316 145" stroke="#ffffff" strokeWidth="0.8" />
          <path d="M 326 158 L 317 151" stroke="#ffffff" strokeWidth="0.8" />
        </g>

        {/* ======================================= */}
        {/* 5. "GRANIZADOS" TEXT (BOLD BLUE NEON) */}
        {/* ======================================= */}
        <g className="neon-blue-glow">
          {/* Individual letters for GRANIZADOS */}
          {/* G */}
          <path d="M 112 208 C 112 196, 122 188, 131 188 C 140 188, 144 195, 144 201 L 144 205 L 132 205 M 144 205 L 144 220 C 144 220, 139 224, 131 224 C 122 224, 112 218, 112 208" stroke="#00d2ff" strokeWidth="5.5" strokeLinecap="round" strokeLinejoin="round" />
          {/* R */}
          <path d="M 153 224 L 153 189 L 167 189 C 173 189, 177 192, 177 199 C 177 206, 172 208, 165 208 L 153 208 M 165 208 L 177 224" stroke="#00d2ff" strokeWidth="5.5" strokeLinecap="round" strokeLinejoin="round" />
          {/* A */}
          <path d="M 184 224 L 194 189 L 204 224 M 188 212 L 200 212" stroke="#00d2ff" strokeWidth="5.5" strokeLinecap="round" strokeLinejoin="round" />
          {/* N */}
          <path d="M 212 224 L 212 189 L 227 224 L 227 189" stroke="#00d2ff" strokeWidth="5.5" strokeLinecap="round" strokeLinejoin="round" />
          {/* I */}
          <path d="M 239 189 L 247 189 M 243 189 L 243 224 M 239 224 L 247 224" stroke="#00d2ff" strokeWidth="5.5" strokeLinecap="round" />
          {/* Z */}
          <path d="M 256 189 L 273 189 L 256 224 L 273 224" stroke="#00d2ff" strokeWidth="5.5" strokeLinecap="round" strokeLinejoin="round" />
          {/* A */}
          <path d="M 282 224 L 292 189 L 302 224 M 286 212 L 298 212" stroke="#00d2ff" strokeWidth="5.5" strokeLinecap="round" strokeLinejoin="round" />
          {/* D */}
          <path d="M 311 189 L 322 189 C 330 189, 335 195, 335 206 C 335 217, 330 224, 322 224 L 311 224 Z" stroke="#00d2ff" strokeWidth="5.5" strokeLinejoin="round" strokeLinecap="round" />
          {/* O */}
          <path d="M 361 206 C 361 195, 354 188, 346 188 C 338 188, 331 195, 331 206 C 331 217, 338 224, 346 224 C 354 224, 361 217, 361 206 Z" stroke="#00d2ff" strokeWidth="5.5" strokeLinejoin="round" />
          {/* S */}
          <path d="M 388 196 C 388 192, 384 189, 377 189 C 370 189, 367 192, 367 197 C 367 205, 388 205, 388 214 C 388 221, 380 224, 374 224 C 368 224, 366 221, 366 217" stroke="#00d2ff" strokeWidth="5.5" strokeLinecap="round" strokeLinejoin="round" />
        </g>
        {/* White inner tube for "GRANIZADOS" (Realistic Neon Thickness) */}
        <g opacity="0.95" stroke="#ffffff" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
          <path d="M 112 208 C 112 196, 122 188, 131 188 C 140 188, 144 195, 144 201 L 144 205 L 132 205 M 144 205 L 144 220 C 144 220, 139 224, 131 224 C 122 224, 112 218, 112 208" />
          <path d="M 153 224 L 153 189 L 167 189 C 173 189, 177 192, 177 199 C 177 206, 172 208, 165 208 L 153 208 M 165 208 L 177 224" />
          <path d="M 184 224 L 194 189 L 204 224 M 188 212 L 200 212" />
          <path d="M 212 224 L 212 189 L 227 224 L 227 189" />
          <path d="M 239 189 L 247 189 M 243 189 L 243 224 M 239 224 L 247 224" />
          <path d="M 256 189 L 273 189 L 256 224 L 273 224" />
          <path d="M 282 224 L 292 189 L 302 224 M 286 212 L 298 212" />
          <path d="M 311 189 L 322 189 C 330 189, 335 195, 335 206 C 335 217, 330 224, 322 224 L 311 224 Z" />
          <path d="M 361 206 C 361 195, 354 188, 346 188 C 338 188, 331 195, 331 206 C 331 217, 338 224, 346 224 C 354 224, 361 217, 361 206 Z" />
          <path d="M 388 196 C 388 192, 384 189, 377 189 C 370 189, 367 192, 367 197 C 367 205, 388 205, 388 214 C 388 221, 380 224, 374 224 C 368 224, 366 221, 366 217" />
        </g>

        {/* ======================================= */}
        {/* 6. PINK CURVED UNDERLINE DIVIDER */}
        {/* ======================================= */}
        <path
          d="M 130 240 C 180 252, 320 252, 370 240"
          stroke="#ff2a8d"
          strokeWidth="3.5"
          strokeLinecap="round"
          className="neon-pink-glow"
        />
        <path
          d="M 130 240 C 180 252, 320 252, 370 240"
          stroke="#ffffff"
          strokeWidth="1"
          strokeLinecap="round"
          opacity="0.8"
        />

        {/* ======================================= */}
        {/* 7. SNOWFLAKE & ACCENT LINES (CYAN) */}
        {/* ======================================= */}
        <g className="neon-blue-glow">
          {/* Left bottom dash */}
          <path d="M 195 264 L 210 264" stroke="#00d2ff" strokeWidth="3" strokeLinecap="round" />
          {/* Right bottom dash */}
          <path d="M 290 264 L 305 264" stroke="#00d2ff" strokeWidth="3" strokeLinecap="round" />

          {/* Snowflake shape (detailed representation of the neon snowflake at 250, 264) */}
          <g transform="translate(250, 264)">
            {/* Six main arms */}
            <path d="M 0 -12 L 0 12" stroke="#00d2ff" strokeWidth="2.5" strokeLinecap="round" />
            <path d="M -10 -6 L 10 6" stroke="#00d2ff" strokeWidth="2.5" strokeLinecap="round" />
            <path d="M -10 6 L 10 -6" stroke="#00d2ff" strokeWidth="2.5" strokeLinecap="round" />
            
            {/* Little V-shapes on arms */}
            <path d="M -3 -8 L 0 -11 L 3 -8" stroke="#00d2ff" strokeWidth="2" strokeLinecap="round" fill="none" />
            <path d="M -3 8 L 0 11 L 3 8" stroke="#00d2ff" strokeWidth="2" strokeLinecap="round" fill="none" />
            <path d="M -8 -1 L -10 -4 L -6 -5" stroke="#00d2ff" strokeWidth="1.8" strokeLinecap="round" fill="none" />
            <path d="M 8 1 L 10 4 L 6 5" stroke="#00d2ff" strokeWidth="1.8" strokeLinecap="round" fill="none" />
            <path d="M -8 1 L -10 4 L -6 5" stroke="#00d2ff" strokeWidth="1.8" strokeLinecap="round" fill="none" />
            <path d="M 8 -1 L 10 -4 L 6 -5" stroke="#00d2ff" strokeWidth="1.8" strokeLinecap="round" fill="none" />
          </g>
        </g>
        {/* Snowflake white core */}
        <g opacity="0.8" stroke="#ffffff" strokeLinecap="round">
          <path d="M 195 264 L 210 264" strokeWidth="1" />
          <path d="M 290 264 L 305 264" strokeWidth="1" />
          <g transform="translate(250, 264)">
            <path d="M 0 -12 L 0 12" strokeWidth="0.8" />
            <path d="M -10 -6 L 10 6" strokeWidth="0.8" />
            <path d="M -10 6 L 10 -6" strokeWidth="0.8" />
          </g>
        </g>
      </svg>
    </div>
  );
}

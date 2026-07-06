/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { motion } from 'motion/react';

interface BackgroundParticlesProps {
  isDarkMode: boolean;
}

export function BackgroundParticles({ isDarkMode }: BackgroundParticlesProps) {
  return (
    <div className="fixed inset-0 -z-50 pointer-events-none overflow-hidden select-none" id="dashboard_background_particles">
      {/* Dynamic Grid Overlay */}
      <div 
        className={`absolute inset-0 transition-opacity duration-700 ${
          isDarkMode 
            ? 'opacity-[0.03] bg-[linear-gradient(to_right,#ffffff_1px,transparent_1px),linear-gradient(to_bottom,#ffffff_1px,transparent_1px)]' 
            : 'opacity-[0.05] bg-[linear-gradient(to_right,#000000_1px,transparent_1px),linear-gradient(to_bottom,#000000_1px,transparent_1px)]'
        } bg-[size:4rem_4rem]`} 
      />

      {/* Floating Ambient Orb 1 */}
      <motion.div
        animate={{
          x: [0, 80, -30, 0],
          y: [0, -60, 40, 0],
          scale: [1, 1.15, 0.9, 1],
        }}
        transition={{
          duration: 25,
          repeat: Infinity,
          ease: 'easeInOut',
        }}
        className={`absolute top-[15%] left-[10%] w-72 h-72 md:w-[450px] md:h-[450px] rounded-full blur-[80px] md:blur-[120px] transition-colors duration-700 ${
          isDarkMode ? 'bg-sky-500/10' : 'bg-sky-400/15'
        }`}
      />

      {/* Floating Ambient Orb 2 */}
      <motion.div
        animate={{
          x: [0, -100, 50, 0],
          y: [0, 80, -50, 0],
          scale: [1, 0.9, 1.1, 1],
        }}
        transition={{
          duration: 30,
          repeat: Infinity,
          ease: 'easeInOut',
        }}
        className={`absolute bottom-[10%] right-[5%] w-80 h-80 md:w-[500px] md:h-[500px] rounded-full blur-[90px] md:blur-[130px] transition-colors duration-700 ${
          isDarkMode ? 'bg-violet-500/10' : 'bg-pink-400/15'
        }`}
      />

      {/* Subtle radial center vignette to ground the page content */}
      <div 
        className={`absolute inset-0 transition-colors duration-700 ${
          isDarkMode 
            ? 'bg-radial-gradient from-transparent via-transparent to-[#030712]/40' 
            : 'bg-radial-gradient from-transparent via-transparent to-slate-100/30'
        }`} 
      />
    </div>
  );
}

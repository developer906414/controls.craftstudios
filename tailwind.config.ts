import type { Config } from 'tailwindcss';

const config: Config = {
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        mc: {
          bg: '#131417',
          bgAlt: '#181920',
          panel: '#1e2026',
          panelHi: '#262833',
          card: '#23242d',
          cardHover: '#2a2b36',
          slot: '#14151b',
          border: '#2f3038',
          borderHi: '#3d3e49',
          borderDark: '#0b0b0e',
          grass: '#3c8527',
          grassMid: '#49a131',
          grassHi: '#6cc349',
          grassLight: '#8ee060',
          dirt: '#5b3a1e',
          gold: '#ffc02e',
          goldDark: '#c7800c',
          redstone: '#e2483d',
          redstoneDark: '#b52b2b',
          lapis: '#3ab3da',
          diamond: '#4aedd9',
          emerald: '#6CC349',
        },
      },
      fontFamily: {
        pixel: ['"Silkscreen"', 'ui-monospace', 'monospace'],
        body: ['Inter', 'system-ui', 'sans-serif'],
      },
      borderRadius: {
        mc: '12px',
        'mc-sm': '10px',
      },
    },
  },
  plugins: [],
};

export default config;

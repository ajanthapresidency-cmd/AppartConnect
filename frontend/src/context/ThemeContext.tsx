import React, { createContext, useContext, useState, useEffect } from 'react';
import { theme } from 'antd';

export type ThemeType = 'dark-teal' | 'midnight-blue' | 'emerald-forest' | 'sunset-purple' | 'light-teal';

interface ThemeConfig {
  algorithm: any;
  token: {
    colorPrimary: string;
    colorBgBase: string;
    colorTextBase: string;
    borderRadius: number;
    fontFamily: string;
  };
  cssVars: Record<string, string>;
}

const themeConfigs: Record<ThemeType, ThemeConfig> = {
  'dark-teal': {
    algorithm: theme.darkAlgorithm,
    token: {
      colorPrimary: '#00C6A2',
      colorBgBase: '#080C18',
      colorTextBase: '#F0F4FF',
      borderRadius: 8,
      fontFamily: "'Inter', -apple-system, sans-serif",
    },
    cssVars: {
      '--bg-base': '#080C18',
      '--bg-card': '#101626',
      '--border-subtle': '#1f293d',
      '--text-primary': '#F0F4FF',
      '--text-secondary': '#C2D1F0',
      '--text-muted': '#718096',
      '--bg-card-hover': '#162035',
      '--gradient-brand': 'linear-gradient(135deg, #00C6A2 0%, #007BFF 100%)',
      '--brand-teal': '#00C6A2',
    }
  },
  'midnight-blue': {
    algorithm: theme.darkAlgorithm,
    token: {
      colorPrimary: '#1E90FF',
      colorBgBase: '#0A1128',
      colorTextBase: '#F0F8FF',
      borderRadius: 8,
      fontFamily: "'Inter', -apple-system, sans-serif",
    },
    cssVars: {
      '--bg-base': '#0A1128',
      '--bg-card': '#131F42',
      '--border-subtle': '#1D2F61',
      '--text-primary': '#F0F8FF',
      '--text-secondary': '#A5BBEF',
      '--text-muted': '#5D73A6',
      '--bg-card-hover': '#1B2C5C',
      '--gradient-brand': 'linear-gradient(135deg, #1E90FF 0%, #00008B 100%)',
      '--brand-teal': '#1E90FF',
    }
  },
  'emerald-forest': {
    algorithm: theme.darkAlgorithm,
    token: {
      colorPrimary: '#10B981',
      colorBgBase: '#061F14',
      colorTextBase: '#ECFDF5',
      borderRadius: 8,
      fontFamily: "'Inter', -apple-system, sans-serif",
    },
    cssVars: {
      '--bg-base': '#061F14',
      '--bg-card': '#0D3A26',
      '--border-subtle': '#175C3F',
      '--text-primary': '#ECFDF5',
      '--text-secondary': '#A7F3D0',
      '--text-muted': '#4B8B6D',
      '--bg-card-hover': '#124E33',
      '--gradient-brand': 'linear-gradient(135deg, #10B981 0%, #064E3B 100%)',
      '--brand-teal': '#10B981',
    }
  },
  'sunset-purple': {
    algorithm: theme.darkAlgorithm,
    token: {
      colorPrimary: '#8B5CF6',
      colorBgBase: '#120E2E',
      colorTextBase: '#F5F3FF',
      borderRadius: 8,
      fontFamily: "'Inter', -apple-system, sans-serif",
    },
    cssVars: {
      '--bg-base': '#120E2E',
      '--bg-card': '#1F1947',
      '--border-subtle': '#30276B',
      '--text-primary': '#F5F3FF',
      '--text-secondary': '#DDD6FE',
      '--text-muted': '#7C70BC',
      '--bg-card-hover': '#2C2364',
      '--gradient-brand': 'linear-gradient(135deg, #8B5CF6 0%, #EC4899 100%)',
      '--brand-teal': '#8B5CF6',
    }
  },
  'light-teal': {
    algorithm: theme.defaultAlgorithm,
    token: {
      colorPrimary: '#00B594',
      colorBgBase: '#F9FAFB',
      colorTextBase: '#1F2937',
      borderRadius: 8,
      fontFamily: "'Inter', -apple-system, sans-serif",
    },
    cssVars: {
      '--bg-base': '#F9FAFB',
      '--bg-card': '#FFFFFF',
      '--border-subtle': '#E5E7EB',
      '--text-primary': '#1F2937',
      '--text-secondary': '#4B5563',
      '--text-muted': '#9CA3AF',
      '--bg-card-hover': '#F3F4F6',
      '--gradient-brand': 'linear-gradient(135deg, #00B594 0%, #2563EB 100%)',
      '--brand-teal': '#00B594',
    }
  }
};

interface ThemeContextType {
  themeChoice: ThemeType;
  setThemeChoice: (choice: ThemeType) => void;
  currentConfig: ThemeConfig;
}

const ThemeContext = createContext<ThemeContextType | null>(null);

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [themeChoice, setThemeChoiceState] = useState<ThemeType>(() => {
    return (localStorage.getItem('app_theme') as ThemeType) || 'dark-teal';
  });

  const setThemeChoice = (choice: ThemeType) => {
    localStorage.setItem('app_theme', choice);
    setThemeChoiceState(choice);
  };

  const currentConfig = themeConfigs[themeChoice];

  useEffect(() => {
    // Apply CSS Variables dynamically on mount and change
    const root = document.documentElement;
    Object.entries(currentConfig.cssVars).forEach(([key, val]) => {
      root.style.setProperty(key, val);
    });
  }, [themeChoice, currentConfig]);

  return (
    <ThemeContext.Provider value={{ themeChoice, setThemeChoice, currentConfig }}>
      {children}
    </ThemeContext.Provider>
  );
};

export const useAppTheme = () => {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useAppTheme must be inside ThemeProvider');
  return ctx;
};

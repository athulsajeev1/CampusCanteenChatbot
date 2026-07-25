import React from 'react';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { ThemeProvider, createTheme } from '@mui/material/styles';
import CssBaseline from '@mui/material/CssBaseline';

// Context & Guards
import { AuthProvider } from './context/AuthContext';
import { SimulatorProvider } from './context/SimulatorContext';
import ProtectedRoute from './components/ProtectedRoute';

// Layout & Pages
import Layout from './components/Layout';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import Orders from './pages/Orders';
import Menu from './pages/Menu';
import Stalls from './pages/Stalls';
import Students from './pages/Students';
import Analytics from './pages/Analytics';
import Settings from './pages/Settings';
import WhatsappSimulator from './pages/WhatsappSimulator';
import Slots from './pages/Slots';

// Configure a gorgeous dark-theme matching our styling guidelines
const theme = createTheme({
  palette: {
    mode: 'dark',
    primary: {
      main: '#ff7a45', // vibrant orange
    },
    secondary: {
      main: '#2f54eb', // deep blue
    },
    warning: {
      main: '#faad14', // amber yellow
    },
    success: {
      main: '#52c41a', // emerald green
    },
    error: {
      main: '#ff4d4f', // flat red
    },
    background: {
      default: 'rgb(9, 10, 15)',
      paper: 'rgb(25, 30, 48)',
    },
    text: {
      primary: '#f3f4f6',
      secondary: 'rgba(255, 255, 255, 0.45)',
    },
  },
  typography: {
    fontFamily: "'Outfit', -apple-system, BlinkMacSystemFont, sans-serif",
    h4: {
      fontWeight: 800,
    },
    subtitle1: {
      fontWeight: 700,
    },
    button: {
      textTransform: 'none',
      fontWeight: 600,
    },
  },
  components: {
    MuiButton: {
      styleOverrides: {
        root: {
          borderRadius: '10px',
        },
      },
    },
    MuiPaper: {
      styleOverrides: {
        root: {
          backgroundImage: 'none', // removes default MUI gradient overlays
        },
      },
    },
  },
});

function App() {
  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/login" element={<Login />} />
            
            {/* Protected Dashboard Routes */}
            <Route
              path="/"
              element={
                <ProtectedRoute>
                  <SimulatorProvider>
                    <Layout />
                  </SimulatorProvider>
                </ProtectedRoute>
              }
            >
              <Route index element={<Dashboard />} />
              <Route path="orders" element={<Orders />} />
              <Route path="menu" element={<Menu />} />
              <Route path="stalls" element={<Stalls />} />
              <Route path="students" element={<Students />} />
              <Route path="analytics" element={<Analytics />} />
              <Route path="settings" element={<Settings />} />
              <Route path="simulator" element={<WhatsappSimulator />} />
              <Route path="slots" element={<Slots />} />
            </Route>
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </ThemeProvider>
  );
}

export default App;

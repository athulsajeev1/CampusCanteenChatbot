import React, { useState, useContext, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { AuthContext } from '../context/AuthContext';
import {
  Box,
  TextField,
  Button,
  Typography,
  Alert,
  Paper,
  InputAdornment,
  IconButton
} from '@mui/material';
import { Mail, Lock, Eye, EyeOff, ShieldCheck } from 'lucide-react';

const Login = () => {
  const { login, user } = useContext(AuthContext);
  const navigate = useNavigate();
  
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    // If already logged in, redirect to dashboard
    if (user) {
      navigate('/');
    }
  }, [user, navigate]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    
    if (!email || !password) {
      setError('Please fill in all fields.');
      return;
    }

    setSubmitting(true);
    const result = await login(email, password);
    setSubmitting(false);

    if (result.success) {
      navigate('/');
    } else {
      setError(result.error);
    }
  };

  return (
    <Box
      sx={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: 'radial-gradient(circle at 10% 20%, rgb(18, 22, 33) 0%, rgb(9, 10, 15) 90%)',
        px: 2
      }}
    >
      <Paper
        className="glass-panel fade-in"
        sx={{
          p: { xs: 4, md: 5 },
          width: '100%',
          maxWidth: 440,
          background: 'rgba(25, 30, 48, 0.6)',
          border: '1px solid rgba(255, 255, 255, 0.08)',
          boxShadow: '0 12px 40px rgba(0, 0, 0, 0.4)',
          borderRadius: '24px',
          textAlign: 'center'
        }}
      >
        {/* Brand Logo Icon */}
        <Box
          sx={{
            width: 56,
            height: 56,
            borderRadius: '16px',
            background: 'linear-gradient(135deg, #ff7a45 0%, #ff4d4f 100%)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            margin: '0 auto 24px',
            boxShadow: '0 6px 20px rgba(255, 87, 34, 0.4)'
          }}
        >
          <ShieldCheck size={28} color="#fff" />
        </Box>

        <Typography variant="h4" sx={{ fontWeight: '800', color: '#fff', mb: 1, letterSpacing: -0.5 }}>
          Admin Login
        </Typography>
        <Typography variant="body2" sx={{ color: 'rgba(255, 255, 255, 0.45)', mb: 4, fontWeight: '500' }}>
          Canteen Pre-Booking Chatbot Dashboard
        </Typography>

        {error && (
          <Alert severity="error" sx={{ mb: 3, borderRadius: '12px', bgcolor: 'rgba(244, 67, 54, 0.1)', color: '#f44336' }}>
            {error}
          </Alert>
        )}

        <Box component="form" onSubmit={handleSubmit} noValidate>
          <TextField
            margin="normal"
            required
            fullWidth
            id="email"
            label="Email Address"
            name="email"
            autoComplete="email"
            autoFocus
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            InputProps={{
              startAdornment: (
                <InputAdornment position="start" sx={{ color: 'rgba(255,255,255,0.3)' }}>
                  <Mail size={18} />
                </InputAdornment>
              ),
            }}
            sx={{
              mb: 2.5,
              '& label': { color: 'rgba(255,255,255,0.4)', fontWeight: '500' },
              '& label.Mui-focused': { color: '#ff7a45' },
              '& .MuiInputBase-input': { color: '#fff' },
              '& .MuiOutlinedInput-root': {
                '& fieldset': { borderColor: 'rgba(255, 255, 255, 0.1)', borderRadius: '12px' },
                '&:hover fieldset': { borderColor: 'rgba(255, 255, 255, 0.2)' },
                '&.Mui-focused fieldset': { borderColor: '#ff7a45' },
                bgcolor: 'rgba(255, 255, 255, 0.02)'
              }
            }}
          />
          <TextField
            margin="normal"
            required
            fullWidth
            name="password"
            label="Password"
            type={showPassword ? 'text' : 'password'}
            id="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            InputProps={{
              startAdornment: (
                <InputAdornment position="start" sx={{ color: 'rgba(255,255,255,0.3)' }}>
                  <Lock size={18} />
                </InputAdornment>
              ),
              endAdornment: (
                <InputAdornment position="end">
                  <IconButton
                    aria-label="toggle password visibility"
                    onClick={() => setShowPassword(!showPassword)}
                    edge="end"
                    sx={{ color: 'rgba(255,255,255,0.3)' }}
                  >
                    {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                  </IconButton>
                </InputAdornment>
              )
            }}
            sx={{
              mb: 4,
              '& label': { color: 'rgba(255,255,255,0.4)', fontWeight: '500' },
              '& label.Mui-focused': { color: '#ff7a45' },
              '& .MuiInputBase-input': { color: '#fff' },
              '& .MuiOutlinedInput-root': {
                '& fieldset': { borderColor: 'rgba(255, 255, 255, 0.1)', borderRadius: '12px' },
                '&:hover fieldset': { borderColor: 'rgba(255, 255, 255, 0.2)' },
                '&.Mui-focused fieldset': { borderColor: '#ff7a45' },
                bgcolor: 'rgba(255, 255, 255, 0.02)'
              }
            }}
          />
          <Button
            type="submit"
            fullWidth
            variant="contained"
            disabled={submitting}
            sx={{
              py: 1.5,
              borderRadius: '12px',
              fontWeight: '700',
              fontSize: '1rem',
              background: 'linear-gradient(135deg, #ff7a45 0%, #ff4d4f 100%)',
              color: '#fff',
              textTransform: 'none',
              boxShadow: '0 4px 15px rgba(255, 87, 34, 0.3)',
              '&:hover': {
                background: 'linear-gradient(135deg, #ff8b5a 0%, #ff6264 100%)',
                boxShadow: '0 6px 20px rgba(255, 87, 34, 0.45)'
              }
            }}
          >
            {submitting ? 'Authenticating...' : 'Sign In'}
          </Button>
        </Box>
        <Typography variant="caption" sx={{ color: 'rgba(255, 255, 255, 0.25)', display: 'block', mt: 4 }}>
          Protected System. Authorized access only.
        </Typography>
      </Paper>
    </Box>
  );
};

export default Login;

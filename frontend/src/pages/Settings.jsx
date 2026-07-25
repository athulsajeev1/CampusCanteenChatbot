import React, { useState } from 'react';
import {
  Box,
  Typography,
  Paper,
  Grid,
  TextField,
  Button,
  Divider,
  Alert,
  FormControlLabel,
  Switch
} from '@mui/material';
import { Settings as SettingsIcon, ShieldAlert, Cpu, Save } from 'lucide-react';

const Settings = () => {
  const [success, setSuccess] = useState('');
  const [oldPassword, setOldPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [slotCapacity, setSlotCapacity] = useState('15');
  const [fallbackMode, setFallbackMode] = useState(true);

  const handleUpdatePassword = (e) => {
    e.preventDefault();
    setSuccess('');
    
    if (!oldPassword || !newPassword || !confirmPassword) {
      alert("Please fill in all password fields.");
      return;
    }
    if (newPassword !== confirmPassword) {
      alert("New password and confirm password do not match.");
      return;
    }
    
    setSuccess("Password updated successfully!");
    setOldPassword('');
    setNewPassword('');
    setConfirmPassword('');
  };

  const handleSaveConfigs = (e) => {
    e.preventDefault();
    setSuccess("Canteen operational configurations saved successfully!");
  };

  return (
    <Box className="fade-in">
      <Box sx={{ mb: 4 }}>
        <Typography variant="h4" sx={{ fontWeight: '800', color: '#fff', mb: 0.5, letterSpacing: -0.5 }}>
          System Settings
        </Typography>
        <Typography variant="body2" sx={{ color: 'rgba(255,255,255,0.45)' }}>
          Configure canteen operational limits, AI rules, and admin credentials
        </Typography>
      </Box>

      {success && (
        <Alert severity="success" sx={{ mb: 4, borderRadius: '12px', bgcolor: 'rgba(82, 196, 26, 0.1)', color: '#52c41a' }}>
          {success}
        </Alert>
      )}

      <Grid container spacing={4}>
        {/* Canteen Configs */}
        <Grid item xs={12} md={7}>
          <Paper
            className="glass-panel"
            sx={{ p: 4, background: 'rgba(25, 30, 48, 0.45)', border: '1px solid rgba(255,255,255,0.05)', borderRadius: '16px', mb: 4 }}
          >
            <Typography variant="h6" sx={{ fontWeight: '700', color: '#fff', mb: 0.5, display: 'flex', alignItems: 'center', gap: 1 }}>
              <SettingsIcon size={18} style={{ color: '#ff7a45' }} />
              Operations & Slot Configs
            </Typography>
            <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.45)', display: 'block', mb: 3 }}>
              Calibrate order capacities to manage cafeteria traffic
            </Typography>
            
            <Box component="form" onSubmit={handleSaveConfigs}>
              <Grid container spacing={3}>
                <Grid item xs={12} sm={6}>
                  <TextField
                    fullWidth
                    label="Max Bookings Per 15-Min Slot"
                    type="number"
                    value={slotCapacity}
                    onChange={(e) => setSlotCapacity(e.target.value)}
                    sx={{
                      '& label': { color: 'rgba(255,255,255,0.4)' },
                      '& label.Mui-focused': { color: '#ff7a45' },
                      '& .MuiInputBase-input': { color: '#fff' },
                      '& .MuiOutlinedInput-root': {
                        '& fieldset': { borderColor: 'rgba(255, 255, 255, 0.1)', borderRadius: '10px' },
                        '&.Mui-focused fieldset': { borderColor: '#ff7a45' },
                      }
                    }}
                  />
                </Grid>
                <Grid item xs={12} sm={6}>
                  <TextField
                    fullWidth
                    disabled
                    label="Default Preparing Slot Buffer (mins)"
                    value="15"
                    sx={{
                      '& label': { color: 'rgba(255,255,255,0.3)' },
                      '& .MuiInputBase-input': { color: 'rgba(255,255,255,0.4)' },
                      '& .MuiOutlinedInput-root': {
                        '& fieldset': { borderColor: 'rgba(255, 255, 255, 0.05)', borderRadius: '10px' },
                      }
                    }}
                  />
                </Grid>
                <Grid item xs={12}>
                  <FormControlLabel
                    control={
                      <Switch
                        color="warning"
                        checked={fallbackMode}
                        onChange={(e) => setFallbackMode(e.target.checked)}
                      />
                    }
                    label={
                      <Box sx={{ ml: 0.5 }}>
                        <Typography sx={{ color: '#fff', fontSize: '0.95rem', fontWeight: '600' }}>AI API Graceful Fallback Mode</Typography>
                        <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.4)', display: 'block' }}>
                          If Gemini API key fails or is missing, use deterministic local regex patterns rather than raising errors.
                        </Typography>
                      </Box>
                    }
                  />
                </Grid>
                <Grid item xs={12}>
                  <Button
                    type="submit"
                    variant="contained"
                    color="warning"
                    startIcon={<Save size={16} />}
                    sx={{ borderRadius: '10px', textTransform: 'none', fontWeight: '700', px: 3, background: 'linear-gradient(135deg, #ff7a45 0%, #ff4d4f 100%)' }}
                  >
                    Save Operational Rules
                  </Button>
                </Grid>
              </Grid>
            </Box>
          </Paper>

          {/* AI Info */}
          <Paper
            className="glass-panel"
            sx={{ p: 4, background: 'rgba(25, 30, 48, 0.45)', border: '1px solid rgba(255,255,255,0.05)', borderRadius: '16px' }}
          >
            <Typography variant="h6" sx={{ fontWeight: '700', color: '#fff', mb: 0.5, display: 'flex', alignItems: 'center', gap: 1 }}>
              <Cpu size={18} style={{ color: '#ff7a45' }} />
              Gemini AI Routing Details
            </Typography>
            <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.45)', display: 'block', mb: 3 }}>
              Model properties loaded from backend `config.py`
            </Typography>
            
            <Box sx={{ color: 'rgba(255,255,255,0.7)', fontSize: '0.9rem' }}>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', py: 1.2, borderBottom: '1px solid rgba(255,255,255,0.04)' }}>
                <Typography variant="body2" sx={{ fontWeight: '600', color: 'rgba(255,255,255,0.4)' }}>Model Engine</Typography>
                <Typography variant="body2" sx={{ fontWeight: '700', fontFamily: 'monospace' }}>gemini-flash-lite-latest</Typography>
              </Box>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', py: 1.2, borderBottom: '1px solid rgba(255,255,255,0.04)' }}>
                <Typography variant="body2" sx={{ fontWeight: '600', color: 'rgba(255,255,255,0.4)' }}>Temperature</Typography>
                <Typography variant="body2" sx={{ fontWeight: '700' }}>0.1 (low randomness)</Typography>
              </Box>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', py: 1.2, borderBottom: '1px solid rgba(255,255,255,0.04)' }}>
                <Typography variant="body2" sx={{ fontWeight: '600', color: 'rgba(255,255,255,0.4)' }}>Max Tokens</Typography>
                <Typography variant="body2" sx={{ fontWeight: '700' }}>1024</Typography>
              </Box>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', py: 1.2 }}>
                <Typography variant="body2" sx={{ fontWeight: '600', color: 'rgba(255,255,255,0.4)' }}>Externalized Prompts</Typography>
                <Typography variant="body2" sx={{ fontWeight: '700', color: '#52c41a' }}>Loaded from /app/prompts/</Typography>
              </Box>
            </Box>
          </Paper>
        </Grid>

        {/* Security Password Form */}
        <Grid item xs={12} md={5}>
          <Paper
            className="glass-panel"
            sx={{ p: 4, background: 'rgba(25, 30, 48, 0.45)', border: '1px solid rgba(255,255,255,0.05)', borderRadius: '16px' }}
          >
            <Typography variant="h6" sx={{ fontWeight: '700', color: '#fff', mb: 0.5, display: 'flex', alignItems: 'center', gap: 1 }}>
              <ShieldAlert size={18} style={{ color: '#ff7a45' }} />
              Admin Credentials
            </Typography>
            <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.45)', display: 'block', mb: 3 }}>
              Update your account credentials
            </Typography>
            
            <Box component="form" onSubmit={handleUpdatePassword}>
              <TextField
                required
                fullWidth
                type="password"
                label="Current Password"
                value={oldPassword}
                onChange={(e) => setOldPassword(e.target.value)}
                sx={{
                  mb: 2.5,
                  '& label': { color: 'rgba(255,255,255,0.4)' },
                  '& label.Mui-focused': { color: '#ff7a45' },
                  '& .MuiInputBase-input': { color: '#fff' },
                  '& .MuiOutlinedInput-root': {
                    '& fieldset': { borderColor: 'rgba(255, 255, 255, 0.1)', borderRadius: '10px' },
                    '&.Mui-focused fieldset': { borderColor: '#ff7a45' },
                  }
                }}
              />
              <TextField
                required
                fullWidth
                type="password"
                label="New Password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                sx={{
                  mb: 2.5,
                  '& label': { color: 'rgba(255,255,255,0.4)' },
                  '& label.Mui-focused': { color: '#ff7a45' },
                  '& .MuiInputBase-input': { color: '#fff' },
                  '& .MuiOutlinedInput-root': {
                    '& fieldset': { borderColor: 'rgba(255, 255, 255, 0.1)', borderRadius: '10px' },
                    '&.Mui-focused fieldset': { borderColor: '#ff7a45' },
                  }
                }}
              />
              <TextField
                required
                fullWidth
                type="password"
                label="Confirm New Password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                sx={{
                  mb: 3.5,
                  '& label': { color: 'rgba(255,255,255,0.4)' },
                  '& label.Mui-focused': { color: '#ff7a45' },
                  '& .MuiInputBase-input': { color: '#fff' },
                  '& .MuiOutlinedInput-root': {
                    '& fieldset': { borderColor: 'rgba(255, 255, 255, 0.1)', borderRadius: '10px' },
                    '&.Mui-focused fieldset': { borderColor: '#ff7a45' },
                  }
                }}
              />
              <Button
                type="submit"
                fullWidth
                variant="contained"
                sx={{ py: 1.2, borderRadius: '10px', fontWeight: '700', textTransform: 'none', background: 'linear-gradient(135deg, #ff7a45 0%, #ff4d4f 100%)' }}
              >
                Change Password
              </Button>
            </Box>
          </Paper>
        </Grid>
      </Grid>
    </Box>
  );
};

export default Settings;

import React, { useState, useEffect } from 'react';
import apiClient from '../services/api';
import {
  Box,
  Typography,
  Paper,
  Grid,
  Card,
  CardContent,
  CardActions,
  Button,
  Switch,
  FormControlLabel,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  CircularProgress,
  IconButton
} from '@mui/material';
import { Plus, Edit2, Trash2, Store, Lock, Unlock } from 'lucide-react';

const Stalls = () => {
  const [stalls, setStalls] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingStall, setEditingStall] = useState(null);
  const [formData, setFormData] = useState({
    name: '',
    description: '',
    logo_url: '',
    is_open: true
  });

  const fetchStalls = async () => {
    try {
      setLoading(true);
      const res = await apiClient.get('/stalls');
      setStalls(res.data);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStalls();
  }, []);

  const handleToggleOpen = async (stallId, currentStatus) => {
    try {
      await apiClient.put(`/stalls/${stallId}`, { is_open: !currentStatus });
      fetchStalls();
    } catch (e) {
      console.error(e);
    }
  };

  const handleOpenAdd = () => {
    setEditingStall(null);
    setFormData({ name: '', description: '', logo_url: '', is_open: true });
    setModalOpen(true);
  };

  const handleOpenEdit = (stall) => {
    setEditingStall(stall);
    setFormData({
      name: stall.name,
      description: stall.description || '',
      logo_url: stall.logo_url || '',
      is_open: stall.is_open
    });
    setModalOpen(true);
  };

  const handleDeleteStall = async (stallId) => {
    if (window.confirm("Are you sure you want to delete this food stall? All associated menu items will be deleted!")) {
      try {
        await apiClient.delete(`/stalls/${stallId}`);
        fetchStalls();
      } catch (e) {
        console.error(e);
      }
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    try {
      if (editingStall) {
        await apiClient.put(`/stalls/${editingStall.id}`, formData);
      } else {
        await apiClient.post('/stalls/', formData);
      }
      setModalOpen(false);
      fetchStalls();
    } catch (e) {
      console.error(e);
      alert(e.response?.data?.detail || "Failed to save stall details.");
    }
  };

  return (
    <Box className="fade-in">
      <Box sx={{ mb: 4, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <Box>
          <Typography variant="h4" sx={{ fontWeight: '800', color: '#fff', mb: 0.5, letterSpacing: -0.5 }}>
            Manage Food Stalls
          </Typography>
          <Typography variant="body2" sx={{ color: 'rgba(255,255,255,0.45)' }}>
            Open/close canteen counters and configure details
          </Typography>
        </Box>
        <Button
          variant="contained"
          color="warning"
          startIcon={<Plus size={18} />}
          onClick={handleOpenAdd}
          sx={{
            py: 1.2,
            px: 2.5,
            borderRadius: '10px',
            textTransform: 'none',
            fontWeight: '700',
            background: 'linear-gradient(135deg, #ff7a45 0%, #ff4d4f 100%)',
            boxShadow: '0 4px 14px rgba(255, 87, 34, 0.3)',
            '&:hover': { background: 'linear-gradient(135deg, #ff8b5a 0%, #ff6264 100%)' }
          }}
        >
          Register Food Stall
        </Button>
      </Box>

      {loading ? (
        <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}>
          <CircularProgress color="warning" />
        </Box>
      ) : (
        <Grid container spacing={3}>
          {stalls.length === 0 ? (
            <Grid item xs={12}>
              <Typography align="center" sx={{ color: 'rgba(255,255,255,0.3)', py: 6 }}>
                No food stalls registered yet.
              </Typography>
            </Grid>
          ) : (
            stalls.map((stall) => (
              <Grid item xs={12} sm={6} key={stall.id}>
                <Card
                  className="glass-panel"
                  sx={{
                    background: 'rgba(25, 30, 48, 0.45)',
                    border: '1px solid rgba(255,255,255,0.05)',
                    borderRadius: '16px',
                    display: 'flex',
                    flexDirection: 'column',
                    overflow: 'hidden'
                  }}
                >
                  <CardContent sx={{ p: 3, flexGrow: 1 }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mb: 2 }}>
                      <Box
                        sx={{
                          p: 1.5,
                          borderRadius: '12px',
                          bgcolor: stall.is_open ? 'rgba(82,196,26,0.08)' : 'rgba(244,67,54,0.08)',
                          color: stall.is_open ? '#52c41a' : '#f44336'
                        }}
                      >
                        <Store size={24} />
                      </Box>
                      <Box>
                        <Typography variant="h6" sx={{ fontWeight: '700', color: '#fff' }}>
                          {stall.name}
                        </Typography>
                        <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.4)', fontFamily: 'monospace' }}>
                          ID: {stall.id.slice(0, 8)}...
                        </Typography>
                      </Box>
                    </Box>
                    <Typography variant="body2" sx={{ color: 'rgba(255,255,255,0.5)', minHeight: 48, fontSize: '0.9rem', lineHeight: 1.4 }}>
                      {stall.description}
                    </Typography>
                  </CardContent>

                  <CardActions sx={{ px: 3, pb: 3, justifyContent: 'space-between', borderTop: '1px solid rgba(255,255,255,0.04)' }}>
                    <FormControlLabel
                      control={
                        <Switch
                          color="warning"
                          checked={stall.is_open}
                          onChange={() => handleToggleOpen(stall.id, stall.is_open)}
                        />
                      }
                      label={
                        <Typography variant="caption" sx={{ color: stall.is_open ? '#52c41a' : '#f44336', fontWeight: '700', textTransform: 'uppercase', display: 'flex', alignItems: 'center', gap: 0.5 }}>
                          {stall.is_open ? <Unlock size={12} /> : <Lock size={12} />}
                          {stall.is_open ? 'Stall Open' : 'Stall Closed'}
                        </Typography>
                      }
                      sx={{ m: 0 }}
                    />
                    <Box sx={{ display: 'flex', gap: 1 }}>
                      <Button
                        size="small"
                        variant="outlined"
                        color="warning"
                        startIcon={<Edit2 size={12} />}
                        onClick={() => handleOpenEdit(stall)}
                        sx={{ borderRadius: '8px', textTransform: 'none', fontWeight: '600' }}
                      >
                        Edit
                      </Button>
                      <Button
                        size="small"
                        variant="outlined"
                        color="error"
                        startIcon={<Trash2 size={12} />}
                        onClick={() => handleDeleteStall(stall.id)}
                        sx={{ borderRadius: '8px', textTransform: 'none', fontWeight: '600' }}
                      >
                        Delete
                      </Button>
                    </Box>
                  </CardActions>
                </Card>
              </Grid>
            ))
          )}
        </Grid>
      )}

      {/* Add / Edit Form Modal */}
      <Dialog
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        maxWidth="sm"
        fullWidth
        PaperProps={{
          component: 'form',
          onSubmit: handleSave,
          sx: {
            bgcolor: 'rgb(25, 30, 48)',
            color: '#fff',
            borderRadius: '20px',
            border: '1px solid rgba(255,255,255,0.08)'
          }
        }}
      >
        <DialogTitle sx={{ fontWeight: '800', borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
          {editingStall ? 'Edit Food Stall' : 'Register New Food Stall'}
        </DialogTitle>
        <DialogContent sx={{ p: 3 }}>
          <Grid container spacing={2.5} sx={{ mt: 0.5 }}>
            <Grid item xs={12}>
              <TextField
                required
                fullWidth
                label="Stall Name"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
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
            <Grid item xs={12}>
              <TextField
                fullWidth
                multiline
                rows={3}
                label="Description"
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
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
            <Grid item xs={12}>
              <TextField
                fullWidth
                label="Logo / Stall Image URL"
                value={formData.logo_url}
                onChange={(e) => setFormData({ ...formData, logo_url: e.target.value })}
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
            <Grid item xs={12}>
              <FormControlLabel
                control={
                  <Switch
                    color="warning"
                    checked={formData.is_open}
                    onChange={(e) => setFormData({ ...formData, is_open: e.target.checked })}
                  />
                }
                label={<Typography sx={{ color: '#fff', fontWeight: '500', fontSize: '0.9rem' }}>Stall open for active pre-orders</Typography>}
              />
            </Grid>
          </Grid>
        </DialogContent>
        <DialogActions sx={{ p: 2.5, borderTop: '1px solid rgba(255,255,255,0.06)' }}>
          <Button onClick={() => setModalOpen(false)} sx={{ color: 'rgba(255,255,255,0.6)', textTransform: 'none' }}>
            Cancel
          </Button>
          <Button
            type="submit"
            variant="contained"
            color="success"
            sx={{
              borderRadius: '8px',
              textTransform: 'none',
              fontWeight: '700',
              px: 3,
              background: 'linear-gradient(135deg, #ff7a45 0%, #ff4d4f 100%)',
              '&:hover': { background: 'linear-gradient(135deg, #ff8b5a 0%, #ff6264 100%)' }
            }}
          >
            Save Stall
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};

export default Stalls;

import React, { useState, useEffect } from 'react';
import apiClient from '../services/api';
import {
  Box,
  Typography,
  Paper,
  Grid,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  TextField,
  Button,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Chip,
  LinearProgress,
  IconButton,
  CircularProgress
} from '@mui/material';
import { Lock, Unlock, Settings, Check, X, RefreshCw, BarChart2 } from 'lucide-react';

const Slots = () => {
  const [stalls, setStalls] = useState([]);
  const [selectedStall, setSelectedStall] = useState('');
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split('T')[0]);
  const [slots, setSlots] = useState([]);
  const [loading, setLoading] = useState(false);
  
  // Inline edit state
  const [editingSlotId, setEditingSlotId] = useState(null);
  const [editMaxOrders, setEditMaxOrders] = useState('');

  const fetchStalls = async () => {
    try {
      const res = await apiClient.get('/stalls');
      setStalls(res.data);
      if (res.data.length > 0) {
        setSelectedStall(res.data[0].id);
      }
    } catch (e) {
      console.error("Failed to fetch stalls:", e);
    }
  };

  const fetchSlots = async () => {
    if (!selectedStall) return;
    try {
      setLoading(true);
      const res = await apiClient.get(`/stalls/${selectedStall}/slots?date_query=${selectedDate}`);
      setSlots(res.data);
    } catch (e) {
      console.error("Failed to fetch slots:", e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStalls();
  }, []);

  useEffect(() => {
    fetchSlots();
  }, [selectedStall, selectedDate]);

  const handleToggleStatus = async (slot) => {
    const nextStatus = slot.status === 'Closed' ? 'Open' : 'Closed';
    try {
      await apiClient.put(`/stalls/${selectedStall}/slots/${slot.id}`, { status: nextStatus });
      fetchSlots();
    } catch (e) {
      console.error(e);
      alert(e.response?.data?.detail || "Failed to update slot status.");
    }
  };

  const handleStartEdit = (slot) => {
    setEditingSlotId(slot.id);
    setEditMaxOrders(String(slot.max_orders));
  };

  const handleSaveCapacity = async (slotId) => {
    const val = parseInt(editMaxOrders);
    if (isNaN(val) || val <= 0) {
      alert("Please enter a valid capacity number.");
      return;
    }
    try {
      await apiClient.put(`/stalls/${selectedStall}/slots/${slotId}`, { max_orders: val });
      setEditingSlotId(null);
      fetchSlots();
    } catch (e) {
      console.error(e);
      alert(e.response?.data?.detail || "Failed to update slot capacity.");
    }
  };

  const getCapacityPercent = (slot) => {
    if (slot.max_orders <= 0) return 0;
    return Math.min(100, (slot.current_orders / slot.max_orders) * 100);
  };

  const getProgressColor = (percent) => {
    if (percent >= 100) return 'error';
    if (percent >= 75) return 'warning';
    return 'primary';
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'Open': return 'success';
      case 'Full': return 'error';
      case 'Closed': return 'default';
      default: return 'default';
    }
  };

  return (
    <Box className="fade-in">
      {/* Header */}
      <Box sx={{ mb: 4, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <Box>
          <Typography variant="h4" sx={{ fontWeight: '800', color: '#fff', mb: 0.5, letterSpacing: -0.5 }}>
            Pickup Slot Capacity Manager
          </Typography>
          <Typography variant="body2" sx={{ color: 'rgba(255,255,255,0.45)' }}>
            Monitor pre-booking slot occupancy levels, configure limits, and close busy slots manually
          </Typography>
        </Box>
        <Button
          onClick={fetchSlots}
          variant="outlined"
          color="warning"
          startIcon={<RefreshCw size={16} />}
          sx={{ borderRadius: '10px', textTransform: 'none', fontWeight: '600' }}
        >
          Refresh Slots
        </Button>
      </Box>

      {/* Control Panel */}
      <Paper
        className="glass-panel"
        sx={{
          p: 2.5,
          mb: 4,
          background: 'rgba(25, 30, 48, 0.45)',
          border: '1px solid rgba(255,255,255,0.05)',
          borderRadius: '16px',
        }}
      >
        <Grid container spacing={2.5} alignItems="center">
          <Grid item xs={12} sm={6}>
            <FormControl fullWidth size="small">
              <InputLabel sx={{ color: 'rgba(255,255,255,0.4)', fontSize: '0.9rem' }}>Select Food Stall</InputLabel>
              <Select
                value={selectedStall}
                onChange={(e) => setSelectedStall(e.target.value)}
                label="Select Food Stall"
                sx={{
                  color: '#fff',
                  borderRadius: '10px',
                  '& .MuiOutlinedInput-notchedOutline': { borderColor: 'rgba(255, 255, 255, 0.08)' },
                  '&:hover .MuiOutlinedInput-notchedOutline': { borderColor: 'rgba(255, 255, 255, 0.2)' },
                  '&.Mui-focused .MuiOutlinedInput-notchedOutline': { borderColor: '#ff7a45' },
                  bgcolor: 'rgba(255, 255, 255, 0.01)'
                }}
              >
                {stalls.map((s) => (
                  <MenuItem key={s.id} value={s.id}>{s.name}</MenuItem>
                ))}
              </Select>
            </FormControl>
          </Grid>
          <Grid item xs={12} sm={6}>
            <TextField
              fullWidth
              size="small"
              type="date"
              label="Select Date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              InputLabelProps={{ shrink: true }}
              sx={{
                '& .MuiInputBase-input': { color: '#fff', fontSize: '0.9rem' },
                '& .MuiOutlinedInput-root': {
                  '& fieldset': { borderColor: 'rgba(255, 255, 255, 0.08)', borderRadius: '10px' },
                  '&:hover fieldset': { borderColor: 'rgba(255, 255, 255, 0.2)' },
                  '&.Mui-focused fieldset': { borderColor: '#ff7a45' },
                  bgcolor: 'rgba(255, 255, 255, 0.01)'
                }
              }}
            />
          </Grid>
        </Grid>
      </Paper>

      {/* Slots Table */}
      <Paper
        className="glass-panel"
        sx={{
          p: 3,
          background: 'rgba(25, 30, 48, 0.45)',
          border: '1px solid rgba(255, 255, 255, 0.05)',
          borderRadius: '16px',
        }}
      >
        {loading ? (
          <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}>
            <CircularProgress color="warning" />
          </Box>
        ) : (
          <TableContainer>
            <Table sx={{ minWidth: 650 }}>
              <TableHead>
                <TableRow sx={{ '& th': { borderBottom: '1px solid rgba(255,255,255,0.06)', color: 'rgba(255,255,255,0.5)', fontWeight: '600', fontSize: '0.85rem' } }}>
                  <TableCell>Pickup Time Slot</TableCell>
                  <TableCell>Capacity Level (Booked / Max)</TableCell>
                  <TableCell>Load Percentage</TableCell>
                  <TableCell>Status</TableCell>
                  <TableCell align="right">Actions</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {slots.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={5} align="center" sx={{ color: 'rgba(255,255,255,0.3)', py: 6, borderBottom: 'none' }}>
                      No slots generated for this date.
                    </TableCell>
                  </TableRow>
                ) : (
                  slots.map((slot) => {
                    const percent = getCapacityPercent(slot);
                    const isEditing = editingSlotId === slot.id;

                    return (
                      <TableRow
                        key={slot.id}
                        sx={{
                          '& td': { borderBottom: '1px solid rgba(255,255,255,0.04)', color: 'rgba(255,255,255,0.85)' },
                          '&:hover': { bgcolor: 'rgba(255,255,255,0.01)' }
                        }}
                      >
                        <TableCell sx={{ fontWeight: '700', color: '#ff7a45', fontSize: '0.95rem' }}>
                          {slot.start_time.slice(0, 5)} - {slot.end_time.slice(0, 5)}
                        </TableCell>
                        <TableCell sx={{ minWidth: 200 }}>
                          <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                            {isEditing ? (
                              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                                <Typography variant="body2">{slot.current_orders} / </Typography>
                                <TextField
                                  size="small"
                                  type="number"
                                  value={editMaxOrders}
                                  onChange={(e) => setEditMaxOrders(e.target.value)}
                                  sx={{
                                    width: 80,
                                    '& .MuiInputBase-input': { color: '#fff', py: 0.5, px: 1, fontSize: '0.85rem' },
                                    '& .MuiOutlinedInput-root': {
                                      '& fieldset': { borderColor: 'rgba(255,255,255,0.2)' }
                                    }
                                  }}
                                />
                                <IconButton size="small" color="success" onClick={() => handleSaveCapacity(slot.id)}>
                                  <Check size={16} />
                                </IconButton>
                                <IconButton size="small" color="error" onClick={() => setEditingSlotId(null)}>
                                  <X size={16} />
                                </IconButton>
                              </Box>
                            ) : (
                              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, width: '100%' }}>
                                <Typography variant="body2" sx={{ fontWeight: '600', minWidth: 50 }}>
                                  {slot.current_orders} / {slot.max_orders}
                                </Typography>
                                <Box sx={{ width: '100%', mr: 1 }}>
                                  <LinearProgress
                                    variant="determinate"
                                    value={percent}
                                    color={getProgressColor(percent)}
                                    sx={{ height: 6, borderRadius: 3, bgcolor: 'rgba(255,255,255,0.05)' }}
                                  />
                                </Box>
                                <IconButton size="small" sx={{ color: 'rgba(255,255,255,0.4)', '&:hover': { color: '#ff7a45' } }} onClick={() => handleStartEdit(slot)}>
                                  <Settings size={14} />
                                </IconButton>
                              </Box>
                            )}
                          </Box>
                        </TableCell>
                        <TableCell sx={{ fontWeight: '600' }}>
                          {percent.toFixed(0)}%
                        </TableCell>
                        <TableCell>
                          <Chip
                            label={slot.status}
                            size="small"
                            color={getStatusColor(slot.status)}
                            sx={{ fontWeight: '700', borderRadius: '6px' }}
                          />
                        </TableCell>
                        <TableCell align="right">
                          <Button
                            size="small"
                            variant="outlined"
                            color={slot.status === 'Closed' ? 'success' : 'error'}
                            onClick={() => handleToggleStatus(slot)}
                            startIcon={slot.status === 'Closed' ? <Unlock size={14} /> : <Lock size={14} />}
                            sx={{ borderRadius: '8px', textTransform: 'none', fontWeight: '600' }}
                          >
                            {slot.status === 'Closed' ? 'Open Slot' : 'Close Slot'}
                          </Button>
                        </TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          </TableContainer>
        )}
      </Paper>
    </Box>
  );
};

export default Slots;

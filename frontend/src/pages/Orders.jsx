import React, { useState, useEffect } from 'react';
import apiClient from '../services/api';
import {
  Box,
  Typography,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Chip,
  Button,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  TextField,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Grid,
  CircularProgress,
  IconButton,
  Divider
} from '@mui/material';
import { Eye, CheckSquare, Flame, Award, ShoppingBag, XCircle, Search } from 'lucide-react';

const Orders = () => {
  const [orders, setOrders] = useState([]);
  const [stalls, setStalls] = useState([]);
  const [selectedStall, setSelectedStall] = useState('');
  const [selectedStatus, setSelectedStatus] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);

  // Detail Modal State
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [selectedOrder, setSelectedOrder] = useState(null);

  const fetchFilters = async () => {
    try {
      const res = await apiClient.get('/stalls');
      setStalls(res.data);
    } catch (e) {
      console.error(e);
    }
  };

  const fetchOrders = async () => {
    try {
      setLoading(true);
      let path = '/orders';
      const params = [];
      if (selectedStall) params.push(`stall_id=${selectedStall}`);
      if (selectedStatus) params.push(`status=${selectedStatus}`);
      if (params.length > 0) {
        path += '?' + params.join('&');
      }
      
      const res = await apiClient.get(path);
      setOrders(res.data);
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchFilters();
  }, []);

  useEffect(() => {
    fetchOrders();
  }, [selectedStall, selectedStatus]);

  const handleUpdateStatus = async (orderId, nextStatus) => {
    try {
      const payload = { status: nextStatus };
      if (nextStatus === 'Collected') {
        const code = window.prompt("Please enter the 6-digit Verification Code from the student's WhatsApp chat:");
        if (code === null) return; // user cancelled prompt
        if (!code.trim()) {
          alert("Verification code is required to collect order.");
          return;
        }
        payload.verification_code = code.trim();
      }
      await apiClient.put(`/orders/${orderId}/status`, payload);
      fetchOrders();
      if (detailsOpen && selectedOrder?.id === orderId) {
        // Refresh details modal state
        const refreshed = await apiClient.get(`/orders/${orderId}`);
        setSelectedOrder(refreshed.data);
      }
    } catch (e) {
      console.error(e);
      alert(e.response?.data?.detail || "Failed to update order status.");
    }
  };

  const handleOpenDetails = (order) => {
    setSelectedOrder(order);
    setDetailsOpen(true);
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'Pending': return 'warning';
      case 'Accepted': return 'info';
      case 'Preparing': return 'primary';
      case 'Ready': return 'success';
      case 'Collected': return 'secondary';
      case 'Cancelled': return 'error';
      default: return 'default';
    }
  };

  // Filter orders by search query (matching name, reg number, or ID)
  const filteredOrders = (orders || []).filter((o) => {
    if (!o) return false;
    const term = searchQuery.toLowerCase();
    const id = o.id ? String(o.id).toLowerCase() : '';
    const studentName = o.student?.name ? String(o.student.name).toLowerCase() : '';
    const regNum = o.student?.registration_number ? String(o.student.registration_number).toLowerCase() : '';
    return (
      id.includes(term) ||
      studentName.includes(term) ||
      regNum.includes(term)
    );
  });

  return (
    <Box className="fade-in">
      <Box sx={{ mb: 4 }}>
        <Typography variant="h4" sx={{ fontWeight: '800', color: '#fff', mb: 0.5, letterSpacing: -0.5 }}>
          Pre-Booking Orders Log
        </Typography>
        <Typography variant="body2" sx={{ color: 'rgba(255,255,255,0.45)' }}>
          Review student slots booking, kitchen queue order, and delivery status
        </Typography>
      </Box>

      {/* Filter and Search Bar */}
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
          <Grid item xs={12} sm={4}>
            <TextField
              fullWidth
              size="small"
              placeholder="Search by student name or reg #..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              InputProps={{
                startAdornment: <Search size={16} style={{ marginRight: 8, color: 'rgba(255,255,255,0.4)' }} />
              }}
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
          <Grid item xs={12} sm={4}>
            <FormControl fullWidth size="small">
              <InputLabel sx={{ color: 'rgba(255,255,255,0.4)', fontSize: '0.9rem' }}>Filter by Food Stall</InputLabel>
              <Select
                value={selectedStall}
                onChange={(e) => setSelectedStall(e.target.value)}
                label="Filter by Food Stall"
                sx={{
                  color: '#fff',
                  borderRadius: '10px',
                  '& .MuiOutlinedInput-notchedOutline': { borderColor: 'rgba(255, 255, 255, 0.08)' },
                  '&:hover .MuiOutlinedInput-notchedOutline': { borderColor: 'rgba(255, 255, 255, 0.2)' },
                  '&.Mui-focused .MuiOutlinedInput-notchedOutline': { borderColor: '#ff7a45' },
                  bgcolor: 'rgba(255, 255, 255, 0.01)'
                }}
              >
                <MenuItem value="">All Stalls</MenuItem>
                {stalls.map((s) => (
                  <MenuItem key={s.id} value={s.id}>{s.name}</MenuItem>
                ))}
              </Select>
            </FormControl>
          </Grid>
          <Grid item xs={12} sm={4}>
            <FormControl fullWidth size="small">
              <InputLabel sx={{ color: 'rgba(255,255,255,0.4)', fontSize: '0.9rem' }}>Filter by Status</InputLabel>
              <Select
                value={selectedStatus}
                onChange={(e) => setSelectedStatus(e.target.value)}
                label="Filter by Status"
                sx={{
                  color: '#fff',
                  borderRadius: '10px',
                  '& .MuiOutlinedInput-notchedOutline': { borderColor: 'rgba(255, 255, 255, 0.08)' },
                  '&:hover .MuiOutlinedInput-notchedOutline': { borderColor: 'rgba(255, 255, 255, 0.2)' },
                  '&.Mui-focused .MuiOutlinedInput-notchedOutline': { borderColor: '#ff7a45' },
                  bgcolor: 'rgba(255, 255, 255, 0.01)'
                }}
              >
                <MenuItem value="">All Statuses</MenuItem>
                <MenuItem value="Pending">Pending</MenuItem>
                <MenuItem value="Accepted">Accepted</MenuItem>
                <MenuItem value="Preparing">Preparing</MenuItem>
                <MenuItem value="Ready">Ready</MenuItem>
                <MenuItem value="Collected">Collected</MenuItem>
                <MenuItem value="Cancelled">Cancelled</MenuItem>
              </Select>
            </FormControl>
          </Grid>
        </Grid>
      </Paper>

      {/* Main Order List Table */}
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
                  <TableCell>Order ID</TableCell>
                  <TableCell>Student</TableCell>
                  <TableCell>Stall Name</TableCell>
                  <TableCell>Pickup Slot</TableCell>
                  <TableCell>Queue Priority</TableCell>
                  <TableCell>Total Price</TableCell>
                  <TableCell>Status</TableCell>
                  <TableCell align="right">Actions</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {filteredOrders.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={8} align="center" sx={{ color: 'rgba(255,255,255,0.3)', py: 6, borderBottom: 'none' }}>
                      No pre-booking records found.
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredOrders.map((order) => (
                    <TableRow
                      key={order.id}
                      sx={{
                        '& td': { borderBottom: '1px solid rgba(255,255,255,0.04)', color: 'rgba(255,255,255,0.85)' },
                        '&:hover': { bgcolor: 'rgba(255,255,255,0.01)' }
                      }}
                    >
                      <TableCell sx={{ fontFamily: 'monospace', fontWeight: '700' }}>
                        #{order.id ? order.id.slice(0, 8) : ''}
                      </TableCell>
                      <TableCell>
                        <Typography variant="body2" sx={{ fontWeight: '600' }}>{order.student?.name || 'Unknown Student'}</Typography>
                        <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.45)' }}>{order.student?.registration_number || 'N/A'}</Typography>
                      </TableCell>
                      <TableCell>{order.stall?.name || 'Unknown Stall'}</TableCell>
                      <TableCell>
                        <Typography variant="body2" sx={{ fontWeight: '600', color: '#ff7a45' }}>{order.pickup_time_slot}</Typography>
                        <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.4)' }}>{order.pickup_date}</Typography>
                      </TableCell>
                      <TableCell>
                        {order.status !== 'Cancelled' && order.status !== 'Collected' ? (
                          <Chip label={`Pos #${order.queue_priority}`} size="small" variant="outlined" color="warning" sx={{ fontWeight: '600' }} />
                        ) : '-'}
                      </TableCell>
                      <TableCell sx={{ fontWeight: '700' }}>
                        ₹{order.total_price ? parseFloat(order.total_price).toFixed(2) : '0.00'}
                      </TableCell>
                      <TableCell>
                        <Chip label={order.status} size="small" color={getStatusColor(order.status)} sx={{ fontWeight: '600', borderRadius: '6px' }} />
                      </TableCell>
                      <TableCell align="right">
                        <Box sx={{ display: 'flex', gap: 1, justifyContent: 'flex-end' }}>
                          <IconButton
                            onClick={() => handleOpenDetails(order)}
                            size="small"
                            sx={{ color: '#ff7a45', bgcolor: 'rgba(255,122,69,0.06)', '&:hover': { bgcolor: 'rgba(255,122,69,0.15)' } }}
                          >
                            <Eye size={16} />
                          </IconButton>
                          {order.status === 'Pending' && (
                            <Button
                              size="small"
                              variant="contained"
                              color="success"
                              onClick={() => handleUpdateStatus(order.id, 'Accepted')}
                              sx={{ textTransform: 'none', borderRadius: '8px', fontWeight: '600', height: 32 }}
                            >
                              Accept
                            </Button>
                          )}
                          {order.status === 'Accepted' && (
                            <Button
                              size="small"
                              variant="contained"
                              color="primary"
                              onClick={() => handleUpdateStatus(order.id, 'Preparing')}
                              startIcon={<Flame size={14} />}
                              sx={{ textTransform: 'none', borderRadius: '8px', fontWeight: '600', height: 32 }}
                            >
                              Prepare
                            </Button>
                          )}
                          {order.status === 'Preparing' && (
                            <Button
                              size="small"
                              variant="contained"
                              color="success"
                              onClick={() => handleUpdateStatus(order.id, 'Ready')}
                              startIcon={<Award size={14} />}
                              sx={{ textTransform: 'none', borderRadius: '8px', fontWeight: '600', height: 32 }}
                            >
                              Ready
                            </Button>
                          )}
                          {order.status === 'Ready' && (
                            <Button
                              size="small"
                              variant="contained"
                              color="secondary"
                              onClick={() => handleUpdateStatus(order.id, 'Collected')}
                              startIcon={<ShoppingBag size={14} />}
                              sx={{ textTransform: 'none', borderRadius: '8px', fontWeight: '600', height: 32 }}
                            >
                              Collect
                            </Button>
                          )}
                          {['Pending', 'Accepted', 'Preparing'].includes(order.status) && (
                            <IconButton
                              onClick={() => handleUpdateStatus(order.id, 'Cancelled')}
                              size="small"
                              sx={{ color: '#ff4d4f', bgcolor: 'rgba(255,77,79,0.06)', '&:hover': { bgcolor: 'rgba(255,77,79,0.15)' } }}
                            >
                              <XCircle size={16} />
                            </IconButton>
                          )}
                        </Box>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </TableContainer>
        )}
      </Paper>

      {/* Details Modal dialog */}
      <Dialog
        open={detailsOpen}
        onClose={() => setDetailsOpen(false)}
        maxWidth="sm"
        fullWidth
        PaperProps={{
          sx: {
            bgcolor: 'rgb(25, 30, 48)',
            color: '#fff',
            borderRadius: '20px',
            border: '1px solid rgba(255,255,255,0.08)'
          }
        }}
      >
        {selectedOrder && (
          <>
            <DialogTitle sx={{ fontWeight: '800', borderBottom: '1px solid rgba(255,255,255,0.06)', pb: 2 }}>
              Pre-Booking Details #{selectedOrder.id ? selectedOrder.id.slice(0, 8) : ''}
            </DialogTitle>
            <DialogContent sx={{ mt: 2 }}>
              <Grid container spacing={3}>
                <Grid item xs={12} sm={6}>
                  <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.4)', fontWeight: '600' }}>STUDENT NAME</Typography>
                  <Typography variant="body1" sx={{ fontWeight: '700' }}>{selectedOrder.student?.name || 'Unknown Student'}</Typography>
                </Grid>
                <Grid item xs={12} sm={6}>
                  <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.4)', fontWeight: '600' }}>REGISTRATION NUMBER</Typography>
                  <Typography variant="body1" sx={{ fontWeight: '700', fontFamily: 'monospace' }}>{selectedOrder.student?.registration_number || 'N/A'}</Typography>
                </Grid>
                <Grid item xs={12} sm={6}>
                  <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.4)', fontWeight: '600' }}>PHONE NUMBER</Typography>
                  <Typography variant="body1" sx={{ fontWeight: '700' }}>{selectedOrder.student?.phone_number || 'N/A'}</Typography>
                </Grid>
                <Grid item xs={12} sm={6}>
                  <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.4)', fontWeight: '600' }}>FOOD STALL</Typography>
                  <Typography variant="body1" sx={{ fontWeight: '700' }}>{selectedOrder.stall?.name || 'Unknown Stall'}</Typography>
                </Grid>
                <Grid item xs={12} sm={6}>
                  <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.4)', fontWeight: '600' }}>PICKUP SLOT TIME</Typography>
                  <Typography variant="body1" sx={{ fontWeight: '700', color: '#ff7a45' }}>{selectedOrder.pickup_time_slot}</Typography>
                </Grid>
                <Grid item xs={12} sm={6}>
                  <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.4)', fontWeight: '600' }}>ESTIMATED WAITING TIME</Typography>
                  <Typography variant="body1" sx={{ fontWeight: '700' }}>{selectedOrder.estimated_waiting_time} minutes</Typography>
                </Grid>
                {selectedOrder.verification_code && (
                  <Grid item xs={12} sm={6}>
                    <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.4)', fontWeight: '600' }}>VERIFICATION CODE</Typography>
                    <Typography variant="body1" sx={{ fontWeight: '700', color: '#52c41a', fontFamily: 'monospace' }}>{selectedOrder.verification_code}</Typography>
                  </Grid>
                )}
              </Grid>

              {/* Items Ordered List */}
              <Box sx={{ mt: 4 }}>
                <Typography variant="subtitle2" sx={{ fontWeight: '700', color: 'rgba(255,255,255,0.5)', mb: 1.5 }}>
                  ITEMS ORDERED
                </Typography>
                <Paper sx={{ bgcolor: 'rgba(0,0,0,0.15)', borderRadius: '12px', border: '1px solid rgba(255,255,255,0.04)', p: 2 }}>
                  {(selectedOrder.items || []).map((item) => (
                    <Box key={item.id} sx={{ display: 'flex', justifyContent: 'space-between', py: 1, '&:not(:last-child)': { borderBottom: '1px solid rgba(255,255,255,0.04)' } }}>
                      <Box>
                        <Typography variant="body2" sx={{ fontWeight: '700' }}>{item.menu_item_name || 'Unknown Item'}</Typography>
                        <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.4)' }}>
                          ₹{item.price_at_order ? parseFloat(item.price_at_order).toFixed(2) : '0.00'} each
                        </Typography>
                      </Box>
                      <Box sx={{ textAlign: 'right' }}>
                        <Typography variant="body2" sx={{ fontWeight: '700' }}>x{item.quantity}</Typography>
                        <Typography variant="body2" sx={{ fontWeight: '700', color: '#ff7a45' }}>
                          ₹{item.price_at_order ? (parseFloat(item.price_at_order) * item.quantity).toFixed(2) : '0.00'}
                        </Typography>
                      </Box>
                    </Box>
                  ))}
                  <Divider sx={{ my: 1.5, borderColor: 'rgba(255,255,255,0.06)' }} />
                  <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                    <Typography variant="body2" sx={{ fontWeight: '700', color: 'rgba(255,255,255,0.6)' }}>GRAND TOTAL</Typography>
                    <Typography variant="body1" sx={{ fontWeight: '800', color: '#ff7a45' }}>
                      ₹{selectedOrder.total_price ? parseFloat(selectedOrder.total_price).toFixed(2) : '0.00'}
                    </Typography>
                  </Box>
                </Paper>
              </Box>
            </DialogContent>
            <DialogActions sx={{ p: 2.5, borderTop: '1px solid rgba(255,255,255,0.06)' }}>
              {selectedOrder.status === 'Pending' && (
                <Button variant="contained" color="success" onClick={() => handleUpdateStatus(selectedOrder.id, 'Accepted')} sx={{ borderRadius: '8px', textTransform: 'none' }}>
                  Accept Booking
                </Button>
              )}
              {['Pending', 'Accepted', 'Preparing'].includes(selectedOrder.status) && (
                <Button variant="outlined" color="error" onClick={() => handleUpdateStatus(selectedOrder.id, 'Cancelled')} sx={{ borderRadius: '8px', textTransform: 'none' }}>
                  Cancel Order
                </Button>
              )}
              <Button onClick={() => setDetailsOpen(false)} sx={{ color: 'rgba(255,255,255,0.6)', textTransform: 'none' }}>
                Close
              </Button>
            </DialogActions>
          </>
        )}
      </Dialog>
    </Box>
  );
};

export default Orders;

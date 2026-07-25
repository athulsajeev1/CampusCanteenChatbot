import React, { useState, useEffect } from 'react';
import apiClient from '../services/api';
import StatCard from '../components/StatCard';
import {
  Grid,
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
  CircularProgress
} from '@mui/material';
import { DollarSign, BookOpen, Clock, Users, ArrowUpRight, CheckCircle2 } from 'lucide-react';
import { Bar, Line } from 'react-chartjs-2';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  LineElement,
  PointElement,
  Title,
  Tooltip,
  Legend,
  Filler
} from 'chart.js';

ChartJS.register(
  CategoryScale,
  LinearScale,
  BarElement,
  LineElement,
  PointElement,
  Title,
  Tooltip,
  Legend,
  Filler
);

const Dashboard = () => {
  const [metrics, setMetrics] = useState({
    revenue_today: 0,
    bookings_today: 0,
    active_queue_count: 0,
    total_students_registered: 0
  });
  
  const [activeOrders, setActiveOrders] = useState([]);
  const [salesData, setSalesData] = useState({ labels: [], data: [] });
  const [peakHoursData, setPeakHoursData] = useState({ labels: [], data: [] });
  const [popularData, setPopularData] = useState({ labels: [], data: [] });
  const [loading, setLoading] = useState(true);

  const fetchDashboardData = async () => {
    try {
      setLoading(true);
      const [mRes, salesRes, peakRes, popRes, ordRes] = await Promise.all([
        apiClient.get('/analytics/metrics'),
        apiClient.get('/analytics/sales?period=daily'),
        apiClient.get('/analytics/peak-hours'),
        apiClient.get('/analytics/popular-foods'),
        apiClient.get('/orders?status=Pending')
      ]);

      setMetrics(mRes.data);
      setSalesData(salesRes.data);
      setPeakHoursData(peakRes.data);
      setPopularData(popRes.data);
      // slice to show only first 5 active orders
      setActiveOrders(ordRes.data.slice(0, 5));
    } catch (error) {
      console.error("Error loading dashboard numbers:", error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboardData();
    // Poll updates every 15 seconds to simulate real-time queue board
    const interval = setInterval(fetchDashboardData, 15000);
    return () => clearInterval(interval);
  }, []);

  const handleAdvanceStatus = async (orderId, currentStatus) => {
    let nextStatus = 'Accepted';
    if (currentStatus === 'Pending') nextStatus = 'Accepted';
    else if (currentStatus === 'Accepted') nextStatus = 'Preparing';
    else if (currentStatus === 'Preparing') nextStatus = 'Ready';
    else if (currentStatus === 'Ready') nextStatus = 'Collected';

    try {
      await apiClient.put(`/orders/${orderId}/status`, { status: nextStatus });
      fetchDashboardData();
    } catch (error) {
      console.error("Failed to update status:", error);
    }
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'Pending': return 'warning';
      case 'Accepted': return 'info';
      case 'Preparing': return 'primary';
      case 'Ready': return 'success';
      default: return 'default';
    }
  };

  // Chart configs
  const salesChartConfig = {
    labels: salesData.labels,
    datasets: [{
      label: 'Sales (₹)',
      data: salesData.data,
      borderColor: '#ff7a45',
      backgroundColor: 'rgba(255, 122, 69, 0.1)',
      borderWidth: 2,
      fill: true,
      tension: 0.4,
      pointBackgroundColor: '#ff7a45',
    }]
  };

  const popularChartConfig = {
    labels: popularData.labels,
    datasets: [{
      label: 'Units Sold',
      data: popularData.data,
      backgroundColor: 'rgba(255, 87, 34, 0.85)',
      borderRadius: 6
    }]
  };

  const chartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { display: false },
      tooltip: {
        backgroundColor: '#191e30',
        titleColor: '#fff',
        bodyColor: '#fff',
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.08)'
      }
    },
    scales: {
      y: {
        grid: { color: 'rgba(255,255,255,0.06)' },
        ticks: { color: 'rgba(255,255,255,0.4)', font: { family: 'Outfit' } }
      },
      x: {
        grid: { display: false },
        ticks: { color: 'rgba(255,255,255,0.4)', font: { family: 'Outfit' } }
      }
    }
  };

  if (loading && metrics.revenue_today === 0) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '80vh' }}>
        <CircularProgress color="warning" />
      </Box>
    );
  }

  return (
    <Box className="fade-in">
      {/* Header */}
      <Box sx={{ mb: 4, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <Box>
          <Typography variant="h4" sx={{ fontWeight: '800', color: '#fff', mb: 0.5, letterSpacing: -0.5 }}>
            Overview Dashboard
          </Typography>
          <Typography variant="body2" sx={{ color: 'rgba(255,255,255,0.45)' }}>
            Real-time analytics and booking queue manager
          </Typography>
        </Box>
        <Button
          onClick={fetchDashboardData}
          variant="outlined"
          color="warning"
          sx={{ borderRadius: '10px', textTransform: 'none', fontWeight: '600' }}
        >
          Refresh Data
        </Button>
      </Box>

      {/* KPI Cards Grid */}
      <Grid container spacing={3} sx={{ mb: 4 }}>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard
            title="Revenue Today"
            value={`₹${metrics.revenue_today.toFixed(2)}`}
            icon={<DollarSign size={22} />}
            trend="+12% from yesterday"
            trendColor="#52c41a"
          />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard
            title="Bookings Today"
            value={metrics.bookings_today}
            icon={<BookOpen size={22} />}
            trend="Pre-orders scheduled"
            trendColor="rgba(255,255,255,0.4)"
          />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard
            title="Active Queue size"
            value={metrics.active_queue_count}
            icon={<Clock size={22} />}
            trend="Orders in kitchen"
            trendColor="#ffa940"
          />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard
            title="Total Registered"
            value={metrics.total_students_registered}
            icon={<Users size={22} />}
            trend="Verified students"
            trendColor="#ff7a45"
          />
        </Grid>
      </Grid>

      {/* Charts Grid */}
      <Grid container spacing={3} sx={{ mb: 4 }}>
        <Grid item xs={12} md={8}>
          <Paper
            className="glass-panel"
            sx={{ p: 3, background: 'rgba(25, 30, 48, 0.45)', border: '1px solid rgba(255,255,255,0.05)', borderRadius: '16px', height: 350 }}
          >
            <Typography variant="subtitle1" sx={{ fontWeight: '700', color: '#fff', mb: 2 }}>
              Pre-Booking Sales Today
            </Typography>
            <Box sx={{ height: 260 }}>
              <Line data={salesChartConfig} options={chartOptions} />
            </Box>
          </Paper>
        </Grid>
        <Grid item xs={12} md={4}>
          <Paper
            className="glass-panel"
            sx={{ p: 3, background: 'rgba(25, 30, 48, 0.45)', border: '1px solid rgba(255,255,255,0.05)', borderRadius: '16px', height: 350 }}
          >
            <Typography variant="subtitle1" sx={{ fontWeight: '700', color: '#fff', mb: 2 }}>
              Top Selling Items
            </Typography>
            <Box sx={{ height: 260 }}>
              <Bar data={popularChartConfig} options={chartOptions} />
            </Box>
          </Paper>
        </Grid>
      </Grid>

      {/* Active Orders Queue */}
      <Paper
        className="glass-panel"
        sx={{
          p: 3,
          background: 'rgba(25, 30, 48, 0.45)',
          border: '1px solid rgba(255, 255, 255, 0.05)',
          borderRadius: '16px',
        }}
      >
        <Box sx={{ mb: 2.5, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <Box>
            <Typography variant="subtitle1" sx={{ fontWeight: '700', color: '#fff', mb: 0.5 }}>
              Live Order Queue
            </Typography>
            <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.45)' }}>
              Top pending pre-bookings needing acceptance
            </Typography>
          </Box>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <span className="pulse-indicator"></span>
            <Typography variant="caption" sx={{ color: '#52c41a', fontWeight: '600' }}>Live Board</Typography>
          </Box>
        </Box>

        <TableContainer>
          <Table sx={{ minWidth: 650 }}>
            <TableHead>
              <TableRow sx={{ '& th': { borderBottom: '1px solid rgba(255,255,255,0.06)', color: 'rgba(255,255,255,0.5)', fontWeight: '600', fontSize: '0.85rem' } }}>
                <TableCell>Order ID</TableCell>
                <TableCell>Student (Reg #)</TableCell>
                <TableCell>Food Stall</TableCell>
                <TableCell>Scheduled Slot</TableCell>
                <TableCell>Total Price</TableCell>
                <TableCell>Status</TableCell>
                <TableCell align="right">Actions</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {activeOrders.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} align="center" sx={{ color: 'rgba(255,255,255,0.3)', py: 4, borderBottom: 'none' }}>
                    No pending orders in the queue right now.
                  </TableCell>
                </TableRow>
              ) : (
                activeOrders.map((order) => (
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
                    <TableCell sx={{ fontWeight: '700' }}>
                      ₹{order.total_price ? parseFloat(order.total_price).toFixed(2) : '0.00'}
                    </TableCell>
                    <TableCell>
                      <Chip label={order.status} size="small" color={getStatusColor(order.status)} sx={{ fontWeight: '600', borderRadius: '6px' }} />
                    </TableCell>
                    <TableCell align="right">
                      <Button
                        size="small"
                        variant="contained"
                        color="success"
                        onClick={() => handleAdvanceStatus(order.id, order.status)}
                        startIcon={<CheckCircle2 size={14} />}
                        sx={{ borderRadius: '8px', textTransform: 'none', fontWeight: '600' }}
                      >
                        Accept Order
                      </Button>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </TableContainer>
      </Paper>
    </Box>
  );
};

export default Dashboard;

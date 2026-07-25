import React, { useState, useEffect } from 'react';
import apiClient from '../services/api';
import {
  Grid,
  Box,
  Typography,
  Paper,
  Button,
  ButtonGroup,
  CircularProgress
} from '@mui/material';
import { Download, Calendar, BarChart3, TrendingUp, Users } from 'lucide-react';
import { Line, Bar } from 'react-chartjs-2';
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

const Analytics = () => {
  const [period, setPeriod] = useState('weekly');
  const [salesData, setSalesData] = useState({ labels: [], data: [] });
  const [peakData, setPeakData] = useState({ labels: [], data: [] });
  const [popularData, setPopularData] = useState({ labels: [], data: [] });
  const [loading, setLoading] = useState(true);

  const fetchAnalytics = async () => {
    try {
      setLoading(true);
      const [salesRes, peakRes, popRes] = await Promise.all([
        apiClient.get(`/analytics/sales?period=${period}`),
        apiClient.get('/analytics/peak-hours'),
        apiClient.get('/analytics/popular-foods')
      ]);

      setSalesData(salesRes.data);
      setPeakData(peakRes.data);
      setPopularData(popRes.data);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAnalytics();
  }, [period]);

  const handleDownloadReport = () => {
    // Generate mock CSV data and download
    const headers = "Date/Slot, Sales Revenue (₹), Orders Count\n";
    const rows = salesData.labels.map((lbl, idx) => {
      const val = salesData.data[idx] || 0;
      const count = Math.ceil(val / 5.5); // mock orders count estimate
      return `${lbl}, ${val.toFixed(2)}, ${count}`;
    }).join("\n");
    
    const csvContent = "data:text/csv;charset=utf-8," + headers + rows;
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `Canteen_Sales_Report_${period}_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Chart configs
  const salesChartConfig = {
    labels: salesData.labels,
    datasets: [{
      label: 'Pre-Booking Revenue (₹)',
      data: salesData.data,
      borderColor: '#ff7a45',
      backgroundColor: 'rgba(255, 122, 69, 0.1)',
      borderWidth: 2.5,
      fill: true,
      tension: 0.4,
      pointBackgroundColor: '#ff7a45',
      pointHoverRadius: 6
    }]
  };

  const peakChartConfig = {
    labels: peakData.labels,
    datasets: [{
      label: 'Total Orders Booked',
      data: peakData.data,
      backgroundColor: 'rgba(47, 84, 235, 0.8)',
      hoverBackgroundColor: 'rgba(47, 84, 235, 1)',
      borderRadius: 6
    }]
  };

  const popularChartConfig = {
    labels: popularData.labels,
    datasets: [{
      label: 'Units Sold',
      data: popularData.data,
      backgroundColor: 'rgba(82, 196, 26, 0.85)',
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
        ticks: { color: 'rgba(255,255,255,0.4)', font: { family: 'Outfit', size: 11 } }
      },
      x: {
        grid: { display: false },
        ticks: { color: 'rgba(255,255,255,0.4)', font: { family: 'Outfit', size: 11 } }
      }
    }
  };

  return (
    <Box className="fade-in">
      <Box sx={{ mb: 4, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 2 }}>
        <Box>
          <Typography variant="h4" sx={{ fontWeight: '800', color: '#fff', mb: 0.5, letterSpacing: -0.5 }}>
            Analytics & Reports
          </Typography>
          <Typography variant="body2" sx={{ color: 'rgba(255,255,255,0.45)' }}>
            Monitor peak demand spikes, sales intervals, and popular menu choices
          </Typography>
        </Box>
        <Box sx={{ display: 'flex', gap: 1.5 }}>
          <ButtonGroup variant="outlined" color="warning" size="small" sx={{ height: 40 }}>
            <Button onClick={() => setPeriod('daily')} variant={period === 'daily' ? 'contained' : 'outlined'}>Daily</Button>
            <Button onClick={() => setPeriod('weekly')} variant={period === 'weekly' ? 'contained' : 'outlined'}>Weekly</Button>
            <Button onClick={() => setPeriod('monthly')} variant={period === 'monthly' ? 'contained' : 'outlined'}>Monthly</Button>
          </ButtonGroup>
          <Button
            onClick={handleDownloadReport}
            variant="contained"
            color="warning"
            startIcon={<Download size={16} />}
            sx={{
              height: 40,
              borderRadius: '10px',
              textTransform: 'none',
              fontWeight: '700',
              background: 'linear-gradient(135deg, #ff7a45 0%, #ff4d4f 100%)',
            }}
          >
            Export CSV
          </Button>
        </Box>
      </Box>

      {loading ? (
        <Box sx={{ display: 'flex', justifyContent: 'center', py: 12 }}>
          <CircularProgress color="warning" />
        </Box>
      ) : (
        <Grid container spacing={3}>
          {/* Revenue Chart */}
          <Grid item xs={12}>
            <Paper
              className="glass-panel"
              sx={{ p: 3.5, background: 'rgba(25, 30, 48, 0.45)', border: '1px solid rgba(255,255,255,0.05)', borderRadius: '16px', height: 400 }}
            >
              <Typography variant="h6" sx={{ fontWeight: '700', color: '#fff', mb: 0.5, display: 'flex', alignItems: 'center', gap: 1 }}>
                <TrendingUp size={20} style={{ color: '#ff7a45' }} />
                Sales Income Trend ({period})
              </Typography>
              <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.45)', display: 'block', mb: 3 }}>
                Graph showing aggregated revenue generated from active student food pre-bookings
              </Typography>
              <Box sx={{ height: 280 }}>
                <Line data={salesChartConfig} options={chartOptions} />
              </Box>
            </Paper>
          </Grid>

          {/* Peak Hours Chart */}
          <Grid item xs={12} md={6}>
            <Paper
              className="glass-panel"
              sx={{ p: 3, background: 'rgba(25, 30, 48, 0.45)', border: '1px solid rgba(255,255,255,0.05)', borderRadius: '16px', height: 350 }}
            >
              <Typography variant="subtitle1" sx={{ fontWeight: '700', color: '#fff', mb: 0.5, display: 'flex', alignItems: 'center', gap: 1 }}>
                <Calendar size={18} style={{ color: '#2f54eb' }} />
                Pre-Booking Density by Hour Slot
              </Typography>
              <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.45)', display: 'block', mb: 2.5 }}>
                Identify peak crowd hour intervals to optimize pickup slots and chefs allocation
              </Typography>
              <Box sx={{ height: 230 }}>
                <Bar data={peakChartConfig} options={chartOptions} />
              </Box>
            </Paper>
          </Grid>

          {/* Popular items chart */}
          <Grid item xs={12} md={6}>
            <Paper
              className="glass-panel"
              sx={{ p: 3, background: 'rgba(25, 30, 48, 0.45)', border: '1px solid rgba(255,255,255,0.05)', borderRadius: '16px', height: 350 }}
            >
              <Typography variant="subtitle1" sx={{ fontWeight: '700', color: '#fff', mb: 0.5, display: 'flex', alignItems: 'center', gap: 1 }}>
                <BarChart3 size={18} style={{ color: '#52c41a' }} />
                Most Popular Dishes (Units Sold)
              </Typography>
              <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.45)', display: 'block', mb: 2.5 }}>
                Highlighting highest volume dishes to guide ingredient replenishment
              </Typography>
              <Box sx={{ height: 230 }}>
                <Bar data={popularChartConfig} options={chartOptions} />
              </Box>
            </Paper>
          </Grid>
        </Grid>
      )}
    </Box>
  );
};

export default Analytics;

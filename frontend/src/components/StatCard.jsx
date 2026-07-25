import React from 'react';
import { Box, Typography, Paper } from '@mui/material';

const StatCard = ({ title, value, icon, trend, trendColor }) => {
  return (
    <Paper
      className="glass-panel fade-in"
      sx={{
        p: 3,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        background: 'rgba(25, 30, 48, 0.45)',
        backdropFilter: 'blur(10px)',
        border: '1px solid rgba(255, 255, 255, 0.05)',
        borderRadius: '16px',
        boxShadow: '0 8px 32px 0 rgba(0, 0, 0, 0.2)',
        transition: 'transform 0.3s ease, border-color 0.3s ease',
        '&:hover': {
          transform: 'translateY(-5px)',
          borderColor: 'rgba(255, 87, 34, 0.3)',
        }
      }}
    >
      <Box>
        <Typography variant="body2" sx={{ color: 'rgba(255, 255, 255, 0.5)', fontWeight: '600', textTransform: 'uppercase', tracking: 1, mb: 1, fontSize: '0.75rem' }}>
          {title}
        </Typography>
        <Typography variant="h4" sx={{ fontWeight: '800', color: '#fff', mb: 0.5 }}>
          {value}
        </Typography>
        {trend && (
          <Typography variant="caption" sx={{ color: trendColor || 'rgba(255,255,255,0.4)', fontWeight: '600', display: 'flex', alignItems: 'center', gap: 0.5 }}>
            {trend}
          </Typography>
        )}
      </Box>
      <Box
        sx={{
          p: 2,
          borderRadius: '12px',
          bgcolor: 'rgba(255, 87, 34, 0.08)',
          color: '#ff7a45',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center'
        }}
      >
        {icon}
      </Box>
    </Paper>
  );
};

export default StatCard;

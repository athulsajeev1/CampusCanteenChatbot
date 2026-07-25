import React, { useContext, useState } from 'react';
import { useNavigate, useLocation, Outlet } from 'react-router-dom';
import { AuthContext } from '../context/AuthContext';
import {
  Box,
  Drawer,
  AppBar,
  Toolbar,
  List,
  Typography,
  Divider,
  IconButton,
  ListItem,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Avatar,
  Menu,
  MenuItem,
  useTheme,
  useMediaQuery
} from '@mui/material';
import {
  Menu as MenuIcon,
  LayoutDashboard,
  Utensils,
  Store,
  Users,
  PieChart,
  LogOut,
  ChevronRight,
  MessageSquare,
  ClipboardList,
  Clock
} from 'lucide-react';

const DRAWER_WIDTH = 260;

const Layout = () => {
  const { user, logout } = useContext(AuthContext);
  const navigate = useNavigate();
  const location = useLocation();
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('md'));
  const [mobileOpen, setMobileOpen] = useState(false);
  const [anchorEl, setAnchorEl] = useState(null);

  const handleDrawerToggle = () => {
    setMobileOpen(!mobileOpen);
  };

  const handleMenuOpen = (event) => {
    setAnchorEl(event.currentTarget);
  };

  const handleMenuClose = () => {
    setAnchorEl(null);
  };

  const handleLogoutClick = () => {
    logout();
    navigate('/login');
  };

  const menuItems = [
    { text: 'Dashboard', icon: <LayoutDashboard size={20} />, path: '/' },
    { text: 'Pre-Bookings', icon: <ClipboardList size={20} />, path: '/orders' },
    { text: 'Slot Capacity', icon: <Clock size={20} />, path: '/slots' },
    { text: 'Food Menu', icon: <Utensils size={20} />, path: '/menu' },
    { text: 'Food Stalls', icon: <Store size={20} />, path: '/stalls' },
    { text: 'Students list', icon: <Users size={20} />, path: '/students' },
    { text: 'Analytics & Reports', icon: <PieChart size={20} />, path: '/analytics' },
    { text: 'WhatsApp Simulator', icon: <MessageSquare size={20} />, path: '/simulator' },
  ];

  const drawerContent = (
    <Box sx={{ height: '100%', display: 'flex', flexDirection: 'column', bgcolor: 'rgb(18, 22, 33)' }}>
      {/* Brand Header */}
      <Box sx={{ p: 2.5, display: 'flex', alignItems: 'center', gap: 1.5 }}>
        <Box
          sx={{
            width: 40,
            height: 40,
            borderRadius: '12px',
            background: 'linear-gradient(135deg, #ff7a45 0%, #ff4d4f 100%)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            boxShadow: '0 4px 14px rgba(255, 87, 34, 0.4)'
          }}
        >
          <Typography variant="h5" sx={{ fontWeight: '800', color: '#fff' }}>C</Typography>
        </Box>
        <Box>
          <Typography variant="subtitle1" sx={{ fontWeight: '700', color: '#fff', lineHeight: 1.2 }}>
            Smart Canteen
          </Typography>
          <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.4)', fontWeight: '500' }}>
            AI Chatbot Portal
          </Typography>
        </Box>
      </Box>
      
      <Divider sx={{ borderColor: 'rgba(255, 255, 255, 0.08)' }} />

      {/* Navigation List */}
      <List sx={{ px: 1.5, py: 2, flexGrow: 1 }}>
        {menuItems.map((item) => {
          const isSelected = location.pathname === item.path;
          return (
            <ListItem key={item.text} disablePadding sx={{ mb: 0.8 }}>
              <ListItemButton
                onClick={() => {
                  navigate(item.path);
                  if (isMobile) setMobileOpen(false);
                }}
                sx={{
                  borderRadius: '10px',
                  py: 1.2,
                  px: 2,
                  bgcolor: isSelected ? 'rgba(255, 87, 34, 0.15)' : 'transparent',
                  color: isSelected ? '#ff7a45' : 'rgba(255,255,255,0.7)',
                  border: isSelected ? '1px solid rgba(255, 87, 34, 0.25)' : '1px solid transparent',
                  transition: 'all 0.2s ease',
                  '&:hover': {
                    bgcolor: 'rgba(255, 255, 255, 0.03)',
                    color: '#fff',
                    '& .menu-icon': { color: '#ff7a45' }
                  }
                }}
              >
                <ListItemIcon
                  className="menu-icon"
                  sx={{
                    minWidth: 40,
                    color: isSelected ? '#ff7a45' : 'rgba(255,255,255,0.5)',
                    transition: 'color 0.2s ease'
                  }}
                >
                  {item.icon}
                </ListItemIcon>
                <ListItemText
                  primary={item.text}
                  primaryTypographyProps={{
                    fontSize: '0.95rem',
                    fontWeight: isSelected ? '600' : '500',
                  }}
                />
                {isSelected && <ChevronRight size={16} />}
              </ListItemButton>
            </ListItem>
          );
        })}
      </List>

      <Divider sx={{ borderColor: 'rgba(255, 255, 255, 0.08)' }} />

      {/* Admin User Footer info */}
      <Box sx={{ p: 2.5, display: 'flex', alignItems: 'center', gap: 1.5 }}>
        <Avatar
          sx={{
            bgcolor: 'rgba(255, 87, 34, 0.1)',
            color: '#ff7a45',
            fontWeight: 'bold',
            border: '1.5px solid rgba(255, 87, 34, 0.3)'
          }}
        >
          {user?.name?.charAt(0).toUpperCase() || 'A'}
        </Avatar>
        <Box sx={{ flexGrow: 1, overflow: 'hidden' }}>
          <Typography variant="body2" sx={{ fontWeight: '600', color: '#fff', noWrap: true }}>
            {user?.name || 'Administrator'}
          </Typography>
          <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.4)', display: 'block' }}>
            {user?.role || 'StallManager'}
          </Typography>
        </Box>
        <IconButton onClick={handleLogoutClick} sx={{ color: 'rgba(255,255,255,0.4)', '&:hover': { color: '#ff4d4f' } }}>
          <LogOut size={18} />
        </IconButton>
      </Box>
    </Box>
  );

  return (
    <Box sx={{ display: 'flex', minHeight: '100vh', bgcolor: 'rgb(9, 10, 15)' }}>
      {/* Mobile AppBar */}
      {isMobile && (
        <AppBar position="fixed" sx={{ bgcolor: 'rgba(18, 22, 33, 0.8)', backdropFilter: 'blur(10px)', borderBottom: '1px solid rgba(255,255,255,0.08)', boxShadow: 'none' }}>
          <Toolbar>
            <IconButton
              color="inherit"
              aria-label="open drawer"
              edge="start"
              onClick={handleDrawerToggle}
              sx={{ mr: 2 }}
            >
              <MenuIcon />
            </IconButton>
            <Typography variant="h6" noWrap component="div" sx={{ fontWeight: '700', letterSpacing: 0.5 }}>
              Canteen Pre-Booking Portal
            </Typography>
          </Toolbar>
        </AppBar>
      )}

      {/* Navigation Drawer */}
      <Box component="nav" sx={{ width: { md: DRAWER_WIDTH }, flexShrink: { md: 0 } }}>
        {isMobile ? (
          <Drawer
            variant="temporary"
            open={mobileOpen}
            onClose={handleDrawerToggle}
            ModalProps={{ keepMounted: true }}
            sx={{
              '& .MuiDrawer-paper': { boxSizing: 'border-box', width: DRAWER_WIDTH, border: 'none' },
            }}
          >
            {drawerContent}
          </Drawer>
        ) : (
          <Drawer
            variant="permanent"
            sx={{
              display: { xs: 'none', md: 'block' },
              '& .MuiDrawer-paper': { boxSizing: 'border-box', width: DRAWER_WIDTH, borderRight: '1px solid rgba(255,255,255,0.06)' },
            }}
            open
          >
            {drawerContent}
          </Drawer>
        )}
      </Box>

      {/* Main Content Area */}
      <Box
        component="main"
        sx={{
          flexGrow: 1,
          p: { xs: 2.5, md: 4 },
          width: { md: `calc(100% - ${DRAWER_WIDTH}px)` },
          mt: { xs: 7, md: 0 },
          bgcolor: 'rgb(9, 10, 15)',
          minHeight: '100vh',
          boxSizing: 'border-box'
        }}
      >
        <Outlet />
      </Box>
    </Box>
  );
};

export default Layout;

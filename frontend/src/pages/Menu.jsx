import React, { useState, useEffect } from 'react';
import apiClient from '../services/api';
import {
  Box,
  Typography,
  Paper,
  Grid,
  Card,
  CardMedia,
  CardContent,
  CardActions,
  Button,
  Chip,
  Switch,
  FormControlLabel,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  CircularProgress,
  Tabs,
  Tab,
  IconButton,
  InputAdornment
} from '@mui/material';
import { Plus, Edit2, Trash2, Clock, Leaf, Search, Download, Upload, FolderPlus } from 'lucide-react';

const Menu = () => {
  const [items, setItems] = useState([]);
  const [stalls, setStalls] = useState([]);
  const [categories, setCategories] = useState([]);
  const [selectedStall, setSelectedStall] = useState('');
  const [activeTab, setActiveTab] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);

  // Item Form Modal State
  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [formData, setFormData] = useState({
    name: '',
    description: '',
    price: '',
    image_url: '',
    is_available: true,
    is_veg: false,
    category: 'General',
    preparation_time: 10,
    stall_id: ''
  });

  // Category Modal State
  const [catModalOpen, setCatModalOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState(null);
  const [catNameInput, setCatNameInput] = useState('');

  // Bulk Import Modal State
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [importJsonText, setImportJsonText] = useState('');

  const fetchData = async () => {
    try {
      setLoading(true);
      const [stallRes, menuRes, catRes] = await Promise.all([
        apiClient.get('/stalls'),
        apiClient.get('/menu'),
        apiClient.get('/categories')
      ]);
      setStalls(stallRes.data);
      if (stallRes.data.length > 0 && !selectedStall) {
        setSelectedStall(stallRes.data[0].id);
      }
      setItems(menuRes.data);
      setCategories(catRes.data);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  // Filter categories by selected stall
  const stallCategories = categories.filter((c) => c.stall_id === selectedStall);

  const handleToggleAvailable = async (itemId, currentStatus) => {
    try {
      await apiClient.put(`/menu/${itemId}`, { is_available: !currentStatus });
      fetchData();
    } catch (e) {
      console.error(e);
    }
  };

  const handleOpenAdd = () => {
    setEditingItem(null);
    const defaultCat = stallCategories.length > 0 ? stallCategories[0].name : 'General';
    setFormData({
      name: '',
      description: '',
      price: '',
      image_url: '',
      is_available: true,
      is_veg: false,
      category: defaultCat,
      preparation_time: 10,
      stall_id: selectedStall || ''
    });
    setModalOpen(true);
  };

  const handleOpenEdit = (item) => {
    setEditingItem(item);
    setFormData({
      name: item.name,
      description: item.description || '',
      price: item.price.toString(),
      image_url: item.image_url || '',
      is_available: item.is_available,
      is_veg: item.is_veg,
      category: item.category,
      preparation_time: item.preparation_time,
      stall_id: item.stall_id
    });
    setModalOpen(true);
  };

  const handleDeleteItem = async (itemId) => {
    if (window.confirm("Are you sure you want to delete this menu item?")) {
      try {
        await apiClient.delete(`/menu/${itemId}`);
        fetchData();
      } catch (e) {
        console.error(e);
      }
    }
  };

  const handleSaveItem = async (e) => {
    e.preventDefault();
    try {
      const payload = {
        ...formData,
        price: parseFloat(formData.price),
        preparation_time: parseInt(formData.preparation_time)
      };

      if (editingItem) {
        await apiClient.put(`/menu/${editingItem.id}`, payload);
      } else {
        await apiClient.post('/menu/', payload);
      }
      
      setModalOpen(false);
      fetchData();
    } catch (e) {
      console.error(e);
      alert(e.response?.data?.detail || "Failed to save item details.");
    }
  };

  // Category CRUD
  const handleOpenAddCategory = () => {
    setEditingCategory(null);
    setCatNameInput('');
    setCatModalOpen(true);
  };

  const handleOpenEditCategory = (cat) => {
    setEditingCategory(cat);
    setCatNameInput(cat.name);
    setCatModalOpen(true);
  };

  const handleDeleteCategory = async (catId) => {
    if (window.confirm("Deleting this category will also remove all its items. Proceed?")) {
      try {
        await apiClient.delete(`/categories/${catId}`);
        fetchData();
      } catch (e) {
        console.error(e);
      }
    }
  };

  const handleSaveCategory = async (e) => {
    e.preventDefault();
    if (!catNameInput.trim() || !selectedStall) return;
    try {
      if (editingCategory) {
        await apiClient.put(`/categories/${editingCategory.id}`, { name: catNameInput.trim() });
      } else {
        await apiClient.post('/categories/', { stall_id: selectedStall, name: catNameInput.trim() });
      }
      setCatModalOpen(false);
      fetchData();
    } catch (e) {
      console.error(e);
      alert(e.response?.data?.detail || "Failed to save category.");
    }
  };

  // Bulk Export & Import
  const handleBulkExport = async () => {
    try {
      const res = await apiClient.get(`/menu/bulk-export?stall_id=${selectedStall || ''}`);
      const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(res.data, null, 2));
      const downloadAnchor = document.createElement('a');
      downloadAnchor.setAttribute("href", dataStr);
      downloadAnchor.setAttribute("download", `menu_export_${Date.now()}.json`);
      document.body.appendChild(downloadAnchor);
      downloadAnchor.click();
      downloadAnchor.remove();
    } catch (e) {
      console.error(e);
      alert("Failed to export menu data.");
    }
  };

  const handleBulkImportSubmit = async (e) => {
    e.preventDefault();
    try {
      const parsed = JSON.parse(importJsonText);
      if (!Array.isArray(parsed)) {
        alert("Payload must be a JSON array of menu items.");
        return;
      }
      const res = await apiClient.post('/menu/bulk-import', parsed);
      alert(`Successfully imported ${res.data.imported_count} menu items!`);
      setImportModalOpen(false);
      setImportJsonText('');
      fetchData();
    } catch (e) {
      console.error(e);
      alert("Invalid JSON data or import error: " + e.message);
    }
  };

  // Filter items by stall, category, and search query
  const filteredItems = items.filter((item) => {
    const matchesStall = selectedStall ? item.stall_id === selectedStall : true;
    const matchesTab = activeTab === 'All' ? true : item.category === activeTab;
    const matchesSearch = searchQuery.trim() === '' || 
      item.name.toLowerCase().includes(searchQuery.toLowerCase()) || 
      (item.description && item.description.toLowerCase().includes(searchQuery.toLowerCase()));
    return matchesStall && matchesTab && matchesSearch;
  });

  return (
    <Box className="fade-in">
      <Box sx={{ mb: 4, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 2 }}>
        <Box>
          <Typography variant="h4" sx={{ fontWeight: '800', color: '#fff', mb: 0.5, letterSpacing: -0.5 }}>
            Food Menu Manager
          </Typography>
          <Typography variant="body2" sx={{ color: 'rgba(255,255,255,0.45)' }}>
            Configure canteen dishes, manage categories, update stock availability & prices
          </Typography>
        </Box>
        <Box sx={{ display: 'flex', gap: 1.5, flexWrap: 'wrap' }}>
          <Button
            variant="outlined"
            color="warning"
            startIcon={<Download size={16} />}
            onClick={handleBulkExport}
            sx={{ borderRadius: '10px', textTransform: 'none', fontWeight: '600' }}
          >
            Export JSON
          </Button>
          <Button
            variant="outlined"
            color="warning"
            startIcon={<Upload size={16} />}
            onClick={() => setImportModalOpen(true)}
            sx={{ borderRadius: '10px', textTransform: 'none', fontWeight: '600' }}
          >
            Bulk Import
          </Button>
          <Button
            variant="outlined"
            color="warning"
            startIcon={<FolderPlus size={16} />}
            onClick={handleOpenAddCategory}
            sx={{ borderRadius: '10px', textTransform: 'none', fontWeight: '600' }}
          >
            Add Category
          </Button>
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
            Add Menu Item
          </Button>
        </Box>
      </Box>

      {/* Select Stall & Real-Time Search Bar */}
      <Paper
        className="glass-panel"
        sx={{
          p: 2,
          mb: 4,
          background: 'rgba(25, 30, 48, 0.45)',
          border: '1px solid rgba(255,255,255,0.05)',
          borderRadius: '16px',
          display: 'flex',
          justify: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: 2
        }}
      >
        <Box sx={{ display: 'flex', gap: 1, alignItems: 'center' }}>
          <Typography variant="body2" sx={{ color: 'rgba(255,255,255,0.5)', fontWeight: '600', textTransform: 'uppercase', ml: 1 }}>
            Select Shop:
          </Typography>
          {stalls.map((s) => (
            <Button
              key={s.id}
              onClick={() => {
                setSelectedStall(s.id);
                setActiveTab('All');
              }}
              variant={selectedStall === s.id ? 'contained' : 'text'}
              color="warning"
              sx={{
                borderRadius: '8px',
                textTransform: 'none',
                fontWeight: '600',
                color: selectedStall === s.id ? '#fff' : 'rgba(255,255,255,0.6)',
                bgcolor: selectedStall === s.id ? '#ff7a45' : 'transparent',
                '&:hover': { bgcolor: selectedStall === s.id ? '#ff6264' : 'rgba(255,255,255,0.03)' }
              }}
            >
              {s.name}
            </Button>
          ))}
        </Box>

        <TextField
          size="small"
          placeholder="Search menu items..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          InputProps={{
            startAdornment: (
              <InputAdornment position="start">
                <Search size={16} style={{ color: 'rgba(255,255,255,0.4)' }} />
              </InputAdornment>
            ),
          }}
          sx={{
            minWidth: 240,
            '& .MuiInputBase-input': { color: '#fff', fontSize: '0.85rem' },
            '& .MuiOutlinedInput-root': {
              '& fieldset': { borderColor: 'rgba(255, 255, 255, 0.1)', borderRadius: '10px' },
              '&.Mui-focused fieldset': { borderColor: '#ff7a45' },
              bgcolor: 'rgba(0,0,0,0.15)'
            }
          }}
        />
      </Paper>

      {/* Dynamic Category Tabs */}
      <Box sx={{ borderBottom: 1, borderColor: 'rgba(255,255,255,0.06)', mb: 3, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <Tabs
          value={activeTab}
          onChange={(e, nv) => setActiveTab(nv)}
          textColor="inherit"
          indicatorColor="primary"
          variant="scrollable"
          scrollButtons="auto"
          sx={{
            '& .MuiTabs-indicator': { bgcolor: '#ff7a45', height: 3 },
            '& .MuiTab-root': { color: 'rgba(255,255,255,0.5)', fontWeight: '600', fontSize: '0.9rem', textTransform: 'none' },
            '& .Mui-selected': { color: '#ff7a45 !important' }
          }}
        >
          <Tab label="All Dishes" value="All" />
          {stallCategories.map((c) => (
            <Tab key={c.id} label={c.name} value={c.name} />
          ))}
        </Tabs>
      </Box>

      {loading ? (
        <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}>
          <CircularProgress color="warning" />
        </Box>
      ) : (
        <Grid container spacing={3}>
          {filteredItems.length === 0 ? (
            <Grid item xs={12}>
              <Typography align="center" sx={{ color: 'rgba(255,255,255,0.3)', py: 6 }}>
                No food items found matching your filters.
              </Typography>
            </Grid>
          ) : (
            filteredItems.map((item) => (
              <Grid item xs={12} sm={6} md={4} key={item.id}>
                <Card
                  className="glass-panel"
                  sx={{
                    background: 'rgba(25, 30, 48, 0.45)',
                    border: '1px solid rgba(255,255,255,0.05)',
                    borderRadius: '16px',
                    height: '100%',
                    display: 'flex',
                    flexDirection: 'column',
                    position: 'relative',
                    overflow: 'hidden'
                  }}
                >
                  <CardMedia
                    component="img"
                    height="170"
                    image={item.image_url || 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=400'}
                    alt={item.name}
                    sx={{ filter: item.is_available ? 'none' : 'grayscale(70%) brightness(0.6)' }}
                  />
                  <CardContent sx={{ flexGrow: 1, p: 2.5 }}>
                    <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 1 }}>
                      <Typography variant="h6" sx={{ fontWeight: '700', color: '#fff', lineHeight: 1.2 }}>
                        {item.name}
                      </Typography>
                      <Typography variant="h6" sx={{ fontWeight: '800', color: '#ff7a45' }}>
                        ₹{parseFloat(item.price).toFixed(2)}
                      </Typography>
                    </Box>

                    <Typography variant="body2" sx={{ color: 'rgba(255,255,255,0.45)', mb: 2, fontSize: '0.85rem', minHeight: 40 }}>
                      {item.description}
                    </Typography>

                    <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
                      <Chip
                        label={item.category}
                        size="small"
                        sx={{ bgcolor: 'rgba(255,255,255,0.06)', color: '#fff', fontSize: '0.75rem' }}
                      />
                      <Chip
                        icon={<Clock size={12} style={{ color: '#ffa940' }} />}
                        label={`${item.preparation_time} mins`}
                        size="small"
                        sx={{ bgcolor: 'rgba(255,169,64,0.08)', color: '#ffa940', fontWeight: '600', fontSize: '0.75rem', border: '1px solid rgba(255,169,64,0.2)' }}
                      />
                      {item.is_veg && (
                        <Chip
                          icon={<Leaf size={12} style={{ color: '#52c41a' }} />}
                          label="Veg"
                          size="small"
                          sx={{ bgcolor: 'rgba(82,196,26,0.08)', color: '#52c41a', fontWeight: '600', fontSize: '0.75rem', border: '1px solid rgba(82,196,26,0.2)' }}
                        />
                      )}
                    </Box>
                  </CardContent>

                  <CardActions sx={{ px: 2.5, pb: 2.5, pt: 0, justifyContent: 'space-between', borderTop: '1px solid rgba(255,255,255,0.04)', mt: 'auto' }}>
                    <FormControlLabel
                      control={
                        <Switch
                          size="small"
                          color="warning"
                          checked={item.is_available}
                          onChange={() => handleToggleAvailable(item.id, item.is_available)}
                        />
                      }
                      label={
                        <Typography variant="caption" sx={{ color: item.is_available ? '#52c41a' : 'rgba(255,255,255,0.3)', fontWeight: '600' }}>
                          {item.is_available ? 'In Stock' : 'Out of Stock'}
                        </Typography>
                      }
                      sx={{ m: 0 }}
                    />
                    <Box sx={{ display: 'flex', gap: 0.5 }}>
                      <IconButton onClick={() => handleOpenEdit(item)} size="small" sx={{ color: 'rgba(255,255,255,0.4)', '&:hover': { color: '#ff7a45', bgcolor: 'rgba(255,122,69,0.06)' } }}>
                        <Edit2 size={15} />
                      </IconButton>
                      <IconButton onClick={() => handleDeleteItem(item.id)} size="small" sx={{ color: 'rgba(255,255,255,0.4)', '&:hover': { color: '#ff4d4f', bgcolor: 'rgba(255,77,79,0.06)' } }}>
                        <Trash2 size={15} />
                      </IconButton>
                    </Box>
                  </CardActions>
                </Card>
              </Grid>
            ))
          )}
        </Grid>
      )}

      {/* Add / Edit Menu Item Dialog */}
      <Dialog
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        maxWidth="sm"
        fullWidth
        PaperProps={{
          component: 'form',
          onSubmit: handleSaveItem,
          sx: {
            bgcolor: 'rgb(25, 30, 48)',
            color: '#fff',
            borderRadius: '20px',
            border: '1px solid rgba(255,255,255,0.08)'
          }
        }}
      >
        <DialogTitle sx={{ fontWeight: '800', borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
          {editingItem ? 'Edit Menu Item' : 'Add New Menu Item'}
        </DialogTitle>
        <DialogContent sx={{ p: 3 }}>
          <Grid container spacing={2} sx={{ mt: 0.5 }}>
            <Grid item xs={12}>
              <TextField
                required
                fullWidth
                label="Food Name"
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
                rows={2}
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
            <Grid item xs={12} sm={6}>
              <TextField
                required
                fullWidth
                type="number"
                inputProps={{ step: "0.01", min: "0" }}
                label="Price (₹)"
                value={formData.price}
                onChange={(e) => setFormData({ ...formData, price: e.target.value })}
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
                required
                fullWidth
                type="number"
                label="Preparation Time (mins)"
                value={formData.preparation_time}
                onChange={(e) => setFormData({ ...formData, preparation_time: e.target.value })}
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
                required
                fullWidth
                label="Category Name"
                value={formData.category}
                onChange={(e) => setFormData({ ...formData, category: e.target.value })}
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
              <FormControl fullWidth>
                <InputLabel sx={{ color: 'rgba(255,255,255,0.4)' }}>Assign Food Stall</InputLabel>
                <Select
                  required
                  value={formData.stall_id}
                  onChange={(e) => setFormData({ ...formData, stall_id: e.target.value })}
                  label="Assign Food Stall"
                  sx={{
                    color: '#fff',
                    borderRadius: '10px',
                    '& .MuiOutlinedInput-notchedOutline': { borderColor: 'rgba(255, 255, 255, 0.1)' },
                    '&.Mui-focused .MuiOutlinedInput-notchedOutline': { borderColor: '#ff7a45' },
                  }}
                >
                  {stalls.map((s) => (
                    <MenuItem key={s.id} value={s.id}>{s.name}</MenuItem>
                  ))}
                </Select>
              </FormControl>
            </Grid>
            <Grid item xs={12}>
              <TextField
                fullWidth
                label="Image URL"
                value={formData.image_url}
                onChange={(e) => setFormData({ ...formData, image_url: e.target.value })}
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
            <Grid item xs={6}>
              <FormControlLabel
                control={
                  <Switch
                    color="warning"
                    checked={formData.is_veg}
                    onChange={(e) => setFormData({ ...formData, is_veg: e.target.checked })}
                  />
                }
                label={<Typography sx={{ color: '#fff', fontWeight: '500', fontSize: '0.9rem' }}>Vegetarian Option</Typography>}
              />
            </Grid>
            <Grid item xs={6}>
              <FormControlLabel
                control={
                  <Switch
                    color="warning"
                    checked={formData.is_available}
                    onChange={(e) => setFormData({ ...formData, is_available: e.target.checked })}
                  />
                }
                label={<Typography sx={{ color: '#fff', fontWeight: '500', fontSize: '0.9rem' }}>Available In Stock</Typography>}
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
            Save Item
          </Button>
        </DialogActions>
      </Dialog>

      {/* Add / Edit Category Dialog */}
      <Dialog
        open={catModalOpen}
        onClose={() => setCatModalOpen(false)}
        maxWidth="xs"
        fullWidth
        PaperProps={{
          component: 'form',
          onSubmit: handleSaveCategory,
          sx: {
            bgcolor: 'rgb(25, 30, 48)',
            color: '#fff',
            borderRadius: '20px',
            border: '1px solid rgba(255,255,255,0.08)'
          }
        }}
      >
        <DialogTitle sx={{ fontWeight: '800', borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
          {editingCategory ? 'Edit Category' : 'Add New Category'}
        </DialogTitle>
        <DialogContent sx={{ p: 3 }}>
          <TextField
            required
            fullWidth
            label="Category Name"
            value={catNameInput}
            onChange={(e) => setCatNameInput(e.target.value)}
            sx={{
              mt: 1,
              '& label': { color: 'rgba(255,255,255,0.4)' },
              '& label.Mui-focused': { color: '#ff7a45' },
              '& .MuiInputBase-input': { color: '#fff' },
              '& .MuiOutlinedInput-root': {
                '& fieldset': { borderColor: 'rgba(255, 255, 255, 0.1)', borderRadius: '10px' },
                '&.Mui-focused fieldset': { borderColor: '#ff7a45' },
              }
            }}
          />
        </DialogContent>
        <DialogActions sx={{ p: 2.5, borderTop: '1px solid rgba(255,255,255,0.06)' }}>
          <Button onClick={() => setCatModalOpen(false)} sx={{ color: 'rgba(255,255,255,0.6)', textTransform: 'none' }}>
            Cancel
          </Button>
          <Button
            type="submit"
            variant="contained"
            color="warning"
            sx={{ borderRadius: '8px', textTransform: 'none', fontWeight: '700' }}
          >
            Save Category
          </Button>
        </DialogActions>
      </Dialog>

      {/* Bulk Import Dialog */}
      <Dialog
        open={importModalOpen}
        onClose={() => setImportModalOpen(false)}
        maxWidth="md"
        fullWidth
        PaperProps={{
          component: 'form',
          onSubmit: handleBulkImportSubmit,
          sx: {
            bgcolor: 'rgb(25, 30, 48)',
            color: '#fff',
            borderRadius: '20px',
            border: '1px solid rgba(255,255,255,0.08)'
          }
        }}
      >
        <DialogTitle sx={{ fontWeight: '800', borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
          Bulk Import Menu Data (JSON)
        </DialogTitle>
        <DialogContent sx={{ p: 3 }}>
          <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.5)', display: 'block', mb: 2 }}>
            Paste a JSON array containing menu items. Example: <code>[&#123;"stall_name": "BH1 Tripti", "category": "DOSA & IDLI", "name": "Butter Dosa", "price": 70, "is_veg": true&#125;]</code>
          </Typography>
          <TextField
            required
            fullWidth
            multiline
            rows={10}
            placeholder="Paste JSON array here..."
            value={importJsonText}
            onChange={(e) => setImportJsonText(e.target.value)}
            sx={{
              '& .MuiInputBase-input': { color: '#fff', fontFamily: 'monospace', fontSize: '0.85rem' },
              '& .MuiOutlinedInput-root': {
                '& fieldset': { borderColor: 'rgba(255, 255, 255, 0.1)', borderRadius: '10px' },
                '&.Mui-focused fieldset': { borderColor: '#ff7a45' },
                bgcolor: 'rgba(0,0,0,0.2)'
              }
            }}
          />
        </DialogContent>
        <DialogActions sx={{ p: 2.5, borderTop: '1px solid rgba(255,255,255,0.06)' }}>
          <Button onClick={() => setImportModalOpen(false)} sx={{ color: 'rgba(255,255,255,0.6)', textTransform: 'none' }}>
            Cancel
          </Button>
          <Button
            type="submit"
            variant="contained"
            color="success"
            sx={{ borderRadius: '8px', textTransform: 'none', fontWeight: '700' }}
          >
            Import Menu Items
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};

export default Menu;

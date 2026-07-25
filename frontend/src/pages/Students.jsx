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
  Switch,
  TextField,
  CircularProgress,
  Grid,
  Button,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Alert
} from '@mui/material';
import { Search, UserMinus, UserCheck, Plus } from 'lucide-react';

const Students = () => {
  const [students, setStudents] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);

  // Dialog State
  const [openAddDialog, setOpenAddDialog] = useState(false);
  const [newStudent, setNewStudent] = useState({
    registration_number: '',
    name: '',
    phone_number: '',
    email: '',
    password: ''
  });
  const [addError, setAddError] = useState('');

  const fetchStudents = async () => {
    try {
      setLoading(true);
      const res = await apiClient.get('/students');
      setStudents(res.data);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStudents();
  }, []);

  const handleToggleStatus = async (studentId, currentStatus) => {
    const nextStatus = currentStatus === 'Active' ? 'Suspended' : 'Active';
    try {
      await apiClient.put(`/students/${studentId}`, { status: nextStatus });
      fetchStudents();
    } catch (e) {
      console.error(e);
    }
  };

  const handleAddStudent = async (e) => {
    e.preventDefault();
    setAddError('');
    
    if (!newStudent.registration_number || !newStudent.name || !newStudent.phone_number || !newStudent.email || !newStudent.password) {
      setAddError('All fields are required.');
      return;
    }
    
    if (!newStudent.phone_number.startsWith('+')) {
      setAddError('Phone number must include country code starting with + (e.g. +919876543210)');
      return;
    }

    try {
      await apiClient.post('/students', newStudent);
      setOpenAddDialog(false);
      setNewStudent({
        registration_number: '',
        name: '',
        phone_number: '',
        email: '',
        password: ''
      });
      fetchStudents();
    } catch (err) {
      console.error(err);
      setAddError(err.response?.data?.detail || 'Failed to add student.');
    }
  };

  const filteredStudents = students.filter((s) => {
    const term = searchQuery.toLowerCase();
    return (
      s.name.toLowerCase().includes(term) ||
      s.registration_number.toLowerCase().includes(term) ||
      s.phone_number.includes(term) ||
      s.email.toLowerCase().includes(term)
    );
  });

  return (
    <Box className="fade-in">
      {/* Header */}
      <Box sx={{ mb: 4, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <Box>
          <Typography variant="h4" sx={{ fontWeight: '800', color: '#fff', mb: 0.5, letterSpacing: -0.5 }}>
            Verified Student Accounts
          </Typography>
          <Typography variant="body2" sx={{ color: 'rgba(255,255,255,0.45)' }}>
            Review registered profiles, add test accounts, and suspend or activate access
          </Typography>
        </Box>
        <Button
          variant="contained"
          color="warning"
          startIcon={<Plus size={18} />}
          onClick={() => setOpenAddDialog(true)}
          sx={{ borderRadius: '10px', textTransform: 'none', fontWeight: '600' }}
        >
          Add Student
        </Button>
      </Box>

      {/* Search Input Bar */}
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
        <Grid container spacing={2}>
          <Grid item xs={12} sm={6} md={4}>
            <TextField
              fullWidth
              size="small"
              placeholder="Search by name, reg #, phone..."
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
        </Grid>
      </Paper>

      {/* Student List Table */}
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
                  <TableCell>Registration Number</TableCell>
                  <TableCell>Student Name</TableCell>
                  <TableCell>Phone Number</TableCell>
                  <TableCell>Email Address</TableCell>
                  <TableCell>Registered Date</TableCell>
                  <TableCell>Status</TableCell>
                  <TableCell align="right">Block / Suspend</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {filteredStudents.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} align="center" sx={{ color: 'rgba(255,255,255,0.3)', py: 6, borderBottom: 'none' }}>
                      No verified students found.
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredStudents.map((stu) => (
                    <TableRow
                      key={stu.id}
                      sx={{
                        '& td': { borderBottom: '1px solid rgba(255,255,255,0.04)', color: 'rgba(255,255,255,0.85)' },
                        '&:hover': { bgcolor: 'rgba(255,255,255,0.01)' }
                      }}
                    >
                      <TableCell sx={{ fontFamily: 'monospace', fontWeight: '700', color: '#ff7a45' }}>
                        {stu.registration_number}
                      </TableCell>
                      <TableCell sx={{ fontWeight: '600' }}>{stu.name}</TableCell>
                      <TableCell>{stu.phone_number}</TableCell>
                      <TableCell>{stu.email}</TableCell>
                      <TableCell>{new Date(stu.created_at).toLocaleDateString()}</TableCell>
                      <TableCell>
                        <Chip
                          label={stu.status}
                          size="small"
                          color={stu.status === 'Active' ? 'success' : 'error'}
                          sx={{ fontWeight: '600', borderRadius: '6px' }}
                        />
                      </TableCell>
                      <TableCell align="right">
                        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 1 }}>
                          {stu.status === 'Active' ? (
                            <UserMinus size={15} style={{ color: 'rgba(255,255,255,0.3)' }} />
                          ) : (
                            <UserCheck size={15} style={{ color: '#52c41a' }} />
                          )}
                          <Switch
                            size="small"
                            color="error"
                            checked={stu.status === 'Suspended'}
                            onChange={() => handleToggleStatus(stu.id, stu.status)}
                          />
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

      {/* Add Student Dialog */}
      <Dialog
        open={openAddDialog}
        onClose={() => setOpenAddDialog(false)}
        PaperProps={{
          sx: {
            background: 'rgb(25, 30, 48)',
            border: '1px solid rgba(255,255,255,0.08)',
            borderRadius: '16px',
            color: '#fff',
            maxWidth: '450px',
            width: '100%'
          }
        }}
      >
        <DialogTitle sx={{ fontWeight: '700', borderBottom: '1px solid rgba(255,255,255,0.08)', pb: 2 }}>
          Add New Student Account
        </DialogTitle>
        <DialogContent sx={{ pt: 3 }}>
          {addError && <Alert severity="error" sx={{ mb: 2, borderRadius: '8px' }}>{addError}</Alert>}
          <Grid container spacing={2}>
            <Grid item xs={12}>
              <TextField
                fullWidth
                size="small"
                label="Registration Number (e.g. STU101)"
                value={newStudent.registration_number}
                onChange={(e) => setNewStudent({ ...newStudent, registration_number: e.target.value })}
                InputLabelProps={{ style: { color: 'rgba(255,255,255,0.5)' } }}
                sx={{ '& input': { color: '#fff' }, '& fieldset': { borderColor: 'rgba(255,255,255,0.1)' } }}
              />
            </Grid>
            <Grid item xs={12}>
              <TextField
                fullWidth
                size="small"
                label="Student Full Name"
                value={newStudent.name}
                onChange={(e) => setNewStudent({ ...newStudent, name: e.target.value })}
                InputLabelProps={{ style: { color: 'rgba(255,255,255,0.5)' } }}
                sx={{ '& input': { color: '#fff' }, '& fieldset': { borderColor: 'rgba(255,255,255,0.1)' } }}
              />
            </Grid>
            <Grid item xs={12}>
              <TextField
                fullWidth
                size="small"
                label="WhatsApp Phone Number (e.g. +919876543210)"
                value={newStudent.phone_number}
                onChange={(e) => setNewStudent({ ...newStudent, phone_number: e.target.value })}
                helperText="Must start with + and include country code."
                FormHelperTextProps={{ style: { color: 'rgba(255,255,255,0.4)' } }}
                InputLabelProps={{ style: { color: 'rgba(255,255,255,0.5)' } }}
                sx={{ '& input': { color: '#fff' }, '& fieldset': { borderColor: 'rgba(255,255,255,0.1)' } }}
              />
            </Grid>
            <Grid item xs={12}>
              <TextField
                fullWidth
                size="small"
                type="email"
                label="Email Address"
                value={newStudent.email}
                onChange={(e) => setNewStudent({ ...newStudent, email: e.target.value })}
                InputLabelProps={{ style: { color: 'rgba(255,255,255,0.5)' } }}
                sx={{ '& input': { color: '#fff' }, '& fieldset': { borderColor: 'rgba(255,255,255,0.1)' } }}
              />
            </Grid>
            <Grid item xs={12}>
              <TextField
                fullWidth
                size="small"
                type="password"
                label="Password"
                value={newStudent.password}
                onChange={(e) => setNewStudent({ ...newStudent, password: e.target.value })}
                InputLabelProps={{ style: { color: 'rgba(255,255,255,0.5)' } }}
                sx={{ '& input': { color: '#fff' }, '& fieldset': { borderColor: 'rgba(255,255,255,0.1)' } }}
              />
            </Grid>
          </Grid>
        </DialogContent>
        <DialogActions sx={{ p: 2.5, borderTop: '1px solid rgba(255,255,255,0.08)', gap: 1 }}>
          <Button
            onClick={() => setOpenAddDialog(false)}
            sx={{ color: 'rgba(255,255,255,0.6)', textTransform: 'none' }}
          >
            Cancel
          </Button>
          <Button
            onClick={handleAddStudent}
            variant="contained"
            color="warning"
            sx={{ borderRadius: '8px', textTransform: 'none', fontWeight: '600' }}
          >
            Register Student
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};

export default Students;

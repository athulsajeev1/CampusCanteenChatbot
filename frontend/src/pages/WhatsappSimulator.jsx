import React, { useState, useEffect, useRef, useContext } from 'react';
import apiClient from '../services/api';
import {
  Box,
  Typography,
  Paper,
  Grid,
  TextField,
  Button,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Avatar,
  Divider,
  CircularProgress,
  Collapse,
  IconButton
} from '@mui/material';
import { Send, User, ChevronDown, ChevronUp, Bot, Terminal, Phone, AlertCircle } from 'lucide-react';
import { SimulatorContext } from '../context/SimulatorContext';

const WhatsappSimulator = () => {
  const {
    students,
    selectedStudent,
    messages,
    setMessages,
    inspectorLog,
    setInspectorLog,
    loading,
    setLoading,
    error,
    setError,
    changeSelectedStudent,
    clearHistory,
    saveMessagesForStudent
  } = useContext(SimulatorContext);

  const [inputText, setInputText] = useState('');
  
  // Developer inspector log state
  const [showInspector, setShowInspector] = useState(true);
  
  const chatEndRef = useRef(null);

  useEffect(() => {
    // Scroll chat to bottom when message arrives
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleStudentChange = (e) => {
    changeSelectedStudent(e.target.value);
  };

  const handleSendMessage = async (e) => {
    e.preventDefault();
    if (!inputText.trim() || !selectedStudent) return;

    const userText = inputText;
    setInputText('');
    setLoading(true);

    const userMsgTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const updatedWithUser = [
      ...messages,
      { sender: 'student', text: userText, time: userMsgTime }
    ];
    setMessages(updatedWithUser);
    saveMessagesForStudent(selectedStudent.id, updatedWithUser);

    try {
      const payload = {
        phone_number: selectedStudent.phone_number,
        message_text: userText
      };

      const res = await apiClient.post('/whatsapp/simulator/message', payload);
      
      const botMsgTime = new Date(res.data.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      setMessages((prev) => {
        const finalMsgs = [
          ...prev,
          { sender: 'bot', text: res.data.reply_text, time: botMsgTime }
        ];
        saveMessagesForStudent(selectedStudent.id, finalMsgs);
        return finalMsgs;
      });

      // Set developer inspection data
      setInspectorLog({
        payload_sent: payload,
        response_received: res.data,
        timestamp: res.data.timestamp
      });

    } catch (err) {
      console.error(err);
      setMessages((prev) => {
        const errMsgs = [
          ...prev,
          {
            sender: 'system',
            text: `❌ Error: ${err.response?.data?.detail || 'Failed to receive chatbot reply.'}`,
            time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
          }
        ];
        saveMessagesForStudent(selectedStudent.id, errMsgs);
        return errMsgs;
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <Box className="fade-in">
      <Box sx={{ mb: 4 }}>
        <Typography variant="h4" sx={{ fontWeight: '800', color: '#fff', mb: 0.5, letterSpacing: -0.5 }}>
          WhatsApp AI Sandbox
        </Typography>
        <Typography variant="body2" sx={{ color: 'rgba(255,255,255,0.45)' }}>
          Simulate incoming text commands, verify Gemini intent routing, and inspect RAG responses
        </Typography>
      </Box>

      {error && (
        <Alert severity="error" sx={{ mb: 4, borderRadius: '12px' }}>
          {error}
        </Alert>
      )}

      <Grid container spacing={3}>
        {/* Left sandbox controls panel */}
        <Grid item xs={12} md={4}>
          <Paper
            className="glass-panel"
            sx={{
              p: 3,
              background: 'rgba(25, 30, 48, 0.45)',
              border: '1px solid rgba(255,255,255,0.05)',
              borderRadius: '16px',
              height: '100%',
              minHeight: 400
            }}
          >
            <Typography variant="subtitle1" sx={{ fontWeight: '700', color: '#fff', mb: 2, display: 'flex', alignItems: 'center', gap: 1 }}>
              <Phone size={18} style={{ color: '#ff7a45' }} />
              Simulated Sender Profile
            </Typography>
            <Typography variant="body2" sx={{ color: 'rgba(255,255,255,0.4)', mb: 3.5, fontSize: '0.85rem' }}>
              Choose a registered student credentials to impersonate when sending mock chatbot commands.
            </Typography>

            <FormControl fullWidth sx={{ mb: 4 }}>
              <InputLabel sx={{ color: 'rgba(255,255,255,0.4)' }}>Impersonate Student</InputLabel>
              <Select
                value={selectedStudent?.id || ''}
                onChange={handleStudentChange}
                label="Impersonate Student"
                sx={{
                  color: '#fff',
                  borderRadius: '10px',
                  '& .MuiOutlinedInput-notchedOutline': { borderColor: 'rgba(255, 255, 255, 0.1)' },
                  '&.Mui-focused .MuiOutlinedInput-notchedOutline': { borderColor: '#ff7a45' },
                }}
              >
                {students.map((stu) => (
                  <MenuItem key={stu.id} value={stu.id}>
                    {stu.name} ({stu.phone_number})
                  </MenuItem>
                ))}
              </Select>
            </FormControl>

            {selectedStudent && (
              <Box sx={{ bgcolor: 'rgba(0,0,0,0.15)', borderRadius: '12px', p: 2.5, border: '1px solid rgba(255,255,255,0.04)' }}>
                <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.4)', fontWeight: '600' }}>REGISTRATION NUMBER</Typography>
                <Typography variant="body2" sx={{ fontWeight: '700', mb: 2, fontFamily: 'monospace' }}>{selectedStudent.registration_number}</Typography>
                
                <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.4)', fontWeight: '600' }}>PHONE NUMBER</Typography>
                <Typography variant="body2" sx={{ fontWeight: '700', mb: 2 }}>{selectedStudent.phone_number}</Typography>
                
                <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.4)', fontWeight: '600' }}>EMAIL ADDRESS</Typography>
                <Typography variant="body2" sx={{ fontWeight: '700' }}>{selectedStudent.email}</Typography>
              </Box>
            )}

            <Button
              fullWidth
              variant="outlined"
              color="warning"
              onClick={clearHistory}
              sx={{ mt: 4, borderRadius: '10px', textTransform: 'none', fontWeight: '600' }}
            >
              Clear Sandbox History
            </Button>
          </Paper>
        </Grid>

        {/* Right WhatsApp Mock Feed */}
        <Grid item xs={12} md={8}>
          <Paper
            sx={{
              display: 'flex',
              flexDirection: 'column',
              height: 520,
              background: '#0b141a',
              borderRadius: '20px',
              border: '1px solid rgba(255,255,255,0.06)',
              overflow: 'hidden',
              boxShadow: '0 8px 32px rgba(0,0,0,0.3)'
            }}
          >
            {/* Header */}
            <Box sx={{ p: 2, bgcolor: '#202c33', display: 'flex', alignItems: 'center', gap: 1.5, borderBottom: '1px solid rgba(255,255,255,0.04)' }}>
              <Avatar sx={{ bgcolor: '#ff7a45', color: '#fff', width: 42, height: 42, border: '1.5px solid rgba(255,255,255,0.1)' }}>
                <Bot size={22} />
              </Avatar>
              <Box>
                <Typography variant="subtitle1" sx={{ color: '#fff', fontWeight: '700', lineHeight: 1.2 }}>
                  Canteen Pre-Booking Bot
                </Typography>
                <Typography variant="caption" sx={{ color: '#53bdeb', display: 'flex', alignItems: 'center', gap: 0.5, fontWeight: '600' }}>
                  <span className="pulse-indicator" style={{ width: 6, height: 6 }}></span>
                  AI Online
                </Typography>
              </Box>
            </Box>

            {/* Chat Messages Log Area */}
            <Box
              sx={{
                flexGrow: 1,
                p: 3,
                overflowY: 'auto',
                display: 'flex',
                flexDirection: 'column',
                gap: 2,
                backgroundImage: 'url("https://user-images.githubusercontent.com/15075759/28719144-86dc0f70-73b1-11e7-911d-60d70fcded21.png")',
                backgroundSize: 'cover',
                backgroundBlendMode: 'overlay',
                backgroundColor: 'rgba(11,20,26,0.92)'
              }}
            >
              {messages.map((msg, index) => {
                if (msg.sender === 'system') {
                  return (
                    <Box key={index} sx={{ alignSelf: 'center', my: 1, bgcolor: 'rgba(25, 30, 48, 0.75)', px: 2, py: 0.8, borderRadius: '8px', border: '1px solid rgba(255,255,255,0.04)', maxWidth: '80%', textAlign: 'center' }}>
                      <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.6)', fontWeight: '500' }}>
                        {msg.text}
                      </Typography>
                    </Box>
                  );
                }

                const isBot = msg.sender === 'bot';
                return (
                  <Box
                    key={index}
                    sx={{
                      alignSelf: isBot ? 'flex-start' : 'flex-end',
                      maxWidth: '70%',
                      bgcolor: isBot ? '#202c33' : '#005c4b',
                      color: '#e9edef',
                      borderRadius: isBot ? '0px 14px 14px 14px' : '14px 0px 14px 14px',
                      p: 1.8,
                      boxShadow: '0 1px 2px rgba(0,0,0,0.15)',
                      border: isBot ? '1px solid rgba(255,255,255,0.02)' : 'none',
                      whiteSpace: 'pre-wrap'
                    }}
                  >
                    <Typography variant="body2" sx={{ fontSize: '0.92rem', lineHeight: 1.45, fontWeight: '500' }}>
                      {msg.text}
                    </Typography>
                    <Typography variant="caption" sx={{ display: 'block', color: 'rgba(255,255,255,0.4)', textAlign: 'right', mt: 0.5, fontSize: '0.7rem' }}>
                      {msg.time}
                    </Typography>
                  </Box>
                );
              })}
              {loading && (
                <Box sx={{ alignSelf: 'flex-start', bgcolor: '#202c33', borderRadius: '0px 14px 14px 14px', p: 1.8 }}>
                  <CircularProgress size={18} color="warning" />
                </Box>
              )}
              <div ref={chatEndRef} />
            </Box>

            {/* Input area Form */}
            <Box
              component="form"
              onSubmit={handleSendMessage}
              sx={{ p: 2, bgcolor: '#202c33', display: 'flex', alignItems: 'center', gap: 1.5, borderTop: '1px solid rgba(255,255,255,0.04)' }}
            >
              <TextField
                disabled={loading || !selectedStudent}
                fullWidth
                size="small"
                placeholder={selectedStudent ? "Type a WhatsApp pre-booking command..." : "Select a student to start..."}
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                sx={{
                  '& .MuiInputBase-input': { color: '#fff', fontSize: '0.95rem' },
                  '& .MuiOutlinedInput-root': {
                    '& fieldset': { borderColor: 'rgba(255, 255, 255, 0.08)', borderRadius: '24px' },
                    '&:hover fieldset': { borderColor: 'rgba(255, 255, 255, 0.2)' },
                    '&.Mui-focused fieldset': { borderColor: '#ff7a45' },
                    bgcolor: '#2a3942'
                  }
                }}
              />
              <IconButton
                type="submit"
                disabled={loading || !inputText.trim() || !selectedStudent}
                sx={{ bgcolor: '#00a884', color: '#fff', '&:hover': { bgcolor: '#008f72' }, '&.Mui-disabled': { bgcolor: 'rgba(255,255,255,0.05)', color: 'rgba(255,255,255,0.2)' } }}
              >
                <Send size={18} />
              </IconButton>
            </Box>
          </Paper>
        </Grid>
      </Grid>

      {/* Developer payload inspector */}
      {inspectorLog && (
        <Paper
          className="glass-panel"
          sx={{
            mt: 4,
            background: 'rgba(25, 30, 48, 0.45)',
            border: '1px solid rgba(255,255,255,0.05)',
            borderRadius: '16px',
            overflow: 'hidden'
          }}
        >
          <Box
            onClick={() => setShowInspector(!showInspector)}
            sx={{
              p: 2,
              bgcolor: 'rgba(255, 87, 34, 0.06)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              cursor: 'pointer',
              borderBottom: showInspector ? '1px solid rgba(255,255,255,0.06)' : 'none'
            }}
          >
            <Typography variant="subtitle2" sx={{ fontWeight: '700', color: '#ff7a45', display: 'flex', alignItems: 'center', gap: 1 }}>
              <Terminal size={16} />
              AI Routing & Payload Inspector (Debug Console)
            </Typography>
            {showInspector ? <ChevronUp size={18} style={{ color: '#ff7a45' }} /> : <ChevronDown size={18} style={{ color: '#ff7a45' }} />}
          </Box>
          
          <Collapse in={showInspector}>
            <Box sx={{ p: 3, bgcolor: '#0e111a', fontFamily: 'monospace', fontSize: '0.82rem' }}>
              <Grid container spacing={3}>
                <Grid item xs={12} md={6}>
                  <Typography variant="caption" sx={{ color: '#ffa940', fontWeight: '700', display: 'block', mb: 1 }}>
                    [OUTGOING SIMULATOR PAYLOAD]
                  </Typography>
                  <Box sx={{ p: 2, bgcolor: '#161b26', borderRadius: '8px', border: '1px solid rgba(255,255,255,0.04)', overflowX: 'auto', maxH: 180 }}>
                    <pre style={{ margin: 0, color: 'rgba(255,255,255,0.85)' }}>
                      {JSON.stringify(inspectorLog.payload_sent, null, 2)}
                    </pre>
                  </Box>
                </Grid>
                <Grid item xs={12} md={6}>
                  <Typography variant="caption" sx={{ color: '#52c41a', fontWeight: '700', display: 'block', mb: 1 }}>
                    [INCOMING API RESPONSE DETAILS]
                  </Typography>
                  <Box sx={{ p: 2, bgcolor: '#161b26', borderRadius: '8px', border: '1px solid rgba(255,255,255,0.04)', overflowX: 'auto', maxH: 180 }}>
                    <pre style={{ margin: 0, color: 'rgba(255,255,255,0.85)' }}>
                      {JSON.stringify(inspectorLog.response_received, null, 2)}
                    </pre>
                  </Box>
                </Grid>
              </Grid>
            </Box>
          </Collapse>
        </Paper>
      )}
    </Box>
  );
};

export default WhatsappSimulator;

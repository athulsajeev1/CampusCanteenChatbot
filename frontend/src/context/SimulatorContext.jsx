import React, { createContext, useState, useEffect } from 'react';
import apiClient from '../services/api';

export const SimulatorContext = createContext(null);

export const SimulatorProvider = ({ children }) => {
  const [students, setStudents] = useState([]);
  const [selectedStudent, setSelectedStudent] = useState(null);
  const [messages, setMessages] = useState([]);
  const [inspectorLog, setInspectorLog] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const loadMessagesForStudent = (studentId, studentName, phoneNumber) => {
    try {
      const saved = localStorage.getItem(`whatsapp_simulator_messages_${studentId}`);
      if (saved) {
        return JSON.parse(saved);
      }
    } catch (e) {
      console.error("Error loading chat history:", e);
    }
    const defaultMsg = [
      {
        sender: 'system',
        text: `📱 WhatsApp Sandbox started for ${studentName || 'student'} (${phoneNumber || ''}). Select a student profile on the left to begin pre-booking simulations.`,
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      }
    ];
    localStorage.setItem(`whatsapp_simulator_messages_${studentId}`, JSON.stringify(defaultMsg));
    return defaultMsg;
  };

  const saveMessagesForStudent = (studentId, newMessages) => {
    try {
      if (studentId) {
        localStorage.setItem(`whatsapp_simulator_messages_${studentId}`, JSON.stringify(newMessages));
      }
    } catch (e) {
      console.error("Error saving chat history:", e);
    }
  };

  const fetchStudents = async () => {
    try {
      const res = await apiClient.get('/students');
      setStudents(res.data);
      if (res.data.length > 0) {
        const savedStudentId = localStorage.getItem('whatsapp_simulator_selected_student_id');
        const initialStudent = res.data.find((s) => s.id === savedStudentId) || res.data[0];
        setSelectedStudent(initialStudent);
        const initialMsgs = loadMessagesForStudent(initialStudent.id, initialStudent.name, initialStudent.phone_number);
        setMessages(initialMsgs);
      }
    } catch (e) {
      console.error(e);
      setError("Failed to fetch registered students list.");
    }
  };

  // Fetch students once on startup
  useEffect(() => {
    fetchStudents();
  }, []);

  // Poll for background notifications whenever a student is selected
  useEffect(() => {
    if (!selectedStudent) return;

    const pollNotifications = async () => {
      try {
        const encodedPhone = encodeURIComponent(selectedStudent.phone_number);
        const res = await apiClient.get(`/whatsapp/simulator/notifications?phone_number=${encodedPhone}`);
        if (res.data && res.data.length > 0) {
          setMessages((prev) => {
            const currentMsgs = prev.length > 0 ? prev : loadMessagesForStudent(selectedStudent.id, selectedStudent.name, selectedStudent.phone_number);
            const newNotiMsgs = res.data.map((n) => ({
              sender: 'bot',
              text: `🔔 *Order Status Update:*\n${n.message}`,
              time: new Date(n.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
            }));
            const combined = [...currentMsgs, ...newNotiMsgs];
            saveMessagesForStudent(selectedStudent.id, combined);
            return combined;
          });
        }
      } catch (e) {
        // Silent catch during background polling
      }
    };

    // Initial check
    pollNotifications();

    // Poll every 2.5 seconds
    const interval = setInterval(pollNotifications, 2500);
    return () => clearInterval(interval);
  }, [selectedStudent]);

  const changeSelectedStudent = (studentId) => {
    const student = students.find((s) => s.id === studentId);
    if (!student) return;
    setSelectedStudent(student);
    localStorage.setItem('whatsapp_simulator_selected_student_id', student.id);
    const msgs = loadMessagesForStudent(student.id, student.name, student.phone_number);
    setMessages(msgs);
    setInspectorLog(null);
  };

  const clearHistory = () => {
    if (selectedStudent) {
      localStorage.removeItem(`whatsapp_simulator_messages_${selectedStudent.id}`);
      const clearedMsg = [{
        sender: 'system',
        text: 'Chat history cleared.',
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      }];
      setMessages(clearedMsg);
    }
  };

  return (
    <SimulatorContext.Provider
      value={{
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
      }}
    >
      {children}
    </SimulatorContext.Provider>
  );
};

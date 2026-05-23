import React, { useState, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import axios from 'axios';
import Login from './pages/Login';
import Register from './pages/Register';
import Feed from './pages/Feed';
import ProtectedRoute from './components/ProtectedRoute';

axios.defaults.baseURL = window.location.origin;
const token = localStorage.getItem('token');
console.log("token", token);
if (token) {
    axios.defaults.headers.common['Authorization'] = `Bearer ${token}`;
}

const App = () => {
    return (
        <Router>
            <Routes>
                <Route path="/login" element={<Login />} />
                <Route path="/register" element={<Register />} />
                <Route
                    path="/feed"
                    element={
                        <ProtectedRoute>
                            <Feed />
                        </ProtectedRoute>
                    }
                />
                <Route path="*" element={<Navigate to="/feed" replace />} />
            </Routes>
        </Router>
    );
};

export default App;

import React from 'react';
import { Navigate } from 'react-router-dom';

export const WardsPublicPage: React.FC = () => {
  return <Navigate to="/feed" replace />;
};


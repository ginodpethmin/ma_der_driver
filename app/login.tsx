import { Redirect } from 'expo-router';
import React from 'react';
import LoginScreen from '../src/screens/LoginScreen';
import { useDriverStore } from '../src/store/useDriverStore';

export default function LoginRoute() {
  const isAuthenticated = useDriverStore((s) => s.isAuthenticated);

  if (isAuthenticated) {
    return <Redirect href="/" />;
  }

  return <LoginScreen />;
}

import React, { useState } from 'react';
import SplashScreen from './SplashScreen'; // Your consolidated file
import Home from './Home';

export default function App() {
  const [isAuthenticated, setIsAuthenticated] = useState(false);

  return (
    <>
      {isAuthenticated ? (
        <Home />
      ) : (
        // We pass the function to the Splash component
        <SplashScreen onLoginSuccess={() => setIsAuthenticated(true)} />
      )}
    </>
  );
}
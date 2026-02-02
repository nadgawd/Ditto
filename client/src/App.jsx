import React, { useState } from 'react';
import { SpeedInsights } from '@vercel/speed-insights/react';
import Landing from './components/Landing';
import ChatRoom from './components/ChatRoom';
import './index.css';

function App() {
  const [chatMode, setChatMode] = useState(null); // 'text', 'video', or null

  const handleStart = (mode) => {
    setChatMode(mode);
  };

  const handleStop = () => {
    setChatMode(null);
  };

  return (
    <div className="App">
      {chatMode ? (
        <ChatRoom mode={chatMode} onStop={handleStop} />
      ) : (
        <Landing onStart={handleStart} />
      )}
      <SpeedInsights />
    </div>
  );
}

export default App;

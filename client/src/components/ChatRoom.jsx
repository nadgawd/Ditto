import React, { useEffect, useState, useRef } from 'react';
import io from 'socket.io-client';
import SimplePeer from 'simple-peer';

// In production, replace with actual URL or use proxy
// In production, use environment variable. Fallback to localhost for dev.
const SERVER_URL = import.meta.env.VITE_SERVER_URL || 'http://localhost:5001';

const ChatRoom = ({ mode, onStop }) => {
    const [messages, setMessages] = useState([]);
    const [input, setInput] = useState('');
    const [status, setStatus] = useState('Connecting...');
    const [partnerId, setPartnerId] = useState(null);
    const [confirmingNext, setConfirmingNext] = useState(false);
    const [autoNext, setAutoNext] = useState(false);
    const [isBanned, setIsBanned] = useState(false);
    const [userCounts, setUserCounts] = useState({ text: 0, video: 0 });

    const socketRef = useRef();
    const peerRef = useRef();
    const userVideo = useRef();
    const partnerVideo = useRef();
    const streamRef = useRef();
    const autoNextRef = useRef(autoNext);
    const confirmTimeoutRef = useRef(null);
    const partnerIdRef = useRef(null);

    // Sync refs
    useEffect(() => {
        autoNextRef.current = autoNext;
    }, [autoNext]);

    useEffect(() => {
        partnerIdRef.current = partnerId;
    }, [partnerId]);

    useEffect(() => {
        socketRef.current = io(SERVER_URL);

        if (mode === 'video') {
            navigator.mediaDevices.getUserMedia({ video: true, audio: true })
                .then(stream => {
                    streamRef.current = stream;
                    if (userVideo.current) {
                        userVideo.current.srcObject = stream;
                    }
                    startMatching();
                })
                .catch(err => {
                    console.error("Failed to get media", err);
                    setStatus("Camera Error");
                });
        } else {
            startMatching();
        }

        // --- Socket Listeners (Registered ONCE) ---

        socketRef.current.on('matched', (data) => {
            console.log(`Matched with ${data.partnerId}, Initiator: ${data.initiator}`);
            setStatus('Connected with a stranger!');
            setPartnerId(data.partnerId);
            setConfirmingNext(false);
            if (confirmTimeoutRef.current) clearTimeout(confirmTimeoutRef.current);

            // Destroy previous peer if any
            if (peerRef.current) {
                peerRef.current.destroy();
                peerRef.current = null;
            }

            if (data.initiator) {
                const peer = new SimplePeer({
                    initiator: true,
                    trickle: false,
                    stream: streamRef.current
                });

                peer.on('signal', signal => {
                    console.log('Generating signal (offer)...');
                    socketRef.current.emit('signal', { target: data.partnerId, signal });
                });

                peer.on('stream', stream => {
                    console.log('Received remote stream');
                    if (partnerVideo.current) partnerVideo.current.srcObject = stream;
                });

                peer.on('error', err => console.error('Peer error:', err));
                peerRef.current = peer;
            } else {
                const peer = new SimplePeer({
                    initiator: false,
                    trickle: false,
                    stream: streamRef.current
                });

                peer.on('signal', signal => {
                    console.log('Generating signal (answer)...');
                    socketRef.current.emit('signal', { target: data.partnerId, signal });
                });

                peer.on('stream', stream => {
                    console.log('Received remote stream');
                    if (partnerVideo.current) partnerVideo.current.srcObject = stream;
                });

                peer.on('error', err => console.error('Peer error:', err));
                peerRef.current = peer;
            }
        });

        socketRef.current.on('signal', (data) => {
            if (partnerIdRef.current && data.sender !== partnerIdRef.current) {
                console.warn('Ignored signal from non-partner:', data.sender);
                return;
            }
            console.log('Received signal from partner', data);
            if (peerRef.current) {
                peerRef.current.signal(data.signal);
            }
        });

        socketRef.current.on('receive-message', (data) => {
            if (partnerIdRef.current && data.sender !== partnerIdRef.current) {
                console.warn('Ignored message from non-partner:', data.sender);
                return;
            }
            setMessages(prev => [...prev, { sender: 'Stranger', text: data.message }]);
        });

        socketRef.current.on('partner-disconnected', () => {
            console.log("Partner disconnected event received");
            setStatus('Stranger disconnected.');

            if (peerRef.current) {
                peerRef.current.destroy();
                peerRef.current = null;
            }

            setPartnerId(null);
            setConfirmingNext(false);
            if (confirmTimeoutRef.current) clearTimeout(confirmTimeoutRef.current);

            setMessages(prev => [...prev, { system: true, text: 'Stranger disconnected.' }]);

            if (autoNextRef.current) {
                console.log("Auto-next triggering in 1.5s...");
                setTimeout(() => {
                    executeNext();
                }, 1500);
            }
        });

        socketRef.current.on('banned', (data) => {
            setIsBanned(true);
            setStatus(`BANNED until ${new Date(data.expiry).toLocaleTimeString()}`);
            disconnect();
            alert(`You have been banned for inappropriate behavior until ${new Date(data.expiry).toLocaleTimeString()}`);
        });

        socketRef.current.on('user-count', (counts) => {
            setUserCounts(counts);
        });

        const handleKeyDown = (e) => {
            if (e.key === 'Escape') {
                handleNextClick();
            }
        };
        window.addEventListener('keydown', handleKeyDown);

        return () => {
            disconnect();
            window.removeEventListener('keydown', handleKeyDown);
            if (confirmTimeoutRef.current) clearTimeout(confirmTimeoutRef.current);
        };
    }, [mode]);

    const startMatching = () => {
        if (socketRef.current) {
            setStatus('Searching for a stranger...');
            socketRef.current.emit('join-queue', mode);
        }
    };

    const disconnect = () => {
        if (socketRef.current) socketRef.current.disconnect();
        if (peerRef.current) peerRef.current.destroy();
        if (streamRef.current) {
            streamRef.current.getTracks().forEach(track => track.stop());
            streamRef.current = null;
        }
    };

    const handleNextClick = () => {
        if (isBanned) return;

        const currentPartnerId = partnerIdRef.current;

        if (!currentPartnerId) {
            executeNext();
            return;
        }

        setConfirmingNext(prev => {
            if (prev) {
                executeNext();
                return false;
            } else {
                if (confirmTimeoutRef.current) clearTimeout(confirmTimeoutRef.current);
                confirmTimeoutRef.current = setTimeout(() => {
                    setConfirmingNext(false);
                }, 2000);
                return true;
            }
        });
    };

    const executeNext = () => {
        if (confirmTimeoutRef.current) clearTimeout(confirmTimeoutRef.current);
        setConfirmingNext(false);

        const currentPartnerId = partnerIdRef.current;
        if (currentPartnerId && socketRef.current) {
            socketRef.current.emit('skip', currentPartnerId);
        }

        if (peerRef.current) {
            peerRef.current.destroy();
            peerRef.current = null;
        }

        setPartnerId(null);
        setMessages([]);

        startMatching();
    };

    const sendMessage = (e) => {
        e.preventDefault();
        if (!input.trim() || !partnerId) return;

        socketRef.current.emit('send-message', { target: partnerId, message: input });
        setMessages(prev => [...prev, { sender: 'You', text: input }]);
        setInput('');
    };

    const handleStopClick = () => {
        disconnect();
        onStop();
    };

    const handleReport = () => {
        if (partnerId && socketRef.current) {
            if (confirm("Report this user for inappropriate behavior?")) {
                socketRef.current.emit('report-user', partnerId);
                // removed alert as per user request
                executeNext();
            }
        }
    };

    if (isBanned) {
        return (
            <div className="chat-room banned-screen">
                <h2>🚫 You are Banned</h2>
                <p>Your access has been suspended due to multiple reports.</p>
                <p>{status}</p>
                <button className="stop-btn" onClick={onStop}>Back to Home</button>
            </div>
        );
    }

    const formatUserCount = () => {
        const count = userCounts[mode] || 0;
        const floor = Math.floor(count / 10) * 10;
        const display = Math.max(10, floor) + "+";
        return display + " Online";
    };

    return (
        <div className="chat-room">
            <div className="header-bar">
                <h2>Ditto</h2>
                <span className="status-text">{status}</span>
                <div className="header-right">
                    <span className="online-count">{formatUserCount()}</span>
                    <label className="auto-next-label">
                        <input
                            type="checkbox"
                            checked={autoNext}
                            onChange={(e) => setAutoNext(e.target.checked)}
                        />
                        Auto-Next
                    </label>
                </div>
            </div>

            <div className={`main-content ${mode === 'text' ? 'text-mode-active' : ''}`}>
                {mode === 'video' && (
                    <div className="video-container">
                        <video ref={partnerVideo} autoPlay playsInline className="remote-video" />
                        <video ref={userVideo} autoPlay playsInline muted className="local-video" />
                    </div>
                )}

                <div className="chat-container">
                    <div className="messages-log">
                        {messages.map((msg, i) => (
                            <div key={i} className={`message ${msg.sender === 'You' ? 'my-msg' : (msg.system ? 'sys-msg' : 'stranger-msg')}`}>
                                <span className="sender">{msg.sender}: </span>
                                {msg.text}
                            </div>
                        ))}
                    </div>
                    <form className="chat-input-area" onSubmit={sendMessage}>
                        <button type="button" className="stop-btn" onClick={handleStopClick}>Stop</button>

                        {partnerId && (
                            <button type="button" className="report-btn" onClick={handleReport} title="Report User">
                                ⚠️
                            </button>
                        )}

                        <button
                            type="button"
                            className={`next-btn ${confirmingNext ? 'confirming-btn' : ''}`}
                            onClick={handleNextClick}
                            style={confirmingNext ? { backgroundColor: '#FFB74D' } : {}}
                        >
                            {confirmingNext ? 'Sure? (Esc)' : 'Next (Esc)'}
                        </button>

                        <input
                            type="text"
                            value={input}
                            onChange={e => setInput(e.target.value)}
                            placeholder="Type a message..."
                            disabled={!partnerId}
                        />
                        <button type="submit" className="send-btn" disabled={!partnerId}>Send</button>
                    </form>
                </div>
            </div>
        </div>
    );
};

export default ChatRoom;

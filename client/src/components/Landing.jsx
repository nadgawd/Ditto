import React, { useState } from 'react';

const Landing = ({ onStart }) => {
    return (
        <div className="landing-container">
            <h1 className="logo-text">Ditto</h1>
            <p className="subtitle">Talk to strangers!</p>

            <div className="terms-box">
                <p>You must be 18+ to use Ditto.</p>
                <p>Video is monitored. Keep it clean!</p>
            </div>

            <div className="action-buttons">
                <button className="start-btn video-btn" onClick={() => onStart('video')}>
                    Video <span className="icon">📹</span>
                </button>
                <button className="start-btn text-btn" onClick={() => onStart('text')}>
                    Text <span className="icon">💬</span>
                </button>
            </div>
        </div>
    );
};

export default Landing;

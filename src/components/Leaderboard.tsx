import React, { useEffect, useState } from 'react';
import { useGameStore } from '../store/useGameStore';
import { fetchLeaderboard, type LeaderboardEntry } from '../lib/supabase';
import { Trophy, RefreshCw, Home, Crown, Medal } from 'lucide-react';

export const Leaderboard: React.FC = () => {
    const { playerName, score, resetGame, setGameState } = useGameStore();
    const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        fetchLeaderboard().then((data) => {
            setEntries(data);
            setLoading(false);
        });
    }, []);

    const getRankIcon = (rank: number) => {
        if (rank === 1) return <Crown size={18} color="#ffd700" />;
        if (rank === 2) return <Medal size={18} color="#c0c0c0" />;
        if (rank === 3) return <Medal size={18} color="#cd7f32" />;
        return <span style={{ display: 'inline-block', width: '18px', textAlign: 'center', color: 'var(--text-muted)' }}>{rank}</span>;
    };

    return (
        <div className="animate-fade-in" style={{
            position: 'absolute', inset: 0,
            display: 'flex', justifyContent: 'center', alignItems: 'center',
            backgroundColor: 'rgba(0,0,0,0.65)', backdropFilter: 'blur(16px)', pointerEvents: 'auto'
        }}>
            <div className="glass-panel" style={{
                textAlign: 'center',
                maxWidth: '520px',
                width: '92%',
                padding: '2.5rem 1.5rem',
                maxHeight: '90vh',
                overflowY: 'auto'
            }}>
                <Trophy size={48} color="#ffd700" style={{ margin: '0 auto 0.75rem' }} />
                <h2 className="title-glow" style={{ fontSize: '1.8rem', marginBottom: '1.5rem' }}>
                    Leaderboard
                </h2>

                {loading ? (
                    <div style={{ padding: '3rem 0', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '12px' }}>
                        <span className="loading-spinner" />
                        <span style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>Loading scores...</span>
                    </div>
                ) : entries.length === 0 ? (
                    <p style={{ color: 'var(--text-muted)', padding: '2rem 0' }}>No scores yet. Be the first!</p>
                ) : (
                    <div className="leaderboard-table-wrapper">
                        <table className="leaderboard-table">
                            <thead>
                                <tr>
                                    <th style={{ width: '48px' }}>#</th>
                                    <th style={{ textAlign: 'left' }}>Player</th>
                                    <th>Score</th>
                                    <th>Acc</th>
                                </tr>
                            </thead>
                            <tbody>
                                {entries.map((entry, i) => {
                                    const isMe = entry.username === playerName && entry.score === score;
                                    return (
                                        <tr key={entry.id} className={isMe ? 'highlight-row' : ''}>
                                            <td>{getRankIcon(i + 1)}</td>
                                            <td style={{ textAlign: 'left', fontWeight: isMe ? 700 : 400 }}>
                                                {entry.username}
                                                {isMe && <span style={{ marginLeft: '6px', fontSize: '0.7rem', color: 'var(--primary-color)' }}>YOU</span>}
                                            </td>
                                            <td style={{ fontWeight: 700, color: i === 0 ? '#ffd700' : i < 3 ? 'var(--primary-color)' : 'var(--text-main)' }}>{entry.score}</td>
                                            <td style={{ color: 'var(--text-muted)' }}>{entry.accuracy}%</td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                )}

                <div style={{ display: 'flex', gap: '12px', marginTop: '1.5rem' }}>
                    <button className="btn-primary" style={{ flex: 1, background: 'rgba(255,255,255,0.1)', color: '#fff', boxShadow: 'none' }} onClick={() => setGameState('START')}>
                        <Home size={18} style={{ verticalAlign: 'middle', marginRight: '6px' }} />
                        Home
                    </button>
                    <button className="btn-primary" style={{ flex: 2 }} onClick={resetGame}>
                        <RefreshCw size={18} style={{ verticalAlign: 'middle', marginRight: '6px' }} />
                        Play Again
                    </button>
                </div>
            </div>
        </div>
    );
};

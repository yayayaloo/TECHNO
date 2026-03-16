import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || '';
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY || '';

// Mock client if credentials are not provided
const hasCredentials = Boolean(supabaseUrl && supabaseAnonKey);

export const supabase = hasCredentials
    ? createClient(supabaseUrl, supabaseAnonKey)
    : null;

// ----------------------------------------------------------------
// Leaderboard entry shape
// ----------------------------------------------------------------
export interface LeaderboardEntry {
    id: number;
    username: string;
    score: number;
    accuracy: number;
    created_at: string;
}

// ----------------------------------------------------------------
// Mock data used when Supabase is not connected
// ----------------------------------------------------------------
const MOCK_LEADERBOARD: LeaderboardEntry[] = [
    { id: 1, username: 'ShadowX', score: 112, accuracy: 89, created_at: '2026-03-01T10:00:00Z' },
    { id: 2, username: 'NeonByte', score: 98, accuracy: 82, created_at: '2026-03-02T11:30:00Z' },
    { id: 3, username: 'PixelSnipe', score: 85, accuracy: 76, created_at: '2026-03-03T09:15:00Z' },
    { id: 4, username: 'ZeroPing', score: 74, accuracy: 91, created_at: '2026-03-04T14:45:00Z' },
    { id: 5, username: 'AceShot', score: 67, accuracy: 70, created_at: '2026-03-05T16:20:00Z' },
    { id: 6, username: 'GhostAim', score: 55, accuracy: 65, created_at: '2026-03-06T08:10:00Z' },
    { id: 7, username: 'TurboFlick', score: 48, accuracy: 60, created_at: '2026-03-07T12:00:00Z' },
    { id: 8, username: 'VortexPro', score: 39, accuracy: 55, created_at: '2026-03-07T13:30:00Z' },
    { id: 9, username: 'LunarHit', score: 28, accuracy: 50, created_at: '2026-03-08T07:45:00Z' },
    { id: 10, username: 'NovaStrike', score: 15, accuracy: 42, created_at: '2026-03-08T18:00:00Z' },
];

// Mutable copy so mock inserts persist within the session
let mockData = [...MOCK_LEADERBOARD];

// ----------------------------------------------------------------
// Insert a score
// ----------------------------------------------------------------
export async function syncScore(username: string, score: number, accuracy: number) {
    if (!supabase) {
        console.log('[Mock Supabase] Score synced:', { username, score, accuracy });
        const newEntry: LeaderboardEntry = {
            id: Date.now(),
            username,
            score,
            accuracy,
            created_at: new Date().toISOString(),
        };
        mockData.push(newEntry);
        mockData.sort((a, b) => b.score - a.score);
        return { success: true, mocked: true };
    }

    try {
        const { data, error } = await supabase
            .from('leaderboard')
            .insert([
                { username, score, accuracy, created_at: new Date().toISOString() }
            ]);

        if (error) throw error;
        return { success: true, data };
    } catch (error) {
        console.error('Error syncing score:', error);
        return { success: false, error };
    }
}

// ----------------------------------------------------------------
// Fetch top 10 scores
// ----------------------------------------------------------------
export async function fetchLeaderboard(): Promise<LeaderboardEntry[]> {
    if (!supabase) {
        console.log('[Mock Supabase] Fetching leaderboard');
        // Simulate network delay
        await new Promise((r) => setTimeout(r, 400));
        return mockData.slice(0, 10);
    }

    try {
        const { data, error } = await supabase
            .from('leaderboard')
            .select('*')
            .order('score', { ascending: false })
            .limit(10);

        if (error) throw error;
        return (data as LeaderboardEntry[]) || [];
    } catch (error) {
        console.error('Error fetching leaderboard:', error);
        return [];
    }
}

import { createClient, SupabaseClient, RealtimeChannel } from '@supabase/supabase-js';
import { AvatarConfig } from '../components/AvatarSystem';

export interface PlayerRecord {
  id: string;
  name: string;
  avatar: AvatarConfig;
  score: number;
  lastRoundPoints: number;
  correctCount: number;
  totalCorrectTimeSeconds: number;
  totalAnswered: number;
  previousRank: number;
  currentRank: number;
  isBot?: boolean;
  lastUpdated?: number;
}

export interface RoomControlMessage {
  type: 'ROOM_STATE' | 'PLAYER_UPDATE' | 'RESET_ROOM' | 'REQUEST_SYNC';
  roomCode: string;
  hostLockMode?: boolean;
  activeQuestionIndex?: number;
  presetId?: string;
  player?: PlayerRecord;
}

interface SupabasePlayerRow {
  room_code: string;
  player_id: string;
  name: string;
  avatar: AvatarConfig;
  score: number;
  last_round_points: number;
  correct_count: number;
  total_correct_time_seconds: number;
  total_answered: number;
  updated_at?: string;
}

/**
 * Fórmula oficial do Prompt Mestre:
 * Pontos = 1000 * (1 - TempoDecorrido / (2 * TempoTotal))
 * Apenas respostas corretas concedem pontos.
 */
export function calculateQuestionScore(
  isCorrect: boolean,
  elapsedSeconds: number,
  totalSeconds: number
): number {
  if (!isCorrect) return 0;
  const clampedElapsed = Math.max(0, Math.min(elapsedSeconds, totalSeconds));
  const raw = 1000 * (1 - clampedElapsed / (2 * totalSeconds));
  return Math.round(Math.max(500, Math.min(1000, raw)));
}

/**
 * Ordena os participantes conforme critério de desempate:
 * 1. Maior pontuação total (score)
 * 2. Menor tempo acumulado total nas respostas corretas (totalCorrectTimeSeconds)
 */
export function sortAndRankPlayers(
  players: PlayerRecord[],
  prevRankMap?: Record<string, number>
): PlayerRecord[] {
  const sorted = [...players].sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    if (a.totalCorrectTimeSeconds !== b.totalCorrectTimeSeconds) {
      return a.totalCorrectTimeSeconds - b.totalCorrectTimeSeconds;
    }
    return a.name.localeCompare(b.name);
  });

  return sorted.map((p, idx) => {
    const newRank = idx + 1;
    const oldRank = prevRankMap?.[p.id] ?? (p.currentRank || newRank);
    return {
      ...p,
      previousRank: oldRank,
      currentRank: newRank,
    };
  });
}

export class RealtimeQuizStore {
  private roomCode: string;
  private bc: BroadcastChannel | null = null;
  private supabase: SupabaseClient | null = null;
  private supaChannel: RealtimeChannel | null = null;
  private listeners: Array<() => void> = [];
  private localPlayer: PlayerRecord | null = null;

  constructor(roomCode = 'CLUBE2026') {
    this.roomCode = roomCode.toUpperCase();
    this.initChannels();
  }

  private getStorageKey(): string {
    return `clube_livro_room_${this.roomCode}`;
  }

  private mapRowToPlayer(row: SupabasePlayerRow): PlayerRecord {
    return {
      id: row.player_id,
      name: row.name,
      avatar: row.avatar,
      score: Number(row.score) || 0,
      lastRoundPoints: Number(row.last_round_points) || 0,
      correctCount: Number(row.correct_count) || 0,
      totalCorrectTimeSeconds: Number(row.total_correct_time_seconds) || 0,
      totalAnswered: Number(row.total_answered) || 0,
      previousRank: 1,
      currentRank: 1,
      lastUpdated: row.updated_at ? new Date(row.updated_at).getTime() : Date.now(),
    };
  }

  private initChannels() {
    if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
      this.bc = new BroadcastChannel(`clube_livro_channel_${this.roomCode}`);
      this.bc.onmessage = (ev) => {
        this.handleIncomingMessage(ev.data);
      };
    }

    const supaUrl =
      import.meta.env.VITE_SUPABASE_URL || localStorage.getItem('quiz_supabase_url') || '';
    const supaKey =
      import.meta.env.VITE_SUPABASE_ANON_KEY ||
      import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
      localStorage.getItem('quiz_supabase_key') ||
      '';

    if (supaUrl && supaKey) {
      try {
        if (!this.supabase) {
          this.supabase = createClient(supaUrl, supaKey);
        }

        this.supaChannel = this.supabase.channel(`room:${this.roomCode}`, {
          config: { broadcast: { self: false } },
        });

        this.supaChannel
          .on('broadcast', { event: 'quiz-event' }, (payload) => {
            if (payload.payload) {
              this.handleIncomingMessage(payload.payload as RoomControlMessage);
            }
          })
          .on(
            'postgres_changes',
            {
              event: '*',
              schema: 'public',
              table: 'quiz_players',
              filter: `room_code=eq.${this.roomCode}`,
            },
            (payload) => {
              if (payload.eventType === 'DELETE') {
                this.syncFromCloud();
              } else if (payload.new) {
                const mapped = this.mapRowToPlayer(payload.new as SupabasePlayerRow);
                this.savePlayerDirectly(mapped);
                this.notify();
              }
            }
          )
          .subscribe((status) => {
            if (status === 'SUBSCRIBED') {
              this.syncFromCloud();
              this.broadcast({
                type: 'REQUEST_SYNC',
                roomCode: this.roomCode,
              });
            }
          });
      } catch (e) {
        console.warn('Supabase Realtime não inicializado:', e);
      }
    }
  }

  public isSupabaseConnected(): boolean {
    return Boolean(this.supabase);
  }

  public isEnvConfigured(): boolean {
    return Boolean(
      import.meta.env.VITE_SUPABASE_URL &&
        (import.meta.env.VITE_SUPABASE_ANON_KEY || import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY)
    );
  }

  public setRoomCode(newCode: string) {
    const cleaned = newCode.trim().toUpperCase() || 'CLUBE2026';
    if (cleaned === this.roomCode) return;
    if (this.bc) this.bc.close();
    if (this.supaChannel) this.supaChannel.unsubscribe();
    this.roomCode = cleaned;
    this.initChannels();
    this.notify();
  }

  public getRoomCode(): string {
    return this.roomCode;
  }

  public async syncFromCloud(): Promise<void> {
    if (!this.supabase) return;
    try {
      const { data, error } = await this.supabase
        .from('quiz_players')
        .select('*')
        .eq('room_code', this.roomCode);

      if (error || !data) return;

      const current = this.getPlayers();
      const prevRankMap: Record<string, number> = {};
      current.forEach((p) => {
        prevRankMap[p.id] = p.currentRank;
      });

      const mergedMap = new Map<string, PlayerRecord>();
      (data as SupabasePlayerRow[]).forEach((row) => {
        const mapped = this.mapRowToPlayer(row);
        mergedMap.set(mapped.id, mapped);
      });

      const ranked = sortAndRankPlayers(Array.from(mergedMap.values()), prevRankMap);
      localStorage.setItem(this.getStorageKey(), JSON.stringify(ranked));
      this.notify();
    } catch {
      // Fallback silencioso caso a tabela ainda não tenha sido criada (usa Broadcast)
    }
  }

  private handleIncomingMessage(msg: RoomControlMessage) {
    if (!msg || msg.roomCode !== this.roomCode) return;
    if (msg.type === 'PLAYER_UPDATE' && msg.player) {
      this.savePlayerDirectly(msg.player);
      this.notify();
    } else if (msg.type === 'RESET_ROOM') {
      this.localPlayer = null;
      localStorage.removeItem(this.getStorageKey());
      this.notify();
    } else if (msg.type === 'REQUEST_SYNC' && this.localPlayer) {
      this.broadcast({
        type: 'PLAYER_UPDATE',
        roomCode: this.roomCode,
        player: this.localPlayer,
      });
    }
  }

  private broadcast(msg: RoomControlMessage) {
    if (this.bc) {
      this.bc.postMessage(msg);
    }
    if (this.supaChannel) {
      this.supaChannel.send({
        type: 'broadcast',
        event: 'quiz-event',
        payload: msg,
      });
    }
  }

  public subscribe(cb: () => void) {
    this.listeners.push(cb);
    return () => {
      this.listeners = this.listeners.filter((l) => l !== cb);
    };
  }

  private notify() {
    this.listeners.forEach((cb) => cb());
  }

  public getPlayers(): PlayerRecord[] {
    const raw = localStorage.getItem(this.getStorageKey());
    let stored: PlayerRecord[] = [];
    if (raw) {
      try {
        stored = JSON.parse(raw);
      } catch {
        stored = [];
      }
    }

    // Garante que apenas participantes reais apareçam no placar (remove bots antigos em cache)
    const realPlayers = stored.filter((p) => !p.isBot);
    if (realPlayers.length !== stored.length) {
      localStorage.setItem(this.getStorageKey(), JSON.stringify(realPlayers));
    }

    return sortAndRankPlayers(realPlayers);
  }

  private savePlayerDirectly(player: PlayerRecord) {
    const current = this.getPlayers();
    const prevRankMap: Record<string, number> = {};
    current.forEach((p) => {
      prevRankMap[p.id] = p.currentRank;
    });

    const idx = current.findIndex((p) => p.id === player.id);
    if (idx >= 0) {
      current[idx] = { ...player, lastUpdated: Date.now() };
    } else {
      current.push({ ...player, lastUpdated: Date.now() });
    }

    const ranked = sortAndRankPlayers(current, prevRankMap);
    localStorage.setItem(this.getStorageKey(), JSON.stringify(ranked));
  }

  public upsertPlayer(player: PlayerRecord) {
    this.localPlayer = player;
    this.savePlayerDirectly(player);
    this.broadcast({
      type: 'PLAYER_UPDATE',
      roomCode: this.roomCode,
      player,
    });
    this.notify();

    if (this.supabase) {
      const row: SupabasePlayerRow = {
        room_code: this.roomCode,
        player_id: player.id,
        name: player.name,
        avatar: player.avatar,
        score: player.score,
        last_round_points: player.lastRoundPoints,
        correct_count: player.correctCount,
        total_correct_time_seconds: player.totalCorrectTimeSeconds,
        total_answered: player.totalAnswered,
        updated_at: new Date().toISOString(),
      };

      this.supabase
        .from('quiz_players')
        .upsert(row, { onConflict: 'room_code,player_id' })
        .then(() => {
          // Persistido no banco em nuvem com sucesso
        });
    }
  }

  public resetRoom() {
    this.localPlayer = null;
    localStorage.removeItem(this.getStorageKey());
    this.broadcast({
      type: 'RESET_ROOM',
      roomCode: this.roomCode,
    });
    this.notify();

    if (this.supabase) {
      this.supabase
        .from('quiz_players')
        .delete()
        .eq('room_code', this.roomCode)
        .then(() => {
          // Sala limpa na nuvem
        });
    }
  }
}

export const quizStore = new RealtimeQuizStore('CLUBE2026');

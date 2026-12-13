/**
 * Çevrimiçi hesap (Supabase) sözleşmesi. Supabase istemcisi yalnızca ana süreçte çalışır;
 * arayüz bu tiplerle `api().cloud` üzerinden konuşur. Oturum, açık yerel profile bağlıdır
 * (her profilin kendi çevrimiçi hesabı olabilir; misafirde çevrimiçi hesap yoktur).
 * Ayrıntı: docs/ONLINE.md
 */
import type { GameAction, GameRow } from './liveGame'
import type { BackupCounts } from './api'
import type { ChatEntry, FeedbackInput, QuickChatId, ReportReason } from './community'

export const USERNAME_RE = /^[A-Za-z0-9_]{3,20}$/
export const CLOUD_PASSWORD_MIN = 8
/** Supabase e-posta kodu uzunluğu panelden 6–10 hane ayarlanabilir (yeni projelerde 8 olabilir). */
export const OTP_RE = /^\d{6,10}$/

export interface CloudUser {
  id: string
  email: string
  username: string
  /** Misafir (Supabase anonim) hesabı: e-postası yok, yalnızca bu tarayıcıda yaşar */
  guest?: boolean
}

export type CloudStatus =
  /** Bu profil için çevrimiçi hesap açık */
  | { state: 'signedIn'; user: CloudUser }
  | { state: 'signedOut' }
  /** Misafir oturumu ya da profil seçilmedi */
  | { state: 'noProfile' }
  /** Çevrimdışı mod (HAMLE_FORCE_OFFLINE) ya da yapılandırma yok */
  | { state: 'disabled' }

export type CloudError =
  | 'network'
  | 'server'
  | 'emailSend'
  | 'invalidEmail'
  | 'username'
  | 'usernameTaken'
  | 'emailTaken'
  | 'weakPassword'
  | 'invalidCredentials'
  | 'emailNotConfirmed'
  | 'codeInvalid'
  | 'rateLimit'
  | 'noProfile'
  | 'disabled'
  | 'notSignedIn'
  | 'guestDisabled'
  // canlı oyun
  | 'badCode'
  | 'ownGame'
  | 'notFound'
  | 'stale'
  | 'illegal'
  | 'notYourTurn'
  | 'notActive'
  | 'gameError'
  // hazır sohbet, bildirim, geri bildirim, bulut yedeği
  | 'chatClosed'
  | 'chatTooFast'
  | 'alreadyReported'
  | 'tooLarge'
  | 'guestNoBackup'
  | 'backupFormat'
  // rövanş / arkadaşlar
  | 'guest'
  | 'notFriend'
  | 'tooLate'
  | 'declined'
  | 'noOffer'
  | 'unknown'

export type CloudResult<T = void> = { ok: true; value: T } | { ok: false; error: CloudError }

export interface LivePlayer {
  id: string
  username: string
  /** profil görünümü (hazır seçenekler; `@shared/profileStyle`) */
  avatarColor?: string | null
  flair?: string | null
}

/** Uygulamanın gördüğü canlı oyun: `games` satırı + oyuncu adları + sunucu saatine göre düzeltme. */
export type RatingCategory = 'bullet' | 'blitz' | 'rapid'

export interface LiveGame extends GameRow {
  invite_code: string | null
  category: RatingCategory
  /** dereceli mi (eşleşmeyle açılan oyunlar dereceli, davetler değil) */
  rated: boolean
  /** oyun başındaki puanlar ve bitince değişim (yalnızca dereceli) */
  white_rating: number | null
  black_rating: number | null
  white_delta: number | null
  black_delta: number | null
  /** rövanş: isteyen renk, 'no' = reddedildi; açılınca yeni oyunun kimliği */
  rematch_offer?: 'w' | 'b' | 'no' | null
  rematch_id?: string | null
  /** arkadaşa meydan okuma: davet edilen oyuncu */
  challenged_id?: string | null
  white: LivePlayer | null
  black: LivePlayer | null
  /** hazır sohbet mesajları (yalnızca kimlikler; her istemci kendi dilinde gösterir) */
  chat?: ChatEntry[]
  /** yerel saat − sunucu saati (ms, yaklaşık); saat gösteriminde kullanılır */
  clockSkewMs: number
  /** her güncellemede bir artan sürüm (1.3.3); gecikmiş cevaplar bununla ayıklanır */
  rev?: number | null
}

export type LiveColorChoice = 'w' | 'b' | 'random'

export interface OnlineRating {
  rating: number
  rd: number
  games: number
}

/** Çevrimiçi oyuncu profili: puanlar ve son biten oyunlar */
export interface OnlineProfile {
  id: string
  username: string
  createdAt: string
  /** Misafir hesabı: oyunları puansızdır, ilerlemesi tutulmaz */
  guest?: boolean
  ratings: Record<RatingCategory, OnlineRating>
  recent: LiveGame[]
  /** profil görünümü */
  avatarColor?: string | null
  flair?: string | null
  /** puan geçmişi: dereceli oyunların bitişindeki puan (eskiden yeniye) */
  history?: Record<RatingCategory, RatingHistoryPoint[]>
}

export interface RatingHistoryPoint {
  /** oyunun bitiş anı (ms) */
  t: number
  rating: number
}

/** Arkadaş listesindeki kişi */
export interface Friend {
  id: string
  username: string
  /** şu anda PawnUp açık mı (Realtime Presence) */
  online: boolean
  /** oynadığı canlı oyun (Presence; izlenebilir) */
  gameId?: string | null
  /** en son görülme (ms); yalnızca arkadaşlar görür */
  lastSeen?: number | null
  avatarColor?: string | null
  flair?: string | null
}

export interface FriendsState {
  friends: Friend[]
  /** bana gelen istekler */
  incoming: Friend[]
  /** benim gönderdiğim, bekleyen istekler */
  outgoing: Friend[]
}

export type FriendRequestResult = 'sent' | 'accepted' | 'already' | 'notFound' | 'self' | 'guest'

export type LeaderboardPeriod = 'all' | 'week'

export interface LeaderRow {
  rank: number
  userId: string
  username: string
  rating: number
  /** genel: toplam dereceli oyun; haftalık: bu haftaki oyun */
  games: number
  /** son 7 günde puan kazancı */
  gain: number
}

/** Haftalık ligde bir satır (`league_standings`) */
export interface LeagueRow {
  rank: number
  userId: string
  username: string
  points: number
  wins: number
  draws: number
  losses: number
  games: number
  me: boolean
}

export interface LeagueState {
  /** haftanın ilk günü (YYYY-MM-DD) */
  week: string
  /** 0..5 (`LEAGUE_TIERS`) */
  tier: number
  group: number
  endsAt: number
  rows: LeagueRow[]
  /** geçen haftanın sonucum (varsa) */
  last: { week: string; tier: number; rank: number; points: number; nextTier: number } | null
}

export interface LiveApi {
  /** Davet oluşturur: arkadaşına verilecek 6 karakterlik kod */
  create(tc: string, color: LiveColorChoice): Promise<CloudResult<{ gameId: string; code: string }>>
  join(code: string): Promise<CloudResult<{ gameId: string }>>
  cancel(gameId: string): Promise<CloudResult>
  act(gameId: string, action: GameAction): Promise<CloudResult<LiveGame>>
  get(gameId: string): Promise<CloudResult<LiveGame>>
  /** Bekleyen ve süren oyunlarım (yeniden bağlanmak için) */
  mine(): Promise<CloudResult<LiveGame[]>>
  /** Oyunun canlı güncellemelerini dinlemeye başla / bırak (`onGame` olayı gelir) */
  watch(gameId: string): Promise<void>
  unwatch(gameId: string): Promise<void>
  /** Ana süreçten gelen güncellemeler; dönen fonksiyon aboneliği kaldırır */
  onGame(cb: (game: LiveGame) => void): () => void
  /** Dereceli eşleşme: kuyruğa girer / kuyrukta "buradayım" der. Eşleşince oyun kimliği döner. Uygulama 2 sn'de bir çağırır. */
  seek(tc: string): Promise<CloudResult<{ gameId: string | null }>>
  unseek(): Promise<void>
  /** Oyuncu profili (kimlik verilmezse kendi profilim) */
  profile(userId?: string): Promise<CloudResult<OnlineProfile>>
  /** İzlenebilir canlı maçlar (en yeni önce) */
  liveGames(): Promise<CloudResult<LiveGame[]>>
  /** İzlenen oyundaki izleyici sayısı (oyuncular hariç) */
  onViewers(cb: (e: { gameId: string; count: number }) => void): () => void
  /** Rövanş iste (rakip de istemişse yeni oyun açılır ve kimliği döner) */
  rematch(gameId: string): Promise<CloudResult<{ gameId: string | null }>>
  declineRematch(gameId: string): Promise<CloudResult>
  /** Arkadaşa doğrudan meydan okuma (bekleyen oyun; arkadaş kabul edince başlar) */
  challenge(friendId: string, tc: string, color: LiveColorChoice): Promise<CloudResult<{ gameId: string; code: string }>>
  acceptChallenge(gameId: string): Promise<CloudResult<{ gameId: string }>>
  declineChallenge(gameId: string): Promise<CloudResult>
  /** Oyuncu oyun ekranında: "buradayım" (terk kuralı için, 20 sn'de bir) */
  ping(gameId: string): Promise<CloudResult>
  /** Bana gelen meydan okumalar */
  incoming(): Promise<CloudResult<LiveGame[]>>
  friends(): Promise<CloudResult<FriendsState>>
  friendRequest(username: string): Promise<CloudResult<FriendRequestResult>>
  friendRespond(userId: string, accept: boolean): Promise<CloudResult>
  friendRemove(userId: string): Promise<CloudResult>
  /** Liderlik tablosu (ilk 50 + listede değilsem kendi sıram) */
  leaderboard(category: RatingCategory, period: LeaderboardPeriod): Promise<CloudResult<LeaderRow[]>>
  /** Haftalık lig grubum (ilk açılışta lige katılır); misafirde `guest` hatası */
  league(): Promise<CloudResult<LeagueState>>
  /** Profil görünümünü değiştir (hazır renk + unvan; null = varsayılan) */
  setProfileStyle(avatarColor: string | null, flair: string | null): Promise<CloudResult>
  /** Hazır sohbet mesajı gönder (yalnızca oyuncular; serbest yazı yok) */
  chat(gameId: string, msg: QuickChatId): Promise<CloudResult<LiveGame>>
  /** Rakibi bildir; oyun başına bir kez */
  report(gameId: string, reportedId: string, reason: ReportReason, note: string): Promise<CloudResult>
}

/** Buluttaki yedeğin özeti (verinin kendisi değil) */
export interface CloudBackupInfo {
  updatedAt: string
  /** sıkıştırılmamış JSON boyutu */
  bytes: number
  appVersion: string | null
  platform: 'desktop' | 'store' | 'web' | null
  counts: BackupCounts | null
}

export interface CloudBackupApi {
  /** Buluttaki yedeğin özeti; yedek yoksa null */
  info(): Promise<CloudResult<CloudBackupInfo | null>>
  /** Bu cihazdaki ilerlemeyi buluta yazar (öncekinin yerine) */
  upload(): Promise<CloudResult<CloudBackupInfo>>
  /** Buluttaki yedeği bu cihaza yükler (önce yerel güvenlik kopyası alınır); sonra arayüz yeniden yüklenir */
  restore(): Promise<CloudResult<{ games: number }>>
  /** Buluttaki yedeği siler */
  remove(): Promise<CloudResult>
}

export interface CloudApi {
  status(): Promise<CloudStatus>
  /** Kullanıcı adı biçimce geçerli ve boş mu? (ağ hatasında error: 'network') */
  usernameAvailable(username: string): Promise<CloudResult<boolean>>
  /**
   * Kayıt. E-posta doğrulaması açıksa 6 haneli kod gider (`verified: false`, sonra `verifySignup`);
   * Supabase'de doğrulama kapalıysa hesap hemen açılır (`verified: true`, oturum açık).
   */
  /** level: chess.com gibi başlangıç seviyesi (new 400, beginner 800, intermediate 1200, advanced 1600) */
  signUp(email: string, password: string, username: string, lang?: string, level?: string): Promise<CloudResult<{ verified: boolean }>>
  verifySignup(email: string, code: string): Promise<CloudResult<CloudUser>>
  resendSignup(email: string): Promise<CloudResult>
  signIn(email: string, password: string, lang?: string): Promise<CloudResult<CloudUser>>
  /** Misafir olarak (anonim hesap) gir; yalnızca web sürümünde var */
  signInGuest?(lang?: string): Promise<CloudResult<CloudUser>>
  signOut(): Promise<void>
  /** Şifre sıfırlama kodu gönderir (e-posta kayıtlı olmasa da başarılı döner) */
  requestPasswordReset(email: string): Promise<CloudResult>
  /** Kodla giriş yapar ve şifreyi değiştirir */
  resetPassword(email: string, code: string, newPassword: string): Promise<CloudResult<CloudUser>>
  /** Çevrimiçi hesabı ve sunucudaki verileri kalıcı olarak siler (yerel profil kalır), sonra çıkış yapar */
  deleteAccount(): Promise<CloudResult>
  live: LiveApi
  /** İsteğe bağlı bulut yedeği (yalnızca hesaplı kullanıcılar; misafir hesaplarda yok) */
  backup: CloudBackupApi
  /** Uygulama içi geri bildirim (hesapsız da gönderilebilir) */
  feedback(input: FeedbackInput, lang?: string): Promise<CloudResult>
  /** Arena turnuvaları (1.5.0; bkz. supabase/functions/_shared/tournament.ts) */
  tournaments: TournamentApi
}

export interface TournamentInfo {
  id: string
  tc: string
  category: RatingCategory
  startsAt: string
  endsAt: string
  players: number
  /** Ben katıldım mı (ve aktif miyim) */
  joined: boolean
  active: boolean
}

export interface TournamentStanding {
  rank: number
  userId: string
  username: string
  score: number
  games: number
  wins: number
  draws: number
  losses: number
  streak: number
  rating: number
  active: boolean
}

export interface TournamentDetail extends TournamentInfo {
  standings: TournamentStanding[]
  /** Turnuvanın süren oyunları (izlemek için) */
  liveGameIds: string[]
}

export interface TournamentApi {
  /** Süren ve yaklaşan turnuvalar + son bitenler */
  list(): Promise<CloudResult<TournamentInfo[]>>
  get(id: string): Promise<CloudResult<TournamentDetail>>
  join(id: string): Promise<CloudResult>
  leave(id: string): Promise<CloudResult>
  /** Turnuva kuyruğu: eşleşince oyun kimliği (uygulama 2 sn'de bir sorar) */
  seek(id: string): Promise<CloudResult<{ gameId: string | null }>>
  unseek(): Promise<void>
}

export const isValidEmail = (v: string): boolean => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) && v.length <= 254

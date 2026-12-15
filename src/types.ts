export type DeviceStatus = 'online' | 'offline' | 'unknown'

export interface Device {
  id: number
  uuid: string
  version?: number
  name: string
  ip: string
  ipLocation?: string
  status: DeviceStatus
  createdAt?: string
  updatedAt: string
  gameId: number | null
  title?: string
  slogans?: string[]
  pictures?: string[]
  thumbs?: string[]
}

export interface DeviceConfiguration {
  gameId: number | null
  title: string
  slogans: string[]
  pictures: string[]
  thumbs: string[]
}

export type DeviceConfigurationPatch = Partial<Omit<DeviceConfiguration, 'gameId'>> & { gameId?: number }

export interface DeviceImagePreview {
  source: string
  url: string
  expiresAt: number
}

export interface Game {
  id: number
  name: string
  description: string
  category: string
}

export interface Session {
  user: { username: string; role?: 'admin' | 'device_manager' | 'root' | 'manager' } | null
  csrfToken?: string
  token?: { accessToken: string; refreshToken: string; expires: string; refreshExpires: string }
  authMode?: 'jwt' | 'session'
  demo?: boolean
  scanLoginEnabled?: boolean
}

export interface ScanLoginTicket {
  ticketId: string
  qrImage: string
  origin: string
  confirmationCode: string
  expiresAt: string
}

export type ScanLoginStatus = 'pending' | 'scanned' | 'approved' | 'consumed' | 'cancelled' | 'expired'

export interface ScanLoginTicketStatus {
  status: ScanLoginStatus
  expiresAt: string
}

export type DeviceFilterStatus = 'all' | DeviceStatus | 'configured' | 'unconfigured'
export type DeviceSortKey = 'version' | 'name' | 'status' | 'game' | 'ip' | 'createdAt' | 'updatedAt' | 'id'
export type DeviceSortDirection = 'asc' | 'desc'

export interface DeviceFilters {
  search: string
  status: DeviceFilterStatus
  gameId: number | null
}

export interface DeviceSummary {
  total: number
  configured: number
  unconfigured: number
  online: number
  offline: number
  unknown: number
}

export type AccessRole = 'user' | 'manager' | 'root'
export interface AccessUser {
  id: number
  nickname: string
  phone: string
  role: AccessRole
  deviceIds: number[]
}
export interface UserPage {
  items: AccessUser[]
  total: number
  page: number
  pageSize: number
}

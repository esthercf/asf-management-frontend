import { RoleType } from "../enums/roles.enum"

/** What the server returns at login/refresh: who is logged in. The tokens stay in httpOnly cookies */
export interface SessionDto {
  userId: string
  roles: RoleType[]
}

export interface AuthState {
  userId: string | null
  roles: RoleType[]
  displayName: string | null
}


export interface LoginDto {
  email: string
  password: string
}

export interface RefreshTokenDto {
  refreshToken: string
}
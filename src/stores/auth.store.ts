import { defineStore } from 'pinia'
import { AuthState, SessionDto } from '../types/session.types';
import { ALLOWED_MANAGER_ROLES } from '../enums/roles.enum';
import { useSessionApi } from '../composables/useSessionApi';

// Earlier versions kept the tokens here: remove them (they now live only in httpOnly cookies)
localStorage.removeItem('accessToken')
localStorage.removeItem('refreshToken')

/**
 * Only who is logged in and their roles, to choose screens and menus. Not secrets: the server checks
 * every request through the session cookie, whatever is stored here.
 */
export const useAuthStore = defineStore('auth', {
    state: (): AuthState => ({
        userId: localStorage.getItem('userId'),
        roles: JSON.parse(localStorage.getItem('roles') ?? '[]'),
    }),

    getters: {
        isAuthenticated: (s) => !!s.userId,
        isStaff: (s) => s.roles.some(r => ALLOWED_MANAGER_ROLES.includes(r)),
        // Root and Manager both get access to the Management dashboard
        isManager: (s) => s.roles.some(r => ALLOWED_MANAGER_ROLES.includes(r)),
    },

    actions: {
        setSession(session: SessionDto) {
            this.userId = session.userId
            this.roles = session.roles
            localStorage.setItem('userId', session.userId)
            localStorage.setItem('roles', JSON.stringify(session.roles))
        },

        clear() {
            this.userId = null
            this.roles = []
            localStorage.removeItem('userId')
            localStorage.removeItem('roles')
        },

        async refresh() {
            const api = useSessionApi()
            try {
                this.setSession(await api.refresh())
            } catch {
                this.clear()
                throw new Error('Session expired')
            }
        }
    }
})
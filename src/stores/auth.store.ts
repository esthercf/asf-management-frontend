import { defineStore } from 'pinia'
import { AuthState, SessionDto } from '../types/session.types';
import { ALLOWED_MANAGER_ROLES } from '../enums/roles.enum';
import { useSessionApi } from '../composables/useSessionApi';
import { useManagerUserApi } from '../composables/useManagerUserApi';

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
        // Personal data: kept in memory only, never in localStorage
        displayName: null,
    }),

    getters: {
        isAuthenticated: (s) => !!s.userId,
        isStaff: (s) => s.roles.some(r => ALLOWED_MANAGER_ROLES.includes(r)),
        // Root and Manager both get access to the Management dashboard
        isManager: (s) => s.roles.some(r => ALLOWED_MANAGER_ROLES.includes(r)),
                // Up to two letters for the round avatar, e.g. "Esther Casañ Ferrando" → "EC"
        initials: (s) => (s.displayName ?? '')
            .split(/\s+/)
            .filter(Boolean)
            .slice(0, 2)
            .map(word => word[0].toUpperCase())
            .join(''),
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
            this.displayName = null
            localStorage.removeItem('userId')
            localStorage.removeItem('roles')
        },
        /** Loads the logged-in person's name once, for the sidebar */
        async loadDisplayName() {
            const id = this.userId
            if (!id || this.displayName) return
            try {
                const user = await useManagerUserApi().getUser(id)
                // Only keep it if the same person is still logged in (no logout or new login meanwhile)
                if (this.userId === id) {
                    this.displayName = `${user.firstnames} ${user.surnames}`.trim()
                }
            } catch {
                // Not essential: the sidebar simply shows no name
            }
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
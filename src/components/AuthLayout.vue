<template>
    <!-- Shared frame of the login, forgot-password and reset-password pages: change the look here, once -->
    <div class="login-page">
        <div class="login-card">
            <a href="https://www.andorrasaxfest.com/" target="_blank" rel="noopener" class="login-logo"
                :title="t('common.visitOfficialSite')">
                <img :src="logoUrl" alt="Andorra Sax Fest" class="logo-image" />
                <div>
                    <div class="logo-name">{{ t('manager.panel') }}</div>
                    <div class="logo-tagline">{{ t('manager.loginTagline') }}</div>
                </div>
            </a>

            <slot />
        </div>

        <div class="login-art">
            <div class="art-logo-wrap">
                <img :src="logoWordmarkUrl" alt="Andorra Sax Fest XIV" class="art-logo" />
            </div>
            <div class="art-text">
                <p class="art-quote">"{{ t('auth.login.artQuote') }}"</p>
                <p class="art-rooms">{{ t('auth.login.artAttribution') }}</p>
            </div>
        </div>
    </div>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import logoUrl from '../assets/logo.jpg'
import logoWordmarkUrl from '../assets/Andorra-SaxFest-2027.png'

const { t } = useI18n()
</script>

<style scoped>
.login-page {
    min-height: 100vh;
    display: grid;
    grid-template-columns: 480px 1fr;
}

.login-card {
    background: var(--white);
    padding: 3rem 3.5rem;
    display: flex;
    flex-direction: column;
    justify-content: center;
    border-right: 1.5px solid var(--border);
}

.login-logo {
    display: flex;
    align-items: center;
    gap: .9rem;
    margin-bottom: 3rem;
    transition: var(--transition);
}

.login-logo:hover {
    opacity: .85;
}

.login-logo .logo-image {
    width: 52px;
    height: 52px;
    object-fit: cover;
    border-radius: var(--radius-md);
    flex-shrink: 0;
}

.logo-name {
    font-family: var(--font-display);
    font-size: 1.3rem;
}

.logo-tagline {
    font-size: .72rem;
    color: var(--muted);
    font-weight: 700;
    letter-spacing: .05em;
    text-transform: uppercase;
}

/* What every page puts in the card (the heading, the line under it, the error box) */
:slotted(.login-heading) {
    font-family: var(--font-display);
    font-size: 2.4rem;
    margin-bottom: .3rem;
}

:slotted(.login-sub) {
    color: var(--muted);
    font-weight: 600;
    margin-bottom: 2rem;
}

:slotted(.error-banner) {
    background: var(--red-light);
    border: 1.5px solid var(--red);
    color: var(--red);
    border-radius: var(--radius-sm);
    padding: .7rem 1rem;
    font-size: .85rem;
    font-weight: 700;
    margin-bottom: 1rem;
}

/* ── Art panel ─────── */
.login-art {
    position: relative;
    background: var(--navy-deep);
    overflow: hidden;
    display: flex;
    align-items: flex-end;
    padding: 3rem;
}

.art-logo-wrap {
    position: absolute;
    top: 50%;
    left: 50%;
    transform: translate(-50%, -50%);
    max-width: 60%;
}

.art-logo {
    display: block;
    width: 80%;
    max-width: 480px;
    height: auto;
}

.art-text {
    position: relative;
    z-index: 1;
}

.art-quote {
    font-family: var(--font-display);
    font-size: 1.8rem;
    color: var(--white);
    font-style: italic;
    line-height: 1.3;
    max-width: 420px;
}

.art-rooms {
    margin-top: .75rem;
    font-size: .85rem;
    color: rgba(255, 255, 255, .6);
    font-weight: 700;
}

@media (max-width: 768px) {
    .login-page {
        grid-template-columns: 1fr;
    }

    .login-art {
        display: none;
    }

    .login-card {
        padding: 2rem 1.5rem;
    }
}
</style>
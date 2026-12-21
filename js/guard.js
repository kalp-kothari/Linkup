import { supabase } from './supabase.js';

// Resolve redirect targets relative to this file so routes work on both root hosting (Vercel/Live Server)
// and subpath hosting (e.g. GitHub Pages /Linkup/).
const AUTH_URL = new URL('../pages/auth.html', import.meta.url).href;
const ONBOARDING_URL = new URL('../pages/onboarding.html', import.meta.url).href;
const DISCOVER_URL = new URL('../pages/discover.html', import.meta.url).href;

let guardPromise = null;

function getPageContext() {
  const pathname = window.location.pathname;
  const isPagesRoute = pathname.includes('/pages/');
  const slug = (pathname.split('/').filter(Boolean).pop() || 'index').replace(/\.html$/, '');

  return {
    isLanding: !isPagesRoute,
    isAuth: isPagesRoute && slug === 'auth',
    isOnboarding: isPagesRoute && slug === 'onboarding',
  };
}

async function checkAuth() {
  const { isLanding, isAuth, isOnboarding } = getPageContext();

  const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
  if (sessionError) {
    console.error('[guard] Failed to read session:', sessionError.message);
  }

  const session = sessionData?.session ?? null;

  // Logged-out users on protected pages are sent to auth; auth/landing stay accessible.
  if (!session) {
    if (!isAuth && !isLanding) {
      window.location.replace(AUTH_URL);
    }
    return null;
  }

  const { data: profile, error: profileError } = await supabase
    .from('profiles')
    .select('id, onboarded')
    .eq('id', session.user.id)
    .maybeSingle();

  if (profileError) {
    console.error('[guard] Failed to fetch profile:', profileError.message);
    return { session, user: session.user, profile: null };
  }

  const isOnboarded = Boolean(profile?.onboarded);

  if (!isOnboarded) {
    if (!isOnboarding) {
      window.location.replace(ONBOARDING_URL);
    }
    return { session, user: session.user, profile: profile ?? null };
  }

  // Onboarded users visiting landing, auth, or onboarding skip straight to Discover.
  if (isLanding || isAuth || isOnboarding) {
    window.location.replace(DISCOVER_URL);
  }

  return { session, user: session.user, profile };
}

/**
 * Ensures the user is authenticated and onboarded before accessing protected pages.
 * Runs automatically when guard.js is imported and caches the check per page load.
 * @returns {Promise<{ session: object, user: object, profile: object | null } | null>}
 */
export function requireAuth() {
  if (!guardPromise) {
    guardPromise = checkAuth();
  }
  return guardPromise;
}

requireAuth();

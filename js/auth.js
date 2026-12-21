import { supabase } from './supabase.js';

// T5 & T6: Auth page UI, tab switching, password visibility, inline validation,
// Supabase email sign-up / log in, routing, and exported logout().

const ONBOARDING_URL = new URL('../pages/onboarding.html', import.meta.url).href;
const DISCOVER_URL = new URL('../pages/discover.html', import.meta.url).href;

const tabLogin = document.getElementById('tab-login');
const tabSignup = document.getElementById('tab-signup');
const loginForm = document.getElementById('login-form');
const signupForm = document.getElementById('signup-form');
const authHeading = document.getElementById('auth-heading');
const authSubheading = document.getElementById('auth-subheading');
const authSwitchText = document.getElementById('auth-switch-text');
const authSwitchBtn = document.getElementById('auth-switch-btn');

let activeTab = 'login';

function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function setFieldError(inputId, message) {
  const input = document.getElementById(inputId);
  const errorEl = document.getElementById(`${inputId}-error`);

  if (errorEl) errorEl.textContent = message;

  if (input) {
    input.classList.toggle('is-invalid', Boolean(message));
    input.setAttribute('aria-invalid', message ? 'true' : 'false');
  }
}

function setText(id, message) {
  const el = document.getElementById(id);
  if (el) el.textContent = message;
}

function clearAllMessages() {
  document.querySelectorAll('.field-error, .form-error, .form-success')
    .forEach((el) => {
      el.textContent = '';
    });

  document.querySelectorAll('.auth-form .input').forEach((input) => {
    input.classList.remove('is-invalid');
    input.removeAttribute('aria-invalid');
  });
}

function setButtonLoading(btnId, isLoading, loadingText, defaultText) {
  const btn = document.getElementById(btnId);
  if (!btn) return;
  btn.disabled = isLoading;
  btn.textContent = isLoading ? loadingText : defaultText;
}

function friendlyAuthError(error) {
  const msg = (error?.message || '').toLowerCase();

  if (msg.includes('invalid login credentials')) {
    return 'Wrong email or password.';
  }
  if (msg.includes('already registered') || msg.includes('already exists')) {
    return 'Email already registered. Try logging in instead.';
  }
  if (msg.includes('password should be at least')) {
    return 'Password must be at least 6 characters.';
  }
  if (msg.includes('email not confirmed')) {
    return 'Please confirm your email first, then log in.';
  }
  if (msg.includes('invalid email') || msg.includes('unable to validate email')) {
    return 'Please enter a valid email address.';
  }
  if (msg.includes('rate limit') || msg.includes('too many requests')) {
    return 'Too many attempts. Please wait a minute and try again.';
  }

  return error?.message || 'Something went wrong. Please try again.';
}

async function routeAfterAuth(userId) {
  const { data: profile, error } = await supabase
    .from('profiles')
    .select('onboarded')
    .eq('id', userId)
    .maybeSingle();

  if (error) {
    console.error('[auth] Could not load profile:', error.message);
  }

  if (!profile?.onboarded) {
    window.location.replace(ONBOARDING_URL);
  } else {
    window.location.replace(DISCOVER_URL);
  }
}

function switchTab(target) {
  if (!tabLogin || !tabSignup || !loginForm || !signupForm) return;

  activeTab = target;
  const showingLogin = target === 'login';

  tabLogin.classList.toggle('active', showingLogin);
  tabLogin.setAttribute('aria-selected', String(showingLogin));

  tabSignup.classList.toggle('active', !showingLogin);
  tabSignup.setAttribute('aria-selected', String(!showingLogin));

  loginForm.hidden = !showingLogin;
  signupForm.hidden = showingLogin;

  if (authHeading) {
    authHeading.textContent = showingLogin
      ? 'Welcome back'
      : 'Create your account';
  }

  if (authSubheading) {
    authSubheading.textContent = showingLogin
      ? 'Log in to check your messages and friend requests.'
      : 'Takes a minute. Set up your hobbies and start connecting.';
  }

  if (authSwitchText && authSwitchBtn) {
    authSwitchText.textContent = showingLogin
      ? 'New to Linkup?'
      : 'Already have an account?';

    authSwitchBtn.textContent = showingLogin
      ? 'Create an account'
      : 'Log in';
  }

  document.title = showingLogin
    ? 'Log in — Linkup'
    : 'Sign up — Linkup';

  clearAllMessages();
}

// Tabs and bottom switch link
if (tabLogin && tabSignup) {
  tabLogin.addEventListener('click', () => switchTab('login'));
  tabSignup.addEventListener('click', () => switchTab('signup'));
}

if (authSwitchBtn) {
  authSwitchBtn.addEventListener('click', () => {
    switchTab(activeTab === 'login' ? 'signup' : 'login');
  });
}

// Show / Hide password toggle
document.querySelectorAll('.toggle-password').forEach((btn) => {
  btn.addEventListener('click', () => {
    const input = document.getElementById(btn.dataset.target);
    if (!input) return;

    const show = input.type === 'password';

    input.type = show ? 'text' : 'password';
    btn.classList.toggle('is-visible', show);
    btn.setAttribute('aria-label', show ? 'Hide password' : 'Show password');
    btn.setAttribute('aria-pressed', String(show));
  });
});

// Clear field error immediately as user types
document.querySelectorAll('.auth-form .input').forEach((input) => {
  input.addEventListener('input', () => {
    setFieldError(input.id, '');
  });
});

// Log in validation & Supabase auth
if (loginForm) {
  loginForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    clearAllMessages();

    const email = document.getElementById('login-email').value.trim();
    const password = document.getElementById('login-password').value;

    let valid = true;

    if (!isValidEmail(email)) {
      setFieldError('login-email', 'Please enter a valid email address.');
      valid = false;
    }

    if (password.length < 6) {
      setFieldError(
        'login-password',
        'Password must be at least 6 characters.'
      );
      valid = false;
    }

    if (!valid) return;

    setButtonLoading('login-submit-btn', true, 'Logging in...', 'Log in');
    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (error) {
        setText('login-form-error', friendlyAuthError(error));
        setButtonLoading('login-submit-btn', false, 'Logging in...', 'Log in');
        return;
      }

      await routeAfterAuth(data.user.id);
    } catch (err) {
      setText('login-form-error', friendlyAuthError(err));
      setButtonLoading('login-submit-btn', false, 'Logging in...', 'Log in');
    }
  });
}

// Sign up validation & Supabase auth
if (signupForm) {
  signupForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    clearAllMessages();

    const fullName = document.getElementById('signup-name').value.trim();
    const email = document.getElementById('signup-email').value.trim();
    const password = document.getElementById('signup-password').value;

    let valid = true;

    if (!fullName) {
      setFieldError('signup-name', 'Please enter your full name.');
      valid = false;
    }

    if (!isValidEmail(email)) {
      setFieldError('signup-email', 'Please enter a valid email address.');
      valid = false;
    }

    if (password.length < 6) {
      setFieldError(
        'signup-password',
        'Password must be at least 6 characters.'
      );
      valid = false;
    }

    if (!valid) return;

    setButtonLoading('signup-submit-btn', true, 'Creating account...', 'Create account');
    try {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: { full_name: fullName },
        },
      });

      if (error) {
        setText('signup-form-error', friendlyAuthError(error));
        setButtonLoading('signup-submit-btn', false, 'Creating account...', 'Create account');
        return;
      }

      // Supabase returns an empty identities array for duplicate emails if email confirmation is ON.
      if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
        setText('signup-form-error', 'Email already registered. Try logging in instead.');
        setButtonLoading('signup-submit-btn', false, 'Creating account...', 'Create account');
        return;
      }

      // If email confirmation is still ON, there is no active session yet.
      if (!data.session) {
        setText(
          'signup-form-success',
          'Account created! Check your email to confirm, then log in.'
        );
        setButtonLoading('signup-submit-btn', false, 'Creating account...', 'Create account');
        return;
      }

      // Also save full_name to profiles in case the signup trigger creates an empty row.
      const { error: profileError } = await supabase
        .from('profiles')
        .update({ full_name: fullName })
        .eq('id', data.user.id);

      if (profileError) {
        console.error('[auth] Could not save full_name to profiles:', profileError.message);
      }

      window.location.replace(ONBOARDING_URL);
    } catch (err) {
      setText('signup-form-error', friendlyAuthError(err));
      setButtonLoading('signup-submit-btn', false, 'Creating account...', 'Create account');
    }
  });
}

// Exported logout function for Navbar
export async function logout() {
  try {
    const { error } = await supabase.auth.signOut();

    if (error) throw error;

    // Redirect to the Linkup landing page after logout.
    window.location.replace(
      new URL('../index.html', import.meta.url).href
    );
  } catch (error) {
    console.error('Logout failed:', error);
    alert('Unable to log out. Please try again.');
  }
}

// ============================================================
// GOOGLE LOGIN (T7 — Tulsi)
// ============================================================

const AUTH_CALLBACK_URL = new URL('../pages/auth.html', import.meta.url).href;
const googleLoginBtn = document.getElementById('google-login-btn');

function setGoogleButtonLoading(isLoading) {
  if (!googleLoginBtn) return;
  googleLoginBtn.disabled = isLoading;
  const label = googleLoginBtn.querySelector('span');
  if (label) {
    label.textContent = isLoading ? 'Redirecting to Google...' : 'Continue with Google';
  }
}

function showOAuthErrorFromUrl() {
  const searchParams = new URLSearchParams(window.location.search);
  const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ''));
  const errorCode = searchParams.get('error') || hashParams.get('error');
  const errorDesc = searchParams.get('error_description') || hashParams.get('error_description');

  if (!errorCode && !errorDesc) return;

  const message =
    errorCode === 'access_denied'
      ? 'Google sign-in was cancelled.'
      : errorDesc || 'Google sign-in failed. Please try again.';

  setText(activeTab === 'signup' ? 'signup-form-error' : 'login-form-error', message);
  window.history.replaceState({}, document.title, window.location.pathname);
}

showOAuthErrorFromUrl();

if (googleLoginBtn) {
  googleLoginBtn.addEventListener('click', async () => {
    clearAllMessages();
    setGoogleButtonLoading(true);

    try {
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: AUTH_CALLBACK_URL,
        },
      });

      if (error) {
        setText(
          activeTab === 'signup' ? 'signup-form-error' : 'login-form-error',
          friendlyAuthError(error)
        );
        setGoogleButtonLoading(false);
      }
      // On success, the browser redirects to Google and returns to pages/auth.html,
      // where guard.js detects the session and routes to onboarding or discover.
    } catch (err) {
      setText(
        activeTab === 'signup' ? 'signup-form-error' : 'login-form-error',
        friendlyAuthError(err)
      );
      setGoogleButtonLoading(false);
    }
  });
}
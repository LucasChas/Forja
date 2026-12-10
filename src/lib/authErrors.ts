import type { AuthError } from '@supabase/supabase-js';

/** Traduce los errores frecuentes de Supabase Auth. */
export function authErrorMessage(e: AuthError | Error): string {
  const code = (e as AuthError).code;
  switch (code) {
    case 'invalid_credentials': return 'Email o contraseña incorrectos.';
    case 'email_not_confirmed': return 'Confirmá tu email antes de entrar (revisá tu bandeja de entrada).';
    case 'user_already_exists': return 'Ya existe una cuenta con ese email.';
    case 'weak_password': return 'La contraseña es muy débil: usá al menos 8 caracteres.';
    case 'over_email_send_rate_limit': return 'Demasiados emails enviados. Probá de nuevo en unos minutos.';
    case 'otp_expired': return 'El código venció o no es válido. Pedí uno nuevo.';
    case 'same_password': return 'La nueva contraseña tiene que ser distinta de la anterior.';
    default: return e.message;
  }
}

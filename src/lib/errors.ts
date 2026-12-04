import type { AuthError } from '@supabase/supabase-js';

/** Traduce los errores de inicio de sesión y registro a un mensaje claro. */
export function authErrorMessage(error: AuthError): string {
  switch (error.code) {
    case 'invalid_credentials':
      return 'Correo o contraseña incorrectos.';
    case 'email_not_confirmed':
      return 'Aún no confirmas tu correo. Revisa tu bandeja de entrada.';
    case 'user_already_exists':
    case 'email_exists':
      return 'Ya existe una cuenta con ese correo. Inicia sesión.';
    case 'weak_password':
      return 'La contraseña es muy débil. Usa al menos 8 caracteres.';
    case 'email_address_invalid':
    case 'validation_failed':
      return 'Ese correo no es válido.';
    case 'over_request_rate_limit':
    case 'over_email_send_rate_limit':
      return 'Demasiados intentos. Espera un momento y prueba de nuevo.';
    default: {
      const message = error.status
        ? 'No pudimos completar la operación. Inténtalo de nuevo.'
        : 'No hay conexión con el servidor. Revisa tu internet.';
      // Mientras desarrollamos, mostramos el detalle técnico para poder diagnosticar.
      return __DEV__
        ? `${message} [${error.status ?? 'red'} ${error.code ?? ''}: ${error.message}]`
        : message;
    }
  }
}

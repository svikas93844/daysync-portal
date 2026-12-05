export interface Env {
  DB: D1Database;
  SESSION_SECRET?: string;
  APP_NAME?: string;
  OTP_GMAIL_TO?: string;
  GOOGLE_CLIENT_ID?: string;
  GOOGLE_CLIENT_SECRET?: string;
  TURN_URL?: string;
  TURN_USERNAME?: string;
  TURN_CREDENTIAL?: string;
}

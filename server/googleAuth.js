/**
 * Google OAuth 2.0 for Gmail access. Requires GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET in .env.
 * Redirect URI must be configured in Google Cloud Console (e.g. http://localhost:3001/api/auth/google/callback).
 */
import { google } from 'googleapis'

const SCOPES = ['https://www.googleapis.com/auth/gmail.readonly', 'https://www.googleapis.com/auth/userinfo.email', 'https://www.googleapis.com/auth/userinfo.profile']

function getOAuth2Client(redirectUri) {
  const clientId = process.env.GOOGLE_CLIENT_ID?.trim?.() || process.env.GOOGLE_CLIENT_ID
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim?.() || process.env.GOOGLE_CLIENT_SECRET
  if (!clientId || !clientSecret) return null
  return new google.auth.OAuth2(clientId, clientSecret, redirectUri)
}

export function isGoogleAuthConfigured() {
  return Boolean(process.env.GOOGLE_CLIENT_ID?.trim?.() && process.env.GOOGLE_CLIENT_SECRET?.trim?.())
}

/**
 * @param {string} redirectUri - Full callback URL (e.g. http://localhost:3001/api/auth/google/callback)
 * @returns {string} Authorization URL to redirect the user to
 */
export function getAuthUrl(redirectUri) {
  const client = getOAuth2Client(redirectUri)
  if (!client) throw new Error('Google OAuth not configured. Set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET in .env.')
  return client.generateAuthUrl({
    access_type: 'offline',
    scope: SCOPES,
    prompt: 'consent',
  })
}

/**
 * Exchange authorization code for tokens and return user info.
 * @param {string} code - Authorization code from callback
 * @param {string} redirectUri - Same redirect URI used in getAuthUrl
 * @returns {{ id: string, email: string, tokens: object }}
 */
export async function getTokensFromCode(code, redirectUri) {
  const client = getOAuth2Client(redirectUri)
  if (!client) throw new Error('Google OAuth not configured')
  const { tokens } = await client.getToken(code)
  client.setCredentials(tokens)
  const oauth2 = google.oauth2({ version: 'v2', auth: client })
  const { data } = await oauth2.userinfo.get()
  const id = data.id || data.sub || data.email
  const email = data.email || ''
  if (!id) throw new Error('Could not get user id from Google')
  return {
    id: String(id),
    email: String(email),
    tokens: {
      access_token: tokens.access_token,
      refresh_token: tokens.refresh_token,
      expiry_date: tokens.expiry_date,
    },
  }
}

/**
 * Create an OAuth2 client with credentials set from stored tokens (will refresh if needed).
 */
export function createOAuth2Client(redirectUri, tokens) {
  const client = getOAuth2Client(redirectUri)
  if (!client) return null
  client.setCredentials(tokens)
  return client
}

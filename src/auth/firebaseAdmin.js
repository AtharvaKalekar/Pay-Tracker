import admin from 'firebase-admin';
import dotenv from 'dotenv';

dotenv.config();

const projectId = process.env.FIREBASE_PROJECT_ID;
const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
let privateKey = process.env.FIREBASE_PRIVATE_KEY;

// Support multiple formats: raw with \n, base64, or JSON blob
try {
  if (!privateKey && process.env.FIREBASE_PRIVATE_KEY_BASE64) {
    privateKey = Buffer.from(process.env.FIREBASE_PRIVATE_KEY_BASE64, 'base64').toString('utf8');
  }
  if (privateKey) {
    // Convert escaped newlines to real newlines if needed
    privateKey = privateKey.replace(/\\n/g, '\n');
  }
} catch {}

if (!admin.apps.length) {
  try {
    if (projectId && clientEmail && privateKey) {
      admin.initializeApp({
        credential: admin.credential.cert({ projectId, clientEmail, privateKey }),
      });
    } else if (process.env.FIREBASE_SERVICE_ACCOUNT_JSON_BASE64 || process.env.FIREBASE_SERVICE_ACCOUNT_JSON) {
      const json = process.env.FIREBASE_SERVICE_ACCOUNT_JSON_BASE64
        ? Buffer.from(process.env.FIREBASE_SERVICE_ACCOUNT_JSON_BASE64, 'base64').toString('utf8')
        : process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
      const svc = JSON.parse(json);
      admin.initializeApp({ credential: admin.credential.cert(svc) });
    }
  } catch (e) {
    console.warn('[auth] Firebase Admin init failed:', e?.message || e);
  }
}

export function requireAuth(req, res, next) {
  try {
    // Dev bypass to unblock local testing without Firebase setup
    if (!admin.apps.length && process.env.ALLOW_DEV_NO_AUTH === '1') {
      console.warn('[auth] Dev bypass enabled (ALLOW_DEV_NO_AUTH=1). Skipping token verification.');
      const headerRole = (req.headers['x-role'] || '').toString();
      req.user = { devBypass: true, role: headerRole === 'manager' ? 'manager' : 'employee' };
      return next();
    }

    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : null;
    if (!token) return res.status(401).json({ error: 'Missing token' });
    admin
      .auth()
      .verifyIdToken(token)
      .then((decoded) => {
        req.user = decoded;
        // Default role
        req.user.role = 'employee';
        if (!admin.apps.length) {
          // Should not happen, but proceed
          return next();
        }
        const db = admin.firestore();
        db.collection('users')
          .doc(decoded.uid)
          .get()
          .then((snap) => {
            if (snap.exists && snap.data()?.role) {
              req.user.role = snap.data().role === 'manager' ? 'manager' : 'employee';
            }
            next();
          })
          .catch(() => next());
      })
      .catch((err) => {
        console.error('Token verification failed', err?.message || err);
        res.status(401).json({ error: 'Invalid token' });
      });
  } catch (e) {
    console.error('Auth middleware error', e?.message || e);
    res.status(500).json({ error: 'Auth middleware error' });
  }
}

export default admin;

import { getApp, getApps, initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import {
  doc,
  getDocFromServer,
  getFirestore,
} from 'firebase/firestore';
import {
  getDownloadURL,
  getStorage,
  ref as storageRef,
  uploadBytes,
} from 'firebase/storage';
import firebaseConfig from '../../firebase-applet-config.json';

export const ADMIN_PRIMARY_EMAIL = 'allahbukhsh822@gmail.com';
export const STORAGE_BUCKET_ROOT = 'portfolio-assets';

const app = getApps().length ? getApp() : initializeApp(firebaseConfig);

export const db = firebaseConfig.firestoreDatabaseId
  ? getFirestore(app, firebaseConfig.firestoreDatabaseId)
  : getFirestore(app);
export const auth = getAuth(app);
export const storage = getStorage(app);

export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid ?? null,
      email: auth.currentUser?.email ?? null,
      emailVerified: auth.currentUser?.emailVerified ?? null,
      isAnonymous: auth.currentUser?.isAnonymous ?? null,
      tenantId: auth.currentUser?.tenantId ?? null,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) ?? [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error:', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

let connectionTested = false;
export async function testFirestoreConnection(): Promise<void> {
  if (connectionTested) return;
  connectionTested = true;
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (
      error instanceof Error &&
      error.message.includes('the client is offline')
    ) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

void testFirestoreConnection();

export async function signInWithGoogleAdmin() {
  return signInWithPopup(auth, googleProvider);
}

export async function signInWithEmailAdmin(email: string, password: string) {
  return signInWithEmailAndPassword(auth, email.trim(), password);
}

export async function signOutAdmin() {
  return signOut(auth);
}

function sanitizeFilename(name: string): string {
  return name.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 80);
}

async function compressImageToDataUrl(
  file: File,
  maxDim = 1280,
  quality = 0.82,
): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image file.'));
      img.onload = () => {
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas context unavailable.'));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const wantsTransparency =
          file.type === 'image/png' || file.type === 'image/webp';
        let dataUrl = wantsTransparency
          ? canvas.toDataURL('image/png')
          : canvas.toDataURL('image/jpeg', quality);
        if (dataUrl.length > 680_000) {
          dataUrl = wantsTransparency
            ? canvas.toDataURL('image/webp', 0.8)
            : canvas.toDataURL('image/jpeg', 0.68);
        }
        if (dataUrl.length > 680_000) {
          dataUrl = canvas.toDataURL('image/jpeg', 0.65);
        }
        resolve(dataUrl);
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export interface UploadAssetResult {
  url: string;
  usedInlineFallback: boolean;
  notice?: string;
}

export async function uploadPortfolioAsset(
  file: File,
  folder: 'certificates' | 'thumbnails' | 'resumes' | 'avatars' | 'status',
): Promise<UploadAssetResult> {
  const isImage = /^image\/(png|jpeg|jpg|webp)$/i.test(file.type);
  const path = `${STORAGE_BUCKET_ROOT}/${folder}/${Date.now()}-${sanitizeFilename(file.name)}`;

  try {
    const fileRef = storageRef(storage, path);
    await uploadBytes(fileRef, file, {
      contentType: file.type || 'application/octet-stream',
      cacheControl: 'public, max-age=31536000',
    });
    const url = await getDownloadURL(fileRef);
    return { url, usedInlineFallback: false };
  } catch (err) {
    if (isImage) {
      const dataUrl = await compressImageToDataUrl(
        file,
        folder === 'status' ? 512 : 1280,
      );
      if (dataUrl.length <= 720_000) {
        return {
          url: dataUrl,
          usedInlineFallback: true,
          notice:
            'Stored optimized image directly in Firestore (enable Firebase Storage rules in Firebase Console for external CDN bucket hosting).',
        };
      }
    }
    const detail = err instanceof Error ? err.message : String(err);
    throw new Error(
      `Asset upload to "${STORAGE_BUCKET_ROOT}/${folder}" requires Firebase Storage to be enabled with authenticated write rules (${detail}). You can also paste any hosted HTTPS URL directly.`,
    );
  }
}
